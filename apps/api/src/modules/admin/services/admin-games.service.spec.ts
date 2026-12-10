import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { GameStatus, GameType } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { mockPrisma } from '../../../../test/mocks';
import { AdminGamesService } from './admin-games.service';

describe('AdminGamesService', () => {
  let service: AdminGamesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminGamesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<AdminGamesService>(AdminGamesService);
    jest.clearAllMocks();
  });

  it('allows active games to include boxes without rewards', async () => {
    mockPrisma.game.findUnique.mockResolvedValue(null);
    mockPrisma.reward.findMany.mockResolvedValue([{ id: 'reward-1' }]);
    mockPrisma.game.create.mockResolvedValue({
      id: 'game-1',
      slug: 'mixed-rewards',
      boxes: [
        { order: 0, weight: 1, rewardSource: 'Admin', rewardId: null },
        { order: 1, weight: 1, rewardSource: 'Admin', rewardId: 'reward-1' },
      ],
    });

    await expect(service.create({
      name: 'Mixed Rewards',
      type: GameType.BallDrop,
      ledBy: 'Platform',
      fallMode: 'random',
      status: GameStatus.Active,
      boxes: [
        { order: 0, weight: 1, rewardSource: 'Admin' },
        { order: 1, weight: 1, rewardSource: 'Admin', rewardId: 'reward-1' },
      ],
    })).resolves.toMatchObject({
      boxes: [
        { order: 0, rewardId: null },
        { order: 1, rewardId: 'reward-1' },
      ],
    });

    expect(mockPrisma.reward.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { in: ['reward-1'] } }) }),
    );
  });

  it('requires a business-supplied box for a business-led draft', async () => {
    await expect(service.create({
      name: 'Business Game',
      type: GameType.BallDrop,
      ledBy: 'Business',
      fallMode: 'random',
      status: GameStatus.Draft,
      boxes: [{ order: 0, weight: 1, rewardSource: 'Admin' }],
    })).rejects.toThrow(BadRequestException);
  });

  it('persists a specific business target for a business-led game', async () => {
    mockPrisma.business.findFirst.mockResolvedValue({ id: 'business-1' });
    mockPrisma.game.findUnique.mockResolvedValue(null);
    mockPrisma.game.create.mockResolvedValue({
      id: 'game-1',
      slug: 'business-game',
      boxes: [{ order: 0, weight: 1, rewardSource: 'Business', rewardId: null }],
    });

    await service.create({
      name: 'Business Game',
      type: GameType.BallDrop,
      ledBy: 'Business',
      businessTargetScope: 'Specific',
      targetBusinessId: 'business-1',
      fallMode: 'random',
      status: GameStatus.Draft,
      boxes: [{ order: 0, weight: 1, rewardSource: 'Business' }],
    });

    expect(mockPrisma.game.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessTargetScope: 'Specific',
          targetBusinessId: 'business-1',
        }),
      }),
    );
  });

  it('keeps the active flag in sync when publishing an edited game', async () => {
    mockPrisma.game.findFirst.mockResolvedValue({
      id: 'game-1',
      status: GameStatus.Draft,
      ledBy: 'Platform',
      fallMode: 'random',
    });
    mockPrisma.gameBox = {
      findMany: jest.fn().mockResolvedValue([
        { order: 0, weight: 1, rewardSource: 'Admin', rewardId: 'reward-1' },
      ]),
    };
    mockPrisma.reward.findMany.mockResolvedValue([{ id: 'reward-1' }]);
    mockPrisma.game.update.mockResolvedValue({
      id: 'game-1',
      slug: 'test-game',
      boxes: [{ order: 0, weight: 1, rewardSource: 'Admin', rewardId: 'reward-1' }],
    });

    await service.update('game-1', { status: GameStatus.Active, isActive: false });

    expect(mockPrisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: GameStatus.Active, isActive: true }),
      }),
    );
  });
});
