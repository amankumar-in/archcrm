import { useQuery } from '@tanstack/react-query';
import { API_URL } from '../config';
import { activeWorkspace, api, ApiError } from './api';
import { labels } from '../labels';
import { formatDate } from './leads';

export interface ProjectRow {
  coverUrl?: string | null;
  id: string;
  number: number;
  name: string;
  clientName: string;
  siteAddress: string | null;
  status: ProjectStatus;
  startDate: string | null;
  targetDate: string | null;
  managerName: string | null;
  lastReport: string | null;
  progress: number;
  lateStages: number;
  currentStage: string | null;
  overdue: boolean;
  /** Contract less money received; null when there is no contract value or prices are hidden. */
  toCollect?: number | null;
}

/** Money gone out on the job: orders placed, labour, site expenses and warehouse stock, the same costs its margin takes. */
export const costsSoFar = (f: { purchases: number; labour: number; siteExpenses: number; warehouseStock: number }) => f.purchases + f.labour + f.siteExpenses + f.warehouseStock;

export type ProjectStatus = 'planning' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled';

export interface Stage {
  id: string;
  name: string;
  position: number;
  status: 'not_started' | 'in_progress' | 'done';
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  dependsOnId: string | null;
  progress: number;
  baselineStart: string | null;
  baselineEnd: string | null;
}

export interface Report {
  id: string;
  reportDate: string;
  stageId: string | null;
  workDone: string;
  manpower: Array<{ trade: string; count: number }>;
  materials: string | null;
  issues: string | null;
  nextPlan: string | null;
  weather: 'sunny' | 'cloudy' | 'rain' | 'heavy_rain' | 'very_hot' | null;
  delays: Array<{ reason: string; hours: number; note?: string | null }>;
  visitors: string | null;
  sharedWithClient: boolean;
  completedAt: string | null;
  byName: string | null;
  photos: string[];
}

export interface Refund { id: string; number: string; amount: number; refundedOn: string; mode: string; reference: string | null; byName: string | null }

export interface ProjectDetail {
  project: {
    id: string;
    /** The firm's custom field values (Settings > Fields). */
    custom?: Record<string, unknown> | null;
    number: number;
    name: string;
    dealId: string | null;
    leadId: string | null;
    contactId?: string | null;
    clientName: string;
    clientPhone: string | null;
    siteAddress: string | null;
    status: ProjectStatus;
    jobType: string;
    startDate: string | null;
    targetDate: string | null;
    completedOn: string | null;
    contractValue: number | null;
    managerId: string | null;
    branchId?: string | null;
    supervisorId: string | null;
    managerName: string | null;
    supervisorName: string | null;
    notes: string | null;
  };
  stages: Stage[];
  reports: Report[];
  photoCount: number;
  today: string;
  milestones: Array<{ id: string; label: string; percent: number; stageId: string | null; stageName: string | null; due: number | null; received: number; isDue: boolean; invoice: { id: string; number: string | null; status: string; kind: string } | null; /** No tax invoice bills this step yet, and no unpaid advance invoice asks for it. */ canBill: boolean; /** The invoices cover everything agreed, whichever step they name. */ billed?: boolean }>;
  milestoneTotal: number;
  coverUrl?: string | null;
  deal?: { id: string; number: number; name: string; stage: string | null; value: number | null } | null;
  lead?: { id: string; number: number; name: string } | null;
  quote?: { id: string; label: string } | null;
  received: number | null;
  /** The state everything billed on this project is supplied in; null when its address does not say. */
  placeOfSupply?: string | null;
  /** Extra work agreed since booking: received, and due now. */
  extra?: { received: number; due: number } | null;
  /** Money returned to the client, and what can be returned now. */
  refunds?: Refund[];
  refundable?: number;
  /** Every money figure for the project from the server's one source (GET /api/figures uses the same). */
  figures: ProjectFigures | null;
  canSeeMoney: boolean;
  deliveries: Array<{ id: string; receivedOn: string; challanNumber: string | null; orderId: string; orderNumber: number; vendorName: string; lines: Array<{ description: string; unit: string; quantity: number; rejected: number }> }>;
  payments: Array<{ id: string; /** Typed on the project, paid on an invoice, or an advance. */ src: 'p' | 'i' | 'a'; number?: number | null; /** Split between an invoice and what is held. */ parts?: boolean; milestoneId: string | null; amount: number; tds?: number; bankCharges?: number; depositTo?: string | null; receivedOn: string; mode: string; reference: string | null; note: string | null; byName: string | null }>;
  progress: number;
  lateStages: number;
  currentStage: string | null;
  overdue: boolean;
}

export const projectNumber = (n: number) => `P-${String(n).padStart(4, '0')}`;

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = {
  planning: 'default',
  in_progress: 'inprogress',
  on_hold: 'moved',
  completed: 'success',
  cancelled: 'removed',
};

/**
 * What a project is said to be, in one word, on every page that lists it: a running job says whether it is late, on time
 * or waiting for handover; any other job says its status.
 */
export function projectState(p: { status: string; overdue: boolean; lateStages: number; progress: number }, running = true) {
  const v = labels.projectView;
  if (p.status !== 'in_progress' || !running) return { label: labels.projects.status[p.status as ProjectStatus] ?? p.status, tone: statusAppearance[p.status] ?? 'default' };
  if (p.overdue) return { label: labels.projects.overdue, tone: 'removed' as const };
  if (p.lateStages > 0) return { label: labels.projects.late(p.lateStages), tone: 'removed' as const };
  return p.progress === 100 ? { label: v.handoverPending, tone: 'moved' as const } : { label: v.onTime, tone: 'success' as const };
}

export const photoUrl = (projectId: string, photoId: string) => `${API_URL}/api/projects/${projectId}/photos/${photoId}?ws=${activeWorkspace.get() ?? ''}`;

export function useProjectOptions() {
  return useQuery({
    queryKey: ['project-options'],
    queryFn: () => api<{ statuses: string[]; trades: string[]; templates: Array<{ key: string; label: string; stages: string[] }>; paymentModes: string[] }>('/api/projects/options'),
    staleTime: Infinity,
  });
}

/** Is a stage late: not done and past its planned end. */
export const isLate = (s: Stage, today: string) => s.status !== 'done' && Boolean(s.plannedEnd && s.plannedEnd < today);

/** Upload one photo to a project (daily report or delivery), with the fields that link it. */
export function uploadPhoto(projectId: string, fields: Record<string, string>, file: File) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/projects/${projectId}/photos`);
    xhr.withCredentials = true;
    const ws = activeWorkspace.get();
    if (ws) xhr.setRequestHeader('x-workspace-id', ws);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message: string = labels.common.errorGeneric;
      try {
        message = (JSON.parse(xhr.responseText) as { message?: string }).message ?? message;
      } catch {
        /* keep generic */
      }
      reject(new ApiError(xhr.status, 'upload_failed', message));
    };
    xhr.onerror = () => reject(new ApiError(0, 'network', labels.visits.uploadOffline));
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append('file', file);
    xhr.send(form);
  });
}


/** Money figures from the one source on the server (figures_project): the same numbers on every page and report. */
export interface ProjectFigures {
  contract: number | null;
  contractBeforeGst: number | null;
  billed: number;
  credited: number;
  received: number;
  due: number;
  overdueInvoices: number;
  toBill: number | null;
  balance: number | null;
  purchases: number;
  purchaseOrders: number;
  vendorBilled: number;
  vendorPaid: number;
  labour: number;
  siteExpenses: number;
  warehouseStock: number;
  margin: number | null;
  marginPct: number | null;
  /** Returned to the client; `received` is already less this. */
  refunded: number;
}

/** A stage's dates as they happened: the day it was finished, the day it started and is due, else the plan. The same words for the team and the client. */
export function stageDates(s: Pick<Stage, 'status' | 'plannedStart' | 'plannedEnd' | 'actualStart' | 'actualEnd'>): string {
  const pv = labels.projectView;
  if (s.status === 'done') return s.actualEnd ? pv.doneOn(formatDate(s.actualEnd)) : '';
  if (s.status === 'in_progress' && s.actualStart) return [pv.startedOn(formatDate(s.actualStart)), s.plannedEnd && pv.dueOn(formatDate(s.plannedEnd))].filter(Boolean).join(' · ');
  return s.plannedStart && s.plannedEnd ? `${formatDate(s.plannedStart)} – ${formatDate(s.plannedEnd)}` : s.plannedEnd ? formatDate(s.plannedEnd) : '';
}

/** A project as a choice in a list: its client is said only when the project is not named after them. */
export const projectChoice = (p: { name: string; clientName: string }) => (p.name === p.clientName ? p.name : `${p.name} · ${p.clientName}`);
