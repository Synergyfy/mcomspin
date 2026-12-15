import { Test, TestingModule } from '@nestjs/testing';
import { BusinessRewardsService } from './business-rewards.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { mockPrisma } from '../../../../test/mocks';

describe('BusinessRewardsService', () => {
  let service: BusinessRewardsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessRewardsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(BusinessRewardsService);
    jest.clearAllMocks();
  });

  it('returns business-scoped reward counts and total stock', async () => {
    mockPrisma.reward.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(1);
    mockPrisma.rewardInventory.aggregate.mockResolvedValue({
      _sum: { totalStock: 125 },
    });

    await expect(service.getStats('business-1')).resolves.toEqual({
      visibleAssets: 4,
      pausedRewards: 1,
      totalInventory: 125,
      expiringSoon: null,
    });

    expect(mockPrisma.reward.count).toHaveBeenNthCalledWith(1, {
      where: {
        deletedAt: null,
        inventories: { some: { businessId: 'business-1' } },
        isActive: true,
      },
    });
    expect(mockPrisma.reward.count).toHaveBeenNthCalledWith(2, {
      where: {
        deletedAt: null,
        inventories: { some: { businessId: 'business-1' } },
        isActive: false,
      },
    });
    expect(mockPrisma.rewardInventory.aggregate).toHaveBeenCalledWith({
      where: { businessId: 'business-1', reward: { deletedAt: null } },
      _sum: { totalStock: true },
    });
  });

  it('returns zero inventory when the business has no stock records', async () => {
    mockPrisma.reward.count.mockResolvedValue(0);
    mockPrisma.rewardInventory.aggregate.mockResolvedValue({
      _sum: { totalStock: null },
    });

    await expect(service.getStats('business-1')).resolves.toMatchObject({
      visibleAssets: 0,
      pausedRewards: 0,
      totalInventory: 0,
    });
  });

  it('creates a reward with its image and coupon metadata', async () => {
    mockPrisma.reward.create.mockResolvedValue({ id: 'reward-1' });

    await service.create('business-1', {
      name: 'Coffee Coupon',
      description: 'A discount on coffee',
      type: 'Voucher',
      value: '10',
      imageUrl: 'https://cdn.example.test/reward.png',
      couponCode: 'COFFEE10',
      affiliateLink: 'https://example.test/coffee',
      totalStock: 25,
    });

    expect(mockPrisma.reward.create).toHaveBeenCalledWith({
      data: {
        name: 'Coffee Coupon',
        description: 'A discount on coffee',
        type: 'Voucher',
        value: 10,
        currency: undefined,
        imageUrl: 'https://cdn.example.test/reward.png',
        metadata: {
          couponCode: 'COFFEE10',
          affiliateLink: 'https://example.test/coffee',
        },
        inventories: {
          create: {
            businessId: 'business-1',
            totalStock: 25,
            lowStockThreshold: 5,
          },
        },
      },
    });
  });
});
