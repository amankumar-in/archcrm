import type { FastifyBaseLogger } from 'fastify';
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { notify } from './notify.js';
import { sqlNow } from './clock.js';

/**
 * Daily follow-through on closed work (spec step 7): Not now leads reopen on their re-engage date with a Call back
 * task for the owner, and lost deals due for a revisit get a task too. Runs hourly; each item is handled once.
 */
export async function runReengage(log?: FastifyBaseLogger) {
  const today = sql`(${sqlNow()} at time zone 'Asia/Kolkata')::date`;
  const leads = ((await db.execute(sql`update lead set status = 'contacted', reengage_on = null, next_follow_up_at = coalesce(next_follow_up_at, ${sqlNow()}), updated_at = ${sqlNow()}
      where status = 'not_now' and reengage_on <= ${today} and archived_at is null
      returning id, workspace_id as "workspaceId", number, name, owner_id as "ownerId"`)) as unknown as { rows: Array<{ id: string; workspaceId: string; number: number; name: string; ownerId: string | null }> }).rows;
  for (const l of leads) {
    // One that was in the pipeline when it was put on hold goes back to the stage it left.
    const back = await db.execute(sql`update deal set archived_at = null, revisit_on = null where lead_id = ${l.id} and archived_at is not null and revisit_on is not null returning id`);
    if (back.rows.length) await db.execute(sql`update lead set status = 'converted', next_follow_up_at = null where id = ${l.id}`);
    await db.execute(sql`insert into lead_activity (workspace_id, lead_id, type, body) values (${l.workspaceId}, ${l.id}, 'status', 'Re-engage date reached: lead reopened')`);
    // The Call back task was made when the lead was set to Not now; add one only if it is missing.
    await db.execute(sql`insert into task (workspace_id, number, title, lead_id, assigned_to, due_at, priority, status)
      select ${l.workspaceId}, (select coalesce(max(number), 0) + 1 from task where workspace_id = ${l.workspaceId}), ${`Call back ${l.name}`}, ${l.id}, ${l.ownerId}, ${sqlNow()}, 'high', 'open'
      where not exists (select 1 from task where lead_id = ${l.id} and status = 'open' and title = ${`Call back ${l.name}`})`);
    await notify([l.ownerId], { workspaceId: l.workspaceId, actorId: null, kind: 'assigned', action: 'Time to call back', recordType: 'lead', recordLabel: `L-${String(l.number).padStart(4, '0')} ${l.name}`, link: `/app/leads/${l.id}`, snippet: 'You set this lead to Not now until today.' });
  }
  const deals = ((await db.execute(sql`select d.id, d.workspace_id as "workspaceId", d.number, d.name, d.owner_id as "ownerId", d.lead_id as "leadId" from deal d
      join pipeline_stage s on s.id = d.stage_id
      where s.kind = 'lost' and d.revisit_on is not null and d.revisit_on <= ${today}
        and not exists (select 1 from deal_activity a where a.deal_id = d.id and a.body = 'Revisit date reached' and a.created_at::date >= d.revisit_on)`)) as unknown as { rows: Array<{ id: string; workspaceId: string; number: number; name: string; ownerId: string | null; leadId: string | null }> }).rows;
  for (const d of deals) {
    await db.execute(sql`insert into deal_activity (workspace_id, deal_id, type, body) values (${d.workspaceId}, ${d.id}, 'note', 'Revisit date reached')`);
    await db.execute(sql`insert into task (workspace_id, number, title, deal_id, lead_id, assigned_to, due_at, priority, status)
      values (${d.workspaceId}, (select coalesce(max(number), 0) + 1 from task where workspace_id = ${d.workspaceId}), ${`Win back: call ${d.name}`}, ${d.id}, ${d.leadId}, ${d.ownerId}, ${sqlNow()}, 'normal', 'open')`);
    await notify([d.ownerId], { workspaceId: d.workspaceId, actorId: null, kind: 'assigned', action: 'Time to revisit', recordType: 'deal', recordLabel: d.name, link: `/app/pipeline/${d.id}`, snippet: 'A lost lead you marked to revisit is due today.' });
  }
  if (leads.length || deals.length) log?.info({ leads: leads.length, deals: deals.length }, 'Re-engage job reopened work');
}

export function startReengageJob(log: FastifyBaseLogger) {
  const run = () => void runReengage(log).catch((err) => log.warn({ err }, 'Re-engage job failed'));
  setTimeout(run, 30_000);
  const timer = setInterval(run, 60 * 60 * 1000);
  return () => clearInterval(timer);
}
