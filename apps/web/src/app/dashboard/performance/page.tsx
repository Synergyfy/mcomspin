'use client';

import React from 'react';
import { useBusinessAnalytics } from '@/services/business';

/* ─── Skeleton card ─── */
function SkeletonCard() {
  return (
    <div className="bg-white p-6 rounded-[32px] border border-[#eee] shadow-sm animate-pulse">
      <div className="h-3 w-24 bg-[#f0f0f0] rounded mb-3" />
      <div className="h-8 w-16 bg-[#f0f0f0] rounded" />
    </div>
  );
}

export default function AnalyticsPage() {
  const { data: analyticsData, isLoading, isError } = useBusinessAnalytics();

  const campaignStats: any[] = (analyticsData as any)?.campaignStats ?? [];
  const recentCtaClicks: any[] = (analyticsData as any)?.recentCtaClicks ?? [];
  const customerMetrics: any[] = (analyticsData as any)?.customerMetrics ?? [];
  const totalCustomers: number = (analyticsData as any)?.totalCustomers ?? 0;
  let customerMixEnd = 0;
  const customerMix = customerMetrics.map((metric: any) => {
    const start = customerMixEnd;
    customerMixEnd += Math.max(0, Number(metric.percentage) || 0);
    return `${metric.color} ${start}% ${customerMixEnd}%`;
  }).join(', ');

  if (isError) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-red-100 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#1a1a1a]">Analytics unavailable</h1>
        <p className="mt-2 text-sm text-[#888]">We couldn&apos;t load analytics from the API. Please try again later.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#1a1a1a]">Analytics &amp; Performance</h2>
          <p className="text-[#888] mt-1">Lifetime business totals for plays, wins, CTA clicks, and customers.</p>
        </div>
      </div>

      {/* KPI Section - Campaign Analytics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          : campaignStats.length > 0
          ? campaignStats.map((stat: any, i: any) => (
              <div
                key={i}
                className="bg-white p-6 rounded-[32px] border border-[#eee] shadow-sm relative overflow-hidden group hover:border-[#f97316]/30 transition-all"
              >
                <p className="text-[11px] font-bold text-[#aaa] uppercase tracking-wider">{stat.label}</p>
                <div className="flex items-end justify-between mt-2">
                  <h3 className="text-3xl font-black text-[#1a1a1a]">{stat.value}</h3>
                  {stat.change && (
                    <div
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold ${
                        stat.trend === 'up' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {stat.change}
                      {stat.trend === 'up' ? '↑' : '↓'}
                    </div>
                  )}
                </div>
                <div className="absolute -right-2 -bottom-2 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
                  <svg className="w-24 h-24 text-[#f97316]" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                  </svg>
                </div>
              </div>
            ))
          : (
              <div className="col-span-4 bg-white p-10 rounded-[32px] border border-[#eee] shadow-sm text-center text-[#888]">
                No analytics data yet. Start a campaign to see your stats here.
              </div>
            )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Reward CTA activity */}
        <div className="lg:col-span-2 bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-[17px] font-bold text-[#1a1a1a]">Recent CTA clicks</h3>
            <span className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Reward actions</span>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-2xl bg-[#f5f5f3]" />
              ))}
            </div>
          ) : recentCtaClicks.length > 0 ? (
            <ul className="divide-y divide-[#eee]">
              {recentCtaClicks.map((click: any) => (
                <li key={click.id} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-sm font-bold text-[#1a1a1a]">{click.rewardName}</p>
                    <p className="mt-1 text-xs text-[#888]">CTA: {click.ctaLabel}</p>
                  </div>
                  <time className="shrink-0 text-xs text-[#aaa]">
                    {new Date(click.clickedAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-[#888]">
              <p className="text-[13px] font-medium">No CTA clicks recorded yet</p>
              <p className="mt-1 text-[11px]">Clicks on reward action links will appear here.</p>
            </div>
          )}
        </div>

        {/* Customer Analytics - New vs Returning */}
        <div className="bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm flex flex-col">
          <h3 className="text-[17px] font-bold text-[#1a1a1a] mb-2">Customer Play Frequency</h3>
          <p className="text-[11px] text-[#aaa] mb-8">Based on lifetime play sessions; one play is first-time, more than one is repeat.</p>

          <div className="flex-1 flex flex-col items-center justify-center relative">
            {/* Donut total */}
            <div
              className="w-48 h-48 rounded-full relative flex items-center justify-center"
              style={{
                background: totalCustomers > 0 && customerMix
                  ? `conic-gradient(${customerMix})`
                  : '#f5f5f3',
                padding: '16px',
              }}
            >
              <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center text-center">
                <p className="text-3xl font-black text-[#1a1a1a]">{totalCustomers.toLocaleString()}</p>
                <p className="text-[10px] font-bold text-[#aaa] uppercase tracking-widest">Players</p>
              </div>
            </div>

            <div className="w-full mt-10 space-y-4">
              {isLoading
                ? Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="h-14 bg-[#f5f5f3] rounded-2xl animate-pulse" />
                  ))
                : customerMetrics.length > 0
                ? customerMetrics.map((metric: any, i: any) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-4 rounded-2xl border border-[#eee] hover:bg-[#fafaf9] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: metric.color }} />
                        <span className="text-[13px] font-bold text-[#444]">{metric.label}</span>
                      </div>
                      <div className="text-right">
                        <p className="text-[14px] font-bold text-[#1a1a1a]">{metric.value}</p>
                        <p className="text-[10px] font-bold text-[#aaa]">{metric.percentage}%</p>
                      </div>
                    </div>
                  ))
                : (
                    <p className="text-center text-[12px] text-[#bbb] py-4">No customer data yet</p>
                  )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
