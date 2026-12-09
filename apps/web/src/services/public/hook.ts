import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../api';

export const publicKeys = {
  games: ['public', 'games'] as const,
  campaigns: {
    all: ['public', 'campaigns'] as const,
    detail: (id: string) => ['public', 'campaigns', id] as const,
  },
  businesses: ['public', 'businesses'] as const,
  rotator: (code: string) => ['public', 'rotator', code] as const,
};

export interface PublicBusinessSummary {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  shortDescription?: string | null;
  isOpen: boolean;
  _count: { promotions: number };
}

export interface PublicBusinessList {
  data: PublicBusinessSummary[];
  meta: PublicPageMeta;
}

export interface PublicGameSummary {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  type: string;
  ledBy: 'Platform' | 'Business';
  imageUrl?: string | null;
  visualConfig?: {
    primaryColor?: string;
    backgroundColor?: string;
    backgroundImage?: string;
  } | null;
  boxCount: number;
  boxes: Array<{ id: string; order: number; label: string }>;
  businesses: Array<{ id: string; name: string; cities: string[] }>;
}

export interface PublicPageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicPage<T> {
  data: T[];
  meta: PublicPageMeta;
}

function parsePublicPage<T>(body: unknown): PublicPage<T> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Unexpected public list response');
  }

  const response = body as { data?: unknown; meta?: unknown };
  if (
    !Array.isArray(response.data) ||
    !response.meta ||
    typeof response.meta !== 'object' ||
    typeof (response.meta as { total?: unknown }).total !== 'number'
  ) {
    throw new Error('Unexpected public list response');
  }

  return {
    data: response.data as T[],
    meta: response.meta as PublicPageMeta,
  };
}

export interface RotatorBusiness {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
}

export interface RotatorItem {
  id: string;
  kind: 'promotion' | 'product' | 'service' | 'unknown';
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  ctaLabel: string;
  destinationUrl?: string | null;
  price?: number | null;
  currency?: string;
  discount?: { type?: string | null; value?: number | null } | null;
  business?: RotatorBusiness | null;
  businessId?: string | null;
}

export interface RotatorResponse {
  qlink: { id: string; code: string; label?: string | null; business?: { id: string; name: string } };
  campaign: { id: string; name: string; description?: string | null; imageUrl?: string | null };
  rotator: {
    id: string;
    name: string;
    type: string;
    config: { mode: 'sequential' | 'random'; autoAdvance: boolean; intervalMs: number; theme?: string | null };
  };
  items: RotatorItem[];
}

export function usePublicCampaigns(params?: { page?: number; limit?: number; boroughId?: string }) {
  return useQuery({
    queryKey: [...publicKeys.campaigns.all, params],
    queryFn: async () => {
      const response = await api.get('/campaigns', { params });
      return parsePublicPage(response.data);
    },
  });
}

export function usePublicGames() {
  return useQuery<PublicGameSummary[]>({
    queryKey: publicKeys.games,
    queryFn: () =>
      api.get('/games').then((response) => response.data.data ?? response.data),
  });
}

export function usePublicCampaign(id?: string) {
  return useQuery({
    queryKey: publicKeys.campaigns.detail(id ?? ''),
    queryFn: () => api.get(`/campaigns/${id}`).then((r) => r.data.data ?? r.data),
    enabled: !!id,
  });
}

export function usePublicBusinesses(params?: { page?: number; limit?: number; boroughId?: string; category?: string }) {
  return useQuery<PublicBusinessList>({
    queryKey: [...publicKeys.businesses, params],
    queryFn: async () => {
      const response = await api.get('/businesses', { params });
      return parsePublicPage<PublicBusinessSummary>(response.data);
    },
  });
}

export function usePublicRotator(code?: string, campaignId?: string) {
  return useQuery({
    queryKey: [...publicKeys.rotator(code ?? ''), campaignId ?? null],
    queryFn: () =>
      api
        .get<{ data: RotatorResponse }>(`/rotators/${code}`, { params: campaignId ? { campaignId } : undefined })
        .then((r) => r.data.data ?? r.data),
    enabled: !!code,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
}

export interface TrackRotatorEventPayload {
  eventType: 'Impression' | 'Click' | 'Lead' | 'Sale';
  itemId?: string;
  campaignId?: string;
  sessionId?: string;
  customerId?: string;
  value?: number;
  metadata?: Record<string, unknown>;
}

export function useTrackRotatorEvent() {
  return useMutation({
    mutationFn: ({ code, ...payload }: TrackRotatorEventPayload & { code: string }) =>
      api
        .post<{ data: { ok: boolean; eventId: string; destinationUrl?: string | null } }>(
          `/rotators/${code}/events`,
          payload,
        )
        .then((r) => r.data.data ?? r.data),
  });
}

export interface RotatorLeadPayload {
  itemId?: string;
  campaignId?: string;
  sessionId?: string;
  customerId?: string;
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}

export function useTrackRotatorLead() {
  return useMutation({
    mutationFn: ({ code, ...payload }: RotatorLeadPayload & { code: string }) =>
      api
        .post<{ data: { ok: boolean; leadId: string } }>(`/rotators/${code}/leads`, payload)
        .then((r) => r.data.data ?? r.data),
  });
}
