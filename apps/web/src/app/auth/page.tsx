'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const errorMessages: Record<string, string> = {
  not_configured: 'Central Hub sign-in is not configured for this environment.',
  invalid_state: 'Your sign-in session expired. Please try again.',
  access_denied: 'Your Central Hub account does not currently have MCOMSpin access.',
  identity_email_required: 'Central Hub did not provide an email for this account.',
  token_exchange_failed: 'Central Hub sign-in succeeded, but MCOMSpin could not exchange the authorization code.',
  userinfo_request_failed: 'MCOMSpin could not retrieve your identity from Central Hub.',
  entitlement_request_failed: 'MCOMSpin could not verify your Central Hub access.',
  invalid_sso_response: 'Central Hub returned an unexpected sign-in response.',
  provider_authorization_failed: 'Central Hub signed you in but did not complete MCOMSpin authorization.',
  chs_authentication_failed: 'MCOMSpin could not verify the Central Hub sign-in response.',
  local_account_failed: 'Central Hub sign-in succeeded, but MCOMSpin could not link or create your account.',
  session_setup_failed: 'MCOMSpin verified your Central Hub account but could not create a local session.',
  super_admin_required: 'The admin console is restricted to SuperAdmin accounts.',
  oauth_failed: 'We could not complete Central Hub sign-in. Please try again.',
};

export default function AuthPage() {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5005/api/v1').replace(/\/+$/, '');
  const centralHubSignInUrl = `${apiUrl}/auth/sso/login`;

  useEffect(() => {
    const errorCode = new URLSearchParams(window.location.search).get('error');
    if (errorCode) {
      const tokenStatus = errorCode.match(/^token_exchange_failed_(\d{3})$/)?.[1];
      const message = tokenStatus === '401'
        ? 'Central Hub rejected MCOMSpin’s client credentials.'
        : tokenStatus === '400'
          ? 'Central Hub rejected the authorization code or registered redirect URI.'
          : tokenStatus
            ? `Central Hub’s token exchange failed (HTTP ${tokenStatus}).`
            : errorMessages[errorCode] || 'Sign-in failed. Please try again.';
      setError(message);
    }
  }, []);

  const startSignIn = () => {
    setIsRedirecting(true);
    setError(null);

    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('returnTo');
    const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
    window.location.assign(`${centralHubSignInUrl}${query}`);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white px-4 py-16 font-body">
      <div className="fixed right-[-10%] top-[-20%] h-[600px] w-[600px] rounded-full bg-[#f97316]/[0.04] blur-[200px]" />
      <div className="fixed bottom-[-20%] left-[-10%] h-[500px] w-[500px] rounded-full bg-[#f97316]/[0.03] blur-[180px]" />

      <section className="relative z-10 w-full max-w-md rounded-2xl border border-[#eee] bg-white p-8 text-center shadow-xl shadow-black/[0.04]">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full bg-[#f97316]" />
          <span className="font-display text-xl font-bold tracking-tight text-[#1a1a1a]">MComSpin</span>
        </Link>

        <h1 className="mb-2 text-2xl font-bold text-[#1a1a1a]">Sign in to MComSpin</h1>
        <p className="mb-7 text-sm leading-relaxed text-[#777]">
          Use your Central Hub Solution account. Your CHS identity and access will be verified before you continue.
        </p>

        {error && (
          <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={startSignIn}
          disabled={isRedirecting}
          className="w-full rounded-xl bg-[#1a1a1a] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#f97316] disabled:cursor-wait disabled:opacity-60"
        >
          {isRedirecting ? 'Connecting to Central Hub…' : 'Continue with Central Hub Solution'}
        </button>

        <p className="mt-6 text-xs leading-relaxed text-[#999]">
          New to MCOM?{' '}
          <a href={centralHubSignInUrl} className="font-semibold text-[#f97316] underline underline-offset-2 hover:text-[#d85f0b]">
            Create or manage your account
          </a>{' '}
          through Central Hub Solution.
        </p>
      </section>
    </main>
  );
}
