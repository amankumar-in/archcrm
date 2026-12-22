import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface Stage {
  id: string;
  name: string;
  position: number;
  probability: number;
  kind: 'open' | 'won' | 'lost';
  /** Days without an update before a deal in this stage is flagged red (Pipedrive rotting). */
  rottingDays?: number | null;
  /** Fields a deal needs before it can enter this stage. */
  requiredFields?: string[];
  /** People who approve a deal entering this stage. */
  approverIds?: string[];
}

export interface Pipeline {
  id: string;
  name: string;
  /** Pipedrive's Deal probability switch; off hides win chances and weighted values. */
  probabilityEnabled?: boolean;
  stages: Stage[];
}

export interface DealCard {
  branchId?: string | null;
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  id: string;
  number: number;
  name: string;
  stageId: string;
  value: number | null;
  expectedCloseDate: string | null;
  stageChangedAt: string;
  ownerId: string | null;
  ownerName: string | null;
  phone: string | null;
  leadId: string | null;
  closedAt?: string | null;
  updatedAt?: string | null;
  lostReason?: string | null;
  lostTo?: string | null;
  revisitOn?: string | null;
  createdAt?: string;
  clientName?: string | null;
  city?: string | null;
  locality?: string | null;
  source?: string | null;
  service?: string | null;
  configuration?: string | null;
  propertyType?: string | null;
  carpetArea?: number | null;
  nextTaskAt?: string | null;
  nextVisitAt?: string | null;
  tasksTotal?: number;
  tasksDone?: number;
  coverId?: string | null;
  /** The stage it is waiting for approval to enter. */
  waitingFor?: string | null;
}

export interface Deal extends DealCard {
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  pipelineId: string;
  lostReason: string | null;
  lostTo?: string | null;
  revisitOn?: string | null;
  closedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export const dealNumber = (n: number) => `D-${String(n).padStart(4, '0')}`;

/** Indian short money format: ₹85,000, ₹12.5 L, ₹1.2 Cr. */
export function inrShort(n: number | null | undefined) {
  if (n == null) return '—';
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(n % 1_00_00_000 === 0 ? 0 : 1)} Cr`;
  if (n >= 1_00_000) return `₹${(n / 1_00_000).toFixed(n % 1_00_000 === 0 ? 0 : 1)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}

export function usePipelines() {
  return useQuery({
    queryKey: ['pipelines'],
    queryFn: () => api<{ pipelines: Pipeline[]; lostReasons: Array<{ key: string; label: string }> }>('/api/pipelines'),
    staleTime: 5 * 60_000,
  });
}

/** Days since the deal entered its current stage. */
export function daysInStage(since: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 86_400_000));
}
