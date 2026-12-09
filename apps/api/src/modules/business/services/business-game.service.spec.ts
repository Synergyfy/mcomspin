import { BusinessGameService } from './business-game.service';
import { mockPrisma } from '../../../../test/mocks';

describe('BusinessGameService', () => {
  let service: BusinessGameService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new BusinessGameService(mockPrisma);
  });

  it('does not expose platform physics in business game settings', async () => {
    mockPrisma.gameConfig.findFirst.mockResolvedValue({
      id: 'config-1',
      gameId: 'game-1',
      config: {
        boxes: [{ index: 0 }],
        physics: { pegDensity: 'low', ballSpeed: 'fast', bounceAmount: 0.9 },
      },
      game: {
        id: 'game-1',
        metadata: { adminConfig: { plinko: { pegDensity: 'high' } }, publicLabel: 'Ball Drop' },
      },
    });
    mockPrisma.gameCampaign.findMany = jest.fn().mockResolvedValue([]);

    const result = await service.getConfig('business-1');

    expect(result?.config).toEqual({ boxes: [{ index: 0 }] });
    expect(result?.game?.metadata).toEqual({ publicLabel: 'Ball Drop' });
  });

  it('ignores business-submitted physics settings when saving', async () => {
    mockPrisma.gameConfig.findFirst.mockResolvedValue({ id: 'config-1' });
    mockPrisma.game.findFirst.mockResolvedValue({ id: 'game-1' });
    mockPrisma.gameConfig.update.mockResolvedValue({});

    await service.updateConfig('business-1', {
      config: {
        boxes: [{ index: 0 }],
        physics: { pegDensity: 'low', ballSpeed: 'fast', bounceAmount: 0.9 },
      },
    });

    expect(mockPrisma.gameConfig.update).toHaveBeenCalledWith({
      where: { id: 'config-1' },
      data: { config: { boxes: [{ index: 0 }] } },
    });
  });
});
