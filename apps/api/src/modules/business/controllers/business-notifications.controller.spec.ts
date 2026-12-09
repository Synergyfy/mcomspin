import { BusinessNotificationsController } from './business-notifications.controller';

describe('BusinessNotificationsController', () => {
  it('creates a notification for the authenticated user rather than business customers', async () => {
    const service = { send: jest.fn().mockResolvedValue({ sent: 1 }) };
    const controller = new BusinessNotificationsController(service as any);
    const request = { user: { id: 'business-user-1' }, businessId: 'business-1' };
    const dto = { title: 'Update', message: 'A business account notification' };

    await controller.send(request, dto as any);

    expect(service.send).toHaveBeenCalledWith('business-user-1', dto);
  });
});
