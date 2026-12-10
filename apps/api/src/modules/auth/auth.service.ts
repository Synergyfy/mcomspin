import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Role } from '../../common/constants/roles.constant';
import type { McomIdentity } from './mcom-sso.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        roles: {
          create: {
            role: {
              connectOrCreate: {
                where: { name: Role.Customer },
                create: { name: Role.Customer, isSystem: true },
              },
            },
          },
        },
      },
    });

    return this.generateTokens(user.id, user.email);
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } },
    });

    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    return this.generateTokens(user.id, user.email);
  }

  async loginWithMcom(identity: McomIdentity) {
    const email = identity.email?.trim().toLowerCase();
    if (!email) throw new UnauthorizedException('CHS identity has no email');

    const roleName = this.mapMcomRole(identity);
    const role = await this.prisma.role.upsert({
      where: { name: roleName },
      update: {},
      create: { name: roleName, isSystem: true },
    });

    const mcomUserId = identity.id || identity.sub || identity.mcomUserId;
    const existing = (mcomUserId
      ? await this.prisma.user.findUnique({
          where: { chsId: String(mcomUserId) },
          include: { roles: { select: { roleId: true, role: { select: { name: true } } } } },
        })
      : null) ?? (await this.prisma.user.findUnique({
        where: { email },
        include: { roles: { select: { roleId: true, role: { select: { name: true } } } } },
      }));

    if (existing && !existing.isActive) {
      throw new UnauthorizedException('This account is inactive');
    }

    const name = identity.name?.trim() || '';
    const nameParts = name.split(/\s+/).filter(Boolean);
    const firstName = identity.firstName?.trim() || nameParts[0] || email;
    const lastName = identity.lastName?.trim() || nameParts.slice(1).join(' ');
    const preservedSuperAdminRoleIds = existing?.roles
      .filter((userRole) => userRole.role.name === Role.SuperAdmin)
      .map((userRole) => userRole.roleId) ?? [];
    const roleIds = [...new Set([role.id, ...preservedSuperAdminRoleIds])];
    const roles = {
      deleteMany: {},
      create: roleIds.map((roleId) => ({ roleId })),
    };

    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: {
            chsId: mcomUserId ? String(mcomUserId) : existing.chsId,
            externalSource: 'CHS',
            email,
            firstName,
            lastName,
            isEmailVerified: true,
            roles,
          },
        })
      : await this.prisma.user.create({
          data: {
            chsId: mcomUserId ? String(mcomUserId) : undefined,
            externalSource: 'CHS',
            email,
            firstName,
            lastName,
            passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
            isEmailVerified: true,
            roles: { create: { roleId: role.id } },
          },
        });

    if (roleName === Role.BusinessOwner) {
      await this.syncMcomBusiness(identity, user.id, email);
    }

    return this.generateTokens(user.id, user.email);
  }

  private async syncMcomBusiness(identity: McomIdentity, userId: string, email: string) {
    const profile = identity.businessProfile;
    const businessName =
      profile?.businessName?.trim() ||
      identity.businessName?.trim() ||
      identity.name?.trim();
    if (!businessName) {
      throw new UnauthorizedException('CHS business profile is missing a business name');
    }

    const chsBusinessId = identity.businessId?.trim() || profile?.id?.trim() || undefined;
    const businessByChsId = chsBusinessId
      ? await this.prisma.business.findUnique({ where: { chsBusinessId } })
      : null;
    const businessByOwner = await this.prisma.business.findFirst({
      where: { ownerId: userId, deletedAt: null },
    });

    if (businessByChsId && businessByChsId.ownerId !== userId) {
      throw new ConflictException('CHS business is linked to a different local user');
    }
    if (businessByChsId?.deletedAt) {
      throw new ConflictException('CHS business is linked to an archived local business');
    }
    if (businessByChsId && businessByOwner && businessByChsId.id !== businessByOwner.id) {
      throw new ConflictException('Multiple local businesses require explicit CHS linking');
    }

    const existing = businessByChsId || businessByOwner;
    if (existing?.chsBusinessId && chsBusinessId && existing.chsBusinessId !== chsBusinessId) {
      throw new ConflictException('Local business is linked to a different CHS business');
    }

    const existingMetadata = existing?.metadata;
    const metadata = {
      ...(existingMetadata &&
      typeof existingMetadata === 'object' &&
      !Array.isArray(existingMetadata)
        ? existingMetadata
        : {}),
      businessType: profile?.businessType ?? null,
      industry: profile?.industry ?? null,
      category: profile?.category ?? null,
      subCategory: profile?.subCategory ?? null,
      address: profile?.address ?? null,
      postcode: profile?.postcode ?? null,
      country: profile?.country ?? null,
      openingHours: profile?.openingHours ?? null,
      socialMedia: profile?.socialMedia ?? null,
      membershipLevel: profile?.membershipLevel ?? null,
      membershipTier: profile?.membershipTier ?? null,
      membershipStatus: profile?.membershipStatus ?? null,
    };

    const data = {
      chsBusinessId,
      externalSource: 'CHS',
      name: businessName,
      description: profile?.description ?? undefined,
      logoUrl: profile?.logoUrl ?? identity.avatarUrl ?? undefined,
      contactEmail: profile?.email?.trim().toLowerCase() || email,
      contactPhone: profile?.phone ?? identity.phone ?? undefined,
      websiteUrl: profile?.website ?? undefined,
      metadata,
    };

    if (existing) {
      await this.prisma.business.update({
        where: { id: existing.id },
        data,
      });
      return;
    }

    const slugBase =
      businessName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'business';
    await this.prisma.business.create({
      data: {
        ...data,
        ownerId: userId,
        slug: `${slugBase}-${userId.slice(0, 8)}`,
      },
    });
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get('JWT_REFRESH_SECRET', 'refresh-secret'),
      });

      const session = await this.prisma.session.findUnique({
        where: { refreshToken: payload.jti },
      });

      if (!session || session.isRevoked) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      await this.prisma.session.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });

      return this.generateTokens(payload.sub, payload.email);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.session.updateMany({
        where: { refreshToken, userId },
        data: { isRevoked: true },
      });
    } else {
      await this.prisma.session.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    }
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, phone: true, firstName: true, lastName: true,
        avatarUrl: true, metadata: true, isEmailVerified: true, isPhoneVerified: true,
        roles: { include: { role: { select: { name: true } } } },
        ownedBusinesses: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return {
      ...user,
      roles: user.roles.map((r) => r.role.name),
    };
  }

  async sendOtp(dto: SendOtpDto) {
    if (!dto.email && !dto.phone) throw new BadRequestException('Email or phone required');

    const code = Math.floor(100000 + Math.random() * 900000).toString();

    const otp = await this.prisma.otpVerification.create({
      data: {
        code,
        email: dto.email,
        phone: dto.phone,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    return { sessionId: otp.id, message: 'OTP sent successfully' };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const stored = await this.prisma.otpVerification.findUnique({
      where: { id: dto.sessionId },
    });
    if (!stored) throw new BadRequestException('Invalid session');
    if (stored.usedAt) throw new BadRequestException('OTP already used');
    if (new Date() > stored.expiresAt) throw new BadRequestException('OTP expired');
    if (stored.code !== dto.code) throw new BadRequestException('Invalid OTP');

    await this.prisma.otpVerification.update({
      where: { id: dto.sessionId },
      data: { usedAt: new Date() },
    });

    const user = stored.email
      ? await this.prisma.user.findUnique({ where: { email: stored.email } })
      : null;

    if (user) return this.generateTokens(user.id, user.email);

    const tempToken = this.jwtService.sign(
      { email: stored.email, phone: stored.phone, otpVerified: true },
      { secret: this.configService.get('JWT_ACCESS_SECRET', 'access-secret'), expiresIn: '15m' },
    );

    return { tempToken, requiresProfile: true };
  }

  async socialLogin(dto: SocialLoginDto) {
    const email = dto.email;
    if (email) {
      let user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) {
        const randomPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await bcrypt.hash(randomPassword, 12);
        user = await this.prisma.user.create({
          data: {
            email,
            firstName: dto.firstName || 'User',
            lastName: dto.lastName || '',
            passwordHash,
            isEmailVerified: true,
            roles: { create: { role: { connectOrCreate: { where: { name: Role.Customer }, create: { name: Role.Customer, isSystem: true } } } } },
          },
        });
      }
      return this.generateTokens(user.id, user.email);
    }

    const tempToken = this.jwtService.sign(
      { provider: dto.provider, socialAccessToken: dto.accessToken, requiresProfile: true },
      { secret: this.configService.get('JWT_ACCESS_SECRET', 'access-secret'), expiresIn: '15m' },
    );

    return { tempToken, requiresProfile: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) return { message: 'If the email exists, a reset link has been sent' };

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = await bcrypt.hash(resetToken, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { metadata: { ...((user.metadata as any) || {}), resetTokenHash, resetTokenExpiry: new Date(Date.now() + 60 * 60 * 1000) } },
    });

    return { message: 'If the email exists, a reset link has been sent' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const users = await this.prisma.user.findMany();

    for (const user of users) {
      const meta = user.metadata as any;
      if (!meta?.resetTokenHash) continue;
      if (new Date(meta.resetTokenExpiry) < new Date()) continue;
      if (await bcrypt.compare(dto.token, meta.resetTokenHash)) {
        const passwordHash = await bcrypt.hash(dto.newPassword, 12);
        const { resetTokenHash, resetTokenExpiry, ...rest } = meta;
        await this.prisma.user.update({
          where: { id: user.id },
          data: { passwordHash, metadata: rest },
        });
        return { message: 'Password reset successfully' };
      }
    }

    throw new BadRequestException('Invalid or expired reset token');
  }

  private async generateTokens(userId: string, email: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: true } } } } },
    });

    const roles = user?.roles.map((ur) => ur.role.name) || [];
    const permissions =
      user?.roles.flatMap((ur) =>
        ur.role.permissions.map((p) => `${p.resource}:${p.action}`),
      ) || [];

    const accessToken = this.jwtService.sign(
      { sub: userId, email, roles, permissions },
      {
        secret: this.configService.get('JWT_ACCESS_SECRET', 'access-secret'),
        expiresIn: '15m',
      },
    );

    const refreshTokenId = crypto.randomUUID();
    const refreshToken = this.jwtService.sign(
      { sub: userId, email, jti: refreshTokenId },
      {
        secret: this.configService.get('JWT_REFRESH_SECRET', 'refresh-secret'),
        expiresIn: '7d',
      },
    );

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.session.create({
      data: {
        userId,
        refreshToken: refreshTokenId,
        expiresAt,
      },
    });

    return { accessToken, refreshToken, user: { id: userId, email, roles } };
  }

  private mapMcomRole(identity: McomIdentity): Role {
    const aliases: Record<string, Role> = {
      SUPERADMIN: Role.SuperAdmin,
      SUPER_ADMIN: Role.SuperAdmin,
      ADMIN: Role.BoroughAdmin,
      BOROUGHADMIN: Role.BoroughAdmin,
      BOROUGH_ADMIN: Role.BoroughAdmin,
      HIGHSTREETMANAGER: Role.HighStreetManager,
      HIGH_STREET_MANAGER: Role.HighStreetManager,
      ACCOUNTMANAGER: Role.AccountManager,
      ACCOUNT_MANAGER: Role.AccountManager,
      AGENT: Role.AccountManager,
      CONSULTANT: Role.AccountManager,
      BUSINESS: Role.BusinessOwner,
      BUSINESSOWNER: Role.BusinessOwner,
      BUSINESS_OWNER: Role.BusinessOwner,
      OWNER: Role.BusinessOwner,
      STAFF: Role.Staff,
      CUSTOMER: Role.Customer,
      CONSUMER: Role.Customer,
    };

    for (const candidate of [identity.role, identity.profileType]) {
      if (typeof candidate !== 'string') continue;
      const normalized = candidate.trim().replace(/[\s-]+/g, '_').toUpperCase();
      const mapped = aliases[normalized] || aliases[normalized.replace(/_/g, '')];
      if (mapped) return mapped;
    }

    throw new UnauthorizedException('CHS identity has no supported MCOMSpin role');
  }
}
