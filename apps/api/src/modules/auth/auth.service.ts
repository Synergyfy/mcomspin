import { Injectable, ConflictException, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Role } from '../../common/constants/roles.constant';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    throw new ForbiddenException(
      'Self-registration is disabled. Accounts are provisioned via MCOM Solutions (Central Hub).',
    );
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { roles: { include: { role: true } } },
    });

    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const roleNames = user.roles.map((ur) => ur.role.name);
    const isAdmin = roleNames.some((r) => r === Role.SuperAdmin || r === Role.BoroughAdmin);
    if (!isAdmin) {
      throw new ForbiddenException(
        'Email/password sign-in is reserved for administrators. Please sign in via MCOM Solutions (Central Hub).',
      );
    }

    return this.generateTokens(user.id, user.email);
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
        avatarUrl: true, isEmailVerified: true, isPhoneVerified: true, metadata: true,
        roles: { include: { role: { select: { name: true } } } },
        ownedBusinesses: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    const metadata = (user.metadata ?? {}) as Record<string, unknown>;
    const permissions = (metadata.centralPermissions ?? {}) as Record<string, boolean>;
    return {
      ...user,
      roles: user.roles.map((r) => r.role.name),
      permissions,
      hasAccess:
        permissions[`canAccess_${this.platformSlug}`] === true,
      centralId: metadata.centralId ?? null,
    };
  }

  private get platformSlug(): string {
    return this.configService.get<string>('MCOM_PLATFORM_SLUG', 'spin_local');
  }

  /**
   * Just-in-time (JIT) user provisioning for McomSolution SSO logins.
   * Creates the local user on first sign-in (or syncs profile fields) and
   * attaches the role derived from the central account. Uses a random
   * password so SSO-provisioned users cannot sign in with a password.
   */
  async findOrCreateUserFromCentral(centralUser: { email: string; role?: string; firstName?: string; lastName?: string; name?: string }) {
    const email = centralUser.email?.toLowerCase();
    if (!email) throw new BadRequestException('Central user is missing an email address');

    const firstName = centralUser.firstName || centralUser.name?.split(' ')[0] || email.split('@')[0];
    const lastName = centralUser.lastName || (centralUser.name?.split(' ').slice(1).join(' ') ?? '');

    let user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash: randomPasswordHash,
          firstName,
          lastName,
          isEmailVerified: true,
          roles: {
            create: {
              role: {
                connectOrCreate: {
                  where: { name: this.mapCentralRole(centralUser.role) },
                  create: { name: this.mapCentralRole(centralUser.role), isSystem: true },
                },
              },
            },
          },
        },
      });
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          firstName: centralUser.firstName || user.firstName,
          lastName: centralUser.lastName || user.lastName,
          isEmailVerified: true,
        },
      });
    }

    return user;
  }

  private mapCentralRole(centralRole?: string): Role {
    const normalized = (centralRole || '').toUpperCase();
    if (normalized === 'BUSINESS') return Role.BusinessOwner;
    if (normalized === 'CUSTOMER') return Role.Customer;
    return Role.Customer;
  }

  async sendOtp(dto: SendOtpDto) {
    if (!dto.email && !dto.phone) throw new BadRequestException('Email or phone required');

    const code = crypto.randomInt(100000, 1000000).toString();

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

    let user = stored.email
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
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { metadata: { ...((user.metadata as any) || {}), resetTokenHash, resetTokenExpiry: new Date(Date.now() + 60 * 60 * 1000) } },
    });

    return { message: 'If the email exists, a reset link has been sent' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = crypto.createHash('sha256').update(dto.token).digest('hex');
    const user = await this.prisma.user.findFirst({
      where: {
        metadata: { path: ['resetTokenHash'], equals: tokenHash },
      },
      select: { id: true, metadata: true },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const meta = (user.metadata as any) || {};
    if (!meta.resetTokenExpiry || new Date(meta.resetTokenExpiry) < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    const { resetTokenHash, resetTokenExpiry, ...rest } = meta;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, metadata: rest },
    });
    return { message: 'Password reset successfully' };
  }

  async generateTokens(userId: string, email: string) {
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
}
