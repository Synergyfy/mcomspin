import { Logger } from '@nestjs/common';
import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  it('redacts OAuth codes and state from logged URLs', () => {
    const middleware = new RequestLoggerMiddleware();
    const loggerSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    let finishHandler: (() => void) | undefined;
    const req = {
      method: 'GET',
      originalUrl: '/api/v1/auth/sso/callback?code=one-time-code&state=one-time-state',
    } as any;
    const res = {
      statusCode: 302,
      on: jest.fn((_event: string, handler: () => void) => {
        finishHandler = handler;
      }),
    } as any;

    middleware.use(req, res, jest.fn());
    finishHandler?.();

    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('code=%5Bredacted%5D&state=%5Bredacted%5D'),
    );
    expect(loggerSpy).not.toHaveBeenCalledWith(expect.stringContaining('one-time-code'));
    loggerSpy.mockRestore();
  });
});
