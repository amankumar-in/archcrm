export interface BoardStatus {
  id: string;
  name: string;
  category: 'todo' | 'doing' | 'done';
  position: number;
  wipLimit?: number | null;
}

export interface BoardLabel {
  id: string;
  name: string;
  color: string;
  /** A kind of task has a picture: a phone for a call. */
  icon?: TaskIcon | null;
}
export type TaskIcon = 'call' | 'meeting' | 'discussion' | 'visit' | 'reminder' | 'purchase' | 'money' | 'design';

export interface BoardTask {
  id: string;
  /** Tasks, and snags and RFIs from projects shown as the same kind of work. */
  kind?: 'task' | 'snag' | 'rfi' | 'claim' | 'followup';
  /** The planned follow-up of a lead in the pipeline. */
  call?: boolean | null;
  /** A call to a lead (kind 'followup'). */
  phone?: string | null;
  number: number | null;
  title: string;
  statusId: string;
  status: 'open' | 'done';
  position: number;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  dueAt: string | null;
  labels: string[];
  assignedTo: string | null;
  assignedName: string | null;
  projectId: string | null;
  projectName: string | null;
  /** Set when the task is about a drawing or document (a client asked for changes, or approved it). */
  documentId?: string | null;
  leadId: string | null;
  leadName: string | null;
  dealId: string | null;
  dealName: string | null;
  contactId?: string | null;
  contactName?: string | null;
  completedAt: string | null;
  checkTotal: number;
  checkDone: number;
  comments: number;
  attachments: number;
  flagged?: boolean;
  /** Waiting for another task that is still open. */
  blocked?: boolean;
  recurring?: boolean;
  coverId?: string | null;
  location?: string | null;
  assignedImage?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BoardData {
  statuses: BoardStatus[];
  labels: BoardLabel[];
  tasks: BoardTask[];
  /** Set inside one project, where a card does not repeat the project's name. */
  oneProject?: boolean;
}

export interface TaskDetail {
  task: {
    id: string;
    number: number | null;
    title: string;
    notes: string | null;
    statusId: string | null;
    status: 'open' | 'done';
    priority: BoardTask['priority'];
    location?: string | null;
    dueAt: string | null;
    labels: string[];
    assignedTo: string | null;
    projectId: string | null;
    leadId: string | null;
    dealId: string | null;
    contactId?: string | null;
    watchers: string[];
    createdAt: string;
    parentId?: string | null;
    blockedBy?: string[];
    recurrence?: TaskRepeat | null;
    remindBefore?: number | null;
  };
  checklist: Array<{ id: string; text: string; done: boolean; position: number }>;
  comments: Array<{ id: string; body: string; mentions: string[]; createdAt: string; createdBy: string | null; authorName: string | null }>;
  attachments: Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: string }>;
  activity: Array<{ id: string; body: string; createdAt: string; byName: string | null }>;
  leadName: string | null;
  dealName: string | null;
  projectName: string | null;
  contactName?: string | null;
  reporterName: string | null;
  /** Subtasks (their own person, due date and status), and the parent when this is a subtask. */
  blockers?: TaskDep[];
  blocks?: TaskDep[];
  subtasks?: Array<{ id: string; number: number | null; title: string; status: 'open' | 'done'; dueAt: string | null; assignedTo: string | null; assigneeName: string | null }>;
  parent?: { id: string; number: number | null; title: string } | null;
}

export const taskKey = (n: number | null) => (n ? `T-${n}` : '');
export const isOverdueTask = (t: { dueAt: string | null; status: string }) => t.status === 'open' && Boolean(t.dueAt && new Date(t.dueAt).getTime() < Date.now());

/** The key shown on a card: T-12 for a task, S-3 for a snag, RFI-2 for an RFI. */
export const workKey = (x: { kind?: BoardTask['kind']; number: number | null }) => (x.kind === 'followup' ? `L-${String(x.number).padStart(4, '0')}` : x.kind === 'snag' ? `S-${x.number}` : x.kind === 'rfi' ? `RFI-${x.number}` : x.kind === 'claim' ? `W-${x.number}` : taskKey(x.number));
/** Where a snag or RFI opens: its project's Snags or RFIs tab. */
/** A call to a lead opens the lead's call form. */
export const workHref = (x: { kind?: BoardTask['kind']; projectId: string | null; leadId?: string | null }) => (x.kind === 'followup' ? `/app/leads/${x.leadId}?log=call` : x.kind === 'snag' ? `/app/projects/${x.projectId}?tab=punch` : x.kind === 'rfi' ? `/app/projects/${x.projectId}?tab=rfis` : x.kind === 'claim' ? `/app/projects/${x.projectId}?tab=punch` : null);

/** A task this one waits for, or one waiting for it. */
export interface TaskDep { id: string; number: number | null; title: string; status: 'open' | 'done'; dueAt: string | null; assigneeName: string | null }

export interface TaskRepeat { every: 'day' | 'week' | 'month' | 'year' | 'after_done'; interval: number; weekdays?: number[] }
/** The repeat presets offered in the panel, and which one a rule is. */
export const repeatPresets: Record<string, TaskRepeat | null> = {
  none: null,
  day1: { every: 'day', interval: 1 },
  workdays: { every: 'week', interval: 1, weekdays: [1, 2, 3, 4, 5, 6] },
  week1: { every: 'week', interval: 1 },
  week2: { every: 'week', interval: 2 },
  month1: { every: 'month', interval: 1 },
  year1: { every: 'year', interval: 1 },
  after7: { every: 'after_done', interval: 7 },
  after30: { every: 'after_done', interval: 30 },
};
export const repeatKey = (r: TaskRepeat | null | undefined) => {
  if (!r) return 'none';
  // "Every week" is stored with the due date's weekday, so a single weekday is that preset; several must match exactly.
  const hit = Object.entries(repeatPresets).find(([, v]) => v && v.every === r.every && v.interval === r.interval && (v.weekdays ? v.weekdays.join() === (r.weekdays ?? []).join() : (r.weekdays?.length ?? 0) <= 1));
  return hit?.[0] ?? 'custom';
};
