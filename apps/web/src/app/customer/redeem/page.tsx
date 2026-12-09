'use client';

import React, { useMemo, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useCustomerReward, useRedeemReward } from '@/services/customer';
import { ArrowLeft, AlertCircle, Store, ChevronRight, Clock, ExternalLink } from 'lucide-react';
import Link from 'next/link';

function RedemptionPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rewardId = searchParams.get('rewardId');
  const { data: rewardData, isLoading: rewardLoading, isError: rewardError } = useCustomerReward(rewardId ?? '');
  const redeemMutation = useRedeemReward();
  const [actionError, setActionError] = useState<string | null>(null);

  const reward = useMemo(() => {
    if (!rewardData) return null;
    const data = rewardData as any;
    return {
      id: data.id,
      title: data.reward?.name ?? 'Reward details unavailable',
      provider: data.business?.name ?? 'Platform reward',
      value: data.reward?.value ?? '—',
      details: data.reward?.description ?? '',
      actionUrl: data.actionUrl ?? null,
      ctaLabel: data.ctaLabel || 'Get Now',
      expiresAt: data.expiresAt ?? null,
      status: data.status,
    };
  }, [rewardData]);

  const handleRedeem = () => {
    if (!reward || reward.status !== 'active' || !reward.actionUrl) return;
    setActionError(null);
    redeemMutation.mutate(
      { rewardId: reward.id },
      {
        onSuccess: (result: any) => {
          if (typeof result?.actionUrl === 'string') {
            window.location.assign(result.actionUrl);
          } else {
            setActionError('This reward has no valid action link configured.');
          }
        },
      },
    );
  };

  if (rewardLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (rewardError || !reward) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 bg-orange-50 rounded-full flex items-center justify-center mb-6">
          <AlertCircle className="w-10 h-10 text-orange-500" />
        </div>
        <h1 className="text-2xl font-black text-stone-900 uppercase mb-2">
          {rewardError ? 'Reward Could Not Be Loaded' : 'Reward Not Found'}
        </h1>
        <p className="text-stone-500 mb-8 max-w-xs">
          {rewardError
            ? 'The reward service could not be reached. Please try again.'
            : 'We could not locate this reward. It may have been used or expired.'}
        </p>
        <Link href="/customer/my-rewards" className="bg-stone-900 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-xl">
          Return to Rewards
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col text-left">
      {/* Header */}
      <header className="bg-white border-b border-stone-100 px-6 py-6 sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="w-10 h-10 rounded-full bg-stone-50 flex items-center justify-center text-stone-400 hover:text-stone-900 transition-colors">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <p className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em]">Reward action</p>
            <h1 className="text-xl font-black text-stone-900 uppercase">Redeem Reward</h1>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-2xl mx-auto w-full p-6 space-y-8">
        {/* Reward Summary Card */}
        <section className="bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-sm flex flex-col md:flex-row gap-8">
          <div className="w-24 h-24 bg-orange-50 rounded-3xl flex items-center justify-center shrink-0 shadow-inner">
            <span className="text-2xl font-black text-orange-500 uppercase">
              {reward.provider.substring(0, 2)}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Store className="w-3.5 h-3.5 text-stone-300" />
              <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">{reward?.provider}</span>
            </div>
            <h2 className="text-2xl font-black text-stone-900 leading-tight uppercase">{reward?.title}</h2>
            <div className="text-xl font-black text-orange-500">{reward?.value}</div>
            <p className="text-stone-500 text-sm font-medium leading-relaxed pt-2">{reward?.details}</p>
          </div>
        </section>

        {/* Configured reward action */}
        <section className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h3 className="text-[10px] font-black text-stone-300 uppercase tracking-[0.3em]">Use your reward</h3>
            <div className="flex items-center gap-2 text-orange-500">
              <Clock className="w-3 h-3" />
              <span className="text-[10px] font-black uppercase tracking-widest">
                {reward?.expiresAt
                  ? `Valid until ${new Date(reward.expiresAt).toLocaleDateString()}`
                  : 'Expiration not provided'}
              </span>
            </div>
          </div>
          <div className="bg-white border border-stone-100 rounded-[2.5rem] p-10 shadow-sm">
            <p className="mb-6 text-center text-sm text-stone-500">
              This button opens the action link configured by the game administrator and marks the reward as redeemed.
            </p>
            {redeemMutation.isError && (
              <p className="mb-4 text-center text-sm text-red-600">
                {(redeemMutation.error as any)?.response?.data?.message
                  ?? (redeemMutation.error as any)?.response?.data?.error?.message
                  ?? 'Redemption failed. The reward may already be used or expired.'}
              </p>
            )}
            {actionError && <p className="mb-4 text-center text-sm text-red-600">{actionError}</p>}
            {reward.status !== 'active' && (
              <p className="mb-4 text-center text-sm text-stone-500">
                This reward is {reward.status} and cannot be redeemed.
              </p>
            )}
            {!reward.actionUrl && (
              <p className="mb-4 text-center text-sm text-stone-500">
                This reward has no valid action link configured. Please contact the game administrator.
              </p>
            )}
            <button
              onClick={handleRedeem}
              disabled={redeemMutation.isPending || reward.status !== 'active' || !reward.actionUrl}
              className={`w-full py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-sm transition-all flex items-center justify-center gap-3 ${
                redeemMutation.isPending
                  ? 'bg-stone-100 text-stone-400 cursor-not-allowed' 
                  : 'bg-orange-500 text-white shadow-xl shadow-orange-500/20 hover:scale-[1.02] active:scale-[0.98]'
              }`}
            >
              {redeemMutation.isPending ? (
                <>
                  <div className="w-4 h-4 border-2 border-stone-300 border-t-stone-500 rounded-full animate-spin" />
                  Opening reward...
                </>
              ) : (
                <>
                  {reward.ctaLabel}
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </section>

        {/* Terms/Footer */}
        <footer className="text-center space-y-6 pb-12">
          <div className="bg-white border border-stone-100 rounded-3xl p-6">
            <p className="text-[9px] text-stone-400 font-black uppercase tracking-widest leading-relaxed">
              Using this action will mark the reward as redeemed and cannot be undone.
            </p>
          </div>
          <Link href="/customer/history" className="inline-flex items-center gap-2 text-stone-400 hover:text-orange-500 transition-colors">
             <span className="text-[10px] font-black uppercase tracking-widest">Transaction Guidelines</span>
             <ExternalLink className="w-3 h-3" />
          </Link>
        </footer>
      </div>
    </div>
  );
}

export default function RedemptionPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-stone-50 flex items-center justify-center uppercase font-black tracking-widest text-stone-300">Syncing Vault...</div>}>
      <RedemptionPageContent />
    </Suspense>
  );
}
