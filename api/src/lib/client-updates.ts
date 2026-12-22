// What came back from outside while the team was away, and what has to be done about it (Home, "Client updates").
// An answer that needs work is read from the records, so it leaves Home as soon as the work is done. News with nothing
// to do (a payment, a choice made) is the person's unread notification, so it leaves once they have opened it.
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { now, sqlNow } from './clock.js';
import type { WorkspaceContext } from './context.js';
import { openLocations, placeStock } from './stock.js';

export interface ClientUpdate {
  kind: 'accepted' | 'declined' | 'question' | 'drawing_ok' | 'drawing_changes' | 'news';
  id: string;
  at: string;
  name: string;
  /** The quotation's number, or the drawing's title and revision. */
  ref: string | null;
  amount: number | null;
  /** The client's own words. */
  detail: string | null;
  href: string;
  leadId: string | null;
  phone: string | null;
  /** Whose it is, when it is not the reader's own. */
  owner: string | null;
  quotationId: string | null;
  taskId: string | null;
  notificationId: string | null;
  /** For news, what happened, said in full. */
  sentence: string | null;
}

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];
const blank = { ref: null, amount: null, detail: null, leadId: null, phone: null, owner: null, quotationId: null, taskId: null, notificationId: null, sentence: null };
const pad = (n: number) => String(n).padStart(4, '0');
const iso = (d: string | Date) => new Date(d).toISOString();

/** Owners and admins see every client's answer; everyone else, the ones on their own work. */
const seesAll = (ctx: WorkspaceContext) => ctx.role.key === 'owner' || ctx.role.key === 'admin';

/** Someone on the team has written on the lead (a note, a call, a message) after this moment. */
const actedSince = (at: ReturnType<typeof sql>) => sql`(
  exists (select 1 from lead_activity a where a.lead_id = l.id and a.created_by is not null and a.created_at > ${at})
  or exists (select 1 from deal_activity a where a.deal_id = d.id and a.created_by is not null and a.created_at > ${at}))`;

export async function clientUpdates(ctx: WorkspaceContext): Promise<ClientUpdate[]> {
  const ws = ctx.workspace.id;
  const me = ctx.user.id;
  const all = seesAll(ctx);
  const can = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
  const out: ClientUpdate[] = [];
  const ownerName = (id: string | null, name: string | null) => (id && id !== me ? name : null);

  if (can('quotations.view')) {
    const quoteNo = (n: number, v: number) => `${ctx.workspace.quotePrefix}-${pad(n)}${v > 1 ? ` v${v}` : ''}`;
    // The quotation with its lead, and whose it is: the lead's owner, else whoever made it.
    const from = sql`from quotation q
      left join deal d on d.id = q.deal_id
      left join lead l on l.id = coalesce(q.lead_id, d.lead_id)
      left join "user" u on u.id = coalesce(d.owner_id, l.owner_id, q.created_by)
      left join pipeline_stage st on st.id = d.stage_id`;
    const cols = sql`q.id, q.number, q.version, q.total, q.client_name as client, l.id as lead_id, coalesce(l.phone, q.client_phone) as phone, u.id as owner_id, u.name as owner`;
    const mine = all ? sql`` : sql`and (coalesce(d.owner_id, l.owner_id) = ${me} or q.created_by = ${me})`;
    // Still being sold: the lead is neither lost nor booked.
    const open = sql`and (d.id is null or st.kind = 'open') and (l.id is null or (l.archived_at is null and l.status <> 'unqualified'))`;
    type Q = { id: string; number: number; version: number; total: number; client: string; lead_id: string | null; phone: string | null; owner_id: string | null; owner: string | null; at: string; said: string | null };
    const item = (kind: ClientUpdate['kind'], r: Q): ClientUpdate => ({ ...blank, kind, id: r.id, at: iso(r.at), name: r.client, ref: quoteNo(r.number, r.version), amount: Number(r.total), detail: r.said, href: `/app/quotations/${r.id}`, leadId: r.lead_id, phone: r.phone, owner: ownerName(r.owner_id, r.owner), quotationId: r.id });

    // Said yes, and the job is not started yet. A lead marked as booked has been dealt with.
    for (const r of await rows<Q>(sql`select ${cols}, q.decided_at as at, null as said ${from}
      where q.workspace_id = ${ws} and q.status = 'accepted' and q.decided_at > ${sqlNow()} - interval '60 days' and q.project_id is null and q.change_order_id is null ${open} ${mine}
        and not exists (select 1 from project p where p.workspace_id = ${ws} and (p.deal_id = d.id or p.lead_id = l.id))
      order by q.decided_at desc limit 10`)) out.push(item('accepted', r));

    // Said no, and nobody has spoken to them or quoted again since.
    for (const r of await rows<Q>(sql`select ${cols}, q.decided_at as at, null as said ${from}
      where q.workspace_id = ${ws} and q.status = 'rejected' and q.decided_at > ${sqlNow()} - interval '14 days' ${open} ${mine}
        and not exists (select 1 from quotation n where n.workspace_id = ${ws} and n.id <> q.id and (n.lead_id = q.lead_id or n.deal_id = q.deal_id) and n.created_at > q.decided_at)
        and not ${actedSince(sql`q.decided_at`)}
      order by q.decided_at desc limit 10`)) out.push(item('declined', r));

    // Asked something on the quotation's page, and it is still waiting for them.
    for (const r of await rows<Q>(sql`select ${cols}, e.at, e.text as said ${from}
      join lateral (select text, at from purchase_event where entity = 'quotation' and entity_id = q.id and kind = 'client' order by at desc limit 1) e on true
      where q.workspace_id = ${ws} and q.status = 'sent' and e.at > ${sqlNow()} - interval '14 days' ${open} ${mine}
        and not ${actedSince(sql`e.at`)}
      order by e.at desc limit 10`)) out.push({ ...item('question', r), detail: r.said?.replace(/^[^:]{1,120}: /, '') ?? null });
  }

  // A drawing answered on its link: its task is open until the new revision goes out, or the approval is ticked off.
  if (can('documents.view')) {
    const found = await rows<{ id: string; title: string; status: string; rev: number; note: string | null; by: string | null; at: string; task_id: string; owner_id: string | null; owner: string | null }>(sql`
      select d.id, d.title, d.status, d.client_response_revision as rev, d.client_response_note as note, d.client_response_by as by, d.client_response_at as at, t.id as task_id, u.id as owner_id, u.name as owner
      from document d
      join lateral (select id, assigned_to from task where document_id = d.id and status = 'open' order by created_at desc limit 1) t on true
      left join lead l on l.id = d.lead_id
      left join "user" u on u.id = t.assigned_to
      where d.workspace_id = ${ws} and d.status in ('approved', 'changes_requested') and d.client_response_revision = d.current_revision and d.client_response_at > ${sqlNow()} - interval '30 days'
        ${all ? sql`` : sql`and (t.assigned_to = ${me} or l.owner_id = ${me})`}
      order by d.client_response_at desc limit 10`);
    for (const r of found) out.push({ ...blank, kind: r.status === 'approved' ? 'drawing_ok' : 'drawing_changes', id: r.id, at: iso(r.at), name: r.by ?? '', ref: `${r.title} R${r.rev}`, detail: r.note, href: `/app/documents/${r.id}`, owner: ownerName(r.owner_id, r.owner), taskId: r.task_id });
  }

  // Money in, a choice or an extra approved, a message on their page: unread notifications from the last three days.
  const news = await rows<{ id: string; action: string; snippet: string | null; link: string; at: string; actor: string | null }>(sql`
    select n.id, n.action, n.snippet, n.link, n.created_at as at, u.name as actor from notification n left join "user" u on u.id = n.actor_id
    where n.workspace_id = ${ws} and n.user_id = ${me} and n.read_at is null and n.created_at > ${new Date(now().getTime() - 3 * 86_400_000)}
      and (n.kind = 'payment' and n.record_type in ('invoice', 'project') or n.actor_id is null and (n.record_type = 'project' and n.kind in ('accepted', 'rejected', 'comment') or n.record_type = 'contact' and n.kind = 'mention'))
    order by n.created_at desc limit 10`);
  for (const r of news) out.push({ ...blank, kind: 'news', id: r.id, at: iso(r.at), name: '', sentence: r.actor ? `${r.actor} ${r.action}` : r.action, detail: r.snippet, href: r.link, notificationId: r.id });

  // A yes first, then what else needs an answer; news with nothing to do last. Newest first within each.
  const rank = { accepted: 0, declined: 1, question: 2, drawing_changes: 3, news: 4, drawing_ok: 5 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || +new Date(b.at) - +new Date(a.at));
}

export interface VisitToQuote {
  id: string;
  leadId: string;
  client: string;
  visitor: string | null;
  at: string;
}

/** Visits finished on a lead that has no quotation yet: the salesperson's next step. */
export async function visitsToQuote(ctx: WorkspaceContext): Promise<VisitToQuote[]> {
  if (!ctx.permissions.has('quotations.create') || !ctx.permissions.has('leads.view')) return [];
  const found = await rows<{ id: string; lead_id: string; client: string; visitor: string | null; at: string }>(sql`
    select * from (
      select distinct on (l.id) v.id, l.id as lead_id, l.name as client, u.name as visitor, v.check_out_at as at
      from site_visit v
      join lead l on l.id = v.lead_id
      left join lateral (select d.id, d.owner_id, st.kind from deal d join pipeline_stage st on st.id = d.stage_id where d.lead_id = l.id order by d.created_at desc limit 1) d on true
      left join "user" u on u.id = v.assigned_to
      where v.workspace_id = ${ctx.workspace.id} and v.status = 'completed' and v.project_id is null and v.check_out_at > ${sqlNow()} - interval '7 days'
        and l.archived_at is null and l.status <> 'unqualified' and (d.id is null or d.kind = 'open')
        and coalesce(d.owner_id, l.owner_id) = ${ctx.user.id}
        and not exists (select 1 from quotation q where q.workspace_id = ${ctx.workspace.id} and (q.lead_id = l.id or q.deal_id = d.id))
      order by l.id, v.check_out_at desc) x
    order by at desc limit 8`);
  return found.map((r) => ({ id: r.id, leadId: r.lead_id, client: r.client, visitor: r.visitor, at: iso(r.at) }));
}

/** New leads nobody has rung and nobody has planned to ring: they would otherwise be on no list. */
export async function uncalledLeads(ctx: WorkspaceContext) {
  if (!ctx.permissions.has('leads.view')) return [];
  return rows<{ id: string; name: string; phone: string | null; source: string; at: string }>(sql`
    select id, name, phone, source, created_at as at from lead
    where workspace_id = ${ctx.workspace.id} and archived_at is null and status = 'new' and next_follow_up_at is null and created_at > ${sqlNow()} - interval '14 days'
      and (owner_id = ${ctx.user.id} ${seesAll(ctx) ? sql`or owner_id is null` : sql``})
    order by created_at desc limit 8`);
}

/** How many materials in the warehouses are under their minimum, for whoever orders. */
export async function lowStock(ctx: WorkspaceContext) {
  if (!ctx.permissions.has('purchase.create')) return null;
  const mins = await rows<{ location_id: string; material: string; unit: string; minimum: number }>(sql`select location_id, material, unit, minimum::float as minimum from stock_minimum where workspace_id = ${ctx.workspace.id}`);
  if (!mins.length) return null;
  const low: Array<{ material: string; place: string; locationId: string; unit: string; left: number; minimum: number }> = [];
  for (const l of await openLocations(ctx.workspace.id)) {
    const here = mins.filter((m) => m.location_id === l.id);
    if (!here.length) continue;
    const stock = await placeStock({ locationId: l.id });
    for (const m of here) {
      const left = stock.find((s) => s.material.toLowerCase() === m.material.toLowerCase() && s.unit === m.unit)?.inStock ?? 0;
      if (left < m.minimum) low.push({ material: m.material, place: l.name, locationId: l.id, unit: m.unit, left, minimum: m.minimum });
    }
  }
  return low.length ? { count: low.length, first: low[0]! } : null;
}
