import { sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { respondedSql } from './counts.js';
import { loadOrg } from './org.js';
import { notify } from './notify.js';

/**
 * First-response time limit (LeadSquared's and Zoho's lead SLA): a new lead nobody has called, messaged or noted within
 * the firm's limit is flagged late, and its owner and their manager (or the firm's owners) are told once.
 */
export async function flagLateLeads(log?: FastifyBaseLogger) {
  const late = (
    await db.execute(sql`
      update lead l set response_late_at = now()
      from workspace w
      where w.id = l.workspace_id and w.lead_response_minutes is not null and l.response_late_at is null and l.archived_at is null and l.is_test = false
        and l.status = 'new' and l.created_at < now() - make_interval(mins => w.lead_response_minutes) and l.created_at > now() - interval '3 days' and l.created_at > coalesce(w.lead_response_since, '-infinity')
        and not ${respondedSql('l')}
        -- An old list brought in from a spreadsheet did not just enquire.
        and not exists (select 1 from lead_activity a where a.lead_id = l.id and a.type = 'created' and a.body like 'Imported from %')
      returning l.id, l.workspace_id, l.owner_id, l.number, l.name, w.lead_response_minutes as minutes`)
  ).rows as Array<{ id: string; workspace_id: string; owner_id: string | null; number: number; name: string; minutes: number }>;
  for (const r of late) {
    const owners = (await db.execute(sql`select m.user_id from membership m join role ro on ro.id = m.role_id where m.workspace_id = ${r.workspace_id} and m.status = 'active' and ro.key = 'owner'`)).rows as Array<{ user_id: string }>;
    // It goes up to the manager of whoever holds the lead; with no manager, to the owners.
    const boss = r.owner_id ? (await loadOrg(r.workspace_id)).managerOf(r.owner_id) : null;
    const to = [...new Set([r.owner_id, ...(boss ? [boss] : owners.map((o) => o.user_id))].filter((x): x is string => Boolean(x)))];
    await notify(to, { workspaceId: r.workspace_id, actorId: null, kind: 'assigned', action: `${r.name} has not been contacted in ${r.minutes} minutes`, recordType: 'lead', recordLabel: `L-${String(r.number).padStart(4, '0')} ${r.name}`, link: `/app/leads/${r.id}` }).catch((err) => log?.warn({ err }, 'Late lead notice failed'));
  }
  return late.length;
}

export function startLeadSlaJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void flagLateLeads(log).catch((err) => log.warn({ err }, 'Lead response job failed')), 2 * 60 * 1000);
  timer.unref();
}
