import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { CustomerGameService } from './customer-game.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { mockPrisma } from '../../../../test/mocks';

describe('CustomerGameService', () => {
  let service: CustomerGameService;
  let prisma: typeof mockPrisma;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerGameService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CustomerGameService>(CustomerGameService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
  });

  describe('checkEligibility', () => {
    it('should return eligible when under limits', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', status: 'Active', isActive: true, metadata: {} });
      mockPrisma.gameSession.count.mockResolvedValueOnce(2).mockResolvedValueOnce(10);

      const result = await service.checkEligibility('cust-1', 'game-1');

      expect(result.eligible).toBe(true);
      expect(result.limits.daily.used).toBe(2);
      expect(result.limits.weekly.used).toBe(10);
      expect(mockPrisma.gameSession.count).toHaveBeenNthCalledWith(1, {
        where: expect.objectContaining({ endedAt: { not: null } }),
      });
      expect(mockPrisma.gameSession.count).toHaveBeenNthCalledWith(2, {
        where: expect.objectContaining({ endedAt: { not: null } }),
      });
    });

    it('requires an active, location-eligible business participation', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({
        id: 'game-1',
        name: 'Ball Drop',
        type: 'BallDrop',
        ledBy: 'Business',
      });
      mockPrisma.interestSignal.findFirst.mockResolvedValue({ id: 'link-1' });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        locationRule: { scope: 'Cities', cities: ['London'] },
        boxes: [{ id: 'box-1' }],
      });
      mockPrisma.businessLocation.findMany.mockResolvedValue([]);
      mockPrisma.location.findMany.mockResolvedValue([{ city: 'London' }]);
      mockPrisma.businessGameParticipation.findUnique.mockResolvedValue({
        status: 'Active',
        rewards: [{
          gameBoxId: 'box-1',
          reward: { isActive: true, deletedAt: null },
        }],
      });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);

      const result = await service.checkEligibility('cust-1', 'game-1', 'biz-1');

      expect(result.eligible).toBe(true);
      expect(mockPrisma.businessLocation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            business: { isActive: true, deletedAt: null },
          }),
        }),
      );
      expect(mockPrisma.location.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ businessId: 'biz-1' }),
        }),
      );
    });

    it('allows active participation in all-city games without a business location', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({
        id: 'game-1',
        name: 'Ball Drop',
        type: 'BallDrop',
        ledBy: 'Business',
      });
      mockPrisma.interestSignal.findFirst.mockResolvedValue({ id: 'link-1' });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        locationRule: { scope: 'All', cities: [] },
        boxes: [{ id: 'box-1' }, { id: 'box-2' }],
      });
      mockPrisma.businessLocation.findMany.mockResolvedValue([]);
      mockPrisma.location.findMany.mockResolvedValue([]);
      mockPrisma.businessGameParticipation.findUnique.mockResolvedValue({
        status: 'Active',
        rewards: [{
          gameBoxId: 'box-1',
          reward: { isActive: true, deletedAt: null },
        }],
      });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);

      const result = await service.checkEligibility('cust-1', 'game-1', 'biz-1');

      expect(result.eligible).toBe(true);
    });

    it('blocks a business that is not the selected target of a specific-business game', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({
        id: 'game-1',
        name: 'Ball Drop',
        type: 'BallDrop',
        ledBy: 'Business',
      });
      mockPrisma.interestSignal.findFirst.mockResolvedValue({ id: 'link-1' });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        businessTargetScope: 'Specific',
        targetBusinessId: 'target-business',
        locationRule: { scope: 'All', cities: [] },
        boxes: [{ id: 'box-1' }],
      });
      mockPrisma.businessLocation.findMany.mockResolvedValue([]);
      mockPrisma.location.findMany.mockResolvedValue([]);
      mockPrisma.businessGameParticipation.findUnique.mockResolvedValue({
        status: 'Active',
        rewards: [{
          gameBoxId: 'box-1',
          reward: { isActive: true, deletedAt: null },
        }],
      });

      await expect(service.checkEligibility('cust-1', 'game-1', 'other-business'))
        .rejects.toThrow('This game is not available to this business');
    });

    it('requires at least one active business reward to play', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({
        id: 'game-1',
        name: 'Ball Drop',
        type: 'BallDrop',
        ledBy: 'Business',
      });
      mockPrisma.interestSignal.findFirst.mockResolvedValue({ id: 'link-1' });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        locationRule: { scope: 'All', cities: [] },
        boxes: [{ id: 'box-1' }, { id: 'box-2' }],
      });
      mockPrisma.businessLocation.findMany.mockResolvedValue([]);
      mockPrisma.location.findMany.mockResolvedValue([]);
      mockPrisma.businessGameParticipation.findUnique.mockResolvedValue({
        status: 'Active',
        rewards: [],
      });

      await expect(service.checkEligibility('cust-1', 'game-1', 'biz-1'))
        .rejects.toThrow('This business has not assigned an active game reward');
    });

    it('requires a business link before playing a business game', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({
        id: 'game-1',
        name: 'Ball Drop',
        type: 'BallDrop',
        ledBy: 'Business',
      });
      mockPrisma.interestSignal.findFirst.mockResolvedValue(null);

      await expect(service.checkEligibility('cust-1', 'game-1', 'biz-1'))
        .rejects.toThrow('Interact with this business link before playing its games');
    });

    it('records a valid Business game link interaction for a customer', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1' } as any);
      mockPrisma.business.findFirst.mockResolvedValue({ id: 'biz-1' } as any);
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        businessTargetScope: 'All',
        locationRule: { scope: 'All', cities: [] },
        boxes: [{ id: 'box-1' }],
      } as any);
      mockPrisma.businessLocation.findMany.mockResolvedValue([]);
      mockPrisma.location.findMany.mockResolvedValue([]);
      mockPrisma.businessGameParticipation.findUnique.mockResolvedValue({
        status: 'Active',
        rewards: [{
          gameBoxId: 'box-1',
          reward: { isActive: true, deletedAt: null },
        }],
      } as any);
      mockPrisma.interestSignal.findFirst.mockResolvedValue(null);

      await expect(service.recordBusinessGameLinkInteraction('cust-1', 'game-1', 'biz-1'))
        .resolves.toEqual({ tracked: true });

      expect(mockPrisma.interestSignal.create).toHaveBeenCalledWith({
        data: {
          customerId: 'cust-1',
          businessId: 'biz-1',
          signalType: 'link',
          metadata: { source: 'business_game_link', gameId: 'game-1' },
        },
      });
    });

    it('does not enforce a daily limit when the weekly allowance remains', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.gameConfig.findFirst.mockResolvedValue({
        config: { limits: { daily: 5, weekly: 20 } },
      } as any);
      mockPrisma.gameSession.count.mockResolvedValueOnce(8).mockResolvedValueOnce(10);

      const result = await service.checkEligibility('cust-1', 'game-1');

      expect(result.eligible).toBe(true);
      expect(result.limits.daily).toEqual({ used: 8, max: null });
      expect(result.limits.weekly).toEqual({ used: 10, max: 20 });
    });

    it('still enforces the weekly allowance', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.gameSession.count.mockResolvedValueOnce(8).mockResolvedValueOnce(20);

      const result = await service.checkEligibility('cust-1', 'game-1');

      expect(result.eligible).toBe(false);
      expect(result.limits.daily.max).toBeNull();
    });

    it('should throw if no active game', async () => {
      mockPrisma.game.findFirst.mockResolvedValue(null);
      await expect(service.checkEligibility('cust-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('startGame', () => {
    it('should start a game session and return boxes', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', status: 'Active', isActive: true, metadata: {}, boxes: [] });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      mockPrisma.gameConfig.findFirst.mockResolvedValue({ id: 'cfg-1', gameId: 'game-1', status: 'Active', isActive: true, config: [{ index: 0, hasReward: true, rewardId: 'rw-1' }] });
      mockPrisma.gameSession.create.mockResolvedValue({ id: 'sess-1', startedAt: new Date(), config: { gameId: 'game-1' } });

      const result = await service.startGame('cust-1', { gameId: 'game-1' });

      expect(result).toHaveProperty('sessionId');
      expect(result).toHaveProperty('boxes');
      expect(mockPrisma.gameSession.create).toHaveBeenCalled();
    });

    it('should assign the configured box for each customer game attempt', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValueOnce(1);
      mockPrisma.gameConfig.findFirst.mockResolvedValue({
        id: 'cfg-1',
        gameId: 'game-1',
        status: 'Active',
        isActive: true,
        config: { boxes: [{}, {}, {}, {}] },
      });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        status: 'Active',
        isActive: true,
        boxes: [],
        metadata: {
          adminConfig: {
            dropControl: { mode: 'configured', sequence: [3, 1] },
            plinko: { pegDensity: 'low', ballSpeed: 'fast', bounce: 0.75 },
          },
        },
      } as any);
      mockPrisma.gameSession.create.mockResolvedValue({ id: 'sess-2', startedAt: new Date() });

      const result = await service.startGame('cust-1', { gameId: 'game-1' });

      expect(result.physicsConfig).toEqual({ pegDensity: 'low', ballSpeed: 'fast', bounce: 0.75 });
      expect(mockPrisma.gameSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            attemptNumber: 2,
            metadata: expect.objectContaining({ targetBoxIndex: 1 }),
          }),
        }),
      );
    });

    it('should assign a server-random box when random mode is selected', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      mockPrisma.gameConfig.findFirst.mockResolvedValue({
        id: 'cfg-1',
        gameId: 'game-1',
        status: 'Active',
        isActive: true,
        config: { boxes: [{}, {}, {}, {}] },
      });
      mockPrisma.game.findUnique.mockResolvedValue({
        id: 'game-1',
        status: 'Active',
        isActive: true,
        boxes: [],
        metadata: { adminConfig: { dropControl: { mode: 'random' } } },
      } as any);
      mockPrisma.gameSession.create.mockResolvedValue({ id: 'sess-3', startedAt: new Date() });

      await service.startGame('cust-1', { gameId: 'game-1' });
      expect(mockPrisma.gameSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({ targetBoxIndex: expect.any(Number) }),
          }),
        }),
      );
    });

    it('should reject a game configuration without boxes', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', status: 'Active', isActive: true, metadata: {}, boxes: [] });
      mockPrisma.gameSession.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      mockPrisma.gameConfig.findFirst.mockResolvedValue({
        id: 'cfg-1',
        gameId: 'game-1',
        status: 'Active',
        isActive: true,
        config: { boxes: [] },
      });

      await expect(service.startGame('cust-1', { gameId: 'game-1' })).rejects.toThrow(BadRequestException);
      expect(mockPrisma.gameSession.create).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not eligible', async () => {
      mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1', name: 'Ball Drop', type: 'BallDrop' });
      mockPrisma.game.findUnique.mockResolvedValue({ id: 'game-1', status: 'Active', isActive: true, metadata: {}, boxes: [] });
      mockPrisma.gameSession.count.mockResolvedValueOnce(5).mockResolvedValueOnce(20);

      await expect(service.startGame('cust-1', { gameId: 'game-1' })).rejects.toThrow(ForbiddenException);
    });
  });

  describe('processDrop', () => {
    it('should process a winning drop', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1', customerId: 'cust-1', endedAt: null,
        config: { name: 'Ball Drop' },
        metadata: { boxes: [{ index: 0, hasReward: true, rewardId: 'rw-1' }] },
      });
      mockPrisma.reward.findFirst.mockResolvedValue({ id: 'rw-1', name: 'Free Coffee', type: 'Voucher', value: 5 });
      mockPrisma.gameSession.update.mockResolvedValue({});
      mockPrisma.customerActivityLog.create.mockResolvedValue({});

      const result: any = await service.processDrop('cust-1', { sessionId: 'sess-1', boxIndex: 0 });

      expect(result.isWin).toBe(true);
      expect(result.reward.name).toBe('Free Coffee');
    });

    it('should process a losing drop', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1', customerId: 'cust-1', endedAt: null,
        config: { name: 'Ball Drop' },
        metadata: { boxes: [{ index: 0, hasReward: false, label: 'Try Again' }] },
      });
      mockPrisma.gameSession.update.mockResolvedValue({});
      mockPrisma.customerActivityLog.create.mockResolvedValue({});

      const result: any = await service.processDrop('cust-1', { sessionId: 'sess-1', boxIndex: 0 });

      expect(result.isWin).toBe(false);
      expect(result.reward).toBeNull();
    });

    it('should throw on invalid session', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue(null);
      await expect(service.processDrop('cust-1', { sessionId: 'bad', boxIndex: 0 })).rejects.toThrow(NotFoundException);
    });

    it('should ignore a client-supplied box index and use the server-assigned target', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1', customerId: 'cust-1', endedAt: null,
        config: { name: 'Ball Drop' },
        metadata: {
          boxes: [{ index: 0, hasReward: false, label: 'Assigned box' }, { index: 1, hasReward: true, rewardId: 'rw-1' }],
          targetBoxIndex: 0,
        },
      });
      mockPrisma.gameSession.update.mockResolvedValue({});
      mockPrisma.customerActivityLog.create.mockResolvedValue({});

      const result: any = await service.processDrop('cust-1', { sessionId: 'sess-1', boxIndex: 1 });

      expect(result.isWin).toBe(false);
      expect(result.animation.landingSlot).toBe(0);
      expect(result.box.label).toBe('Box 1');
    });

    it('should reject a session without configured boxes', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1', customerId: 'cust-1', endedAt: null,
        config: { name: 'Ball Drop' },
        metadata: { boxes: [] },
      });

      await expect(service.processDrop('cust-1', { sessionId: 'sess-1' })).rejects.toThrow(BadRequestException);
    });

    it('should return the stored landing box on duplicate drop requests', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1',
        customerId: 'cust-1',
        endedAt: new Date(),
        isWin: false,
        result: { boxIndex: 2, box: { label: 'Assigned box' } },
        metadata: { targetBoxIndex: 2 },
        reward: null,
      });

      const result: any = await service.processDrop('cust-1', { sessionId: 'sess-1' });

      expect(result.duplicate).toBe(true);
      expect(result.animation.landingSlot).toBe(2);
    });
  });

  describe('trackRewardCtaClick', () => {
    it('records a click only for the current player’s completed reward session', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-cta',
        gameId: 'game-1',
        businessId: 'biz-1',
        config: null,
        reward: {
          id: 'reward-1',
          name: 'Coffee',
          isActive: true,
          deletedAt: null,
          metadata: { affiliateLink: 'https://example.test', ctaLabel: 'Get Now' },
        },
      });
      mockPrisma.analyticsEvent.create.mockResolvedValue({ id: 'event-1' });

      const result = await service.trackRewardCtaClick('cust-1', 'sess-cta');

      expect(result).toEqual({ tracked: true });
      expect(mockPrisma.gameSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sess-cta', customerId: 'cust-1', isWin: true, endedAt: { not: null } },
        }),
      );
      expect(mockPrisma.analyticsEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventName: 'cta_click',
          entityType: 'business',
          entityId: 'biz-1',
          customerId: 'cust-1',
          sessionId: 'sess-cta',
        }),
      });
    });
  });

  describe('claimReward', () => {
    it('should claim reward and return its configured CTA', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue({
        id: 'sess-1', customerId: 'cust-1', isWin: true, endedAt: new Date(),
        reward: {
          id: 'rw-1',
          name: 'Free Coffee',
          type: 'Voucher',
          value: 5,
          imageUrl: null,
          metadata: { affiliateLink: 'https://example.test/coffee', ctaLabel: 'Get Coffee' },
        },
      });
      mockPrisma.customerReward.findFirst.mockResolvedValue(null);
      mockPrisma.customerReward.create.mockResolvedValue({
        id: 'cr-1',
        reward: {
          id: 'rw-1',
          name: 'Free Coffee',
          type: 'Voucher',
          value: 5,
          imageUrl: null,
          metadata: { affiliateLink: 'https://example.test/coffee', ctaLabel: 'Get Coffee' },
        },
        expiresAt: new Date(),
      });

      const result: any = await service.claimReward('cust-1', { sessionId: 'sess-1' });

      expect(result.id).toBe('cr-1');
      expect(result.actionUrl).toBe('https://example.test/coffee');
      expect(result.ctaLabel).toBe('Get Coffee');
      expect(result).not.toHaveProperty('qrData');
      expect(result).toHaveProperty('reward');
    });

    it('should throw if no winning session', async () => {
      mockPrisma.gameSession.findFirst.mockResolvedValue(null);
      await expect(service.claimReward('cust-1', { sessionId: 'bad' })).rejects.toThrow(NotFoundException);
    });
  });
});
