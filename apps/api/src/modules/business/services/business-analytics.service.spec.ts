import { BusinessAnalyticsService } from './business-analytics.service';

describe('BusinessAnalyticsService', () => {
  it('reports CTA click totals and recent CTA activity instead of redemption metrics', async () => {
    const prisma = {
      gameSession: {
        count: jest.fn().mockResolvedValueOnce(100).mockResolvedValueOnce(40),
        groupBy: jest.fn().mockResolvedValue([
          { _count: { customerId: 2 } },
          { _count: { customerId: 1 } },
        ]),
      },
      analyticsEvent: {
        count: jest.fn().mockResolvedValue(12),
        groupBy: jest.fn().mockResolvedValue([{ sessionId: 'session-1' }, { sessionId: 'session-2' }]),
        findMany: jest.fn().mockResolvedValue([{
          id: 'click-1',
          properties: { rewardName: 'Coffee', ctaLabel: 'Get Now' },
          timestamp: new Date('2026-12-09T08:00:00Z'),
        }]),
      },
    } as any;
    const service = new BusinessAnalyticsService(prisma);

    const result = await service.getAnalytics('business-1');

    expect(result.campaignStats).toContainEqual(
      expect.objectContaining({ label: 'CTA Clicks', value: '12' }),
    );
    expect(result.campaignStats).toContainEqual(
      expect.objectContaining({ label: 'Win-to-CTA Rate', value: '5%' }),
    );
    expect(result.campaignStats.some(({ label }) => label.toLowerCase().includes('redemption'))).toBe(false);
    expect(result.recentCtaClicks).toEqual([
      expect.objectContaining({ rewardName: 'Coffee', ctaLabel: 'Get Now' }),
    ]);
  });
});
