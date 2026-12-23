// Campaigns: one message to many leads and contacts (docs/research/messaging-marketing.md, CMP and OPT).
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { and, asc, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { campaign, campaignRecipient, contact, contactTag, lead, marketingChoice, user, type CampaignAudience, type CampaignContent } from '../db/schema/index.js';
import { audit } from '../lib/audit.js';
import { campaignFields, campaignGroups, resolveAudience } from '../lib/campaign-audience.js';
import { runCampaigns } from '../lib/campaigns.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { contactBase, dealBase, leadBase } from '../lib/counts.js';
import { badRequest, conflict, HttpError, notFound } from '../lib/errors.js';
import { marketingAddress, setMarketingChoice } from '../lib/marketing-choice.js';
import { smsEnabled } from '../lib/sms.js';
import { normalizePhone } from '../lib/phone.js';
import { canSeeRecord } from '../lib/record-access.js';
import { campaignTemplates, sendTemplateMessage, uploadWhatsAppImage, waAccount, waDailyLimit } from '../lib/whatsapp.js';
import { filePath } from './media.js';

const keys = z.array(z.string().trim().min(1).max(120)).max(200).optional();
const ids = z.array(z.uuid()).max(20_000).optional();
const audienceBody = z.object({
  who: z.enum(['leads', 'contacts', 'both']),
  leadIds: ids,
  contactIds: ids,
  statuses: keys,
  sources: keys,
  services: keys,
  cities: keys,
  owners: keys,
  tagIds: ids,
  addedFrom: z.iso.date().nullish(),
  addedTo: z.iso.date().nullish(),
  from: z.object({ campaignId: z.uuid(), group: z.enum(campaignGroups as [string, ...string[]]) }).nullish(),
  skipRecentDays: z.number().int().min(1).max(365).nullish(),
  agreedOnly: z.boolean().optional(),
});
const paramBody = z
  .object({ kind: z.enum(['field', 'text']), value: z.string().trim().max(500), fallback: z.string().trim().max(200).nullish() })
  .refine((p) => p.kind === 'text' || (campaignFields as readonly string[]).includes(p.value), 'Choose what fills this blank.');
const templateBody = z.object({ name: z.string().min(1).max(512), language: z.string().min(1).max(20), params: z.array(paramBody).max(30) });
const campaignBody = z.object({
  name: z.string().trim().min(1, 'Give the campaign a name.').max(120),
  channel: z.literal('whatsapp', 'This channel is not ready yet.').default('whatsapp'),
  audience: audienceBody,
  template: templateBody.nullish(),
  // The time chosen under "Send later", kept with a draft. Only /send schedules anything: the job takes scheduled campaigns, never drafts.
  at: z.iso.datetime({ offset: true }).nullish(),
});

const IMAGE_MAX = 5 * 1024 * 1024; // WhatsApp's own limit for pictures.
const imageTypes: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg' };

type Campaign = typeof campaign.$inferSelect;

const n = (where: SQL) => sql<number>`(count(*) filter (where ${where}))::int`;
const r = campaignRecipient;
const counts = {
  total: sql<number>`count(*)::int`,
  waiting: n(sql`${r.status} in ('queued','sending')`),
  sent: n(sql`${r.status} in ('sent','delivered','read')`),
  delivered: n(sql`${r.deliveredAt} is not null`),
  read: n(sql`${r.readAt} is not null`),
  replied: n(sql`${r.repliedAt} is not null`),
  failed: n(sql`${r.status} = 'failed'`),
  skipped: n(sql`${r.status} = 'skipped'`),
};
const noCounts = { total: 0, waiting: 0, sent: 0, delivered: 0, read: 0, replied: 0, failed: 0, skipped: 0 };

/** Which people each count on the results page opens. */
const groups: Record<string, SQL | undefined> = {
  all: undefined,
  waiting: sql`${r.status} in ('queued','sending')`,
  sent: sql`${r.status} in ('sent','delivered','read')`,
  delivered: isNotNull(r.deliveredAt),
  read: isNotNull(r.readAt),
  replied: isNotNull(r.repliedAt),
  read_no_reply: sql`${r.readAt} is not null and ${r.repliedAt} is null`,
  failed: eq(r.status, 'failed'),
  skipped: eq(r.status, 'skipped'),
};

/** People on a campaign whose records this user may open. Counts cover everyone; names do not. */
const visible = (ctx: WorkspaceContext) =>
  ctx.role.recordAccess === 'all' && ctx.permissions.has('leads.view') && ctx.permissions.has('contacts.view')
    ? undefined
    : or(
        ctx.permissions.has('leads.view') ? inArray(r.leadId, db.select({ id: lead.id }).from(lead).where(leadBase(ctx))) : sql`false`,
        ctx.permissions.has('contacts.view') ? inArray(r.contactId, db.select({ id: contact.id }).from(contact).where(contactBase(ctx))) : sql`false`,
      );

async function load(ctx: WorkspaceContext, id: string): Promise<Campaign> {
  const [c] = z.uuid().safeParse(id).success ? await db.select().from(campaign).where(and(eq(campaign.id, id), eq(campaign.workspaceId, ctx.workspace.id))) : [];
  if (!c) throw notFound('Campaign');
  return c;
}

/** The chosen template as WhatsApp has it now, with the sender's answers for its blanks. */
async function contentFor(ctx: WorkspaceContext, t: z.infer<typeof templateBody> | null | undefined, before?: CampaignContent): Promise<CampaignContent> {
  if (!t) return {};
  const found = (await campaignTemplates(ctx.workspace.id)).find((x) => x.name === t.name && x.language === t.language);
  if (!found) throw badRequest('This template is not approved on WhatsApp. Choose another one.');
  if (found.unsupported) throw badRequest('This template has a part ArchCRM can’t fill in yet. Choose another one.');
  const same = before?.template?.name === t.name && before.template.language === t.language;
  return { template: { name: found.name, language: found.language, body: found.body, category: found.category, params: t.params.slice(0, found.params), imageKey: same ? before.template!.imageKey : null } };
}

const audienceOf = (a: z.infer<typeof audienceBody>) => a as CampaignAudience;

async function assertFollowUp(ctx: WorkspaceContext, a: z.infer<typeof audienceBody>) {
  if (a.from) await load(ctx, a.from.campaignId);
}

/** What still has to be filled in before a campaign can go out. */
async function problem(ctx: WorkspaceContext, c: Campaign): Promise<string | null> {
  const t = c.content.template;
  if (!t) return 'Choose a template first.';
  if (!(await waAccount(ctx.workspace.id))) return 'WhatsApp is not connected. Connect it in Settings > WhatsApp.';
  const now_ = (await campaignTemplates(ctx.workspace.id)).find((x) => x.name === t.name && x.language === t.language);
  if (!now_) return 'This template is no longer approved on WhatsApp. Choose another one.';
  if (now_.body !== t.body) return 'This template was changed on WhatsApp. Choose it again and check the message.';
  if (t.params.length < now_.params || t.params.some((p) => p.kind === 'text' && !p.value)) return 'Fill in every blank in the message.';
  if (now_.image && !t.imageKey) return 'Add the picture this template starts with.';
  return null;
}

export async function campaignRoutes(app: FastifyInstance) {
  app.get('/api/campaigns', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.view');
    const rows = await db.select({ c: campaign, by: user.name }).from(campaign).leftJoin(user, eq(user.id, campaign.createdBy)).where(eq(campaign.workspaceId, ctx.workspace.id)).orderBy(desc(campaign.createdAt)).limit(1000);
    const totals = await db.select({ id: r.campaignId, ...counts }).from(r).where(eq(r.workspaceId, ctx.workspace.id)).groupBy(r.campaignId);
    const byId = new Map(totals.map(({ id, ...t }) => [id, t]));
    return {
      campaigns: rows.map(({ c, by }) => ({ id: c.id, name: c.name, channel: c.channel, status: c.status, scheduledAt: c.scheduledAt, startedAt: c.startedAt, finishedAt: c.finishedAt, createdAt: c.createdAt, note: c.note, by, counts: byId.get(c.id) ?? noCounts })),
    };
  });

  /** What the campaign form offers: approved templates, the firm's tags and cities, and WhatsApp's daily limit. */
  app.get('/api/campaigns/options', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const acc = await waAccount(ctx.workspace.id);
    let templates: Awaited<ReturnType<typeof campaignTemplates>> = [];
    let templatesError: string | null = null;
    if (acc) {
      try {
        templates = await campaignTemplates(ctx.workspace.id);
      } catch (err) {
        templatesError = err instanceof HttpError ? err.message : 'WhatsApp did not answer. Try again in a minute.';
      }
    }
    const tags = await db.select({ id: contactTag.id, name: contactTag.name }).from(contactTag).where(eq(contactTag.workspaceId, ctx.workspace.id)).orderBy(asc(contactTag.position));
    const cities = await db.execute(sql`select min(trim(city)) as city from (select city from lead where workspace_id = ${ctx.workspace.id} and archived_at is null union all select city from contact where workspace_id = ${ctx.workspace.id} and archived_at is null) x
      where trim(coalesce(city, '')) <> '' group by lower(trim(city)) order by count(*) desc, 1 limit 200`);
    return { connected: Boolean(acc), from: acc?.displayPhone ?? null, templates, templatesError, dailyLimit: acc ? await waDailyLimit(acc) : null, tags, cities: (cities.rows as Array<{ city: string }>).map((x) => x.city), fields: campaignFields };
  });

  /** How many people a choice reaches, and why others are left out. */
  app.post('/api/campaigns/audience', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const b = z.object({ channel: z.enum(['whatsapp']).default('whatsapp'), audience: audienceBody, params: z.array(paramBody).max(30).default([]) }).parse(request.body);
    await assertFollowUp(ctx, b.audience);
    const { people, leftOut, matched } = await resolveAudience(ctx, b.channel, audienceOf(b.audience), b.params);
    const acc = await waAccount(ctx.workspace.id);
    const limit = acc ? await waDailyLimit(acc) : null;
    return { count: people.length, matched, leftOut, sample: people.slice(0, 5), days: limit ? Math.max(1, Math.ceil(people.length / limit)) : 1, limit };
  });

  app.post('/api/campaigns', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const b = campaignBody.parse(request.body);
    await assertFollowUp(ctx, b.audience);
    const [row] = await db
      .insert(campaign)
      .values({ workspaceId: ctx.workspace.id, name: b.name, channel: b.channel, audience: audienceOf(b.audience), content: await contentFor(ctx, b.template), scheduledAt: b.at ? new Date(b.at) : null, createdBy: ctx.user.id })
      .returning();
    return reply.code(201).send({ campaign: row });
  });

  app.patch<{ Params: { id: string } }>('/api/campaigns/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.edit');
    const c = await load(ctx, request.params.id);
    const b = campaignBody.partial().parse(request.body);
    // A campaign that has gone out can still be renamed; its people and message are history.
    const open = c.status === 'draft' || c.status === 'scheduled';
    if (!open && (b.audience || b.template !== undefined)) throw conflict('This campaign has already gone out. Make a copy to change it.');
    if (b.audience) await assertFollowUp(ctx, b.audience);
    const content = b.template !== undefined ? await contentFor(ctx, b.template, c.content) : undefined;
    const next = { ...c, ...(b.audience ? { audience: audienceOf(b.audience) } : {}), ...(content ? { content } : {}) };
    if (c.status === 'scheduled') {
      const wrong = await problem(ctx, next);
      if (wrong) throw badRequest(wrong);
    }
    const [row] = await db
      .update(campaign)
      .set({ ...(c.status === 'draft' && b.at !== undefined ? { scheduledAt: b.at ? new Date(b.at) : null } : {}), ...(b.name ? { name: b.name } : {}), ...(b.audience ? { audience: audienceOf(b.audience) } : {}), ...(content ? { content } : {}), ...(open ? { note: null } : {}) })
      .where(and(eq(campaign.id, c.id), eq(campaign.status, c.status)))
      .returning();
    if (!row) throw conflict('This campaign has just started sending.');
    return { campaign: row };
  });

  app.delete<{ Params: { id: string } }>('/api/campaigns/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.delete');
    const c = await load(ctx, request.params.id);
    if (c.startedAt) throw conflict('A campaign that has gone out is kept, so the results stay correct.');
    const gone = await db.delete(campaign).where(and(eq(campaign.id, c.id), eq(campaign.status, c.status), sql`${campaign.startedAt} is null`)).returning({ id: campaign.id });
    if (!gone.length) throw conflict('This campaign has just started sending.');
    await audit(ctx, 'campaign.deleted', c.name, {}, request.ip);
    return reply.code(204).send();
  });

  /** A new draft with the same people and message. */
  app.post<{ Params: { id: string } }>('/api/campaigns/:id/copy', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const c = await load(ctx, request.params.id);
    const [row] = await db.insert(campaign).values({ workspaceId: ctx.workspace.id, name: `${c.name} (copy)`.slice(0, 120), channel: c.channel, audience: c.audience, content: c.content, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ campaign: row });
  });

  app.post<{ Params: { id: string } }>('/api/campaigns/:id/image', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.edit');
    const c = await load(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose a picture.');
    const ext = imageTypes[file.mimetype];
    if (!ext || !c.content.template || (c.status !== 'draft' && c.status !== 'scheduled')) {
      file.file.resume();
      throw badRequest(!ext ? 'WhatsApp takes JPG and PNG pictures.' : !c.content.template ? 'Choose a template first.' : 'This campaign has already gone out.');
    }
    const key = path.join(ctx.workspace.id, 'campaigns', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > IMAGE_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'The picture can be up to 5 MB.');
    }
    // The old picture stays on disk: a copy of this campaign may use it.
    const [row] = await db.update(campaign).set({ content: { ...c.content, template: { ...c.content.template, imageKey: key } } }).where(and(eq(campaign.id, c.id), eq(campaign.status, c.status))).returning();
    if (!row) throw conflict('This campaign has just started sending.');
    return reply.code(201).send({ campaign: row });
  });

  app.get<{ Params: { id: string } }>('/api/campaigns/:id/image', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.view');
    const key = (await load(ctx, request.params.id)).content.template?.imageKey;
    if (!key) throw notFound('Picture');
    reply.header('Content-Type', key.endsWith('.png') ? 'image/png' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(filePath(key)));
  });

  /** One copy to a number the sender types, filled in as the first person on the list would see it. */
  app.post<{ Params: { id: string } }>('/api/campaigns/:id/test', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const c = await load(ctx, request.params.id);
    const phone = normalizePhone(z.object({ phone: z.string() }).parse(request.body).phone);
    if (!phone) throw badRequest('Enter a valid phone number, for example 98765 43210.');
    const wrong = await problem(ctx, c);
    if (wrong) throw badRequest(wrong);
    const t = c.content.template!;
    const acc = (await waAccount(ctx.workspace.id))!;
    const { people } = await resolveAudience(ctx, c.channel, c.audience, t.params);
    const params = people[0]?.params ?? t.params.map((p) => (p.kind === 'text' ? p.value : p.fallback) || 'Example');
    const imageId = t.imageKey ? await uploadWhatsAppImage(acc, t.imageKey) : null;
    await sendTemplateMessage(acc, phone, { name: t.name, language: t.language, params, imageId });
    return { ok: true, phone };
  });

  /** Send now, or at a time. The sender confirms that these people agreed to hear from the firm. */
  app.post<{ Params: { id: string } }>('/api/campaigns/:id/send', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const c = await load(ctx, request.params.id);
    const b = z.object({ at: z.iso.datetime({ offset: true }).nullish(), agreed: z.literal(true, 'Confirm that these people agreed to hear from you.') }).parse(request.body);
    if (c.status !== 'draft' && c.status !== 'scheduled') throw conflict('This campaign has already gone out.');
    const at = b.at ? new Date(b.at) : now();
    if (b.at && at.getTime() < now().getTime() - 60_000) throw badRequest('Choose a time in the future.');
    const wrong = await problem(ctx, c);
    if (wrong) throw badRequest(wrong);
    if (!(await resolveAudience(ctx, c.channel, c.audience, c.content.template!.params)).people.length) throw badRequest('Nobody is left to send this to. Check who it goes to.');
    const [row] = await db.update(campaign).set({ status: 'scheduled', scheduledAt: at, sentBy: ctx.user.id, note: null }).where(and(eq(campaign.id, c.id), eq(campaign.status, c.status))).returning();
    if (!row) throw conflict('This campaign has just started sending.');
    await audit(ctx, b.at ? 'campaign.scheduled' : 'campaign.sent', c.name, { at: at.toISOString() }, request.ip);
    if (!b.at) void runCampaigns(request.log).catch((err) => request.log.error({ err }, 'Campaign run failed'));
    return { campaign: row };
  });

  /** Take a scheduled campaign back to a draft, or stop one that is going out. */
  app.post<{ Params: { id: string } }>('/api/campaigns/:id/cancel', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.create');
    const c = await load(ctx, request.params.id);
    const [back] = await db.update(campaign).set({ status: 'draft', scheduledAt: null }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'scheduled'))).returning();
    if (back) return { campaign: back };
    const row = await db.transaction(async (tx) => {
      const [stopped] = await tx.update(campaign).set({ status: 'cancelled', finishedAt: now(), note: null, resumeAt: null }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'sending'))).returning();
      if (stopped) await tx.update(r).set({ status: 'skipped', reason: 'stopped' }).where(and(eq(r.campaignId, c.id), eq(r.status, 'queued')));
      return stopped;
    });
    if (!row) throw conflict('This campaign is not going out.');
    await audit(ctx, 'campaign.stopped', c.name, {}, request.ip);
    return { campaign: row };
  });

  app.get<{ Params: { id: string } }>('/api/campaigns/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.view');
    const c = await load(ctx, request.params.id);
    const [total] = await db.select(counts).from(r).where(eq(r.campaignId, c.id));
    const reasons = await db.select({ status: r.status, reason: r.reason, detail: sql<string | null>`case when ${r.reason} = 'other' then ${r.detail} end`, count: sql<number>`count(*)::int` }).from(r).where(and(eq(r.campaignId, c.id), inArray(r.status, ['failed', 'skipped']))).groupBy(r.status, r.reason, sql`3`).orderBy(sql`4 desc`);
    const names = await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, [c.createdBy, c.sentBy].filter((x): x is string => Boolean(x)).concat('')));
    // Deals opened, and deals won, by these people after they got the message. It may not be the reason.
    let deals: { opened: number; won: number; value: number } | null = null;
    if (ctx.permissions.has('deals.view') && c.startedAt) {
      const theirs = (after: SQL) => sql`exists (select 1 from campaign_recipient r left join lead l on l.id = r.lead_id where r.campaign_id = ${c.id} and r.sent_at is not null and ${after} > r.sent_at
        and (deal.lead_id = r.lead_id or deal.contact_id = r.contact_id or deal.contact_id = l.contact_id))`;
      const won = sql`exists (select 1 from pipeline_stage s where s.id = deal.stage_id and s.kind = 'won') and ${theirs(sql`deal.closed_at`)}`;
      const res = await db.execute(sql`select count(*) filter (where ${theirs(sql`deal.created_at`)})::int as opened, count(*) filter (where ${won})::int as won, coalesce(sum(deal.value) filter (where ${won}), 0)::float8 as value from deal where ${dealBase(ctx)}`);
      deals = res.rows[0] as { opened: number; won: number; value: number };
    }
    const nameOf = (id: string | null) => names.find((x) => x.id === id)?.name ?? null;
    return { campaign: c, counts: total ?? noCounts, reasons, by: nameOf(c.createdBy), sentByName: nameOf(c.sentBy), deals };
  });

  const peopleQuery = z.object({ group: z.enum(Object.keys(groups) as [string, ...string[]]).default('all'), reason: z.string().max(40).optional(), q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1) });
  const peopleWhere = (ctx: WorkspaceContext, id: string, q: z.infer<typeof peopleQuery>) => {
    const like = q.q ? `%${q.q.replace(/[%_\\]/g, '\\$&')}%` : null;
    return and(eq(r.campaignId, id), groups[q.group], q.reason ? eq(r.reason, q.reason) : undefined, like ? or(ilike(r.name, like), ilike(r.address, like)) : undefined);
  };
  const PAGE = 50;

  app.get<{ Params: { id: string } }>('/api/campaigns/:id/people', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.view');
    const c = await load(ctx, request.params.id);
    const q = peopleQuery.parse(request.query);
    const all = peopleWhere(ctx, c.id, q);
    const mine = and(all, visible(ctx));
    const [people, [seen], [every]] = await Promise.all([
      db.select({ id: r.id, name: r.name, address: r.address, leadId: r.leadId, contactId: r.contactId, status: r.status, reason: r.reason, detail: r.detail, sentAt: r.sentAt, deliveredAt: r.deliveredAt, readAt: r.readAt, repliedAt: r.repliedAt }).from(r).where(mine).orderBy(asc(r.name), asc(r.id)).limit(PAGE).offset((q.page - 1) * PAGE),
      db.select({ n: sql<number>`count(*)::int` }).from(r).where(mine),
      db.select({ n: sql<number>`count(*)::int` }).from(r).where(all),
    ]);
    // Says so when some people belong to colleagues, so the list and the count above it can be compared.
    return { people, total: seen?.n ?? 0, hidden: (every?.n ?? 0) - (seen?.n ?? 0), pageSize: PAGE };
  });

  app.get<{ Params: { id: string } }>('/api/campaigns/:id/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'campaigns.view');
    assertCan(ctx, 'data.export');
    const c = await load(ctx, request.params.id);
    const rows = await db.select().from(r).where(and(peopleWhere(ctx, c.id, peopleQuery.parse(request.query)), visible(ctx))).orderBy(asc(r.name), asc(r.id));
    const ist = (d: Date | null) => (d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 16).replace('T', ' ') : '');
    const cell = (v: string) => {
      const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const lines = rows.map((x) => [x.name, x.address, x.status, x.reason ?? '', ist(x.sentAt), ist(x.deliveredAt), ist(x.readAt), ist(x.repliedAt)].map(cell).join(','));
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="campaign-${c.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv"`);
    return `\uFEFF${[['Name', 'Sent to', 'Status', 'Reason', 'Sent', 'Delivered', 'Read', 'Replied'].join(','), ...lines].join('\r\n')}`;
  });

  // ---------- Opt-outs on a lead or contact ----------

  const person = async (ctx: WorkspaceContext, kind: string, id: string) => {
    if ((kind !== 'lead' && kind !== 'contact') || !z.uuid().safeParse(id).success) throw notFound();
    assertCan(ctx, kind === 'lead' ? 'leads.view' : 'contacts.view');
    const t = kind === 'lead' ? lead : contact;
    const [row] = await db.select({ phone: t.phone, ownerId: t.ownerId, createdBy: t.createdBy }).from(t).where(and(eq(t.id, id), eq(t.workspaceId, ctx.workspace.id)));
    if (!row || !canSeeRecord(ctx, row)) throw notFound();
    return row;
  };
  const choicesOf = async (ctx: WorkspaceContext, row: { phone: string | null }) => {
    const out = [];
    for (const channel of smsEnabled() ? (['whatsapp', 'sms'] as const) : (['whatsapp'] as const)) {
      const address = marketingAddress(row.phone);
      if (!address) continue;
      const [m] = await db.select({ optedOut: marketingChoice.optedOut, source: marketingChoice.source, at: marketingChoice.changedAt, by: user.name }).from(marketingChoice).leftJoin(user, eq(user.id, marketingChoice.changedBy)).where(and(eq(marketingChoice.workspaceId, ctx.workspace.id), eq(marketingChoice.channel, channel), eq(marketingChoice.address, address)));
      out.push({ channel, address, optedOut: m?.optedOut ?? false, source: m?.source ?? null, at: m?.at ?? null, by: m?.by ?? null });
    }
    return out;
  };

  app.get<{ Params: { kind: string; id: string } }>('/api/marketing-choices/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    return { choices: await choicesOf(ctx, await person(ctx, request.params.kind, request.params.id)) };
  });

  app.put<{ Params: { kind: string; id: string } }>('/api/marketing-choices/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    const row = await person(ctx, request.params.kind, request.params.id);
    assertCan(ctx, request.params.kind === 'lead' ? 'leads.edit' : 'contacts.edit');
    const b = z.object({ channel: z.enum(['whatsapp', 'sms']), optedOut: z.boolean() }).parse(request.body);
    if (b.channel === 'sms' && !smsEnabled()) throw badRequest('Texting is switched off.');
    const address = marketingAddress(row.phone);
    if (!address) throw badRequest('Add a phone number first.');
    await setMarketingChoice({ workspaceId: ctx.workspace.id, channel: b.channel, address, optedOut: b.optedOut, source: 'person', userId: ctx.user.id });
    return { choices: await choicesOf(ctx, row) };
  });
}
