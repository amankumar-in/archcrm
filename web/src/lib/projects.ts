import { useQuery } from '@tanstack/react-query';
import { API_URL } from '../config';
import { activeWorkspace, api } from './api';

export interface ProjectRow {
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
}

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
  byName: string | null;
  photos: string[];
}

export interface ProjectDetail {
  project: {
    id: string;
    number: number;
    name: string;
    dealId: string | null;
    leadId: string | null;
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
    supervisorId: string | null;
    managerName: string | null;
    supervisorName: string | null;
    notes: string | null;
  };
  stages: Stage[];
  reports: Report[];
  photoCount: number;
  today: string;
  milestones: Array<{ id: string; label: string; percent: number; stageId: string | null; stageName: string | null; due: number | null; received: number; isDue: boolean }>;
  milestoneTotal: number;
  received: number | null;
  canSeeMoney: boolean;
  payments: Array<{ id: string; milestoneId: string | null; amount: number; receivedOn: string; mode: string; reference: string | null; note: string | null; byName: string | null }>;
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

export const photoUrl = (projectId: string, photoId: string) => `${API_URL}/api/projects/${projectId}/photos/${photoId}?ws=${activeWorkspace.get() ?? ''}`;

export function useProjectOptions() {
  return useQuery({
    queryKey: ['project-options'],
    queryFn: () => api<{ statuses: string[]; trades: string[]; templates: Array<{ key: string; label: string }>; paymentModes: string[] }>('/api/projects/options'),
    staleTime: Infinity,
  });
}

/** Is a stage late: not done and past its planned end. */
export const isLate = (s: Stage, today: string) => s.status !== 'done' && Boolean(s.plannedEnd && s.plannedEnd < today);
