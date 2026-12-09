'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/services/api';
import { initAuth } from '@/services/api';
import { useAuthStore } from '@/store/auth-store';
import { normalizeRoleName, type RoleValue } from '@/services/auth/role-utils';

interface CurrentUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  roles: RoleValue[];
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function finishSignIn() {
      try {
        if (!(await initAuth())) throw new Error('Could not restore the CHS session.');
        const response = await api.get<{ success: boolean; data: CurrentUser }>('/users/me');
        const user = response.data.data;
        const roles = (user.roles ?? []).map(normalizeRoleName).filter(Boolean);

        useAuthStore.getState().setUser({
          id: user.id,
          name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
          email: user.email,
          role: roles[0] ?? '',
        });

        const requestedReturnTo = new URLSearchParams(window.location.search).get('returnTo');
        const returnTo = requestedReturnTo?.startsWith('/') && !requestedReturnTo.startsWith('//')
          ? requestedReturnTo
          : null;
        const isSuperAdmin = roles.includes('SuperAdmin');
        const requestedAdminRoute = returnTo === '/admin' || returnTo?.startsWith('/admin/');
        const requestedCustomerRoute = returnTo === '/customer' || returnTo?.startsWith('/customer/');
        const requestedBusinessRoute = returnTo === '/dashboard' || returnTo?.startsWith('/dashboard/');
        const requestedAgentRoute = returnTo === '/agent' || returnTo?.startsWith('/agent/');
        const canUseReturnTo = returnTo && (
          requestedAdminRoute
            ? isSuperAdmin
            : requestedCustomerRoute
              ? roles.includes('Customer')
              : requestedBusinessRoute
                ? roles.includes('BusinessOwner')
                : requestedAgentRoute
                  ? roles.includes('AccountManager') || isSuperAdmin
                  : true
        );
        const defaultDestination = isSuperAdmin
          ? '/admin'
          : roles.includes('BoroughAdmin')
            ? '/auth?error=super_admin_required'
            : roles.includes('AccountManager')
              ? '/agent'
              : roles.includes('Customer')
                ? '/customer'
                : '/dashboard';
        const destination = requestedAdminRoute && !isSuperAdmin
          ? '/auth?error=super_admin_required'
          : canUseReturnTo ? returnTo : defaultDestination;
        if (active) router.replace(destination);
      } catch {
        if (active) setError('We could not finish sign-in with Central Hub. Please try again.');
      }
    }

    void finishSignIn();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 font-body">
      <div className="max-w-md text-center">
        {error ? (
          <>
            <h1 className="mb-2 text-xl font-bold text-[#1a1a1a]">Sign-in did not complete</h1>
            <p role="alert" className="mb-5 text-sm text-[#777]">{error}</p>
            <button onClick={() => router.replace('/auth')} className="rounded-xl bg-[#1a1a1a] px-5 py-3 text-sm font-bold text-white">
              Return to sign in
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[#f97316]/20 border-t-[#f97316]" />
            <h1 className="text-lg font-bold text-[#1a1a1a]">Completing sign-in…</h1>
            <p className="mt-1 text-sm text-[#777]">Verifying your Central Hub account.</p>
          </>
        )}
      </div>
    </main>
  );
}
