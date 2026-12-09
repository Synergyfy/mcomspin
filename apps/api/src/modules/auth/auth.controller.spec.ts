import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { mockPrisma, mockJwtService, mockConfigService } from '../../../test/mocks';
import { McomSsoService } from './mcom-sso.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;
  let mcomSsoService: McomSsoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: McomSsoService, useValue: {
          isConfigured: jest.fn().mockReturnValue(false),
          frontendUrl: 'http://localhost:5004',
          buildAuthorizeUrl: jest.fn(),
          authenticate: jest.fn(),
        } },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
    mcomSsoService = module.get<McomSsoService>(McomSsoService);
    jest.clearAllMocks();
  });

  describe('CHS SSO', () => {
    it('redirects to CHS and sets an OAuth state cookie', () => {
      jest.mocked(mcomSsoService.isConfigured).mockReturnValue(true);
      jest.mocked(mcomSsoService.buildAuthorizeUrl).mockReturnValue('https://central.example/authorize');
      const res = { cookie: jest.fn(), redirect: jest.fn() } as any;

      controller.ssoLogin('/play?campaign=camp-1', res);

      expect(res.cookie).toHaveBeenCalledWith(
        'mcomspin_sso_state',
        expect.any(String),
        expect.objectContaining({ httpOnly: true, sameSite: 'lax' }),
      );
      expect(res.redirect).toHaveBeenCalledWith('https://central.example/authorize');
      expect(mcomSsoService.buildAuthorizeUrl).toHaveBeenCalledWith(expect.any(String));
    });

    it('exchanges a valid callback and restores the requested internal route', async () => {
      jest.mocked(mcomSsoService.authenticate).mockResolvedValue({
        id: 'chs-user-1',
        email: 'customer@example.com',
        profileType: 'CUSTOMER',
      });
      jest.spyOn(authService, 'loginWithMcom').mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: { id: 'user-1', email: 'customer@example.com', roles: ['Customer'] },
      });
      const req = {
        cookies: {
          mcomspin_sso_state: 'valid-state',
          mcomspin_sso_return_to: '/play?campaign=camp-1',
        },
      } as any;
      const res = { cookie: jest.fn(), clearCookie: jest.fn(), redirect: jest.fn() } as any;

      await controller.ssoCallback('authorization-code', 'valid-state', undefined, req, res);

      expect(mcomSsoService.authenticate).toHaveBeenCalledWith('authorization-code');
      expect(res.cookie).toHaveBeenCalledTimes(2);
      expect(res.redirect).toHaveBeenCalledWith(
        'http://localhost:5004/auth/callback?returnTo=%2Fplay%3Fcampaign%3Dcamp-1',
      );
    });

    it('rejects callbacks with an invalid state', async () => {
      const req = { cookies: { mcomspin_sso_state: 'expected' } } as any;
      const res = { clearCookie: jest.fn(), redirect: jest.fn() } as any;

      await controller.ssoCallback('authorization-code', 'attacker-state', undefined, req, res);

      expect(mcomSsoService.authenticate).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        'http://localhost:5004/auth?error=invalid_state',
      );
    });

    it('returns a CHS access-denied error after validating state', async () => {
      const req = { cookies: { mcomspin_sso_state: 'valid-state' } } as any;
      const res = { clearCookie: jest.fn(), redirect: jest.fn() } as any;

      await controller.ssoCallback(undefined, 'valid-state', 'access_denied', req, res);

      expect(mcomSsoService.authenticate).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(
        'http://localhost:5004/auth?error=access_denied',
      );
    });

    it('identifies CHS token verification failures without exposing details', async () => {
      jest.mocked(mcomSsoService.authenticate).mockRejectedValue(new Error('token endpoint detail'));
      const req = { cookies: { mcomspin_sso_state: 'valid-state' } } as any;
      const res = { clearCookie: jest.fn(), redirect: jest.fn() } as any;

      await controller.ssoCallback('authorization-code', 'valid-state', undefined, req, res);

      expect(res.redirect).toHaveBeenCalledWith(
        'http://localhost:5004/auth?error=chs_authentication_failed',
      );
    });

    it('identifies local account provisioning failures without exposing details', async () => {
      jest.mocked(mcomSsoService.authenticate).mockResolvedValue({
        id: 'chs-user-1',
        email: 'customer@example.com',
        profileType: 'CUSTOMER',
      });
      jest.spyOn(authService, 'loginWithMcom').mockRejectedValue(new Error('database detail'));
      const req = { cookies: { mcomspin_sso_state: 'valid-state' } } as any;
      const res = { clearCookie: jest.fn(), redirect: jest.fn() } as any;

      await controller.ssoCallback('authorization-code', 'valid-state', undefined, req, res);

      expect(res.redirect).toHaveBeenCalledWith(
        'http://localhost:5004/auth?error=local_account_failed',
      );
    });
  });

  describe('register', () => {
    it('should register and set cookies', async () => {
      const result = { accessToken: 'at', refreshToken: 'rt', user: { id: '1', email: 'a@b.com', roles: [] } };
      jest.spyOn(authService, 'register').mockResolvedValue(result);

      const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;
      const output = await controller.register(
        { email: 'a@b.com', password: 'pass123', firstName: 'A', lastName: 'B' },
        res,
      );

      expect(output).toEqual(result);
      expect(res.cookie).toHaveBeenCalledTimes(2);
    });
  });

  describe('login', () => {
    it('should login and set cookies', async () => {
      const result = { accessToken: 'at', refreshToken: 'rt', user: { id: '1', email: 'a@b.com', roles: [] } };
      jest.spyOn(authService, 'login').mockResolvedValue(result);

      const res = { cookie: jest.fn() } as any;
      const output = await controller.login({ email: 'a@b.com', password: 'pass123' }, res);

      expect(output).toEqual(result);
      expect(res.cookie).toHaveBeenCalledTimes(2);
    });
  });

  describe('refresh', () => {
    it('should refresh tokens', async () => {
      const result = { accessToken: 'at2', refreshToken: 'rt2', user: { id: '1', email: 'a@b.com', roles: [] } };
      jest.spyOn(authService, 'refresh').mockResolvedValue(result);

      const req = { cookies: {} } as any;
      const res = { cookie: jest.fn() } as any;
      const output = await controller.refresh({ refreshToken: 'old-rt' }, req, res);

      expect(output).toEqual(result);
    });

    it('should refresh from the HttpOnly cookie when the body has no token', async () => {
      const result = { accessToken: 'at2', refreshToken: 'rt2', user: { id: '1', email: 'a@b.com', roles: [] } };
      const refresh = jest.spyOn(authService, 'refresh').mockResolvedValue(result);
      const req = { cookies: { refreshToken: 'cookie-refresh-token' } } as any;
      const res = { cookie: jest.fn() } as any;

      await controller.refresh({}, req, res);

      expect(refresh).toHaveBeenCalledWith('cookie-refresh-token');
    });
  });

  describe('logout', () => {
    it('should clear cookies and call service', async () => {
      jest.spyOn(authService, 'logout').mockResolvedValue(undefined);

      const req = { cookies: { refreshToken: 'rt' } } as any;
      const res = { clearCookie: jest.fn() } as any;
      const output = await controller.logout('user-1', req, res);

      expect(output).toEqual({ message: 'Logged out successfully' });
      expect(res.clearCookie).toHaveBeenCalledTimes(2);
    });
  });
});
