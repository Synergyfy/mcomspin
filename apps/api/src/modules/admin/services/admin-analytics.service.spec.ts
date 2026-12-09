import { BadRequestException } from '@nestjs/common';
import { AdminAnalyticsService } from './admin-analytics.service';

describe('AdminAnalyticsService', () => {
  const now = new Date('2025-02-10T12:00:00.000Z');

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns date-filtered activity and aggregates by game and business', async () => {
    const prisma = {
      gameSession: {
        count: jest.fn()
          .mockResolvedValueOnce(10)
          .mockResolvedValueOnce(7)
          .mockResolvedValueOnce(2),
        groupBy: jest.fn()
          .mockResolvedValueOnce([{ customerId: 'customer-1' }, { customerId: 'customer-2' }])
          .mockResolvedValueOnce([
            { gameId: 'game-1', _count: { id: 5 } },
            { gameId: 'game-2', _count: { id: 2 } },
          ])
          .mockResolvedValueOnce([{ gameId: 'game-1', _count: { id: 2 } }])
          .mockResolvedValueOnce([{ businessId: 'business-1', _count: { id: 3 } }]),
      },
      analyticsEvent: {
        count: jest.fn().mockResolvedValue(4),
        groupBy: jest.fn().mockResolvedValue([{ entityId: 'business-1', _count: { id: 4 } }]),
      },
      customerReward: {
        count: jest.fn().mockResolvedValueOnce(6).mockResolvedValueOnce(3),
      },
      business: { count: jest.fn().mockResolvedValue(8), findMany: jest.fn().mockResolvedValue([{ id: 'business-1', name: 'Cafe' }]) },
      game: { findMany: jest.fn().mockResolvedValue([{ id: 'game-1', name: 'Drop' }, { id: 'game-2', name: 'Spin' }]) },
    } as any;
    const service = new AdminAnalyticsService(prisma);

    const result = await service.getAnalytics({ period: '7d' });

    const range = {
      gte: new Date('2025-02-03T12:00:00.000Z'),
      lte: now,
    };
    expect(prisma.gameSession.count).toHaveBeenNthCalledWith(1, { where: { startedAt: range } });
    expect(prisma.gameSession.groupBy).toHaveBeenNthCalledWith(1, {
      by: ['customerId'],
      where: { startedAt: range },
    });
    expect(prisma.analyticsEvent.count).toHaveBeenCalledWith({
      where: { eventName: 'cta_click', timestamp: range },
    });
    expect(result.cards).toEqual({
      gameStarts: 10,
      completedPlays: 7,
      uniquePlayers: 2,
      wins: 2,
      winRate: 28.57,
      ctaClicks: 4,
      rewardsIssued: 6,
      rewardsRedeemed: 3,
      activeBusinesses: 8,
    });
    expect(result.charts.topGames).toEqual([
      { id: 'game-1', name: 'Drop', plays: 5, wins: 2, winRate: 40 },
      { id: 'game-2', name: 'Spin', plays: 2, wins: 0, winRate: 0 },
    ]);
    expect(result.charts.topBusinesses).toEqual([
      { id: 'business-1', name: 'Cafe', plays: 3, ctaClicks: 4 },
    ]);
  });

  it('rejects invalid date ranges', async () => {
    const service = new AdminAnalyticsService({} as any);

    await expect(service.getAnalytics({ period: '7d', from: '2025-02-11', to: '2025-02-10' }))
      .rejects.toThrow(BadRequestException);
  });
});
