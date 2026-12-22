import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface CaptureKind {
  key: string;
  label: string;
  group: 'ads' | 'website' | 'marketplace' | 'other';
  leadSource: string;
  connect: 'meta' | 'google' | 'form' | 'api' | 'indiamart' | 'webhook' | 'email';
  api: string;
  alsoEmail?: boolean;
  alsoWebhook?: boolean;
  single?: boolean;
}

export type SourceStatus = 'receiving' | 'waiting' | 'attention' | 'paused' | 'not_connected' | 'unavailable';

export interface LeadSourceLinks {
  webhookUrl: string | null;
  formUrl: string | null;
  formPostUrl: string | null;
  apiUrl: string | null;
  emailAddress: string | null;
}

export interface FormSettings {
  title?: string;
  intro?: string | null;
  fields?: string[];
  submitLabel?: string;
  thankYou?: string;
  consent?: string | null;
  offers?: string | null;
  redirectUrl?: string | null;
  /** Form builder questions: the firm's lead fields or free questions, by step, optionally conditional. */
  questions?: FormQuestion[];
  stepTitles?: string[];
  /** A landing page around the form. */
  page?: { enabled: boolean; headline?: string | null; subheadline?: string | null; points?: string[]; photoIds?: string[]; showWhatsApp?: boolean };
}

export interface FormQuestion {
  id: string;
  source: 'custom' | 'question';
  key?: string | null;
  label: string;
  type: 'text' | 'long_text' | 'number' | 'date' | 'select' | 'checkbox';
  options: string[];
  required: boolean;
  step: number;
  showIf?: { id: string; value: string } | null;
}

export interface LeadSource {
  id: string;
  kind: string;
  name: string;
  token: string;
  keyHint: string | null;
  paused: boolean;
  config: FormSettings & { hasPullKey?: boolean; lastPulledAt?: number };
  leadCount: number;
  lastLeadAt: string | null;
  lastEventAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  createdAt: string;
  status: SourceStatus;
  links: LeadSourceLinks;
}

export interface CaptureEvent {
  id: string;
  outcome: string;
  summary: string | null;
  message: string | null;
  receivedAt: string;
  leadId: string | null;
  leadNumber: number | null;
}

export interface MetaState {
  connected: boolean;
  userName: string | null;
  tokenExpiresAt: string | null;
  pages: Array<{ id: string; pageId: string; pageName: string; subscribed: boolean; lastError: string | null; messages: boolean; instagramName: string | null }>;
}

export interface LeadSourceDetail {
  source: LeadSource;
  kind: CaptureKind;
  googleKey: string | null;
  events: CaptureEvent[];
  meta: MetaState | null;
  metaAvailable: boolean;
}

export interface LeadSourcesResponse {
  kinds: CaptureKind[];
  sources: LeadSource[];
  metaAvailable: boolean;
  emailAvailable: boolean;
  hasAssignmentRules: boolean;
}

export interface AssignmentRule {
  id?: string;
  name: string;
  active: boolean;
  sources: string[];
  cities: string[];
  services: string[];
  method: 'round_robin' | 'single';
  userIds: string[];
}

export const formFieldKeys = ['email', 'city', 'locality', 'service', 'propertyType', 'configuration', 'budget', 'message'] as const;

export const statusAppearance: Record<SourceStatus, 'success' | 'default' | 'removed' | 'inprogress' | 'moved'> = {
  receiving: 'success',
  waiting: 'inprogress',
  attention: 'removed',
  paused: 'default',
  not_connected: 'moved',
  unavailable: 'default',
};

export function useLeadSources() {
  return useQuery({ queryKey: ['lead-sources'], queryFn: () => api<LeadSourcesResponse>('/api/lead-sources') });
}

export function useLeadSource(id: string) {
  return useQuery({ queryKey: ['lead-source', id], queryFn: () => api<LeadSourceDetail>(`/api/lead-sources/${id}`) });
}
