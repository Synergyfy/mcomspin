'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X, ArrowLeft, ChevronRight, ChevronLeft, ChevronDown, Check, Loader2, AlertCircle, Dice5, ListOrdered,
  Store, Globe, Percent, Play, Sparkles, CalendarDays, Search, Clock3,
} from 'lucide-react';
import { ImageSourceField } from '@/components/image-source-field';
import { useAdminBusinessDirectory, useCreateAdminReward } from '@/services/admin';

const GAME_TYPES = ['BallDrop', 'SpinWheel', 'ScratchCard', 'MatchGame', 'LuckyDraw'];
const BOX_PRESETS = [2, 4, 6, 8];
const WIZARD_STEPS = ['Type', 'Boxes', 'Rewards', 'Locations', 'Review'];

export type BoxForm = { order: number; label: string; weight: number; rewardSource: 'Admin' | 'Business'; rewardId: string; businessId: string; };
export type FormState = { name: string; type: string; description: string; ledBy: 'Platform' | 'Business'; businessTargetScope: 'All' | 'Specific'; targetBusinessId: string; targetBusinessName: string; fallMode: 'sequential' | 'random'; startAt: string; endAt: string; imageUrl: string; locationScope: 'All' | 'Cities'; cities: string[]; boxes: BoxForm[]; visualConfig: { backgroundColor: string; primaryColor: string; backgroundImage: string }; };
const makeBox = (order: number): BoxForm => ({ order, label: `Box ${order + 1}`, weight: 1, rewardSource: 'Admin', rewardId: '', businessId: '' });
export const emptyForm = (): FormState => ({ name: '', type: 'BallDrop', description: '', ledBy: 'Platform', businessTargetScope: 'All', targetBusinessId: '', targetBusinessName: '', fallMode: 'random', startAt: '', endAt: '', imageUrl: '', locationScope: 'All', cities: [], boxes: [0, 1, 2, 3].map(makeBox), visualConfig: { backgroundColor: '#0f172a', primaryColor: '#f97316', backgroundImage: '' } });

const getCityName = (value: unknown): string => {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';

  const city = value as Record<string, unknown>;
  for (const key of ['name', 'city', 'cityName', 'city_name', 'label', 'displayName', 'display_name']) {
    const candidate = city[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    if (key === 'city' && candidate && typeof candidate === 'object') {
      const nestedName = getCityName(candidate);
      if (nestedName) return nestedName;
    }
  }
  return '';
};

export const normalizeCentralCities = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return [...new Set(value.map(getCityName).filter(Boolean))];
  }
  if (!value || typeof value !== 'object') return [];

  const response = value as Record<string, unknown>;
  for (const key of ['cities', 'data', 'items', 'results', 'locations']) {
    const cities = normalizeCentralCities(response[key]);
    if (cities.length) return cities;
  }
  return [];
};

/* ─── Wizard ─── */

export function GameWizard({
  editingGame,
  rewards,
  businesses,
  cities,
  citiesLoading,
  citiesError,
  isSaving,
  onClose,
  onSubmit,
  variant = 'modal',
}: {
  editingGame: any;
  rewards: any[];
  businesses: any[];
  cities: string[];
  citiesLoading: boolean;
  citiesError: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>, done: (error?: string) => void) => void;
  variant?: 'modal' | 'page';
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [visualSettingsOpen, setVisualSettingsOpen] = useState(false);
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
  const hasSpecificBusiness = form.businessTargetScope === 'Specific' && Boolean(form.targetBusinessId);
  const visibleStepIndices = form.ledBy === 'Business'
    ? [0, 1, 2, 4]
    : [0, 3, 1, 2, 4];
  const stepPosition = visibleStepIndices.indexOf(step);
  const createAdminReward = useCreateAdminReward();
  const [rewardModalBox, setRewardModalBox] = useState<number | null>(null);
  const [newReward, setNewReward] = useState({
    name: '',
    description: '',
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
          form.businessTargetScope === 'Specific' ? form.targetBusinessId : undefined;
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
        type: 'Discount',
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

  const content = (
    <div className={`flex flex-col overflow-hidden rounded-[32px] border border-stone-100 bg-white ${variant === 'page' ? 'shadow-sm' : 'max-h-[92vh] shadow-2xl'}`}>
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisualSettingsOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:border-orange-300 hover:text-orange-700"
            >
              <Sparkles size={14} /> Visual settings
            </button>
            <button
              onClick={onClose}
              className={variant === 'page'
                ? 'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-stone-500 hover:bg-stone-100 hover:text-stone-900'
                : 'rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700'}
            >
              {variant === 'page' ? <><ArrowLeft size={16} /> Back to games</> : <X size={20} />}
            </button>
          </div>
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
                      <option key={type} value={type} disabled={type !== 'BallDrop'}>
                        {type === 'BallDrop' ? type : `${type} (Coming soon)`}
                      </option>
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
                    ) : hasSpecificBusiness ? (
                      <p className="rounded-xl bg-stone-50 px-3 py-2 text-[11px] font-semibold text-stone-600">
                        Reward supplied by {form.targetBusinessName || 'the selected business'}.
                      </p>
                    ) : (
                      <p className="rounded-xl bg-stone-50 px-3 py-2 text-[11px] font-semibold text-stone-600">
                        Business
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <Field label="Location availability">
                <select
                  value={form.locationScope}
                  onChange={(event) => update({ locationScope: event.target.value as FormState['locationScope'] })}
                  disabled={form.ledBy === 'Business'}
                  className={inputClass}
                >
                  <option value="All">All cities</option>
                  <option value="Cities">Selected cities</option>
                </select>
              </Field>
              {form.ledBy === 'Business' && (
                <p className="text-xs font-medium text-stone-500">
                  Business-led games are available to all eligible businesses; city targeting is not needed.
                </p>
              )}

              {form.ledBy === 'Platform' && form.locationScope === 'Cities' && (
                <div>
                  <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-stone-400">
                    Eligible cities (from Central Hub)
                  </p>
                  <CityMultiSelect
                    cities={cities}
                    selected={form.cities}
                    onChange={(next) => update({ cities: next })}
                    loading={citiesLoading}
                    error={citiesError}
                  />
                </div>
              )}

            </div>
          )}

          {step === 4 && (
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
                Boxes may be left empty for no-prize outcomes. Business-led games need at least one business-supplied box; businesses can activate participation even if they have not assigned a reward yet.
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
                <div className="sm:col-span-2">
                  <ImageSourceField
                    label="Reward image"
                    value={newReward.imageUrl}
                    onChange={(imageUrl) => setNewReward((current) => ({ ...current, imageUrl }))}
                    enableCrop
                  />
                </div>
                <Field label="Value">
                  <input type="number" min="0" step="0.01" value={newReward.value} onChange={(event) => setNewReward({ ...newReward, value: event.target.value })} className={inputClass} />
                </Field>
                <Field label="CTA label">
                  <input value={newReward.ctaLabel} onChange={(event) => setNewReward({ ...newReward, ctaLabel: event.target.value })} placeholder="Get Now, Visit Now…" className={inputClass} />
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
    </div>
  );

  if (variant === 'page') {
    return (
      <div className="mx-auto w-full max-w-3xl">
        {content}
        {visualSettingsOpen && (
          <GameVisualSettings
            visualConfig={form.visualConfig}
            onChange={(visualConfig) => update({ visualConfig })}
            onClose={() => setVisualSettingsOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[200] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.96, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 20 }} onClick={(event) => event.stopPropagation()} className="w-full max-w-3xl">
        {content}
      </motion.div>
      {visualSettingsOpen && (
        <GameVisualSettings
          visualConfig={form.visualConfig}
          onChange={(visualConfig) => update({ visualConfig })}
          onClose={() => setVisualSettingsOpen(false)}
        />
      )}
    </motion.div>
  );
}

export function GameVisualSettings({
  visualConfig,
  onChange,
  onClose,
}: {
  visualConfig: FormState['visualConfig'];
  onChange: (visualConfig: FormState['visualConfig']) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-visual-settings-title"
      onClick={(event) => {
        event.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-2xl space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="game-visual-settings-title" className="text-lg font-black text-stone-900">Visual settings</h2>
            <p className="mt-1 text-xs text-stone-500">Adjust the game appearance whenever you need to.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visual settings"
            className="rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Background colour">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={visualConfig.backgroundColor}
                onChange={(event) => onChange({ ...visualConfig, backgroundColor: event.target.value })}
                className="h-10 w-14 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
              />
              <input
                value={visualConfig.backgroundColor}
                onChange={(event) => onChange({ ...visualConfig, backgroundColor: event.target.value })}
                className={inputClass}
              />
            </div>
          </Field>
          <Field label="Accent colour">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={visualConfig.primaryColor}
                onChange={(event) => onChange({ ...visualConfig, primaryColor: event.target.value })}
                className="h-10 w-14 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
              />
              <input
                value={visualConfig.primaryColor}
                onChange={(event) => onChange({ ...visualConfig, primaryColor: event.target.value })}
                className={inputClass}
              />
            </div>
          </Field>
        </div>
        <ImageSourceField
          label="Background image (optional)"
          value={visualConfig.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...visualConfig, backgroundImage })}
        />
        <div
          className="flex h-40 items-center justify-center rounded-2xl border border-stone-200 text-white"
          style={{
            backgroundColor: visualConfig.backgroundColor,
            backgroundImage: visualConfig.backgroundImage ? `url(${visualConfig.backgroundImage})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div
            className="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black uppercase tracking-widest"
            style={{ backgroundColor: visualConfig.primaryColor }}
          >
            <Sparkles size={14} /> Game preview
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-black text-white hover:bg-stone-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}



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

export function CityMultiSelect({
  cities,
  selected,
  onChange,
  loading = false,
  error = false,
}: {
  cities: string[];
  selected: string[];
  onChange: (cities: string[]) => void;
  loading?: boolean;
  error?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? cities.filter((name) => name.toLowerCase().includes(normalizedQuery))
    : cities;

  const toggleCity = (name: string) => {
    onChange(
      selected.includes(name)
        ? selected.filter((value) => value !== name)
        : [...selected, name],
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-left text-sm font-bold text-stone-900 focus:border-orange-400 focus:outline-none focus:ring-4 focus:ring-orange-500/5"
      >
        <span className={selected.length ? 'text-stone-900' : 'text-stone-300'}>
          {selected.length === 0
            ? 'Select cities…'
            : `${selected.length} ${selected.length === 1 ? 'city' : 'cities'} selected`}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selected.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-orange-700"
            >
              {name}
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => toggleCity(name)}
                className="rounded-full p-0.5 hover:bg-orange-100"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
          <div className="border-b border-stone-100 p-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-300" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search cities…"
                aria-label="Search cities"
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs font-bold text-stone-900 placeholder:text-stone-300 focus:border-orange-400 focus:outline-none focus:ring-4 focus:ring-orange-500/5"
              />
            </div>
          </div>

          <div role="listbox" aria-multiselectable="true" className="max-h-56 overflow-y-auto p-1">
            {loading ? (
              <p className="px-3 py-4 text-xs font-bold text-stone-400">Loading cities…</p>
            ) : error ? (
              <p className="m-1 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700">
                Central Hub location data is unavailable. You can still save as a draft.
              </p>
            ) : cities.length === 0 ? (
              <p className="px-3 py-4 text-xs font-bold text-stone-400">No cities returned by Central Hub.</p>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-4 text-xs font-bold text-stone-400">No matching cities.</p>
            ) : (
              filtered.map((name) => {
                const isSelected = selected.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleCity(name)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                      isSelected ? 'bg-orange-50 text-orange-700' : 'text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      isSelected ? 'border-orange-400 bg-orange-500 text-white' : 'border-stone-300'
                    }`}>
                      {isSelected && <Check size={11} />}
                    </span>
                    <span className="truncate">{name}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-stone-100 px-3 py-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
              {selected.length} selected
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[10px] font-black uppercase tracking-wider text-orange-600 hover:text-orange-700"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function GameScheduleFields({
  startAt,
  endAt,
  onChange,
}: {
  startAt: string;
  endAt: string;
  onChange: (schedule: Partial<Pick<FormState, 'startAt' | 'endAt'>>) => void;
}) {
  const hasInvalidRange = Boolean(startAt && endAt && endAt <= startAt);

  return (
    <section aria-label="Game schedule" className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-orange-50 p-2 text-orange-600">
          <CalendarDays size={18} />
        </div>
        <div>
          <h4 className="text-sm font-black text-stone-900">Schedule your game</h4>
          <p className="mt-0.5 text-xs text-stone-500">
            Choose a start and end date, or leave either one unset.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <DateTimeControl
          id="game-start-at"
          label="Starts"
          value={startAt}
          defaultTime="09:00"
          maxDate={endAt.slice(0, 10) || undefined}
          helper="Leave blank to start immediately."
          onChange={(value) => onChange({ startAt: value })}
        />
        <DateTimeControl
          id="game-end-at"
          label="Ends"
          value={endAt}
          defaultTime="23:59"
          minDate={startAt.slice(0, 10) || undefined}
          helper="Leave blank for no end date."
          onChange={(value) => onChange({ endAt: value })}
        />
      </div>

      {hasInvalidRange && (
        <p role="alert" className="mt-3 text-xs font-semibold text-red-600">
          The end date and time must be after the start date and time.
        </p>
      )}
    </section>
  );
}

function DateTimeControl({
  id,
  label,
  value,
  defaultTime,
  minDate,
  maxDate,
  helper,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  defaultTime: string;
  minDate?: string;
  maxDate?: string;
  helper: string;
  onChange: (value: string) => void;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const dateValue = value.slice(0, 10);
  const timeValue = value.split('T')[1] ?? defaultTime;
  const [hourValue = '09', minuteValue = '00'] = timeValue.split(':');
  const [viewMonth, setViewMonth] = useState(() => {
    if (dateValue) {
      const [year, month] = dateValue.split('-').map(Number);
      return new Date(year, month - 1, 1);
    }
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const firstDay = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const firstDayOffset = (firstDay.getDay() + 6) % 7;
  const calendarDays = Array.from({ length: 42 }, (_, index) =>
    new Date(viewMonth.getFullYear(), viewMonth.getMonth(), index - firstDayOffset + 1),
  );
  const hourOptions = Array.from({ length: 24 }, (_, hour) => {
    const displayHour = hour % 12 || 12;
    return {
      value: String(hour).padStart(2, '0'),
      label: `${displayHour} ${hour < 12 ? 'AM' : 'PM'}`,
    };
  });
  const minuteOptions = Array.from(new Set([
    ...Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0')),
    minuteValue,
  ])).sort();

  const getDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  const selectDate = (date: Date) => {
    const nextDate = getDateKey(date);
    const nextTime = value.split('T')[1] ?? defaultTime;
    onChange(`${nextDate}T${nextTime}`);
    setCalendarOpen(false);
    setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  };

  const updateTime = (hour: string, minute: string) => {
    if (dateValue) onChange(`${dateValue}T${hour}:${minute}`);
  };

  const formattedDate = dateValue
    ? new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${dateValue}T00:00:00`))
    : '';

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={`${id}-date`} className="text-[10px] font-black uppercase tracking-wider text-stone-500">
          {label}
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[10px] font-bold text-stone-400 hover:text-stone-700"
          >
            Clear
          </button>
        )}
      </div>

      <button
        id={`${id}-date`}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={calendarOpen}
        onClick={() => setCalendarOpen((open) => !open)}
        className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-3 py-3 text-left hover:border-orange-300 focus:outline-none focus:ring-4 focus:ring-orange-500/10"
      >
        <CalendarDays size={17} className="shrink-0 text-orange-500" />
        <span className={dateValue ? 'text-sm font-bold text-stone-900' : 'text-sm font-medium text-stone-400'}>
          {formattedDate || 'Choose a date'}
        </span>
      </button>

      {calendarOpen && (
        <div
          role="dialog"
          aria-label={`${label} date picker`}
          className="relative z-20 mt-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setViewMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-black text-stone-900">
              {viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setViewMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((weekday) => (
              <span key={weekday} className="py-1 text-[10px] font-bold text-stone-400">{weekday}</span>
            ))}
            {calendarDays.map((date) => {
              const dateKey = getDateKey(date);
              const selected = dateKey === dateValue;
              const outsideMonth = date.getMonth() !== viewMonth.getMonth();
              const disabled = Boolean((minDate && dateKey < minDate) || (maxDate && dateKey > maxDate));
              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => selectDate(date)}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-25 ${
                    selected
                      ? 'bg-orange-500 text-white'
                      : outsideMonth
                        ? 'text-stone-300 hover:bg-stone-50'
                        : 'text-stone-700 hover:bg-orange-50'
                  }`}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-3">
        <label htmlFor={`${id}-time`} className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-stone-500">
          <Clock3 size={12} /> Time
        </label>
        <div className="flex items-center gap-2">
          <select
            id={`${id}-time`}
            value={hourValue}
            disabled={!dateValue}
            onChange={(event) => updateTime(event.target.value, minuteValue)}
            className={`${inputClass} disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-400`}
            aria-label={`${label} hour`}
          >
            {hourOptions.map((hour) => <option key={hour.value} value={hour.value}>{hour.label}</option>)}
          </select>
          <span className="font-bold text-stone-400">:</span>
          <select
            value={minuteValue}
            disabled={!dateValue}
            onChange={(event) => updateTime(hourValue, event.target.value)}
            className={`${inputClass} disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-400`}
            aria-label={`${label} minute`}
          >
            {minuteOptions.map((minute) => <option key={minute} value={minute}>{minute}</option>)}
          </select>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-stone-400">{dateValue ? helper : 'Choose a date to set a time.'}</p>
    </div>
  );
}

export function BusinessTargetPicker({
  scope,
  businessId,
  businessName,
  onChange,
}: {
  scope: FormState['businessTargetScope'];
  businessId: string;
  businessName: string;
  onChange: (selection: Partial<Pick<FormState, 'businessTargetScope' | 'targetBusinessId' | 'targetBusinessName'>>) => void;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const businessesQuery = useAdminBusinessDirectory({
    page,
    search,
    enabled: scope === 'Specific',
  });
  const result = businessesQuery.data;
  const businesses: any[] = Array.isArray(result)
    ? result
    : Array.isArray(result?.data) ? result.data : [];
  const totalPages = result?.meta?.totalPages ?? 1;
  const totalBusinesses = result?.meta?.total ?? businesses.length;

  const searchBusinesses = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200 p-4">
      <Field label="Business reach">
        <select
          value={scope}
          onChange={(event) => {
            const nextScope = event.target.value as FormState['businessTargetScope'];
            onChange({
              businessTargetScope: nextScope,
              targetBusinessId: '',
              targetBusinessName: '',
            });
            setPage(1);
            setSearch('');
            setSearchInput('');
          }}
          className={inputClass}
        >
          <option value="All">All businesses</option>
          <option value="Specific">Specific business</option>
        </select>
      </Field>

      {scope === 'Specific' && (
        <div className="space-y-3">
          {businessName && businessId && (
            <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-800">
              Selected: {businessName}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') searchBusinesses();
              }}
              placeholder="Search business name or email"
              aria-label="Search businesses"
              className={inputClass}
            />
            <button
              type="button"
              onClick={searchBusinesses}
              disabled={businessesQuery.isFetching}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-black text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {businessesQuery.isFetching
                ? <Loader2 size={14} className="animate-spin" />
                : <Search size={14} />}
              Search
            </button>
          </div>

          {businessesQuery.isError ? (
            <p role="alert" className="text-xs font-semibold text-red-600">
              Could not load business accounts. Try searching again.
            </p>
          ) : businessesQuery.isLoading ? (
            <div className="flex justify-center py-5">
              <Loader2 size={18} className="animate-spin text-orange-500" />
            </div>
          ) : businesses.length === 0 ? (
            <p className="rounded-xl bg-stone-50 px-3 py-4 text-center text-xs text-stone-500">
              No business accounts found.
            </p>
          ) : (
            <>
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl">
                {businesses.map((business) => (
                  <button
                    key={business.id}
                    type="button"
                    aria-pressed={businessId === business.id}
                    onClick={() => onChange({
                      businessTargetScope: 'Specific',
                      targetBusinessId: business.id,
                      targetBusinessName: business.name,
                    })}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      businessId === business.id
                        ? 'border-orange-400 bg-orange-50'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-stone-900">{business.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">
                          {business.contactEmail || business.owner?.email || 'No email'}
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-bold ${
                        business.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'
                      }`}>
                        {business.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 text-[11px] text-stone-500">
                <span>Showing {totalBusinesses === 0 ? 0 : (page - 1) * 5 + 1}–{Math.min(page * 5, totalBusinesses)} of {totalBusinesses} businesses</span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1 || businessesQuery.isFetching}
                      onClick={() => setPage((current) => current - 1)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-bold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span>{page} / {totalPages}</span>
                    <button
                      type="button"
                      disabled={page >= totalPages || businessesQuery.isFetching}
                      onClick={() => setPage((current) => current + 1)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-bold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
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
