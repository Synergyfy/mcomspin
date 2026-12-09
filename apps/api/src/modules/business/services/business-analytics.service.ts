import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class BusinessAnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getAnalytics(businessId: string) {
    const [totalPlays, totalWins, totalCtaClicks, clickedSessions, recentCtaClicks, customerSessions] =
      await Promise.all([
        this.prisma.gameSession.count({ where: { config: { businessId } } }),
        this.prisma.gameSession.count({ where: { config: { businessId }, isWin: true } }),
        this.prisma.analyticsEvent.count({
          where: { eventName: 'cta_click', entityType: 'business', entityId: businessId },
        }),
        this.prisma.analyticsEvent.groupBy({
          by: ['sessionId'],
          where: {
            eventName: 'cta_click',
            entityType: 'business',
            entityId: businessId,
            sessionId: { not: null },
          },
        }),
        this.prisma.analyticsEvent.findMany({
          where: { eventName: 'cta_click', entityType: 'business', entityId: businessId },
          orderBy: { timestamp: 'desc' },
          take: 10,
          select: { id: true, properties: true, timestamp: true },
        }),
        this.prisma.gameSession.groupBy({
          by: ['customerId'],
          where: { config: { businessId } },
          _count: { customerId: true },
        }),
      ]);

    const ctaClickRate =
      totalWins > 0
        ? Number(((clickedSessions.length / totalWins) * 100).toFixed(2))
        : 0;

    const totalCustomers = customerSessions.length;
    const returningCustomers = customerSessions.filter(
      (s) => s._count.customerId > 1,
    ).length;
    const newCustomers = totalCustomers - returningCustomers;
    const newPct =
      totalCustomers > 0 ? Math.round((newCustomers / totalCustomers) * 100) : 0;
    const returningPct = totalCustomers > 0 ? 100 - newPct : 0;

    return {
      campaignStats: [
        { label: 'Total Plays', value: totalPlays.toLocaleString(), change: '', trend: 'neutral' },
        { label: 'Total Wins', value: totalWins.toLocaleString(), change: '', trend: 'neutral' },
        { label: 'CTA Clicks', value: totalCtaClicks.toLocaleString(), change: '', trend: 'neutral' },
        { label: 'Win-to-CTA Rate', value: `${ctaClickRate}%`, change: '', trend: 'neutral' },
      ],
      recentCtaClicks: recentCtaClicks.map((event) => {
        const properties = event.properties && typeof event.properties === 'object'
          ? event.properties as Record<string, unknown>
          : {};
        return {
          id: event.id,
          rewardName: typeof properties.rewardName === 'string' ? properties.rewardName : 'Reward',
          ctaLabel: typeof properties.ctaLabel === 'string' ? properties.ctaLabel : 'Get Now',
          clickedAt: event.timestamp,
        };
      }),
      customerMetrics: [
        {
          label: 'First-time Players',
          value: newCustomers.toLocaleString(),
          percentage: newPct,
          color: '#f97316',
        },
        {
          label: 'Repeat Players',
          value: returningCustomers.toLocaleString(),
          percentage: returningPct,
          color: '#1a1a1a',
        },
      ],
      totalCustomers,
    };
  }
}
