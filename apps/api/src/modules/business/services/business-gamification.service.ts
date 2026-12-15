import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class BusinessGamificationService {
  constructor(private prisma: PrismaService) {}

  async getGames(businessId: string) {
    const [businessLocations, legacyLocations, games] = await Promise.all([
      this.prisma.businessLocation.findMany({
        where: {
          businessId,
          isActive: true,
          deletedAt: null,
          business: { isActive: true, deletedAt: null },
        },
        select: { city: true },
      }),
      this.prisma.location.findMany({
        where: {
          businessId,
          deletedAt: null,
          business: { isActive: true, deletedAt: null },
        },
        select: { city: true },
      }),
      this.prisma.game.findMany({
        where: {
          ledBy: 'Business',
          status: 'Active',
          isActive: true,
          deletedAt: null,
          OR: [{ startAt: null }, { startAt: { lte: new Date() } }],
          AND: [
            { OR: [{ endAt: null }, { endAt: { gte: new Date() } }] },
            {
              OR: [
                { businessTargetScope: 'All' },
                { businessTargetScope: 'Specific', targetBusinessId: businessId },
              ],
            },
          ],
        },
        include: {
          locationRule: true,
          boxes: { orderBy: { order: 'asc' }, include: { reward: true } },
          _count: { select: { sessions: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const cities = new Set(
      [...(businessLocations ?? []), ...(legacyLocations ?? [])]
        .map(({ city }) => city.trim().toLocaleLowerCase())
        .filter(Boolean),
    );
    const eligibleGames = games.filter((game) => {
      if (game.locationRule?.scope !== 'Cities') return true;
      if (cities.size === 0) return false;
      const eligibleCities = new Set(game.locationRule.cities.map((city) => city.trim().toLocaleLowerCase()));
      return [...cities].some((city) => eligibleCities.has(city));
    });

    return Promise.all(eligibleGames.map(async (game) => {
      const participation = await this.prisma.businessGameParticipation.upsert({
        where: { gameId_businessId: { gameId: game.id, businessId } },
        update: {},
        create: { gameId: game.id, businessId },
        include: { rewards: { include: { reward: true } } },
      });
      const rewardByBox = new Map(participation.rewards.map((assignment) => [assignment.gameBoxId, assignment.reward]));
      return {
        ...game,
        participation: { id: participation.id, status: participation.status },
        boxes: game.boxes.map((box) => ({
          id: box.id,
          order: box.order,
          label: box.label,
          rewardSource: box.rewardSource,
          rewardId: box.rewardSource === 'Business'
            ? participation.rewards.find((assignment) => assignment.gameBoxId === box.id)?.rewardId ?? null
            : box.rewardId,
          reward: box.rewardSource === 'Business'
            ? rewardByBox.get(box.id) ?? null
            : box.reward,
        })),
        playUrl: `/play?game=${encodeURIComponent(game.slug)}&businessId=${encodeURIComponent(businessId)}`,
      };
    }));
  }

  async saveRewards(businessId: string, gameId: string, assignments: { gameBoxId: string; rewardId: string }[]) {
    const game = (await this.getGames(businessId)).find((candidate) => candidate.id === gameId);
    if (!game) throw new NotFoundException('Eligible game not found');

    const requiredBoxes = game.boxes.filter((box) => box.rewardSource === 'Business');
    const requiredBoxIds = new Set(requiredBoxes.map((box) => box.id));
    if (assignments.some(({ gameBoxId }) => !requiredBoxIds.has(gameBoxId))) {
      throw new BadRequestException('Rewards can only be assigned to business-supplied boxes');
    }
    if (new Set(assignments.map(({ gameBoxId }) => gameBoxId)).size !== assignments.length) {
      throw new BadRequestException('A reward box can only be assigned once');
    }

    const rewardIds = [...new Set(assignments.map(({ rewardId }) => rewardId))];
    const rewards = rewardIds.length
      ? await this.prisma.reward.findMany({
          where: {
            id: { in: rewardIds },
            deletedAt: null,
            isActive: true,
            inventories: { some: { businessId } },
          },
          select: { id: true },
        })
      : [];
    if (rewards.length !== rewardIds.length) {
      throw new BadRequestException('Choose active rewards owned by this business');
    }

    const participation = await this.prisma.businessGameParticipation.findUniqueOrThrow({
      where: { gameId_businessId: { gameId, businessId } },
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.businessGameReward.deleteMany({ where: { participationId: participation.id } });
      if (assignments.length) {
        await tx.businessGameReward.createMany({
          data: assignments.map(({ gameBoxId, rewardId }) => ({
            participationId: participation.id,
            gameBoxId,
            rewardId,
          })),
        });
      }
      await tx.businessGameParticipation.update({
        where: { id: participation.id },
        data: { status: 'Pending' },
      });
    });

    return this.getGames(businessId);
  }

  async updateParticipationStatus(businessId: string, gameId: string, status: 'Active' | 'Inactive') {
    const game = (await this.getGames(businessId)).find((candidate) => candidate.id === gameId);
    if (!game) throw new NotFoundException('Eligible game not found');
    const participation = await this.prisma.businessGameParticipation.findUniqueOrThrow({
      where: { gameId_businessId: { gameId, businessId } },
      include: { rewards: { include: { reward: true } } },
    });

    if (status === 'Active') {
      const businessBoxIds = new Set(
        game.boxes.filter((box) => box.rewardSource === 'Business').map((box) => box.id),
      );
      const hasActiveReward = participation.rewards.some(
        (assignment) =>
          businessBoxIds.has(assignment.gameBoxId) &&
          assignment.reward.isActive &&
          !assignment.reward.deletedAt,
      );
      if (!hasActiveReward) {
        throw new BadRequestException(
          'Assign at least one active reward to a business-supplied box before activating. Other boxes may remain empty.',
        );
      }
    }

    return this.prisma.businessGameParticipation.update({
      where: { id: participation.id },
      data: { status },
    });
  }

  async createGame() {
    throw new ForbiddenException('Games are created and controlled by platform administrators');
  }
}
