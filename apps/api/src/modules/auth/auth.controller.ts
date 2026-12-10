import { Controller, Get, Post, Body, HttpCode, HttpStatus, UseGuards, Req, Res, UnauthorizedException, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { McomSsoService } from './mcom-sso.service';
import * as crypto from 'crypto';

const SSO_STATE_COOKIE = 'mcomspin_sso_state';
const SSO_RETURN_TO_COOKIE = 'mcomspin_sso_return_to';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private authService: AuthService,
    private mcomSsoService: McomSsoService,
  ) {}

  @Public()
  @Get('sso/login')
  ssoLogin(@Query('returnTo') returnTo: string | undefined, @Res() res: Response) {
    if (!this.mcomSsoService.isConfigured()) {
      return res.redirect(`${this.mcomSsoService.frontendUrl}/auth?error=not_configured`);
    }

    const state = crypto.randomBytes(32).toString('hex');
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      maxAge: 10 * 60 * 1000,
      path: '/api/v1/auth/sso',
    };
    res.cookie(SSO_STATE_COOKIE, state, cookieOptions);
    res.cookie(SSO_RETURN_TO_COOKIE, this.safeReturnTo(returnTo), cookieOptions);
    return res.redirect(this.mcomSsoService.buildAuthorizeUrl(state));
  }

  @Public()
  @Get('sso/callback')
  async ssoCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') providerError: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    let failureStage = 'state_validation';
    try {
      if (!state || state !== req.cookies?.[SSO_STATE_COOKIE]) {
        throw new Error('invalid_state');
      }
      if (providerError) {
        failureStage = 'provider_authorization';
        throw new Error(providerError === 'access_denied' ? 'access_denied' : 'oauth_failed');
      }
      if (!code) throw new Error('missing_code');

      failureStage = 'chs_authentication';
      const identity = await this.mcomSsoService.authenticate(code);
      failureStage = 'local_account';
      const result = await this.authService.loginWithMcom(identity);
      failureStage = 'session_setup';
      this.setTokenCookies(res, result.accessToken, result.refreshToken);

      const returnTo = this.safeReturnTo(req.cookies?.[SSO_RETURN_TO_COOKIE]);
      this.clearSsoCookies(res);
      return res.redirect(
        `${this.mcomSsoService.frontendUrl}/auth/callback?returnTo=${encodeURIComponent(returnTo)}`,
      );
    } catch (error) {
      this.logger.warn(
        `CHS sign-in failed: stage=${failureStage} ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      const errorMessage = error instanceof Error ? error.message : '';
      const knownErrorCodes = [
        'missing_code',
        'invalid_state',
        'invalid_sso_response',
        'access_denied',
        'identity_email_required',
        'token_exchange_failed',
        'userinfo_request_failed',
        'entitlement_request_failed',
        'sso_not_configured',
        'sso_request_failed',
      ];
      const isTokenExchangeHttpError = /^token_exchange_failed_\d{3}$/.test(errorMessage);
      const errorCode = knownErrorCodes.includes(errorMessage)
        ? errorMessage
        : isTokenExchangeHttpError
          ? errorMessage
          : failureStage === 'provider_authorization'
          ? 'provider_authorization_failed'
          : failureStage === 'chs_authentication'
            ? 'chs_authentication_failed'
            : failureStage === 'local_account'
              ? 'local_account_failed'
              : failureStage === 'session_setup'
                ? 'session_setup_failed'
                : 'oauth_failed';
      this.clearSsoCookies(res);
      return res.redirect(
        `${this.mcomSsoService.frontendUrl}/auth?error=${encodeURIComponent(errorCode)}`,
      );
    }
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new user account' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.register(dto);
    this.setTokenCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    this.setTokenCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = dto.refreshToken || req.cookies?.refreshToken;
    if (!refreshToken) throw new UnauthorizedException('No refresh token provided');
    const result = await this.authService.refresh(refreshToken);
    this.setTokenCookies(res, result.accessToken, result.refreshToken);
    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Logout and revoke tokens' })
  async logout(
    @CurrentUser('id') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken;
    await this.authService.logout(userId, refreshToken);
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return { message: 'Logged out successfully' };
  }

  @Public()
  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send OTP to email or phone' })
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify OTP code' })
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const result: any = await this.authService.verifyOtp(dto);
    if (result.accessToken) {
      this.setTokenCookies(res, result.accessToken, result.refreshToken);
    }
    return result;
  }

  @Public()
  @Post('login/social')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with social provider (Google, Apple)' })
  async socialLogin(@Body() dto: SocialLoginDto, @Res({ passthrough: true }) res: Response) {
    const result: any = await this.authService.socialLogin(dto);
    if (result.accessToken) {
      this.setTokenCookies(res, result.accessToken, result.refreshToken);
    }
    return result;
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user profile' })
  getProfile(@CurrentUser('id') userId: string) {
    return this.authService.getProfile(userId);
  }

  private setTokenCookies(res: Response, accessToken: string, refreshToken: string) {
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  private safeReturnTo(value?: string): string {
    if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
      return '';
    }
    try {
      const url = new URL(value, 'https://mcomspin.invalid');
      if (url.origin !== 'https://mcomspin.invalid' || url.pathname.startsWith('/auth')) {
        return '';
      }
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return '';
    }
  }

  private clearSsoCookies(res: Response) {
    res.clearCookie(SSO_STATE_COOKIE, { path: '/api/v1/auth/sso' });
    res.clearCookie(SSO_RETURN_TO_COOKIE, { path: '/api/v1/auth/sso' });
  }
}
