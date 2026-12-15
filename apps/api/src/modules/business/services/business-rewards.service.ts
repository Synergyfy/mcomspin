import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class BusinessRewardsService {
  constructor(private prisma: PrismaService) {}

  async findAll(businessId: string, query: { page?: number; limit?: number; type?: string }) {
    const { page = 1, limit = 20, type } = query;
    const where: any = { deletedAt: null, inventories: { some: { businessId } } };
    if (type) where.type = type;

    const [data, total] = await Promise.all([
      this.prisma.reward.findMany({
        where,
        include: {
          inventories: { where: { businessId } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reward.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getStats(businessId: string) {
    const rewardWhere = {
      deletedAt: null,
      inventories: { some: { businessId } },
    };
    const [visibleAssets, pausedRewards, inventory] = await Promise.all([
      this.prisma.reward.count({ where: { ...rewardWhere, isActive: true } }),
      this.prisma.reward.count({ where: { ...rewardWhere, isActive: false } }),
      this.prisma.rewardInventory.aggregate({
        where: { businessId, reward: { deletedAt: null } },
        _sum: { totalStock: true },
      }),
    ]);

    return {
      visibleAssets,
      pausedRewards,
      totalInventory: inventory._sum.totalStock ?? 0,
      expiringSoon: null,
    };
  }

  async findOne(businessId: string, id: string) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, inventories: { some: { businessId } } },
      include: { inventories: { where: { businessId } } },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    return reward;
  }

  async create(businessId: string, dto: any) {
    const metadata = {
      ...(dto.metadata ?? {}),
      ...(dto.couponCode ? { couponCode: dto.couponCode } : {}),
      ...(dto.affiliateLink ? { affiliateLink: dto.affiliateLink } : {}),
      ...(dto.ctaLabel ? { ctaLabel: dto.ctaLabel } : {}),
    };

    const reward = await this.prisma.reward.create({
      data: {
        name: dto.name,
        description: dto.description,
        type: dto.type,
        value: dto.value ? Number(dto.value) : 0,
        currency: dto.currency,
        imageUrl: dto.imageUrl,
        metadata: Object.keys(metadata).length ? metadata : undefined,
        inventories: {
          create: {
            businessId,
            totalStock: dto.totalStock ?? 0,
            lowStockThreshold: dto.lowStockThreshold ?? 5,
          },
        },
      },
    });

    return reward;
  }

  async update(businessId: string, id: string, dto: any) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, inventories: { some: { businessId } } },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    if (dto.isActive === false) {
      const activeAssignments = await this.prisma.businessGameReward.count({
        where: { rewardId: id, participation: { status: 'Active' } },
      });
      if (activeAssignments > 0) {
        throw new BadRequestException('Deactivate game participation before pausing this reward');
      }
    }

    return this.prisma.reward.update({
      where: { id },
      data: { name: dto.name, description: dto.description, isActive: dto.isActive },
    });
  }

  async remove(businessId: string, id: string) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, inventories: { some: { businessId } } },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    const assignments = await this.prisma.businessGameReward.count({ where: { rewardId: id } });
    if (assignments > 0) {
      throw new BadRequestException('This reward is assigned to a game. Remove it from the game before deleting it.');
    }

    await this.prisma.reward.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
