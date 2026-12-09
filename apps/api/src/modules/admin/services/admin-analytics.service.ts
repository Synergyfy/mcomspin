import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class AdminAnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getAnalytics(query: { period?: string; from?: string; to?: string }) {
    const { period = 'daily' } = query;

    const [
      totalPlays,
      uniquePlayers,
      rewardsIssued,
      rewardsRedeemed,
      activeBusinesses,
      topBusinesses,
      topRewards,
    ] = await Promise.all([
      this.prisma.gameSession.count(),
      this.prisma.gameSession.groupBy({ by: ['customerId'] }).then((r) => r.length),
      this.prisma.customerReward.count(),
      this.prisma.rewardRedemption.count(),
      this.prisma.business.count({ where: { isActive: true } }),
      this.prisma.business.findMany({
        take: 5,
        orderBy: { rewards: { _count: 'desc' } },
        select: { id: true, name: true, _count: { select: { rewards: true } } },
      }),
      this.prisma.reward.findMany({
        take: 5,
        orderBy: { redemptions: { _count: 'desc' } },
        select: { id: true, name: true, _count: { select: { redemptions: true, inventories: true } } },
      }),
    ]);

    return {
      cards: {
        totalPlays,
        uniquePlayers,
        rewardsIssued,
        rewardsRedeemed,
        activeBusinesses,
      },
      charts: {
        period,
        topBusinesses,
        topRewards,
      },
    };
  }
}
