import { Test, TestingModule } from '@nestjs/testing';
import { BusinessNotificationsService } from './business-notifications.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { mockPrisma } from '../../../../test/mocks';

describe('BusinessNotificationsService', () => {
  let service: BusinessNotificationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessNotificationsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BusinessNotificationsService>(BusinessNotificationsService);
    jest.clearAllMocks();
  });

  it('creates an in-app notification for the authenticated user', async () => {
    mockPrisma.notification.create.mockResolvedValue({ id: 'notice-1', userId: 'business-user-1' });

    const result = await service.send('business-user-1', {
      title: 'New Reward',
      message: 'You won a discount!',
      channels: ['Email' as any],
    });

    expect(result.sent).toBe(1);
    expect(result.channels).toEqual(['InApp']);
    expect(mockPrisma.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'business-user-1',
        title: 'New Reward',
        body: 'You won a discount!',
        channel: 'InApp',
      }),
    });
    expect(mockPrisma.notification.createMany).not.toHaveBeenCalled();
  });

  it('does not send to customer recipients', async () => {
    mockPrisma.notification.create.mockResolvedValue({ id: 'notice-2', userId: 'business-user-2' });
    await service.send('business-user-2', { title: 'Test', message: 'Test message' });
    expect(mockPrisma.gameSession.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.customerReward.findMany).not.toHaveBeenCalled();
  });
});
