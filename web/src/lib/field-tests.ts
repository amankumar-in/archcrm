import { usePipelines } from './deals';
import { useAllFields, type FieldType } from './fields';
import { statusChoices, useLeadOptions } from './leads';
import { labels } from '../labels';

const t = labels.automations;

/** One test on a record's field, in a validation rule or an automation. */
export type FieldTest = { field: string; op: TestOp; value?: string | number | null };
export type TestOp = 'is' | 'is_not' | 'empty' | 'not_empty' | 'gt' | 'lt' | 'contains' | 'not_contains' | 'past' | 'future' | 'gt_field' | 'lt_field' | 'shorter' | 'longer';
type Kind = 'text' | 'number' | 'date' | 'choice' | 'person' | 'yesno' | 'list' | 'thing';

export interface TestField {
  value: string;
  label: string;
  kind: Kind;
  choices?: Array<{ value: string; label: string }>;
}

/** Built-in fields a test can read, per record. The firm's own fields are added to these. */
const builtIn: Record<string, Array<[string, Kind]>> = {
  lead: [['source', 'choice'], ['status', 'choice'], ['priority', 'choice'], ['service', 'choice'], ['propertyType', 'choice'], ['budget', 'choice'], ['city', 'text'], ['locality', 'text'], ['phone', 'text'], ['email', 'text'], ['carpetArea', 'number'], ['possessionDate', 'date'], ['nextFollowUpAt', 'date'], ['requirements', 'text'], ['ownerId', 'person']],
  deal: [['stageId', 'choice'], ['value', 'number'], ['expectedCloseDate', 'date'], ['advanceAmount', 'number'], ['notes', 'text'], ['ownerId', 'person']],
  contact: [['type', 'choice'], ['company', 'text'], ['phone', 'text'], ['email', 'text'], ['city', 'text'], ['address', 'text'], ['gstin', 'text'], ['ownerId', 'person']],
  project: [['status', 'choice'], ['jobType', 'choice'], ['siteAddress', 'text'], ['startDate', 'date'], ['targetDate', 'date'], ['contractValue', 'number'], ['managerId', 'person'], ['supervisorId', 'person']],
  task: [['priority', 'choice'], ['status', 'choice'], ['dueAt', 'date'], ['notes', 'text'], ['assignedTo', 'person']],
  site_visit: [['scheduledAt', 'date'], ['contactName', 'text'], ['contactPhone', 'text'], ['address', 'text'], ['assignedTo', 'person']],
};
const kindOf: Record<FieldType, Kind> = { text: 'text', long_text: 'text', number: 'number', currency: 'number', formula: 'number', date: 'date', select: 'choice', multi_select: 'list', checkbox: 'yesno', phone: 'text', email: 'text', url: 'text', user: 'person', link: 'thing', file: 'thing', location: 'thing' };
const pairs = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ value, label }));

/** The tests that make sense for a kind of field, so a date is never "longer than 5 letters". */
export const opsFor: Record<Kind, TestOp[]> = {
  text: ['empty', 'not_empty', 'is', 'is_not', 'contains', 'not_contains', 'shorter', 'longer'],
  number: ['empty', 'not_empty', 'is', 'is_not', 'gt', 'lt', 'gt_field', 'lt_field'],
  date: ['empty', 'not_empty', 'past', 'future', 'gt', 'lt', 'gt_field', 'lt_field'],
  choice: ['is', 'is_not', 'empty', 'not_empty'],
  list: ['is', 'is_not', 'empty', 'not_empty'],
  person: ['is', 'is_not', 'empty', 'not_empty'],
  yesno: ['is'],
  thing: ['empty', 'not_empty'],
};
export const opTakesNothing = (op: TestOp) => op === 'empty' || op === 'not_empty' || op === 'past' || op === 'future';
export const opLabel = (op: TestOp, kind?: Kind) => (kind === 'date' && t.dateOps[op]) || t.ops[op];

/** Every field of a record a test can read, with its choices. */
export function useTestFields(object: string): TestField[] {
  const lead = useLeadOptions().data;
  const pipelines = usePipelines().data?.pipelines ?? [];
  const own = (useAllFields().data?.fields ?? []).filter((f) => f.object === object);
  const opts = (list?: Array<{ key: string; label: string }>) => (list ?? []).map((o) => ({ value: o.key, label: o.label }));
  const choices: Record<string, Array<{ value: string; label: string }>> = {
    'lead.source': opts(lead?.sources),
    'lead.status': opts(statusChoices(lead)),
    'lead.priority': opts(lead?.priorities),
    'lead.service': opts(lead?.offered?.services),
    'lead.propertyType': opts(lead?.offered?.propertyTypes),
    'lead.budget': opts(lead?.offered?.budgets),
    'deal.stageId': pipelines.flatMap((p) => p.stages.map((s) => ({ value: s.id, label: pipelines.length > 1 ? `${p.name}: ${s.name}` : s.name }))),
    'contact.type': pairs(t.contactTypes),
    'project.status': pairs(t.projectStatuses),
    'project.jobType': pairs(t.jobTypes),
    'task.priority': pairs(t.priorities),
    'task.status': [{ value: 'open', label: t.open }, { value: 'done', label: t.done }],
  };
  return [
    ...(builtIn[object] ?? []).map(([key, kind]) => ({ value: key, label: t.fields[key] ?? key, kind, choices: choices[`${object}.${key}`] })),
    ...own.map((f) => ({ value: `custom.${f.key}`, label: f.label, kind: kindOf[f.type], choices: f.type === 'select' || f.type === 'multi_select' ? opts(f.options) : f.type === 'checkbox' ? [{ value: 'true', label: t.yes }, { value: 'false', label: t.no }] : undefined })),
  ];
}
