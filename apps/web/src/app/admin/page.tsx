'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  Shield,
  Building2,
  Target,
  Sparkles,
  Gift,
  ShieldAlert,
  Users,
  Compass,
  Coins,
  BarChart3,
  LogOut,
} from 'lucide-react';
import { useLogout } from '@/services/auth';
import {
  useAdminDashboard,
  useAdminBusinesses,
  useAdminCustomers,
  useAdminAnalytics,
  useAdminGames,
  useAdminRewards,
  useAdminRedemptions,
  useUpdateAdminBusiness,
  useAdminSettings,
  useUpdateAdminSettings,
} from '@/services/admin';

import { GamificationControl } from './gamification-control';
import { AdminRewardLibrary } from './reward-library';

/* ─── SHARED UI COMPONENTS ─── */
const Card = ({ children, title, isProcessing }: { children: React.ReactNode, title?: string, isProcessing?: boolean }) => (
  <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm relative overflow-hidden">
    {title && <h3 className="text-[11px] font-bold uppercase tracking-widest text-stone-500 mb-6">{title}</h3>}
    {children}
    {isProcessing && (
      <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center z-10">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-5 h-5 border-2 border-stone-800 border-t-transparent rounded-full"
        />
      </div>
    )}
  </div>
);

const Badge = ({ children, variant = 'neutral' }: { children: React.ReactNode, variant?: 'neutral' | 'green' | 'red' | 'yellow' | 'blue' }) => {
  const styles = {
    neutral: 'bg-stone-100 text-stone-700',
    green: 'bg-green-50 text-green-700',
    red: 'bg-red-50 text-red-700',
    yellow: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
  };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${styles[variant]}`}>{children}</span>;
};

const TablePagination = ({ page, pageSize, total, onPageChange }: { page: number, pageSize: number, total: number, onPageChange: (page: number) => void }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-between gap-3 pt-4 text-[11px] text-stone-500">
      <span>Showing {start}–{end} of {total}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-bold disabled:opacity-40"
        >
          Previous
        </button>
        <span>{page} / {totalPages}</span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-bold disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
};

/* ─── BUSINESS MANAGEMENT COMPONENT ─── */
const BusinessManagement = () => {
  const [subTab, setSubTab] = useState('pending');
  const [pendingPage, setPendingPage] = useState(1);
  const [activePage, setActivePage] = useState(1);
  const PAGE_SIZE = 5;
  
  const businessesQuery = useAdminBusinesses();
  const gamesQuery = useAdminGames();
  const rewardsQuery = useAdminRewards();
  const updateBusinessMutation = useUpdateAdminBusiness();

  const bizList = React.useMemo(
    () => businessesQuery.data?.data ?? businessesQuery.data ?? [],
    [businessesQuery.data],
  );
  const gameList = gamesQuery.data?.data ?? gamesQuery.data ?? [];
  const rewardList = rewardsQuery.data?.data ?? rewardsQuery.data ?? [];

  const isProcessing = businessesQuery.isLoading || gamesQuery.isLoading || rewardsQuery.isLoading || updateBusinessMutation.isPending;

  const handleAction = (bizId: string, action: string) => {
    if (action === 'Approve') {
      updateBusinessMutation.mutate(
        { id: bizId, action: 'approve' },
        {
          onSuccess: () => alert(`Activated business successfully`),
          onError: () => alert('Failed to activate business'),
        }
      );
    } else if (action === 'Suspend') {
      updateBusinessMutation.mutate(
        { id: bizId, action: 'suspend' },
        {
          onSuccess: () => alert(`Suspended business successfully`),
          onError: () => alert('Failed to suspend business'),
        }
      );
    }
  };

  const pendingBiz = React.useMemo(() => {
    return bizList.filter((b: any) => !b.isActive);
  }, [bizList]);

  const activeBiz = React.useMemo(() => {
    return bizList.filter((b: any) => b.isActive);
  }, [bizList]);

  const pendingTotalPages = Math.max(1, Math.ceil(pendingBiz.length / PAGE_SIZE));
  const safePendingPage = Math.min(pendingPage, pendingTotalPages);
  const pagedPendingBiz = pendingBiz.slice((safePendingPage - 1) * PAGE_SIZE, safePendingPage * PAGE_SIZE);

  const activeTotalPages = Math.max(1, Math.ceil(activeBiz.length / PAGE_SIZE));
  const safeActivePage = Math.min(activePage, activeTotalPages);
  const pagedActiveBiz = activeBiz.slice((safeActivePage - 1) * PAGE_SIZE, safeActivePage * PAGE_SIZE);

  const businessTabs = [
    { id: 'pending', label: 'Inactive Businesses' },
    { id: 'active', label: 'Active Businesses' },
    { id: 'gamification', label: 'Gamification Status' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-2xl w-max">
        {businessTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-5 py-2 rounded-xl text-[11px] font-bold transition-all ${
              subTab === tab.id
                ? 'bg-white text-[#1a1a1a] shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
        >
          {subTab === 'pending' && (
            <Card title="Inactive Businesses" isProcessing={isProcessing}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] uppercase text-stone-500 border-b border-stone-100">
                    <th className="pb-4">Business Name</th>
                    <th className="pb-4">Category</th>
                    <th className="pb-4">Submission</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-xs font-medium text-stone-800">
                  {businessesQuery.isError ? (
                    <tr><td colSpan={5} className="text-center text-red-600 py-8 text-[13px]">Could not load businesses.</td></tr>
                  ) : pendingBiz.length > 0 ? pagedPendingBiz.map((biz: any, i: number) => (
                    <tr key={biz.id || i} className="border-b border-stone-50 hover:bg-stone-50 transition-colors">
                      <td className="py-4 font-bold">{biz.name}</td>
                      <td className="py-4">{biz.industry ?? biz.businessType ?? 'Not provided'}</td>
                      <td className="py-4 text-stone-400">{biz.createdAt ? new Date(biz.createdAt).toLocaleDateString() : 'Not available'}</td>
                      <td className="py-4"><Badge variant="yellow">Inactive</Badge></td>
                      <td className="py-4 text-right">
                        <button onClick={() => handleAction(biz.id, 'Approve')} disabled={updateBusinessMutation.isPending} className="text-[10px] font-bold bg-[#1a1a1a] text-white px-3 py-1.5 rounded-lg hover:bg-black transition-colors disabled:opacity-50">Approve</button>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={5} className="text-center text-[#888] py-8 text-[13px]">No inactive businesses</td></tr>
                  )}
                </tbody>
              </table>
              <TablePagination page={safePendingPage} pageSize={PAGE_SIZE} total={pendingBiz.length} onPageChange={setPendingPage} />
            </Card>
          )}

          {subTab === 'active' && (
            <Card title="Active Businesses" isProcessing={isProcessing}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] uppercase text-stone-500 border-b border-stone-100">
                    <th className="pb-4">Brand ID</th>
                    <th className="pb-4">Inventory</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4">Redemptions</th>
                    <th className="pb-4 text-right">Control</th>
                  </tr>
                </thead>
                <tbody className="text-xs font-medium text-stone-800">
                  {businessesQuery.isError ? (
                    <tr><td colSpan={5} className="text-center text-red-600 py-8 text-[13px]">Could not load businesses.</td></tr>
                  ) : activeBiz.length > 0 ? pagedActiveBiz.map((biz: any, i: number) => {
                    return (
                    <tr key={biz.id || i} className="border-b border-stone-50 hover:bg-stone-50">
                      <td className="py-4">
                        <div className="flex flex-col">
                          <span className="font-bold">{biz.name}</span>
                          <span className="text-[10px] text-stone-400">{biz.id}</span>
                        </div>
                      </td>
                      <td className="py-4 text-stone-500">{biz._count?.rewards ?? '—'} rewards</td>
                      <td className="py-4">
                        <Badge variant={biz.isActive ? 'green' : 'neutral'}>{biz.isActive ? 'Live' : 'Inactive'}</Badge>
                      </td>
                      <td className="py-4 text-stone-500">Not tracked</td>
                      <td className="py-4 text-right">
                        <button onClick={() => handleAction(biz.id, 'Suspend')} disabled={updateBusinessMutation.isPending} className="text-[10px] font-bold text-red-600 hover:underline transition-all disabled:opacity-50">Suspend</button>
                      </td>
                    </tr>
                  );
                    }) : (
                    <tr><td colSpan={5} className="text-center text-[#888] py-8 text-[13px]">No active businesses</td></tr>
                    )}
                </tbody>
              </table>
              <TablePagination page={safeActivePage} pageSize={PAGE_SIZE} total={activeBiz.length} onPageChange={setActivePage} />
            </Card>
          )}

          {subTab === 'gamification' && (
            <div className="grid grid-cols-2 gap-6">
              <Card title="Live Game Nodes" isProcessing={isProcessing}>
                <div className="space-y-4">
                  {gamesQuery.isError ? (
                    <p className="text-center text-red-600 py-8 text-[13px]">Could not load game configurations.</p>
                  ) : gameList.length > 0 ? gameList.map((node: any, i: number) => (
                    <div key={node.id || i} className="flex justify-between items-center p-4 border border-stone-100 rounded-xl bg-stone-50">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-stone-700">{node.business?.name || 'Business unavailable'}</span>
                        <div className="flex items-center gap-2 text-[10px] text-stone-500">
                          <Compass className="w-3 h-3" /> {node.name || 'Game name unavailable'} • {node.theme || 'Theme unavailable'}
                        </div>
                      </div>
                      <Badge variant={node.isActive ? 'green' : 'neutral'}>{node.isActive ? 'LIVE' : 'IDLE'}</Badge>
                    </div>
                  )) : (
                    <p className="text-center text-[#888] py-8 text-[13px]">No live game nodes</p>
                  )}
                </div>
              </Card>
              <Card title="Reward Inventory">
                <div className="space-y-4">
                  {rewardsQuery.isError ? (
                    <p className="text-center text-red-600 py-8 text-[13px]">Could not load reward inventory.</p>
                  ) : rewardList.length > 0 ? rewardList.slice(0, 5).map((item: any, i: number) => (
                    <div key={item.id || i} className="flex items-center gap-3 text-xs border-b border-stone-50 pb-3 last:border-0 last:pb-0">
                      <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600"><Gift className="w-4 h-4" /></div>
                      <div className="flex flex-col flex-1">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-stone-800">{item.name || 'Reward name unavailable'}</span>
                          <span className="text-[10px] text-stone-400">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Date unavailable'}</span>
                        </div>
                        <span className="text-[10px] text-stone-500">{item.description || 'Description unavailable'}</span>
                      </div>
                    </div>
                  )) : (
                    <p className="text-center text-[#888] py-8 text-[13px]">No recent rewards</p>
                  )}
                </div>
              </Card>
            </div>
          )}

        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/* ─── CONSUMER MONITORING COMPONENT ─── */
const ConsumerMonitoring = () => {
  const [subTab, setSubTab] = useState('behavior');
  
  const customersQuery = useAdminCustomers();
  const redemptionsQuery = useAdminRedemptions();
  
  const customerList = customersQuery.data?.data ?? customersQuery.data ?? [];
  const redemptionList = redemptionsQuery.data?.data ?? redemptionsQuery.data ?? [];

  const consumerTabs = [
    { id: 'behavior', label: 'Consumer Behavior' },
    { id: 'wallet', label: 'Wallet & Redemptions' },
    { id: 'fraud', label: 'Fraud & Safety' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-2xl w-max">
        {consumerTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-5 py-2 rounded-xl text-[11px] font-bold transition-all ${
              subTab === tab.id
                ? 'bg-white text-[#1a1a1a] shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
        >
          {subTab === 'behavior' && (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: 'Customers', value: customersQuery.isError ? '—' : customerList.length, desc: customersQuery.isError ? 'Could not load' : 'Registered' },
                  { label: 'Average Plays', value: '—', desc: 'Not exposed by API' },
                  { label: 'Favorite Category', value: '—', desc: 'Not exposed by API' },
                  { label: 'Youth Activity', value: '—', desc: 'Not exposed by API' },
                ].map((stat, i) => (
                  <Card key={i}>
                    <div className="text-[10px] font-bold uppercase text-stone-500 mb-1">{stat.label}</div>
                    <div className="text-xl font-bold">{stat.value}</div>
                    <div className="text-[10px] text-stone-400">{stat.desc}</div>
                  </Card>
                ))}
              </div>
              <Card title="Engagement & Sentiment Analysis">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[10px] uppercase text-stone-500 border-b border-stone-100">
                      <th className="pb-4">Consumer</th>
                      <th className="pb-4">Status</th>
                      <th className="pb-4">Rewards</th>
                      <th className="pb-4">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-medium text-stone-800">
                    {customersQuery.isError ? (
                      <tr><td colSpan={4} className="text-center text-red-600 py-8 text-[13px]">Could not load consumers.</td></tr>
                    ) : customerList.length > 0 ? customerList.map((row: any, i: number) => (
                      <tr key={row.id || i} className="border-b border-stone-50 hover:bg-stone-50">
                        <td className="py-4 font-bold">{row.firstName || ''} {row.lastName || ''} ({row.email})</td>
                        <td className="py-4">
                          <Badge variant={row.isActive === true ? 'green' : row.isActive === false ? 'red' : 'neutral'}>
                            {row.isActive === true ? 'Active' : row.isActive === false ? 'Suspended' : 'Status unavailable'}
                          </Badge>
                        </td>
                        <td className="py-4 text-stone-500">{row._count?.customerRewards ?? '—'}</td>
                        <td className="py-4">{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="text-center text-[#888] py-8 text-[13px]">No consumers found</td></tr>
                    )}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {subTab === 'wallet' && (
            <div className="grid grid-cols-2 gap-6">
              <Card title="Recent Win & Claim History">
                <div className="space-y-4">
                  {redemptionsQuery.isError ? (
                    <p className="text-center text-red-600 py-8 text-[13px]">Could not load redemption history.</p>
                  ) : redemptionList.length > 0 ? redemptionList.map((claim: any, i: number) => (
                    <div key={claim.id || i} className="flex justify-between items-center p-4 border border-stone-100 rounded-xl bg-stone-50">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-stone-700">{claim.reward?.name || 'Reward name unavailable'}</span>
                        <span className="text-[10px] text-stone-500">Business: {claim.business?.name || 'Business details unavailable'} • {claim.redeemedAt ? new Date(claim.redeemedAt).toLocaleDateString() : 'Date unavailable'}</span>
                      </div>
                      <Badge variant="green">{claim.status ?? (claim.redeemedAt ? 'Redeemed' : 'Status unavailable')}</Badge>
                    </div>
                  )) : (
                    <p className="text-center text-[#888] py-8 text-[13px]">No recent claims</p>
                  )}
                </div>
              </Card>
              <Card title="Wallet Performance Metrics">
                <div className="space-y-6">
                  <p className="text-xs text-stone-500">Wallet conversion and QR performance metrics are not exposed by the admin API.</p>
                  {[
                    { label: 'Voucher Redemption Rate', val: '—', status: 'neutral' },
                    { label: 'Avg Claim to Use Time', val: '—', status: 'neutral' },
                    { label: 'Unclaimed Prize Volume', val: '—', status: 'neutral' },
                    { label: 'QR Scan Success Rate', val: '—', status: 'neutral' },
                  ].map((metric, i) => (
                    <div key={i} className="flex justify-between items-center p-3 border border-stone-100 rounded-lg">
                      <span className="text-xs font-medium text-stone-600">{metric.label}</span>
                      <span className="text-xs font-bold text-stone-800">{metric.val}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {subTab === 'fraud' && (
            <div className="space-y-6">
              <Card title="Security & Fairness Alerts">
                <div className="flex flex-col items-center justify-center py-12 text-stone-400">
                  <ShieldAlert className="w-10 h-10 mb-3 opacity-20" />
                  <p className="text-xs font-bold uppercase tracking-widest">Fraud detection unavailable</p>
                  <p className="text-[10px] mt-1 text-stone-400 max-w-xs text-center">The current admin API does not expose fraud alerts or security logs.</p>
                </div>
              </Card>
              <div className="grid grid-cols-2 gap-6">
                <Card title="Fraud Prevention Logs">
                  <div className="flex flex-col items-center justify-center py-10 text-stone-400">
                    <p className="text-[10px] font-mono text-stone-300">Fraud event logging is not available through the admin API.</p>
                  </div>
                </Card>
                <Card title="Trust Scoring">
                  <p className="text-sm text-stone-500">Trust scoring is not exposed by the current admin API.</p>
                </Card>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/* ─── ANALYTICS & REPORTING COMPONENT ─── */
const AnalyticsReporting = () => {
  const [subTab, setSubTab] = useState<'overview' | 'games' | 'businesses'>('overview');
  const [period, setPeriod] = useState('30d');
  const analyticsQuery = useAdminAnalytics({ period });
  const analytics = analyticsQuery.data?.data ?? analyticsQuery.data ?? {};
  const cards = analytics?.cards ?? {};
  const topGames: any[] = analytics?.charts?.topGames ?? [];
  const topBusinesses: any[] = analytics?.charts?.topBusinesses ?? [];

  const analyticsTabs = [
    { id: 'overview' as const, label: 'Overview' },
    { id: 'games' as const, label: 'Games' },
    { id: 'businesses' as const, label: 'Businesses' },
  ];
  const metrics = [
    { label: 'Game starts', value: cards.gameStarts },
    { label: 'Completed plays', value: cards.completedPlays },
    { label: 'Unique players', value: cards.uniquePlayers },
    { label: 'Wins', value: cards.wins },
    { label: 'Win rate', value: `${cards.winRate ?? 0}%` },
    { label: 'CTA clicks', value: cards.ctaClicks },
    { label: 'Rewards issued', value: cards.rewardsIssued },
    { label: 'Rewards redeemed', value: cards.rewardsRedeemed },
    { label: 'Currently active businesses', value: cards.activeBusinesses },
  ];
  const formatCount = (value: number | undefined) =>
    typeof value === 'number' ? value.toLocaleString() : '0';
  const getRangeLabel = () => {
    if (!analytics.range?.from || !analytics.range?.to) return '';
    const from = new Date(analytics.range.from).toLocaleDateString('en-GB');
    const to = new Date(analytics.range.to).toLocaleDateString('en-GB');
    return `Data from ${from} to ${to}`;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Analytics & Reporting</h2>
          <p className="mt-1 text-xs text-stone-500">Game activity and reward performance for the selected period.</p>
        </div>
        <label className="flex items-center gap-3 text-xs font-bold text-stone-500">
          Period
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </select>
        </label>
      </div>

      {analyticsQuery.isLoading ? (
        <Card><p className="text-sm text-stone-500">Loading analytics…</p></Card>
      ) : analyticsQuery.isError ? (
        <Card><p className="text-sm text-red-600">Could not load analytics. Try again later.</p></Card>
      ) : (
        <>
          <p className="text-xs text-stone-400">{getRangeLabel()}</p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {metrics.map((metric) => (
              <Card key={metric.label}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{metric.label}</p>
                <p className="mt-2 text-2xl font-black text-stone-900">
                  {typeof metric.value === 'number' ? formatCount(metric.value) : metric.value}
                </p>
              </Card>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-2xl bg-stone-100 p-1">
            {analyticsTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`rounded-xl px-5 py-2 text-[11px] font-bold transition-all ${
                  subTab === tab.id
                    ? 'bg-white text-[#1a1a1a] shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'overview' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Top games by completed plays">
                {topGames.length ? (
                  <div className="space-y-4">
                    {topGames.slice(0, 5).map((game) => (
                      <div key={game.id} className="flex items-center justify-between gap-4">
                        <span className="truncate text-xs font-bold text-stone-700">{game.name}</span>
                        <span className="shrink-0 text-xs font-semibold text-stone-500">
                          {formatCount(game.plays)} plays · {formatCount(game.wins)} wins
                        </span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-xs text-stone-400">No completed games in this period.</p>}
              </Card>
              <Card title="Top businesses by completed plays">
                {topBusinesses.length ? (
                  <div className="space-y-4">
                    {topBusinesses.slice(0, 5).map((business) => (
                      <div key={business.id} className="flex items-center justify-between gap-4">
                        <span className="truncate text-xs font-bold text-stone-700">{business.name}</span>
                        <span className="shrink-0 text-xs font-semibold text-stone-500">
                          {formatCount(business.plays)} plays · {formatCount(business.ctaClicks)} CTA clicks
                        </span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-xs text-stone-400">No business game activity in this period.</p>}
              </Card>
            </div>
          )}

          {subTab === 'games' && (
            <Card title="Game performance">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-stone-100 text-[10px] uppercase text-stone-500">
                      <th className="pb-3">Game</th>
                      <th className="pb-3 text-right">Completed plays</th>
                      <th className="pb-3 text-right">Wins</th>
                      <th className="pb-3 text-right">Win rate</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs text-stone-700">
                    {topGames.length ? topGames.map((game) => (
                      <tr key={game.id} className="border-b border-stone-50">
                        <td className="py-3 font-bold">{game.name}</td>
                        <td className="py-3 text-right">{formatCount(game.plays)}</td>
                        <td className="py-3 text-right">{formatCount(game.wins)}</td>
                        <td className="py-3 text-right">{game.winRate}%</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="py-8 text-center text-stone-400">No completed games in this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {subTab === 'businesses' && (
            <Card title="Business performance">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-stone-100 text-[10px] uppercase text-stone-500">
                      <th className="pb-3">Business</th>
                      <th className="pb-3 text-right">Completed plays</th>
                      <th className="pb-3 text-right">CTA clicks</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs text-stone-700">
                    {topBusinesses.length ? topBusinesses.map((business) => (
                      <tr key={business.id} className="border-b border-stone-50">
                        <td className="py-3 font-bold">{business.name}</td>
                        <td className="py-3 text-right">{formatCount(business.plays)}</td>
                        <td className="py-3 text-right">{formatCount(business.ctaClicks)}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={3} className="py-8 text-center text-stone-400">No business game activity in this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

/* ─── SYSTEM SETTINGS COMPONENT ─── */
const SystemSettings = () => {
  type SettingGroup = 'general' | 'game' | 'reward' | 'notification' | 'security';
  const [subTab, setSubTab] = useState<SettingGroup>('general');
  const [draft, setDraft] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const settingsQuery = useAdminSettings();
  const updateSettings = useUpdateAdminSettings();
  const settings = (settingsQuery.data ?? {}) as Partial<Record<SettingGroup, Record<string, unknown>>>;
  const currentSetting = settings[subTab];

  const settingsTabs: Array<{ id: SettingGroup; label: string }> = [
    { id: 'general', label: 'General' },
    { id: 'game', label: 'Game' },
    { id: 'reward', label: 'Rewards' },
    { id: 'notification', label: 'Notifications' },
    { id: 'security', label: 'Security' },
  ];

  React.useEffect(() => {
    setDraft(currentSetting ? JSON.stringify(currentSetting, null, 2) : '');
    setSaveError('');
    setSaveMessage('');
  }, [currentSetting, subTab]);

  const saveSettings = () => {
    setSaveError('');
    setSaveMessage('');
    let value: unknown;
    try {
      value = JSON.parse(draft);
    } catch {
      setSaveError('Enter valid JSON before saving.');
      return;
    }

    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      setSaveError('Settings must be a JSON object.');
      return;
    }

    updateSettings.mutate(
      { [subTab]: value },
      {
        onSuccess: () => setSaveMessage('Settings saved.'),
        onError: () => setSaveError('Could not save platform settings.'),
      },
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-2xl w-max">
        {settingsTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-5 py-2 rounded-xl text-[11px] font-bold transition-all ${
              subTab === tab.id
                ? 'bg-white text-[#1a1a1a] shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
        >
          {settingsQuery.isLoading ? (
            <Card title="Platform Settings"><p className="text-sm text-stone-500">Loading settings...</p></Card>
          ) : settingsQuery.isError ? (
            <Card title="Platform Settings"><p className="text-sm text-red-600">Could not load platform settings.</p></Card>
          ) : (
            <Card title={`${subTab} settings`}>
              <p className="mb-4 text-xs text-stone-500">
                Edit the persisted platform settings object. API integration keys are intentionally not shown here.
              </p>
              {!currentSetting && (
                <p className="mb-3 text-xs text-stone-500">No settings have been saved for this category.</p>
              )}
              <textarea
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setSaveError('');
                  setSaveMessage('');
                }}
                aria-label={`${subTab} settings JSON`}
                className="min-h-64 w-full rounded-xl border border-stone-200 bg-stone-50 p-4 font-mono text-xs text-stone-800 outline-none focus:border-orange-500"
              />
              {saveError && <p className="mt-3 text-sm text-red-600">{saveError}</p>}
              {saveMessage && <p className="mt-3 text-sm text-green-700">{saveMessage}</p>}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={saveSettings}
                  disabled={updateSettings.isPending || !draft.trim()}
                  className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {updateSettings.isPending ? 'Saving...' : 'Save settings'}
                </button>
              </div>
            </Card>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/* ─── MAIN DASHBOARD COMPONENT ─── */
export default function AdminDashboard() {
  const router = useRouter();
  const logoutMutation = useLogout();
  const dashboardQuery = useAdminDashboard();
  const dash = dashboardQuery.data?.data ?? dashboardQuery.data ?? {};

  const [activeTab, setActiveTab] = useState('overview');

  if (dashboardQuery.isLoading) {
    return <div className="p-12 text-center"><div className="animate-spin w-8 h-8 border-2 border-[#f97316] border-t-transparent rounded-full mx-auto" /></div>;
  }
  if (dashboardQuery.isError) {
    return <p className="p-12 text-center text-sm text-red-600">Could not load the admin dashboard.</p>;
  }

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'gamification', label: 'Gamification Control', icon: Compass },
    { id: 'rewards', label: 'Reward Library', icon: Gift },
    { id: 'business', label: 'Business Management', icon: Building2 },
    { id: 'consumers', label: 'Consumer Monitoring', icon: Users },
    { id: 'analytics', label: 'Analytics & Reporting', icon: TrendingUp },
    { id: 'system', label: 'System Settings', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#1a1a1a] flex font-sans h-screen overflow-hidden">
      
      {/* ─── SIDEBAR ─── */}
      <aside className="w-64 bg-white border-r border-[#eee] flex flex-col h-full shrink-0">
        <div className="h-16 border-b border-[#eee] px-6 flex items-center gap-2.5">
          <span className="w-3.5 h-3.5 bg-[#f97316] rounded-full shadow-[0_0_12px_rgba(249,115,22,0.5)]" />
          <span className="font-display font-extrabold text-base tracking-tight text-[#1a1a1a]">MComSpin</span>
        </div>
        
        <nav className="p-3 space-y-0.5 flex-1 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12px] font-bold tracking-wide transition-all ${
                  activeTab === item.id
                    ? 'bg-orange-50 text-[#f97316]'
                    : 'text-[#666] hover:bg-stone-50 hover:text-[#1a1a1a]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ─── MAIN CONTENT ─── */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-16 bg-white border-b border-[#eee] px-8 flex items-center justify-between shrink-0">
          <span className="text-sm font-bold text-stone-700">Platform Administration</span>
          <button
            type="button"
            onClick={() => logoutMutation.mutate(undefined, {
              onSettled: () => router.replace('/admin-sign-in'),
            })}
            disabled={logoutMutation.isPending}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <h2 className="text-xl font-bold">Platform Overview</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                      { label: 'Active Businesses', value: dash.activeBusinesses ?? '—', icon: Building2 },
                      { label: 'Active Campaigns', value: dash.activeCampaigns ?? '—', icon: Target },
                      { label: 'Rewards Claimed', value: dash.rewardsIssued ?? '—', icon: Gift },
                      { label: 'Games Played', value: dash.totalPlays ?? '—', icon: Sparkles },
                      { label: 'Total Consumers', value: dash.totalCustomers ?? '—', icon: Users },
                      { label: 'Total Campaigns', value: dash.totalCampaigns ?? '—', icon: Target },
                      { label: 'Redemptions', value: dash.rewardsRedeemed ?? '—', icon: Coins },
                      { label: 'Redemption Rate', value: dash.redemptionRate == null ? '—' : `${dash.redemptionRate}%`, icon: TrendingUp },
                    ].map((card, i) => {
                      const Icon = card.icon;
                      return (
                        <motion.div key={i} whileHover={{ y: -2 }} className="bg-white p-4 rounded-xl border border-stone-100 shadow-sm flex flex-col gap-2">
                          <div className="flex items-center gap-2 text-stone-500 text-[11px] font-bold uppercase tracking-wider">
                            <Icon className="w-3.5 h-3.5" /> {card.label}
                          </div>
                          <div className="text-2xl font-bold">{card.value}</div>
                        </motion.div>
                      );
                    })}
                  </div>

                  <div className="bg-white rounded-xl border border-stone-100 shadow-sm p-6">
                    <h3 className="text-sm font-bold mb-4">Recent Activity</h3>
                    {(dash.recentActivity?.length ?? 0) > 0 ? (
                      <div className="space-y-3">
                        {dash.recentActivity.map((item: any, i: number) => {
                          const name = item.customer
                            ? `${item.customer.firstName ?? ''} ${item.customer.lastName ?? ''}`.trim() || 'Guest'
                            : 'Guest';
                          return (
                            <div key={item.id || i} className="flex items-center gap-3 text-xs text-stone-600 border-b border-stone-50 last:border-0 pb-2 last:pb-0">
                              <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                              {name} started a play session — {new Date(item.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[12px] text-stone-400 text-center py-4">No recent activity yet</p>
                    )}
                  </div>
                </div>
              )}
              {activeTab === 'gamification' && <GamificationControl />}
              {activeTab === 'rewards' && <AdminRewardLibrary />}
              {activeTab === 'business' && <BusinessManagement />}
              {activeTab === 'consumers' && <ConsumerMonitoring />}
              {activeTab === 'analytics' && <AnalyticsReporting />}
              {activeTab === 'system' && <SystemSettings />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
