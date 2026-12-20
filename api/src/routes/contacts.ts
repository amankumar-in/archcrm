import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm';
import { now } from '../lib/clock.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, lead, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound, HttpError } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { canSeeRecord, recordScope } from '../lib/record-access.js';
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
  city: text(80),
  address: text(500),
  state: z.enum(stateKeys).nullish(),
  gstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN (15 characters, check character must match).'),
  commissionPercent: z.number().min(0).max(100).nullish(),
  notes: text(4000),
  ownerId: z.string().nullish(),
};

async function nextNumber(tx: typeof db, workspaceId: string) {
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

async function loadContact(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Contact');
  const [row] = await db.select().from(contact).where(and(eq(contact.id, parsed.data), eq(contact.workspaceId, ctx.workspace.id)));
  if (!row || !canSeeRecord(ctx, row)) throw notFound('Contact');
  return row;
}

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
    const filters: (SQL | undefined)[] = [eq(contact.workspaceId, ctx.workspace.id), recordScope(ctx, contact), isNull(contact.archivedAt)];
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
        ),
      );
    }
    const contacts = await db
      .select({ id: contact.id, number: contact.number, type: contact.type, name: contact.name, company: contact.company, phone: contact.phone, email: contact.email, city: contact.city, ownerId: contact.ownerId, ownerName: user.name, createdAt: contact.createdAt,
        // HubSpot's Last activity date and the expand arrow's linked records.
        lastActivityAt: sql<string | null>`greatest((select max(la.created_at) from lead_activity la join lead l on l.id = la.lead_id where l.contact_id = ${contact.id}), (select max(da.created_at) from deal_activity da join deal d on d.id = da.deal_id where d.contact_id = ${contact.id}))`,
        leadCount: sql<number>`(select count(*)::int from lead l where l.contact_id = ${contact.id})`,
        dealCount: sql<number>`(select count(*)::int from deal d where d.contact_id = ${contact.id})`,
        projectCount: sql<number>`(select count(*)::int from project p where p.contact_id = ${contact.id})` })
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
    const created = await db.transaction(async (tx) => {
      const number = await nextNumber(tx as unknown as typeof db, ctx.workspace.id);
      const [row] = await tx
        .insert(contact)
        .values({ ...values, ownerId: values.ownerId === undefined ? ctx.user.id : values.ownerId, workspaceId: ctx.workspace.id, number, createdBy: ctx.user.id })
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
      db.select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, createdAt: lead.createdAt }).from(lead).where(eq(lead.contactId, row.id)).orderBy(desc(lead.createdAt)),
      db.select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, createdAt: lead.createdAt }).from(lead).where(eq(lead.referredById, row.id)).orderBy(desc(lead.createdAt)),
      db.select({ id: deal.id, number: deal.number, name: deal.name, value: deal.value, stageId: deal.stageId, closedAt: deal.closedAt }).from(deal).where(eq(deal.contactId, row.id)).orderBy(desc(deal.createdAt)),
    ]);
    return { contact: row, leads, referred, deals };
  });

  app.patch<{ Params: { id: string } }>('/api/contacts/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const current = await loadContact(ctx, request.params.id);
    const raw = (request.body ?? {}) as Record<string, unknown>;
    const body = z.object(fields).partial().parse(raw);
    const changes = Object.fromEntries(Object.entries(body).filter(([k]) => k in raw));
    if (changes.ownerId) {
      const ok = (await db.execute(sql`select 1 from membership where workspace_id = ${ctx.workspace.id} and user_id = ${changes.ownerId} and status = 'active'`)).rows.length;
      if (!ok) throw badRequest('The owner must be an active user in your firm.');
    }
    const [updated] = await db.update(contact).set(changes).where(eq(contact.id, current.id)).returning();
    return { contact: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/contacts/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.delete');
    const current = await loadContact(ctx, request.params.id);
    // Contacts are archived, not deleted: no one drops out of the firm's database. The owner can delete for good.
    const permanent = (request.query as { permanent?: string }).permanent === '1';
    if (permanent) {
      if (ctx.role.key !== OWNER_ROLE_KEY) throw new HttpError(403, 'forbidden', 'Only the firm owner can delete a contact for good. Archive it instead.');
      await db.delete(contact).where(eq(contact.id, current.id));
    } else {
      await db.update(contact).set({ archivedAt: now() }).where(eq(contact.id, current.id));
    }
    return reply.code(204).send();
  });
}
