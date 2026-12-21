import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { automation, automationRun, customField, type AutomationAction, type AutomationCondition, type AutomationObject } from '../db/schema/index.js';
import { now } from './clock.js';
import { notify } from './notify.js';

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

const labelOf = (r: Row) => String(r.name ?? r.title ?? '');
const fill = (text: string, r: Row) => text.replace(/\{\{\s*name\s*\}\}/g, labelOf(r));

/** A field's value on a record: built-in by key, or a custom field as "custom.key". */
function valueOf(r: Row, field: string): unknown {
  if (field.startsWith('custom.')) return (r.custom as Record<string, unknown> | undefined)?.[field.slice(7)];
  return r[field];
}

function holds(c: AutomationCondition, r: Row): boolean {
  const v = valueOf(r, c.field);
  const isEmpty = v == null || v === '' || (Array.isArray(v) && v.length === 0);
  switch (c.op) {
    case 'empty':
      return isEmpty;
    case 'not_empty':
      return !isEmpty;
    case 'is':
      return Array.isArray(v) ? v.map(String).includes(String(c.value)) : String(v ?? '') === String(c.value ?? '');
    case 'is_not':
      return Array.isArray(v) ? !v.map(String).includes(String(c.value)) : String(v ?? '') !== String(c.value ?? '');
    case 'gt':
      return !isEmpty && Number(v) > Number(c.value);
    case 'lt':
      return !isEmpty && Number(v) < Number(c.value);
    case 'contains':
      return String(v ?? '').toLowerCase().includes(String(c.value ?? '').toLowerCase());
  }
  return false;
}

export interface AutomationEvent {
  workspaceId: string;
  actorId: string | null;
  object: AutomationObject;
  event: 'created' | 'updated';
  before?: Row | null;
  after: Row;
}

export async function runAutomations(e: AutomationEvent) {
  try {
    const list = await db.select().from(automation).where(and(eq(automation.workspaceId, e.workspaceId), eq(automation.object, e.object), eq(automation.enabled, true)));
    for (const a of list) {
      const t = a.trigger;
      const fires =
        (t.type === 'created' && e.event === 'created') ||
        (t.type === 'updated' && e.event === 'updated' && (!t.field || String(valueOf(e.before ?? { id: '' }, t.field) ?? '') !== String(valueOf(e.after, t.field) ?? ''))) ||
        (t.type === 'stage_entered' && e.after.stageId === t.stageId && (e.event === 'created' || e.before?.stageId !== t.stageId));
      if (!fires) continue;
      if (!a.conditions.every((c) => holds(c, e.after))) {
        continue;
      }
      const log: string[] = [];
      let status: 'done' | 'failed' = 'done';
      for (const action of a.actions) {
        try {
          log.push(await perform(a.id, a.cursor, e, action));
        } catch (err) {
          status = 'failed';
          log.push(`${action.type}: ${(err as Error).message}`);
        }
      }
      await db.insert(automationRun).values({ automationId: a.id, recordId: e.after.id, recordLabel: labelOf(e.after).slice(0, 200), status, log });
    }
  } catch {
    // Automations never block the change that triggered them.
  }
}

async function perform(automationId: string, cursor: number, e: AutomationEvent, action: AutomationAction): Promise<string> {
  const table = sql.raw(`"${tableOf[e.object]}"`);
  const id = e.after.id;
  const ownerColumn = ownerCol[e.object];
  const owner = (e.after[e.object === 'project' ? 'managerId' : e.object === 'task' ? 'assignedTo' : 'ownerId'] as string | null) ?? null;
  switch (action.type) {
    case 'assign': {
      if (!action.userIds.length) return 'assign: nobody to assign';
      // Round robin across the people listed (Pipedrive and HubSpot rotate owners the same way).
      const who = action.userIds[cursor % action.userIds.length]!;
      await db.execute(sql`update ${table} set ${sql.raw(ownerColumn)} = ${who} where id = ${id}`);
      await db.update(automation).set({ cursor: cursor + 1 }).where(eq(automation.id, automationId));
      await notify([who], { workspaceId: e.workspaceId, actorId: null, kind: 'assigned', action: 'assigned you', recordType: e.object, recordLabel: labelOf(e.after), link: linkOf[e.object](id) });
      return `Assigned to ${who}`;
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
        await db.execute(sql`update ${table} set custom = custom || ${JSON.stringify({ [key]: action.value })}::jsonb where id = ${id}`);
        return `${f.label} set`;
      }
      const col = settableFields[e.object][action.field];
      if (!col) throw new Error(`${action.field} can't be set by an automation`);
      await db.execute(sql`update ${table} set ${sql.raw(col)} = ${action.value as string | number | null} where id = ${id}`);
      return `${action.field} set`;
    }
    case 'notify': {
      const to = action.to === 'owner' ? owner : action.to;
      await notify([to], { workspaceId: e.workspaceId, actorId: null, kind: 'automation', action: fill(action.message, e.after).slice(0, 120), recordType: e.object, recordLabel: labelOf(e.after), link: linkOf[e.object](id) });
      return 'Notified';
    }
    case 'add_note': {
      const body = fill(action.body, e.after).slice(0, 4000);
      if (e.object === 'lead') await db.execute(sql`insert into lead_activity (workspace_id, lead_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else if (e.object === 'deal') await db.execute(sql`insert into deal_activity (workspace_id, deal_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else if (e.object === 'contact') await db.execute(sql`insert into contact_activity (workspace_id, contact_id, type, body, created_by) values (${e.workspaceId}, ${id}, 'note', ${body}, ${e.actorId})`);
      else throw new Error('notes go on leads, deals and contacts');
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
  }
  return '';
}
