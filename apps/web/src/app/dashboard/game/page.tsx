'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gamepad2,
  Loader2,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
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

function resolvePlayUrl(game: any) {
  return typeof window === 'undefined'
    ? game.playUrl
    : new URL(game.playUrl, window.location.origin).toString();
}

function SummaryAction({ label, onClick, icon: Icon }: { label: string; onClick: () => void; icon: any }) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
    >
      <Icon size={13} /> {label}
    </button>
  );
}

function BusinessGameSummaryCard({
  game,
  onEdit,
  onCopy,
  onQr,
  onToggleParticipation,
  busy,
}: {
  game: any;
  onEdit: () => void;
  onCopy: () => void;
  onQr: () => void;
  onToggleParticipation: () => void;
  busy: boolean;
}) {
  const businessBoxes = (game.boxes ?? []).filter((box: any) => box.rewardSource === 'Business');
  const assignedCount = businessBoxes.filter((box: any) => box.rewardId).length;
  const isActive = game.participation?.status === 'Active';
  const playUrl = resolvePlayUrl(game);

  return (
    <article className="flex flex-col rounded-[28px] border border-stone-100 bg-white p-6 shadow-sm transition-all hover:border-orange-200 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Gamepad2 size={20} />
          </div>
          <div>
            <h3 className="text-base font-black leading-tight text-stone-900">{game.name}</h3>
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              {game.type} · {game.fallMode} fall
            </p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-wider ${
          isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
        }`}>
          {isActive ? 'Active' : 'Pending'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-stone-50 p-3 text-center">
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Boxes</p>
          <p className="text-sm font-black text-stone-900">{game.boxes?.length ?? 0}</p>
        </div>
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Your boxes</p>
          <p className="text-sm font-black text-stone-900">{businessBoxes.length}</p>
        </div>
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Assigned</p>
          <p className="text-sm font-black text-stone-900">{assignedCount}</p>
        </div>
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Plays</p>
          <p className="text-sm font-black text-stone-900">{game._count?.sessions ?? 0}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(game.locationRule?.scope === 'Cities'
          ? game.locationRule.cities
          : ['All cities']
        ).slice(0, 3).map((city: string) => (
          <span
            key={city}
            className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-stone-500"
          >
            <MapPin size={9} />
            {city}
          </span>
        ))}
        {game.locationRule?.scope === 'Cities' && game.locationRule.cities.length > 3 && (
          <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-stone-500">
            +{game.locationRule.cities.length - 3} more
          </span>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-stone-100 bg-stone-50/60 px-3 py-2">
        <p className="truncate text-[10px] font-mono text-stone-400">{playUrl}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className={`flex flex-wrap items-center gap-2 ${isActive ? '' : 'opacity-40'}`}>
          <SummaryAction label="Copy link" onClick={onCopy} icon={Copy} />
          <SummaryAction label="QR" onClick={onQr} icon={QrCode} />
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
          >
            <ExternalLink size={13} /> Open
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
          >
            <Pencil size={13} /> Edit
          </button>
        </div>
        <div className="ml-auto">
          {isActive ? (
            <button
              type="button"
              disabled={busy}
              onClick={onToggleParticipation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-amber-700 hover:bg-amber-100 disabled:opacity-50"
            >
              <Pause size={12} /> Pause
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onToggleParticipation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Play size={12} /> Activate
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function BusinessGameCard({ game, rewards }: { game: any; rewards: any[] }) {
  const saveRewards = useSaveBusinessGameRewards();
  const createReward = useCreateBusinessReward();
  const updateParticipation = useUpdateBusinessGameParticipation();
  const businessBoxes = game.boxes.filter((box: any) => box.rewardSource === 'Business');
  const participationIsActive = game.participation.status === 'Active';
  const [selectedRewards, setSelectedRewards] = useState<Record<string, string>>({});
  const [createdRewards, setCreatedRewards] = useState<any[]>([]);
  const [createRewardBoxId, setCreateRewardBoxId] = useState<string | null>(null);
  const [createRewardError, setCreateRewardError] = useState('');
  const [newReward, setNewReward] = useState({
    name: '',
    value: '0',
    description: '',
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
        onSuccess: () => setMessage('Rewards saved. Boxes without a reward will show empty; you can activate participation whenever you are ready.'),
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
        value: newReward.value || '0',
        totalStock: 1,
        description: newReward.description.trim() || undefined,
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
            value: '0',
            description: '',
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
              : 'No rewards assigned yet. Boxes without a reward will show empty; you can still activate participation.'}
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
        {participationIsActive ? (
          <>
            <button
              onClick={copyLink}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:border-stone-300"
            >
              Copy game link
            </button>
            <a
              href={`${playUrl}${playUrl.includes('?') ? '&' : '?'}preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:border-stone-300"
            >
              <ExternalLink size={13} /> Preview
            </a>
          </>
        ) : (
          <p role="status" className="text-xs font-semibold text-amber-700">
            Activate participation before sharing this game link. Boxes without a reward will show empty.
          </p>
        )}
        {participationIsActive ? (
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
            disabled={updateParticipation.isPending}
            className="ml-auto rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50"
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
              <div className="sm:col-span-2">
                <ImageSourceField
                  label="Reward image"
                  value={newReward.imageUrl}
                  onChange={(imageUrl) => setNewReward((current) => ({ ...current, imageUrl }))}
                  enableCrop
                />
              </div>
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
                CTA label
                <input
                  value={newReward.ctaLabel}
                  onChange={(event) => setNewReward({ ...newReward, ctaLabel: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-stone-600 sm:col-span-2">
                Redemption/action link
                <input
                  type="url"
                  value={newReward.affiliateLink}
                  onChange={(event) => setNewReward({ ...newReward, affiliateLink: event.target.value })}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-800"
                />
              </label>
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
  const updateParticipation = useUpdateBusinessGameParticipation();
  const games = Array.isArray(gamesQuery.data) ? gamesQuery.data : gamesQuery.data?.data ?? [];
  const rewards = Array.isArray(rewardsQuery.data) ? rewardsQuery.data : rewardsQuery.data?.data ?? [];
  const activeCount = useMemo(
    () => games.filter((game: any) => game.participation?.status === 'Active').length,
    [games],
  );
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [qrGame, setQrGame] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const editingGame = games.find((game: any) => game.id === editingGameId) ?? null;

  const copyLink = async (game: any) => {
    try {
      await navigator.clipboard.writeText(resolvePlayUrl(game));
      setToast({ tone: 'success', message: 'Game link copied.' });
    } catch {
      setToast({ tone: 'error', message: 'Could not copy the game link.' });
    }
  };

  const openQr = async (game: any) => {
    setQrGame(game);
    setQrDataUrl('');
    try {
      const QRCode = (await import('qrcode')).default;
      const dataUrl = await QRCode.toDataURL(resolvePlayUrl(game), { width: 320, margin: 1 });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl('');
    }
  };

  const toggleParticipation = (game: any) => {
    const next = game.participation?.status === 'Active' ? 'Inactive' : 'Active';
    updateParticipation.mutate(
      { gameId: game.id, status: next },
      {
        onSuccess: () =>
          setToast({
            tone: 'success',
            message: next === 'Active' ? 'Game participation is active.' : 'Game participation is paused.',
          }),
        onError: (reason: any) =>
          setToast({
            tone: 'error',
            message: reason?.response?.data?.message ?? 'Could not update game participation.',
          }),
      },
    );
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-black text-stone-900">Games & Rewards</h1>
        <p className="mt-1 text-sm text-stone-500">
          Open or edit a game, share its link or QR code, and activate your participation so customers can play.
        </p>
      </header>

      <section aria-label="How to participate in games" className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
        <h2 className="text-xs font-black uppercase tracking-wider text-blue-900">How to participate</h2>
        <ol className="mt-2 grid gap-2 text-xs leading-relaxed text-blue-900 md:grid-cols-3">
          <li><span className="font-bold">1.</span> Create an active reward in your Reward Library or directly from a business-supplied box.</li>
          <li><span className="font-bold">2.</span> Choose rewards for boxes that should award a prize. Leave other business-supplied boxes empty for no-prize outcomes.</li>
          <li><span className="font-bold">3.</span> Activate participation whenever you are ready. Boxes without an assigned reward simply show empty. Platform reward boxes are managed by Admin.</li>
        </ol>
      </section>

      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold ${
            toast.tone === 'error'
              ? 'bg-red-50 text-red-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {toast.tone === 'error' ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
          {toast.message}
        </div>
      )}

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
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {games.map((game: any) => (
              <BusinessGameSummaryCard
                key={game.id}
                game={game}
                busy={updateParticipation.isPending}
                onEdit={() => setEditingGameId(game.id)}
                onCopy={() => copyLink(game)}
                onQr={() => openQr(game)}
                onToggleParticipation={() => toggleParticipation(game)}
              />
            ))}
          </div>
        </>
      )}

      {editingGame && (
        <div
          className="fixed inset-0 z-[240] flex items-start justify-center overflow-y-auto bg-stone-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingGame.name}`}
          onClick={() => setEditingGameId(null)}
        >
          <div className="my-6 w-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setEditingGameId(null)}
                aria-label="Close editor"
                className="rounded-full bg-white/90 p-2 text-stone-500 hover:bg-white"
              >
                <X size={16} />
              </button>
            </div>
            <BusinessGameCard game={editingGame} rewards={rewards} />
          </div>
        </div>
      )}

      {qrGame && (
        <div
          className="fixed inset-0 z-[250] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${qrGame.name}`}
          onClick={() => setQrGame(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-500">{qrGame.name}</p>
            <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center rounded-2xl border border-stone-100 bg-white">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt={`QR code for ${qrGame.name}`} className="h-52 w-52" />
              ) : (
                <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
              )}
            </div>
            <p className="mt-4 break-all text-[10px] font-mono text-stone-400">{resolvePlayUrl(qrGame)}</p>
            <div className="mt-5 flex gap-2">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`${qrGame.slug || 'game'}-qr.png`}
                  className="flex-1 rounded-xl bg-stone-900 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-white hover:bg-stone-800"
                >
                  Download
                </a>
              )}
              <button
                type="button"
                onClick={() => setQrGame(null)}
                className="flex-1 rounded-xl border border-stone-200 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-stone-600 hover:border-stone-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
