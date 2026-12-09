import { PublicService } from './public.service';

describe('PublicService game preview', () => {
  it('lists active playable games and excludes business games with no eligible locations', async () => {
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
          game({
            id: 'business-outside',
            slug: 'business-outside',
            ledBy: 'Business',
            locationRule: { scope: 'Cities', cities: ['London'] },
            businessParticipations: [{
              businessId: 'business-1',
              business: { id: 'business-1', name: 'Business', businessLocations: [{ city: 'Birmingham' }] },
            }],
          }),
          game({
            id: 'business-inside',
            slug: 'business-inside',
            ledBy: 'Business',
            locationRule: { scope: 'Cities', cities: ['London'] },
            businessParticipations: [{
              businessId: 'business-2',
              business: { id: 'business-2', name: 'Eligible Business', businessLocations: [{ city: 'London' }] },
            }],
          }),
          game({
            id: 'business-legacy-location',
            slug: 'business-legacy-location',
            ledBy: 'Business',
            locationRule: { scope: 'Cities', cities: ['London'] },
            businessParticipations: [{
              businessId: 'business-3',
              business: {
                id: 'business-3',
                name: 'Legacy Location Business',
                businessLocations: [],
                locations: [{ city: 'London' }],
              },
            }],
          }),
          game({
            id: 'business-all-cities',
            slug: 'business-all-cities',
            ledBy: 'Business',
            locationRule: { scope: 'All', cities: [] },
            businessParticipations: [{
              businessId: 'business-4',
              business: {
                id: 'business-4',
                name: 'Business Without Location',
                businessLocations: [],
                locations: [],
              },
            }],
          }),
        ]),
      },
    } as any;
    const service = new PublicService(prisma);

    const result = await service.getActiveGames();

    expect(result.map(({ slug }) => slug)).toEqual([
      'platform-game',
      'business-inside',
      'business-legacy-location',
      'business-all-cities',
    ]);
    expect(result[2].businesses[0].cities).toEqual(['London']);
    expect(result[0].boxes).toEqual([{ id: 'box-1', order: 0, label: 'Box 1' }]);
    expect(JSON.stringify(result)).not.toContain('weight');
    expect(JSON.stringify(result)).not.toContain('rewardId');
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
