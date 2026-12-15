import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { CustomerGameStartDto } from '../dto/customer-game-start.dto';
import { CustomerGameDropDto } from '../dto/customer-game-drop.dto';
import { CustomerGameClaimDto } from '../dto/customer-game-claim.dto';
import { getCustomerGamePhysicsConfig } from './customer-game-physics';

@Injectable()
export class CustomerGameService {
  constructor(private prisma: PrismaService) {}

  async checkEligibility(customerId: string, gameId?: string, businessId?: string) {
    const game = gameId
      ? await this.prisma.game.findFirst({
          where: { id: gameId, isActive: true, status: 'Active', deletedAt: null },
        })
      : await this.prisma.game.findFirst({
          where: { type: 'BallDrop', isActive: true, status: 'Active', deletedAt: null },
        });
    if (!game) throw new NotFoundException('No active game found');

    if (game.ledBy === 'Business') {
      if (!businessId) throw new BadRequestException('Select an eligible business to play this game');
      await this.assertBusinessParticipation(game.id, businessId, customerId);
    }

    let weeklyLimit = 20;
    try {
      const gameConfig = await this.prisma.gameConfig.findFirst({
        where: { gameId: game.id, isActive: true },
        orderBy: { createdAt: 'desc' },
      });
      if (gameConfig) {
        const cfg = gameConfig.config as any;
        if (cfg?.limits?.weekly !== undefined) {
          weeklyLimit = Number(cfg.limits.weekly) || 20;
        }
      }
    } catch {
      // fall back to defaults
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayEnd = new Date(today);
    todayEnd.setDate(todayEnd.getDate() + 1);

    const todayPlays = await this.prisma.gameSession.count({
      where: { customerId, gameId: game.id, endedAt: { not: null }, startedAt: { gte: today, lt: todayEnd } },
    });

    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const weekPlays = await this.prisma.gameSession.count({
      where: { customerId, gameId: game.id, endedAt: { not: null }, startedAt: { gte: weekStart } },
    });

    return {
      eligible: weekPlays < weeklyLimit,
      game: { id: game.id, name: game.name, type: game.type },
      limits: {
        daily: { used: todayPlays, max: null },
        weekly: { used: weekPlays, max: weeklyLimit },
      },
    };
  }

  async recordBusinessGameLinkInteraction(customerId: string, gameId: string, businessId: string) {
    const now = new Date();
    const game = await this.prisma.game.findFirst({
      where: {
        id: gameId,
        ledBy: 'Business',
        isActive: true,
        status: 'Active',
        deletedAt: null,
        AND: [
          { OR: [{ startAt: null }, { startAt: { lte: now } }] },
          { OR: [{ endAt: null }, { endAt: { gte: now } }] },
        ],
      },
      select: { id: true },
    });
    if (!game) throw new NotFoundException('No active game found');

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!business) throw new NotFoundException('Business not found');

    await this.assertBusinessParticipation(gameId, businessId);

    const existing = await this.prisma.interestSignal.findFirst({
      where: { customerId, businessId, signalType: { in: ['link', 'follow', 'scan'] } },
      select: { id: true },
    });
    if (!existing) {
      await this.prisma.interestSignal.create({
        data: {
          customerId,
          businessId,
          signalType: 'link',
          metadata: { source: 'business_game_link', gameId },
        },
      });
    }

    return { tracked: true };
  }

  async startGame(customerId: string, dto: any) {
    let businessId = dto.businessId as string | undefined;
    if (!businessId && dto.qrCodeId) {
      const qlink = await this.prisma.qLink.findUnique({
        where: { id: dto.qrCodeId },
        select: { businessId: true },
      });
      businessId = qlink?.businessId ?? undefined;
    }
    const eligibility = await this.checkEligibility(customerId, dto.gameId, businessId);
    if (!eligibility.eligible) throw new ForbiddenException('Game play limit reached');

    const gameId = eligibility.game.id;

    let config = null;
    if (dto.configId) {
      config = await this.prisma.gameConfig.findUnique({ where: { id: dto.configId } });
    } else {
      config = await this.prisma.gameConfig.findFirst({
        where: { gameId, isActive: true },
        orderBy: { createdAt: 'desc' },
      });
    }
    const gameSettings = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: {
        metadata: true,
        status: true,
        isActive: true,
        fallMode: true,
        startAt: true,
        endAt: true,
        ledBy: true,
        locationRule: true,
        boxes: { orderBy: { order: 'asc' }, include: { reward: true } },
      },
    });
    if (!gameSettings || gameSettings.status !== 'Active' || !gameSettings.isActive) {
      throw new ForbiddenException('This game is not currently active');
    }
    const now = new Date();
    if (gameSettings.startAt && now < gameSettings.startAt) {
      throw new ForbiddenException('This game has not started yet');
    }
    if (gameSettings.endAt && now > gameSettings.endAt) {
      throw new ForbiddenException('This game has ended');
    }

    let businessRewardByBox = new Map<string, any>();
    if (gameSettings.ledBy === 'Business' && businessId) {
      const participation = await this.prisma.businessGameParticipation.findFirst({
        where: { gameId, businessId, status: 'Active' },
        include: { rewards: { include: { reward: true } } },
      });
      if (!participation) throw new ForbiddenException('This business has not activated this game');
      businessRewardByBox = new Map(participation.rewards.map((assignment) => [assignment.gameBoxId, assignment.reward]));
    }

    const rawConfig = config ? (config.config as any) : null;
    let boxes: any[];
    if (gameSettings.boxes.length > 0) {
      boxes = gameSettings.boxes.map((box) => {
        const businessReward = businessRewardByBox.get(box.id);
        return this.boxFromConfig(
          box.rewardSource === 'Business'
            ? { ...box, rewardId: businessReward?.id ?? null, reward: businessReward ?? null }
            : box,
        );
      });
    } else if (rawConfig) {
      const boxList: any[] = Array.isArray(rawConfig)
        ? rawConfig
        : (rawConfig?.boxes ?? this.generateDefaultBoxes());
      if (!Array.isArray(boxList) || boxList.length === 0) {
        throw new BadRequestException('No boxes are configured for this game');
      }
      boxes = this.shuffleBoxes(boxList);
    } else {
      throw new BadRequestException('No boxes are configured for this game');
    }
    if (boxes.length === 0) {
      throw new BadRequestException('No boxes are configured for this game');
    }

    const attemptNumber = await this.prisma.gameSession.count({ where: { customerId, gameId } }) + 1;
    const adminConfig = (gameSettings?.metadata as any)?.adminConfig;
    const physicsConfig = getCustomerGamePhysicsConfig(gameSettings?.metadata);
    const targetBoxIndex = this.resolveLandingSlot(
      gameSettings.fallMode,
      boxes,
      attemptNumber,
      adminConfig?.dropControl,
    );
    const session = await this.prisma.gameSession.create({
      data: {
        gameId,
        configId: config?.id ?? null,
        businessId: businessId || null,
        customerId,
        configVersion: (config as any)?.version ?? 1,
        attemptNumber,
        attributionSource: dto.attributionSource || (dto.qrCodeId ? 'qr' : 'direct'),
        qrCodeId: dto.qrCodeId || null,
        metadata: { businessId, qrCodeId: dto.qrCodeId, boxes, targetBoxIndex },
      },
    });

    return {
      sessionId: session.id,
      game: { id: gameId, config: config?.config ?? null, configVersion: (config as any)?.version ?? 1 },
      boxes: boxes.map((box, index) => ({ index, label: `Box ${index + 1}` })),
      physicsConfig,
      businessId: businessId || null,
      startedAt: session.startedAt,
    };
  }

  async processDrop(customerId: string, dto: any) {
    const session = await this.prisma.gameSession.findFirst({
      where: { id: dto.sessionId, customerId },
      include: { config: true, reward: true },
    });
    if (!session) throw new NotFoundException('Game session not found');
    // Idempotent: if already completed, return stored outcome (prevents duplicate rewards on refresh/retry)
    if (session.endedAt) {
      const storedResult = session.result as any;
      return {
        sessionId: session.id,
        isWin: session.isWin,
        reward: session.reward ? { id: session.reward.id, name: session.reward.name, type: session.reward.type, value: session.reward.value } : null,
        box: storedResult?.box ?? null,
        duplicate: true,
        animation: {
          type: 'ballDrop',
          result: session.isWin ? 'win' : 'lose',
          landingSlot: storedResult?.boxIndex ?? (session.metadata as any)?.targetBoxIndex,
        },
      };
    }

    const metadata = (session.metadata as any) ?? {};
    const boxes: any[] = Array.isArray(metadata.boxes) ? metadata.boxes : [];
    if (boxes.length === 0) {
      throw new BadRequestException('No boxes are configured for this game session');
    }

    const storedTarget = metadata.targetBoxIndex;
    const targetBoxIndex = Number.isInteger(storedTarget) && storedTarget >= 0 && storedTarget < boxes.length
      ? storedTarget
      : Math.floor(Math.random() * boxes.length);
    const selectedBox = boxes[targetBoxIndex];
    const isWin = selectedBox?.hasReward === true;
    const idempotencyKey = dto.idempotencyKey || `${session.id}:${targetBoxIndex}`;

    let reward = null;
    if (isWin && selectedBox.rewardId) {
      reward = await this.prisma.reward.findFirst({
        where: { id: selectedBox.rewardId, isActive: true, deletedAt: null },
      });
    }
    if (isWin && !reward) {
      throw new BadRequestException('The selected reward is no longer available. Contact the game administrator.');
    }

    const updated = await this.prisma.gameSession.update({
      where: { id: session.id },
      data: {
        isWin,
        rewardId: reward?.id ?? null,
        result: { boxIndex: targetBoxIndex, box: selectedBox, idempotencyKey },
        metadata: { ...metadata, targetBoxIndex },
        endedAt: new Date(),
        score: isWin ? 100 : 0,
        idempotencyKey,
        rewardStatus: isWin && reward ? 'pending' : 'none',
      },
    });

    // Best-effort external reward processing hook (MCOM Reward integration point)
    if (isWin && reward) {
      try {
        // TODO: replace with real MCOM Reward API call; record status for retry/audit.
        await this.prisma.gameSession.update({ where: { id: updated.id }, data: { rewardStatus: 'queued' } });
      } catch {
        await this.prisma.gameSession.update({ where: { id: updated.id }, data: { rewardStatus: 'failed' } }).catch(() => undefined);
      }
    }

    await this.prisma.customerActivityLog.create({
      data: {
        customerId,
        activityType: isWin ? 'Purchase' as any : 'View' as any,
        description: isWin ? `Won ${reward?.name || 'a reward'} in ${session.config?.name || 'Ball Drop'}` : `Played ${session.config?.name || 'Ball Drop'} - no win`,
        entityType: 'GameSession',
        entityId: session.id,
        metadata: { businessId: session.businessId, configVersion: session.configVersion },
      },
    });

    return {
      sessionId: session.id,
      isWin,
      reward: reward ? this.publicReward(reward) : null,
      box: { index: targetBoxIndex, label: `Box ${targetBoxIndex + 1}` },
      rewardStatus: isWin && reward ? 'queued' : 'none',
      animation: {
        type: 'ballDrop',
        result: isWin ? 'win' : 'lose',
        landingSlot: targetBoxIndex,
      },
    };
  }

  async trackRewardCtaClick(customerId: string, sessionId: string) {
    const session = await this.prisma.gameSession.findFirst({
      where: { id: sessionId, customerId, isWin: true, endedAt: { not: null } },
      select: {
        id: true,
        gameId: true,
        businessId: true,
        config: { select: { businessId: true } },
        reward: { select: { id: true, name: true, isActive: true, deletedAt: true, metadata: true } },
      },
    });
    if (!session || !session.reward || !session.reward.isActive || session.reward.deletedAt) {
      throw new NotFoundException('Completed reward session not found');
    }

    const metadata = session.reward.metadata && typeof session.reward.metadata === 'object'
      ? session.reward.metadata as Record<string, unknown>
      : {};
    if (typeof metadata.affiliateLink !== 'string' || !metadata.affiliateLink) {
      throw new BadRequestException('This reward has no CTA link');
    }

    const businessId = session.businessId ?? session.config?.businessId;
    if (!businessId) {
      throw new BadRequestException('This reward is not associated with a business');
    }

    await this.prisma.analyticsEvent.create({
      data: {
        eventName: 'cta_click',
        entityType: 'business',
        entityId: businessId,
        customerId,
        sessionId: session.id,
        properties: {
          gameId: session.gameId,
          rewardId: session.reward.id,
          rewardName: session.reward.name,
          ctaLabel: typeof metadata.ctaLabel === 'string' ? metadata.ctaLabel : 'Get Now',
        },
      },
    });

    return { tracked: true };
  }

  private async assertBusinessLink(customerId: string, businessId: string) {
    const link = await this.prisma.interestSignal.findFirst({
      where: { customerId, businessId, signalType: { in: ['link', 'follow', 'scan'] } },
      select: { id: true },
    });
    if (!link) {
      throw new ForbiddenException('Interact with this business link before playing its games');
    }
  }

  private async assertBusinessParticipation(gameId: string, businessId: string, customerId?: string) {
    if (customerId) {
      await this.assertBusinessLink(customerId, businessId);
    }
    const [game, businessLocations, legacyLocations, participation] = await Promise.all([
      this.prisma.game.findUnique({
        where: { id: gameId },
        include: {
          locationRule: true,
          boxes: { where: { rewardSource: 'Business' }, select: { id: true } },
        },
      }),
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
      this.prisma.businessGameParticipation.findUnique({
        where: { gameId_businessId: { gameId, businessId } },
        include: { rewards: { include: { reward: true } } },
      }),
    ]);
    if (!game || !participation || participation.status !== 'Active') {
      throw new ForbiddenException('This business has not activated this game');
    }
    if (game.businessTargetScope === 'Specific' && game.targetBusinessId !== businessId) {
      throw new ForbiddenException('This game is not available to this business');
    }

    const cities = new Set(
      [...(businessLocations ?? []), ...(legacyLocations ?? [])]
        .map(({ city }) => city.trim().toLocaleLowerCase())
        .filter(Boolean),
    );
    if (game.locationRule?.scope === 'Cities') {
      if (cities.size === 0) throw new ForbiddenException('A registered business location is required to play');
      const eligibleCities = new Set(game.locationRule.cities.map((city) => city.trim().toLocaleLowerCase()));
      if (![...cities].some((city) => eligibleCities.has(city))) {
        throw new ForbiddenException('This business is outside the game location rules');
      }
    }

    const rewardByBox = new Map(participation.rewards.map((assignment) => [assignment.gameBoxId, assignment.reward]));
    let hasActiveReward = false;
    for (const box of game.boxes) {
      const reward = rewardByBox.get(box.id);
      if (!reward) continue;
      if (!reward.isActive || reward.deletedAt) {
        throw new ForbiddenException('This business has an inactive game reward assigned');
      }
      hasActiveReward = true;
    }
    if (!hasActiveReward) {
      throw new ForbiddenException('This business has not assigned an active game reward');
    }
  }

  private publicReward(reward: { id: string; name: string; type: string; value: unknown; imageUrl: string | null; metadata: unknown }) {
    const metadata = reward.metadata && typeof reward.metadata === 'object'
      ? reward.metadata as Record<string, unknown>
      : {};
    return {
      id: reward.id,
      name: reward.name,
      type: reward.type,
      value: reward.value,
      imageUrl: reward.imageUrl,
      actionUrl: typeof metadata.affiliateLink === 'string' ? metadata.affiliateLink : null,
      ctaLabel: typeof metadata.ctaLabel === 'string' ? metadata.ctaLabel : 'Get Now',
    };
  }

  private resolveLandingSlot(
    fallMode: string,
    boxes: any[],
    attemptNumber: number,
    legacyDropControl?: { mode?: string; sequence?: unknown },
  ): number {
    const boxCount = boxes.length;

    if (
      legacyDropControl?.mode === 'configured' &&
      Array.isArray(legacyDropControl.sequence)
    ) {
      const sequence = legacyDropControl.sequence.filter(
        (value): value is number =>
          Number.isInteger(value) && value >= 0 && value < boxCount,
      );
      if (sequence.length > 0) {
        return sequence[(attemptNumber - 1) % sequence.length];
      }
    }

    if (fallMode === 'sequential') {
      return (attemptNumber - 1) % boxCount;
    }

    return this.selectWeightedBox(boxes);
  }

  private selectWeightedBox(boxes: any[]): number {
    const weights = boxes.map((box) => Math.max(0, Number(box.weight) || 0));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (total <= 0) return randomInt(0, boxes.length);

    const roll = randomInt(0, total);
    let cumulative = 0;
    for (let index = 0; index < weights.length; index += 1) {
      cumulative += weights[index];
      if (roll < cumulative) return index;
    }
    return boxes.length - 1;
  }

  private boxFromConfig(box: {
    order: number;
    label: string;
    weight: number;
    rewardSource: string;
    rewardId: string | null;
    businessId: string | null;
    reward?: { name?: string } | null;
  }) {
    return {
      index: box.order,
      label: box.label,
      hasReward: Boolean(box.rewardId),
      rewardId: box.rewardId ?? undefined,
      rewardName: box.reward?.name,
      weight: box.weight,
      rewardSource: box.rewardSource,
      businessId: box.businessId ?? undefined,
    };
  }

  async claimReward(customerId: string, dto: CustomerGameClaimDto) {
    const session = await this.prisma.gameSession.findFirst({
      where: { id: dto.sessionId, customerId, isWin: true, endedAt: { not: null } },
      include: { reward: true },
    });
    if (!session) throw new NotFoundException('Won game session not found');
    if (!session.reward) throw new BadRequestException('No reward to claim');

    const existing = await this.prisma.customerReward.findFirst({
      where: { customerId, rewardId: session.reward.id, usedAt: null },
    });
    if (existing) throw new BadRequestException('Reward already claimed');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const customerReward = await this.prisma.customerReward.create({
      data: {
        customerId,
        rewardId: session.reward.id,
        expiresAt,
        metadata: { sessionId: session.id },
      },
      include: { reward: true },
    });
    const publicReward = this.publicReward(customerReward.reward);

    return {
      id: customerReward.id,
      reward: customerReward.reward,
      expiresAt: customerReward.expiresAt,
      actionUrl: publicReward.actionUrl,
      ctaLabel: publicReward.ctaLabel,
    };
  }

  private shuffleBoxes(config: any[]): any[] {
    const boxes = config.length > 0 ? [...config] : this.generateDefaultBoxes();
    for (let i = boxes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
    }
    return boxes;
  }

  private generateDefaultBoxes() {
    return [
      { index: 0, hasReward: false, label: 'Try Again' },
      { index: 1, hasReward: false, label: 'Better Luck' },
      { index: 2, hasReward: true, label: 'Small Win', rewardType: 'Discount', rewardValue: 5 },
      { index: 3, hasReward: false, label: 'Try Again' },
      { index: 4, hasReward: false, label: 'Almost' },
      { index: 5, hasReward: true, label: 'Big Win', rewardType: 'Voucher', rewardValue: 25 },
      { index: 6, hasReward: false, label: 'Try Again' },
      { index: 7, hasReward: false, label: 'Better Luck' },
    ];
  }
}
