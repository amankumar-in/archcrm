import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { Pipeline, Stage } from './deals';
import { useSession } from '../session/SessionProvider';

/** The stages before a firm's own pipeline. */
export const EARLY = ['new', 'contacted'] as const;
export type Early = (typeof EARLY)[number];
export const isEarly = (stage: string): stage is Early => (EARLY as readonly string[]).includes(stage);

/** What moving a lead needs to know about it, from a row of the list or its page. */
export interface PathLead {
  leadId: string | null;
  dealId: string | null;
  name: string;
  /** 'new', 'attempting', 'contacted', 'not_now', 'lost', or a pipeline stage's id. */
  stage: string;
  kind: 'open' | 'won' | 'lost' | 'not_now';
  pipelineId: string | null;
  ownerId: string | null;
  value: number | null;
  expectedCloseDate: string | null;
  notes: string | null;
  dealCustom: Record<string, unknown> | null;
  waitingFor?: string | null;
}

/** One lead anywhere on the path from the first call to the booking (GET /api/lead-path). */
export interface PathRow extends PathLead {
  id: string;
  /** The set of stages it belongs to, also while it is still before them. */
  stagesId: string;
  to: string;
  /** Its number: L-0012, or D-0007 for one that never had a lead. */
  ref: string;
  job: string | null;
  stageName: string;
  quoteAccepted: boolean;
  phone: string | null;
  email: string | null;
  city: string | null;
  locality: string | null;
  source: string | null;
  service: string | null;
  configuration: string | null;
  propertyType: string | null;
  budget: string | null;
  requirements: string | null;
  priority: string | null;
  ownerName: string | null;
  branchId: string | null;
  createdAt: string;
  updatedAt: string | null;
  stageChangedAt: string | null;
  closedAt: string | null;
  custom: Record<string, unknown> | null;
  lostReason: string | null;
  lostTo: string | null;
  /** The day to get back in touch, on hold or lost. */
  backOn: string | null;
  nextAt: string | null;
  /** The last site visit that was done. */
  lastVisitAt: string | null;
  nextKind: 'followUp' | 'task' | 'visit' | null;
  responseLate: boolean;
}

export interface LeadPath {
  leads: PathRow[];
  early: Array<{ key: Early; name: string }>;
  pipelines: Pipeline[];
}

export function useLeadPath(q = '') {
  // A role that sees neither leads nor deals is not asked for them (a supervisor adding a task got a refusal).
  const { can } = useSession();
  return useQuery({ enabled: can('leads.view') || can('deals.view'), queryKey: ['lead-path', q], queryFn: () => api<LeadPath>(`/api/lead-path${q ? `?q=${encodeURIComponent(q)}` : ''}`), placeholderData: keepPreviousData });
}

export const stagesOf = (pipelines: Pipeline[], id: string | null): Stage[] => (pipelines.find((p) => p.id === id) ?? pipelines[0])?.stages ?? [];

/** Every screen that shows where a lead stands reads it again after a move. */
export const refreshLeads = (client: QueryClient) =>
  Promise.all(['lead-path', 'lead', 'leads', 'deal', 'deals', 'contact', 'contacts', 'dashboard', 'journey', 'menu-counts', 'task-board', 'tasks', 'calendar'].map((k) => client.invalidateQueries({ queryKey: [k] })));
