import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

type AnalyticsQuery = { period?: string; from?: string; to?: string };
type DateRange = { from: Date; to: Date; period: string };

@Injectable()
export class AdminAnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getAnalytics(query: AnalyticsQuery = {}) {
    const range = this.getDateRange(query);
    const dateFilter = { gte: range.from, lte: range.to };
    const sessionFilter = { startedAt: dateFilter };
    const completedSessionFilter = { ...sessionFilter, endedAt: { not: null } };

    const [
      gameStarts,
      completedPlays,
      uniquePlayerGroups,
      wins,
      ctaClicks,
      rewardsIssued,
      rewardsRedeemed,
      activeBusinesses,
      gamePlayGroups,
      gameWinGroups,
      businessPlayGroups,
      businessCtaGroups,
    ] = await Promise.all([
      this.prisma.gameSession.count({ where: sessionFilter }),
      this.prisma.gameSession.count({ where: completedSessionFilter }),
      this.prisma.gameSession.groupBy({
        by: ['customerId'],
        where: sessionFilter,
      }),
      this.prisma.gameSession.count({
        where: { ...completedSessionFilter, isWin: true },
      }),
      this.prisma.analyticsEvent.count({
        where: { eventName: 'cta_click', timestamp: dateFilter },
      }),
      this.prisma.customerReward.count({ where: { earnedAt: dateFilter } }),
      this.prisma.customerReward.count({ where: { usedAt: dateFilter } }),
      this.prisma.business.count({ where: { isActive: true, deletedAt: null } }),
      this.prisma.gameSession.groupBy({
        by: ['gameId'],
        where: completedSessionFilter,
        _count: { id: true },
      }),
      this.prisma.gameSession.groupBy({
        by: ['gameId'],
        where: { ...completedSessionFilter, isWin: true },
        _count: { id: true },
      }),
      this.prisma.gameSession.groupBy({
        by: ['businessId'],
        where: { ...completedSessionFilter, businessId: { not: null } },
        _count: { id: true },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['entityId'],
        where: {
          eventName: 'cta_click',
          entityType: 'business',
          timestamp: dateFilter,
        },
        _count: { id: true },
      }),
    ]);

    const gameIds = gamePlayGroups.map(({ gameId }) => gameId);
    const businessIds = [
      ...new Set([
        ...businessPlayGroups.map(({ businessId }) => businessId).filter(Boolean),
        ...businessCtaGroups.map(({ entityId }) => entityId).filter(Boolean),
      ].filter((id): id is string => typeof id === 'string')),
    ];
    const [games, businesses] = await Promise.all([
      gameIds.length
        ? this.prisma.game.findMany({
            where: { id: { in: gameIds } },
            select: { id: true, name: true },
          })
        : [],
      businessIds.length
        ? this.prisma.business.findMany({
            where: { id: { in: businessIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const gameNameById = new Map(games.map(({ id, name }) => [id, name]));
    const winsByGame = new Map(
      gameWinGroups.map(({ gameId, _count }) => [gameId, _count.id]),
    );
    const topGames = gamePlayGroups
      .map(({ gameId, _count }) => {
        const plays = _count.id;
        const gameWins = winsByGame.get(gameId) ?? 0;
        return {
          id: gameId,
          name: gameNameById.get(gameId) ?? 'Deleted game',
          plays,
          wins: gameWins,
          winRate: this.percentage(gameWins, plays),
        };
      })
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 10);

    const businessPlayCounts = new Map(
      businessPlayGroups
        .filter(({ businessId }) => businessId)
        .map(({ businessId, _count }) => [businessId!, _count.id]),
    );
    const businessCtaCounts = new Map(
      businessCtaGroups
        .filter(({ entityId }) => entityId)
        .map(({ entityId, _count }) => [entityId!, _count.id]),
    );
    const businessNameById = new Map(businesses.map(({ id, name }) => [id, name]));
    const topBusinesses = businessIds
      .map((id) => ({
        id,
        name: businessNameById.get(id) ?? 'Deleted business',
        plays: businessPlayCounts.get(id) ?? 0,
        ctaClicks: businessCtaCounts.get(id) ?? 0,
      }))
      .sort((a, b) => b.plays - a.plays || b.ctaClicks - a.ctaClicks)
      .slice(0, 10);

    return {
      period: range.period,
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      cards: {
        gameStarts,
        completedPlays,
        uniquePlayers: uniquePlayerGroups.length,
        wins,
        winRate: this.percentage(wins, completedPlays),
        ctaClicks,
        rewardsIssued,
        rewardsRedeemed,
        activeBusinesses,
      },
      charts: { topGames, topBusinesses },
    };
  }

  private getDateRange(query: AnalyticsQuery): DateRange {
    const now = new Date();
    const period = query.period ?? '30d';
    const periodDays: Record<string, number | null> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      all: null,
      daily: 1,
      weekly: 7,
      monthly: 30,
    };
    if (!(period in periodDays)) {
      throw new BadRequestException('Analytics period must be 7d, 30d, 90d, or all');
    }

    const days = periodDays[period];
    const defaultFrom = days === null
      ? new Date(0)
      : new Date(now.getTime() - (days ?? 30) * 24 * 60 * 60 * 1000);
    const from = query.from ? this.parseDate(query.from, 'from', false) : defaultFrom;
    const to = query.to ? this.parseDate(query.to, 'to', true) : now;
    if (from > to) {
      throw new BadRequestException('Analytics from date must be earlier than or equal to to date');
    }

    return { from, to, period };
  }

  private parseDate(value: string, field: 'from' | 'to', inclusiveDayEnd: boolean) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`Invalid analytics ${field} date`);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      if (inclusiveDayEnd) date.setUTCHours(23, 59, 59, 999);
      else date.setUTCHours(0, 0, 0, 0);
    }
    return date;
  }

  private percentage(numerator: number, denominator: number) {
    return denominator > 0
      ? Number(((numerator / denominator) * 100).toFixed(2))
      : 0;
  }
}
