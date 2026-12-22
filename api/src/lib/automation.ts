import { and, eq, inArray, lt, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { automation, automationApproval, automationRun, customField, membership, user, workspace, type AutomationAction, type AutomationObject } from '../db/schema/index.js';
import { deliverWebhooks } from '../routes/developer.js';
import { previewStep, sendEmailStep, sendTemplateStep, Skipped } from './automation-client.js';
import { standing } from './billing.js';
import { now } from './clock.js';
import { holds, valueOf } from './conditions.js';
import { valueFor } from './custom-fields.js';
import { notify } from './notify.js';
import { loadOrg } from './org.js';
import { ownerIds } from './purchase-log.js';
import { rowOf } from './validation.js';

/**
 * The automation engine (HubSpot workflows, Pipedrive automations). Record routes call runAutomations after a
 * create or an edit; each enabled automation for that kind of record whose trigger and conditions match runs its
 * actions in order and leaves a run in its history. Changes made by actions never trigger automations again, so
 * two automations can't loop. A failing action is logged and the record change itself always stands.
 */

const tableOf: Record<AutomationObject, string> = { lead: 'lead', deal: 'deal', contact: 'contact', project: 'project', task: 'task' };
const ownerCol: Record<AutomationObject, string> = { lead: 'owner_id', deal: 'owner_id', contact: 'owner_id', project: 'manager_id', task: 'assigned_to' };
const linkOf: Record<AutomationObject, (id: string) => string> = {
  lead: (id) => `/app/leads/${id}`,
  deal: (id) => `/app/pipeline/${id}`,
  contact: (id) => `/app/contacts/${id}`,
  project: (id) => `/app/projects/${id}`,
  task: (id) => `/app/tasks?task=${id}`,
};
/** Fields an action may set directly, per kind of record (others go through custom fields). */
export const settableFields: Record<AutomationObject, Record<string, string>> = {
  lead: { status: 'status', priority: 'priority', nextFollowUpAt: 'next_follow_up_at' },
  deal: { expectedCloseDate: 'expected_close_date', value: 'value' },
  contact: { type: 'type', city: 'city' },
  project: { status: 'status' },
  task: { priority: 'priority', status: 'status' },
};

type Row = Record<string, unknown> & { id: string };
type Automation = typeof automation.$inferSelect;
type Run = typeof automationRun.$inferSelect;
/** Whoever the record's owner reports to. */
export const MANAGER = 'manager';

export const recordLabel = (r: Row) => String(r.name ?? r.title ?? '').slice(0, 200);
const fillName = (text: string, r: Row) => text.replace(/\{\{\s*name\s*\}\}/g, () => recordLabel(r));
/** Puts in the fields of the message that started the run. */
const fillMessage = (text: string, message: Record<string, string> | null) => text.replace(/\{\{\s*message\.([^{}]+?)\s*\}\}/g, (_m, k: string) => message?.[k] ?? '');
export const recordLink = (object: AutomationObject, id: string) => linkOf[object](id);
export const ownerOf = (object: AutomationObject, r: Row) => (r[object === 'project' ? 'managerId' : object === 'task' ? 'assignedTo' : 'ownerId'] as string | null) ?? null;

export interface AutomationEvent {
  workspaceId: string;
  actorId: string | null;
  object: AutomationObject;
  event: 'created' | 'updated' | 'form_submitted';
  before?: Row | null;
  after: Row;
  /** The website form that was filled in. */
  formId?: string | null;
}

// Work that carries on after the answer has gone back: a server that is stopping waits for it.
const working = new Set<Promise<unknown>>();
export function inBackground(work: Promise<unknown>) {
  const p = work.catch(() => undefined).finally(() => working.delete(p));
  working.add(p);
}
export async function automationsIdle() {
  while (working.size) await Promise.all(working);
}

/** Trials that ended and paused firms send nothing on their own. */
export async function mayRun(workspaceId: string) {
  const [ws] = await db.select().from(workspace).where(eq(workspace.id, workspaceId));
  return Boolean(ws && !ws.suspendedAt && !standing(ws).blocked);
}

export async function runAutomations(e: AutomationEvent) {
  try {
    const list = await db.select().from(automation).where(and(eq(automation.workspaceId, e.workspaceId), eq(automation.object, e.object), eq(automation.enabled, true)));
    for (const a of list) {
      const t = a.trigger;
      const fires =
        (t.type === 'created' && e.event === 'created') ||
        (t.type === 'updated' && e.event === 'updated' && (!t.field || String(valueOf(e.before ?? { id: '' }, t.field) ?? '') !== String(valueOf(e.after, t.field) ?? ''))) ||
        (t.type === 'stage_entered' && e.event !== 'form_submitted' && e.after.stageId === t.stageId && (e.event === 'created' || e.before?.stageId !== t.stageId)) ||
        (t.type === 'form_submitted' && e.event === 'form_submitted' && (!t.formId || t.formId === e.formId));
      if (!fires || !a.conditions.every((c) => holds(c, e.after))) continue;
      await startRun(a, e.after, { actorId: e.actorId });
    }
  } catch {
    // Automations never block the change that triggered them.
  }
}

/** Starts one automation on one record. A key makes it happen once: the second start with the same key does nothing. */
export async function startRun(a: Automation, record: Row, o: { actorId?: string | null; key?: string | null; message?: Record<string, string> | null; wait?: boolean } = {}): Promise<boolean> {
  const [run] = await db
    .insert(automationRun)
    .values({ automationId: a.id, recordId: record.id, recordLabel: recordLabel(record), status: 'running', steps: a.actions, key: o.key ?? null, actorId: o.actorId ?? null, message: o.message ?? null })
    .onConflictDoNothing()
    .returning();
  if (!run) return false;
  await proceed(a, run, o.wait);
  return true;
}

/** Messages to a client leave the building: whoever saved the record doesn't wait for them. */
const slow = (s: AutomationAction | undefined) => s?.type === 'whatsapp' || s?.type === 'email';

/** Does the steps that are left, one by one, until the end or an approval. A step is never done twice. */
export async function proceed(a: Automation, run: Run, waited = false): Promise<void> {
  const log = [...run.log];
  let failed = run.failed;
  let worked = run.worked;
  for (let i = run.nextStep; i < run.steps.length; i++) {
    const step = run.steps[i]!;
    if (slow(step) && !waited) {
      const rest = { ...run, log, failed, worked, nextStep: i };
      inBackground(proceed(a, rest, true));
      return;
    }
    // Counted as done before it is done: a restart in the middle leaves it out instead of repeating it.
    await db.update(automationRun).set({ nextStep: i + 1, activeAt: now() }).where(eq(automationRun.id, run.id));
    // Read again each time: the step before may have changed the owner or a field.
    const record = run.recordId ? await rowOf(tableOf[a.object], run.recordId) : null;
    if (!record) {
      log.push('Stopped: the record is gone.');
      break;
    }
    try {
      if (step.type === 'approval') {
        log.push(await askApproval(a, run, record, step, [...log]));
        return;
      }
      log.push(await perform(a, run, record, step));
      worked = true;
    } catch (err) {
      if (!(err instanceof Skipped)) failed = true;
      log.push((err as Error).message);
    }
    await db.update(automationRun).set({ log, failed, worked, activeAt: now() }).where(eq(automationRun.id, run.id));
  }
  await db.update(automationRun).set({ log, failed, worked, status: failed ? 'failed' : worked ? 'done' : 'skipped', activeAt: now() }).where(eq(automationRun.id, run.id));
}

/** Asks for approval and leaves the run waiting. Nobody left to ask means the firm's owners are asked. */
async function askApproval(a: Automation, run: Run, record: Row, step: Extract<AutomationAction, { type: 'approval' }>, log: string[]): Promise<string> {
  const owner = ownerOf(a.object, record);
  const manager = step.to.includes(MANAGER) && owner ? (await loadOrg(a.workspaceId)).managerOf(owner) : null;
  const ids = [...new Set([...step.to.filter((x) => x !== MANAGER), ...(manager ? [manager] : [])])];
  const active = async (list: string[]) =>
    list.length ? db.select({ id: user.id, name: user.name }).from(membership).innerJoin(user, eq(user.id, membership.userId)).where(and(eq(membership.workspaceId, a.workspaceId), eq(membership.status, 'active'), inArray(membership.userId, list))) : [];
  let people = await active(ids);
  if (!people.length) people = await active(await ownerIds(a.workspaceId));
  if (!people.length) throw new Error('There is nobody to ask for approval.');
  const message = fillMessage(fillName(step.message, record), run.message).slice(0, 500);
  const line = `Asked ${people.map((p) => p.name).join(', ')} for approval`;
  const [row] = await db.transaction(async (tx) => {
    const made = await tx.insert(automationApproval).values({ workspaceId: a.workspaceId, runId: run.id, object: a.object, recordId: record.id, recordLabel: recordLabel(record), message, approverIds: people.map((p) => p.id) }).returning();
    await tx.update(automationRun).set({ status: 'waiting', log: [...log, line], activeAt: now() }).where(eq(automationRun.id, run.id));
    return made;
  });
  await notify(people.map((p) => p.id), { workspaceId: a.workspaceId, actorId: null, kind: 'assigned', action: `${recordLabel(record)} needs your approval`, recordType: a.object, recordLabel: recordLabel(record), link: `/app/approvals/${row!.id}`, snippet: message });
  return line;
}

/** A run a restart cut off is marked as stopped. Its steps are never tried again: a message may have gone out. */
export async function stopCutOffRuns(at = now()) {
  await db
    .update(automationRun)
    .set({ status: 'failed', failed: true, log: sql`${automationRun.log} || '["Stopped part-way because ArchCRM restarted. The steps after this were not done."]'::jsonb` })
    .where(and(eq(automationRun.status, 'running'), lt(automationRun.activeAt, new Date(at.getTime() - 15 * 60_000))));
}

/**
 * A lead that arrived by itself, from a form, an ad, a portal, an e-mail or a message, starts the same automations and
 * webhooks as one typed in. A form also starts its own, for a new lead and for an open one that enquires again.
 */
export function leadArrived(workspaceId: string, leadId: string, o: { created: boolean; formId?: string | null }) {
  inBackground(
    (async () => {
      const after = await rowOf('lead', leadId);
      if (!after || after.isTest || !(await mayRun(workspaceId))) return;
      const base = { workspaceId, actorId: null, object: 'lead' as const, after };
      if (o.created) {
        await runAutomations({ ...base, event: 'created' });
        await deliverWebhooks(workspaceId, ['lead.created'], after).catch(() => undefined);
      }
      if (o.formId) await runAutomations({ ...base, event: 'form_submitted', formId: o.formId });
    })(),
  );
}

const clientStep = (a: Automation, run: Run, record: Row) => ({ workspaceId: a.workspaceId, object: a.object, record, automationName: a.name, createdBy: a.createdBy, fill: (s: string) => fillMessage(s, run.message) });

/** The steps that wait for an approval, with their texts filled in for this record. Where another app is told stays with the people who manage automations. */
export async function stepsAhead(a: Automation, run: Run): Promise<Array<AutomationAction | { type: 'webhook' }>> {
  const record = run.status === 'waiting' && run.recordId ? await rowOf(tableOf[a.object], run.recordId) : null;
  if (!record) return [];
  const say = (text: string) => fillMessage(fillName(text, record), run.message);
  const out = [];
  for (const s of run.steps.slice(run.nextStep)) {
    if (s.type === 'webhook') out.push({ type: s.type });
    else if (s.type === 'create_task') out.push({ ...s, title: say(s.title) });
    else if (s.type === 'notify' || s.type === 'approval') out.push({ ...s, message: say(s.message) });
    else if (s.type === 'add_note') out.push({ ...s, body: say(s.body) });
    else if (s.type === 'whatsapp') out.push({ ...s, template: { ...s.template, params: [], body: (await previewStep(clientStep(a, run, record), s))?.body ?? s.template.body } });
    else if (s.type === 'email') {
      const seen = await previewStep(clientStep(a, run, record), s);
      out.push({ ...s, subject: seen?.subject ?? s.subject, body: seen?.body ?? s.body });
    } else out.push(s);
  }
  return out;
}

async function perform(a: Automation, run: Run, after: Row, action: AutomationAction): Promise<string> {
  const e = { workspaceId: a.workspaceId, actorId: run.actorId, object: a.object, event: a.trigger.type, after };
  const fill = (text: string, r: Row) => fillMessage(fillName(text, r), run.message);
  const table = sql.raw(`"${tableOf[e.object]}"`);
  const id = e.after.id;
  const ownerColumn = ownerCol[e.object];
  const owner = ownerOf(e.object, e.after);
  switch (action.type) {
    case 'assign': {
      if (!action.userIds.length) return 'assign: nobody to assign';
      // Round robin across the people listed (Pipedrive and HubSpot rotate owners the same way).
      const [turn] = await db.update(automation).set({ cursor: sql`${automation.cursor} + 1` }).where(eq(automation.id, a.id)).returning({ cursor: automation.cursor });
      const who = action.userIds[((turn?.cursor ?? 1) - 1) % action.userIds.length]!;
      await db.execute(sql`update ${table} set ${sql.raw(ownerColumn)} = ${who} where id = ${id}`);
      await notify([who], { workspaceId: e.workspaceId, actorId: null, kind: 'assigned', action: `assigned you ${recordLabel(e.after)}`, recordType: e.object, recordLabel: recordLabel(e.after), link: linkOf[e.object](id) });
      const [person] = await db.select({ name: user.name }).from(user).where(eq(user.id, who));
      return `Assigned to ${person?.name ?? 'someone who left'}`;
    }
    case 'create_task': {
      const assignee = action.assignTo === 'owner' || !action.assignTo ? owner : action.assignTo;
      const due = action.dueInDays != null ? new Date(now().getTime() + action.dueInDays * 86_400_000) : null;
      const link = e.object === 'task' ? null : sql.raw(`${e.object}_id`);
      await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${e.workspaceId}`}))`);
        await tx.execute(sql`insert into task (workspace_id, number, title, assigned_to, due_at, priority, status, created_by ${link ? sql`, ${link}` : sql``})
          values (${e.workspaceId}, (select coalesce(max(number), 0) + 1 from task where workspace_id = ${e.workspaceId}), ${fill(action.title, e.after).slice(0, 300)}, ${assignee}, ${due}, ${action.priority === 'medium' ? 'normal' : (action.priority ?? 'normal')}, 'open', ${e.actorId} ${link ? sql`, ${id}` : sql``})`);
      });
      return `Task “${fill(action.title, e.after)}” created`;
    }
    case 'update_field': {
      if (action.field.startsWith('custom.')) {
        const key = action.field.slice(7);
        const [f] = await db.select().from(customField).where(and(eq(customField.workspaceId, e.workspaceId), eq(customField.object, e.object), eq(customField.key, key)));
        if (!f) throw new Error(`no field ${key}`);
        const empty = action.value === null || action.value === undefined || action.value === '';
        const value = empty ? null : await valueFor(e.workspaceId, f, action.value);
        await db.execute(empty ? sql`update ${table} set custom = custom - ${key}::text where id = ${id}` : sql`update ${table} set custom = custom || ${JSON.stringify({ [key]: value })}::jsonb where id = ${id}`);
        return `${f.label} set`;
      }
      const col = settableFields[e.object][action.field];
      if (!col) throw new Error(`${action.field} can't be set by an automation`);
      await db.execute(sql`update ${table} set ${sql.raw(col)} = ${action.value as string | number | null} where id = ${id}`);
      return `${action.field} set`;
    }
    case 'notify': {
      const to = action.to === 'owner' ? owner : action.to;
      await notify([to], { workspaceId: e.workspaceId, actorId: null, kind: 'automation', action: fill(action.message, e.after).slice(0, 120), recordType: e.object, recordLabel: recordLabel(e.after), link: linkOf[e.object](id) });
      return 'Notified';
    }
    case 'add_note': {
      const body = fill(action.body, e.after).slice(0, 4000);
      if (e.object === 'lead') await db.execute(sql`insert into lead_activity (workspace_id, lead_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else if (e.object === 'deal') await db.execute(sql`insert into deal_activity (workspace_id, deal_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else if (e.object === 'contact') await db.execute(sql`insert into contact_activity (workspace_id, contact_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else throw new Error('notes go on leads and contacts');
      return 'Note added';
    }
    case 'webhook': {
      // Outbound webhook (Zapier, Make, a firm's own system): the record as JSON, 5-second limit.
      const res = await fetch(action.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'ArchCRM-Automation/1' },
        body: JSON.stringify({ event: e.event, object: e.object, record: e.after, at: now().toISOString() }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`webhook answered ${res.status}`);
      return `Webhook sent (${res.status})`;
    }
    case 'whatsapp':
    case 'email': {
      const ctx = clientStep(a, run, after);
      return action.type === 'whatsapp' ? sendTemplateStep(ctx, action.template) : sendEmailStep(ctx, action);
    }
  }
  return '';
}
