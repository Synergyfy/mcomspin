import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

export interface SuperAdminSeedCredentials {
  email: string;
  password: string;
}

export function getSuperAdminSeedCredentials(): SuperAdminSeedCredentials {
  const email = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set a valid SEED_SUPER_ADMIN_EMAIL before seeding.');
  }
  if (!password || password.trim().length < 12) {
    throw new Error('Set SEED_SUPER_ADMIN_PASSWORD to at least 12 characters before seeding.');
  }

  return { email, password };
}

export async function provisionSuperAdmin(
  prisma: PrismaClient,
  credentials: SuperAdminSeedCredentials,
): Promise<void> {
  const role = await prisma.role.upsert({
    where: { name: 'SuperAdmin' },
    create: { name: 'SuperAdmin', isSystem: true },
    update: {},
  });
  const passwordHash = await bcrypt.hash(credentials.password, 12);
  const user = await prisma.user.upsert({
    where: { email: credentials.email },
    create: {
      email: credentials.email,
      firstName: 'Super',
      lastName: 'Admin',
      passwordHash,
      isEmailVerified: true,
      isActive: true,
      externalSource: 'LOCAL',
    },
    update: {
      passwordHash,
      isEmailVerified: true,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    create: { userId: user.id, roleId: role.id },
    update: {},
  });

  if (credentials.email !== 'admin@demo.com') {
    const legacyDemoAdmin = await prisma.user.findUnique({
      where: { email: 'admin@demo.com' },
      select: { id: true },
    });
    if (legacyDemoAdmin) {
      await prisma.userRole.deleteMany({
        where: { userId: legacyDemoAdmin.id, roleId: role.id },
      });
    }
  }
}
