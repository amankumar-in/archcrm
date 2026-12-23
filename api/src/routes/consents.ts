// Consent on a lead or contact, the firm's whole consent log, and the words on its forms.
import { and, count, desc, eq, gte, ilike, inArray, lt, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { consentPurposes, consentRecord, consentWays, contact, contactActivity, lead, leadActivity, marketingChoice, sequenceEnrollment, user, workspace, type ConsentPurpose } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { addConsent, linesAbout, newestFirst, type WhoseConsent } from '../lib/consent.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { marketingAddress, setMarketingChoice } from '../lib/marketing-choice.js';
import { mayOpen } from '../lib/record-access.js';

const purposeName: Record<ConsentPurpose, string> = { contact: 'being contacted', offers: 'offers' };
const wayName: Record<(typeof consentWays)[number], string> = {
  form: 'Website form',
  booking: 'Booking page',
  api: 'Lead API',
  whatsapp_reply: 'WhatsApp reply',
  whatsapp_setting: 'WhatsApp setting',
  switch: 'Changed in ArchCRM',
  call: 'Phone call',
  in_person: 'In person',
  whatsapp: 'WhatsApp message',
  email: 'E-mail',
  paper: 'Signed paper',
};
/** The ways a person in the firm can write down. The others are recorded by ArchCRM itself. */
const byHand = ['call', 'in_person', 'whatsapp', 'email', 'paper'] as const;

const istDay = (d: string) => new Date(`${d}T00:00:00+05:30`);
const csv = (v: unknown) => {
  const s = String(v ?? '');
  // A cell that starts like a formula is kept as text in Excel.
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function consentRoutes(app: FastifyInstance) {
  const load = async (ctx: WorkspaceContext, kind: string, id: string) => {
    if ((kind !== 'lead' && kind !== 'contact') || !z.uuid().safeParse(id).success) throw notFound();
    assertCan(ctx, kind === 'lead' ? 'leads.view' : 'contacts.view');
    const t = kind === 'lead' ? lead : contact;
    const [row] = await db.select({ id: t.id, phone: t.phone, email: t.email, ownerId: t.ownerId, createdBy: t.createdBy }).from(t).where(and(eq(t.id, id), eq(t.workspaceId, ctx.workspace.id)));
    if (!row || !(await mayOpen(ctx, kind, row))) throw notFound();
    const [l] = kind === 'lead' ? await db.select({ contactId: lead.contactId }).from(lead).where(eq(lead.id, id)) : [];
    const contactId = kind === 'contact' ? id : (l?.contactId ?? null);
    const leads = contactId ? await db.select({ id: lead.id }).from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.contactId, contactId))) : [];
    const who: WhoseConsent = { leadIds: [...new Set([...leads.map((x) => x.id), ...(kind === 'lead' ? [id] : [])])], contactId, phone: marketingAddress(row.phone), email: row.email };
    return { kind: kind as 'lead' | 'contact', who };
  };

  const view = async (ctx: WorkspaceContext, who: WhoseConsent) => {
    const lines = await db
      .select({ id: consentRecord.id, purpose: consentRecord.purpose, agreed: consentRecord.agreed, way: consentRecord.way, place: consentRecord.place, told: consentRecord.told, note: consentRecord.note, givenAt: consentRecord.givenAt, by: user.name })
      .from(consentRecord)
      .leftJoin(user, eq(user.id, consentRecord.recordedBy))
      .where(linesAbout(ctx.workspace.id, who))
      .orderBy(...newestFirst)
      .limit(200);
    const [choice] = who.phone ? await db.select({ optedOut: marketingChoice.optedOut }).from(marketingChoice).where(and(eq(marketingChoice.workspaceId, ctx.workspace.id), eq(marketingChoice.channel, 'whatsapp'), eq(marketingChoice.address, who.phone))) : [];
    const state = (p: ConsentPurpose) => {
      const last = lines.find((x) => x.purpose === p);
      return last ? (last.agreed ? 'agreed' : 'stopped') : 'none';
    };
    return {
      contact: state('contact'),
      // Campaigns obey the opt-out, so it wins over a later tick on a form.
      offers: choice?.optedOut ? 'stopped' : state('offers'),
      offersOn: who.phone ? !choice?.optedOut : null,
      lines,
    };
  };

  app.get<{ Params: { kind: string; id: string } }>('/api/consents/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    return view(ctx, (await load(ctx, request.params.kind, request.params.id)).who);
  });

  /** Written down by a person in the firm: a call, a meeting, a signed paper. */
  app.post<{ Params: { kind: string; id: string } }>('/api/consents/:kind/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    const { kind, who } = await load(ctx, request.params.kind, request.params.id);
    assertCan(ctx, kind === 'lead' ? 'leads.edit' : 'contacts.edit');
    const b = z
      .object({ purpose: z.enum(consentPurposes), agreed: z.boolean(), way: z.enum([...byHand, 'switch'], 'Choose how they told you.'), on: z.iso.date('Choose the date.'), told: z.string().trim().max(1000).nullish(), note: z.string().trim().max(1000).nullish() })
      .parse(request.body);
    // Yes or No picked on the record says who changed it and when; the full form also says what the client was told.
    if (b.agreed && !b.told && b.way !== 'switch') throw badRequest('Write what you told them, so you can show what they agreed to.');
    const at = now();
    const today = new Date(at.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    if (b.on > today) throw badRequest('The date can’t be in the future.');
    const givenAt = b.on === today ? at : istDay(b.on);
    const proof = { way: b.way, givenAt, told: b.told ?? null, note: b.note ?? null };
    const base = { workspaceId: ctx.workspace.id, leadId: kind === 'lead' ? request.params.id : null, contactId: who.contactId, phone: who.phone, email: who.email, ...proof, recordedBy: ctx.user.id };
    if (b.purpose === 'offers') {
      const [choice] = who.phone ? await db.select().from(marketingChoice).where(and(eq(marketingChoice.workspaceId, ctx.workspace.id), eq(marketingChoice.channel, 'whatsapp'), eq(marketingChoice.address, who.phone))) : [];
      // An older yes does not undo a later no.
      const stale = b.agreed && choice?.optedOut && choice.changedAt > givenAt;
      if (who.phone && !stale) await setMarketingChoice({ workspaceId: ctx.workspace.id, channel: 'whatsapp', address: who.phone, optedOut: !b.agreed, source: 'person', userId: ctx.user.id, proof });
      else await addConsent(db, { ...base, purpose: 'offers', agreed: b.agreed });
    } else {
      await db.transaction(async (tx) => {
        await addConsent(tx, { ...base, purpose: 'contact', agreed: b.agreed });
        const body = b.agreed ? `Agreed to ${purposeName.contact}. ${wayName[b.way]}.` : `Asked not to be contacted. ${wayName[b.way]}.`;
        if (kind === 'lead') await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: request.params.id, type: 'note', body, createdBy: ctx.user.id });
        else await tx.insert(contactActivity).values({ workspaceId: ctx.workspace.id, contactId: request.params.id, type: 'note', body, createdBy: ctx.user.id });
        if (!b.agreed && who.leadIds.length) {
          await tx.update(sequenceEnrollment).set({ status: 'stopped', stopReason: 'Asked not to be contacted', nextAt: null }).where(and(inArray(sequenceEnrollment.leadId, who.leadIds), eq(sequenceEnrollment.status, 'active')));
        }
      });
      if (!b.agreed && who.phone) await setMarketingChoice({ workspaceId: ctx.workspace.id, channel: 'whatsapp', address: who.phone, optedOut: true, source: 'person', userId: ctx.user.id, proof });
    }
    return reply.code(201).send(await view(ctx, who));
  });

  // ---------- The whole log (Settings > Data and privacy) ----------

  const log = async (request: FastifyRequest, limit: number) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'data.export');
    if (ctx.role.recordAccess !== 'all') throw forbidden('Only people who can see every record can see everyone’s consent.');
    const q = z
      .object({ q: z.string().trim().max(100).optional(), purpose: z.enum(consentPurposes).optional(), agreed: z.enum(['yes', 'no']).optional(), way: z.enum(consentWays).optional(), from: z.iso.date().optional(), to: z.iso.date().optional(), page: z.coerce.number().int().min(1).max(10_000).default(1) })
      .parse(request.query);
    const like = q.q ? `%${q.q.replace(/[\\%_]/g, '\\$&')}%` : null;
    const name = sql<string | null>`coalesce(${contact.name}, ${lead.name})`;
    const where = and(
      eq(consentRecord.workspaceId, ctx.workspace.id),
      q.purpose ? eq(consentRecord.purpose, q.purpose) : undefined,
      q.agreed ? eq(consentRecord.agreed, q.agreed === 'yes') : undefined,
      q.way ? eq(consentRecord.way, q.way) : undefined,
      q.from ? gte(consentRecord.givenAt, istDay(q.from)) : undefined,
      q.to ? lt(consentRecord.givenAt, new Date(istDay(q.to).getTime() + 86_400_000)) : undefined,
      like ? or(ilike(contact.name, like), ilike(lead.name, like), ilike(consentRecord.phone, like), ilike(consentRecord.email, like), ilike(consentRecord.place, like)) : undefined,
    );
    const rows = await db
      .select({ id: consentRecord.id, purpose: consentRecord.purpose, agreed: consentRecord.agreed, way: consentRecord.way, place: consentRecord.place, told: consentRecord.told, note: consentRecord.note, givenAt: consentRecord.givenAt, phone: consentRecord.phone, email: consentRecord.email, leadId: consentRecord.leadId, contactId: consentRecord.contactId, name, by: user.name })
      .from(consentRecord)
      .leftJoin(contact, eq(contact.id, consentRecord.contactId))
      .leftJoin(lead, eq(lead.id, consentRecord.leadId))
      .leftJoin(user, eq(user.id, consentRecord.recordedBy))
      .where(where)
      .orderBy(...newestFirst, desc(consentRecord.id))
      .limit(limit)
      .offset(limit === 50 ? (q.page - 1) * 50 : 0);
    const [total] = await db.select({ n: count() }).from(consentRecord).leftJoin(contact, eq(contact.id, consentRecord.contactId)).leftJoin(lead, eq(lead.id, consentRecord.leadId)).where(where);
    return { rows, total: total?.n ?? 0, wording: ctx.workspace.consentWording };
  };

  app.get('/api/consents', async (request) => log(request, 50));

  app.get('/api/consents/export', async (request, reply) => {
    const { rows } = await log(request, 50_000);
    const lines = rows.map((x) =>
      [x.name, x.phone, x.email, x.purpose === 'offers' ? 'Offers' : 'Contact about their enquiry', x.agreed ? 'Agreed' : 'Stopped', wayName[x.way], x.place, x.givenAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), x.told, x.note, x.by].map(csv).join(','),
    );
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', 'attachment; filename="consent-records.csv"');
    return `\uFEFF${[['Name', 'Phone', 'E-mail', 'For', 'Answer', 'How', 'Form or page', 'When', 'What they were told', 'Note', 'Recorded by'].join(','), ...lines].join('\r\n')}`;
  });

  app.put('/api/consents/wording', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z.object({ notice: z.string().trim().max(500).nullish(), offers: z.string().trim().max(500).nullish() }).parse(request.body);
    const wording = { notice: b.notice || null, offers: b.offers || null };
    await db.update(workspace).set({ consentWording: wording }).where(eq(workspace.id, ctx.workspace.id));
    return { wording };
  });
}
