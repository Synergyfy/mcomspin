import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { UpdateGameConfigDto } from '../dto/update-game-config.dto';

@Injectable()
export class BusinessGameService {
  constructor(private prisma: PrismaService) {}

  async getConfig(businessId: string) {
    const config = await this.prisma.gameConfig.findFirst({
      where: { businessId },
      include: { game: true, sessions: { take: 5, orderBy: { createdAt: 'desc' } } },
    });
    if (!config) return null;

    return {
      ...config,
      config: this.withoutPhysics(config.config),
      game: config.game
        ? { ...config.game, metadata: this.withoutAdminConfig(config.game.metadata) }
        : config.game,
      gameCampaigns: [],
    };
  }

  async updateConfig(businessId: string, dto: UpdateGameConfigDto) {
    let config = await this.prisma.gameConfig.findFirst({
      where: { businessId },
    });

    let game = await this.prisma.game.findFirst({ where: { type: 'BallDrop' } });
    if (!game) {
      game = await this.prisma.game.create({
        data: {
          name: 'Ball Drop',
          slug: 'ball-drop',
          type: 'BallDrop',
          description: 'Interactive Ball Drop Game'
        }
      });
    }

    if (!config) {
      config = await this.prisma.gameConfig.create({
        data: { gameId: game.id, businessId, config: {} },
      });
    }

    const updateData: Record<string, any> = {};
    if (dto.config !== undefined) updateData.config = this.withoutPhysics(dto.config);
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    return this.prisma.gameConfig.update({
      where: { id: config.id },
      data: updateData,
    });
  }

  private withoutPhysics(config: unknown): unknown {
    if (!config || typeof config !== 'object' || Array.isArray(config)) return config ?? {};
    const businessConfig = { ...(config as Record<string, unknown>) };
    delete businessConfig.physics;
    return businessConfig;
  }

  private withoutAdminConfig(metadata: unknown): unknown {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return metadata;
    const publicMetadata = { ...(metadata as Record<string, unknown>) };
    delete publicMetadata.adminConfig;
    return publicMetadata;
  }
}
