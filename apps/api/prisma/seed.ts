import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { getSuperAdminSeedCredentials, provisionSuperAdmin } from './seed-super-admin-user';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');
  const superAdminCredentials = getSuperAdminSeedCredentials();
  if (process.argv.includes('--super-admin-only')) {
    await provisionSuperAdmin(prisma, superAdminCredentials);
    console.log('SuperAdmin account seeded. Credentials were not printed.');
    return;
  }

  // ── Clean existing seed data ──
  await prisma.gameSession.deleteMany({ where: { game: { type: 'BallDrop' } } });
  await prisma.gameConfig.deleteMany({ where: { game: { type: 'BallDrop' } } });
  await prisma.game.deleteMany({ where: { type: 'BallDrop' } });

  // ── Roles ──
  const roleNames = ['BusinessOwner', 'Customer'] as const;
  const roles: Record<string, string> = {};
  for (const name of roleNames) {
    const role = await prisma.role.upsert({
      where: { name },
      create: { name, isSystem: true },
      update: {},
    });
    roles[name] = role.id;
  }

  await provisionSuperAdmin(prisma, superAdminCredentials);

  // ── Business Owner User ──
  const ownerHash = await bcrypt.hash('password123', 10);
  const owner = await prisma.user.upsert({
    where: { email: 'owner@demo.com' },
    create: {
      email: 'owner@demo.com',
      firstName: 'Demo',
      lastName: 'Owner',
      passwordHash: ownerHash,
      isEmailVerified: true,
      isActive: true,
    },
    update: {},
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: owner.id, roleId: roles.BusinessOwner } },
    create: { userId: owner.id, roleId: roles.BusinessOwner },
    update: {},
  });

  // ── Customer User ──
  const customerHash = await bcrypt.hash('password123', 10);
  const customer = await prisma.user.upsert({
    where: { email: 'customer@demo.com' },
    create: {
      email: 'customer@demo.com',
      firstName: 'Demo',
      lastName: 'Customer',
      passwordHash: customerHash,
      isEmailVerified: true,
      isActive: true,
    },
    update: {},
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: customer.id, roleId: roles.Customer } },
    create: { userId: customer.id, roleId: roles.Customer },
    update: {},
  });

  // ── Businesses ──
  const businesses = [
    {
      slug: 'demo-fashion-boutique',
      name: 'Style Studio Boutique',
      description: 'Premium fashion and accessories for the modern trendsetter.',
      shortDescription: 'Premium fashion boutique',
      logoUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=200&q=80',
      email: 'hello@stylestudio.com',
      phone: '+1-555-0100',
    },
    {
      slug: 'demo-tech-hub',
      name: 'TechHub Electronics',
      description: 'Cutting-edge gadgets, electronics, and tech accessories.',
      shortDescription: 'Electronics & gadgets',
      logoUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=200&q=80',
      email: 'hello@techhub.com',
      phone: '+1-555-0200',
    },
    {
      slug: 'demo-gourmet-kitchen',
      name: 'Gourmet Kitchen',
      description: 'Farm-to-table dining experience with handcrafted dishes.',
      shortDescription: 'Fine dining restaurant',
      logoUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=200&q=80',
      email: 'info@gourmetkitchen.com',
      phone: '+1-555-0300',
    },
  ];

  const createdBusinesses: { business: any }[] = [];
  for (const b of businesses) {
    const business = await prisma.business.upsert({
      where: { slug: b.slug },
      create: {
        ownerId: owner.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        shortDescription: b.shortDescription,
        logoUrl: b.logoUrl,
        contactEmail: b.email,
        contactPhone: b.phone,
        isActive: true,
        isOpen: true,
      },
      update: {},
    });
    createdBusinesses.push({ business });
  }

  // ── Game ──
  const game = await prisma.game.create({
    data: {
      name: 'Mystery Ball Drop',
      slug: 'mystery-ball-drop',
      type: 'BallDrop',
      description: 'Drop the ball into mystery boxes to win rewards!',
      isActive: true,
      minPlayers: 1,
      maxPlayers: 1,
    },
  });

  const prizeBoxes = [
    { index: 0, hasReward: false, label: 'Try Again' },
    { index: 1, hasReward: false, label: 'Better Luck' },
    { index: 2, hasReward: true, label: 'Small Win', rewardType: 'Discount', rewardValue: 5 },
    { index: 3, hasReward: false, label: 'Try Again' },
    { index: 4, hasReward: false, label: 'Almost' },
    { index: 5, hasReward: true, label: 'Big Win', rewardType: 'Voucher', rewardValue: 25 },
    { index: 6, hasReward: false, label: 'Try Again' },
    { index: 7, hasReward: false, label: 'Better Luck' },
  ];

  const now = new Date();
  for (let i = 0; i < createdBusinesses.length; i++) {
    const { business } = createdBusinesses[i];
    // Game config per business
    await prisma.gameConfig.create({
      data: {
        gameId: game.id,
        businessId: business.id,
        name: `${business.name} Game Config`,
        isActive: true,
        config: { boxes: prizeBoxes },
      },
    });
  }

  // ── Demo MCOMLinks / Rotator QLink ──
  const demoOwnerBusiness = createdBusinesses[0].business;
  const demoQlink = await prisma.qLink.upsert({
    where: { code: 'MCOMLINKS' },
    create: {
      businessId: demoOwnerBusiness.id,
      type: 'Business',
      code: 'MCOMLINKS',
      label: 'MCOMLinks Demo Rotator',
      isActive: true,
      targetUrl: '/r/MCOMLINKS',
    },
    update: {
      businessId: demoOwnerBusiness.id,
      isActive: true,
      label: 'MCOMLinks Demo Rotator',
      targetUrl: '/r/MCOMLINKS',
    },
  });
  // ── Sample activity for the customer ──
  await prisma.customerActivityLog.createMany({
    data: [
      { customerId: customer.id, activityType: 'Purchase', description: 'Won a 10% Discount at Style Studio Boutique' },
      { customerId: customer.id, activityType: 'Purchase', description: 'Redeemed $25 Voucher at TechHub Electronics' },
      { customerId: customer.id, activityType: 'View', description: 'Browsed Gourmet Kitchen deals' },
    ],
  });

  console.log('✅ Seed complete!');
  console.log(`  👤 Owner:     owner@demo.com / password123`);
  console.log(`  👤 Customer:  customer@demo.com / password123`);
  console.log('  👤 SuperAdmin: credentials are configured through the local environment');
  console.log(`  🎮 Game ID:   ${game.id}`);
  console.log(`  🏪 Businesses: ${createdBusinesses.length}`);
  console.log(`  🔗 Rotator:    http://localhost:5004/r/MCOMLINKS`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
