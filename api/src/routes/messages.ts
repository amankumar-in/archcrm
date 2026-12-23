import { and, asc, eq, gte, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, lead, messageTemplate, sequence, sequenceEnrollment, siteVisit } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { askedNow } from '../lib/client-money.js';
import { now } from '../lib/clock.js';
import { notFound } from '../lib/errors.js';

/**
 * Ready-made messages every firm starts with (Interakt's and HubSpot's starter templates, in a design firm's words).
 * Merge fields: {{first_name}}, {{name}}, {{firm}}, {{me}}, {{my_phone}}, {{amount_due}}: what the client is asked for now,
 * and {{visit_time}}: when their next site visit is.
 */
export const starterTemplates = [
  { id: 'starter-first-reply', channel: 'whatsapp', name: 'First reply to an enquiry', subject: null, body: 'Hi {{first_name}}, this is {{me}} from {{firm}}. Thank you for your enquiry. When is a good time to talk about your home? You can also call me on {{my_phone}}.' },
  { id: 'starter-visit', channel: 'whatsapp', name: 'Site visit confirmation', subject: null, body: 'Hi {{first_name}}, confirming our site visit. We will be there on {{visit_time}}. Please keep the floor plan handy if you have one. See you there. {{me}}, {{firm}}' },
  { id: 'starter-quote-follow', channel: 'whatsapp', name: 'Quotation follow-up', subject: null, body: 'Hi {{first_name}}, did you get a chance to look at our quotation? Happy to walk you through it or change anything. {{me}}, {{firm}}' },
  { id: 'starter-payment', channel: 'whatsapp', name: 'Payment reminder', subject: null, body: 'Hi {{first_name}}, a gentle reminder that {{amount_due}} is to be paid for your project. Please let me know once it is done. Thank you. {{me}}, {{firm}}' },
  { id: 'starter-email-intro', channel: 'email', name: 'Introduction and next steps', subject: 'Your home with {{firm}}', body: 'Hi {{first_name}},\n\nThank you for speaking with us. As a next step we would like to visit the site, take measurements and understand how you live, so the design fits you.\n\nPlease reply with a day and time that suits you.\n\nRegards,\n{{me}}\n{{firm}}\n{{my_phone}}' },
  { id: 'starter-email-quote', channel: 'email', name: 'Quotation sent', subject: 'Quotation from {{firm}}', body: 'Hi {{first_name}},\n\nPlease find our quotation shared with you. It lists every item, material and finish with its price, so you can see exactly what is included.\n\nI am happy to go through it on a call.\n\nRegards,\n{{me}}\n{{firm}}' },
] as const;

/** The ready-made messages in the words of the firm's work: an architect's or a builder's client has a project, not only a home. */
export const startersFor = (firmType: string) =>
  firmType === 'architecture' || firmType === 'design_build'
    ? starterTemplates.map((t) => ({
        ...t,
        subject: t.subject?.replace('Your home with', 'Your project with') ?? null,
        body: t.body.replace('talk about your home', 'talk about your project').replace('take measurements and understand how you live, so the design fits you', 'take measurements and understand what you want to build').replace('every item, material and finish with its price', firmType === 'architecture' ? 'each part of the work with its fee' : 'every item and material with its price'),
      }))
    : starterTemplates;

const fields = z.object({
  name: z.string().trim().min(1, 'Give the message a name.').max(80),
  channel: z.enum(['whatsapp', 'email']),
  subject: z.string().trim().max(200).nullish(),
  body: z.string().trim().min(1, 'Write the message.').max(4000),
});

const stepSchema = z.object({
  day: z.number().int().min(0).max(365),
  kind: z.enum(['email', 'whatsapp', 'call', 'task']),
  templateId: z.string().max(60).nullish(),
  subject: z.string().trim().max(200).nullish(),
  body: z.string().trim().max(4000).nullish(),
});
const sequenceFields = z.object({
  name: z.string().trim().min(1, 'Give the follow-up plan a name.').max(80),
  steps: z
    .array(stepSchema)
    .min(1, 'Add at least one step.')
    .max(20)
    .refine((steps) => steps.every((x) => x.templateId || x.body?.trim() || x.kind === 'call'), 'Each step needs a saved message or its own text.'),
});

export async function messageRoutes(app: FastifyInstance) {
  /** What a lead or contact is asked to pay now, for a reminder to name. Null for people who do not see money. */
  app.get('/api/amount-due', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ lead: z.uuid().optional(), deal: z.uuid().optional(), contact: z.uuid().optional() }).parse(request.query);
    // The next visit booked for them, so a confirmation can say when.
    const whose = q.lead ? eq(siteVisit.leadId, q.lead) : q.deal ? eq(siteVisit.dealId, q.deal) : q.contact ? eq(siteVisit.contactId, q.contact) : null;
    const [next] = whose && ctx.permissions.has('site_visits.view') ? await db.select({ at: siteVisit.scheduledAt }).from(siteVisit).where(and(eq(siteVisit.workspaceId, ctx.workspace.id), whose, eq(siteVisit.status, 'scheduled'), gte(siteVisit.scheduledAt, now()))).orderBy(asc(siteVisit.scheduledAt)).limit(1) : [];
    const visit = next ? { visitAt: next.at } : {};
    if (!ctx.permissions.has('costs.view') && !ctx.permissions.has('invoices.view')) return { due: null, ...visit };
    const [l] = q.lead ? await db.select({ id: lead.contactId }).from(lead).where(and(eq(lead.id, q.lead), eq(lead.workspaceId, ctx.workspace.id))) : [];
    const [c] = q.contact ? await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, q.contact), eq(contact.workspaceId, ctx.workspace.id))) : [];
    const [d] = q.deal ? await db.select({ id: deal.contactId }).from(deal).where(and(eq(deal.id, q.deal), eq(deal.workspaceId, ctx.workspace.id))) : [];
    const id = l?.id ?? d?.id ?? c?.id;
    return { due: id ? (await askedNow(ctx.workspace.id, id)).due : 0, ...visit };
  });

  // ---------- Sequences ----------
  app.get('/api/sequences', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db.select().from(sequence).where(eq(sequence.workspaceId, ctx.workspace.id)).orderBy(asc(sequence.name));
    const counts = await db
      .select({ sequenceId: sequenceEnrollment.sequenceId, active: sql<number>`count(*) filter (where ${sequenceEnrollment.status} = 'active')::int`, total: sql<number>`count(*)::int` })
      .from(sequenceEnrollment)
      .where(eq(sequenceEnrollment.workspaceId, ctx.workspace.id))
      .groupBy(sequenceEnrollment.sequenceId);
    return { sequences: rows.map((r) => ({ ...r, active: counts.find((c) => c.sequenceId === r.id)?.active ?? 0, enrolled: counts.find((c) => c.sequenceId === r.id)?.total ?? 0 })) };
  });

  app.post('/api/sequences', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = sequenceFields.parse(request.body);
    const [row] = await db.insert(sequence).values({ ...b, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ sequence: row });
  });

  app.put<{ Params: { id: string } }>('/api/sequences/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Follow-up plan');
    const b = sequenceFields.parse(request.body);
    const [row] = await db.update(sequence).set(b).where(and(eq(sequence.id, id.data), eq(sequence.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw notFound('Follow-up plan');
    return { sequence: row };
  });

  app.delete<{ Params: { id: string } }>('/api/sequences/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Follow-up plan');
    await db.delete(sequence).where(and(eq(sequence.id, id.data), eq(sequence.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });

  app.get('/api/message-templates', async (request) => {
    const ctx = await requireMember(request);
    const own = await db.select().from(messageTemplate).where(eq(messageTemplate.workspaceId, ctx.workspace.id)).orderBy(asc(messageTemplate.name));
    return { templates: [...own.map((t) => ({ ...t, starter: false })), ...startersFor(ctx.workspace.firmType).map((t) => ({ ...t, starter: true }))] };
  });

  app.post('/api/message-templates', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = fields.parse(request.body);
    const [row] = await db.insert(messageTemplate).values({ ...b, subject: b.channel === 'email' ? (b.subject ?? null) : null, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ template: row });
  });

  app.patch<{ Params: { id: string } }>('/api/message-templates/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Message');
    const b = fields.parse(request.body);
    const [row] = await db
      .update(messageTemplate)
      .set({ ...b, subject: b.channel === 'email' ? (b.subject ?? null) : null })
      .where(and(eq(messageTemplate.id, id.data), eq(messageTemplate.workspaceId, ctx.workspace.id)))
      .returning();
    if (!row) throw notFound('Message');
    return { template: row };
  });

  app.delete<{ Params: { id: string } }>('/api/message-templates/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Message');
    await db.delete(messageTemplate).where(and(eq(messageTemplate.id, id.data), eq(messageTemplate.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });
}
