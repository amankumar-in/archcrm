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
  if (from.dealId) await tx.execute(sql`update quotation set project_id = ${projectId} where workspace_id = ${workspaceId} and project_id is null and deal_id = ${from.dealId}`);
}

/**
 * Fills in the rest of the spine from what a new record names: a project brings its deal and lead, a deal its lead.
 * Throws if any of them is not in this firm.
 */
export async function resolveLinks(workspaceId: string, input: { leadId?: string | null; dealId?: string | null; projectId?: string | null }) {
  const { db } = await import('../db/client.js');
  let { leadId = null, dealId = null } = input;
  const projectId = input.projectId ?? null;
  let project: { clientName: string; siteAddress: string | null } | null = null;
  if (projectId) {
    const r = await db.execute(sql`select deal_id as "dealId", lead_id as "leadId", client_name as "clientName", site_address as "siteAddress" from project where id = ${projectId} and workspace_id = ${workspaceId}`);
    const p = ((r as unknown as { rows: Array<{ dealId: string | null; leadId: string | null; clientName: string; siteAddress: string | null }> }).rows ?? [])[0];
    if (!p) throw badRequest('That project does not exist.');
    dealId = dealId ?? p.dealId;
    leadId = leadId ?? p.leadId;
    project = { clientName: p.clientName, siteAddress: p.siteAddress };
  }
  if (dealId && !leadId) {
    const r = await db.execute(sql`select lead_id as "leadId" from deal where id = ${dealId} and workspace_id = ${workspaceId}`);
    leadId = ((r as unknown as { rows: Array<{ leadId: string | null }> }).rows ?? [])[0]?.leadId ?? null;
  }
  return { leadId, dealId, projectId, project };
}
