'use client';

import { useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Eye, EyeOff, Gift, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { ImageSourceField } from '@/components/image-source-field';
import {
  useAdminRewards,
  useCreateAdminReward,
  useDeleteAdminReward,
  useUpdateAdminReward,
} from '@/services/admin';

const PAGE_SIZE = 12;

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.error?.message ??
  error?.response?.data?.message ??
  error?.message ??
  fallback;

export function AdminRewardLibrary() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({
    name: '',
    value: '',
    imageUrl: '',
    ctaLabel: '',
    affiliateLink: '',
    description: '',
  });

  const rewardsQuery = useAdminRewards({
    page,
    limit: PAGE_SIZE,
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const createReward = useCreateAdminReward();
  const updateReward = useUpdateAdminReward();
  const deleteReward = useDeleteAdminReward();
  const result = rewardsQuery.data as any;
  const rewards: any[] = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
      ? result.data
      : Array.isArray(result?.items)
        ? result.items
        : [];
  const total = result?.meta?.total ?? rewards.length;
  const totalPages = result?.meta?.totalPages ?? Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isMutating = createReward.isPending || updateReward.isPending || deleteReward.isPending;

  const resetForm = () => {
    setForm({ name: '', value: '', imageUrl: '', ctaLabel: '', affiliateLink: '', description: '' });
    setErrorMessage('');
  };

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3000);
  };

  const submitReward = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    if (!form.name.trim()) {
      setErrorMessage('Reward name is required.');
      return;
    }

    createReward.mutate(
      {
        name: form.name.trim(),
        type: 'Discount',
        value: form.value || '0',
        imageUrl: form.imageUrl.trim() || undefined,
        ctaLabel: form.ctaLabel.trim() || undefined,
        affiliateLink: form.affiliateLink.trim() || undefined,
        description: form.description.trim() || undefined,
        isActive: true,
      },
      {
        onSuccess: () => {
          setIsModalOpen(false);
          resetForm();
          setPage(1);
          notify('Reward created successfully.');
        },
        onError: (error) => setErrorMessage(getErrorMessage(error, 'Could not create reward.')),
      },
    );
  };

  const toggleActive = (reward: any) => {
    setErrorMessage('');
    updateReward.mutate(
      { id: reward.id, isActive: reward.isActive === false },
      {
        onSuccess: () => notify(reward.isActive === false ? 'Reward activated.' : 'Reward paused.'),
        onError: (error) => setErrorMessage(getErrorMessage(error, 'Could not update reward status.')),
      },
    );
  };

  const removeReward = (reward: any) => {
    if (!window.confirm(`Delete "${reward.name}"?`)) return;
    setErrorMessage('');
    deleteReward.mutate(reward.id, {
      onSuccess: () => notify('Reward deleted.'),
      onError: (error) => setErrorMessage(getErrorMessage(error, 'Could not delete reward.')),
    });
  };

  return (
    <section className="space-y-6 pb-12">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-orange-600">Platform Inventory</p>
          <h1 className="mt-1 text-3xl font-bold text-stone-900">Reward Library</h1>
          <p className="mt-1 max-w-xl text-sm text-stone-500">
            Create and manage platform rewards, then assign them to game boxes in Gamification Control.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white hover:bg-orange-600"
        >
          <Plus size={16} /> Add Reward
        </button>
      </header>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={16} />
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search rewards by name..."
          aria-label="Search rewards by name"
          className="w-full rounded-xl border border-stone-200 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-orange-400"
        />
      </div>

      {errorMessage && !isModalOpen && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      {rewardsQuery.isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-orange-500" /></div>
      ) : rewardsQuery.isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
          <p>Unable to load platform rewards.</p>
          <button type="button" onClick={() => void rewardsQuery.refetch()} className="mt-3 font-bold underline">
            Retry
          </button>
        </div>
      ) : rewards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-16 text-center">
          <Gift className="mx-auto mb-3 text-stone-300" size={32} />
          <p className="font-bold text-stone-800">No rewards found</p>
          <p className="mt-1 text-sm text-stone-500">Add a reward to start building your platform library.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rewards.map((reward) => {
            const isActive = reward.isActive !== false;
            return (
              <article key={reward.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                {reward.imageUrl ? (
                  <div className="relative h-44 bg-stone-100">
                    <Image src={reward.imageUrl} alt={reward.name} fill unoptimized className="object-cover" />
                  </div>
                ) : (
                  <div className="flex h-44 items-center justify-center bg-stone-50 text-stone-300">
                    <Gift size={36} />
                  </div>
                )}
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-bold text-stone-900">{reward.name}</h2>
                      <p className="mt-1 line-clamp-2 min-h-10 text-sm text-stone-500">
                        {reward.description || 'No description'}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'
                    }`}>
                      {isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-stone-100 pt-4">
                    <span className="text-sm font-bold text-stone-700">
                      £{Number(reward.value ?? 0).toFixed(2)} {reward.currency || 'GBP'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${isActive ? 'Pause' : 'Activate'} ${reward.name}`}
                        title={isActive ? 'Pause reward' : 'Activate reward'}
                        disabled={isMutating}
                        onClick={() => toggleActive(reward)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
                      >
                        {isActive ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${reward.name}`}
                        title="Delete reward"
                        disabled={isMutating}
                        onClick={() => removeReward(reward)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-stone-500">
          <span>{total} rewards</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="rounded-lg border border-stone-200 px-3 py-2 font-semibold disabled:opacity-40">
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="rounded-lg border border-stone-200 px-3 py-2 font-semibold disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-220 flex items-center justify-center bg-stone-900/60 p-4">
          <form onSubmit={submitReward} className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-stone-900">Add platform reward</h2>
                <p className="mt-1 text-sm text-stone-500">Add an asset to the Admin Reward Library.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close dialog" className="text-2xl leading-none text-stone-400 hover:text-stone-700">
                ×
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-stone-500">Reward name *</span>
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm" />
            </label>

            <ImageSourceField
              label="Reward image"
              value={form.imageUrl}
              onChange={(imageUrl) => setForm((current) => ({ ...current, imageUrl }))}
              enableCrop
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wide text-stone-500">Value</span>
                <input type="number" min="0" step="0.01" value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm" />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wide text-stone-500">CTA label</span>
                <input value={form.ctaLabel} onChange={(event) => setForm({ ...form, ctaLabel: event.target.value })} placeholder="Get Now" maxLength={40} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm" />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-stone-500">Redemption/action link</span>
              <input type="url" value={form.affiliateLink} onChange={(event) => setForm({ ...form, affiliateLink: event.target.value })} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm" />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-stone-500">Description</span>
              <textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="w-full resize-y rounded-xl border border-stone-200 px-3 py-2.5 text-sm" />
            </label>

            {errorMessage && <p role="alert" className="text-sm font-semibold text-red-600">{errorMessage}</p>}
            <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
              <button type="button" onClick={() => setIsModalOpen(false)} disabled={createReward.isPending} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-bold text-stone-600 disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={createReward.isPending} className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {createReward.isPending ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
                {createReward.isPending ? 'Creating…' : 'Create reward'}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 right-6 z-240 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xl">
          {toast}
        </div>
      )}
    </section>
  );
}
