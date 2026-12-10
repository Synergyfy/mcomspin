'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Copy,
  ExternalLink,
  QrCode,
  Pencil,
  Play,
  Pause,
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  Layers,
  Store,
  MapPin,
  Percent,
  Gamepad2,
  Loader2,
  AlertCircle,
  Dice5,
  ListOrdered,
  Sparkles,
  Globe,
} from 'lucide-react';
import {
  useAdminGames,
  useAdminRewards,
  useAdminBusinesses,
  useAdminGameCities,
  useCreateAdminGame,
  useCreateAdminReward,
  useUpdateAdminGame,
  useUpdateAdminGameStatus,
} from '@/services/admin';
import {
  BusinessTargetPicker,
  GameScheduleFields,
  GameWizard as GameWizardPage,
} from './games/game-wizard';

/* ─── Constants ─── */

const GAME_TYPES = ['BallDrop', 'SpinWheel', 'ScratchCard', 'MatchGame', 'LuckyDraw'];
const BOX_PRESETS = [2, 4, 6, 8];

const STATUS_META: Record<string, { label: string; className: string }> = {
  Draft: { label: 'Draft', className: 'bg-stone-100 text-stone-600' },
  Active: { label: 'Active', className: 'bg-emerald-100 text-emerald-700' },
  Paused: { label: 'Paused', className: 'bg-amber-100 text-amber-700' },
  Inactive: { label: 'Inactive', className: 'bg-stone-200 text-stone-600' },
  Closed: { label: 'Closed', className: 'bg-red-100 text-red-600' },
};

type BoxForm = {
  order: number;
  label: string;
  weight: number;
  rewardSource: 'Admin' | 'Business';
  rewardId: string;
  businessId: string;
};

type FormState = {
  name: string;
  type: string;
  description: string;
  ledBy: 'Platform' | 'Business';
  businessTargetScope: 'All' | 'Specific';
  targetBusinessId: string;
  targetBusinessName: string;
  fallMode: 'sequential' | 'random';
  startAt: string;
  endAt: string;
  imageUrl: string;
  locationScope: 'All' | 'Cities';
  cities: string[];
  boxes: BoxForm[];
  visualConfig: {
    backgroundColor: string;
    primaryColor: string;
    backgroundImage: string;
  };
};

const makeBox = (order: number): BoxForm => ({
  order,
  label: `Box ${order + 1}`,
  weight: 1,
  rewardSource: 'Admin',
  rewardId: '',
  businessId: '',
});

const emptyForm = (): FormState => ({
  name: '',
  type: 'BallDrop',
  description: '',
  ledBy: 'Platform',
  businessTargetScope: 'All',
  targetBusinessId: '',
  targetBusinessName: '',
  fallMode: 'random',
  startAt: '',
  endAt: '',
  imageUrl: '',
  locationScope: 'All',
  cities: [],
  boxes: [0, 1, 2, 3].map(makeBox),
  visualConfig: {
    backgroundColor: '#0f172a',
    primaryColor: '#f97316',
    backgroundImage: '',
  },
});

const normalizeList = (value: any): any[] =>
  Array.isArray(value) ? value : value?.data ?? value?.items ?? [];

const WIZARD_STEPS = ['Type', 'Boxes', 'Rewards', 'Locations', 'Visuals', 'Review'];

/* ─── Main component ─── */

export const GamificationControl = () => {
  const gamesQuery = useAdminGames();
  const rewardsQuery = useAdminRewards();
  const businessesQuery = useAdminBusinesses();
  const citiesQuery = useAdminGameCities();
  const createGame = useCreateAdminGame();
  const updateGame = useUpdateAdminGame();
  const updateStatus = useUpdateAdminGameStatus();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [leadershipFilter, setLeadershipFilter] = useState<'All' | 'Platform' | 'Business'>('All');
  const [createPageOpen, setCreatePageOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [qrGame, setQrGame] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const games = normalizeList(gamesQuery.data);
  const rewards = normalizeList(rewardsQuery.data);
  const businesses = normalizeList(businessesQuery.data);
  const cities = normalizeList(citiesQuery.data);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return games.filter((game: any) => {
      const matchesSearch =
        !term ||
        (game.name || '').toLowerCase().includes(term) ||
        (game.slug || '').toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'All' || game.status === statusFilter;
      const matchesLeadership = leadershipFilter === 'All' || game.ledBy === leadershipFilter;
      return matchesSearch && matchesStatus && matchesLeadership;
    });
  }, [games, search, statusFilter, leadershipFilter]);

  const stats = useMemo(
    () => ({
      total: games.length,
      active: games.filter((g: any) => g.status === 'Active').length,
      draft: games.filter((g: any) => g.status === 'Draft').length,
    }),
    [games],
  );

  const openCreate = () => {
    setEditingId(null);
    setCreatePageOpen(true);
  };

  const openEdit = (game: any) => {
    setEditingId(game.id);
    setWizardOpen(true);
  };

  const handleCopy = async (game: any) => {
    try {
      await navigator.clipboard.writeText(game.playUrl);
    } catch {
      alert('Could not copy link');
    }
  };

  const handleQr = async (game: any) => {
    setQrGame(game);
    setQrDataUrl('');
    try {
      const QRCode = (await import('qrcode')).default;
      const dataUrl = await QRCode.toDataURL(game.playUrl, { width: 320, margin: 1 });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl('');
    }
  };

  const changeStatus = (game: any, status: string) => {
    updateStatus.mutate(
      { id: game.id, status },
      {
        onError: (error: any) => {
          const message =
            error?.response?.data?.message ||
            error?.response?.data?.error?.message ||
            'Could not update game status';
          alert(Array.isArray(message) ? message.join('\n') : message);
        },
      },
    );
  };

  if (createPageOpen) {
    return (
      <GameWizardPage
        editingGame={null}
        rewards={rewards}
        businesses={businesses}
        cities={cities}
        citiesLoading={citiesQuery.isLoading}
        citiesError={citiesQuery.isError}
        isSaving={createGame.isPending}
        onClose={() => setCreatePageOpen(false)}
        onSubmit={(payload, done) => {
          createGame.mutate(payload, {
            onSuccess: () => {
              done();
              setCreatePageOpen(false);
            },
            onError: (error: any) => done(errorMessage(error)),
          });
        }}
        variant="page"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-stone-900 tracking-tight">Gamification Control</h2>
          <p className="text-sm text-stone-500 font-medium">
            Create games and decide who supplies each reward.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#f97316] px-5 py-3 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-orange-500/20 transition-all hover:bg-orange-600 active:scale-95"
        >
          <Plus size={16} />
          Create Game
        </button>
      </div>

      <section aria-label="Game setup instructions" className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-blue-900">How game setup works</h3>
        <ol className="mt-2 grid gap-2 text-xs leading-relaxed text-blue-900 md:grid-cols-2">
          <li><span className="font-bold">1.</span> Choose Platform-led or Business-led. Business-led games default every box to Business-supplied; switch individual boxes to Admin if needed.</li>
          <li><span className="font-bold">2.</span> Publish the game. Businesses assign rewards to their boxes and activate participation before customers can play.</li>
        </ol>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Total Games" value={stats.total} icon={Gamepad2} />
        <StatCard label="Active" value={stats.active} icon={Play} tone="emerald" />
        <StatCard label="Drafts" value={stats.draft} icon={Layers} tone="stone" />
      </div>

      <div
        role="group"
        aria-label="Filter games by leadership"
        className="flex flex-wrap items-center gap-1 rounded-2xl border border-stone-200 bg-white p-1"
      >
        {([
          { id: 'All', label: 'All games', count: games.length },
          { id: 'Platform', label: 'Platform-led', count: games.filter((game: any) => game.ledBy === 'Platform').length },
          { id: 'Business', label: 'Business-led', count: games.filter((game: any) => game.ledBy === 'Business').length },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={leadershipFilter === tab.id}
            onClick={() => setLeadershipFilter(tab.id)}
            className={`rounded-xl px-4 py-2.5 text-[10px] font-black uppercase tracking-wider transition-all ${
              leadershipFilter === tab.id
                ? 'bg-stone-900 text-white'
                : 'text-stone-500 hover:bg-stone-50'
            }`}
          >
            {tab.label}
            <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[9px] ${
              leadershipFilter === tab.id ? 'bg-white/15 text-white' : 'bg-stone-100 text-stone-500'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex items-center gap-1 rounded-2xl border border-stone-200 bg-white p-1">
          {['All', 'Draft', 'Active', 'Paused', 'Inactive'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-all ${
                statusFilter === status
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-500 hover:bg-stone-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-300" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search games..."
            className="w-full rounded-2xl border border-stone-200 bg-white py-3 pl-11 pr-4 text-sm font-bold text-stone-900 placeholder:text-stone-300 focus:border-orange-400 focus:outline-none focus:ring-4 focus:ring-orange-500/5"
          />
        </div>
      </div>

      {/* Game list */}
      {gamesQuery.isError ? (
        <EmptyState
          title="Could not load games"
          description="The gamification service could not be reached."
          icon={AlertCircle}
        />
      ) : gamesQuery.isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={games.length === 0 ? 'No games yet' : 'No matching games'}
          description={games.length === 0
            ? 'Create your first platform-led or business-led game to get started.'
            : 'Try a different leadership, status, or search filter.'}
          icon={Gamepad2}
          action={games.length === 0 ? { label: 'Create Game', onClick: openCreate } : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((game: any) => (
            <GameCard
              key={game.id}
              game={game}
              onEdit={() => openEdit(game)}
              onQr={() => handleQr(game)}
              onCopy={() => handleCopy(game)}
              onChangeStatus={(status) => changeStatus(game, status)}
              busy={updateStatus.isPending}
            />
          ))}
        </div>
      )}

      <AnimatePresence>
        {wizardOpen && (
          <GameWizard
            editingGame={editingId ? games.find((g: any) => g.id === editingId) : null}
            rewards={rewards}
            businesses={businesses}
            cities={cities}
            citiesLoading={citiesQuery.isLoading}
            citiesError={citiesQuery.isError}
            isSaving={createGame.isPending || updateGame.isPending}
            onClose={() => setWizardOpen(false)}
            onSubmit={(payload, done) => {
              if (editingId) {
                updateGame.mutate(
                  { id: editingId, ...payload },
                  {
                    onSuccess: () => {
                      done();
                      setWizardOpen(false);
                    },
                    onError: (error: any) => done(errorMessage(error)),
                  },
                );
              } else {
                createGame.mutate(payload, {
                  onSuccess: () => {
                    done();
                    setWizardOpen(false);
                  },
                  onError: (error: any) => done(errorMessage(error)),
                });
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {qrGame && (
          <QrModal
            game={qrGame}
            dataUrl={qrDataUrl}
            onClose={() => setQrGame(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

/* ─── Pieces ─── */

function errorMessage(error: any): string {
  const message =
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    'Something went wrong';
  return Array.isArray(message) ? message.join('\n') : String(message);
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'orange',
}: {
  label: string;
  value: number;
  icon: any;
  tone?: 'orange' | 'emerald' | 'stone';
}) {
  const tones: Record<string, string> = {
    orange: 'bg-orange-50 text-orange-500',
    emerald: 'bg-emerald-50 text-emerald-500',
    stone: 'bg-stone-100 text-stone-500',
  };
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-stone-100 bg-white p-5 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-stone-300">{label}</p>
        <p className="text-2xl font-black leading-tight text-stone-900">{value}</p>
      </div>
    </div>
  );
}

function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: {
  title: string;
  description: string;
  icon: any;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[32px] border border-dashed border-stone-200 bg-white py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-stone-50">
        <Icon className="h-8 w-8 text-stone-300" />
      </div>
      <h3 className="text-lg font-black text-stone-900">{title}</h3>
      <p className="max-w-sm text-sm font-medium text-stone-500">{description}</p>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-2 rounded-xl bg-stone-900 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-orange-500"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function GameCard({
  game,
  onEdit,
  onQr,
  onCopy,
  onChangeStatus,
  busy,
}: {
  game: any;
  onEdit: () => void;
  onQr: () => void;
  onCopy: () => void;
  onChangeStatus: (status: string) => void;
  busy: boolean;
}) {
  const meta = STATUS_META[game.status] ?? STATUS_META.Draft;
  return (
    <motion.div
      layout
      className="flex flex-col rounded-[28px] border border-stone-100 bg-white p-6 shadow-sm transition-all hover:border-orange-200 hover:shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Gamepad2 size={20} />
          </div>
          <div>
            <h3 className="text-base font-black leading-tight text-stone-900">{game.name}</h3>
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              {game.type} · {game.ledBy}-Led
            </p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-wider ${meta.className}`}>
          {meta.label}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-stone-50 p-3 text-center">
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Boxes</p>
          <p className="text-sm font-black text-stone-900">{game.boxes?.length ?? 0}</p>
        </div>
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-stone-400">Fall</p>
          <p className="text-sm font-black capitalize text-stone-900">{game.fallMode}</p>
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
      </div>

      <div className="mt-4 rounded-xl border border-stone-100 bg-stone-50/60 px-3 py-2">
        <p className="truncate text-[10px] font-mono text-stone-400">{game.playUrl}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <IconButton label="Copy link" onClick={onCopy} icon={Copy} />
        <IconButton label="QR" onClick={onQr} icon={QrCode} />
        <a
          href={game.playUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
        >
          <ExternalLink size={13} /> Open
        </a>
        <button
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
        >
          <Pencil size={13} /> Edit
        </button>
        <div className="ml-auto">
          {game.status === 'Active' ? (
            <button
              disabled={busy}
              onClick={() => onChangeStatus('Paused')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-amber-700 hover:bg-amber-100 disabled:opacity-50"
            >
              <Pause size={12} /> Pause
            </button>
          ) : (
            <button
              disabled={busy}
              onClick={() => onChangeStatus('Active')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Play size={12} /> Activate
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function IconButton({ label, onClick, icon: Icon }: { label: string; onClick: () => void; icon: any }) {
  return (
    <button
      title={label}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-2 text-[10px] font-bold text-stone-500 hover:border-stone-300 hover:text-stone-800"
    >
      <Icon size={13} /> {label}
    </button>
  );
}

/* ─── Wizard ─── */

function GameWizard({
  editingGame,
  rewards,
  businesses,
  cities,
  citiesLoading,
  citiesError,
  isSaving,
  onClose,
  onSubmit,
}: {
  editingGame: any;
  rewards: any[];
  businesses: any[];
  cities: any[];
  citiesLoading: boolean;
  citiesError: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>, done: (error?: string) => void) => void;
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [form, setForm] = useState<FormState>(() => {
    if (!editingGame) return emptyForm();
    const editingBoxes = editingGame.boxes ?? [];
    const hasBusinessRewardBox = editingBoxes.some((box: any) => box.rewardSource === 'Business');
    return {
      name: editingGame.name ?? '',
      type: editingGame.type ?? 'BallDrop',
      description: editingGame.description ?? '',
      ledBy: editingGame.ledBy === 'Business' ? 'Business' : 'Platform',
      businessTargetScope: editingGame.businessTargetScope === 'Specific' ? 'Specific' : 'All',
      targetBusinessId: editingGame.targetBusinessId ?? '',
      targetBusinessName: editingGame.targetBusiness?.name ?? '',
      fallMode: editingGame.fallMode === 'sequential' ? 'sequential' : 'random',
      startAt: toDateInput(editingGame.startAt),
      endAt: toDateInput(editingGame.endAt),
      imageUrl: editingGame.imageUrl ?? '',
      locationScope: editingGame.ledBy === 'Business'
        ? 'All'
        : editingGame.locationRule?.scope === 'Cities' ? 'Cities' : 'All',
      cities: editingGame.ledBy === 'Business' ? [] : editingGame.locationRule?.cities ?? [],
      boxes:
        editingBoxes.length > 0
          ? editingBoxes.map((box: any) => {
              const rewardSource =
                editingGame.ledBy !== 'Business'
                  ? 'Admin'
                  : !hasBusinessRewardBox
                    ? 'Business'
                    : box.rewardSource === 'Business' ? 'Business' : 'Admin';
              return {
              order: box.order,
              label: box.label ?? `Box ${box.order + 1}`,
              weight: box.weight ?? 1,
              rewardSource,
              rewardId: rewardSource === 'Business' ? '' : box.rewardId ?? '',
              businessId: rewardSource === 'Business' ? box.businessId ?? '' : '',
              };
            })
          : emptyForm().boxes,
      visualConfig: {
        backgroundColor: editingGame.visualConfig?.backgroundColor ?? '#0f172a',
        primaryColor: editingGame.visualConfig?.primaryColor ?? '#f97316',
        backgroundImage: editingGame.visualConfig?.backgroundImage ?? '',
      },
    };
  });

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }));

  const updateGameOwner = (ledBy: FormState['ledBy']) => {
    setForm((current) => {
      const hasBusinessRewardBox = current.boxes.some(
        (box) => box.rewardSource === 'Business',
      );
      return {
        ...current,
        ledBy,
        businessTargetScope: ledBy === 'Business' ? current.businessTargetScope : 'All',
        targetBusinessId: ledBy === 'Business' ? current.targetBusinessId : '',
        targetBusinessName: ledBy === 'Business' ? current.targetBusinessName : '',
        locationScope: ledBy === 'Business' ? 'All' : current.locationScope,
        cities: ledBy === 'Business' ? [] : current.cities,
        boxes: current.boxes.map((box) => {
          const rewardSource =
            ledBy === 'Business'
              ? hasBusinessRewardBox
                ? box.rewardSource === 'Business' ? 'Business' : 'Admin'
                : 'Business'
              : 'Admin';
          return {
            ...box,
            rewardSource,
            rewardId: ledBy === 'Business' && rewardSource === 'Business' ? '' : box.rewardId,
            businessId: '',
          };
        }),
      };
    });
  };

  const setBoxCount = (count: number) => {
    const next = Array.from({ length: count }, (_, index) => {
      const existing = form.boxes[index];
      return existing ? { ...existing, order: index, label: existing.label || `Box ${index + 1}` } : makeBox(index);
    });
    update({ boxes: next });
  };

  const updateBox = (order: number, patch: Partial<BoxForm>) => {
    update({
      boxes: form.boxes.map((box) => (box.order === order ? { ...box, ...patch } : box)),
    });
  };

  const totalWeight = form.boxes.reduce((sum, box) => sum + (Number(box.weight) || 0), 0);
  const visibleStepIndices = form.ledBy === 'Business'
    ? [0, 1, 2, 4, 5]
    : [0, 3, 1, 2, 4, 5];
  const stepPosition = visibleStepIndices.indexOf(step);
  const createAdminReward = useCreateAdminReward();
  const [rewardModalBox, setRewardModalBox] = useState<number | null>(null);
  const [newReward, setNewReward] = useState({
    name: '',
    description: '',
    type: 'Discount',
    value: '0',
    imageUrl: '',
    actionUrl: '',
    ctaLabel: 'Get Now',
  });
  const [rewardError, setRewardError] = useState('');

  const validateStep = (): string => {
    if (step === 0) {
      if (!form.name.trim()) return 'Game name is required';
      if (form.ledBy === 'Business' && form.businessTargetScope === 'Specific' && !form.targetBusinessId) {
        return 'Select a business for this game';
      }
      if (form.startAt && form.endAt && form.endAt <= form.startAt) {
        return 'The end date and time must be after the start date and time';
      }
    }
    if (step === 1) {
      if (form.boxes.length === 0) return 'Add at least one reward box';
      if (form.fallMode === 'random' && totalWeight <= 0) return 'Total weight must be greater than zero';
    }
    if (step === 2 && form.ledBy === 'Business' && !form.boxes.some((box) => box.rewardSource === 'Business')) {
      return 'A Business-led game needs at least one business-supplied box';
    }
    return '';
  };

  const goNext = () => {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError('');
    setStep((current) => {
      const currentPosition = visibleStepIndices.indexOf(current);
      return visibleStepIndices[Math.min(currentPosition + 1, visibleStepIndices.length - 1)];
    });
  };

  const buildPayload = (status: 'Draft' | 'Active') => {
    return {
      name: form.name.trim(),
      type: form.type,
      description: form.description || undefined,
      ledBy: form.ledBy,
      businessTargetScope: form.ledBy === 'Business' ? form.businessTargetScope : 'All',
      targetBusinessId:
        form.ledBy === 'Business' && form.businessTargetScope === 'Specific'
          ? form.targetBusinessId
          : undefined,
      fallMode: form.fallMode,
      status,
      startAt: form.startAt || undefined,
      endAt: form.endAt || undefined,
      imageUrl: form.imageUrl || undefined,
      visualConfig: form.visualConfig,
      boxes: form.boxes.map((box) => {
        const rewardSource = form.ledBy === 'Platform' ? 'Admin' : box.rewardSource;
        const businessId =
          form.businessTargetScope === 'Specific' ? form.targetBusinessId : box.businessId;
        return {
          order: box.order,
          label: box.label || `Box ${box.order + 1}`,
          weight: Number(box.weight) || 0,
          rewardSource,
          ...(rewardSource === 'Admin' && box.rewardId ? { rewardId: box.rewardId } : {}),
          ...(rewardSource === 'Business' && businessId ? { businessId } : {}),
        };
      }),
      locationRule: {
        scope: form.ledBy === 'Business' ? 'All' : form.locationScope,
        cities: form.ledBy === 'Business' || form.locationScope === 'All' ? [] : form.cities,
      },
    };
  };

  const createReward = () => {
    if (!newReward.name.trim()) {
      setRewardError('Reward title is required');
      return;
    }
    createAdminReward.mutate(
      {
        name: newReward.name.trim(),
        description: newReward.description || undefined,
        type: newReward.type,
        value: newReward.value,
        imageUrl: newReward.imageUrl || undefined,
        affiliateLink: newReward.actionUrl || undefined,
        ctaLabel: newReward.ctaLabel.trim() || 'Get Now',
      },
      {
        onSuccess: (reward: any) => {
          if (rewardModalBox !== null) updateBox(rewardModalBox, { rewardId: reward.id });
          setRewardModalBox(null);
          setNewReward({
            name: '',
            description: '',
            type: 'Discount',
            value: '0',
            imageUrl: '',
            actionUrl: '',
            ctaLabel: 'Get Now',
          });
        },
        onError: (reason: any) => {
          setRewardError(reason?.response?.data?.message ?? 'Could not create reward');
        },
      },
    );
  };

  const submit = (status: 'Draft' | 'Active') => {
    const payload = buildPayload(status);
    if (!payload) return;
    setError('');
    onSubmit(payload, (submitError) => {
      if (submitError) setError(submitError);
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 20 }}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[32px] border border-stone-100 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div>
            <h3 className="text-lg font-black text-stone-900">
              {editingGame ? 'Edit Game' : 'Create Game'}
            </h3>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Step {stepPosition + 1} of {visibleStepIndices.length} · {WIZARD_STEPS[step]}
            </p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700">
            <X size={20} />
          </button>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-stone-100 px-6 py-3 no-scrollbar">
          {visibleStepIndices.map((wizardStep, index) => (
            <button
              key={wizardStep}
              onClick={() => index <= stepPosition && setStep(wizardStep)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all ${
                wizardStep === step
                  ? 'bg-stone-900 text-white'
                  : wizardStep < step
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-stone-300'
              }`}
            >
              {wizardStep < step ? <Check size={11} /> : `${index + 1}.`} {WIZARD_STEPS[wizardStep]}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 0 && (
            <div className="space-y-5">
              <Field label="Game name">
                <input
                  value={form.name}
                  onChange={(event) => update({ name: event.target.value })}
                  placeholder="e.g. Summer Spin Bonanza"
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Game type">
                  <select value={form.type} onChange={(event) => update({ type: event.target.value })} className={inputClass}>
                    {GAME_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Description">
                  <input
                    value={form.description}
                    onChange={(event) => update({ description: event.target.value })}
                    placeholder="Short description"
                    className={inputClass}
                  />
                </Field>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">Game type ownership</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { value: 'Platform' as const, title: 'Platform-Led', desc: 'Admin controls rules, boxes, rewards and visuals.', icon: Globe },
                    { value: 'Business' as const, title: 'Business-Led', desc: 'Businesses supply rewards within your framework.', icon: Store },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateGameOwner(option.value)}
                      className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                        form.ledBy === option.value
                          ? 'border-orange-400 bg-orange-50'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <option.icon className={form.ledBy === option.value ? 'text-orange-500' : 'text-stone-400'} size={20} />
                      <div>
                        <p className="text-sm font-black text-stone-900">{option.title}</p>
                        <p className="text-[11px] font-medium text-stone-500">{option.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {form.ledBy === 'Business' && (
                <BusinessTargetPicker
                  scope={form.businessTargetScope}
                  businessId={form.targetBusinessId}
                  businessName={form.targetBusinessName}
                  onChange={update}
                />
              )}

              <GameScheduleFields
                startAt={form.startAt}
                endAt={form.endAt}
                onChange={update}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">Distribution method</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { value: 'sequential' as const, title: 'Sequential Fall', desc: 'Each play advances to the next box in sequence. Box weights do not apply.', icon: ListOrdered },
                    { value: 'random' as const, title: 'Random Fall', desc: 'The server picks a box using the weights below.', icon: Dice5 },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => update({ fallMode: option.value })}
                      className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                        form.fallMode === option.value
                          ? 'border-orange-400 bg-orange-50'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <option.icon className={form.fallMode === option.value ? 'text-orange-500' : 'text-stone-400'} size={20} />
                      <div>
                        <p className="text-sm font-black text-stone-900">{option.title}</p>
                        <p className="text-[11px] font-medium text-stone-500">{option.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">Number of reward boxes</p>
                <div className="flex flex-wrap items-center gap-2">
                  {BOX_PRESETS.map((count) => (
                    <button
                      key={count}
                      onClick={() => setBoxCount(count)}
                      className={`rounded-xl border px-4 py-2 text-xs font-black ${
                        form.boxes.length === count
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 text-stone-600 hover:border-stone-300'
                      }`}
                    >
                      {count} boxes
                    </button>
                  ))}
                  <div className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">Custom</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={form.boxes.length}
                      onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                        setBoxCount(Math.max(1, Math.min(20, Number(event.target.value) || 1)))
                      }
                      className="w-16 border-0 bg-transparent text-xs font-black text-stone-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {form.fallMode === 'random' ? (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase tracking-wider text-stone-400">Weights & probability</p>
                    <p className="flex items-center gap-1 text-[10px] font-bold text-stone-400">
                      <Percent size={11} /> Total weight: {totalWeight}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {form.boxes.map((box) => {
                      const probability = totalWeight > 0 ? (box.weight / totalWeight) * 100 : 0;
                      const outOf50 = Math.round((probability / 100) * 50);
                      return (
                        <div key={box.order} className="flex items-center gap-3 rounded-xl border border-stone-100 bg-stone-50 p-3">
                          <span className="w-14 text-[10px] font-black uppercase tracking-wider text-stone-400">
                            Box {box.order + 1}
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={box.weight}
                            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                              updateBox(box.order, { weight: Math.max(0, Number(event.target.value) || 0) })
                            }
                            className="w-20 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-black text-stone-900 focus:border-orange-400 focus:outline-none"
                          />
                          <div className="flex-1">
                            <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
                              <div className="h-full bg-orange-500" style={{ width: `${Math.min(100, probability)}%` }} />
                            </div>
                          </div>
                          <span className="w-14 text-right text-xs font-black text-stone-900">
                            {probability.toFixed(1)}%
                          </span>
                          <span className="hidden w-24 text-right text-[10px] font-bold text-stone-400 sm:block">
                            ~{outOf50}/50 plays
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-3 rounded-xl bg-orange-50 px-4 py-3 text-[11px] font-semibold text-orange-800">
                    Weight controls the chance of a box being selected. It does not guarantee exact results — actual outcomes vary.
                  </p>
                </div>
              ) : (
                <p className="rounded-xl bg-blue-50 px-4 py-3 text-[11px] font-semibold text-blue-800">
                  Sequential mode assigns the next box in order on each play. Weight settings and probability estimates apply only to random mode.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-stone-500">
                {form.ledBy === 'Business'
                  ? 'Business-led games default to business-supplied boxes. Switch a box to Admin if the platform should supply it or leave it empty. Eligible businesses choose rewards from their Reward Library and activate participation before customers can play.'
                  : 'Platform-led games use Admin-supplied rewards. Leave a box without a reward for it to award nothing.'}
              </p>
              {form.boxes.map((box) => (
                <div key={box.order} className="rounded-2xl border border-stone-100 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-black text-stone-900">Box {box.order + 1}</span>
                    {form.ledBy === 'Business' ? (
                      <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-1">
                        {(['Admin', 'Business'] as const).map((source) => (
                          <button
                            key={source}
                            onClick={() =>
                              updateBox(box.order, {
                                rewardSource: source,
                                ...(source === 'Admin' ? { businessId: '' } : {}),
                              })
                            }
                            className={`rounded-md px-3 py-1 text-[10px] font-black uppercase tracking-wider ${
                              box.rewardSource === source ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                            }`}
                          >
                            {source}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="rounded-md bg-stone-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-stone-700">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    {form.ledBy === 'Platform' || box.rewardSource === 'Admin' ? (
                      <>
                      <select
                        value={box.rewardId}
                        onChange={(event) => updateBox(box.order, { rewardId: event.target.value })}
                        className={inputClass}
                      >
                        <option value="">No reward — this box awards nothing</option>
                        {rewards.map((reward: any) => (
                          <option key={reward.id} value={reward.id}>
                            {reward.name} ({reward.type})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setRewardModalBox(box.order);
                          setRewardError('');
                        }}
                        className="mt-2 rounded-lg border border-orange-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-orange-700 hover:bg-orange-50"
                      >
                        Create reward
                      </button>
                      </>
                    ) : (
                      form.businessTargetScope !== 'Specific' && (
                        <select
                          value={box.businessId}
                          onChange={(event) => updateBox(box.order, { businessId: event.target.value })}
                          className={inputClass}
                        >
                          <option value="">Business to be assigned / self-serve</option>
                          {businesses.map((business: any) => (
                            <option key={business.id} value={business.id}>
                              {business.name}
                            </option>
                          ))}
                        </select>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">Where is this game available?</p>
                {form.ledBy === 'Business' && (
                  <p className="mb-3 text-xs font-medium text-stone-500">
                    Business-led games are available to all eligible businesses; city targeting is not needed.
                  </p>
                )}
                <div className={`grid gap-3 ${form.ledBy === 'Business' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {[
                    { value: 'All' as const, title: 'All Cities', desc: 'Available to every eligible business.' },
                    ...(form.ledBy === 'Platform'
                      ? [{ value: 'Cities' as const, title: 'Selected Cities', desc: 'Only businesses in chosen cities see it.' }]
                      : []),
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => update({ locationScope: option.value })}
                      className={`rounded-2xl border p-4 text-left transition-all ${
                        form.locationScope === option.value
                          ? 'border-orange-400 bg-orange-50'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <p className="text-sm font-black text-stone-900">{option.title}</p>
                      <p className="text-[11px] font-medium text-stone-500">{option.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {form.ledBy === 'Platform' && form.locationScope === 'Cities' && (
                <div>
                  <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">
                    Eligible cities (from Central Hub)
                  </p>
                  {citiesLoading ? (
                    <p className="text-xs font-bold text-stone-400">Loading cities…</p>
                  ) : citiesError ? (
                    <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">
                      Central Hub location data is unavailable. You can still save as a draft.
                    </p>
                  ) : cities.length === 0 ? (
                    <p className="text-xs font-bold text-stone-400">No cities returned by Central Hub.</p>
                  ) : (
                    <div className="flex max-h-64 flex-wrap gap-2 overflow-y-auto rounded-2xl border border-stone-100 p-3">
                      {cities.map((city: any) => {
                        const name = typeof city === 'string' ? city : city.name;
                        const selected = form.cities.includes(name);
                        return (
                          <button
                            key={name}
                            onClick={() =>
                              update({
                                cities: selected
                                  ? form.cities.filter((value) => value !== name)
                                  : [...form.cities, name],
                              })
                            }
                            className={`rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition-all ${
                              selected
                                ? 'border-orange-400 bg-orange-50 text-orange-700'
                                : 'border-stone-200 text-stone-500 hover:border-stone-300'
                            }`}
                          >
                            {selected && <Check size={10} className="mr-1 inline" />}
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Background colour">
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={form.visualConfig.backgroundColor}
                      onChange={(event) =>
                        update({ visualConfig: { ...form.visualConfig, backgroundColor: event.target.value } })
                      }
                      className="h-10 w-14 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
                    />
                    <input
                      value={form.visualConfig.backgroundColor}
                      onChange={(event) =>
                        update({ visualConfig: { ...form.visualConfig, backgroundColor: event.target.value } })
                      }
                      className={inputClass}
                    />
                  </div>
                </Field>
                <Field label="Accent colour">
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={form.visualConfig.primaryColor}
                      onChange={(event) =>
                        update({ visualConfig: { ...form.visualConfig, primaryColor: event.target.value } })
                      }
                      className="h-10 w-14 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
                    />
                    <input
                      value={form.visualConfig.primaryColor}
                      onChange={(event) =>
                        update({ visualConfig: { ...form.visualConfig, primaryColor: event.target.value } })
                      }
                      className={inputClass}
                    />
                  </div>
                </Field>
              </div>
              <Field label="Background image URL (optional)">
                <input
                  value={form.visualConfig.backgroundImage}
                  onChange={(event) =>
                    update({ visualConfig: { ...form.visualConfig, backgroundImage: event.target.value } })
                  }
                  placeholder="https://…"
                  className={inputClass}
                />
              </Field>
              <div
                className="flex h-40 items-center justify-center rounded-2xl border border-stone-200 text-white"
                style={{
                  backgroundColor: form.visualConfig.backgroundColor,
                  backgroundImage: form.visualConfig.backgroundImage
                    ? `url(${form.visualConfig.backgroundImage})`
                    : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                <div className="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black uppercase tracking-widest" style={{ backgroundColor: form.visualConfig.primaryColor }}>
                  <Sparkles size={14} /> Game preview
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-5">
                <h4 className="text-sm font-black text-stone-900">{form.name || 'Untitled game'}</h4>
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  {form.type} · {form.ledBy}-Led · {form.fallMode} fall
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <SummaryRow label="Boxes" value={String(form.boxes.length)} />
                  <SummaryRow label="Total weight" value={String(totalWeight)} />
                  <SummaryRow label="Starts" value={form.startAt ? new Date(form.startAt).toLocaleString() : 'Immediately'} />
                  <SummaryRow label="Ends" value={form.endAt ? new Date(form.endAt).toLocaleString() : 'No end date'} />
                  <SummaryRow
                    label="Business reach"
                    value={form.ledBy !== 'Business'
                      ? 'Not applicable'
                      : form.businessTargetScope === 'Specific'
                        ? form.targetBusinessName || 'Specific business'
                        : 'All businesses'}
                  />
                  <SummaryRow label="Location" value={form.ledBy === 'Business' ? 'Not required' : form.locationScope === 'All' ? 'All cities' : `${form.cities.length} cities`} />
                  <SummaryRow label="Reward sources" value={`${form.boxes.filter((b) => b.rewardSource === 'Admin').length} admin / ${form.boxes.filter((b) => b.rewardSource === 'Business').length} business`} />
                </div>
              </div>
              <div className="space-y-2">
                {form.boxes.map((box) => {
                  const probability = totalWeight > 0 ? (box.weight / totalWeight) * 100 : 0;
                  return (
                    <div key={box.order} className="flex items-center justify-between rounded-xl border border-stone-100 px-4 py-2.5 text-xs">
                      <span className="font-black text-stone-700">Box {box.order + 1}</span>
                      <span className="text-stone-400">{box.rewardSource} reward</span>
                      <span className="font-black text-stone-900">{probability.toFixed(1)}%</span>
                    </div>
                  );
                })}
              </div>
              <p className="rounded-xl bg-blue-50 px-4 py-3 text-[11px] font-semibold text-blue-800">
                Boxes may be left empty for no-prize outcomes. Business-led games need at least one business-supplied box, and the business must assign at least one active reward before activating participation.
              </p>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span className="whitespace-pre-line">{error}</span>
            </div>
          )}
        </div>

        {rewardModalBox !== null && (
          <div
            className="fixed inset-0 z-[230] flex items-center justify-center bg-stone-900/60 p-4"
            onClick={() => setRewardModalBox(null)}
          >
            <div
              className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div>
                <h3 className="text-lg font-black text-stone-900">Create reward for Box {rewardModalBox + 1}</h3>
                <p className="mt-1 text-xs text-stone-500">The new reward will be added to the platform reward library.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Reward title">
                  <input value={newReward.name} onChange={(event) => setNewReward({ ...newReward, name: event.target.value })} className={inputClass} />
                </Field>
                <Field label="Reward type">
                  <select value={newReward.type} onChange={(event) => setNewReward({ ...newReward, type: event.target.value })} className={inputClass}>
                    {['Discount', 'Voucher', 'FreeProduct', 'Cashback', 'Points'].map((type) => <option key={type}>{type}</option>)}
                  </select>
                </Field>
                <Field label="Value">
                  <input type="number" min="0" step="0.01" value={newReward.value} onChange={(event) => setNewReward({ ...newReward, value: event.target.value })} className={inputClass} />
                </Field>
                <Field label="CTA label">
                  <input value={newReward.ctaLabel} onChange={(event) => setNewReward({ ...newReward, ctaLabel: event.target.value })} placeholder="Get Now, Visit Now…" className={inputClass} />
                </Field>
                <Field label="Image URL">
                  <input type="url" value={newReward.imageUrl} onChange={(event) => setNewReward({ ...newReward, imageUrl: event.target.value })} className={inputClass} />
                </Field>
                <Field label="Redemption/action link">
                  <input type="url" value={newReward.actionUrl} onChange={(event) => setNewReward({ ...newReward, actionUrl: event.target.value })} className={inputClass} />
                </Field>
              </div>
              <Field label="Description">
                <textarea value={newReward.description} onChange={(event) => setNewReward({ ...newReward, description: event.target.value })} className={inputClass} rows={3} />
              </Field>
              {rewardError && <p role="alert" className="text-xs font-semibold text-red-600">{rewardError}</p>}
              <div className="flex justify-end gap-2">
                <button onClick={() => setRewardModalBox(null)} className="rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-600">Cancel</button>
                <button
                  onClick={createReward}
                  disabled={createAdminReward.isPending}
                  className="rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-black text-white disabled:opacity-50"
                >
                  {createAdminReward.isPending ? 'Creating…' : 'Create & assign'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-stone-100 px-6 py-4">
          <button
            onClick={() => (stepPosition === 0 ? onClose() : setStep(visibleStepIndices[stepPosition - 1]))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2.5 text-[11px] font-black uppercase tracking-wider text-stone-500 hover:border-stone-300"
          >
            <ChevronLeft size={14} /> {stepPosition === 0 ? 'Cancel' : 'Back'}
          </button>

          <div className="flex items-center gap-2">
            {stepPosition < visibleStepIndices.length - 1 ? (
              <button
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-5 py-2.5 text-[11px] font-black uppercase tracking-wider text-white hover:bg-stone-800"
              >
                Next <ChevronRight size={14} />
              </button>
            ) : (
              <>
                <button
                  disabled={isSaving}
                  onClick={() => submit('Draft')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2.5 text-[11px] font-black uppercase tracking-wider text-stone-600 hover:border-stone-300 disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  disabled={isSaving}
                  onClick={() => submit('Active')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-[11px] font-black uppercase tracking-wider text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                  Publish & Activate
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── QR modal ─── */

function QrModal({ game, dataUrl, onClose }: { game: any; dataUrl: string; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[210] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-2xl"
      >
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-500">{game.name}</p>
        <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center rounded-2xl border border-stone-100 bg-white">
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dataUrl} alt={`QR code for ${game.name}`} className="h-52 w-52" />
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
          )}
        </div>
        <p className="mt-4 break-all text-[10px] font-mono text-stone-400">{game.playUrl}</p>
        <div className="mt-5 flex gap-2">
          {dataUrl && (
            <a
              href={dataUrl}
              download={`${game.slug || 'game'}-qr.png`}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-white hover:bg-stone-800"
            >
              Download
            </a>
          )}
          <button onClick={onClose} className="flex-1 rounded-xl border border-stone-200 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-stone-600 hover:border-stone-300">
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Small helpers ─── */

const inputClass =
  'w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-bold text-stone-900 placeholder:text-stone-300 focus:border-orange-400 focus:outline-none focus:ring-4 focus:ring-orange-500/5';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-stone-400">{label}</span>
      {children}
    </label>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2">
      <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">{label}</span>
      <span className="font-black text-stone-900">{value}</span>
    </div>
  );
}

function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (input: number) => String(input).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
