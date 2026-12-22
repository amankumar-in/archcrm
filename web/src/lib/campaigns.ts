import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from './api';

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';
export type CampaignChannel = 'whatsapp' | 'email' | 'sms';
export type CampaignField = 'first_name' | 'name' | 'city' | 'service' | 'owner' | 'organization';
export type FollowUpGroup = 'delivered' | 'read' | 'replied' | 'read_no_reply' | 'not_delivered';
export type PeopleGroup = 'all' | 'waiting' | 'sent' | 'delivered' | 'read' | 'replied' | 'read_no_reply' | 'failed' | 'skipped';

export interface Audience {
  who: 'leads' | 'contacts' | 'both';
  leadIds?: string[];
  contactIds?: string[];
  statuses?: string[];
  sources?: string[];
  services?: string[];
  cities?: string[];
  owners?: string[];
  tagIds?: string[];
  addedFrom?: string | null;
  addedTo?: string | null;
  from?: { campaignId: string; group: FollowUpGroup } | null;
  skipRecentDays?: number | null;
}
export interface Param {
  kind: 'field' | 'text';
  value: string;
  fallback?: string | null;
}
export interface Counts {
  total: number;
  waiting: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  failed: number;
  skipped: number;
}
export type LeftOut = Partial<Record<'no_address' | 'duplicate' | 'opted_out' | 'recent' | 'missing_detail', number>>;
export interface Campaign {
  id: string;
  name: string;
  channel: CampaignChannel;
  status: CampaignStatus;
  audience: Audience;
  content: { template?: { name: string; language: string; body: string; category: string; params: Param[]; imageKey?: string | null } | null };
  scheduledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  resumeAt: string | null;
  note: string | null;
  leftOut: LeftOut;
  createdAt: string;
}
export type CampaignRow = Pick<Campaign, 'id' | 'name' | 'channel' | 'status' | 'scheduledAt' | 'startedAt' | 'finishedAt' | 'createdAt' | 'note'> & { by: string | null; counts: Counts };
export interface CampaignDetail {
  campaign: Campaign;
  counts: Counts;
  reasons: Array<{ status: 'failed' | 'skipped'; reason: string | null; detail: string | null; count: number }>;
  by: string | null;
  sentByName: string | null;
  deals: { opened: number; won: number; value: number } | null;
}
export interface CampaignTemplate {
  name: string;
  language: string;
  category: string;
  body: string;
  params: number;
  image: boolean;
  headerText: string | null;
  footer: string | null;
  buttons: string[];
  unsupported: boolean;
}
export interface CampaignOptions {
  connected: boolean;
  from: string | null;
  templates: CampaignTemplate[];
  templatesError: string | null;
  dailyLimit: number | null;
  tags: Array<{ id: string; name: string }>;
  cities: string[];
}
export interface AudienceCount {
  count: number;
  matched: number;
  leftOut: LeftOut;
  sample: Array<{ name: string; address: string; params: string[] }>;
  days: number;
  limit: number | null;
}
export interface CampaignPerson {
  id: string;
  name: string;
  address: string;
  leadId: string | null;
  contactId: string | null;
  status: 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';
  reason: string | null;
  detail: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  repliedAt: string | null;
}

/** Looks again every few seconds while something is going out. */
const LIVE = 5000;
export const useCampaigns = () =>
  useQuery({ queryKey: ['campaigns'], queryFn: () => api<{ campaigns: CampaignRow[] }>('/api/campaigns'), refetchInterval: (q) => (q.state.data?.campaigns.some((c) => c.status === 'sending') ? LIVE : false) });
export const useCampaign = (id: string | undefined) =>
  useQuery({ queryKey: ['campaigns', id], enabled: Boolean(id), queryFn: () => api<CampaignDetail>(`/api/campaigns/${id}`), refetchInterval: (q) => (q.state.data?.campaign.status === 'sending' ? LIVE : false) });
export const useCampaignOptions = () => useQuery({ queryKey: ['campaign-options'], queryFn: () => api<CampaignOptions>('/api/campaigns/options') });
export const useAudienceCount = (audience: Audience, params: Param[], enabled: boolean) =>
  useQuery({
    queryKey: ['campaign-audience', audience, params],
    enabled,
    queryFn: () => api<AudienceCount>('/api/campaigns/audience', { method: 'POST', json: { audience, params }, quiet: true }),
    placeholderData: keepPreviousData,
  });

export interface MarketingChoice {
  channel: CampaignChannel;
  address: string;
  optedOut: boolean;
  source: 'reply' | 'provider' | 'person' | null;
  at: string | null;
  by: string | null;
}

/** The message with its blanks filled. A blank without a value shows what it is for. */
export const fillBlanks = (body: string, values: string[], name: (i: number) => string) => body.replace(/\{\{(\d+)\}\}/g, (_m, i) => values[Number(i) - 1] || `[${name(Number(i))}]`);
