import { sql } from 'drizzle-orm';
import type { db as Db } from '../db/client.js';
import { badRequest } from './errors.js';

type Tx = Pick<typeof Db, 'execute'>;

/**
 * The spine rule (Buildertrend, HubSpot associations): every record stores the lead, deal and project it belongs to.
 * When a lead converts, its visits, files, meetings and tasks get the new deal.
 */
export async function carryLeadToDeal(tx: Tx, workspaceId: string, leadId: string, dealId: string) {
  for (const table of ['site_visit', 'document', 'calendar_event', 'task']) {
    await tx.execute(sql`update ${sql.raw(`"${table}"`)} set deal_id = ${dealId} where workspace_id = ${workspaceId} and lead_id = ${leadId} and deal_id is null`);
  }
}

/** When a project starts from a deal or lead, everything made on them gets the project too. */
export async function carryToProject(tx: Tx, workspaceId: string, projectId: string, from: { dealId: string | null; leadId: string | null }) {
  if (!from.dealId && !from.leadId) return;
  const match = from.dealId && from.leadId ? sql`(deal_id = ${from.dealId} or lead_id = ${from.leadId})` : from.dealId ? sql`deal_id = ${from.dealId}` : sql`lead_id = ${from.leadId}`;
  for (const table of ['site_visit', 'document', 'calendar_event', 'task']) {
    await tx.execute(sql`update ${sql.raw(`"${table}"`)} set project_id = ${projectId} where workspace_id = ${workspaceId} and project_id is null and ${match}`);
  }
  if (from.dealId) {
    await tx.execute(sql`update quotation set project_id = ${projectId} where workspace_id = ${workspaceId} and project_id is null and deal_id = ${from.dealId}`);
    // Invoices raised before the project, and the money paid on them, belong to the project.
    await tx.execute(sql`update invoice set project_id = ${projectId} where workspace_id = ${workspaceId} and project_id is null and deal_id = ${from.dealId}`);
    await tx.execute(sql`update customer_advance a set project_id = ${projectId} from invoice i where i.id = a.retainer_id and i.project_id = ${projectId} and a.project_id is null`);
  }
}

/**
 * Fills in the rest of the spine from what a new record names: a project brings its deal and lead, a deal its lead.
 * Throws if any of them is not in this firm.
 */
export async function resolveLinks(workspaceId: string, input: { leadId?: string | null; dealId?: string | null; projectId?: string | null }) {
  const { db } = await import('../db/client.js');
  let { leadId = null, dealId = null } = input;
  const projectId = input.projectId ?? null;
  let project: { clientName: string; siteAddress: string | null; clientPhone: string | null } | null = null;
  if (projectId) {
    const r = await db.execute(sql`select deal_id as "dealId", lead_id as "leadId", client_name as "clientName", site_address as "siteAddress", client_phone as "clientPhone" from project where id = ${projectId} and workspace_id = ${workspaceId}`);
    const p = ((r as unknown as { rows: Array<{ dealId: string | null; leadId: string | null; clientName: string; siteAddress: string | null; clientPhone: string | null }> }).rows ?? [])[0];
    if (!p) throw badRequest('That project does not exist.');
    dealId = dealId ?? p.dealId;
    leadId = leadId ?? p.leadId;
    project = { clientName: p.clientName, siteAddress: p.siteAddress, clientPhone: p.clientPhone };
  }
  if (dealId && !leadId) {
    const r = await db.execute(sql`select lead_id as "leadId" from deal where id = ${dealId} and workspace_id = ${workspaceId}`);
    leadId = ((r as unknown as { rows: Array<{ leadId: string | null }> }).rows ?? [])[0]?.leadId ?? null;
  }
  // A lead in the pipeline has its deal too, so what is added to either shows on the one page.
  if (leadId && !dealId) {
    const r = await db.execute(sql`select d.id from deal d join lead l on l.id = d.lead_id where d.lead_id = ${leadId} and d.workspace_id = ${workspaceId} and d.archived_at is null and l.status = 'converted'`);
    dealId = ((r as unknown as { rows: Array<{ id: string }> }).rows ?? [])[0]?.id ?? null;
  }
  return { leadId, dealId, projectId, project };
}

/**
 * Every lead is a person in Contacts (spec step 8): link the lead to the contact with the same phone or email,
 * or add one. Safe to call more than once.
 */
export async function linkLeadContact(workspaceId: string, leadId: string) {
  const { db } = await import('../db/client.js');
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${workspaceId}`}))`);
      const r = await tx.execute(sql`select id, name, phone, email, city, owner_id as "ownerId", contact_id as "contactId" from lead where id = ${leadId} and workspace_id = ${workspaceId}`);
      const l = ((r as unknown as { rows: Array<{ id: string; name: string; phone: string | null; email: string | null; city: string | null; ownerId: string | null; contactId: string | null }> }).rows ?? [])[0];
      if (!l || l.contactId) return;
      const m = await tx.execute(sql`select id from contact where workspace_id = ${workspaceId} and archived_at is null and (
        (${l.phone}::text is not null and (phone = ${l.phone} or alt_phone = ${l.phone})) or (${l.email}::text is not null and lower(email) = lower(${l.email}))) limit 1`);
      let cid = ((m as unknown as { rows: Array<{ id: string }> }).rows ?? [])[0]?.id;
      if (!cid) {
        const ins = await tx.execute(sql`insert into contact (workspace_id, number, type, name, phone, email, city, owner_id, created_by)
          values (${workspaceId}, (select coalesce(max(number), 0) + 1 from contact where workspace_id = ${workspaceId}), 'client', ${l.name}, ${l.phone}, ${l.email}, ${l.city}, ${l.ownerId}, ${l.ownerId}) returning id`);
        cid = ((ins as unknown as { rows: Array<{ id: string }> }).rows ?? [])[0]?.id;
      }
      if (cid) await tx.execute(sql`update lead set contact_id = ${cid} where id = ${leadId}`);
      // A project typed in by hand for this client joins them, so one person is one contact.
      if (cid && l.phone) await tx.execute(sql`update project set contact_id = ${cid} where workspace_id = ${workspaceId} and contact_id is null and right(regexp_replace(coalesce(client_phone, ''), '\\D', '', 'g'), 10) = ${l.phone.slice(-10)}`);
    });
  } catch (e) {
    console.error('Could not link the lead to a contact', e);
  }
}
