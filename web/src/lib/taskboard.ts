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
}

export interface BoardTask {
  id: string;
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
  leadId: string | null;
  leadName: string | null;
  dealId: string | null;
  dealName: string | null;
  completedAt: string | null;
  checkTotal: number;
  checkDone: number;
  comments: number;
  attachments: number;
  flagged?: boolean;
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
    watchers: string[];
    createdAt: string;
  };
  checklist: Array<{ id: string; text: string; done: boolean; position: number }>;
  comments: Array<{ id: string; body: string; mentions: string[]; createdAt: string; createdBy: string | null; authorName: string | null }>;
  attachments: Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; createdAt: string }>;
  activity: Array<{ id: string; body: string; createdAt: string; byName: string | null }>;
  leadName: string | null;
  dealName: string | null;
  projectName: string | null;
  reporterName: string | null;
}

export const taskKey = (n: number | null) => (n ? `T-${n}` : 'T-');
export const isOverdueTask = (t: { dueAt: string | null; status: string }) => t.status === 'open' && Boolean(t.dueAt && new Date(t.dueAt).getTime() < Date.now());
