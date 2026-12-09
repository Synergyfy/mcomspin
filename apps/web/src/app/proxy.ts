'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken } from '@/services/token-store';
import { initAuth } from '@/services/api';
import { normalizeRoleName } from '@/services/auth/role-utils';

export function AuthProxy({
  children,
  allowedRoles,
  signInPath = '/auth',
}: {
  children: React.ReactNode;
  allowedRoles: string[];
  signInPath?: string;
}) {
  const router = useRouter();
  const [verified, setVerified] = useState(false);

  const redirectToSignIn = useCallback(() => {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    router.replace(`${signInPath}?returnTo=${encodeURIComponent(returnTo)}`);
  }, [router, signInPath]);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      let token = typeof window !== 'undefined' ? getAccessToken() : null;

      if (!token) {
        const restored = await initAuth();
        if (cancelled) return;
        if (!restored) {
          redirectToSignIn();
          return;
        }
        token = getAccessToken();
        if (!token) {
          redirectToSignIn();
          return;
        }
      }

      try {
        const parts = token.split('.');
        if (parts.length !== 3) {
          redirectToSignIn();
          return;
        }

        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const binary = window.atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const jsonPayload = new TextDecoder().decode(bytes);
        const payload = JSON.parse(jsonPayload);

        if (payload.exp && Date.now() >= payload.exp * 1000) {
          redirectToSignIn();
          return;
        }

        const userRoles: string[] = Array.isArray(payload.roles)
          ? payload.roles.map(normalizeRoleName)
          : [];
        const hasRole = allowedRoles.some((r) =>
          userRoles.some((role) => role.toLowerCase() === r.toLowerCase())
        );

        if (!hasRole) {
          redirectToSignIn();
          return;
        }

        if (!cancelled) setVerified(true);
      } catch {
        if (!cancelled) redirectToSignIn();
      }
    }

    verify();

    return () => { cancelled = true; };
  }, [router, allowedRoles, redirectToSignIn]);

  if (!verified) {
    return React.createElement(
      'main',
      {
        role: 'status',
        className: 'flex min-h-screen items-center justify-center bg-[#fafaf9] font-body',
      },
      React.createElement(
        'div',
        { className: 'flex items-center gap-3 text-sm text-[#666]' },
        React.createElement('span', {
          className: 'h-5 w-5 animate-spin rounded-full border-2 border-[#f97316]/20 border-t-[#f97316]',
        }),
        React.createElement('span', null, 'Verifying your sign-in…'),
      ),
    );
  }

  return children as React.ReactElement;
}
