'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Gamepad2,
  Loader2,
  MapPin,
  Save,
} from 'lucide-react';
import {
  useBusinessRewards,
  useEligibleBusinessGames,
  useSaveBusinessGameRewards,
  useUpdateBusinessGameParticipation,
} from '@/services/business';

function BusinessGameCard({ game, rewards }: { game: any; rewards: any[] }) {
  const saveRewards = useSaveBusinessGameRewards();
  const updateParticipation = useUpdateBusinessGameParticipation();
  const businessBoxes = game.boxes.filter((box: any) => box.rewardSource === 'Business');
  const [selectedRewards, setSelectedRewards] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedRewards(
      Object.fromEntries(
        businessBoxes
          .filter((box: any) => box.rewardId)
          .map((box: any) => [box.id, box.rewardId]),
      ),
    );
  }, [game.id, game.updatedAt]);

  const missingRewards = businessBoxes.filter((box: any) => !selectedRewards[box.id]);
  const playUrl = typeof window === 'undefined'
    ? game.playUrl
    : new URL(game.playUrl, window.location.origin).toString();

  const save = () => {
    setError('');
    setMessage('');
    saveRewards.mutate(
      {
        gameId: game.id,
        rewards: businessBoxes
          .filter((box: any) => selectedRewards[box.id])
          .map((box: any) => ({ gameBoxId: box.id, rewardId: selectedRewards[box.id] })),
      },
      {
        onSuccess: () => setMessage('Rewards saved. Activate participation when all required boxes are assigned.'),
        onError: (reason: any) => setError(reason?.response?.data?.message ?? 'Could not save game rewards.'),
      },
    );
  };

  const activate = (status: 'Active' | 'Inactive') => {
    setError('');
    setMessage('');
    updateParticipation.mutate(
      { gameId: game.id, status },
      {
        onSuccess: () => setMessage(status === 'Active' ? 'Game participation is active.' : 'Game participation is paused.'),
        onError: (reason: any) => setError(reason?.response?.data?.message ?? 'Could not update game participation.'),
      },
    );
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(playUrl);
      setMessage('Game link copied.');
      setError('');
    } catch {
      setError('Could not copy the game link.');
    }
  };

  return (
    <article className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Gamepad2 className="text-orange-500" size={20} />
            <h2 className="text-lg font-black text-stone-900">{game.name}</h2>
          </div>
          <p className="mt-1 text-xs font-bold uppercase tracking-wider text-stone-400">
            {game.type} · {game.fallMode} fall
          </p>
          {game.description && <p className="mt-3 max-w-2xl text-sm text-stone-600">{game.description}</p>}
        </div>
        <span className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ${
          game.participation.status === 'Active'
            ? 'bg-emerald-100 text-emerald-700'
            : 'bg-amber-100 text-amber-700'
        }`}>
          {game.participation.status}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <MapPin size={14} className="text-orange-500" />
        {game.locationRule?.scope === 'Cities' ? game.locationRule.cities.join(', ') : 'All eligible cities'}
      </div>

      <div className="mt-5 space-y-3">
        {game.boxes.map((box: any) => (
          <div key={box.id} className="grid gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-4 sm:grid-cols-[1fr_2fr] sm:items-center">
            <div>
              <p className="text-sm font-black text-stone-800">Box {box.order + 1}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {box.rewardSource === 'Business' ? 'Reward supplied by your business' : 'Platform reward'}
              </p>
            </div>
            {box.rewardSource === 'Business' ? (
              <select
                value={selectedRewards[box.id] ?? ''}
                onChange={(event) => setSelectedRewards((current) => ({ ...current, [box.id]: event.target.value }))}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-700 focus:border-orange-400 focus:outline-none"
              >
                <option value="">Select a reward</option>
                {rewards.map((reward) => (
                  <option key={reward.id} value={reward.id}>
                    {reward.name}{reward.isActive ? '' : ' (Inactive)'}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-stone-700">
                {box.reward?.name ?? 'Platform reward'}
              </div>
            )}
          </div>
        ))}
      </div>

      {businessBoxes.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-500">
            {missingRewards.length === 0
              ? 'All required business rewards are assigned.'
              : `${missingRewards.length} reward box${missingRewards.length === 1 ? '' : 'es'} still need an assignment.`}
            {' '}
            <Link href="/dashboard/rewards" className="font-bold text-orange-600 hover:text-orange-700">
              Manage rewards
            </Link>
          </p>
          <button
            onClick={save}
            disabled={saveRewards.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-black text-white hover:bg-stone-800 disabled:opacity-50"
          >
            {saveRewards.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save rewards
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
        <button
          onClick={copyLink}
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:border-stone-300"
        >
          Copy game link
        </button>
        <a
          href={playUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:border-stone-300"
        >
          <ExternalLink size={13} /> Preview
        </a>
        {game.participation.status === 'Active' ? (
          <button
            onClick={() => activate('Inactive')}
            disabled={updateParticipation.isPending}
            className="ml-auto rounded-xl bg-amber-50 px-4 py-2 text-xs font-black text-amber-700 hover:bg-amber-100 disabled:opacity-50"
          >
            Pause participation
          </button>
        ) : (
          <button
            onClick={() => activate('Active')}
            disabled={updateParticipation.isPending || missingRewards.length > 0}
            className="ml-auto rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Activate participation
          </button>
        )}
      </div>

      {(message || error) && (
        <p className={`mt-3 flex items-center gap-2 text-xs font-semibold ${error ? 'text-red-600' : 'text-emerald-700'}`}>
          {error ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
          {error || message}
        </p>
      )}
    </article>
  );
}

export default function BusinessGamesPage() {
  const gamesQuery = useEligibleBusinessGames();
  const rewardsQuery = useBusinessRewards();
  const games = Array.isArray(gamesQuery.data) ? gamesQuery.data : gamesQuery.data?.data ?? [];
  const rewards = Array.isArray(rewardsQuery.data) ? rewardsQuery.data : rewardsQuery.data?.data ?? [];
  const activeCount = useMemo(
    () => games.filter((game: any) => game.participation.status === 'Active').length,
    [games],
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-black text-stone-900">Games & Rewards</h1>
        <p className="mt-1 text-sm text-stone-500">
          Supply rewards for platform games available at your locations, then activate your participation.
        </p>
      </header>

      {gamesQuery.isError || rewardsQuery.isError ? (
        <div role="alert" className="rounded-2xl bg-red-50 p-5 text-sm font-semibold text-red-700">
          Could not load games or rewards. Refresh the page and try again.
        </div>
      ) : gamesQuery.isLoading || rewardsQuery.isLoading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-orange-500" /></div>
      ) : games.length === 0 ? (
        <div className="rounded-3xl border border-stone-200 bg-white px-6 py-16 text-center">
          <Gamepad2 className="mx-auto text-stone-300" size={32} />
          <h2 className="mt-4 text-lg font-black text-stone-800">No eligible games right now</h2>
          <p className="mt-2 text-sm text-stone-500">Games appear here when the platform activates them for your registered city.</p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-orange-50 p-4 text-sm font-semibold text-orange-900">
            {activeCount} active participation{activeCount === 1 ? '' : 's'} · {games.length} eligible game{games.length === 1 ? '' : 's'}
          </div>
          <div className="space-y-5">
            {games.map((game: any) => <BusinessGameCard key={game.id} game={game} rewards={rewards} />)}
          </div>
        </>
      )}
    </main>
  );
}
