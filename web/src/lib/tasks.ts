export interface Task {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  priority: 'high' | 'normal' | 'low';
  status: 'open' | 'done';
  assignedTo: string | null;
  assignedName: string | null;
  leadId: string | null;
  leadName: string | null;
  dealId: string | null;
  dealName: string | null;
  visitId: string | null;
  completedAt: string | null;
}

export const priorityAppearance: Record<string, 'removed' | 'default' | 'new'> = { high: 'removed', normal: 'default', low: 'new' };
