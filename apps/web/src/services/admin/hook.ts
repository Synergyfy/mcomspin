import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api';

/* ─── Keys ─── */

export const adminKeys = {
  dashboard: ['admin', 'dashboard'] as const,
  businesses: {
    all: ['admin', 'businesses'] as const,
    detail: (id: string) => ['admin', 'businesses', id] as const,
  },
  customers: {
    all: ['admin', 'customers'] as const,
    detail: (id: string) => ['admin', 'customers', id] as const,
  },
  campaigns: {
    all: ['admin', 'campaigns'] as const,
    detail: (id: string) => ['admin', 'campaigns', id] as const,
  },
  analytics: ['admin', 'analytics'] as const,
  games: ['admin', 'games'] as const,
  gameDetail: (id: string) => ['admin', 'games', 'detail', id] as const,
  gameCities: ['admin', 'games', 'cities'] as const,
  rewards: {
    all: ['admin', 'rewards'] as const,
    detail: (id: string) => ['admin', 'rewards', id] as const,
  },
  redemptions: ['admin', 'redemptions'] as const,
  partners: ['admin', 'partners'] as const,
  settings: ['admin', 'settings'] as const,
  rotators: {
    all: ['admin', 'rotators'] as const,
    analytics: (id: string) => ['admin', 'rotators', id, 'analytics'] as const,
  },
  qlinks: ['admin', 'qlinks'] as const,
};

/* ─── Dashboard ─── */

export function useAdminDashboard() {
  return useQuery({
    queryKey: adminKeys.dashboard,
    queryFn: () =>
      api.get('/admin/dashboard').then((r) => r.data.data ?? r.data),
  });
}

/* ─── Businesses ─── */

export function useAdminBusinesses() {
  return useQuery({
    queryKey: adminKeys.businesses.all,
    queryFn: () =>
      api.get('/admin/businesses').then((r) => r.data.data ?? r.data),
  });
}

export function useAdminBusinessDirectory({
  page,
  search,
  enabled,
}: {
  page: number;
  search: string;
  enabled: boolean;
}) {
  return useQuery({
    queryKey: [...adminKeys.businesses.all, 'directory', page, search],
    queryFn: async () => {
      const response = await api
        .get('/admin/businesses', {
          params: { page, limit: 5, ...(search ? { search } : {}) },
        });
      const body = response.data?.data ?? response.data;
      return Array.isArray(body)
        ? { data: body, meta: response.data?.meta }
        : body;
    },
    enabled,
  });
}

export function useAdminBusiness(id: string) {
  return useQuery({
    queryKey: adminKeys.businesses.detail(id),
    queryFn: () =>
      api.get(`/admin/businesses/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useUpdateAdminBusiness() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/businesses/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.businesses.all });
    },
  });
}

/* ─── Customers ─── */

export function useAdminCustomers() {
  return useQuery({
    queryKey: adminKeys.customers.all,
    queryFn: () =>
      api.get('/admin/customers').then((r) => r.data.data ?? r.data),
  });
}

export function useAdminCustomer(id: string) {
  return useQuery({
    queryKey: adminKeys.customers.detail(id),
    queryFn: () =>
      api.get(`/admin/customers/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useUpdateAdminCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/customers/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.customers.all });
    },
  });
}

/* ─── Campaigns ─── */

export function useAdminCampaigns() {
  return useQuery({
    queryKey: adminKeys.campaigns.all,
    queryFn: () =>
      api.get('/admin/campaigns').then((r) => r.data.data ?? r.data),
  });
}

export function useAdminCampaign(id: string) {
  return useQuery({
    queryKey: adminKeys.campaigns.detail(id),
    queryFn: () =>
      api.get(`/admin/campaigns/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useCreateAdminCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/campaigns', payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.campaigns.all });
    },
  });
}

export function useUpdateAdminCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/campaigns/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.campaigns.all });
    },
  });
}

export function useDeleteAdminCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/admin/campaigns/${id}`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.campaigns.all });
    },
  });
}

/* ─── Analytics ─── */

export function useAdminAnalytics(params?: {
  period?: string;
  from?: string;
  to?: string;
}) {
  return useQuery({
    queryKey: [...adminKeys.analytics, params ?? {}],
    queryFn: () =>
      api.get('/admin/analytics', { params }).then((r) => r.data.data ?? r.data),
  });
}

/* ─── Games ─── */

export function useAdminGames(params?: {
  search?: string;
  status?: string;
  ledBy?: string;
  type?: string;
}) {
  return useQuery({
    queryKey: [...adminKeys.games, params ?? {}],
    queryFn: () =>
      api
        .get('/admin/games', { params })
        .then((r) => r.data.data ?? r.data),
  });
}

export function useAdminGame(id: string) {
  return useQuery({
    queryKey: adminKeys.gameDetail(id),
    queryFn: () =>
      api.get(`/admin/games/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useAdminGameCities() {
  return useQuery({
    queryKey: adminKeys.gameCities,
    queryFn: () =>
      api.get('/admin/games/locations/cities').then((r) => r.data.data ?? r.data),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateAdminGame() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/games', payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.games });
    },
  });
}

export function useUpdateAdminGame() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/games/${id}`, payload).then((r) => r.data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.games });
      queryClient.invalidateQueries({
        queryKey: adminKeys.gameDetail(variables.id),
      });
    },
  });
}

export function useUpdateAdminGameStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/admin/games/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.games });
    },
  });
}

/* ─── Rewards ─── */

export function useAdminRewards(params?: { page?: number; limit?: number; search?: string }) {
  return useQuery({
    queryKey: [...adminKeys.rewards.all, params],
    queryFn: () => api.get('/admin/rewards', { params }).then((r) => r.data.data ?? r.data),
  });
}

export function useAdminReward(id: string) {
  return useQuery({
    queryKey: adminKeys.rewards.detail(id),
    queryFn: () =>
      api.get(`/admin/rewards/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useCreateAdminReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/rewards', payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.rewards.all });
    },
  });
}

export function useUpdateAdminReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/rewards/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.rewards.all });
    },
  });
}

export function useDeleteAdminReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/admin/rewards/${id}`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.rewards.all });
    },
  });
}

/* ─── Redemptions ─── */

export function useAdminRedemptions() {
  return useQuery({
    queryKey: adminKeys.redemptions,
    queryFn: () =>
      api.get('/admin/redemptions').then((r) => r.data.data ?? r.data),
  });
}

export function useUpdateAdminRedemption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/redemptions/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.redemptions });
    },
  });
}

/* ─── Partners ─── */

export function useAdminPartners(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.partners,
    queryFn: () =>
      api.get('/admin/partners').then((r) => r.data.data ?? r.data),
    ...options,
  });
}

export function useCreateAdminPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/partners', payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.partners });
    },
  });
}

export function useUpdateAdminPartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/partners/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.partners });
    },
  });
}

/* ─── MCOMLinks Rotators / QLinks ─── */

export function useAdminRotators() {
  return useQuery({
    queryKey: adminKeys.rotators.all,
    queryFn: () =>
      api.get('/admin/mall/rotators', { params: { limit: 100 } }).then((r) => r.data.data ?? r.data),
  });
}

export function useAdminRotatorAnalytics(id?: string) {
  return useQuery({
    queryKey: adminKeys.rotators.analytics(id ?? ''),
    queryFn: () =>
      api.get(`/admin/mall/rotators/${id}/analytics`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function useCreateAdminRotator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/mall/rotators', payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.rotators.all });
    },
  });
}

export function useUpdateAdminRotator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, unknown>) =>
      api.put(`/admin/mall/rotators/${id}`, payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.rotators.all });
    },
  });
}

export function useAdminQlinks() {
  return useQuery({
    queryKey: adminKeys.qlinks,
    queryFn: () =>
      api.get('/admin/mall/qlinks', { params: { limit: 100 } }).then((r) => r.data.data ?? r.data),
  });
}

export function useCreateAdminQlink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/admin/mall/qlinks', payload).then((r) => r.data.data ?? r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.qlinks });
    },
  });
}

/* ─── Settings ─── */
export function useAdminSettings() {
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: () =>
      api.get('/admin/settings').then((r) => r.data.data ?? r.data),
  });
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.put('/admin/settings', payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings });
    },
  });
}
