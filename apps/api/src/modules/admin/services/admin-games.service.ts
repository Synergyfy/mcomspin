import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GameStatus } from '@prisma/client';
import { createHmac } from 'crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateGameDto, GameBoxDto } from '../dto/create-game.dto';
import { UpdateGameDto } from '../dto/update-game.dto';

const GAME_INCLUDE = {
  boxes: { orderBy: { order: 'asc' as const }, include: { reward: true } },
  locationRule: true,
  targetBusiness: { select: { id: true, name: true, isActive: true } },
  configs: true,
  _count: { select: { sessions: true } },
};

@Injectable()
export class AdminGamesService {
  private readonly logger = new Logger(AdminGamesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async findAll(query: {
    search?: string;
    status?: string;
    ledBy?: string;
    type?: string;
  } = {}) {
    const games = await this.prisma.game.findMany({
      where: {
        deletedAt: null,
        ...(query.status ? { status: query.status as GameStatus } : {}),
        ...(query.ledBy ? { ledBy: query.ledBy } : {}),
        ...(query.type ? { type: query.type as any } : {}),
        ...(query.search
          ? { name: { contains: query.search, mode: 'insensitive' } }
          : {}),
      },
      include: GAME_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: games.map((game) => this.withDerived(game)),
      total: games.length,
    };
  }

  async findOne(id: string) {
    const game = await this.prisma.game.findFirst({
      where: { id, deletedAt: null },
      include: GAME_INCLUDE,
    });
    if (!game) throw new NotFoundException('Game not found');
    return this.withDerived(game);
  }

  async create(dto: CreateGameDto) {
    this.assertBoxesValid(dto.boxes, dto.fallMode);
    this.assertBusinessRewardBox(dto.boxes, dto.ledBy);
    const businessTargetScope =
      dto.ledBy === 'Business' ? dto.businessTargetScope ?? 'All' : 'All';
    const targetBusinessId =
      businessTargetScope === 'Specific' ? dto.targetBusinessId ?? null : null;
    await this.assertBusinessTarget(businessTargetScope, targetBusinessId);

    const status = dto.status ?? GameStatus.Draft;
    if (status === GameStatus.Active) {
      await this.assertActivatableBoxes(dto.boxes, dto.ledBy, dto.fallMode);
    }
    const slug = await this.uniqueSlug(dto.slug || dto.name);

    const game = await this.prisma.$transaction(async (tx) => {
      const created = await tx.game.create({
        data: {
          name: dto.name,
          slug,
          type: dto.type,
          description: dto.description ?? null,
          ledBy: dto.ledBy,
          businessTargetScope,
          targetBusinessId,
          fallMode: dto.fallMode,
          status,
          isActive: dto.isActive ?? status === GameStatus.Active,
          startAt: dto.startAt ? new Date(dto.startAt) : null,
          endAt: dto.endAt ? new Date(dto.endAt) : null,
          imageUrl: dto.imageUrl ?? null,
          rules: (dto.rules as any) ?? undefined,
          visualConfig: (dto.visualConfig as any) ?? undefined,
          metadata: (dto.metadata as any) ?? undefined,
          boxes: {
            create: dto.boxes.map((box) => this.boxData(box)),
          },
          ...(dto.locationRule
            ? {
                locationRule: {
                  create: {
                    scope: dto.locationRule.scope,
                    cities: dto.locationRule.cities ?? [],
                  },
                },
              }
            : {}),
        },
        include: GAME_INCLUDE,
      });
      return created;
    });

    return this.withDerived(game);
  }

  async update(id: string, dto: UpdateGameDto) {
    const game = await this.prisma.game.findFirst({
      where: { id, deletedAt: null },
    });
    if (!game) throw new NotFoundException('Game not found');

    const changesBusinessTarget =
      dto.ledBy !== undefined ||
      dto.businessTargetScope !== undefined ||
      dto.targetBusinessId !== undefined;
    const businessTargetScope = changesBusinessTarget
      ? (dto.ledBy ?? game.ledBy) === 'Business'
        ? dto.businessTargetScope ?? game.businessTargetScope
        : 'All'
      : game.businessTargetScope;
    const targetBusinessId = changesBusinessTarget && businessTargetScope === 'Specific'
      ? dto.targetBusinessId ?? game.targetBusinessId
      : null;
    if (changesBusinessTarget) {
      await this.assertBusinessTarget(businessTargetScope, targetBusinessId);
    }

    const changesGameRules =
      dto.boxes !== undefined ||
      dto.fallMode !== undefined ||
      dto.ledBy !== undefined ||
      changesBusinessTarget ||
      dto.locationRule !== undefined ||
      dto.rules !== undefined ||
      dto.visualConfig !== undefined ||
      dto.imageUrl !== undefined;
    if (
      game.status === GameStatus.Active &&
      changesGameRules &&
      dto.status !== GameStatus.Draft &&
      dto.status !== GameStatus.Inactive
    ) {
      throw new BadRequestException('Pause the game by saving it as Draft or Inactive before changing its rules');
    }

    if (dto.boxes) {
      this.assertBoxesValid(dto.boxes, dto.fallMode ?? game.fallMode);
      this.assertBusinessRewardBox(dto.boxes, dto.ledBy ?? game.ledBy);
    }

    if (dto.status === GameStatus.Active || (dto.boxes && game.status === GameStatus.Active)) {
      await this.assertActivatable(id, dto.boxes, dto.ledBy ?? game.ledBy, dto.fallMode ?? game.fallMode);
    }

    const data: any = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.ledBy !== undefined ? { ledBy: dto.ledBy } : {}),
      ...(changesBusinessTarget
        ? { businessTargetScope, targetBusinessId }
        : {}),
      ...(dto.fallMode !== undefined ? { fallMode: dto.fallMode } : {}),
      ...(dto.status !== undefined
        ? { status: dto.status, isActive: dto.status === GameStatus.Active }
        : dto.isActive !== undefined
          ? { isActive: dto.isActive }
          : {}),
      ...(dto.startAt !== undefined
        ? { startAt: dto.startAt ? new Date(dto.startAt) : null }
        : {}),
      ...(dto.endAt !== undefined
        ? { endAt: dto.endAt ? new Date(dto.endAt) : null }
        : {}),
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
      ...(dto.rules !== undefined ? { rules: dto.rules as any } : {}),
      ...(dto.visualConfig !== undefined
        ? { visualConfig: dto.visualConfig as any }
        : {}),
      ...(dto.metadata !== undefined ? { metadata: dto.metadata as any } : {}),
    };

    if (dto.config) {
      const existingMetadata = (game.metadata as Record<string, unknown>) ?? {};
      data.metadata = { ...existingMetadata, adminConfig: dto.config };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.boxes) {
        await tx.gameBox.deleteMany({ where: { gameId: id } });
        await tx.gameBox.createMany({
          data: dto.boxes.map((box) => ({ ...this.boxData(box), gameId: id })),
        });
      }

      if (dto.locationRule) {
        await tx.gameLocationRule.upsert({
          where: { gameId: id },
          create: {
            gameId: id,
            scope: dto.locationRule.scope,
            cities: dto.locationRule.cities ?? [],
          },
          update: {
            scope: dto.locationRule.scope,
            cities: dto.locationRule.cities ?? [],
          },
        });
      }

      return tx.game.update({
        where: { id },
        data,
        include: GAME_INCLUDE,
      });
    });

    return this.withDerived(updated);
  }

  async updateStatus(id: string, status: GameStatus) {
    const game = await this.prisma.game.findFirst({
      where: { id, deletedAt: null },
      include: { boxes: true },
    });
    if (!game) throw new NotFoundException('Game not found');

    if (status === GameStatus.Active) {
      await this.assertActivatable(id, undefined, game.ledBy, game.fallMode);
    }

    const updated = await this.prisma.game.update({
      where: { id },
      data: { status, isActive: status === GameStatus.Active },
      include: GAME_INCLUDE,
    });
    return this.withDerived(updated);
  }

  async getCities() {
    const baseUrl = (this.config.get<string>('MCOM_SOLUTIONS_URL') || '').replace(
      /\/+$/,
      '',
    );
    const serviceId = this.config.get<string>('MCOM_CENTRAL_SERVICE_ID') || 'mcom-spin';
    const secret = this.config.get<string>('MCOM_CENTRAL_HMAC_SECRET');

    if (!baseUrl || !secret) {
      throw new ServiceUnavailableException('central_location_not_configured');
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHmac('sha256', secret)
      .update(`${serviceId}:${timestamp}`)
      .digest('hex');

    try {
      const response = await fetch(`${baseUrl}/api/v1/data/geography`, {
        headers: {
          'X-Service-Id': serviceId,
          'X-Timestamp': timestamp,
          'X-Signature': signature,
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw new Error(`central_cities_${response.status}`);
      }
      const body: any = await response.json();
      const data = body?.data ?? body;
      return Array.isArray(data) ? data : (data?.cities ?? []);
    } catch (error) {
      this.logger.warn(`Failed to load Central Hub cities: ${String(error)}`);
      throw new ServiceUnavailableException('central_location_unavailable');
    }
  }

  private async assertActivatable(
    gameId: string,
    providedBoxes?: GameBoxDto[],
    ledBy = 'Business',
    fallMode = 'random',
  ) {
    const boxes =
      providedBoxes ??
      (await this.prisma.gameBox.findMany({ where: { gameId } }));

    if (boxes.length === 0) {
      throw new BadRequestException('A game needs at least one reward box before activation');
    }
    await this.assertActivatableBoxes(boxes, ledBy, fallMode);
  }

  private async assertActivatableBoxes(
    boxes: Array<{ weight: number; rewardSource: string; rewardId?: string | null }>,
    ledBy: string,
    fallMode: string,
  ) {
    if (boxes.length === 0) {
      throw new BadRequestException('A game needs at least one reward box before activation');
    }
    this.assertBusinessRewardBox(boxes, ledBy);
    const totalWeight = boxes.reduce((sum, box) => sum + (box.weight ?? 0), 0);
    if (fallMode === 'random' && totalWeight <= 0) {
      throw new BadRequestException('Total box weight must be greater than zero');
    }
    if (ledBy === 'Platform' && boxes.some((box) => box.rewardSource === 'Business')) {
      throw new BadRequestException('Platform-led games must use platform-supplied rewards');
    }
    const adminBoxes = boxes.filter((box) => box.rewardSource !== 'Business');
    const rewardIds = [...new Set(adminBoxes.map((box) => box.rewardId).filter((id): id is string => Boolean(id)))];
    if (rewardIds.length > 0) {
      const activeRewards = await this.prisma.reward.findMany({
        where: { id: { in: rewardIds }, isActive: true, deletedAt: null },
        select: { id: true },
      });
      if (activeRewards.length !== rewardIds.length) {
        throw new BadRequestException('Choose active rewards that have not been deleted');
      }
    }
  }

  private assertBusinessRewardBox(
    boxes: Array<{ rewardSource: string }>,
    ledBy: string,
  ) {
    if (ledBy === 'Business' && !boxes.some((box) => box.rewardSource === 'Business')) {
      throw new BadRequestException(
        'Business-led games need at least one business-supplied reward box',
      );
    }
  }

  private async assertBusinessTarget(scope: string, businessId: string | null) {
    if (scope !== 'Specific') return;
    if (!businessId) {
      throw new BadRequestException('Select a business for a specific-business game');
    }

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { id: true },
    });
    if (!business) {
      throw new BadRequestException('The selected business does not exist');
    }
  }

  private assertBoxesValid(boxes: GameBoxDto[], fallMode: string) {
    if (!Array.isArray(boxes) || boxes.length === 0) {
      throw new BadRequestException('At least one reward box is required');
    }
    const invalidWeight = boxes.some((box) => !Number.isInteger(box.weight) || box.weight < 0);
    if (invalidWeight) {
      throw new BadRequestException('Box weights must be non-negative integers');
    }
    const totalWeight = boxes.reduce((sum, box) => sum + (box.weight ?? 0), 0);
    if (fallMode === 'random' && totalWeight <= 0) {
      throw new BadRequestException('Total box weight must be greater than zero');
    }
    const seen = new Set<number>();
    for (const box of boxes) {
      if (seen.has(box.order)) {
        throw new BadRequestException(`Duplicate box order: ${box.order}`);
      }
      seen.add(box.order);
    }
  }

  private boxData(box: GameBoxDto) {
    return {
      order: box.order,
      label: box.label ?? `Box ${box.order + 1}`,
      weight: box.weight,
      rewardSource: box.rewardSource,
      rewardId: box.rewardSource === 'Admin' ? box.rewardId ?? null : box.rewardId ?? null,
      businessId: box.rewardSource === 'Business' ? box.businessId ?? null : box.businessId ?? null,
      metadata: (box.metadata as any) ?? undefined,
    };
  }

  private async uniqueSlug(input: string) {
    const base =
      input
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'game';
    let slug = base;
    let counter = 1;
    while (await this.prisma.game.findUnique({ where: { slug } })) {
      counter += 1;
      slug = `${base}-${counter}`;
    }
    return slug;
  }

  private withDerived(game: any) {
    const frontend = (
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:5004'
    ).replace(/\/+$/, '');
    const totalWeight = (game.boxes ?? []).reduce(
      (sum: number, box: any) => sum + (box.weight ?? 0),
      0,
    );
    return {
      ...game,
      totalWeight,
      boxes: (game.boxes ?? []).map((box: any) => ({
        ...box,
        probability:
          totalWeight > 0
            ? Math.round(((box.weight ?? 0) / totalWeight) * 10000) / 100
            : 0,
      })),
      playUrl: `${frontend}/play?game=${game.slug}`,
    };
  }
}
