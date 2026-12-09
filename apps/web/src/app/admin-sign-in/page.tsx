'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLogin } from '@/services/auth/hook';
import { normalizeRoleName } from '@/services/auth/role-utils';
import { clearTokens } from '@/services/token-store';
import { useAuthStore } from '@/store/auth-store';

export default function AdminSignInPage() {
  const router = useRouter();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (response) => {
          const roles = [
            ...(response.user.roles ?? []).map(normalizeRoleName),
            normalizeRoleName(response.user.role),
          ];
          if (!roles.includes('SuperAdmin')) {
            clearTokens();
            useAuthStore.getState().clearUser();
            setError('This account does not have SuperAdmin access.');
            return;
          }
          router.replace('/admin');
        },
        onError: () => setError('Sign-in failed. Check your email and password.'),
      },
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500">MComSpin Admin</p>
        <h1 className="mt-3 text-2xl font-black text-stone-900">SuperAdmin sign in</h1>
        <p className="mt-2 text-sm text-stone-500">Use the local administrator credentials provisioned for this environment.</p>

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-stone-600">Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm text-stone-900 outline-none focus:border-orange-500"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-stone-600">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm text-stone-900 outline-none focus:border-orange-500"
            />
          </label>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={login.isPending}
            className="w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-orange-500 disabled:cursor-wait disabled:opacity-60"
          >
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-stone-500">
          CHS administrators can also <Link href="/auth?returnTo=%2Fadmin" className="font-bold text-orange-600 hover:underline">sign in with Central Hub</Link>.
        </p>
      </section>
    </main>
  );
}
