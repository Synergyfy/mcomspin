import { BusinessGamificationService } from './business-gamification.service';

describe('BusinessGamificationService', () => {
  it('only lists a specific-business game for its targeted business', async () => {
    const prisma = {
      businessLocation: { findMany: jest.fn().mockResolvedValue([]) },
      location: { findMany: jest.fn().mockResolvedValue([]) },
      game: { findMany: jest.fn().mockResolvedValue([]) },
      businessGameParticipation: { upsert: jest.fn() },
    } as any;
    const service = new BusinessGamificationService(prisma);

    await service.getGames('business-2');

    expect(prisma.game.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: [
                { businessTargetScope: 'All' },
                { businessTargetScope: 'Specific', targetBusinessId: 'business-2' },
              ],
            }),
          ]),
        }),
      }),
    );
    expect(prisma.businessGameParticipation.upsert).not.toHaveBeenCalled();
  });

  const createActivationService = (rewards: any[]) => {
    const participation = { id: 'participation-1', status: 'Pending', rewards };
    const prisma = {
      businessLocation: { findMany: jest.fn().mockResolvedValue([]) },
      location: { findMany: jest.fn().mockResolvedValue([]) },
      game: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'game-1',
          slug: 'business-game',
          locationRule: { scope: 'All', cities: [] },
          boxes: [
            { id: 'box-1', order: 0, rewardSource: 'Business', rewardId: null, reward: null },
            { id: 'box-2', order: 1, rewardSource: 'Business', rewardId: null, reward: null },
          ],
        }]),
      },
      businessGameParticipation: {
        upsert: jest.fn().mockResolvedValue(participation),
        findUniqueOrThrow: jest.fn().mockResolvedValue(participation),
        update: jest.fn().mockResolvedValue({ ...participation, status: 'Active' }),
      },
    } as any;

    return { prisma, service: new BusinessGamificationService(prisma) };
  };

  it('lists all-city games without requiring a registered location', async () => {
    const prisma = {
      businessLocation: { findMany: jest.fn().mockResolvedValue([]) },
      location: { findMany: jest.fn().mockResolvedValue([]) },
      game: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'game-1',
          slug: 'business-game',
          locationRule: { scope: 'All', cities: [] },
          boxes: [],
        }]),
      },
      businessGameParticipation: {
        upsert: jest.fn().mockResolvedValue({ id: 'participation-1', status: 'Pending', rewards: [] }),
      },
    } as any;
    const service = new BusinessGamificationService(prisma);

    const result = await service.getGames('business-1');

    expect(result).toHaveLength(1);
    expect(prisma.businessGameParticipation.upsert).toHaveBeenCalled();
  });

  it('lists eligible games for businesses registered through legacy locations', async () => {
    const prisma = {
      businessLocation: { findMany: jest.fn().mockResolvedValue([]) },
      location: { findMany: jest.fn().mockResolvedValue([{ city: 'London' }]) },
      game: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'game-1',
          slug: 'business-game',
          locationRule: { scope: 'Cities', cities: ['London'] },
          boxes: [{
            id: 'box-1',
            order: 0,
            rewardSource: 'Business',
            rewardId: null,
            reward: null,
          }],
        }]),
      },
      businessGameParticipation: {
        upsert: jest.fn().mockResolvedValue({ id: 'participation-1', status: 'Pending', rewards: [] }),
      },
    } as any;
    const service = new BusinessGamificationService(prisma);

    const result = await service.getGames('business-1');

    expect(result).toHaveLength(1);
    expect(result[0].boxes[0]).toMatchObject({
      id: 'box-1',
      rewardSource: 'Business',
      rewardId: null,
    });
    expect(result[0].playUrl).toContain('businessId=business-1');
  });

  it('allows activation when some business-supplied boxes are intentionally empty', async () => {
    const { prisma, service } = createActivationService([{
      gameBoxId: 'box-1',
      reward: { isActive: true, deletedAt: null },
    }]);

    await expect(service.updateParticipationStatus('business-1', 'game-1', 'Active'))
      .resolves.toMatchObject({ status: 'Active' });
    expect(prisma.businessGameParticipation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'Active' } }),
    );
  });

  it('requires at least one active reward before activating participation', async () => {
    const { prisma, service } = createActivationService([]);

    await expect(service.updateParticipationStatus('business-1', 'game-1', 'Active'))
      .rejects.toThrow('Assign at least one active reward');
    expect(prisma.businessGameParticipation.update).not.toHaveBeenCalled();
  });
});
