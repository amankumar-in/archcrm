// Import wizard (HubSpot "Import records for a single object", docs/research/leads-contacts.md 3.6):
// Create and update / Create only / Update only, a preview that finds existing records with the same phone or e-mail
// (duplicate groups with a winning record), a merge rule, per-column "Don't overwrite", and one decision per group.
import { and, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, lead, leadActivity, membership } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { linkLeadContact } from '../lib/spine.js';
import { logPropertyChanges } from '../lib/property-history.js';
import { leadOptionKeys, leadOptions } from '../modules/lead-options.js';
import { contactTypes, nextNumber } from './contacts.js';

type Obj = 'leads' | 'contacts';
type Row = Record<string, string | null | undefined>;

/** Columns each object can take from a file, and which can update an existing record (phone is the match key). */
export const IMPORT_FIELDS: Record<Obj, string[]> = {
  leads: ['name', 'phone', 'email', 'city', 'locality', 'source', 'service', 'budget', 'requirements'],
  contacts: ['name', 'phone', 'email', 'type', 'company', 'city', 'address', 'gstin', 'notes'],
};

const pick = (list: ReadonlyArray<{ key: string; label: string }>, v: string | null | undefined) => {
  if (!v) return null;
  const t = v.trim().toLowerCase();
  return list.find((x) => x.key === t || x.label.toLowerCase() === t)?.key ?? null;
};
const validEmail = (v: string | null | undefined) => {
  const e = v?.trim().toLowerCase();
  return e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e.slice(0, 200) : null;
};

/** One file row cleaned into the object's columns; unknown values for option fields become null. */
function clean(obj: Obj, r: Row) {
  const s = (k: string, max: number) => r[k]?.trim().slice(0, max) || null;
  if (obj === 'leads')
    return {
      name: s('name', 160),
      phone: normalizePhone(r.phone ?? ''),
      email: validEmail(r.email),
      city: s('city', 80),
      locality: s('locality', 120),
      source: pick(leadOptions.sources, r.source),
      service: pick(leadOptions.services, r.service),
      budget: pick(leadOptions.budgets, r.budget),
      requirements: s('requirements', 4000),
    } as Record<string, string | null>;
  return {
    name: s('name', 120),
    phone: normalizePhone(r.phone ?? ''),
    email: validEmail(r.email),
    type: pick(contactTypes, r.type),
    company: s('company', 160),
    city: s('city', 80),
    address: s('address', 500),
    gstin: s('gstin', 15)?.toUpperCase() ?? null,
    notes: s('notes', 4000),
  } as Record<string, string | null>;
}

/** The existing record with this phone or e-mail, if any. */
async function findExisting(ctx: WorkspaceContext, obj: Obj, phone: string | null, email: string | null) {
  const t = obj === 'leads' ? lead : contact;
  const keys: SQL[] = [];
  if (phone) keys.push(eq(t.phone, phone), eq(t.altPhone, phone));
  if (email) keys.push(eq(t.email, email));
  if (!keys.length) return null;
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.workspaceId, ctx.workspace.id), isNull(t.archivedAt), or(...keys)))
    .limit(1);
  return (row as unknown as Record<string, unknown> & { id: string; number: number; name: string }) ?? null;
}

const filled = (rec: Record<string, unknown>, fields: string[]) => fields.filter((f) => rec[f] !== null && rec[f] !== undefined && rec[f] !== '').length;

/**
 * What an update would write. "complete": the record with more filled columns wins and the other fills its gaps
 * (HubSpot's default "Most complete record wins"); "crm": only empty columns are filled; "file": the file's values win.
 * Columns marked "Don't overwrite" are only ever filled when empty.
 */
function mergeChanges(existing: Record<string, unknown>, incoming: Record<string, string | null>, fields: string[], rule: 'complete' | 'crm' | 'file', keep: Set<string>) {
  const fileWins = rule === 'file' || (rule === 'complete' && filled(incoming, fields) > filled(existing, fields));
  const set: Record<string, string> = {};
  for (const f of fields) {
    const v = incoming[f];
    if (!v || f === 'phone') continue;
    const cur = existing[f];
    const empty = cur === null || cur === undefined || cur === '';
    if (empty || (fileWins && !keep.has(f) && cur !== v)) set[f] = v;
  }
  return set;
}

export async function importRoutes(app: FastifyInstance) {
  app.post<{ Params: { object: string } }>('/api/import/:object', async (request) => {
    const ctx = await requireMember(request);
    const obj = z.enum(['leads', 'contacts']).parse(request.params.object) as Obj;
    assertCan(ctx, obj === 'leads' ? 'leads.create' : 'contacts.create');
    if (!ctx.permissions.has('data.import')) throw badRequest('Your role cannot import data. Ask the owner to allow "Import data".');
    const body = z
      .object({
        mode: z.enum(['create_update', 'create', 'update']).default('create_update'),
        rows: z.array(z.record(z.string(), z.string().nullish())).min(1, 'The file has no rows.').max(5000, 'Import up to 5,000 rows at a time.'),
        name: z.string().trim().max(120).nullish(),
        ownerId: z.string().nullish(),
        source: z.enum(leadOptionKeys.source).default('other'),
        type: z.enum(contactTypes.map((x) => x.key) as [string, ...string[]]).default('client'),
        mergeRule: z.enum(['complete', 'crm', 'file']).default('complete'),
        dontOverwrite: z.array(z.string()).default([]),
        /** Per file row (0-based), what to do with a duplicate group: merge into the existing record, skip it, or create a new one. */
        decisions: z.record(z.string(), z.enum(['merge', 'skip', 'create'])).default({}),
        preview: z.boolean().default(false),
      })
      .parse(request.body);
    const ownerId = body.ownerId || ctx.user.id;
    const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ownerId), eq(membership.status, 'active')));
    if (!m) throw badRequest('The owner must be an active user in your organization.');
    const fields = IMPORT_FIELDS[obj];
    const keep = new Set(body.dontOverwrite);
    const label = body.name?.trim() || 'a spreadsheet';

    const result = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [] as Array<{ row: number; message: string }>,
      duplicates: [] as Array<{ row: number; existing: { id: string; number: number; name: string; phone: string | null; email: string | null; city: string | null }; incoming: Record<string, string | null>; changes: Record<string, string> }>,
    };
    const seen = new Set<string>();
    let toCreate = 0;
    for (const [i, raw] of body.rows.entries()) {
      const row = i + 2; // the header is line 1 of the file
      const r = clean(obj, raw);
      if (!r.name && body.mode !== 'update') {
        result.errors.push({ row, message: 'Name is missing.' });
        continue;
      }
      if (!r.phone && !r.email) {
        result.errors.push({ row, message: 'Phone number or e-mail is missing or not valid.' });
        continue;
      }
      const key = r.phone ?? r.email!;
      if (seen.has(key)) {
        result.skipped++;
        result.errors.push({ row, message: 'Same phone or e-mail as an earlier row in this file; skipped.' });
        continue;
      }
      seen.add(key);
      const existing = await findExisting(ctx, obj, r.phone ?? null, r.email ?? null);
      if (existing) {
        if (body.mode === 'create') {
          result.skipped++;
          continue;
        }
        const changes = mergeChanges(existing, r, fields, body.mergeRule, keep);
        if (body.preview) {
          result.duplicates.push({ row: i, existing: { id: existing.id, number: existing.number, name: existing.name, phone: (existing.phone as string) ?? null, email: (existing.email as string) ?? null, city: (existing.city as string) ?? null }, incoming: r, changes });
          continue;
        }
        const decision = body.decisions[String(i)] ?? 'merge';
        if (decision === 'skip') {
          result.skipped++;
          continue;
        }
        if (decision === 'merge') {
          if (Object.keys(changes).length) {
            await logPropertyChanges({ workspaceId: ctx.workspace.id, recordType: obj === 'leads' ? 'lead' : 'contact', recordId: existing.id, before: existing, after: { ...existing, ...changes }, fields: Object.keys(changes), source: 'import', userId: ctx.user.id });
            if (obj === 'leads') {
              await db.update(lead).set(changes).where(eq(lead.id, existing.id));
              await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: existing.id, type: 'note', body: `Updated from an import (${label}): ${Object.keys(changes).join(', ')}`, createdBy: ctx.user.id });
            } else await db.update(contact).set(changes).where(eq(contact.id, existing.id));
            result.updated++;
          } else result.skipped++;
          continue;
        }
      } else if (body.mode === 'update') {
        result.skipped++;
        result.errors.push({ row, message: 'No existing record has this phone or e-mail; not created in "Update only" mode.' });
        continue;
      }
      if (body.preview) {
        if (r.name && (obj === 'contacts' || r.phone)) toCreate++;
        else result.errors.push({ row, message: r.name ? 'A lead needs a phone number.' : 'Name is missing.' });
        continue;
      }
      if (!r.name) {
        result.errors.push({ row, message: 'Name is missing.' });
        continue;
      }
      if (obj === 'leads') {
        if (!r.phone) {
          result.errors.push({ row, message: 'A lead needs a phone number.' });
          continue;
        }
        await db.transaction(async (tx) => {
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.workspace.id}))`);
          const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, ctx.workspace.id));
          const [created] = await tx
            .insert(lead)
            .values({
              workspaceId: ctx.workspace.id,
              number: (max?.value ?? 0) + 1,
              name: r.name!,
              phone: r.phone!,
              email: r.email,
              city: r.city,
              locality: r.locality,
              source: (r.source as (typeof leadOptionKeys.source)[number] | null) ?? body.source,
              service: r.service as never,
              budget: r.budget as never,
              requirements: r.requirements,
              ownerId,
              createdBy: ctx.user.id,
            })
            .returning({ id: lead.id });
          await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: created!.id, type: 'created', body: `Imported from ${label}`, createdBy: ctx.user.id });
          return created!.id;
        }).then((id) => linkLeadContact(ctx.workspace.id, id)); // imported people join Contacts too
      } else {
        await db.transaction(async (tx) => {
          const number = await nextNumber(tx as unknown as typeof db, ctx.workspace.id);
          await tx.insert(contact).values({
            workspaceId: ctx.workspace.id,
            number,
            name: r.name!,
            phone: r.phone,
            email: r.email,
            type: r.type ?? body.type,
            company: r.company,
            city: r.city,
            address: r.address,
            gstin: r.gstin,
            notes: r.notes,
            ownerId,
            createdBy: ctx.user.id,
          });
        });
      }
      result.created++;
    }
    if (body.preview) {
      return { preview: true, toCreate, duplicates: result.duplicates, errors: result.errors, skipped: result.skipped };
    }
    return result;
  });
}
