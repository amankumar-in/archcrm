import { leadArrived } from '../lib/automation.js';
import { keepAd } from '../lib/ads.js';
// Public endpoints that receive leads: Meta and Google Ads webhooks, IndiaMART push, portal webhooks,
// hosted website forms, the lead API and forwarded emails. None of these use a session; each is
// authenticated by the unguessable token in its URL, an API key, a signature or a shared secret.
// Registered as its own (encapsulated) plugin so it can keep the raw request body for signatures.
import formbody from '@fastify/formbody';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { fieldsFor } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { createReadStream } from 'node:fs';
import { leadSource, metaPage, projectPhoto, workspace } from '../db/schema/index.js';
import { filePath } from './media.js';
import { env } from '../env.js';
import { receiveSocial } from '../lib/social.js';
import { receiveWhatsApp, receiveWhatsAppChoices } from '../lib/whatsapp.js';
import { readFormConsent } from '../lib/consent.js';
import { firstPhone, ingestLead, mapAnswers, mapRecord, recordFailure, type CapturedLead, type LeadSourceRow } from '../lib/capture.js';
import { parseLeadEmail } from '../lib/email-leads.js';
import { mapIndiaMart, type IndiaMartRecord } from '../lib/indiamart.js';
import { fetchAd, fetchFormName, fetchLead, metaEnabled, validSignature, type MetaLead } from '../lib/meta.js';
import { decrypt, safeEqual, sha256 } from '../lib/secrets.js';
import { kindOf } from '../modules/capture-kinds.js';
import { offeredTo } from '../modules/firm-kinds.js';
import { configurations } from '../modules/lead-options.js';
import { rateLimit } from './public.js';

declare module 'fastify' {
  interface FastifyRequest {
    rawBody?: string;
  }
}

async function sourceByToken(token: string, kinds?: string[]): Promise<LeadSourceRow | null> {
  if (!/^[a-z0-9]{16,64}$/.test(token)) return null;
  const [row] = await db
    .select()
    .from(leadSource)
    .where(and(eq(leadSource.token, token), kinds ? inArray(leadSource.kind, kinds) : undefined));
  return row ?? null;
}

const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const str = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

// ---------- Google Ads ----------

const googleColumns: Record<string, keyof CapturedLead> = {
  FULL_NAME: 'name',
  FIRST_NAME: 'firstName',
  LAST_NAME: 'lastName',
  EMAIL: 'email',
  WORK_EMAIL: 'email',
  PHONE_NUMBER: 'phone',
  WORK_PHONE: 'altPhone',
  CITY: 'city',
  STREET_ADDRESS: 'locality',
  POSTAL_CODE: 'locality',
  PROPERTY_TYPE: 'propertyType',
  NUMBER_OF_BEDROOMS: 'configuration',
  PRICE_RANGE: 'budget',
  SERVICE: 'service',
  PRODUCT: 'service',
};

export function mapGoogle(body: Record<string, unknown>): CapturedLead {
  const columns = Array.isArray(body.user_column_data) ? (body.user_column_data as Array<Record<string, unknown>>) : [];
  const out: CapturedLead = { extra: [] };
  for (const c of columns) {
    const id = String(c.column_id ?? '');
    const value = str(c.string_value)?.trim();
    if (!value) continue;
    const field = googleColumns[id];
    if (field && !out[field]) (out as Record<string, unknown>)[field] = value;
    else out.extra!.push({ label: str(c.column_name) ?? id.replace(/_/g, ' ').toLowerCase().replace(/^./, (x) => x.toUpperCase()), value });
  }
  out.campaign = body.campaign_id ? `Campaign ${body.campaign_id}` : null;
  out.adSet = body.adgroup_id ? `Ad group ${body.adgroup_id}` : body.asset_group_id ? `Asset group ${body.asset_group_id}` : null;
  out.adName = body.creative_id ? `Ad ${body.creative_id}` : null;
  out.formName = body.form_id ? `Lead form ${body.form_id}` : null;
  out.clickId = str(body.gcl_id);
  out.utmSource = 'google';
  out.utmMedium = 'cpc';
  return out;
}

// ---------- Meta ----------

export function mapMeta(lead: MetaLead, formName: string | null): CapturedLead {
  const answers = (lead.field_data ?? []).map((f) => ({ key: f.name, value: f.values?.join(', ') ?? '' }));
  const out = mapAnswers(answers);
  out.leadSource = lead.platform === 'ig' || lead.platform === 'instagram' ? 'instagram' : 'facebook';
  out.campaign = lead.campaign_name ?? (lead.campaign_id ? `Campaign ${lead.campaign_id}` : null);
  out.adSet = lead.adset_name ?? (lead.adset_id ? `Ad set ${lead.adset_id}` : null);
  out.adName = lead.ad_name ?? (lead.ad_id ? `Ad ${lead.ad_id}` : null);
  out.formName = formName ?? (lead.form_id ? `Lead form ${lead.form_id}` : null);
  out.utmSource = out.leadSource;
  out.utmMedium = lead.is_organic ? 'organic' : 'paid_social';
  return out;
}

/** Background Meta work, so tests can wait for it. */
const pending = new Set<Promise<void>>();
let social: Promise<void> = Promise.resolve();
export const metaWork = () => Promise.all([...pending]);

async function processMetaLead(change: { leadgen_id?: string | number; page_id?: string | number; form_id?: string | number; created_time?: number }) {
  const leadgenId = str(change.leadgen_id);
  const pageId = str(change.page_id);
  if (!leadgenId || !pageId) return;
  const pages = await db
    .select({ page: metaPage, source: leadSource })
    .from(metaPage)
    .innerJoin(leadSource, eq(leadSource.id, metaPage.sourceId))
    .where(and(eq(metaPage.pageId, pageId), eq(metaPage.subscribed, true)));
  for (const { page, source } of pages) {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const token = decrypt(page.pageToken);
        const lead = await fetchLead(leadgenId, token);
        const formName = lead.form_id ? await fetchFormName(lead.form_id, token) : null;
        const mapped = mapMeta(lead, formName);
        const adId = str(lead.ad_id);
        if (adId) mapped.ad = await keepAd(source.workspaceId, adId, () => fetchAd(adId, token));
        await ingestLead(source, mapped, { externalId: leadgenId, payload: { webhook: change, lead } });
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        if (env.NODE_ENV !== 'test') await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    if (lastError) {
      const message = `Could not read lead ${leadgenId} from the Page ${page.pageName}: ${(lastError as Error).message}`;
      await recordFailure(source, message, change).catch(() => undefined);
      await db.update(metaPage).set({ lastError: message.slice(0, 500) }).where(eq(metaPage.id, page.id));
    }
  }
}

// ---------- Helpers ----------

function done(reply: FastifyReply, status = 200, body: object = { ok: true }) {
  return reply.code(status).send(body);
}

function apiKeyOf(request: FastifyRequest): string | null {
  const auth = request.headers.authorization;
  if (auth?.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const header = request.headers['x-api-key'];
  return typeof header === 'string' ? header.trim() : null;
}

const resultMessage = (outcome: string) =>
  outcome === 'created' || outcome === 'test'
    ? 'Lead saved.'
    : outcome === 'merged'
      ? 'Added to an existing open lead with the same phone number or email.'
      : outcome === 'repeat'
        ? 'Already received.'
        : 'Not saved.';

export async function captureRoutes(app: FastifyInstance) {
  // Keep the raw body (Meta signs it) and accept forms, plain text and raw email.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: 1024 * 1024 }, (request, body, done) => {
    request.rawBody = body as string;
    if (!body) return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(null, undefined);
    }
  });
  await app.register(formbody, { bodyLimit: 256 * 1024 });
  app.addContentTypeParser(['message/rfc822', 'text/plain', 'application/octet-stream'], { parseAs: 'buffer', bodyLimit: 15 * 1024 * 1024 }, (_r, body, done) => done(null, body));

  // ----- Meta webhook (one URL for the whole app, set in the Meta app dashboard) -----
  app.get('/api/capture/meta/webhook', async (request, reply) => {
    const q = asRecord(request.query);
    if (q['hub.mode'] === 'subscribe' && env.META_VERIFY_TOKEN && typeof q['hub.verify_token'] === 'string' && safeEqual(q['hub.verify_token'], env.META_VERIFY_TOKEN)) {
      return reply.type('text/plain').send(String(q['hub.challenge'] ?? ''));
    }
    return reply.code(403).send({ message: 'Verification failed.' });
  });

  app.post('/api/capture/meta/webhook', async (request, reply) => {
    if (!metaEnabled()) return reply.code(404).send({ message: 'Meta is not set up on this server.' });
    if (!validSignature(request.rawBody ?? '', request.headers['x-hub-signature-256'] as string | undefined)) {
      return reply.code(401).send({ message: 'Bad signature.' });
    }
    const body = asRecord(request.body);
    const all = (Array.isArray(body.entry) ? body.entry : [])
      .flatMap((e) => (Array.isArray(asRecord(e).changes) ? (asRecord(e).changes as unknown[]) : []))
      .map(asRecord);
    // What Meta sent, without personal data: object and fields, so a missing delivery can be told from a failed one.
    request.log.info({ object: body.object, fields: all.map((c) => c.field) }, 'Meta webhook');
    // Clients' replies to an organization's WhatsApp number.
    for (const c of all.filter((x) => x.field === 'messages')) {
      await receiveWhatsApp(asRecord(c.value), request.log).catch((err) => request.log.error({ err }, 'WhatsApp message failed'));
    }
    for (const c of all.filter((x) => x.field === 'user_preferences')) {
      await receiveWhatsAppChoices(asRecord(c.value)).catch((err) => request.log.error({ err }, 'WhatsApp marketing choice failed'));
    }
    // Instagram and Messenger. Answer Meta at once; files and names are fetched after, one webhook at a time.
    if (body.object === 'instagram' || body.object === 'page') {
      for (const e of (Array.isArray(body.entry) ? body.entry : []).map(asRecord).filter((x) => Array.isArray(x.messaging))) {
        social = social.then(() => receiveSocial(String(body.object), e, request.log)).catch((err) => request.log.error({ err }, 'Social message failed'));
      }
      const tracked: Promise<void> = social.finally(() => pending.delete(tracked));
      pending.add(tracked);
    }
    const changes = all.filter((c) => c.field === 'leadgen').map((c) => asRecord(c.value));
    // Answer Meta at once; reading each lead from the Graph API happens after.
    for (const change of changes) {
      const work = processMetaLead(change).catch((err) => request.log.error({ err }, 'Meta lead failed'));
      const tracked = work.finally(() => pending.delete(tracked));
      pending.add(tracked);
    }
    return reply.code(200).send('EVENT_RECEIVED');
  });

  // ----- Google Ads lead form webhook -----
  app.post<{ Params: { token: string } }>('/api/capture/google/:token', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['google_ads']);
    if (!source) return reply.code(404).send({ message: 'Unknown webhook URL.' });
    const body = asRecord(request.body);
    const expected = source.secret ? decrypt(source.secret) : null;
    if (!expected || typeof body.google_key !== 'string' || !safeEqual(body.google_key, expected)) {
      await recordFailure(source, 'A lead arrived with the wrong key. Copy the key from this page into the Google Ads lead form again.', { form_id: body.form_id, lead_id: body.lead_id });
      return reply.code(403).send({ message: 'The key does not match.' });
    }
    const result = await ingestLead(source, mapGoogle(body), { externalId: str(body.lead_id), payload: body, isTest: body.is_test === true });
    return reply.code(200).send({ ...(result.outcome === 'rejected' ? { message: result.message } : {}) });
  });

  // ----- IndiaMART Push API -----
  app.post<{ Params: { token: string } }>('/api/capture/indiamart/:token', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['indiamart']);
    if (!source) return reply.code(404).send({ message: 'Unknown listener URL.' });
    const body = asRecord(request.body);
    const record = asRecord(body.RESPONSE ?? body) as IndiaMartRecord;
    if (!record.UNIQUE_QUERY_ID && !record.SENDER_MOBILE && !record.SENDER_EMAIL) {
      // IndiaMART's "Test" button and empty pings: answer 200 so the URL is accepted.
      return done(reply);
    }
    const result = await ingestLead(source, mapIndiaMart(record), { externalId: str(record.UNIQUE_QUERY_ID), payload: body });
    return done(reply, 200, { ok: true, outcome: result.outcome });
  });

  // ----- Portal webhooks (JustDial, 99acres, MagicBricks, Housing.com, any tool) -----
  // Accepts GET with query parameters (MagicBricks, JustDial) or POST with JSON or form fields.
  const hook = async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const source = await sourceByToken(request.params.token);
    if (!source || source.kind === 'meta' || source.kind === 'google_ads') return reply.code(404).send({ message: 'Unknown webhook URL.' });
    const fields = { ...asRecord(request.query), ...asRecord(request.body) };
    // Some portals wrap the lead: {lead: {...}} or {data: {...}}.
    const inner = asRecord(fields.lead ?? fields.data ?? fields.RESPONSE);
    const record = Object.keys(inner).length ? { ...fields, ...inner } : fields;
    if (source.kind === 'indiamart' && (record as IndiaMartRecord).UNIQUE_QUERY_ID) {
      const r = await ingestLead(source, mapIndiaMart(record as IndiaMartRecord), { externalId: str((record as IndiaMartRecord).UNIQUE_QUERY_ID), payload: fields });
      return done(reply, 200, { ok: true, outcome: r.outcome });
    }
    const mapped = mapRecord(record);
    if (source.kind === 'justdial' && record.prefix && mapped.name) mapped.name = `${record.prefix} ${mapped.name}`.trim();
    const externalId = str(record.leadid ?? record.lead_id ?? record.leadId ?? record.enquiry_id ?? record.enquiryId ?? record.id ?? record.query_id);
    if (!mapped.phone && !mapped.email && !mapped.name) return done(reply, 200, { ok: true, outcome: 'empty' });
    const result = await ingestLead(source, mapped, { externalId, payload: fields, isTest: record.test === true || record.test === 'true' });
    return done(reply, 200, { ok: true, outcome: result.outcome, message: resultMessage(result.outcome) });
  };
  app.get('/api/capture/hook/:token', hook);
  app.post('/api/capture/hook/:token', hook);

  // ----- Hosted and embedded website forms -----
  app.get<{ Params: { token: string } }>('/api/capture/forms/:token', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['website_form']);
    if (!source || source.paused) return reply.code(404).send({ message: 'This form is not available.' });
    const [firm] = await db.select({ name: workspace.name, phone: workspace.phone, logoKey: workspace.logoKey, wording: workspace.consentWording, type: workspace.firmType }).from(workspace).where(eq(workspace.id, source.workspaceId));
    const offered = offeredTo(firm?.type);
    const c = source.config as Record<string, unknown>;
    const page = (c.page ?? null) as { enabled?: boolean; headline?: string | null; subheadline?: string | null; points?: string[]; photoIds?: string[]; showWhatsApp?: boolean } | null;
    const base = `/api/capture/forms/${encodeURIComponent(request.params.token)}`;
    return {
      // A landing page around the form, when the firm turned one on.
      page: page?.enabled
        ? {
            headline: page.headline ?? null,
            subheadline: page.subheadline ?? null,
            points: page.points ?? [],
            photos: (page.photoIds ?? []).map((id) => `${base}/photos/${id}`),
            whatsApp: page.showWhatsApp && firm?.phone ? firm.phone.replace(/\D/g, '') : null,
            logo: firm?.logoKey ? `${base}/logo` : null,
          }
        : null,
      form: {
        firmName: firm?.name ?? '',
        title: c.title ?? 'Tell us about your project',
        intro: c.intro ?? null,
        fields: Array.isArray(c.fields) ? c.fields : ['email', 'city', 'service', 'message'],
        submitLabel: c.submitLabel ?? 'Send',
        thankYou: c.thankYou ?? 'Thank you. We will call you shortly.',
        consent: c.consent || firm?.wording?.notice || null,
        offers: c.offers || firm?.wording?.offers || null,
        questions: await formQuestions(source.workspaceId, c.questions),
        stepTitles: Array.isArray(c.stepTitles) ? c.stepTitles : [],
      },
      // Choices for the optional picklist questions; the form sends back the label.
      options: {
        service: offered.services.filter((o) => o.key !== 'other').map((o) => o.label),
        propertyType: offered.propertyTypes.filter((o) => o.key !== 'other').map((o) => o.label),
        configuration: configurations.filter((o) => o.key !== 'na').map((o) => o.label),
        budget: offered.budgets.map((o) => o.label),
      },
    };
  });

  /** A landing page's photo: only photos the firm put on this page, and only while the page is on. */
  app.get<{ Params: { token: string; photoId: string } }>('/api/capture/forms/:token/photos/:photoId', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['website_form']);
    const page = (source?.config as { page?: { enabled?: boolean; photoIds?: string[] } } | undefined)?.page;
    if (!source || source.paused || !page?.enabled || !page.photoIds?.includes(request.params.photoId)) return reply.code(404).send({ message: 'Not found.' });
    const [ph] = await db.select().from(projectPhoto).where(and(eq(projectPhoto.id, request.params.photoId), eq(projectPhoto.workspaceId, source.workspaceId)));
    if (!ph) return reply.code(404).send({ message: 'Not found.' });
    reply.header('Content-Type', ph.mimeType);
    reply.header('Cache-Control', 'public, max-age=3600');
    return reply.send(createReadStream(filePath(ph.storageKey)));
  });

  app.get<{ Params: { token: string } }>('/api/capture/forms/:token/logo', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['website_form']);
    if (!source || source.paused) return reply.code(404).send({ message: 'Not found.' });
    const [firm] = await db.select({ logoKey: workspace.logoKey }).from(workspace).where(eq(workspace.id, source.workspaceId));
    if (!firm?.logoKey) return reply.code(404).send({ message: 'Not found.' });
    const ext = firm.logoKey.split('.').pop();
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'public, max-age=3600');
    return reply.send(createReadStream(filePath(firm.logoKey)));
  });

  app.post<{ Params: { token: string } }>('/api/capture/forms/:token', async (request, reply) => {
    const source = await sourceByToken(request.params.token, ['website_form']);
    if (!source) return reply.code(404).send({ message: 'This form is not available.' });
    rateLimit(`form:${request.ip}`, 20);
    const body = { ...asRecord(request.query), ...asRecord(request.body) };
    const isHtmlPost = String(request.headers['content-type'] ?? '').includes('application/x-www-form-urlencoded');
    const c = source.config as Record<string, unknown>;
    const redirect = typeof c.redirectUrl === 'string' && /^https:\/\//.test(c.redirectUrl) ? c.redirectUrl : null;
    // Honeypot: a hidden field only bots fill in. Pretend it worked.
    if (str(body.company_website)) return isHtmlPost && redirect ? reply.redirect(redirect, 303) : done(reply, 200, { ok: true, message: c.thankYou ?? 'Thank you.' });
    delete body.company_website;
    // Builder answers (q_…) are handled below, not as loose extra answers.
    const mapped = mapRecord(Object.fromEntries(Object.entries(body).filter(([k]) => !k.startsWith('q_'))));
    if (!mapped.name || (!mapped.phone && !mapped.email)) {
      return reply.code(400).send({ code: 'invalid_input', message: 'Enter your name and mobile number.' });
    }
    // A mistyped number is asked for again rather than quietly dropped.
    if (mapped.phone && !firstPhone(mapped.phone)) {
      return reply.code(400).send({ code: 'invalid_input', message: 'Enter a valid mobile number, for example 98765 43210.' });
    }
    // The builder's questions: required answers are checked; custom field answers go on the lead, free questions
    // into its requirements, so the salesperson sees every answer on the lead page.
    const questions = await formQuestions(source.workspaceId, c.questions);
    const answers = (id: string) => str(body[`q_${id}`]);
    const builtin = (k: string) => str(body[k]) ?? str(body[k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)]);
    const shown = (q: (typeof questions)[number]) => !q.showIf || (q.showIf.id.startsWith('builtin:') ? builtin(q.showIf.id.slice(8)) : answers(q.showIf.id)) === q.showIf.value;
    const missing = questions.filter((q) => q.required && shown(q) && !answers(q.id));
    if (missing.length) return reply.code(400).send({ code: 'invalid_input', message: `Answer: ${missing.map((q) => q.label).join(', ')}.` });
    const free = questions.filter((q) => q.source === 'question' && shown(q) && answers(q.id)).map((q) => ({ label: q.label, value: answers(q.id)! }));
    if (free.length) mapped.extra = [...(mapped.extra ?? []), ...free];
    const [firm] = await db.select({ wording: workspace.consentWording }).from(workspace).where(eq(workspace.id, source.workspaceId));
    const consent = readFormConsent(body, { offers: typeof c.offers === 'string' && c.offers ? c.offers : firm?.wording?.offers });
    const result = await ingestLead(source, mapped, { payload: body, consent: { ...consent, way: 'form' }, hold: true });
    if (result.outcome === 'rejected') return reply.code(400).send({ code: 'invalid_input', message: 'Enter a valid mobile number or e-mail.' });
    if (result.outcome === 'paused') return reply.code(404).send({ message: 'This form is not available.' });
    const custom = Object.fromEntries(questions.filter((q) => q.source === 'custom' && q.key && shown(q) && answers(q.id)).map((q) => [q.key!, q.type === 'select' ? (q.optionKeys[q.options.indexOf(answers(q.id)!)] ?? answers(q.id)) : q.type === 'checkbox' ? answers(q.id) === 'yes' : q.type === 'number' ? Number(answers(q.id)) : answers(q.id)]));
    if (result.leadId && Object.keys(custom).length) await db.execute(sql`update lead set custom = custom || ${JSON.stringify(custom)}::jsonb where id = ${result.leadId}`);
    if (result.leadId && (result.outcome === 'created' || result.outcome === 'merged')) leadArrived(source.workspaceId, result.leadId, { created: result.outcome === 'created', formId: source.id });
    if (isHtmlPost && redirect) return reply.redirect(redirect, 303);
    return done(reply, 201, { ok: true, message: c.thankYou ?? 'Thank you. We will call you shortly.' });
  });

  // ----- Lead API -----
  app.post('/api/capture/v1/leads', async (request, reply) => {
    const key = apiKeyOf(request);
    if (!key) return reply.code(401).send({ code: 'unauthenticated', message: 'Send your API key in the Authorization header: Bearer <key>.' });
    const [source] = await db.select().from(leadSource).where(and(eq(leadSource.keyHash, sha256(key)), eq(leadSource.kind, 'api')));
    if (!source) return reply.code(401).send({ code: 'unauthenticated', message: 'This API key is not valid. It may have been replaced.' });
    rateLimit(`api:${source.id}`, 600, 60 * 60 * 1000);
    const body = asRecord(request.body);
    if (!Object.keys(body).length) return reply.code(400).send({ code: 'invalid_input', message: 'Send the lead as a JSON object.' });
    const { answers, external_id, test, source: sourceKey, ...rest } = body;
    const mapped = mapRecord({ ...rest, ...asRecord(answers) });
    mapped.leadSource = typeof sourceKey === 'string' ? sourceKey : null;
    if (!mapped.name) return reply.code(400).send({ code: 'invalid_input', message: 'name is required.' });
    if (!mapped.phone && !mapped.email) return reply.code(400).send({ code: 'invalid_input', message: 'phone or email is required.' });
    const result = await ingestLead(source, mapped, { externalId: str(external_id), payload: body, isTest: test === true, consent: { ...readFormConsent(body), way: 'api' } });
    if (result.outcome === 'rejected') return reply.code(400).send({ code: 'invalid_input', message: result.message });
    if (result.outcome === 'paused') return reply.code(403).send({ code: 'paused', message: 'This lead source is paused in ArchCRM.' });
    return reply.code(result.outcome === 'created' || result.outcome === 'test' ? 201 : 200).send({ outcome: result.outcome, leadId: result.leadId ?? null, message: resultMessage(result.outcome) });
  });

  // ----- Forwarded lead emails (posted by the mail worker as raw MIME) -----
  app.post('/api/capture/email', async (request, reply) => {
    const secret = request.headers['x-inbound-secret'];
    if (!env.INBOUND_EMAIL_SECRET || typeof secret !== 'string' || !safeEqual(secret, env.INBOUND_EMAIL_SECRET)) {
      return reply.code(401).send({ message: 'Not allowed.' });
    }
    const raw = Buffer.isBuffer(request.body) ? request.body : typeof request.body === 'string' ? Buffer.from(request.body) : null;
    if (!raw?.length) return reply.code(400).send({ message: 'Send the raw email as the body.' });
    const envelope = String(request.headers['x-envelope-to'] ?? '')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    const parsed = await parseLeadEmail(new Uint8Array(raw), envelope);
    const domain = (env.INBOUND_EMAIL_DOMAIN ?? '').toLowerCase();
    const token = parsed.recipients
      .map((a) => /^([a-z0-9]{16,64})@(.+)$/.exec(a))
      .find((m) => m && (!domain || m[2] === domain))?.[1];
    const source = token ? await sourceByToken(token) : null;
    if (!source) return reply.code(200).send({ ok: false, message: 'No lead source for this address.' });
    if (parsed.gmailConfirmation) {
      const { code, link } = parsed.gmailConfirmation;
      await recordFailure(source, `Gmail sent a forwarding confirmation.${code ? ` Code: ${code}.` : ''}${link ? ` Confirm here: ${link}` : ''} Enter the code in Gmail settings to finish turning on forwarding.`);
      return done(reply);
    }
    if (source.kind === 'email' && parsed.portal) parsed.lead.leadSource = kindOf(parsed.portal)?.leadSource ?? null;
    const result = await ingestLead(source, parsed.lead, {
      externalId: parsed.messageId,
      payload: { from: parsed.from, subject: parsed.subject, portal: parsed.portal, text: parsed.text.slice(0, 8000) },
    });
    return done(reply, 200, { ok: true, outcome: result.outcome });
  });
}

/** The form's builder questions, with custom fields' labels and choices taken from Settings > Fields. */
async function formQuestions(workspaceId: string, raw: unknown) {
  const list = Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : [];
  const fields = list.some((q) => q.source === 'custom') ? await fieldsFor(workspaceId, 'lead') : [];
  return list
    .map((q) => {
      const f = q.source === 'custom' ? fields.find((x) => x.key === q.key) : null;
      // A visitor can't choose the firm's records, people or files.
      if (q.source === 'custom' && (!f || ['link', 'file', 'user', 'formula'].includes(f.type))) return null;
      const type = f ? (f.type === 'select' || f.type === 'multi_select' ? 'select' : f.type === 'checkbox' ? 'checkbox' : f.type === 'number' || f.type === 'currency' ? 'number' : f.type === 'date' ? 'date' : f.type === 'long_text' ? 'long_text' : 'text') : String(q.type ?? 'text');
      return {
        id: String(q.id),
        source: q.source as 'custom' | 'question',
        key: f ? f.key : null,
        label: String(q.label ?? f?.label ?? ''),
        type,
        options: f ? f.options.map((o) => o.label) : Array.isArray(q.options) ? (q.options as string[]) : [],
        optionKeys: f ? f.options.map((o) => o.key) : [],
        required: Boolean(q.required),
        step: Number(q.step ?? 1),
        showIf: (q.showIf as { id: string; value: string } | null) ?? null,
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);
}
