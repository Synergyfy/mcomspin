import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CustomerRedeemDto } from '../dto/customer-redeem.dto';

@Injectable()
export class CustomerRewardsService {
  constructor(private prisma: PrismaService) {}

  async findOne(customerId: string, id: string) {
    const customerReward = await this.prisma.customerReward.findFirst({
      where: { id, customerId },
      include: { reward: { include: { inventories: { include: { business: { select: { id: true, name: true, logoUrl: true } } }, take: 1 } } } },
    });
    if (!customerReward) throw new NotFoundException('Reward not found');

    const { actionUrl, ctaLabel } = this.getActionDetails(customerReward.reward.metadata);

    return {
      id: customerReward.id,
      reward: customerReward.reward,
      earnedAt: customerReward.earnedAt,
      expiresAt: customerReward.expiresAt,
      status: customerReward.usedAt ? 'redeemed' : (customerReward.expiresAt && customerReward.expiresAt < new Date() ? 'expired' : 'active'),
      business: customerReward.reward.inventories[0]?.business ?? null,
      actionUrl,
      ctaLabel,
    };
  }

  async findAll(customerId: string) {
    const rewards = await this.prisma.customerReward.findMany({
      where: { customerId },
      include: { reward: { include: { inventories: { include: { business: { select: { id: true, name: true, logoUrl: true } } }, take: 1 } } } },
      orderBy: { earnedAt: 'desc' },
    });

    const now = new Date();
    const categorized = {
      available: [] as any[],
      redeemed: [] as any[],
      expired: [] as any[],
    };

    for (const cr of rewards) {
      const item = {
        id: cr.id,
        reward: cr.reward,
        earnedAt: cr.earnedAt,
        expiresAt: cr.expiresAt,
        status: cr.usedAt ? 'redeemed' : (cr.expiresAt && cr.expiresAt < now ? 'expired' : 'active'),
      };
      if (cr.usedAt) categorized.redeemed.push(item);
      else if (cr.expiresAt && cr.expiresAt < now) categorized.expired.push(item);
      else categorized.available.push(item);
    }

    return categorized;
  }

  async redeem(customerId: string, dto: CustomerRedeemDto) {
    const customerReward = await this.prisma.customerReward.findFirst({
      where: { id: dto.rewardId, customerId },
      include: { reward: { include: { inventories: { include: { business: true }, take: 1 } } } },
    });
    if (!customerReward) throw new NotFoundException('Reward not found');
    if (customerReward.usedAt) throw new BadRequestException('Reward already redeemed');
    if (customerReward.expiresAt && customerReward.expiresAt < new Date()) {
      throw new BadRequestException('Reward has expired');
    }

    const { actionUrl, ctaLabel } = this.getActionDetails(customerReward.reward.metadata);
    if (!actionUrl) {
      throw new BadRequestException('This reward has no valid action link configured');
    }

    const inventory = customerReward.reward.inventories[0];
    const businessId = inventory?.businessId;

    await this.prisma.$transaction(async (tx) => {
      await tx.customerReward.update({
        where: { id: customerReward.id },
        data: { usedAt: new Date() },
      });

      if (businessId) {
        await tx.rewardRedemption.create({
          data: {
            rewardId: customerReward.rewardId,
            customerId,
            businessId,
          },
        });
      }

      if (inventory) {
        await tx.rewardInventory.update({
          where: { id: inventory.id },
          data: { usedStock: { increment: 1 } },
        });
      }

      await tx.customerActivityLog.create({
        data: {
          customerId,
          activityType: 'Redeem',
          description: `Redeemed ${customerReward.reward.name}`,
          entityType: 'CustomerReward',
          entityId: customerReward.id,
        },
      });

      const sessionId =
        customerReward.metadata &&
        typeof customerReward.metadata === 'object' &&
        !Array.isArray(customerReward.metadata) &&
        typeof customerReward.metadata.sessionId === 'string'
          ? customerReward.metadata.sessionId
          : null;
      await tx.analyticsEvent.create({
        data: {
          eventName: 'cta_click',
          entityType: businessId ? 'business' : 'reward',
          entityId: businessId ?? customerReward.rewardId,
          customerId,
          sessionId,
          properties: {
            rewardId: customerReward.rewardId,
            rewardName: customerReward.reward.name,
            ctaLabel,
          },
        },
      });
    });

    return {
      id: customerReward.id,
      reward: customerReward.reward,
      actionUrl,
      ctaLabel,
      expiresAt: customerReward.expiresAt,
      businessId,
    };
  }

  async history(customerId: string) {
    const [redemptions, platformRewardRedemptions] = await Promise.all([
      this.prisma.rewardRedemption.findMany({
        where: { customerId },
        include: { reward: true },
        orderBy: { redeemedAt: 'desc' },
      }),
      this.prisma.customerReward.findMany({
        where: {
          customerId,
          usedAt: { not: null },
          reward: { inventories: { none: {} } },
        },
        include: { reward: true },
        orderBy: { usedAt: 'desc' },
      }),
    ]);

    const platformRedemptionHistory = platformRewardRedemptions.flatMap((customerReward) =>
      customerReward.usedAt
        ? [{
          id: customerReward.id,
          reward: customerReward.reward,
          redeemedAt: customerReward.usedAt,
        }]
        : [],
    );

    return [
      ...redemptions,
      ...platformRedemptionHistory,
    ].sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime());
  }

  private getActionDetails(metadata: unknown): { actionUrl: string | null; ctaLabel: string } {
    const values = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? metadata as Record<string, unknown>
      : {};
    const rawUrl = typeof values.affiliateLink === 'string' ? values.affiliateLink.trim() : '';
    let actionUrl: string | null = null;
    if (rawUrl) {
      try {
        const parsedUrl = new URL(rawUrl);
        if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') actionUrl = rawUrl;
      } catch {
        actionUrl = null;
      }
    }
    const rawLabel = typeof values.ctaLabel === 'string' ? values.ctaLabel.trim() : '';

    return { actionUrl, ctaLabel: rawLabel || 'Get Now' };
  }
}
