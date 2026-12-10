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
  Plus,
  Save,
  X,
} from 'lucide-react';
import {
  useCreateBusinessReward,
  useBusinessRewards,
  useEligibleBusinessGames,
  useSaveBusinessGameRewards,
  useUpdateBusinessGameParticipation,
} from '@/services/business';
import { ImageSourceField } from '@/components/image-source-field';

function BusinessGameCard({ game, rewards }: { game: any; rewards: any[] }) {
  const saveRewards = useSaveBusinessGameRewards();
  const createReward = useCreateBusinessReward();
  const updateParticipation = useUpdateBusinessGameParticipation();
  const businessBoxes = game.boxes.filter((box: any) => box.rewardSource === 'Business');
  const [selectedRewards, setSelectedRewards] = useState<Record<string, string>>({});
  const [createdRewards, setCreatedRewards] = useState<any[]>([]);
  const [createRewardBoxId, setCreateRewardBoxId] = useState<string | null>(null);
  const [createRewardError, setCreateRewardError] = useState('');
  const [newReward, setNewReward] = useState({
    name: '',
    type: 'Discount',
    value: '0',
    totalStock: '1',
    description: '',
    couponCode: '',
    affiliateLink: '',
    ctaLabel: 'Claim Now',
    imageUrl: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const rewardOptions = useMemo(
    () => Array.from(new Map([...rewards, ...createdRewards].map((reward) => [reward.id, reward])).values()),
    [createdRewards, rewards],
  );

  useEffect(() => {
    setSelectedRewards(
      Object.fromEntries(
        businessBoxes
          .filter((box: any) => box.rewardId)
          .map((box: any) => [box.id, box.rewardId]),
      ),
    );
  }, [game.id, game.updatedAt]);

  const assignedRewardCount = businessBoxes.filter((box: any) => selectedRewards[box.id]).length;
  const emptyBoxCount = businessBoxes.length - assignedRewardCount;
  const createRewardBoxNumber = businessBoxes.find((box: any) => box.id === createRewardBoxId)?.order;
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
        onSuccess: () => setMessage('Rewards saved. Assign at least one reward to activate; other boxes may stay empty.'),
        onError: (reason: any) => setError(reason?.response?.data?.message ?? 'Could not save game rewards.'),
      },
    );
  };

  const submitNewReward = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateRewardError('');
    if (!newReward.name.trim()) {
      setCreateRewardError('Reward name is required.');
      return;
    }

    createReward.mutate(
      {
        name: newReward.name.trim(),
        type: newReward.type,
        value: newReward.value || '0',
        totalStock: Number(newReward.totalStock) || 0,
        description: newReward.description.trim() || undefined,
        ...(newReward.type === 'Voucher' && newReward.couponCode.trim()
          ? { couponCode: newReward.couponCode.trim() }
          : {}),
        ...(newReward.affiliateLink.trim() ? { affiliateLink: newReward.affiliateLink.trim() } : {}),
        ...(newReward.ctaLabel.trim() ? { ctaLabel: newReward.ctaLabel.trim() } : {}),
        ...(newReward.imageUrl.trim() ? { imageUrl: newReward.imageUrl.trim() } : {}),
      },
      {
        onSuccess: (reward: any) => {
          if (createRewardBoxId) {
            setCreatedRewards((current) => [...current.filter((item) => item.id !== reward.id), reward]);
            setSelectedRewards((current) => ({ ...current, [createRewardBoxId]: reward.id }));
          }
          setCreateRewardBoxId(null);
          setNewReward({
            name: '',
            type: 'Discount',
            value: '0',
            totalStock: '1',
            description: '',
            couponCode: '',
            affiliateLink: '',
            ctaLabel: 'Claim Now',
            imageUrl: '',
          });
          setMessage('Reward created and selected. Save rewards to assign it to this game.');
          setError('');
        },
        onError: (reason: any) =>
          setCreateRewardError(reason?.response?.data?.message ?? 'Could not create reward.'),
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
              <div className="space-y-2">
                <select
                  value={selectedRewards[box.id] ?? ''}
                  onChange={(event) => setSelectedRewards((current) => ({ ...current, [box.id]: event.target.value }))}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-700 focus:border-orange-400 focus:outline-none"
                >
                  <option value="">No reward — leave this box empty</option>
                  {rewardOptions.map((reward) => (
                    <option key={reward.id} value={reward.id}>
                      {reward.name}{reward.isActive ? '' : ' (Inactive)'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setCreateRewardBoxId(box.id);
                    setCreateRewardError('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 px-3 py-2 text-[11px] font-black text-orange-700 hover:bg-orange-50"
                >
                  <Plus size={13} /> Create reward
                </button>
              </div>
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
            {assignedRewardCount > 0
              ? `${assignedRewardCount} reward box${assignedRewardCount === 1 ? '' : 'es'} selected; ${emptyBoxCount} may stay empty.`
              : 'Assign at least one active reward to activate. Other boxes may stay empty.'}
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

      {businessBoxes.length === 0 && (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          This game has no business-supplied boxes, so rewards cannot be assigned here yet. Ask the platform admin to update the game and mark at least one box as business-supplied.
        </p>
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
            disabled={updateParticipation.isPending || assignedRewardCount === 0}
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

      {createRewardBoxId && (
        <div
          className="fixed inset-0 z-[240] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`create-game-reward-${game.id}`}
          onClick={() => !createReward.isPending && setCreateRewardBoxId(null)}
        >
          <form
            onSubmit={submitNewReward}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={`create-game-reward-${game.id}`} className="text-lg font-black text-stone-900">
                  Create reward for Box {createRewardBoxNumber === undefined ? '' : createRewardBoxNumber + 1}
                </h2>
                <p className="mt-1 text-xs text-stone-500">The reward will be added to your business reward library and selected for this box.</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateRewardBoxId(null)}
                disabled={createReward.isPending}
                aria-label="Close create reward"
                className="rounded-full p-2 text-stone-400 hover:bg-stone-100 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-bold text-stone-600">
                Reward name
                <input
                  required
                  value={newReward.name}
                  onChange={(event) => setNewReward({ ...newReward, name: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-stone-600">
                Reward type
                <select
                  value={newReward.type}
                  onChange={(event) => setNewReward({ ...newReward, type: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-800"
                >
                  {['Discount', 'Voucher', 'FreeProduct', 'Cashback', 'Points'].map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-bold text-stone-600">
                Value
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newReward.value}
                  onChange={(event) => setNewReward({ ...newReward, value: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-stone-600">
                Stock quantity
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={newReward.totalStock}
                  onChange={(event) => setNewReward({ ...newReward, totalStock: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              {newReward.type === 'Voucher' && (
                <label className="space-y-1 text-xs font-bold text-stone-600 sm:col-span-2">
                  Coupon code
                  <input
                    value={newReward.couponCode}
                    onChange={(event) => setNewReward({ ...newReward, couponCode: event.target.value })}
                    className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                  />
                </label>
              )}
              <label className="space-y-1 text-xs font-bold text-stone-600 sm:col-span-2">
                Redemption/action link
                <input
                  type="url"
                  value={newReward.affiliateLink}
                  onChange={(event) => setNewReward({ ...newReward, affiliateLink: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-stone-600">
                CTA label
                <input
                  value={newReward.ctaLabel}
                  onChange={(event) => setNewReward({ ...newReward, ctaLabel: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              <ImageSourceField
                label="Reward image"
                value={newReward.imageUrl}
                onChange={(imageUrl) => setNewReward((current) => ({ ...current, imageUrl }))}
              />
              <label className="space-y-1 text-xs font-bold text-stone-600 sm:col-span-2">
                Description
                <textarea
                  rows={3}
                  value={newReward.description}
                  onChange={(event) => setNewReward({ ...newReward, description: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
            </div>

            {createRewardError && <p role="alert" className="text-xs font-semibold text-red-600">{createRewardError}</p>}

            <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={() => setCreateRewardBoxId(null)}
                disabled={createReward.isPending}
                className="rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createReward.isPending}
                className="rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {createReward.isPending ? 'Creating…' : 'Create & select'}
              </button>
            </div>
          </form>
        </div>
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
          Assign rewards to Business-supplied boxes in active games, then activate your participation so customers can play.
        </p>
      </header>

      <section aria-label="How to participate in games" className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
        <h2 className="text-xs font-black uppercase tracking-wider text-blue-900">How to participate</h2>
        <ol className="mt-2 grid gap-2 text-xs leading-relaxed text-blue-900 md:grid-cols-3">
          <li><span className="font-bold">1.</span> Create an active reward in your Reward Library or directly from a business-supplied box.</li>
          <li><span className="font-bold">2.</span> Choose rewards for boxes that should award a prize. Leave other business-supplied boxes empty for no-prize outcomes.</li>
          <li><span className="font-bold">3.</span> Save and activate with at least one reward assigned. Platform reward boxes are managed by Admin.</li>
        </ol>
      </section>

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
          <p className="mt-2 text-sm text-stone-500">
            Games appear here when the platform activates them. City-restricted games also require a matching registered business location.
          </p>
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
