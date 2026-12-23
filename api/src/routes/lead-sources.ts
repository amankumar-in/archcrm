// Settings > Lead sources and Settings > Lead assignment, plus the Meta connect flow.
import { createHmac } from 'node:crypto';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { captureEvent, lead, leadAssignmentRule, leadSource, membership, metaConnection, metaPage, user } from '../db/schema/index.js';
import { env } from '../env.js';
import { ingestLead, type LeadSourceRow } from '../lib/capture.js';
import { now, nowMs } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, conflict, HttpError, notFound } from '../lib/errors.js';
import { pullIndiaMart } from '../lib/indiamart.js';
import { exchangeCode, listPages, loginUrl, MetaError, metaEnabled, pageInstagram, recentLeads, subscribePage, unsubscribePage } from '../lib/meta.js';
import { mapMeta } from './capture.js';
import { decrypt, encrypt, randomToken, safeEqual, sha256 } from '../lib/secrets.js';
import { captureKindKeys, captureKinds, kindOf } from '../modules/capture-kinds.js';
import { leadOptionKeys, serviceTypes } from '../modules/lead-options.js';

const apiBase = () => (env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, '');
const webBase = () => (env.WEB_ORIGINS[0] ?? '').replace(/\/$/, '');

export const formFieldKeys = ['email', 'city', 'locality', 'service', 'propertyType', 'configuration', 'budget', 'message'] as const;

/** The addresses a firm pastes into each provider. */
export function sourceLinks(source: LeadSourceRow) {
  const kind = kindOf(source.kind);
  const t = source.token;
  const emailDomain = env.INBOUND_EMAIL_DOMAIN;
  return {
    webhookUrl:
      source.kind === 'google_ads'
        ? `${apiBase()}/api/capture/google/${t}`
        : source.kind === 'indiamart'
          ? `${apiBase()}/api/capture/indiamart/${t}`
          : kind?.connect === 'webhook' || kind?.alsoWebhook
            ? `${apiBase()}/api/capture/hook/${t}`
            : null,
    formUrl: source.kind === 'website_form' ? `${webBase()}/f/${t}` : null,
    formPostUrl: source.kind === 'website_form' ? `${apiBase()}/api/capture/forms/${t}` : null,
    apiUrl: source.kind === 'api' ? `${apiBase()}/api/capture/v1/leads` : null,
    emailAddress: (kind?.connect === 'email' || kind?.alsoEmail) && emailDomain ? `${t}@${emailDomain}` : null,
  };
}

type Status = 'receiving' | 'waiting' | 'attention' | 'paused' | 'not_connected' | 'unavailable';

function statusOf(source: LeadSourceRow, extra: { metaPages?: number; metaConnected?: boolean }): Status {
  const kind = kindOf(source.kind);
  if (source.paused) return 'paused';
  if (source.kind === 'meta') {
    if (!metaEnabled()) return 'unavailable';
    if (!extra.metaConnected || !extra.metaPages) return 'not_connected';
  }
  if (kind?.connect === 'email' && !kind.alsoWebhook && !env.INBOUND_EMAIL_DOMAIN) return 'unavailable';
  if (source.lastErrorAt && (!source.lastLeadAt || source.lastErrorAt > source.lastLeadAt)) return 'attention';
  if (source.lastLeadAt) return 'receiving';
  return 'waiting';
}

const publicSource = (source: LeadSourceRow, extra: { metaPages?: number; metaConnected?: boolean } = {}) => {
  const { secret: _secret, keyHash: _keyHash, config, ...rest } = source;
  const { pullKey, ...safeConfig } = config as Record<string, unknown>;
  return {
    ...rest,
    config: { ...safeConfig, hasPullKey: Boolean(pullKey) },
    status: statusOf(source, extra),
    links: sourceLinks(source),
  };
};

/** Another organization gets this Page's messages, so the Page must stay subscribed to them. */
async function othersMessage(pageId: string, workspaceId: string) {
  const [other] = await db.select({ id: metaPage.id }).from(metaPage).where(and(eq(metaPage.pageId, pageId), eq(metaPage.messages, true), sql`${metaPage.workspaceId} <> ${workspaceId}`)).limit(1);
  return Boolean(other);
}

async function loadSource(ctx: WorkspaceContext, id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound('Lead source');
  const [row] = await db.select().from(leadSource).where(and(eq(leadSource.id, id), eq(leadSource.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Lead source');
  return row;
}

// ---------- OAuth state for the Meta login (signed, expires in 15 minutes) ----------

function signState(data: { w: string; u: string; s: string; i?: 'instagram' | 'messenger' }) {
  const payload = Buffer.from(JSON.stringify({ ...data, e: nowMs() + 15 * 60_000 })).toString('base64url');
  const mac = createHmac('sha256', env.BETTER_AUTH_SECRET).update(`meta:${payload}`).digest('base64url');
  return `${payload}.${mac}`;
}

function readState(state: string): { w: string; u: string; s: string; i?: 'instagram' | 'messenger' } | null {
  const [payload, mac] = state.split('.');
  if (!payload || !mac) return null;
  const expected = createHmac('sha256', env.BETTER_AUTH_SECRET).update(`meta:${payload}`).digest('base64url');
  if (!safeEqual(mac, expected)) return null;
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { w: string; u: string; s: string; i?: 'instagram' | 'messenger'; e: number };
  return data.e > nowMs() ? data : null;
}

const formConfig = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  intro: z.string().trim().max(500).nullish(),
  fields: z.array(z.enum(formFieldKeys)).max(formFieldKeys.length).optional(),
  submitLabel: z.string().trim().min(1).max(40).optional(),
  thankYou: z.string().trim().min(1).max(300).optional(),
  consent: z.string().trim().max(500).nullish(),
  /** The words beside the optional tick box for offers. Empty: the firm's own wording, if it has any. */
  offers: z.string().trim().max(500).nullish(),
  /**
   * The form builder's extra questions (HubSpot forms): the firm's own lead fields or free questions, each on a
   * step, optionally shown only when an earlier answer matches (conditional logic).
   */
  questions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        source: z.enum(['custom', 'question']),
        key: z.string().max(80).nullish(),
        label: z.string().trim().min(1, 'Write each question.').max(200),
        type: z.enum(['text', 'long_text', 'number', 'date', 'select', 'checkbox']).default('text'),
        options: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
        required: z.boolean().default(false),
        step: z.number().int().min(1).max(5).default(1),
        showIf: z.object({ id: z.string().max(40), value: z.string().max(200) }).nullish(),
      }),
    )
    .max(40)
    .optional(),
  /** Titles of the form's steps after the first; more than one step makes a multi-step form. */
  stepTitles: z.array(z.string().trim().max(80)).max(5).optional(),
  redirectUrl: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), 'The thank-you page must be a full https:// address.'),
  /**
   * A landing page around the form (HubSpot landing pages, for an ad's click): a headline, a few points, photos of the
   * firm's own projects and a WhatsApp button, with the form below.
   */
  page: z
    .object({
      enabled: z.boolean().default(false),
      headline: z.string().trim().max(120).nullish(),
      subheadline: z.string().trim().max(300).nullish(),
      points: z.array(z.string().trim().min(1).max(120)).max(5).default([]),
      photoIds: z.array(z.uuid()).max(8).default([]),
      showWhatsApp: z.boolean().default(false),
    })
    .optional(),
});

const sampleLeads: Record<string, Record<string, string>> = {
  default: { name: 'Priya Sharma', phone: '+919876500001', email: 'priya.sharma@example.com', city: 'Pune', locality: 'Baner', service: 'Full home interiors', configuration: '3 BHK', budget: '15 lakh', message: 'Possession next month. Looking for full home interiors.' },
};

export async function leadSourceRoutes(app: FastifyInstance) {
  /** Photos of the firm's projects to put on a landing page (newest first). */
  app.get('/api/landing-photos', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const rows = await db.execute(sql`select ph.id, ph.project_id as "projectId", p.name as "projectName", ph.caption, ph.room from project_photo ph join project p on p.id = ph.project_id
      where ph.workspace_id = ${ctx.workspace.id} and ph.kind = 'photo' and ph.mime_type like 'image/%' order by ph.created_at desc limit 80`);
    return { photos: rows.rows };
  });

  app.get('/api/lead-sources', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const sources = await db.select().from(leadSource).where(eq(leadSource.workspaceId, ctx.workspace.id)).orderBy(asc(leadSource.createdAt));
    const [conn] = await db.select({ id: metaConnection.workspaceId }).from(metaConnection).where(eq(metaConnection.workspaceId, ctx.workspace.id));
    const pages = await db.select({ id: metaPage.id }).from(metaPage).where(and(eq(metaPage.workspaceId, ctx.workspace.id), eq(metaPage.subscribed, true)));
    const [unassigned] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(leadAssignmentRule)
      .where(and(eq(leadAssignmentRule.workspaceId, ctx.workspace.id), eq(leadAssignmentRule.active, true)));
    return {
      kinds: captureKinds,
      sources: sources.map((s) => publicSource(s, { metaConnected: Boolean(conn), metaPages: pages.length })),
      metaAvailable: metaEnabled(),
      emailAvailable: Boolean(env.INBOUND_EMAIL_DOMAIN),
      hasAssignmentRules: (unassigned?.value ?? 0) > 0,
    };
  });

  app.post('/api/lead-sources', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ kind: z.enum(captureKindKeys), name: z.string().trim().min(1).max(80).optional() }).parse(request.body);
    const kind = kindOf(body.kind)!;
    if (kind.single) {
      const [existing] = await db.select({ id: leadSource.id }).from(leadSource).where(and(eq(leadSource.workspaceId, ctx.workspace.id), eq(leadSource.kind, body.kind)));
      if (existing) throw conflict(`${kind.label} is already added.`);
    }
    const apiKey = body.kind === 'api' ? `ak_${randomToken(24)}` : null;
    const googleKey = body.kind === 'google_ads' ? randomToken(16) : null;
    const [row] = await db
      .insert(leadSource)
      .values({
        workspaceId: ctx.workspace.id,
        kind: body.kind,
        name: body.name ?? kind.label,
        token: randomToken(),
        secret: googleKey ? encrypt(googleKey) : null,
        keyHash: apiKey ? sha256(apiKey) : null,
        keyHint: apiKey ? apiKey.slice(-4) : null,
        config: body.kind === 'website_form' ? { fields: ['email', 'city', 'service', 'message'] } : {},
        createdBy: ctx.user.id,
      })
      .returning();
    return reply.code(201).send({ source: publicSource(row!), apiKey });
  });

  app.get<{ Params: { id: string } }>('/api/lead-sources/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const events = await db
      .select({
        id: captureEvent.id,
        outcome: captureEvent.outcome,
        summary: captureEvent.summary,
        message: captureEvent.message,
        receivedAt: captureEvent.receivedAt,
        leadId: captureEvent.leadId,
        leadNumber: lead.number,
      })
      .from(captureEvent)
      .leftJoin(lead, eq(lead.id, captureEvent.leadId))
      .where(eq(captureEvent.sourceId, source.id))
      .orderBy(desc(captureEvent.receivedAt))
      .limit(50);
    let meta = null;
    if (source.kind === 'meta') {
      const [conn] = await db.select().from(metaConnection).where(eq(metaConnection.workspaceId, ctx.workspace.id));
      const pages = await db.select({ id: metaPage.id, pageId: metaPage.pageId, pageName: metaPage.pageName, subscribed: metaPage.subscribed, lastError: metaPage.lastError, messages: metaPage.messages, instagramName: metaPage.instagramName }).from(metaPage).where(eq(metaPage.sourceId, source.id)).orderBy(asc(metaPage.pageName));
      meta = conn ? { connected: true, userName: conn.metaUserName, tokenExpiresAt: conn.tokenExpiresAt, pages } : { connected: false, userName: null, tokenExpiresAt: null, pages };
    }
    const subscribedPages = meta?.pages.filter((p) => p.subscribed).length ?? 0;
    return {
      source: publicSource(source, { metaConnected: Boolean(meta?.connected), metaPages: subscribedPages }),
      kind: kindOf(source.kind),
      googleKey: source.kind === 'google_ads' && source.secret ? decrypt(source.secret) : null,
      events,
      meta,
      metaAvailable: metaEnabled(),
    };
  });

  app.patch<{ Params: { id: string } }>('/api/lead-sources/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const body = z
      .object({
        name: z.string().trim().min(1, 'Enter a name.').max(80).optional(),
        paused: z.boolean().optional(),
        form: formConfig.optional(),
        /** IndiaMART Pull API key; empty string removes it. */
        pullKey: z.string().trim().max(200).optional(),
      })
      .parse(request.body);
    const config = { ...(source.config as Record<string, unknown>) };
    if (body.form) {
      if (source.kind !== 'website_form') throw badRequest('Only website forms have form settings.');
      // Landing page photos must be this firm's own project photos.
      const ids = body.form.page?.photoIds ?? [];
      if (ids.length) {
        const found = await db.execute(sql`select id from project_photo where workspace_id = ${ctx.workspace.id} and id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`);
        if (found.rows.length !== new Set(ids).size) throw badRequest('Choose photos from your own projects.');
      }
      Object.assign(config, body.form);
    }
    if (body.pullKey !== undefined) {
      if (source.kind !== 'indiamart') throw badRequest('Only IndiaMART uses a Pull API key.');
      if (body.pullKey) {
        config.pullKey = encrypt(body.pullKey);
        config.lastPulledAt = 0;
      } else delete config.pullKey;
    }
    const [row] = await db
      .update(leadSource)
      .set({ ...(body.name ? { name: body.name } : {}), ...(body.paused !== undefined ? { paused: body.paused } : {}), config })
      .where(eq(leadSource.id, source.id))
      .returning();
    return { source: publicSource(row!) };
  });

  app.delete<{ Params: { id: string } }>('/api/lead-sources/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    if (source.kind === 'meta') {
      const pages = await db.select().from(metaPage).where(eq(metaPage.sourceId, source.id));
      for (const p of pages) if (p.subscribed) await unsubscribePage(p.pageId, decrypt(p.pageToken)).catch(() => undefined);
    }
    await db.delete(leadSource).where(eq(leadSource.id, source.id));
    return reply.code(204).send();
  });

  /** New URL token (and new API key or Google key). The old ones stop working at once. */
  app.post<{ Params: { id: string } }>('/api/lead-sources/:id/rotate', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    if (source.kind === 'meta') throw badRequest('Facebook and Instagram use your Facebook login, not a link.');
    const apiKey = source.kind === 'api' ? `ak_${randomToken(24)}` : null;
    const googleKey = source.kind === 'google_ads' ? randomToken(16) : null;
    const [row] = await db
      .update(leadSource)
      .set({
        token: randomToken(),
        ...(apiKey ? { keyHash: sha256(apiKey), keyHint: apiKey.slice(-4) } : {}),
        ...(googleKey ? { secret: encrypt(googleKey) } : {}),
      })
      .where(eq(leadSource.id, source.id))
      .returning();
    return { source: publicSource(row!), apiKey, googleKey };
  });

  /** Sends a sample enquiry through the same steps a real one takes, marked as a test. */
  app.post<{ Params: { id: string } }>('/api/lead-sources/:id/test', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const kind = kindOf(source.kind)!;
    const sample = sampleLeads.default!;
    const unique = String(nowMs()).slice(-5);
    const result = await ingestLead(
      source,
      {
        ...sample,
        phone: `+9198765${unique}`,
        email: `test-${unique}@example.com`,
        campaign: kind.group === 'ads' ? 'Test campaign' : null,
        adName: kind.group === 'ads' ? 'Test ad' : null,
        formName: `${kind.label} test`,
        utmSource: kind.group === 'ads' ? kind.leadSource : null,
      },
      { isTest: true, payload: { test: true, sentBy: ctx.user.name } },
    );
    return { outcome: result.outcome, leadId: result.leadId ?? null, message: result.message ?? null };
  });

  app.post<{ Params: { id: string } }>('/api/lead-sources/:id/pull', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    if (source.kind !== 'indiamart') throw badRequest('Only IndiaMART can be fetched.');
    const { days } = z.object({ days: z.number().int().min(1).max(7).optional() }).parse(request.body ?? {});
    const last = Number((source.config as { lastPulledAt?: number }).lastPulledAt ?? 0);
    if (nowMs() - last < 5 * 60_000) throw new HttpError(429, 'too_soon', 'IndiaMART allows one fetch every 5 minutes. Try again shortly.');
    return pullIndiaMart(source, days ? nowMs() - days * 24 * 3600_000 : undefined);
  });

  // ---------- Meta connection ----------

  /** Fetch the last week's leads from the connected Pages' forms now (Zoho's Sync now); leads already in ArchCRM are skipped. */
  app.post<{ Params: { id: string } }>('/api/lead-sources/:id/meta/fetch', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    if (source.kind !== 'meta') throw badRequest('Only Facebook and Instagram lead ads can be fetched this way.');
    const pages = await db.select().from(metaPage).where(and(eq(metaPage.sourceId, source.id), eq(metaPage.subscribed, true)));
    if (!pages.length) throw badRequest('Choose your Pages first.');
    let added = 0;
    let found = 0;
    for (const page of pages) {
      const items = await recentLeads(page.pageId, decrypt(page.pageToken));
      for (const { lead: l, formName } of items) {
        found++;
        const r = await ingestLead(source, mapMeta(l, formName), { externalId: l.id, payload: { fetched: true, lead: l } });
        if (r.outcome === 'created' || r.outcome === 'merged') added++;
      }
    }
    return { found, added };
  });

  app.post<{ Params: { id: string } }>('/api/lead-sources/:id/meta/connect', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    if (source.kind !== 'meta') throw badRequest('This is not a Facebook and Instagram source.');
    if (!metaEnabled()) throw new HttpError(503, 'meta_unavailable', 'Facebook and Instagram are not switched on for ArchCRM yet.');
    return { url: loginUrl(signState({ w: ctx.workspace.id, u: ctx.user.id, s: source.id })) };
  });

  // Facebook sends the browser back here after login.
  app.get('/api/integrations/meta/callback', async (request, reply) => {
    const q = z.object({ code: z.string().optional(), state: z.string().optional(), error_description: z.string().optional() }).parse(request.query);
    const state = q.state ? readState(q.state) : null;
    const back = (sourceId: string | null, result: string) =>
      reply.redirect(`${webBase()}/app/settings/lead-sources${sourceId ? `/${sourceId}` : ''}?meta=${encodeURIComponent(result)}`, 302);
    if (!state) return back(null, 'expired');
    const toInbox = (result: string) => reply.redirect(`${webBase()}/app/inbox?meta=${encodeURIComponent(result)}`, 302);
    if (!q.code) return state.i ? toInbox('cancelled') : back(state.s, 'cancelled');
    try {
      const [source] = await db.select().from(leadSource).where(and(eq(leadSource.id, state.s), eq(leadSource.workspaceId, state.w)));
      if (!source) return back(null, 'expired');
      const token = await exchangeCode(q.code);
      const values = {
        sourceId: source.id,
        metaUserId: token.userId,
        metaUserName: token.userName,
        userToken: encrypt(token.token),
        tokenExpiresAt: token.expiresIn ? new Date(nowMs() + token.expiresIn * 1000) : null,
        connectedBy: state.u,
      };
      await db.insert(metaConnection).values({ workspaceId: state.w, ...values }).onConflictDoUpdate({ target: metaConnection.workspaceId, set: values });
      await db.update(leadSource).set({ lastError: null, lastErrorAt: null }).where(eq(leadSource.id, source.id));
      if (state.i) {
        const result = await startMessages(state.w, source.id, token.token, state.i);
        return result ? toInbox(result) : back(source.id, 'connected');
      }
      return back(source.id, 'connected');
    } catch (err) {
      request.log.warn({ err }, 'Meta connect failed');
      if (state.i) return toInbox(err instanceof MetaError && err.code && (err.code === 10 || (err.code >= 200 && err.code < 300)) ? 'refused' : 'failed');
      return back(state.s, 'failed');
    }
  });

  /** The Pages the connected Facebook account manages, with which ones send leads here. */
  app.get<{ Params: { id: string } }>('/api/lead-sources/:id/meta/pages', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const [conn] = await db.select().from(metaConnection).where(eq(metaConnection.workspaceId, ctx.workspace.id));
    if (!conn) throw badRequest('Connect your Facebook account first.');
    try {
      const pages = await listPages(decrypt(conn.userToken));
      const chosen = await db.select({ pageId: metaPage.pageId, subscribed: metaPage.subscribed }).from(metaPage).where(eq(metaPage.sourceId, source.id));
      const on = new Set(chosen.filter((c) => c.subscribed).map((c) => c.pageId));
      return { pages: pages.map((p) => ({ id: p.id, name: p.name, canAdvertise: !p.tasks || p.tasks.includes('ADVERTISE'), selected: on.has(p.id) })) };
    } catch (err) {
      if (err instanceof MetaError) throw new HttpError(502, 'meta_error', `Facebook said: ${err.message} Connect your Facebook account again.`);
      throw err;
    }
  });

  app.put<{ Params: { id: string } }>('/api/lead-sources/:id/meta/pages', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const { pageIds } = z.object({ pageIds: z.array(z.string().regex(/^\d+$/)).max(100) }).parse(request.body);
    const [conn] = await db.select().from(metaConnection).where(eq(metaConnection.workspaceId, ctx.workspace.id));
    if (!conn) throw badRequest('Connect your Facebook account first.');
    let available;
    try {
      available = await listPages(decrypt(conn.userToken));
    } catch (err) {
      if (err instanceof MetaError) throw new HttpError(502, 'meta_error', `Facebook said: ${err.message} Connect your Facebook account again.`);
      throw err;
    }
    const wanted = new Set(pageIds);
    const errors: string[] = [];
    for (const page of available) {
      const [existing] = await db.select().from(metaPage).where(and(eq(metaPage.workspaceId, ctx.workspace.id), eq(metaPage.pageId, page.id)));
      if (wanted.has(page.id)) {
        let subscribed = false;
        let lastError: string | null = null;
        try {
          await subscribePage(page.id, page.access_token, existing?.messages || (await othersMessage(page.id, ctx.workspace.id)));
          subscribed = true;
        } catch (err) {
          lastError = (err as Error).message;
          errors.push(`${page.name}: ${lastError}`);
        }
        const values = { sourceId: source.id, pageName: page.name, pageToken: encrypt(page.access_token), subscribed, lastError };
        if (existing) await db.update(metaPage).set(values).where(eq(metaPage.id, existing.id));
        else await db.insert(metaPage).values({ workspaceId: ctx.workspace.id, pageId: page.id, ...values });
      } else if (existing?.subscribed) {
        // Another firm may still use this Page; only remove the app's subscription if none does.
        const [other] = await db
          .select({ id: metaPage.id })
          .from(metaPage)
          .where(and(eq(metaPage.pageId, page.id), eq(metaPage.subscribed, true), sql`${metaPage.workspaceId} <> ${ctx.workspace.id}`));
        if (!other) await unsubscribePage(page.id, page.access_token).catch(() => undefined);
        await db.update(metaPage).set({ subscribed: false, messages: false }).where(eq(metaPage.id, existing.id));
      }
    }
    if (errors.length) throw new HttpError(502, 'meta_error', `Some Pages could not be connected. ${errors.join(' ')} You need the Advertise task on a Page to receive its leads.`);
    return { ok: true };
  });

  const switchMessages = async (page: typeof metaPage.$inferSelect, token: string, on: boolean) => {
    const ig = on ? await pageInstagram(page.pageId, token) : null;
    await subscribePage(page.pageId, token, on || (await othersMessage(page.pageId, page.workspaceId)));
    const [row] = await db.update(metaPage).set({ messages: on, ...(on ? { instagramId: ig?.id ?? null, instagramName: ig?.username ?? null } : {}) }).where(eq(metaPage.id, page.id)).returning({ messages: metaPage.messages, instagramName: metaPage.instagramName });
    return row!;
  };

  /** Connect, in the inbox: straight to Facebook's own login, asking for messages too. */
  app.post('/api/inbox/connect', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { app: which } = z.object({ app: z.enum(['instagram', 'messenger']) }).parse(request.body);
    if (!metaEnabled()) throw new HttpError(503, 'meta_unavailable', 'This copy of ArchCRM is not set up with Facebook.');
    const mine = and(eq(leadSource.workspaceId, ctx.workspace.id), eq(leadSource.kind, 'meta'));
    let [source] = await db.select({ id: leadSource.id }).from(leadSource).where(mine);
    if (!source) [source] = await db.insert(leadSource).values({ workspaceId: ctx.workspace.id, kind: 'meta', name: kindOf('meta')!.label, token: randomToken(), config: {}, createdBy: ctx.user.id }).returning({ id: leadSource.id });
    return { url: loginUrl(signState({ w: ctx.workspace.id, u: ctx.user.id, s: source!.id, i: which }), true) };
  });

  /** Back from that login: the Pages already chosen, or the only one there is, start bringing their messages. Null: a Page has to be chosen first. */
  const startMessages = async (workspaceId: string, sourceId: string, userToken: string, which: 'instagram' | 'messenger') => {
    const available = await listPages(userToken);
    const chosen = await db.select().from(metaPage).where(and(eq(metaPage.workspaceId, workspaceId), eq(metaPage.subscribed, true)));
    const pages = available.filter((p) => (chosen.length ? chosen.some((c) => c.pageId === p.id) : available.length === 1));
    if (!pages.length) return null;
    let instagram = false;
    for (const p of pages) {
      const values = { sourceId, pageName: p.name, pageToken: encrypt(p.access_token), subscribed: true, lastError: null };
      const old = chosen.find((c) => c.pageId === p.id) ?? (await db.select().from(metaPage).where(and(eq(metaPage.workspaceId, workspaceId), eq(metaPage.pageId, p.id))))[0];
      const [row] = old ? await db.update(metaPage).set({ pageToken: values.pageToken, pageName: p.name }).where(eq(metaPage.id, old.id)).returning() : await db.insert(metaPage).values({ workspaceId, pageId: p.id, ...values, subscribed: false }).returning();
      const on = await switchMessages(row!, p.access_token, true);
      await db.update(metaPage).set({ subscribed: true, sourceId, lastError: null }).where(eq(metaPage.id, row!.id));
      if (on.instagramName) instagram = true;
    }
    return which === 'instagram' && !instagram ? 'no_instagram' : 'connected';
  };

  /** Bring a Page's Messenger messages, and its Instagram account's direct messages, into the inbox, or stop. */
  app.put<{ Params: { id: string } }>('/api/lead-sources/:id/meta/messages', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const source = await loadSource(ctx, request.params.id);
    const { pageId, on } = z.object({ pageId: z.string().regex(/^\d+$/), on: z.boolean() }).parse(request.body);
    const [page] = await db.select().from(metaPage).where(and(eq(metaPage.sourceId, source.id), eq(metaPage.pageId, pageId), eq(metaPage.subscribed, true)));
    if (!page) throw badRequest('Choose this Page and save first.');
    const token = decrypt(page.pageToken);
    try {
      return await switchMessages(page, token, on);
    } catch (err) {
      if (!(err instanceof MetaError)) throw err;
      // 10 and 200 to 299: the login did not include this permission.
      if (err.code === 10 || (err.code && err.code >= 200 && err.code < 300)) throw badRequest('Facebook has not allowed ArchCRM to read messages for this Page yet. Connect your Facebook account again and allow messages when it asks.');
      throw new HttpError(502, 'meta_error', `Facebook said: ${err.message}`);
    }
  });

  // ---------- Assignment rules ----------

  app.get('/api/lead-assignment', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const rules = await db.select().from(leadAssignmentRule).where(eq(leadAssignmentRule.workspaceId, ctx.workspace.id)).orderBy(asc(leadAssignmentRule.position));
    return { rules };
  });

  const ruleBody = z.object({
    name: z.string().trim().min(1, 'Give each rule a name.').max(80),
    active: z.boolean().default(true),
    sources: z.array(z.enum(leadOptionKeys.source)).default([]),
    cities: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    services: z.array(z.enum(leadOptionKeys.service)).default([]),
    method: z.enum(['round_robin', 'single']),
    userIds: z.array(z.string()).min(1, 'Choose at least one person for each rule.').max(100),
  });

  app.put('/api/lead-assignment', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { rules } = z.object({ rules: z.array(ruleBody).max(50) }).parse(request.body);
    const ids = [...new Set(rules.flatMap((r) => r.userIds))];
    if (ids.length) {
      const members = await db
        .select({ userId: membership.userId })
        .from(membership)
        .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active'), inArray(membership.userId, ids)));
      if (members.length !== ids.length) throw badRequest('Every person in a rule must be an active user in your organization.');
    }
    const existing = await db.select().from(leadAssignmentRule).where(eq(leadAssignmentRule.workspaceId, ctx.workspace.id));
    await db.transaction(async (tx) => {
      await tx.delete(leadAssignmentRule).where(eq(leadAssignmentRule.workspaceId, ctx.workspace.id));
      if (rules.length) {
        await tx.insert(leadAssignmentRule).values(
          rules.map((r, position) => {
            // Keep the round-robin turn when a rule's people did not change.
            const before = existing.find((e) => e.name === r.name && e.userIds.join() === r.userIds.join());
            return { ...r, position, workspaceId: ctx.workspace.id, lastIndex: before?.lastIndex ?? -1, createdAt: now() };
          }),
        );
      }
    });
    const saved = await db.select().from(leadAssignmentRule).where(eq(leadAssignmentRule.workspaceId, ctx.workspace.id)).orderBy(asc(leadAssignmentRule.position));
    return { rules: saved };
  });

  app.get('/api/lead-assignment/options', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const members = await db
      .select({ id: user.id, name: user.name })
      .from(membership)
      .innerJoin(user, eq(user.id, membership.userId))
      .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active')))
      .orderBy(asc(user.name));
    return { members, services: serviceTypes };
  });
}
