import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateRewardDto } from '../dto/create-reward.dto';
import { UpdateRewardDto } from '../dto/update-reward.dto';

@Injectable()
export class AdminRewardsService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 20, search } = query;
    const where: any = { deletedAt: null, createdByBusinessId: null };

    if (search) where.name = { contains: search, mode: 'insensitive' };

    const [data, total] = await Promise.all([
      this.prisma.reward.findMany({
        where,
        include: {
          _count: { select: { inventories: true, redemptions: true } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reward.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, createdByBusinessId: null },
      include: { inventories: { include: { business: true } }, redemptions: { take: 10 } },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    return reward;
  }

  async create(dto: CreateRewardDto) {
    const metadata = {
      ...(dto.metadata ?? {}),
      ...(dto.affiliateLink ? { affiliateLink: dto.affiliateLink } : {}),
      ...(dto.ctaLabel ? { ctaLabel: dto.ctaLabel } : {}),
    };
    return this.prisma.reward.create({
      data: {
        name: dto.name,
        description: dto.description,
        value: Number(dto.value),
        currency: dto.currency,
        imageUrl: dto.imageUrl,
        isActive: dto.isActive,
        metadata: Object.keys(metadata).length ? metadata : undefined,
      },
    });
  }

  async update(id: string, dto: UpdateRewardDto) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, createdByBusinessId: null },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    if (dto.isActive === false) {
      const activeAssignments = await this.prisma.gameBox.count({
        where: { rewardId: id, game: { status: 'Active', isActive: true } },
      });
      if (activeAssignments > 0) {
        throw new BadRequestException('Pause games using this reward before deactivating it');
      }
    }

    return this.prisma.reward.update({
      where: { id },
      data: {
        ...dto,
        value: dto.value ? Number(dto.value) : undefined,
      },
    });
  }

  async remove(id: string) {
    const reward = await this.prisma.reward.findFirst({
      where: { id, createdByBusinessId: null },
    });
    if (!reward) throw new NotFoundException('Reward not found');
    const [gameBoxes, businessAssignments] = await Promise.all([
      this.prisma.gameBox.count({ where: { rewardId: id } }),
      this.prisma.businessGameReward.count({ where: { rewardId: id } }),
    ]);
    if (gameBoxes + businessAssignments > 0) {
      throw new BadRequestException('This reward is assigned to a game. Remove it from the game before deleting it.');
    }

    await this.prisma.reward.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
