import { rm } from 'node:fs/promises';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { relink } from '../lib/field-links.js';
import { filePath } from './media.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';

/**
 * Data and privacy (plan section 5: DPDP Act 2023). A firm can take all its data with it, and answer a person's
 * request to see or erase what the firm holds about them. Tax invoices keep the billing name and GSTIN, which GST
 * law requires the firm to keep for eight years; everything else about the person is removed.
 */
const firmTables = [
  'lead', 'lead_activity', 'contact', 'contact_activity', 'deal', 'deal_activity', 'project', 'project_stage', 'project_milestone', 'project_payment',
  'task', 'site_visit', 'quotation', 'invoice', 'invoice_payment', 'customer_advance', 'client_refund', 'purchase_order', 'purchase_bill', 'document', 'calendar_event',
  'custom_field', 'custom_object', 'custom_record', 'custom_file', 'validation_rule', 'team', 'automation', 'automation_approval', 'visit_checklist', 'pipeline', 'saved_view', 'campaign', 'campaign_recipient', 'marketing_choice', 'consent_record', 'record_summary',
];
const hidden = new Set(['share_token', 'client_token', 'key_hash', 'secret', 'token', 'pay_link_url', 'hook_token', 'file_key']);
const clean = (rows: Array<Record<string, unknown>>) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !hidden.has(k))));

/** Consent lines about a contact: on the contact, on their leads, or under the same number or e-mail. */
const aboutPerson = (workspaceId: string, c: typeof contact.$inferSelect) =>
  sql`r.workspace_id = ${workspaceId} and (r.contact_id = ${c.id} or r.lead_id in (select id from lead where contact_id = ${c.id}) or (${c.phone}::text is not null and r.phone = ${c.phone}) or (${c.email}::text is not null and r.email = lower(${c.email})))`;

export async function privacyRoutes(app: FastifyInstance) {
  /** Everything the firm keeps, as one JSON file (tables by name). */
  app.get('/api/privacy/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'data.export');
    if (ctx.role.recordAccess !== 'all') throw forbidden('Only people who can see every record can export the whole organization.');
    const out: Record<string, unknown> = { firm: { id: ctx.workspace.id, name: ctx.workspace.name, exportedAt: new Date().toISOString() } };
    for (const t of firmTables) {
      const hasWs = ((await db.execute(sql`select 1 from information_schema.columns where table_name = ${t} and column_name = 'workspace_id'`)).rows.length) > 0;
      out[t] = hasWs ? clean((await db.execute(sql`select * from ${sql.raw(`"${t}"`)} where workspace_id = ${ctx.workspace.id}`)).rows as Array<Record<string, unknown>>) : [];
    }
    out.site_visit_note = clean((await db.execute(sql`select n.* from site_visit_note n join site_visit v on v.id = n.visit_id where v.workspace_id = ${ctx.workspace.id}`)).rows as Array<Record<string, unknown>>);
    reply.header('content-disposition', `attachment; filename="archcrm-${ctx.workspace.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json"`);
    return out;
  });

  const loadContact = async (workspaceId: string, id: string) => {
    if (!z.uuid().safeParse(id).success) throw notFound('Contact');
    const [c] = await db.select().from(contact).where(and(eq(contact.id, id), eq(contact.workspaceId, workspaceId)));
    if (!c) throw notFound('Contact');
    return c;
  };

  /** What the firm holds about one person (a data access request). */
  app.get<{ Params: { id: string } }>('/api/privacy/contacts/:id/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'data.export');
    const c = await loadContact(ctx.workspace.id, request.params.id);
    const q = async (s: ReturnType<typeof sql>) => clean((await db.execute(s)).rows as Array<Record<string, unknown>>);
    const data = {
      person: clean([c as unknown as Record<string, unknown>])[0],
      leads: await q(sql`select * from lead where contact_id = ${c.id}`),
      calls_and_notes: [...(await q(sql`select a.* from lead_activity a join lead l on l.id = a.lead_id where l.contact_id = ${c.id}`)), ...(await q(sql`select * from contact_activity where contact_id = ${c.id}`))],
      deals: await q(sql`select * from deal where contact_id = ${c.id}`),
      site_visits: await q(sql`select * from site_visit where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})`),
      site_visit_notes: await q(sql`select n.* from site_visit_note n join site_visit v on v.id = n.visit_id where v.contact_id = ${c.id} or v.lead_id in (select id from lead where contact_id = ${c.id})`),
      quotations: await q(sql`select id, number, version, title, status, client_name, client_phone, client_email, total, created_at from quotation where contact_id = ${c.id}`),
      invoices: await q(sql`select id, number, kind, status, client_name, client_gstin, total, invoice_date from invoice where contact_id = ${c.id}`),
      campaigns: await q(sql`select c.name as campaign, r.address, r.status, r.sent_at, r.delivered_at, r.read_at, r.replied_at from campaign_recipient r join campaign c on c.id = r.campaign_id where r.contact_id = ${c.id} or r.lead_id in (select id from lead where contact_id = ${c.id})`),
      social_accounts: await q(sql`select channel, name, username, created_at, last_received_at from social_chat where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})`),
      consent: await q(sql`select r.purpose, r.agreed, r.way, r.place, r.page_url, r.told, r.note, r.given_at from consent_record r where ${aboutPerson(ctx.workspace.id, c)} order by r.given_at`),
      projects: await q(sql`select id, number, name, client_name, client_phone, site_address, lat, lng, status from project where contact_id = ${c.id}`),
    };
    reply.header('content-disposition', `attachment; filename="personal-data-${c.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json"`);
    return data;
  });

  /** Erase a person's personal data (an erasure request). Owners only, and the name must be typed to confirm. */
  app.post<{ Params: { id: string } }>('/api/privacy/contacts/:id/erase', async (request) => {
    const ctx = await requireMember(request);
    if (ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only the organization’s owner can erase a person’s data.');
    const c = await loadContact(ctx.workspace.id, request.params.id);
    const b = z.object({ confirmName: z.string() }).parse(request.body);
    if (b.confirmName.trim().toLowerCase() !== c.name.trim().toLowerCase()) throw badRequest('Type the person’s name exactly to confirm.');
    const files = (await db.execute(sql`select f.id, f.file_key from custom_file f join custom_field d on d.id = f.field_id where f.workspace_id = ${ctx.workspace.id} and (
      exists (select 1 from contact x where x.id = ${c.id} and d.object = 'contact' and (x.custom -> d.key)::text like '%' || f.id || '%')
      or exists (select 1 from lead x where x.contact_id = ${c.id} and d.object = 'lead' and (x.custom -> d.key)::text like '%' || f.id || '%'))`)).rows as Array<{ id: string; file_key: string }>;
    const theirLeads = (await db.execute(sql`select id from lead where contact_id = ${c.id}`)).rows as Array<{ id: string }>;
    const label = `Erased person C-${String(c.number).padStart(4, '0')}`;
    await db.transaction(async (tx) => {
      // What they agreed to stays as proof, without saying who: their number, e-mail and anything typed by hand go.
      await tx.execute(sql`update consent_record r set phone = null, email = null, note = null, page_url = null, contact_id = ${c.id}, told = case when way in ('form', 'booking', 'api') then told end where ${aboutPerson(ctx.workspace.id, c)}`);
      // Which campaigns they got stays countable without saying who they were. An opt-out is kept: it stops anyone messaging them again.
      await tx.execute(sql`update campaign_recipient set name = ${label}, address = 'erased-' || id, params = '{}' where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})`);
      await tx.execute(sql`delete from social_chat where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})`);
      await tx.execute(sql`update contact set name = ${label}, phone = null, alt_phone = null, email = null, address = null, notes = null, company = null, custom = '{}'::jsonb where id = ${c.id}`);
      await tx.execute(sql`update lead set name = ${label}, phone = '0000000000', alt_phone = null, email = null, requirements = null, locality = null, lat = null, lng = null, custom = '{}'::jsonb where contact_id = ${c.id}`);
      await relink(tx, ctx.workspace.id, 'contact', c.id, { id: c.id, label });
      for (const l of theirLeads) await relink(tx, ctx.workspace.id, 'lead', l.id, { id: l.id, label });
      await tx.execute(sql`update lead_activity set body = '[erased]' where lead_id in (select id from lead where contact_id = ${c.id})`);
      await tx.execute(sql`update contact_activity set body = '[erased]' where contact_id = ${c.id}`);
      await tx.execute(sql`update site_visit set contact_name = ${label}, contact_phone = null, address = null, landmark = null, gate_note = null, maps_url = null, lat = null, lng = null, geo_from = null, check_in_lat = null, check_in_lng = null, check_out_lat = null, check_out_lng = null where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})`);
      await tx.execute(sql`update site_visit_note set body = '[erased]' where visit_id in (select id from site_visit where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id}))`);
      await tx.execute(sql`delete from record_summary where lead_id in (select id from lead where contact_id = ${c.id}) or deal_id in (select id from deal where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id})) or project_id in (select id from project where contact_id = ${c.id})`);
      // Automations: who a run was for, what they were asked about, and the last message another system sent about them.
      const theirs = sql`(select ${c.id}::uuid union select id from lead where contact_id = ${c.id} union select id from deal where contact_id = ${c.id} or lead_id in (select id from lead where contact_id = ${c.id}) union select id from project where contact_id = ${c.id})`;
      await tx.execute(sql`update automation_run set record_label = ${label}, message = null where record_id in ${theirs} and automation_id in (select id from automation where workspace_id = ${ctx.workspace.id})`);
      await tx.execute(sql`update automation_approval set record_label = ${label}, message = '[erased]', comment = null where record_id in ${theirs} and workspace_id = ${ctx.workspace.id}`);
      await tx.execute(sql`update automation set last_hook = null where workspace_id = ${ctx.workspace.id}`);
      await tx.execute(sql`update quotation set client_phone = null, client_email = null where contact_id = ${c.id}`);
      await tx.execute(sql`update project set client_phone = null, lat = null, lng = null where contact_id = ${c.id}`);
    });
    for (const f of files) {
      await db.execute(sql`delete from custom_file where id = ${f.id}`);
      await rm(filePath(f.file_key), { force: true });
    }
    return { contact: { id: c.id, name: label } };
  });
}
