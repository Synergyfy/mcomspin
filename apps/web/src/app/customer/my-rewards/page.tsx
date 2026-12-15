'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCustomerDashboard, useCustomerReward, useCustomerRewards, useRedeemReward } from '@/services/customer';
import { 
  Gift, 
  Clock, 
  Search, 
  ChevronRight, 
  Sparkles,
  X,
  ExternalLink
} from 'lucide-react';
import Link from 'next/link';

export default function MyRewardsPage() {
  const { data: walletData, isLoading, isError } = useCustomerRewards();
  const { data: dashboard } = useCustomerDashboard();
  const redeemMutation = useRedeemReward();
  const [filter, setFilter] = useState<'all' | 'unclaimed' | 'expiring'>('all');
  const [selectedReward, setSelectedReward] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [rewardActionError, setRewardActionError] = useState<string | null>(null);
  const {
    data: selectedRewardDetails,
    isLoading: detailsLoading,
    isError: detailsError,
  } = useCustomerReward(selectedReward?.id ?? '');

  const walletList = React.useMemo(() => {
    if (!walletData || typeof walletData !== 'object') return [];
    const available = (walletData as any).available || [];
    const redeemed = (walletData as any).redeemed || [];
    const expired = (walletData as any).expired || [];
    return [...available, ...redeemed, ...expired].map((item: any) => {
      const reward = item.reward || {};
      const business = reward.inventories?.[0]?.business || {};
      return {
        id: item.id,
        title: reward.name || '',
        provider: business.name || 'Platform reward',
        type: reward.type?.toLowerCase() || '',
        value: reward.value ?? '',
        details: reward.description || '',
        expiresAt: item.expiresAt,
        status: item.status,
      };
    });
  }, [walletData]);
  const handleRewardAction = () => {
    if (!selectedReward || !selectedRewardDetails?.actionUrl || selectedReward.status !== 'active') return;

    setRewardActionError(null);
    redeemMutation.mutate(
      { rewardId: selectedReward.id },
      {
        onSuccess: (result: any) => {
          if (typeof result?.actionUrl === 'string') {
            window.location.assign(result.actionUrl);
          } else {
            setRewardActionError('This reward has no valid action link configured.');
          }
        },
        onError: (reason: any) => setRewardActionError(
          reason?.response?.data?.message
            ?? reason?.response?.data?.error?.message
            ?? 'Could not redeem this reward. Please try again.',
        ),
      },
    );
  };
  const featuredCampaign = (dashboard as {
    featuredCampaigns?: Array<{ name?: string; description?: string | null }>;
  } | undefined)?.featuredCampaigns?.[0];

  // Filter logic
  const filteredRewards = walletList.filter((reward: any) => {
    const matchesFilter = filter === 'all' || (
      filter === 'unclaimed' ? reward.status === 'active' :
      filter === 'expiring' ? reward.status === 'active' && reward.expiresAt && new Date(reward.expiresAt).getTime() - Date.now() < 7 * 86400000 :
      true
    );
    const matchesSearch = !searchQuery || 
      (reward.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (reward.provider || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const getExpiryLabel = (reward: any) => {
    if (!reward.expiresAt) return 'Expiration not provided';
    const diffMs = new Date(reward.expiresAt).getTime() - Date.now();
    if (diffMs < 0) return 'Expired';
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0) return 'Expires today';
    if (diffDays === 1) return 'Expires tomorrow';
    if (diffDays < 30) return `Expires in ${diffDays}d`;
    const diffMonths = Math.floor(diffDays / 30);
    return `Expires in ${diffMonths}m`;
  };

  return (
    <div className="space-y-8 pb-20 text-left bg-stone-50/20 min-h-screen">
      {/* Page Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 text-left px-1">
        <div className="space-y-1">
          <p className="text-[10px] font-black tracking-[0.3em] text-orange-500 uppercase">Inventory</p>
          <h1 className="text-3xl md:text-4xl font-black text-stone-900 tracking-tight uppercase">My Rewards</h1>
          <p className="text-stone-500 text-sm max-w-md font-medium">
            Review rewards earned through your account and their current status.
          </p>
        </div>
        
        {/* Quick Stats */}
        <div className="flex items-center gap-4 bg-white border border-stone-100 rounded-[2rem] px-8 py-5 shadow-sm">
          <div className="text-center">
            <p className="text-[10px] font-black text-stone-300 uppercase tracking-widest">Total</p>
            <p className="text-2xl font-black text-stone-900 leading-tight">{isError ? '—' : walletList.length}</p>
          </div>
          <div className="w-px h-10 bg-stone-100" />
          <div className="text-center">
            <p className="text-[10px] font-black text-stone-300 uppercase tracking-widest">Active</p>
            <p className="text-2xl font-black text-orange-500 leading-tight">
              {isError ? '—' : walletList.filter((r: any) => r.status === 'active').length}
            </p>
          </div>
        </div>
      </header>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center bg-white border border-stone-100 p-2 rounded-2xl shadow-sm overflow-x-auto w-full sm:w-auto custom-scrollbar gap-1">
          {([
            { key: 'all' as const, label: 'All Rewards' },
            { key: 'unclaimed' as const, label: 'Available' },
            { key: 'expiring' as const, label: 'Expiring' },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                filter === tab.key 
                  ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' 
                  : 'text-stone-400 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-300" />
          <input 
            type="text" 
            placeholder="Search rewards..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-4 bg-white border border-stone-200 rounded-2xl text-sm focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/5 transition-all font-bold placeholder:text-stone-300 text-stone-900"
          />
        </div>
      </div>

      {/* Rewards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <div className="col-span-full flex items-center justify-center py-20">
              <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : isError ? (
            <p className="col-span-full py-16 text-center text-sm text-red-600">Could not load your rewards. Please try again.</p>
          ) : isError ? (
            <p className="col-span-full py-16 text-center text-sm text-red-600">Could not load your rewards. Please try again.</p>
          ) : filteredRewards.length > 0 ? (
            filteredRewards.map((reward: any) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={reward.id}
                onClick={() => {
                  setRewardActionError(null);
                  setSelectedReward(reward);
                }}
                className="group relative bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-sm hover:shadow-xl hover:border-orange-200 transition-all cursor-pointer overflow-hidden flex flex-col justify-between aspect-[4/5] sm:aspect-auto sm:min-h-[320px]"
              >
                {/* Visual Flair */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-orange-500/5 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                
                <div className="space-y-4 relative z-10 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black bg-stone-50 text-stone-400 px-3 py-1.5 rounded-xl border border-stone-100 uppercase tracking-widest">
                      {reward.provider}
                    </span>
                    {reward.status === 'active' && (
                      <span className="flex items-center gap-1.5 text-[9px] font-black text-orange-600 bg-orange-50 px-3 py-1 rounded-full uppercase tracking-widest">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                        Available
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xl font-black text-stone-900 leading-tight group-hover:text-orange-600 transition-colors uppercase">
                      {reward.title}
                    </h3>
                    <p className="text-stone-500 text-sm font-medium leading-relaxed line-clamp-2">
                      {reward.details}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 space-y-4 pt-6 text-left border-t border-stone-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-stone-300">
                      <Clock className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-black uppercase tracking-widest">{getExpiryLabel(reward)}</span>
                    </div>
                    <div className="text-xl font-black text-stone-900 tracking-tighter">
                      {reward.value}
                    </div>
                  </div>
                  
                  {reward.status === 'active' ? (
                    <Link
                      href={`/customer/redeem?rewardId=${reward.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full bg-stone-900 hover:bg-orange-500 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg shadow-stone-200"
                    >
                      Redeem Reward
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  ) : (
                    <p className="text-center text-[10px] font-black uppercase tracking-widest text-stone-400">
                      {reward.status === 'redeemed' ? 'Already redeemed' : 'Not available'}
                    </p>
                  )}
                </div>

                {/* Status Overlay for Redeemed */}
                {reward.status === 'redeemed' && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-sm z-20 flex items-center justify-center">
                    <span className="border-4 border-stone-200 text-stone-300 font-black text-3xl px-8 py-3 rounded-2xl uppercase tracking-tighter -rotate-12 opacity-80">
                      Claimed
                    </span>
                  </div>
                )}
              </motion.div>
            ))
          ) : (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full py-20 bg-white border border-stone-100 border-dashed rounded-[3rem] flex flex-col items-center justify-center gap-4 text-center shadow-sm"
            >
              <div className="w-20 h-20 bg-stone-50 rounded-[2rem] flex items-center justify-center">
                <Gift className="w-10 h-10 text-stone-200" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-stone-900 uppercase">No rewards found</h3>
                <p className="text-stone-400 text-sm font-medium">Try adjusting your filters or play a game to win!</p>
              </div>
              <button 
                onClick={() => { setFilter('all'); setSearchQuery(''); }}
                className="text-[10px] font-black text-orange-500 uppercase tracking-widest hover:underline mt-2"
              >
                Clear all filters
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedReward && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedReward(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-[3rem] shadow-2xl overflow-hidden border border-stone-100 relative text-left"
            >
              {/* Modal Header/Art */}
              <div className="h-48 bg-gradient-to-br from-orange-400 to-orange-600 p-8 flex flex-col justify-end relative overflow-hidden">
                <Sparkles className="absolute top-4 right-8 w-24 h-24 text-white/20" />
                <div className="relative z-10 space-y-1">
                  <span className="text-[10px] font-black text-white/70 uppercase tracking-[0.3em]">Reward details</span>
                  <h2 className="text-4xl font-black text-white uppercase italic tracking-tighter leading-none">{selectedReward.provider}</h2>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-10 space-y-10">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-3xl font-black text-stone-900 leading-tight uppercase tracking-tighter">{selectedReward.title}</h3>
                    <div className="text-3xl font-black text-orange-500 tracking-tighter whitespace-nowrap">{selectedReward.value}</div>
                  </div>
                  <p className="text-stone-500 text-sm font-medium leading-relaxed">
                    {selectedReward.details}
                  </p>
                </div>

                {/* Reward CTA */}
                <div className="bg-stone-50 border border-stone-100 rounded-[2.5rem] p-8 flex flex-col items-center gap-4 shadow-inner text-center">
                  {detailsLoading ? (
                    <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  ) : detailsError ? (
                    <p className="text-sm text-red-600">Could not load this reward. Please try again.</p>
                  ) : selectedRewardDetails?.actionUrl ? (
                    <>
                      <p className="text-sm text-stone-600">Use this button to open the reward link. The reward will be marked as redeemed.</p>
                      {rewardActionError && <p className="text-sm text-red-600">{rewardActionError}</p>}
                      <button
                        onClick={handleRewardAction}
                        disabled={redeemMutation.isPending || selectedReward.status !== 'active'}
                        className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-stone-300 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all shadow-xl shadow-orange-500/20 flex items-center justify-center gap-2"
                      >
                        {redeemMutation.isPending ? 'Opening reward…' : selectedRewardDetails.ctaLabel || 'Get Now'}
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <p className="text-sm text-stone-600">This reward has no action link configured. Please contact the game administrator.</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={() => setSelectedReward(null)}
                    className="flex-1 border border-stone-100 hover:border-stone-900 text-stone-900 py-5 rounded-[20px] text-xs font-black uppercase tracking-[0.2em] transition-all"
                  >
                    Close
                  </button>
                </div>

              </div>
              <button 
                onClick={() => setSelectedReward(null)} 
                className="absolute top-6 right-6 w-10 h-10 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-orange-500 transition-all z-20"
              >
                <X size={20} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Featured campaign from the customer dashboard API */}
      {featuredCampaign && (
        <section className="bg-white border border-stone-100 rounded-[3rem] p-10 md:p-16 relative overflow-hidden text-left shadow-sm">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-orange-500/[0.03] to-transparent pointer-events-none" />
        
        <div className="max-w-xl space-y-8 relative z-10">
          <div className="flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-orange-500" />
            <span className="text-[11px] font-black tracking-[0.3em] text-orange-500 uppercase">Featured campaign</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-black text-stone-900 leading-[0.9] tracking-tighter uppercase italic">
            {featuredCampaign.name}
          </h2>
          {featuredCampaign.description && (
            <p className="text-stone-500 text-base font-medium leading-relaxed">
              {featuredCampaign.description}
            </p>
          )}
          <div className="flex flex-wrap gap-4 pt-4">
            <Link href="/customer/active-games" className="bg-stone-900 hover:bg-orange-500 text-white px-10 py-5 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-all shadow-xl shadow-stone-200 active:scale-95">
              View campaigns
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
        
        {/* Decorative background elements */}
        <div className="hidden lg:block absolute right-16 top-1/2 -translate-y-1/2 space-y-12 opacity-5">
           <Gift className="w-32 h-32 text-stone-900" />
           <Sparkles className="w-24 h-24 text-stone-900 -translate-x-12" />
        </div>
      </section>
      )}
    </div>
  );
}
