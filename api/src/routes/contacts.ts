import { placeName } from '../lib/city.js';
import { emailLog, sendRecordEmail } from '../lib/messages.js';
import { CONTACT_HISTORY_FIELDS, logPropertyChanges } from '../lib/property-history.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { labelOf, leadOptionKeys, leadOptions } from '../modules/lead-options.js';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { now } from '../lib/clock.js';
import { sendSms } from '../lib/sms.js';
import { plainMove } from './deals.js';
import { summarise } from './projects.js';
import { sendFromOrgNumber } from './whatsapp.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { relink } from '../lib/field-links.js';
import { db } from '../db/client.js';
import { dueNotBilled } from '../lib/figures.js';
import { contactBase } from '../lib/counts.js';
import { project, projectStage, vendorProfile, contact, contactActivity, contactTag, contactTagLink, duplicateDecision, deal, lead, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound, HttpError } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { canSeeRecord, recordScope, mayOpen } from '../lib/record-access.js';
import { isValidGstin, stateKeys } from '../modules/india.js';

export const contactTypes = [
  { key: 'client', label: 'Client' },
  { key: 'builder', label: 'Builder or developer' },
  { key: 'channel_partner', label: 'Channel partner' },
  { key: 'referrer', label: 'Referrer' },
  { key: 'consultant', label: 'Architect or consultant' },
  { key: 'vendor', label: 'Vendor or supplier' },
  { key: 'contractor', label: 'Contractor' },
  { key: 'other', label: 'Other' },
] as const;
const typeKeys = contactTypes.map((t) => t.key) as [string, ...string[]];
export const contactNumber = (n: number) => `C-${String(n).padStart(4, '0')}`;

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const phone = z
  .string()
  .trim()
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = normalizePhone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
      return z.NEVER;
    }
    return n;
  });

const fields = {
  type: z.enum(typeKeys),
  name: z.string().trim().min(1, 'Enter a name.').max(120),
  company: text(160),
  phone,
  altPhone: phone,
  email: z.string().trim().toLowerCase().nullish().transform((v) => v || null).pipe(z.email('Enter a valid email address.').nullable()),
  city: text(80).transform(placeName),
  address: text(500),
  state: z.enum(stateKeys).nullish(),
  gstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN (15 characters, check character must match).'),
  commissionPercent: z.number().min(0).max(100).nullish(),
  notes: text(4000),
  ownerId: z.string().nullish(),
};

export async function nextNumber(tx: typeof db, workspaceId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${workspaceId}`}))`);
  const [max] = await tx.select({ value: sql<number>`coalesce(max(${contact.number}), 0)::int` }).from(contact).where(eq(contact.workspaceId, workspaceId));
  return (max?.value ?? 0) + 1;
}

/** Finds a contact by phone in the firm, or creates a client from the given details. Used when a lead converts. */
export async function findOrCreateClient(ctx: WorkspaceContext, input: { name: string; phone: string | null; email: string | null; city: string | null; ownerId: string | null }) {
  if (input.phone) {
    const [existing] = await db
      .select({ id: contact.id })
      .from(contact)
      .where(and(eq(contact.workspaceId, ctx.workspace.id), or(eq(contact.phone, input.phone), eq(contact.altPhone, input.phone))))
      .limit(1);
    if (existing) return existing.id;
  }
  return db.transaction(async (tx) => {
    const number = await nextNumber(tx as unknown as typeof db, ctx.workspace.id);
    const [row] = await tx
      .insert(contact)
      .values({ workspaceId: ctx.workspace.id, number, type: 'client', ...input, createdBy: ctx.user.id })
      .returning({ id: contact.id });
    return row!.id;
  });
}

/** Fields a person can pick per side when merging (HubSpot's "Customize properties"). */
export const MERGE_FIELDS = ['name', 'type', 'phone', 'altPhone', 'email', 'company', 'city', 'address', 'state', 'gstin', 'ownerId'] as const;
type Contact = typeof contact.$inferSelect;

/** Every column that names a contact and simply moves with a merge. contact_tag_link, contact_relation and vendor_profile are handled on their own. */
export const CONTACT_LINKS = [
  ['referral_commission', 'contact_id'],
  ['campaign_recipient', 'contact_id'],
  ['client_portal', 'contact_id'],
  ['consent_record', 'contact_id'],
  ['contact_activity', 'contact_id'],
  ['custom_record', 'contact_id'],
  ['customer_advance', 'contact_id'],
  ['deal', 'contact_id'],
  ['document', 'contact_id'],
  ['expense', 'vendor_id'],
  ['invoice', 'contact_id'],
  ['labour_attendance', 'contractor_id'],
  ['lead', 'contact_id'],
  ['lead', 'referred_by_id'],
  ['portal_message', 'contact_id'],
  ['project', 'contact_id'],
  ['project_warranty', 'vendor_id'],
  ['punch_item', 'vendor_id'],
  ['punch_share', 'vendor_id'],
  ['purchase_bill', 'vendor_id'],
  ['purchase_order', 'vendor_id'],
  ['quotation', 'contact_id'],
  ['quote_library_item', 'vendor_id'],
  ['recurring_invoice', 'contact_id'],
  ['site_visit', 'contact_id'],
  ['social_chat', 'contact_id'],
  ['task', 'contact_id'],
  ['vendor_credit', 'vendor_id'],
  ['vendor_rate', 'vendor_id'],
  ['warranty_claim', 'vendor_id'],
] as const;

/** Moves every link from other to keep, sets the chosen values, records the other's number, archives the other and logs the merge. */
async function mergeContacts(ctx: WorkspaceContext, keep: Contact, other: Contact, values: Partial<Record<(typeof MERGE_FIELDS)[number], 'keep' | 'other'>>) {
  await db.transaction(async (tx) => {
    for (const [t, col] of CONTACT_LINKS) await tx.execute(sql`update ${sql.identifier(t)} set ${sql.identifier(col)} = ${keep.id} where ${sql.identifier(col)} = ${other.id}`);
    await tx.execute(sql`insert into contact_tag_link (contact_id, tag_id) select ${keep.id}, tag_id from contact_tag_link where contact_id = ${other.id} on conflict do nothing`);
    await tx.execute(sql`delete from contact_tag_link where contact_id = ${other.id}`);
    // How they relate to other people: the same relation twice, or one between the two, is dropped.
    await tx.execute(sql`delete from contact_relation r where (r.from_id = ${other.id} and (r.to_id = ${keep.id} or exists (select 1 from contact_relation k where k.from_id = ${keep.id} and k.to_id = r.to_id and k.label = r.label)))
      or (r.to_id = ${other.id} and (r.from_id = ${keep.id} or exists (select 1 from contact_relation k where k.to_id = ${keep.id} and k.from_id = r.from_id and k.label = r.label)))`);
    await tx.execute(sql`update contact_relation set from_id = ${keep.id} where from_id = ${other.id}`);
    await tx.execute(sql`update contact_relation set to_id = ${keep.id} where to_id = ${other.id}`);
    // Vendor details (GST treatment, MSME, bank): the kept contact's own, else the other's.
    const profiles = await tx.select().from(vendorProfile).where(inArray(vendorProfile.contactId, [keep.id, other.id]));
    const [mine, theirs] = [profiles.find((x) => x.contactId === keep.id), profiles.find((x) => x.contactId === other.id)];
    if (theirs && !mine) await tx.update(vendorProfile).set({ contactId: keep.id }).where(eq(vendorProfile.id, theirs.id));
    else if (theirs && mine) {
      const filled = Object.fromEntries(Object.entries(theirs).filter(([k, v]) => v !== null && mine[k as keyof typeof mine] === null));
      await tx.delete(vendorProfile).where(eq(vendorProfile.id, theirs.id));
      if (Object.keys(filled).length) await tx.update(vendorProfile).set(filled).where(eq(vendorProfile.id, mine.id));
    }
    const pick = <K extends (typeof MERGE_FIELDS)[number]>(f: K) => (values[f] === 'other' ? (other[f] ?? keep[f]) : (keep[f] ?? other[f]));
    const phone = pick('phone');
    // The phone that did not win is kept as the alternate number, so neither is lost.
    const losing = phone === keep.phone ? other.phone : keep.phone;
    const altPhone = values.altPhone ? pick('altPhone') : (keep.altPhone ?? (losing && losing !== phone ? losing : other.altPhone));
    await tx
      .update(contact)
      .set({
        name: pick('name'),
        type: pick('type'),
        phone,
        altPhone: altPhone === phone ? null : altPhone,
        email: pick('email'),
        company: pick('company'),
        companyId: keep.companyId ?? other.companyId,
        city: pick('city'),
        address: pick('address'),
        state: pick('state'),
        gstin: pick('gstin'),
        commissionPercent: keep.commissionPercent ?? other.commissionPercent,
        custom: { ...other.custom, ...Object.fromEntries(Object.entries(keep.custom).filter(([, v]) => v !== null && v !== '')) },
        ownerId: pick('ownerId'),
        notes: [keep.notes, other.notes].filter(Boolean).join('\n\n') || null,
        mergedNumbers: [...new Set([...keep.mergedNumbers, other.number, ...other.mergedNumbers])],
      })
      .where(eq(contact.id, keep.id));
    await relink(tx, ctx.workspace.id, 'contact', other.id, { id: keep.id, label: pick('name') });
    await tx.update(contact).set({ archivedAt: now(), notes: `Merged into ${contactNumber(keep.number)} ${keep.name}` }).where(eq(contact.id, other.id));
    const [x, y] = [keep, other].sort((p, q) => (p.id < q.id ? -1 : 1)) as [Contact, Contact];
    await tx.insert(duplicateDecision).values({ workspaceId: ctx.workspace.id, kind: 'merged', aId: x.id, bId: y.id, keptId: keep.id, aLabel: `${contactNumber(x.number)} ${x.name}`, bLabel: `${contactNumber(y.number)} ${y.name}`, decidedBy: ctx.user.id });
  });
}

export async function loadContact(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Contact');
  const [row] = await db.select().from(contact).where(and(eq(contact.id, parsed.data), eq(contact.workspaceId, ctx.workspace.id)));
  if (!row || !(await mayOpen(ctx, 'contact', row))) throw notFound('Contact');
  return row;
}


/**
 * Lifecycle, worked out from linked records and never typed in (HubSpot's lifecycle stage):
 * Vendor, Client (a running project or a booked deal), Past client (projects done), Prospect (open deal), Lost, Enquiry.
 */
export const lifecycleSql = (id: unknown) => sql<string>`case
  when exists (select 1 from purchase_order po where po.vendor_id = ${id}) or exists (select 1 from contact_tag_link l join contact_tag t on t.id = l.tag_id where l.contact_id = ${id} and t.name in ('Vendor','Supplier','Contractor','Labour')) then 'vendor'
  when exists (select 1 from project p where p.contact_id = ${id} and p.status in ('planning','in_progress','on_hold')) or exists (select 1 from deal d join pipeline_stage s on s.id = d.stage_id where d.contact_id = ${id} and s.kind = 'won' and not exists (select 1 from project p2 where p2.deal_id = d.id and p2.status = 'completed')) then 'client'
  when exists (select 1 from project p where p.contact_id = ${id} and p.status = 'completed') then 'past_client'
  when exists (select 1 from deal d join pipeline_stage s on s.id = d.stage_id where d.contact_id = ${id} and s.kind = 'open' and d.archived_at is null) then 'prospect'
  when exists (select 1 from lead l where l.contact_id = ${id} and l.archived_at is null and l.status not in ('converted','unqualified')) then 'enquiry'
  when exists (select 1 from deal d join pipeline_stage s on s.id = d.stage_id where d.contact_id = ${id} and s.kind = 'lost') or exists (select 1 from lead l where l.contact_id = ${id} and l.status = 'unqualified') then 'lost'
  else 'other' end`;

/** Some events are written on both the lead and its deal; on the person's page each is told once. */
const once = <T extends { type: string; body: string; createdAt: string | Date }>(all: T[]) => {
  const rows = all.map((a) => ({ ...a, body: plainMove(a.body) }));
  return rows.filter((a, i) => !rows.slice(0, i).some((b) => b.type === a.type && b.body === a.body && Math.abs(+new Date(b.createdAt) - +new Date(a.createdAt)) < 5000));
};

const q2 = async (query: ReturnType<typeof sql>) => ((await db.execute(query)) as unknown as { rows: unknown[] }).rows;

export async function contactRoutes(app: FastifyInstance) {
  app.get('/api/contacts/options', async (request) => {
    await requireMember(request);
    return { types: contactTypes };
  });

  app.get('/api/contacts', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const q = z
      .object({ q: z.string().trim().max(100).optional(), type: z.enum(typeKeys).optional(), pageSize: z.coerce.number().int().min(1).max(1000).default(50) })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [contactBase(ctx)];
    if (q.type) filters.push(eq(contact.type, q.type));
    if (q.q) {
      const digits = q.q.replace(/\D/g, '');
      // Every word must match somewhere ("TEST Anj" finds "TEST DATA - Anjali Rao").
      const words = q.q.split(/\s+/).filter(Boolean).slice(0, 6);
      const like = (w: string) => `%${w.replace(/[%_\\]/g, '\\$&')}%`;
      filters.push(
        or(
          and(...words.map((w) => or(ilike(contact.name, like(w)), ilike(contact.company, like(w)), ilike(contact.city, like(w))))),
          digits.length >= 3 ? ilike(contact.phone, `%${digits}%`) : undefined,
          // "C-0012" finds the contact by its number, or the contact it was merged into.
          /^c-?\d+$/i.test(q.q.trim()) && digits ? or(eq(contact.number, Number(digits)), sql`${Number(digits)} = any(${contact.mergedNumbers})`) : undefined,
        ),
      );
    }
    const contacts = await db
      .select({ id: contact.id, number: contact.number, type: contact.type, name: contact.name, custom: contact.custom, company: contact.company, phone: contact.phone, email: contact.email, city: contact.city, ownerId: contact.ownerId, ownerName: user.name, createdAt: contact.createdAt,
        // HubSpot's Last activity date and the expand arrow's linked records.
        lastActivityAt: sql<string | null>`greatest((select max(la.created_at) from lead_activity la join lead l on l.id = la.lead_id where l.contact_id = ${contact.id}), (select max(da.created_at) from deal_activity da join deal d on d.id = da.deal_id where d.contact_id = ${contact.id}), (select max(ca.created_at) from contact_activity ca where ca.contact_id = ${contact.id}))`,
        leadCount: sql<number>`(select count(*)::int from lead l where l.contact_id = ${contact.id} and l.archived_at is null)`,
        dealCount: sql<number>`(select count(*)::int from deal d where d.contact_id = ${contact.id})`,
        projectCount: sql<number>`(select count(*)::int from project p where p.contact_id = ${contact.id})`,
        tags: sql<string[]>`coalesce((select array_agg(t.name order by t.position) from contact_tag_link l join contact_tag t on t.id = l.tag_id where l.contact_id = ${contact.id}), '{}')`,
        lifecycle: lifecycleSql(contact.id) })
      .from(contact)
      .leftJoin(user, eq(user.id, contact.ownerId))
      .where(and(...filters))
      .orderBy(asc(contact.name))
      .limit(q.pageSize);
    return { contacts };
  });

  app.post('/api/contacts', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.create');
    const body = z.object({ ...fields, type: fields.type.default('client'), allowDuplicate: z.boolean().optional() }).parse(request.body);
    const { allowDuplicate, ...values } = body;
    if (values.phone && !allowDuplicate) {
      const [dup] = await db
        .select({ id: contact.id, number: contact.number, name: contact.name })
        .from(contact)
        .where(and(eq(contact.workspaceId, ctx.workspace.id), or(eq(contact.phone, values.phone), eq(contact.altPhone, values.phone))))
        .limit(1);
      if (dup) return reply.code(409).send({ code: 'duplicate', message: `${dup.name} (${contactNumber(dup.number)}) already has this phone number.`, duplicate: dup });
    }
    const custom = await cleanCustom(ctx.workspace.id, 'contact', customBody.parse((request.body as { custom?: unknown } | null)?.custom), null);
    const created = await db.transaction(async (tx) => {
      const number = await nextNumber(tx as unknown as typeof db, ctx.workspace.id);
      const [row] = await tx
        .insert(contact)
        .values({ ...values, custom, ownerId: values.ownerId === undefined ? ctx.user.id : values.ownerId, workspaceId: ctx.workspace.id, number, createdBy: ctx.user.id })
        .returning();
      return row!;
    });
    return reply.code(201).send({ contact: created });
  });

  app.get<{ Params: { id: string } }>('/api/contacts/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const row = await loadContact(ctx, request.params.id);
    const [leads, referred, deals] = await Promise.all([
      db.select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, createdAt: lead.createdAt }).from(lead).where(and(eq(lead.contactId, row.id), isNull(lead.archivedAt))).orderBy(desc(lead.createdAt)),
      db.select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, createdAt: lead.createdAt }).from(lead).where(and(eq(lead.referredById, row.id), isNull(lead.archivedAt))).orderBy(desc(lead.createdAt)),
      // Set aside or archived, a deal is not where the lead stands.
      db.select({ id: deal.id, leadId: deal.leadId, number: deal.number, name: deal.name, value: deal.value, stageId: deal.stageId, closedAt: deal.closedAt, stage: sql<string>`(select name from pipeline_stage where id = ${deal.stageId})`, kind: sql<string>`(select kind from pipeline_stage where id = ${deal.stageId})` }).from(deal).where(and(eq(deal.contactId, row.id), isNull(deal.archivedAt))).orderBy(desc(deal.createdAt)),
    ]);
    // Everything this person has touched, as HubSpot shows associations: leads, deals, projects, visits, quotes, money, POs, files.
    const q = async <T,>(query: ReturnType<typeof sql>) => ((await db.execute(query)) as unknown as { rows: T[] }).rows;
    const [tags, life, projects, visits, quotes, invoices, payments, orders, documents, activity, company, warranties] = await Promise.all([
      q<{ id: string; name: string; color: string }>(sql`select t.id, t.name, t.color from contact_tag_link l join contact_tag t on t.id = l.tag_id where l.contact_id = ${row.id} order by t.position`),
      q<{ lifecycle: string }>(sql`select ${lifecycleSql(row.id)} as lifecycle`),
      q<{ id: string; status: (typeof project.$inferSelect)['status']; targetDate: string | null }>(sql`select id, number, name, status, site_address as "siteAddress", contract_value::float as "contractValue", start_date as "startDate", target_date::text as "targetDate" from project where contact_id = ${row.id} order by created_at desc`),
      q(sql`select v.id, v.number, v.purpose, v.status, v.scheduled_at as "scheduledAt", v.address, (select name from "user" where id = v.assigned_to) as "assignedName" from site_visit v where v.contact_id = ${row.id} or v.lead_id in (select id from lead where contact_id = ${row.id}) or v.deal_id in (select id from deal where contact_id = ${row.id}) or v.project_id in (select id from project where contact_id = ${row.id}) order by v.scheduled_at desc limit 50`),
      q(sql`select id, number, version, title, status, total::float as total, sent_at as "sentAt" from quotation where contact_id = ${row.id} or deal_id in (select id from deal where contact_id = ${row.id}) order by created_at desc limit 50`),
      q(sql`select i.id, i.number, i.kind, i.status, i.total::float as total, i.invoice_date as "invoiceDate", i.due_date as "dueDate", f.received::float as paid, f.credited::float as credited from invoice i join figures_invoice f on f.id = i.id where i.contact_id = ${row.id} order by i.created_at desc limit 50`),
      q<{ received: number; billed: number; due: number; overdue: number; advance: number; credited: number; refunded: number }>(sql`select (select coalesce(sum(f.credited), 0)::float from figures_invoice f left join project pr on pr.id = f.project_id where coalesce(f.contact_id, pr.contact_id) = ${row.id}) as credited, received::float as received, billed::float as billed, due::float as due, overdue_invoices as overdue, (advance_unused + unapplied)::float as advance, refunded::float as refunded from figures_contact where id = ${row.id}`),
      q(sql`select id, number, status, total::float as total, order_date as "orderDate" from purchase_order where vendor_id = ${row.id} order by created_at desc limit 50`),
      q(sql`select id, title, category, status, updated_at as "updatedAt" from document where deleted_at is null and (contact_id = ${row.id} or lead_id in (select id from lead where contact_id = ${row.id}) or deal_id in (select id from deal where contact_id = ${row.id}) or project_id in (select id from project where contact_id = ${row.id})) order by updated_at desc limit 50`),
      q(sql`select * from (
          select a.id, a.type, a.body, a.created_at as "createdAt", 'lead' as "on", l.id as "recordId", u.name as "authorName" from lead_activity a join lead l on l.id = a.lead_id left join "user" u on u.id = a.created_by where l.contact_id = ${row.id} and l.archived_at is null
          union all
          select a.id, a.type, a.body, a.created_at, 'deal', d.id, u.name from deal_activity a join deal d on d.id = a.deal_id left join "user" u on u.id = a.created_by where d.contact_id = ${row.id}
          union all
          select a.id, a.type, case when a.outcome is not null and a.outcome not in ('campaign', 'automation') then a.outcome || ': ' || a.body else a.body end, a.created_at, 'contact', a.contact_id, u.name from contact_activity a left join "user" u on u.id = a.created_by where a.contact_id = ${row.id}
        ) x order by "createdAt" desc limit 100`),
      row.companyId ? q<{ id: string; name: string }>(sql`select id, name from company where id = ${row.companyId}`) : Promise.resolve([]),
      // What this vendor has guaranteed, and the open claims against it.
      q(sql`select w.id, w.item, w.ends_on as "endsOn", p.id as "projectId", p.name as "projectName", (select count(*)::int from warranty_claim c where c.warranty_id = w.id and c.status <> 'closed') as "openClaims" from project_warranty w join project p on p.id = w.project_id where w.vendor_id = ${row.id} order by w.ends_on desc limit 100`),
    ]);
    const today = new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
    const stages = projects.length ? await db.select().from(projectStage).where(inArray(projectStage.projectId, projects.map((p) => p.id))) : [];
    // Billed, received and due come from the one source of figures, so they match the invoices, projects and Reports.
    const fig = payments[0];
    return {
      contact: row,
      tags,
      lifecycle: life[0]?.lifecycle ?? 'other',
      company: company[0] ?? null,
      leads,
      referred,
      deals,
      // Late, on time or waiting for handover: worked out as the project's own page does.
      projects: projects.map((p) => ({ ...p, ...summarise(stages.filter((s) => s.projectId === p.id), p, today) })),
      visits,
      quotations: quotes,
      invoices,
      orders,
      warranties: ctx.permissions.has('projects.view') ? warranties : [],
      documents,
      activity: once(activity as Array<{ type: string; body: string; createdAt: string | Date }>),
      money: {
        credited: Number(fig?.credited ?? 0),
        invoiced: Number(fig?.billed ?? 0),
        // What came in, and what was returned: together they are the figures' received.
        received: Number(fig?.received ?? 0) + Number(fig?.refunded ?? 0),
        refunded: Number(fig?.refunded ?? 0),
        due: Number(fig?.due ?? 0),
        overdueInvoices: Number(fig?.overdue ?? 0),
        advanceUnused: Number(fig?.advance ?? 0),
        /** Fallen due by a project's payment schedule, on no invoice yet. */
        dueNotBilled: (await dueNotBilled(ctx.workspace.id, row.id)).amount,
        contractValue: Number((await db.execute(sql`select coalesce(sum(contract), 0)::float as v from figures_project f where contact_id = ${row.id} and (select status from project where id = f.id) <> 'cancelled'`)).rows[0]?.v ?? 0),
      },
    };
  });

  /** Set a contact's relationship tags. */
  app.put<{ Params: { id: string } }>('/api/contacts/:id/tags', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const current = await loadContact(ctx, request.params.id);
    const { tagIds } = z.object({ tagIds: z.array(z.uuid()).max(30) }).parse(request.body);
    const valid = tagIds.length ? await db.select({ id: contactTag.id }).from(contactTag).where(and(eq(contactTag.workspaceId, ctx.workspace.id), inArray(contactTag.id, tagIds))) : [];
    await db.transaction(async (tx) => {
      await tx.delete(contactTagLink).where(eq(contactTagLink.contactId, current.id));
      if (valid.length) await tx.insert(contactTagLink).values(valid.map((t) => ({ contactId: current.id, tagId: t.id })));
    });
    return { ok: true };
  });

  /** The firm's relationship tags (Settings). */
  app.get('/api/contact-tags', async (request) => {
    const ctx = await requireMember(request);
    const tags = await db.select().from(contactTag).where(eq(contactTag.workspaceId, ctx.workspace.id)).orderBy(asc(contactTag.position), asc(contactTag.name));
    return { tags };
  });

  app.post('/api/contact-tags', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ name: z.string().trim().min(1).max(40), color: z.string().max(20).default('gray') }).parse(request.body);
    const [row] = await db.insert(contactTag).values({ ...body, workspaceId: ctx.workspace.id, position: 99 }).returning();
    return reply.code(201).send({ tag: row });
  });

  app.patch<{ Params: { id: string } }>('/api/contact-tags/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ name: z.string().trim().min(1).max(40), color: z.string().max(20), position: z.number().int() }).partial().parse(request.body);
    const [row] = await db.update(contactTag).set(body).where(and(eq(contactTag.id, request.params.id), eq(contactTag.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw badRequest('That tag does not exist.');
    return { tag: row };
  });

  app.delete<{ Params: { id: string } }>('/api/contact-tags/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    await db.delete(contactTag).where(and(eq(contactTag.id, request.params.id), eq(contactTag.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });

  /** Log a note, call (with outcome), WhatsApp, e-mail or meeting on the contact (HubSpot's record composer). */
  app.post<{ Params: { id: string } }>('/api/contacts/:id/activities', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const row = await loadContact(ctx, request.params.id);
    const body = z
      .object({
        type: z.enum(['note', 'call', 'email', 'whatsapp', 'meeting', 'sms']),
        body: z.string().trim().max(4000).default(''),
        outcome: z.enum(leadOptionKeys.callOutcome).nullish(),
        subject: z.string().trim().max(200).optional(),
        send: z.boolean().optional(),
        template: z.object({ name: z.string().min(1).max(512), language: z.string().min(2).max(15), params: z.array(z.string().max(1000)).max(20).default([]) }).optional(),
      })
      .refine((b) => b.body || b.outcome, 'Write what happened.')
      .parse(request.body);
    if (body.type === 'email' && body.send) {
      await sendRecordEmail(ctx, row.email, body.subject || ctx.workspace.name, body.body);
      body.body = emailLog(body.subject || ctx.workspace.name, body.body);
    }
    if (body.type === 'sms' && body.send) await sendSms(row.phone, body.body);
    if (body.type === 'whatsapp' && body.send) {
      if (!row.phone) throw badRequest('Add a phone number to this contact first.');
      await sendFromOrgNumber(ctx.workspace.id, row.phone, body.body, body.template);
    }
    const outcome = body.type === 'call' && body.outcome ? labelOf(leadOptions.callOutcomes, body.outcome) : body.type === 'whatsapp' && !body.send ? 'opened' : null;
    const [created] = await db.insert(contactActivity).values({ workspaceId: ctx.workspace.id, contactId: row.id, type: body.type, body: body.body, outcome, written: body.type === 'note', createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ activity: created });
  });

  /**
   * Duplicates manager (HubSpot): contacts that look like the same person, by phone, e-mail or the same name in the
   * same city. Pairs someone marked "not duplicates" stay hidden. Checked live on every visit.
   */
  app.get('/api/contacts/duplicates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const rows = await q2(sql`select a.id as "aId", a.name as "aName", a.number as "aNumber", a.phone as "aPhone", a.email as "aEmail", a.created_at as "aCreated", ua.name as "aOwner",
        b.id as "bId", b.name as "bName", b.number as "bNumber", b.phone as "bPhone", b.email as "bEmail", b.created_at as "bCreated", ub.name as "bOwner",
        case when a.phone is not null and (a.phone = b.phone or a.phone = b.alt_phone or a.alt_phone = b.phone) then 'phone'
             when a.email is not null and lower(a.email) = lower(b.email) then 'email' else 'name' end as reason
      from contact a join contact b on a.workspace_id = b.workspace_id and a.id < b.id
      left join "user" ua on ua.id = a.owner_id left join "user" ub on ub.id = b.owner_id
      where a.workspace_id = ${ctx.workspace.id} and a.archived_at is null and b.archived_at is null
        and ((a.phone is not null and (a.phone = b.phone or a.phone = b.alt_phone or a.alt_phone = b.phone))
          or (a.email is not null and lower(a.email) = lower(b.email))
          or (lower(trim(a.name)) = lower(trim(b.name)) and a.city is not null and lower(a.city) = lower(b.city)))
        and not exists (select 1 from duplicate_decision d where d.workspace_id = a.workspace_id and d.kind = 'rejected' and d.a_id = a.id and d.b_id = b.id)
      order by a.name limit 500`);
    return { pairs: rows, checkedAt: now().toISOString() };
  });

  /** "Reject": these two are different people. Hidden from the list; undo from History within 14 days. */
  app.post('/api/contacts/duplicates/reject', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const { pairs } = z.object({ pairs: z.array(z.object({ aId: z.uuid(), bId: z.uuid() })).min(1).max(500) }).parse(request.body);
    for (const p of pairs) {
      const [x, y] = [p.aId, p.bId].sort() as [string, string];
      const [a, b] = await Promise.all([loadContact(ctx, x), loadContact(ctx, y)]);
      await db.insert(duplicateDecision).values({ workspaceId: ctx.workspace.id, kind: 'rejected', aId: a.id, bId: b.id, aLabel: `${contactNumber(a.number)} ${a.name}`, bLabel: `${contactNumber(b.number)} ${b.name}`, decidedBy: ctx.user.id });
    }
    return { rejected: pairs.length };
  });

  app.get('/api/contacts/duplicates/history', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const rows = await q2(sql`select d.id, d.kind, d.a_label as "aLabel", d.b_label as "bLabel", d.kept_id as "keptId", d.created_at as "createdAt", u.name as "by",
        (d.kind = 'rejected' and d.created_at > now() - interval '14 days') as "canUndo"
      from duplicate_decision d left join "user" u on u.id = d.decided_by
      where d.workspace_id = ${ctx.workspace.id} order by d.created_at desc limit 200`);
    return { history: rows };
  });

  app.delete<{ Params: { id: string } }>('/api/contacts/duplicates/history/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const id = z.uuid().parse(request.params.id);
    const gone = await db
      .delete(duplicateDecision)
      .where(and(eq(duplicateDecision.id, id), eq(duplicateDecision.workspaceId, ctx.workspace.id), eq(duplicateDecision.kind, 'rejected'), sql`${duplicateDecision.createdAt} > now() - interval '14 days'`))
      .returning({ id: duplicateDecision.id });
    if (!gone.length) throw badRequest('Only a rejection from the last 14 days can be undone.');
    return reply.code(204).send();
  });

  /** Merge another contact into this one. values picks, per field, whose value survives (default: this one's, blanks filled from the other). */
  app.post<{ Params: { id: string } }>('/api/contacts/:id/merge', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const keep = await loadContact(ctx, request.params.id);
    const { otherId, values } = z.object({ otherId: z.uuid(), values: z.partialRecord(z.enum(MERGE_FIELDS), z.enum(['keep', 'other'])).default({}) }).parse(request.body);
    const other = await loadContact(ctx, otherId);
    if (other.id === keep.id) throw badRequest('Choose a different contact to merge.');
    await mergeContacts(ctx, keep, other, values);
    return { ok: true, keptId: keep.id };
  });

  /** HubSpot's bulk merge: each pair keeps the record picked by the criteria, the other is merged into it. Cannot be undone. */
  app.post('/api/contacts/duplicates/merge-all', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const body = z
      .object({
        pairs: z.array(z.object({ aId: z.uuid(), bId: z.uuid() })).min(1).max(200),
        criteria: z.enum(['recent_activity', 'oldest_activity', 'created_first', 'created_last', 'recently_updated']).default('recent_activity'),
      })
      .parse(request.body);
    let merged = 0;
    const skipped: string[] = [];
    for (const p of body.pairs) {
      const a = await loadContact(ctx, p.aId).catch(() => null);
      const b = await loadContact(ctx, p.bId).catch(() => null);
      // A record merged away earlier in this batch is archived: skip pairs that touch it.
      if (!a || !b || a.archivedAt || b.archivedAt) {
        skipped.push(`${p.aId}/${p.bId}`);
        continue;
      }
      const activity = async (id: string) => {
        const [r] = await q2(sql`select max(la.created_at) as at from lead_activity la join lead l on l.id = la.lead_id where l.contact_id = ${id}`);
        const at = (r as { at: string | null } | undefined)?.at;
        return at ? new Date(at).getTime() : 0;
      };
      const t = (d: Date) => d.getTime();
      let keepA: boolean;
      if (body.criteria === 'created_first') keepA = t(a.createdAt) <= t(b.createdAt);
      else if (body.criteria === 'created_last') keepA = t(a.createdAt) >= t(b.createdAt);
      else if (body.criteria === 'recently_updated') keepA = t(a.updatedAt) >= t(b.updatedAt);
      else {
        const [x, y] = await Promise.all([activity(a.id), activity(b.id)]);
        const ax = Math.max(x, t(a.updatedAt));
        const by = Math.max(y, t(b.updatedAt));
        keepA = body.criteria === 'recent_activity' ? ax >= by : ax <= by;
      }
      await mergeContacts(ctx, keepA ? a : b, keepA ? b : a, {});
      merged++;
    }
    return { merged, skipped: skipped.length };
  });

  app.patch<{ Params: { id: string } }>('/api/contacts/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const current = await loadContact(ctx, request.params.id);
    const raw = (request.body ?? {}) as Record<string, unknown>;
    const body = z.object(fields).partial().parse(raw);
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'contact', customIn, current.custom);
    if (customNext) await db.update(contact).set({ custom: customNext }).where(eq(contact.id, current.id));
    const changes = Object.fromEntries(Object.entries(body).filter(([k]) => k in raw));
    if (changes.ownerId) {
      const ok = (await db.execute(sql`select 1 from membership where workspace_id = ${ctx.workspace.id} and user_id = ${changes.ownerId} and status = 'active'`)).rows.length;
      if (!ok) throw badRequest('The owner must be an active user in your organization.');
    }
    const [updated] = await db.update(contact).set(changes).where(eq(contact.id, current.id)).returning();
    // A corrected number or email reaches the person's leads that still had the old one, so nobody calls the wrong number.
    for (const f of ['phone', 'email'] as const) {
      if (f in changes && current[f] && updated![f] && updated![f] !== current[f]) await db.update(lead).set({ [f]: updated![f] }).where(and(eq(lead.contactId, current.id), eq(lead[f], current[f]!)));
    }
    await logPropertyChanges({ workspaceId: ctx.workspace.id, recordType: 'contact', recordId: current.id, before: current, after: updated as Record<string, unknown>, fields: CONTACT_HISTORY_FIELDS.filter((f) => f in changes), userId: ctx.user.id });
    return { contact: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/contacts/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.delete');
    const current = await loadContact(ctx, request.params.id);
    // Contacts are archived, not deleted: no one drops out of the firm's database. The owner can delete for good.
    const permanent = (request.query as { permanent?: string }).permanent === '1';
    if (permanent) {
      if (ctx.role.key !== OWNER_ROLE_KEY) throw new HttpError(403, 'forbidden', 'Only the organization owner can delete a contact for good. Archive it instead.');
      await db.delete(contact).where(eq(contact.id, current.id));
    } else {
      await db.update(contact).set({ archivedAt: now(), archivedBy: ctx.user.id }).where(eq(contact.id, current.id));
    }
    return reply.code(204).send();
  });
}
