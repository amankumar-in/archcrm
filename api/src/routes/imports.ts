// Importing leads and contacts from a spreadsheet. The rows are read once for the check the person sees and again, the
// same way, for the import (lib/import-rows.ts). Each import is kept with what it made, so all of it can be undone.
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, contactActivity, firmAudit, lead, leadActivity, membership, user, vendorProfile } from '../db/schema/index.js';
import { placeName } from '../lib/city.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { readRows, VENDOR_KEYS, type ImportInput, type ImportObject, type Ready } from '../lib/import-rows.js';
import { logPropertyChanges } from '../lib/property-history.js';
import { reasonsFor } from '../lib/reasons.js';
import { leadOptionKeys } from '../modules/lead-options.js';
import { CONTACT_LINKS, contactTypes } from './contacts.js';

const MAX_ROWS = 5000;
const objects = z.enum(['leads', 'contacts']);
const body = z.object({
  cells: z.array(z.array(z.string().max(20_000)).max(200)).min(1, 'The file has no rows.').max(MAX_ROWS + 50, `Import up to ${MAX_ROWS.toLocaleString('en-IN')} rows at a time.`),
  heading: z.number().int().min(-1).optional(),
  columns: z.array(z.string().max(80)).optional(),
  edits: z.record(z.string(), z.string().max(20_000)).default({}),
  words: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  choices: z.record(z.string(), z.enum(['add', 'join', 'new', 'skip'])).default({}),
  all: z.object({ here: z.enum(['add', 'new', 'skip']).optional(), same: z.enum(['join', 'new', 'skip']).optional() }).default({}),
  name: z.string().trim().max(120).nullish(),
  ownerId: z.string().nullish(),
  source: z.enum(leadOptionKeys.source).default('other'),
  type: z.enum(contactTypes.map((x) => x.key) as [string, ...string[]]).default('client'),
});

interface Changed { id: string; before: Record<string, unknown>; after: Record<string, unknown>; activityId: string | null; /** When it was last changed before the import. */ was?: string | null }
/** What an import did, kept on its line in the audit log. */
interface Done { object: ImportObject; at: string; created: string[]; contacts: string[]; updated: Changed[]; undone?: string }

const chunks = <T>(list: T[], size = 400) => Array.from({ length: Math.ceil(list.length / size) }, (_, n) => list.slice(n * size, (n + 1) * size));
/** Dates as they are kept in the record of an import, to compare and put back. */
const flat = (v: unknown) => (v instanceof Date ? v.toISOString() : (v ?? null));
const vendorPart = (values: Record<string, unknown>) => Object.fromEntries(VENDOR_KEYS.filter((k) => values[k] !== undefined).map((k) => [k, values[k]]));

async function mayImport(ctx: WorkspaceContext, obj: ImportObject) {
  assertCan(ctx, obj === 'leads' ? 'leads.create' : 'contacts.create');
  if (!ctx.permissions.has('data.import')) throw badRequest('Your role cannot import data. Ask the owner to allow "Import data".');
}

export async function importRoutes(app: FastifyInstance) {
  const limits = { bodyLimit: 16 * 1024 * 1024 };
  const today = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);

  async function read(ctx: WorkspaceContext, obj: ImportObject, request: unknown) {
    const { name, ownerId: chosen, ...b } = body.parse(request);
    const ownerId = chosen || ctx.user.id;
    const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ownerId), eq(membership.status, 'active')));
    if (!m) throw badRequest('The owner must be an active user in your organization.');
    const input: ImportInput = { ...b, ownerId };
    return { input, name: name || 'a spreadsheet', result: await readRows(ctx, obj, input, today()) };
  }

  /** The rows as they will be saved, and what needs a look. Saves nothing. */
  app.post<{ Params: { object: string } }>('/api/import/:object/check', limits, async (request) => {
    const ctx = await requireMember(request);
    const obj = objects.parse(request.params.object);
    await mayImport(ctx, obj);
    const { ready: _ready, ...shown } = (await read(ctx, obj, request.body)).result;
    return shown;
  });

  app.post<{ Params: { object: string } }>('/api/import/:object', limits, async (request) => {
    const ctx = await requireMember(request);
    const obj = objects.parse(request.params.object);
    await mayImport(ctx, obj);
    const { input, name, result } = await read(ctx, obj, request.body);
    if (!result.ready.length) throw badRequest('There is nothing to import.');
    const from = /\.\w+$/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
    const at = now();
    const done: Done = { object: obj, at: at.toISOString(), created: [], contacts: [], updated: [] };
    const made: Array<{ id: string; name: string; row: number }> = [];
    const fresh = result.ready.filter((r) => !r.existing);
    const old = result.ready.filter((r) => r.existing);
    const id = randomUUID();
    const reasons = obj === 'leads' ? await reasonsFor(ctx.workspace.id, 'unqualified') : [];

    await db.transaction(async (tx) => {
      if (obj === 'leads') await addLeads(tx as unknown as typeof db);
      else await addContacts(tx as unknown as typeof db);
      for (const r of old) await addTo(tx as unknown as typeof db, r);
      await tx.insert(firmAudit).values({ id, workspaceId: ctx.workspace.id, userId: ctx.user.id, action: 'import.post', target: name, detail: { ...done, ...(ctx.support ? { support: ctx.support.id } : {}) } as unknown as Record<string, unknown> });
    });
    for (const u of done.updated) await logPropertyChanges({ workspaceId: ctx.workspace.id, recordType: obj === 'leads' ? 'lead' : 'contact', recordId: u.id, before: u.before, after: u.after, fields: Object.keys(u.after), source: 'import', userId: ctx.user.id });
    return { id, created: made, updated: old.map((r) => ({ id: r.existing!.id as string, name: r.existing!.name as string, row: r.i + 1 })) };

    async function addLeads(tx: typeof db) {
      const ws = ctx.workspace.id;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ws}))`);
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${ws}`}))`);
      const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, ws));
      // Everyone who enquired is a person in Contacts, with the one who has the same phone or e-mail if there is one.
      const phones = [...new Set(fresh.flatMap((r) => [r.values.phone, r.values.altPhone]).filter((p): p is string => Boolean(p)))];
      const mails = [...new Set(fresh.map((r) => r.values.email).filter((e): e is string => Boolean(e)))];
      const byPhone = new Map<string, string>();
      const byMail = new Map<string, string>();
      if (phones.length || mails.length) {
        const known = await tx.select({ id: contact.id, phone: contact.phone, altPhone: contact.altPhone, email: contact.email }).from(contact)
          .where(and(eq(contact.workspaceId, ws), sql`${contact.archivedAt} is null`, sql`(${phones.length ? inArray(contact.phone, phones) : sql`false`} or ${phones.length ? inArray(contact.altPhone, phones) : sql`false`} or ${mails.length ? inArray(sql`lower(${contact.email})`, mails) : sql`false`})`));
        for (const c of known) {
          for (const p of [c.phone, c.altPhone]) if (p && !byPhone.has(p)) byPhone.set(p, c.id);
          if (c.email && !byMail.has(c.email.toLowerCase())) byMail.set(c.email.toLowerCase(), c.id);
        }
      }
      const [lastContact] = await tx.select({ value: sql<number>`coalesce(max(${contact.number}), 0)::int` }).from(contact).where(eq(contact.workspaceId, ws));
      let contactNumber = lastContact?.value ?? 0;
      const people: Array<typeof contact.$inferInsert> = [];
      const leads = fresh.map((r, n) => {
        const v = r.values as Record<string, never>;
        const ownerId = (r.values.ownerId as string | undefined) ?? input.ownerId;
        const phone = r.values.phone as string | undefined;
        const email = r.values.email as string | undefined;
        const other = r.values.altPhone as string | undefined;
        let contactId: string | undefined = (phone && byPhone.get(phone)) || (other && byPhone.get(other)) || (email && byMail.get(email)) || undefined;
        if (!contactId) {
          contactId = randomUUID();
          people.push({ id: contactId, workspaceId: ws, number: ++contactNumber, type: 'client', name: r.values.name as string, phone, altPhone: other, email, city: placeName(r.values.city as string | undefined), ownerId, createdBy: ctx.user.id, createdAt: at, updatedAt: at });
          if (phone) byPhone.set(phone, contactId);
          if (email) byMail.set(email, contactId);
        }
        const id = randomUUID();
        made.push({ id, name: r.values.name as string, row: r.i + 1 });
        const lost = r.values.status === 'unqualified';
        return { ...v, id, contactId, workspaceId: ws, number: (max?.value ?? 0) + n + 1, name: r.values.name as string, source: (r.values.source as 'other' | undefined) ?? input.source, ownerId, custom: r.own, ...(lost ? { unqualifiedReason: lostFor(r) } : {}), createdBy: ctx.user.id, createdAt: (r.values.createdAt as Date | undefined) ?? at, updatedAt: at } as typeof lead.$inferInsert;
      });
      for (const c of chunks(people)) await tx.insert(contact).values(c);
      for (const c of chunks(leads)) await tx.insert(lead).values(c);
      for (const c of chunks(leads)) await tx.insert(leadActivity).values(c.map((l) => ({ workspaceId: ws, leadId: l.id!, type: 'created' as const, body: `Imported from ${from}`, createdBy: ctx.user.id, createdAt: at })));
      // A project typed in by hand for one of these clients joins them.
      for (const c of chunks(people.filter((p) => p.phone))) await tx.execute(sql`update project p set contact_id = c.id from contact c where c.id in (${sql.join(c.map((x) => sql`${x.id}::uuid`), sql`, `)}) and p.workspace_id = ${ws} and p.contact_id is null and right(regexp_replace(coalesce(p.client_phone, ''), '\\D', '', 'g'), 10) = right(c.phone, 10)`);
      done.created = leads.map((l) => l.id!);
      done.contacts = people.map((p) => p.id!);
    }

    /** The organization's own reason closest to what the file says. */
    function lostFor(r: Ready) {
      const said = String(r.values.requirements ?? '').toLowerCase();
      const want = /budget/.test(said) ? 'budget' : /not interested/.test(said) ? 'not_interested' : /spam|junk|wrong/.test(said) ? 'spam' : /other (firm|designer|architect)|someone else/.test(said) ? 'chose_other' : 'other';
      return (reasons.find((x) => x.key === want) ?? reasons.find((x) => x.key === 'other') ?? reasons.at(-1))?.key ?? null;
    }

    async function addContacts(tx: typeof db) {
      const ws = ctx.workspace.id;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${ws}`}))`);
      const [max] = await tx.select({ value: sql<number>`coalesce(max(${contact.number}), 0)::int` }).from(contact).where(eq(contact.workspaceId, ws));
      const vendors: Array<typeof vendorProfile.$inferInsert> = [];
      const list = fresh.map((r, n) => {
        const id = randomUUID();
        made.push({ id, name: ((input.type === 'vendor' && r.values.company) || r.values.name) as string, row: r.i + 1 });
        const v = { ...r.values };
        const bank = vendorPart(v);
        for (const k of VENDOR_KEYS) delete v[k];
        if (Object.keys(bank).length) vendors.push({ ...bank, ...(bank.msmeNumber ? { msme: true } : {}), ...(v.gstin ? {} : { gstTreatment: 'unregistered' as const }), workspaceId: ws, contactId: id, updatedAt: at });
        return { ...v, id, workspaceId: ws, number: (max?.value ?? 0) + n + 1, name: r.values.name as string, type: (r.values.type as string | undefined) ?? input.type, custom: r.own, ownerId: (r.values.ownerId as string | undefined) ?? input.ownerId, createdBy: ctx.user.id, createdAt: at, updatedAt: at } as typeof contact.$inferInsert;
      });
      for (const c of chunks(list)) await tx.insert(contact).values(c);
      for (const c of chunks(vendors)) await tx.insert(vendorProfile).values(c);
      done.created = list.map((c) => c.id!);
    }

    /** Fills what is empty on a record that is here, and writes the rest of the row in a note on it. */
    async function addTo(tx: typeof db, r: Ready) {
      const rec = r.existing!;
      const rid = rec.id as string;
      const own = Object.keys(r.ownSet).length ? { custom: { ...(rec.custom as object), ...r.ownSet } } : {};
      const set = { ...r.set, ...own };
      const bank = obj === 'contacts' ? vendorPart(r.values) : {};
      let activityId: string | null = null;
      let note = r.note;
      if (Object.keys(bank).length) {
        // Bank and tax details already on the vendor stay as they are.
        const added = await tx.insert(vendorProfile).values({ ...bank, workspaceId: ctx.workspace.id, contactId: rid }).onConflictDoNothing().returning({ id: vendorProfile.id });
        if (!added.length) note = [note, 'The file also has payment details for this vendor. The ones already here were kept.'].filter(Boolean).join('\n');
      }
      if (Object.keys(set).length) {
        const t = obj === 'leads' ? lead : contact;
        await tx.update(t).set({ ...set, updatedAt: at }).where(eq(t.id, rid));
      }
      if (note) {
        const text = `From ${from}, row ${r.i + 1}:\n${note}`;
        const [a] = obj === 'leads'
          ? await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: rid, type: 'note', body: text, createdBy: ctx.user.id }).returning({ id: leadActivity.id })
          : await tx.insert(contactActivity).values({ workspaceId: ctx.workspace.id, contactId: rid, type: 'note', body: text, createdBy: ctx.user.id }).returning({ id: contactActivity.id });
        activityId = a!.id;
      }
      done.updated.push({ id: rid, before: Object.fromEntries(Object.keys(set).map((k) => [k, flat(rec[k])])), after: Object.fromEntries(Object.entries(set).map(([k, v]) => [k, flat(v)])), activityId, was: flat(rec.updatedAt) as string | null });
    }
  });

  /** The last month's imports that can still be undone: the person's own, or everyone's for someone who may delete. */
  app.get<{ Params: { object: string } }>('/api/import/:object/recent', async (request) => {
    const ctx = await requireMember(request);
    const obj = objects.parse(request.params.object);
    await mayImport(ctx, obj);
    const rows = await db
      .select({ id: firmAudit.id, name: firmAudit.target, at: firmAudit.createdAt, who: user.name, created: sql<number>`jsonb_array_length(${firmAudit.detail}->'created')`, updated: sql<number>`jsonb_array_length(${firmAudit.detail}->'updated')` })
      .from(firmAudit)
      .leftJoin(user, eq(user.id, firmAudit.userId))
      .where(and(eq(firmAudit.workspaceId, ctx.workspace.id), eq(firmAudit.action, 'import.post'), sql`${firmAudit.detail}->>'object' = ${obj}`, sql`not (${firmAudit.detail} ? 'undone')`, gte(firmAudit.createdAt, new Date(now().getTime() - 30 * 86_400_000)), ctx.permissions.has(obj === 'leads' ? 'leads.delete' : 'contacts.delete') ? undefined : eq(firmAudit.userId, ctx.user.id)))
      .orderBy(desc(firmAudit.createdAt))
      .limit(5);
    return { imports: rows };
  });

  /**
   * Takes an import back. What it added goes, except a record someone has worked on since; what it filled in on older
   * records is emptied again, unless someone has changed it since.
   */
  app.post<{ Params: { id: string } }>('/api/import/undo/:id', async (request) => {
    const ctx = await requireMember(request);
    const [run] = await db.select().from(firmAudit).where(and(eq(firmAudit.id, z.uuid().parse(request.params.id)), eq(firmAudit.workspaceId, ctx.workspace.id), eq(firmAudit.action, 'import.post')));
    if (!run) throw notFound('Import');
    const done = run.detail as unknown as Done;
    const obj = done.object;
    await mayImport(ctx, obj);
    if (run.userId !== ctx.user.id && !ctx.permissions.has(obj === 'leads' ? 'leads.delete' : 'contacts.delete')) throw badRequest('Only the person who imported this can undo it.');
    const stamp = new Date(done.at);
    const ids = (list: string[]) => sql.join(list.map((x) => sql`${x}::uuid`), sql`, `);
    const rowsOf = async <T>(tx: Pick<typeof db, 'execute'>, q: ReturnType<typeof sql>) => (await tx.execute(q)).rows as T[];
    return db.transaction(async (tx) => {
      // One undo at a time: a second press finds it done.
      const [open] = await rowsOf<{ undone: boolean }>(tx, sql`select detail ? 'undone' as undone from firm_audit where id = ${run.id} for update`);
      if (open?.undone) throw badRequest('This import has already been undone.');
      const kept: Array<{ id: string; name: string }> = [];
      let removed = 0;
      const touched = (table: 'lead' | 'contact', links: ReadonlyArray<readonly [string, string]>) =>
        sql.join([sql`r.updated_at > ${stamp.toISOString()}::timestamptz + interval '1 millisecond'`, ...links.map(([t, col]) => sql`exists (select 1 from ${sql.identifier(t)} x where x.${sql.identifier(col)} = r.id)`), ...(table === 'lead' ? [sql`exists (select 1 from lead_activity a where a.lead_id = r.id and a.type <> 'created')`] : [])], sql` or `);
      const drop = async (table: 'lead' | 'contact', list: string[], links: ReadonlyArray<readonly [string, string]>, tell: boolean) => {
        for (const part of chunks(list)) {
          const busy = await rowsOf<{ id: string; name: string }>(tx, sql`select r.id, r.name from ${sql.identifier(table)} r where r.id in (${ids(part)}) and (${touched(table, links)})`);
          if (tell) kept.push(...busy);
          const free = part.filter((x) => !busy.some((b) => b.id === x));
          if (!free.length) continue;
          const gone = await rowsOf<{ id: string }>(tx, sql`delete from ${sql.identifier(table)} where id in (${ids(free)}) and workspace_id = ${ctx.workspace.id} returning id`);
          if (tell) removed += gone.length;
        }
      };
      const leadLinks = ['calendar_event', 'campaign_recipient', 'capture_event', 'consent_record', 'custom_record', 'deal', 'document', 'project', 'quotation', 'sequence_enrollment', 'site_visit', 'social_chat', 'task'].map((t) => [t, 'lead_id'] as const);
      const contactLinks = [...CONTACT_LINKS, ['contact_relation', 'from_id'], ['contact_relation', 'to_id'], ['contact_tag_link', 'contact_id']] as ReadonlyArray<readonly [string, string]>;
      if (obj === 'leads') {
        await drop('lead', done.created, leadLinks, true);
        await drop('contact', done.contacts, contactLinks, false);
      } else await drop('contact', done.created, contactLinks, true);

      const t = obj === 'leads' ? lead : contact;
      let restored = 0;
      for (const u of done.updated) {
        const [rec] = (await tx.select().from(t).where(and(eq(t.id, u.id), eq(t.workspaceId, ctx.workspace.id)))) as unknown as Array<Record<string, unknown>>;
        if (!rec) continue;
        const back: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(u.after)) {
          if (k === 'custom') {
            const own = { ...(rec.custom as Record<string, unknown>) };
            const before = (u.before.custom ?? {}) as Record<string, unknown>;
            for (const [ck, cv] of Object.entries(v as Record<string, unknown>)) if (!(ck in before) && JSON.stringify(own[ck]) === JSON.stringify(cv)) delete own[ck];
            back.custom = own;
          } else if (flat(rec[k]) === v) back[k] = typeof u.before[k] === 'string' && rec[k] instanceof Date ? new Date(u.before[k] as string) : (u.before[k] ?? null);
        }
        // Not touched since the import: it is as it was before, also for an earlier import still to be undone.
        const quiet = u.was && (rec.updatedAt as Date).getTime() === stamp.getTime() ? { updatedAt: new Date(u.was) } : {};
        if (Object.keys(back).length) await tx.update(t).set({ ...back, ...quiet }).where(eq(t.id, u.id));
        if (u.activityId) await tx.delete(obj === 'leads' ? leadActivity : contactActivity).where(eq((obj === 'leads' ? leadActivity : contactActivity).id, u.activityId));
        restored++;
      }
      await tx.update(firmAudit).set({ detail: { ...run.detail, undone: now().toISOString() } }).where(eq(firmAudit.id, run.id));
      await tx.insert(firmAudit).values({ workspaceId: ctx.workspace.id, userId: ctx.user.id, action: 'import.undone', target: run.target, detail: ctx.support ? { support: ctx.support.id } : {} });
      return { removed, restored, kept };
    });
  });
}

