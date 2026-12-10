import { ConfigService } from '@nestjs/config';
import { McomSsoService } from './mcom-sso.service';

describe('McomSsoService', () => {
  const configValues: Record<string, string> = {
    MCOM_SOLUTIONS_URL: 'https://central.example',
    MCOM_CLIENT_ID: 'mcomspin-test',
    MCOM_CLIENT_SECRET: 'test-secret',
    MCOM_REDIRECT_URI: 'https://api.example.com/api/v1/auth/sso/callback',
  };
  let service: McomSsoService;

  beforeEach(() => {
    const config = {
      get: jest.fn((key: string, defaultValue?: string) => configValues[key] ?? defaultValue),
    };
    service = new McomSsoService(config as unknown as ConfigService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('builds the CHS authorization URL with the configured callback and state', () => {
    const url = new URL(service.buildAuthorizeUrl('secure-state'));

    expect(url.origin).toBe('https://central.example');
    expect(url.pathname).toBe('/api/v1/auth/sso/authorize');
    expect(url.searchParams.get('client_id')).toBe('mcomspin-test');
    expect(url.searchParams.get('redirect_uri')).toBe(configValues.MCOM_REDIRECT_URI);
    expect(url.searchParams.get('state')).toBe('secure-state');
    expect(url.searchParams.get('response_type')).toBe('code');
  });

  it('exchanges the code for a customer and skips entitlement check', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'central-access-token',
          user: { id: 'chs-user', email: 'user@example.com', profileType: 'CUSTOMER' },
          entitlement: { access: { hasAccess: false, reason: 'PLATFORM_NOT_IN_MEMBERSHIP' } },
        }),
      } as Response);

    await expect(service.authenticate('auth-code')).resolves.toMatchObject({
      id: 'chs-user',
      email: 'user@example.com',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(
      expect.objectContaining({
        client_id: 'mcomspin-test',
        client_secret: 'test-secret',
        code: 'auth-code',
        redirect_uri: configValues.MCOM_REDIRECT_URI,
      }),
    );
  });

  it('allows a business when CHS grants access', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'central-access-token',
          user: { id: 'biz-user', email: 'biz@example.com', role: 'BUSINESS', profileType: 'BUSINESS' },
          entitlement: { access: { hasAccess: true, accessType: 'WHITELABEL' } },
        }),
      } as Response);

    await expect(service.authenticate('auth-code')).resolves.toMatchObject({
      id: 'biz-user',
      email: 'biz@example.com',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a business without an MCOMSpin entitlement', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'central-access-token',
          user: { id: 'biz-user', email: 'biz@example.com', role: 'BUSINESS', profileType: 'BUSINESS' },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access: { hasAccess: false, reason: 'WHITELABEL_ACCESS_DENIED', accessType: 'NONE' } }),
      } as Response);

    await expect(service.authenticate('auth-code')).rejects.toMatchObject({
      message: 'access_denied',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('identifies token exchange failures without exposing the upstream response', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'private upstream detail' }),
    } as Response);

    await expect(service.authenticate('auth-code')).rejects.toMatchObject({
      message: 'token_exchange_failed_401',
    });
  });

  it('identifies userinfo request failures', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'central-access-token' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'private upstream detail' }),
      } as Response);

    await expect(service.authenticate('auth-code')).rejects.toMatchObject({
      message: 'userinfo_request_failed',
    });
  });

  it('identifies entitlement request failures for business users', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'central-access-token',
          user: { id: 'biz-user', email: 'biz@example.com', role: 'BUSINESS', profileType: 'BUSINESS' },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ message: 'private upstream detail' }),
      } as Response);

    await expect(service.authenticate('auth-code')).rejects.toMatchObject({
      message: 'entitlement_request_failed',
    });
  });
});
