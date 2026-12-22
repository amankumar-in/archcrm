import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { CampaignTemplate, Param } from './campaigns';
import type { TestField } from './field-tests';
import { labels } from '../labels';

const t = labels.automations;

export type AutomationObject = 'lead' | 'deal' | 'contact' | 'project' | 'task';
export type Trigger =
  | { type: 'created' }
  | { type: 'updated'; field?: string | null }
  | { type: 'stage_entered'; stageId: string }
  | { type: 'date'; field: string; days: number; time: string; yearly?: boolean }
  | { type: 'in_stage'; stageId: string; days: number; time: string }
  | { type: 'form_submitted'; formId?: string | null }
  | { type: 'webhook'; by: 'phone' | 'email' | 'id'; field: string };
export type Action =
  | { type: 'assign'; userIds: string[] }
  | { type: 'create_task'; title: string; dueInDays?: number | null; assignTo?: string | null; priority?: 'low' | 'medium' | 'high' | null }
  | { type: 'update_field'; field: string; value: unknown }
  | { type: 'notify'; to: string; message: string }
  | { type: 'add_note'; body: string }
  | { type: 'webhook'; url: string }
  | { type: 'whatsapp'; template: { name: string; language: string; body: string; params: Param[] } }
  | { type: 'email'; subject: string; body: string }
  | { type: 'approval'; to: string[]; message: string };
export type ActionOf<K extends Action['type']> = Extract<Action, { type: K }>;
export type TriggerOf<K extends Trigger['type']> = Extract<Trigger, { type: K }>;

export interface AutomationOptions {
  connected: boolean;
  templates: CampaignTemplate[];
  templatesError: string | null;
  forms: Array<{ id: string; name: string }>;
}
export const useAutomationOptions = () => useQuery({ queryKey: ['automation-options'], staleTime: 60_000, queryFn: () => api<AutomationOptions>('/api/automations/options') });

/** How a record can start an automation. */
export const triggersFor = (o: AutomationObject): Array<Trigger['type']> => ['created', 'updated', ...(o === 'deal' ? (['stage_entered', 'in_stage'] as const) : []), 'date', ...(o === 'lead' ? (['form_submitted'] as const) : []), 'webhook'];
/** What an automation can do to a record. A task has no client to write to and no notes. */
export const actionsFor = (o: AutomationObject): Array<Action['type']> => ['create_task', 'assign', 'update_field', 'notify', ...(['lead', 'deal', 'contact'].includes(o) ? (['add_note'] as const) : []), ...(o === 'task' ? [] : (['whatsapp', 'email'] as const)), 'approval', 'webhook'];

const moreDates: Record<AutomationObject, string[]> = { lead: ['reengageOn', 'createdAt'], deal: ['bookedOn', 'revisitOn', 'closedAt', 'createdAt'], contact: ['createdAt'], project: ['completedOn', 'createdAt'], task: ['createdAt'] };
/** Every date of a record an automation can start from: its own fields, then dates ArchCRM keeps. */
export const dateChoices = (o: AutomationObject, fields: TestField[]) => [...fields.filter((f) => f.kind === 'date').map((f) => ({ key: f.value, label: f.label })), ...moreDates[o].map((key) => ({ key, label: t.dates[key]! }))];

/** One line for a step, for someone deciding whether to let it run. */
export function stepLine(s: Action, name: (id: string) => string): string {
  switch (s.type) {
    case 'whatsapp':
      return t.next.whatsapp;
    case 'email':
      return t.next.email(s.subject);
    case 'create_task':
      return t.next.task(s.title);
    case 'notify':
      return t.next.notify(s.to === 'owner' ? t.recordOwner.toLowerCase() : name(s.to), s.message);
    case 'assign':
      return t.next.assign(s.userIds.map(name).join(', '));
    default:
      return t.actions[s.type];
  }
}
