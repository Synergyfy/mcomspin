import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface McomIdentity {
  id?: string;
  sub?: string;
  mcomUserId?: string;
  email?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role?: string;
  profileType?: string;
  businessId?: string | null;
  businessName?: string | null;
  businessProfile?: {
    id?: string | null;
    businessName?: string | null;
    businessType?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    postcode?: string | null;
    country?: string | null;
    industry?: string | null;
    category?: string | null;
    subCategory?: string | null;
    description?: string | null;
    website?: string | null;
    logoUrl?: string | null;
    openingHours?: string | null;
    socialMedia?: string | null;
    membershipLevel?: string | null;
    membershipTier?: string | null;
    membershipStatus?: string | null;
  } | null;
  [key: string]: unknown;
}

interface McomAuthResponse {
  access_token?: string;
  accessToken?: string;
  user?: McomIdentity;
  entitlement?: {
    access?: {
      hasAccess?: boolean;
      reason?: string;
      accessType?: string;
    };
  };
}

@Injectable()
export class McomSsoService {
  private readonly logger = new Logger(McomSsoService.name);

  constructor(private readonly config: ConfigService) {}

  get frontendUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5004').replace(/\/+$/, '');
  }

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('MCOM_SOLUTIONS_URL') &&
      this.config.get<string>('MCOM_CLIENT_ID') &&
      this.config.get<string>('MCOM_CLIENT_SECRET') &&
      this.config.get<string>('MCOM_REDIRECT_URI'),
    );
  }

  buildAuthorizeUrl(state: string): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.requiredConfig('MCOM_CLIENT_ID'),
      redirect_uri: this.requiredConfig('MCOM_REDIRECT_URI'),
      scope: this.config.get<string>('MCOM_SCOPES') || 'profile email business',
      state,
    });
    return `${this.baseUrl()}/api/v1/auth/sso/authorize?${params}`;
  }

  async authenticate(code: string): Promise<McomIdentity> {
    const tokenResponse = await this.post<McomAuthResponse>(
      '/api/v1/auth/sso/token',
      {
        client_id: this.requiredConfig('MCOM_CLIENT_ID'),
        client_secret: this.requiredConfig('MCOM_CLIENT_SECRET'),
        code,
        redirect_uri: this.requiredConfig('MCOM_REDIRECT_URI'),
      },
      {},
    );

    const accessToken = tokenResponse.access_token || tokenResponse.accessToken;
    if (!accessToken) throw new ServiceUnavailableException('invalid_sso_response');

    const identity =
      tokenResponse.user?.email
        ? tokenResponse.user
        : await this.get<McomIdentity>('/api/v1/auth/sso/userinfo', accessToken);

    const isBusiness = [identity.role, identity.profileType].some(
      (value) => typeof value === 'string' && value.trim().toUpperCase() === 'BUSINESS',
    );
    if (isBusiness) {
      const entitlement =
        tokenResponse.entitlement ??
        (await this.get<McomAuthResponse['entitlement']>(
          '/api/v1/auth/sso/entitlement',
          accessToken,
        ));
      if (entitlement?.access?.hasAccess !== true) {
        this.logger.warn(
          `Business denied: reason=${entitlement?.access?.reason ?? 'unknown'} accessType=${entitlement?.access?.accessType ?? 'unknown'}`,
        );
        throw new Error('access_denied');
      }
    }

    if (!identity.email) throw new Error('identity_email_required');
    return identity;
  }

  private baseUrl(): string {
    const url = this.config.get<string>('MCOM_SOLUTIONS_URL');
    if (!url) throw new ServiceUnavailableException('sso_not_configured');
    return url.replace(/\/+$/, '');
  }

  private requiredConfig(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new ServiceUnavailableException('sso_not_configured');
    return value;
  }

  private async get<T>(path: string, accessToken: string): Promise<T> {
    const failureCode = path.endsWith('/userinfo')
      ? 'userinfo_request_failed'
      : 'entitlement_request_failed';
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl()}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error(failureCode);
    }
    if (!response.ok) throw new Error(failureCode);
    try {
      return (await response.json()) as T;
    } catch {
      throw new Error('invalid_sso_response');
    }
  }

  private async post<T>(
    path: string,
    body: Record<string, string>,
    headers: Record<string, string>,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl()}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error('token_exchange_failed');
    }
    if (!response.ok) throw new Error(`token_exchange_failed_${response.status}`);
    try {
      return (await response.json()) as T;
    } catch {
      throw new Error('invalid_sso_response');
    }
  }
}
