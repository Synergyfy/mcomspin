import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CustomerRewardsService } from './customer-rewards.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { mockPrisma } from '../../../../test/mocks';

describe('CustomerRewardsService', () => {
  let service: CustomerRewardsService;
  let prisma: typeof mockPrisma;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerRewardsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CustomerRewardsService>(CustomerRewardsService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));
  });

  describe('findAll', () => {
    it('should return categorized rewards', async () => {
      const now = new Date();
      const future = new Date(now.getTime() + 86400000);
      mockPrisma.customerReward.findMany.mockResolvedValue([
        { id: 'cr-1', customerId: 'cust-1', rewardId: 'rw-1', earnedAt: now, expiresAt: future, usedAt: null, reward: { id: 'rw-1', name: 'Active Reward', inventories: [] } },
        { id: 'cr-2', customerId: 'cust-1', rewardId: 'rw-2', earnedAt: now, expiresAt: null, usedAt: now, reward: { id: 'rw-2', name: 'Used Reward', inventories: [] } },
        { id: 'cr-3', customerId: 'cust-1', rewardId: 'rw-3', earnedAt: now, expiresAt: new Date(now.getTime() - 86400000), usedAt: null, reward: { id: 'rw-3', name: 'Expired Reward', inventories: [] } },
      ]);

      const result = await service.findAll('cust-1');

      expect(result.available).toHaveLength(1);
      expect(result.redeemed).toHaveLength(1);
      expect(result.expired).toHaveLength(1);
    });
  });

  describe('findOne', () => {
    it('returns the configured reward CTA without generated redemption codes', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', customerId: 'cust-1', earnedAt: new Date(), expiresAt: null, usedAt: null,
        reward: {
          id: 'rw-1',
          name: 'Free Coffee',
          metadata: { affiliateLink: 'https://example.test/coffee', ctaLabel: 'Get Coffee' },
          inventories: [{ business: { id: 'biz-1', name: 'Biz', logoUrl: null } }],
        },
      });

      const result = await service.findOne('cust-1', 'cr-1');

      expect(result.actionUrl).toBe('https://example.test/coffee');
      expect(result.ctaLabel).toBe('Get Coffee');
      expect(result).not.toHaveProperty('qrData');
      expect(result).not.toHaveProperty('voucherCode');
    });

    it('should throw NotFoundException if not found', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue(null);
      await expect(service.findOne('cust-1', 'bad')).rejects.toThrow(NotFoundException);
    });
  });

  describe('redeem', () => {
    it('redeems an available reward and returns its configured CTA', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', customerId: 'cust-1', rewardId: 'rw-1', usedAt: null, expiresAt: null,
        reward: {
          id: 'rw-1',
          name: 'Free Coffee',
          metadata: { affiliateLink: 'https://example.test/coffee', ctaLabel: 'Get Coffee' },
          inventories: [{ businessId: 'biz-1', id: 'inv-1' }],
        },
      });

      const result = await service.redeem('cust-1', { rewardId: 'cr-1' });

      expect(result.actionUrl).toBe('https://example.test/coffee');
      expect(result.ctaLabel).toBe('Get Coffee');
      expect(result).not.toHaveProperty('code');
      expect(result).not.toHaveProperty('qrCode');
      expect(mockPrisma.rewardRedemption.create).toHaveBeenCalledWith({
        data: { rewardId: 'rw-1', customerId: 'cust-1', businessId: 'biz-1' },
      });
      expect(mockPrisma.analyticsEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventName: 'cta_click',
          entityType: 'business',
          entityId: 'biz-1',
          properties: expect.objectContaining({ rewardId: 'rw-1', ctaLabel: 'Get Coffee' }),
        }),
      });
    });

    it('does not consume a reward when its action link is missing', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', customerId: 'cust-1', rewardId: 'rw-1', usedAt: null, expiresAt: null,
        reward: { id: 'rw-1', name: 'Free Coffee', metadata: {}, inventories: [] },
      });

      await expect(service.redeem('cust-1', { rewardId: 'cr-1' })).rejects.toThrow(BadRequestException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('redeems platform rewards without a business inventory', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', customerId: 'cust-1', rewardId: 'rw-1', usedAt: null, expiresAt: null,
        reward: {
          id: 'rw-1',
          name: 'Free Coffee',
          metadata: { affiliateLink: 'https://example.test/coffee' },
          inventories: [],
        },
      });

      const result = await service.redeem('cust-1', { rewardId: 'cr-1' });

      expect(result.actionUrl).toBe('https://example.test/coffee');
      expect(mockPrisma.rewardRedemption.create).not.toHaveBeenCalled();
    });

    it('should throw on already redeemed reward', async () => {
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', usedAt: new Date(), expiresAt: null,
        reward: { inventories: [] },
      });

      await expect(service.redeem('cust-1', { rewardId: 'cr-1' })).rejects.toThrow(BadRequestException);
    });

    it('should throw on expired reward', async () => {
      const past = new Date(Date.now() - 86400000);
      mockPrisma.customerReward.findFirst.mockResolvedValue({
        id: 'cr-1', usedAt: null, expiresAt: past,
        reward: { inventories: [] },
      });

      await expect(service.redeem('cust-1', { rewardId: 'cr-1' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('history', () => {
    it('should return redemption history', async () => {
      mockPrisma.rewardRedemption.findMany.mockResolvedValue([{ id: 'rr-1', reward: { name: 'Used' } }]);
      mockPrisma.customerReward.findMany.mockResolvedValue([]);

      const result = await service.history('cust-1');

      expect(result).toHaveLength(1);
    });

    it('includes redeemed platform rewards without business inventory', async () => {
      const redeemedAt = new Date();
      mockPrisma.rewardRedemption.findMany.mockResolvedValue([]);
      mockPrisma.customerReward.findMany.mockResolvedValue([{
        id: 'cr-1',
        usedAt: redeemedAt,
        reward: { name: 'Platform reward' },
      }]);

      const result = await service.history('cust-1');

      expect(result).toEqual([{
        id: 'cr-1',
        reward: { name: 'Platform reward' },
        redeemedAt,
      }]);
      expect(mockPrisma.customerReward.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ usedAt: { not: null } }),
        }),
      );
    });
  });
});
