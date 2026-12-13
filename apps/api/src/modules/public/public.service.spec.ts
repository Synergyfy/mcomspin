import { PublicService } from './public.service';

describe('PublicService game preview', () => {
  it('only exposes the targeted business for a specific-business game', async () => {
    const prisma = {
      game: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'game-1',
          slug: 'targeted-game',
          name: 'Targeted Game',
          type: 'BallDrop',
          ledBy: 'Business',
          businessTargetScope: 'Specific',
          targetBusinessId: 'business-1',
          locationRule: null,
          boxes: [],
          businessParticipations: [
            {
              businessId: 'business-1',
              business: { id: 'business-1', name: 'Target Business', businessLocations: [], locations: [] },
            },
            {
              businessId: 'business-2',
              business: { id: 'business-2', name: 'Other Business', businessLocations: [], locations: [] },
            },
          ],
        }),
      },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getGameBySlug('targeted-game');

    expect(result.businesses.map(({ id }) => id)).toEqual(['business-1']);
  });

  it('lists active platform games without exposing reward settings', async () => {
    const game = (overrides: Record<string, unknown> = {}) => ({
      id: 'game-1',
      slug: 'platform-game',
      name: 'Platform Game',
      description: null,
      type: 'BallDrop',
      ledBy: 'Platform',
      imageUrl: null,
      visualConfig: {},
      locationRule: null,
      boxes: [{ id: 'box-1', order: 0 }],
      configs: [],
      businessParticipations: [],
      ...overrides,
    });
    const prisma = {
      game: {
        findMany: jest.fn().mockResolvedValue([
          game(),
        ]),
      },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getActiveGames();

    expect(prisma.game.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ ledBy: expect.anything() }),
      }),
    );
    expect(result.map(({ slug }) => slug)).toEqual(['platform-game']);
    expect(result[0].boxes).toEqual([{ id: 'box-1', order: 0, label: 'Box 1' }]);
    expect(JSON.stringify(result)).not.toContain('weight');
    expect(JSON.stringify(result)).not.toContain('rewardId');
  });

  it('lists active Business-led games for their participating eligible businesses', async () => {
    const businessGame = {
      id: 'business-game-1',
      slug: 'business-game',
      name: 'Business Game',
      description: null,
      type: 'BallDrop',
      ledBy: 'Business',
      businessTargetScope: 'Specific',
      targetBusinessId: 'business-1',
      imageUrl: null,
      visualConfig: {},
      locationRule: null,
      boxes: [{ id: 'box-1', order: 0 }],
      configs: [],
      businessParticipations: [
        {
          businessId: 'business-1',
          business: { id: 'business-1', name: 'Target Business', businessLocations: [], locations: [] },
        },
        {
          businessId: 'business-2',
          business: { id: 'business-2', name: 'Other Business', businessLocations: [], locations: [] },
        },
      ],
    };
    const prisma = {
      game: { findMany: jest.fn().mockResolvedValue([businessGame]) },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getActiveGames();

    expect(prisma.game.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ ledBy: expect.anything() }),
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0].slug).toBe('business-game');
    expect(result[0].businesses).toEqual([
      { id: 'business-1', name: 'Target Business', cities: [] },
    ]);
  });

  it('does not expose reward assignments or distribution weights to players', async () => {
    const prisma = {
      game: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'game-1',
          slug: 'test-game',
          name: 'Test Game',
          description: null,
          type: 'BallDrop',
          ledBy: 'Platform',
          imageUrl: null,
          visualConfig: {},
          locationRule: null,
          boxes: [{
            id: 'box-1',
            order: 0,
            weight: 40,
            rewardSource: 'Admin',
            rewardId: 'secret-reward-id',
            reward: { id: 'secret-reward-id', name: 'Secret reward' },
          }],
          businessParticipations: [],
        }),
      },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getGameBySlug('test-game');

    expect(result.boxes).toEqual([{ id: 'box-1', order: 0, label: 'Box 1' }]);
    expect(JSON.stringify(result)).not.toContain('weight');
    expect(JSON.stringify(result)).not.toContain('secret-reward');
  });

  it('shows generic boxes for legacy configs without exposing reward settings', async () => {
    const prisma = {
      game: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'game-1',
          slug: 'test-game',
          name: 'Test Game',
          description: null,
          type: 'BallDrop',
          ledBy: 'Platform',
          imageUrl: null,
          visualConfig: {},
          locationRule: null,
          boxes: [],
          configs: [{
            config: {
              boxes: [
                { weight: 40, rewardId: 'secret-reward-id' },
                { weight: 10, rewardId: null },
              ],
            },
          }],
          businessParticipations: [],
        }),
      },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getGameBySlug('test-game');

    expect(result.boxes).toEqual([
      { id: 'config-box-0', order: 0, label: 'Box 1' },
      { id: 'config-box-1', order: 1, label: 'Box 2' },
    ]);
    expect(JSON.stringify(result)).not.toContain('weight');
    expect(JSON.stringify(result)).not.toContain('secret-reward');
  });
});
