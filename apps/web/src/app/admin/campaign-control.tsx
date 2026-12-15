'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Gift,
  Zap,
  ShieldAlert,
  LayoutGrid,
} from 'lucide-react';
import {
  useAdminCampaigns,
  useAdminRewards,
  useCreateAdminReward
} from '@/services/admin';

/* ─── UI COMPONENTS ─── */
const Card = ({ children, title }: { children: React.ReactNode, title?: string }) => (
  <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
    {title && <h3 className="text-[11px] font-bold uppercase tracking-widest text-stone-500 mb-6">{title}</h3>}
    {children}
  </div>
);

const Badge = ({ children, variant = 'neutral' }: { children: React.ReactNode, variant?: 'neutral' | 'green' | 'red' | 'yellow' }) => {
  const styles = {
    neutral: 'bg-stone-100 text-stone-700',
    green: 'bg-green-50 text-green-700',
    red: 'bg-red-50 text-red-700',
    yellow: 'bg-amber-50 text-amber-700',
  };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${styles[variant]}`}>{children}</span>;
};

/* ─── MAIN COMPONENT ─── */
export const CampaignControl = () => {
  const [activeTab, setActiveTab] = useState('active');

  const campaignsQuery = useAdminCampaigns();
  const rewardsQuery = useAdminRewards();

  const campaignList = Array.isArray(campaignsQuery.data?.data)
    ? campaignsQuery.data.data
    : Array.isArray(campaignsQuery.data)
      ? campaignsQuery.data
      : [];
  const rewardList = React.useMemo(() => (
    Array.isArray(rewardsQuery.data?.data)
      ? rewardsQuery.data.data
      : Array.isArray(rewardsQuery.data)
        ? rewardsQuery.data
        : []
  ), [rewardsQuery.data]);

  const [newReward, setNewReward] = useState({
    name: '',
    type: 'Discount',
    value: '',
    currency: '',
    category: 'Coupon',
  });

  const createRewardMutation = useCreateAdminReward();

  const handleCreateReward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReward.name.trim()) {
      alert('Please enter a reward name');
      return;
    }
    if (!newReward.value.trim() || !Number.isFinite(Number(newReward.value)) || Number(newReward.value) < 0) {
      alert('Please enter a valid non-negative reward value');
      return;
    }
    createRewardMutation.mutate({
      name: newReward.name,
      type: newReward.type,
      value: newReward.value.trim(),
      isActive: true,
      ...(newReward.currency.trim() ? { currency: newReward.currency.trim().toUpperCase() } : {}),
      metadata: { category: newReward.category },
    }, {
      onSuccess: () => {
        setNewReward({
          name: '',
          type: 'Discount',
          value: '',
          currency: '',
          category: 'Coupon',
        });
        alert('Reward created successfully!');
      },
      onError: (err: any) => {
        alert(err?.response?.data?.message || err?.message || 'Failed to create reward');
      }
    });
  };

  const stats = React.useMemo(() => {
    const counts = {
      Discount: 0,
      Voucher: 0,
      FreeProduct: 0,
      Cashback: 0,
      Points: 0,
    };
    rewardList.forEach((r: any) => {
      if (r.type && r.type in counts) {
        counts[r.type as keyof typeof counts] += 1;
      }
    });
    return [
      { label: 'Discount rewards', value: counts.Discount },
      { label: 'Voucher rewards', value: counts.Voucher },
      { label: 'Free product rewards', value: counts.FreeProduct },
      { label: 'Cashback rewards', value: counts.Cashback },
      { label: 'Points rewards', value: counts.Points },
    ];
  }, [rewardList]);

  const maxStatVal = React.useMemo(() => {
    return Math.max(...stats.map(s => s.value), 1);
  }, [stats]);

  const tabs = [
    { id: 'active', label: 'Active Campaigns', icon: LayoutGrid },
    { id: 'sponsored', label: 'Sponsored Campaigns', icon: Zap },
    { id: 'inventory', label: 'Reward Catalog', icon: Gift },
    { id: 'ethical', label: 'Ethical Monitoring', icon: ShieldAlert },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-1 bg-stone-100 p-1.5 rounded-2xl w-max">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[11px] font-bold transition-all ${
              activeTab === tab.id
                ? 'bg-white text-[#1a1a1a] shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-h-[400px]"
      >
        {activeTab === 'active' && (
          <Card title="Campaigns · API result page">
            {campaignsQuery.isError ? (
              <p className="py-8 text-center text-sm text-red-600">Campaign data could not be loaded.</p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] uppercase text-stone-500 border-b border-stone-100">
                    <th className="pb-4">Campaign</th>
                    <th className="pb-4">Type</th>
                    <th className="pb-4">Rewards</th>
                    <th className="pb-4">Status</th>
                  </tr>
                </thead>
                <tbody className="text-xs font-medium text-stone-800">
                  {campaignsQuery.isLoading ? (
                    <tr><td colSpan={4} className="text-center text-[#888] py-8 text-[13px]">Loading campaigns…</td></tr>
                  ) : campaignList.length > 0 ? campaignList.map((camp: any, i: number) => (
                    <tr key={camp.id || i} className="border-b border-stone-50 hover:bg-stone-50">
                      <td className="py-4 font-bold">{camp.name || 'Name unavailable'}</td>
                      <td className="py-4">{camp.type || 'Type unavailable'}</td>
                      <td className="py-4">
                        {typeof camp._count?.rewards === 'number' ? camp._count.rewards : '—'}
                      </td>
                      <td className="py-4">{camp.status || 'Status unavailable'}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan={4} className="text-center text-[#888] py-8 text-[13px]">No campaigns found</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {activeTab === 'sponsored' && (
          <Card title="Sponsored Campaigns">
            <p className="text-sm text-stone-500">
              Sponsored placement controls are not available in the admin API. No campaign promotion settings are being changed here.
            </p>
          </Card>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-6">
              <Card title="Reward Definitions by Type">
                <p className="mb-4 text-[11px] text-stone-400">Counts reflect the currently loaded API page, not total stock.</p>
                {rewardsQuery.isError ? (
                  <p className="text-sm text-red-600">Reward counts are unavailable because the catalog could not be loaded.</p>
                ) : <div className="space-y-4">
                  {stats.map((stat) => (
                    <div key={stat.label} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[10px] font-bold uppercase text-stone-500">
                        <span>{stat.label}</span>
                        <span>{stat.value}</span>
                      </div>
                      <div className="w-full bg-stone-100 rounded-full h-1">
                        <div 
                          className="bg-stone-800 h-1 rounded-full transition-all" 
                          style={{ width: `${(stat.value / maxStatVal) * 100}%` }} 
                        />
                      </div>
                    </div>
                  ))}
                </div>}
              </Card>

              <div className="col-span-2">
                <Card title="Create Reward Definition">
                  <form onSubmit={handleCreateReward} className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">Reward Name</label>
                        <input 
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={newReward.name}
                          onChange={(e) => setNewReward(p => ({ ...p, name: e.target.value }))}
                          placeholder="e.g. Summer Discount" 
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-stone-400" 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">Reward Type</label>
                        <select 
                          value={newReward.type}
                          onChange={(e) => setNewReward(p => ({ ...p, type: e.target.value }))}
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-stone-400"
                        >
                          <option value="Discount">Discount</option>
                          <option value="Voucher">Voucher</option>
                          <option value="FreeProduct">Free Product</option>
                          <option value="Cashback">Cashback</option>
                          <option value="Points">Points</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">Value</label>
                          <input 
                            type="text" 
                            value={newReward.value}
                            onChange={(e) => setNewReward(p => ({ ...p, value: e.target.value }))}
                            placeholder="5.00" 
                            className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-stone-400" 
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">Currency</label>
                          <input
                            type="text"
                            value={newReward.currency}
                            onChange={(e) => setNewReward(p => ({ ...p, currency: e.target.value }))}
                            placeholder="ISO code"
                            className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-stone-400"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-stone-500 block mb-1">Category</label>
                          <select 
                            value={newReward.category}
                            onChange={(e) => setNewReward(p => ({ ...p, category: e.target.value }))}
                            className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-stone-400"
                          >
                            <option value="Coupon">Coupon</option>
                            <option value="Discount">Discount</option>
                            <option value="Service">Service</option>
                            <option value="Product">Product</option>
                          </select>
                      </div>
                    </div>
                    <button 
                      type="submit"
                      disabled={createRewardMutation.isPending}
                      className="col-span-2 bg-[#1a1a1a] text-white text-[11px] font-bold py-2.5 rounded-xl hover:bg-black transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      {createRewardMutation.isPending ? 'Creating...' : 'Create Reward'}
                    </button>
                  </form>
                </Card>
              </div>
            </div>

            {rewardsQuery.isError ? (
              <Card title="Reward Catalog · API result page">
                <p className="py-8 text-center text-sm text-red-600">Reward catalog data could not be loaded.</p>
              </Card>
            ) : (
              <Card title="Reward Catalog · API result page">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[10px] uppercase text-stone-500 border-b border-stone-100">
                      <th className="pb-4">Reward</th>
                      <th className="pb-4">Type</th>
                      <th className="pb-4">Category</th>
                      <th className="pb-4">Value</th>
                      <th className="pb-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-medium text-stone-800">
                    {rewardsQuery.isLoading ? (
                      <tr><td colSpan={5} className="text-center text-[#888] py-8 text-[13px]">Loading rewards…</td></tr>
                    ) : rewardList.length > 0 ? rewardList.map((item: any, i: number) => (
                      <tr key={item.id || i} className="border-b border-stone-50 hover:bg-stone-50">
                        <td className="py-4 font-bold">{item.name || 'Name unavailable'}</td>
                        <td className="py-4">{item.type || 'Type unavailable'}</td>
                        <td className="py-4 text-stone-500">{item.metadata?.category || 'Not specified'}</td>
                        <td className="py-4">
                          {item.value == null || !Number.isFinite(Number(item.value))
                            ? 'Value unavailable'
                            : `${item.currency ? `${item.currency} ` : ''}${Number(item.value).toFixed(2)}`}
                        </td>
                        <td className="py-4">
                          {typeof item.isActive === 'boolean' ? (
                            <Badge variant={item.isActive ? 'green' : 'red'}>
                              {item.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          ) : 'Status unavailable'}
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={5} className="text-center text-[#888] py-8 text-[13px]">No rewards found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>
            )}
          </div>
        )}

        {activeTab === 'ethical' && (
          <Card title="Ethical Monitoring">
            <p className="text-sm text-stone-500">
              Threat monitoring and user enforcement are not available in the admin API. No alerts or enforcement actions are shown.
            </p>
          </Card>
        )}
      </motion.div>
    </div>
  );
};
