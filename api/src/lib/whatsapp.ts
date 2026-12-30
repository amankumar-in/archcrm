// WhatsApp Cloud API for each organization's own number (connected through Meta's Embedded Signup, ArchCRM being the
// tech provider): connect, send a text inside the 24-hour customer service window, send an approved template outside it,
// and log the client's replies on their lead or contact.
import { randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { leadArrived } from './automation.js';
import { db } from '../db/client.js';
import { contact, contactActivity, document, documentRevision, lead, leadActivity, whatsappAccount, workspace, type LeadAd } from '../db/schema/index.js';
import { filePath } from '../routes/media.js';
import { campaignReply, campaignStatuses, type WaStatusEvent } from './campaigns.js';
import { now } from './clock.js';
import { keepAd, labelled } from './ads.js';
import { matchService, pickOwner } from './capture.js';
import { notify } from './notify.js';
import { linkLeadContact } from './spine.js';
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';
import { readMessage } from '../modules/message-reading.js';
import { documentTitle } from '../modules/document-title.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { choiceIn, setMarketingChoice } from './marketing-choice.js';
import { metaFetch } from './meta.js';
import { normalizePhone } from './phone.js';
import { decrypt, encrypt } from './secrets.js';
import { teamMemberBy, teamReply } from './team-whatsapp.js';

export const waSignupEnabled = () => Boolean(env.META_APP_ID && env.META_APP_SECRET && env.META_WA_CONFIG_ID);

const graph = (path: string) => `https://graph.facebook.com/${env.META_GRAPH_VERSION}/${path.replace(/^\//, '')}`;

interface GraphError { message?: string; code?: number; error_user_msg?: string }

async function call<T>(url: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body && typeof init.body === 'string') headers['Content-Type'] = 'application/json';
  const res = await metaFetch(url, { ...init, headers });
  const body = (await res.json().catch(() => null)) as (T & { error?: GraphError }) | null;
  if (!res.ok || !body || body.error) {
    const e = body?.error;
    // 131047: more than 24 hours since the client last wrote; 131026: the number is not on WhatsApp.
    const tagged = (err: HttpError) => Object.assign(err, { graphCode: e?.code });
    if (e?.code === 131047) throw tagged(badRequest('It is more than 24 hours since this client last wrote to you on WhatsApp. WhatsApp allows only an approved template message now.'));
    if (e?.code === 131026) throw tagged(badRequest('This number is not on WhatsApp.'));
    throw tagged(new HttpError(502, 'whatsapp_failed', `WhatsApp: ${e?.error_user_msg ?? e?.message ?? res.status}`));
  }
  return body;
}

/** Calls to a firm's own WhatsApp account, with its own token. */
export const graphGet = <T>(acc: typeof whatsappAccount.$inferSelect, path: string) => call<T>(graph(path), decrypt(acc.tokenEnc));
export const graphPost = <T>(acc: typeof whatsappAccount.$inferSelect, path: string, body: object) => call<T>(graph(path), decrypt(acc.tokenEnc), { method: 'POST', body: JSON.stringify(body) });

export async function waAccount(workspaceId: string) {
  const [row] = await db.select().from(whatsappAccount).where(eq(whatsappAccount.workspaceId, workspaceId));
  return row ?? null;
}

/** Finish the Embedded Signup: exchange the code, subscribe ArchCRM to the account's webhooks and register the number. */
export async function connectWhatsApp(workspaceId: string, userId: string, input: { code: string; phoneNumberId: string; wabaId: string; businessId?: string | null }) {
  if (!waSignupEnabled()) throw badRequest('WhatsApp connection is not set up on this server.');
  const { access_token: token } = await call<{ access_token: string }>(
    graph(`oauth/access_token?${new URLSearchParams({ client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, code: input.code })}`),
    null,
  );
  await call(graph(`${input.wabaId}/subscribed_apps`), token, { method: 'POST' });
  const pin = String(randomInt(100000, 1000000));
  await call(graph(`${input.phoneNumberId}/register`), token, { method: 'POST', body: JSON.stringify({ messaging_product: 'whatsapp', pin }) }).catch((err: Error) => {
    // A number already registered on the Cloud API (for example connected before) keeps its registration.
    if (!/already registered/i.test(err.message)) throw err;
  });
  const info = await call<{ display_phone_number?: string; verified_name?: string }>(graph(`${input.phoneNumberId}?fields=display_phone_number,verified_name`), token);
  const values = {
    workspaceId,
    wabaId: input.wabaId,
    phoneNumberId: input.phoneNumberId,
    businessId: input.businessId ?? null,
    displayPhone: info.display_phone_number ?? null,
    verifiedName: info.verified_name ?? null,
    tokenEnc: encrypt(token),
    pinEnc: encrypt(pin),
    connectedBy: userId,
  };
  const [row] = await db.insert(whatsappAccount).values(values).onConflictDoUpdate({ target: whatsappAccount.workspaceId, set: values }).returning();
  return row!;
}

const to = (phone: string) => {
  const n = normalizePhone(phone);
  if (!n) throw badRequest('This phone number cannot receive WhatsApp messages.');
  return n.replace(/^\+/, '');
};

/** Send from the organization's own number. Returns false when the organization has not connected one. */
export async function sendWhatsAppText(workspaceId: string, phone: string, text: string) {
  const acc = await waAccount(workspaceId);
  if (!acc) return false;
  await call(graph(`${acc.phoneNumberId}/messages`), decrypt(acc.tokenEnc), {
    method: 'POST',
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: to(phone), type: 'text', text: { preview_url: true, body: text } }),
  });
  return true;
}

export interface WaTemplate { name: string; language: string; category: string; body: string; params: number }

export async function listTemplates(workspaceId: string): Promise<WaTemplate[]> {
  return (await approvedTemplates(workspaceId)).map((t) => {
    const body = bodyOf(t);
    return { name: t.name, language: t.language, category: t.category, body, params: blanks(body) };
  });
}

interface RawTemplate { name: string; language: string; status: string; category: string; components: Array<{ type: string; format?: string; text?: string; buttons?: Array<{ type: string; text?: string; url?: string }> }> }
const bodyOf = (t: RawTemplate) => t.components.find((c) => c.type === 'BODY')?.text ?? '';
const blanks = (text: string) => new Set(text.match(/\{\{\d+\}\}/g) ?? []).size;

async function approvedTemplates(workspaceId: string): Promise<RawTemplate[]> {
  const acc = await waAccount(workspaceId);
  if (!acc) return [];
  const token = decrypt(acc.tokenEnc);
  const all: RawTemplate[] = [];
  let after: string | undefined;
  for (let i = 0; i < 20; i++) {
    const res: { data: RawTemplate[]; paging?: { cursors?: { after?: string }; next?: string } } = await call(graph(`${acc.wabaId}/message_templates?fields=name,language,status,category,components&limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`), token);
    all.push(...res.data);
    after = res.paging?.next ? res.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return all.filter((t) => t.status === 'APPROVED');
}

export interface CampaignTemplate extends WaTemplate {
  /** The template starts with a picture, which the sender adds. */
  image: boolean;
  headerText: string | null;
  footer: string | null;
  buttons: string[];
  /** Has a part ArchCRM can't fill in yet, so it can't be sent as a campaign. */
  unsupported: boolean;
}

/** Approved templates with everything a campaign's preview shows. */
export async function campaignTemplates(workspaceId: string): Promise<CampaignTemplate[]> {
  return (await approvedTemplates(workspaceId))
    .filter((t) => t.category !== 'AUTHENTICATION')
    .map((t) => {
      const body = bodyOf(t);
      const header = t.components.find((c) => c.type === 'HEADER');
      const buttons = t.components.find((c) => c.type === 'BUTTONS')?.buttons ?? [];
      const known = new Set(['HEADER', 'BODY', 'FOOTER', 'BUTTONS']);
      const named = /\{\{\s*[a-z_]\w*\s*\}\}/i.test(body);
      const headerOk = !header || header.format === 'IMAGE' || (header.format === 'TEXT' && !header.text?.includes('{{'));
      const buttonsOk = buttons.every((b) => ['QUICK_REPLY', 'URL', 'PHONE_NUMBER'].includes(b.type) && !b.url?.includes('{{'));
      return {
        name: t.name,
        language: t.language,
        category: t.category,
        body,
        params: blanks(body),
        image: header?.format === 'IMAGE',
        headerText: header?.format === 'TEXT' ? (header.text ?? null) : null,
        footer: t.components.find((c) => c.type === 'FOOTER')?.text ?? null,
        buttons: buttons.flatMap((b) => (b.text ? [b.text] : [])),
        unsupported: named || !headerOk || !buttonsOk || t.components.some((c) => !known.has(c.type)),
      };
    });
}

export async function sendWhatsAppTemplate(workspaceId: string, phone: string, tpl: { name: string; language: string; params: string[] }) {
  const acc = await waAccount(workspaceId);
  if (!acc) throw badRequest('Connect your WhatsApp number in Settings first.');
  await sendTemplateMessage(acc, phone, tpl);
}

/** Sends one approved template and returns WhatsApp's message id. ref comes back with every delivery report. */
export async function sendTemplateMessage(acc: typeof whatsappAccount.$inferSelect, phone: string, tpl: { name: string; language: string; params: string[]; imageId?: string | null; ref?: string; buttonLink?: string }): Promise<string | null> {
  const res = await call<{ messages?: Array<{ id?: string }> }>(graph(`${acc.phoneNumberId}/messages`), decrypt(acc.tokenEnc), {
    method: 'POST',
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: to(phone),
      type: 'template',
      ...(tpl.ref ? { biz_opaque_callback_data: tpl.ref } : {}),
      template: {
        name: tpl.name,
        language: { code: tpl.language },
        components: [
          ...(tpl.imageId ? [{ type: 'header', parameters: [{ type: 'image', image: { id: tpl.imageId } }] }] : []),
          ...(tpl.params.length ? [{ type: 'body', parameters: tpl.params.map((text) => ({ type: 'text', text })) }] : []),
          // The end of the address behind the template's link button.
          ...(tpl.buttonLink ? [{ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: tpl.buttonLink }] }] : []),
        ],
      },
    }),
  });
  return res.messages?.[0]?.id ?? null;
}

/** Hands WhatsApp a picture kept in ArchCRM and returns the id to send it with. */
export async function uploadWhatsAppImage(acc: typeof whatsappAccount.$inferSelect, key: string): Promise<string> {
  const type = key.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const form = new FormData();
  form.set('messaging_product', 'whatsapp');
  form.set('type', type);
  form.set('file', new Blob([await readFile(filePath(key))], { type }), path.basename(key));
  return (await call<{ id: string }>(graph(`${acc.phoneNumberId}/media`), decrypt(acc.tokenEnc), { method: 'POST', body: form })).id;
}

const limits = new Map<string, { limit: number; at: number }>();
/** How many people this firm may start a conversation with in 24 hours. Asked again every ten minutes; the lowest limit when WhatsApp doesn't say. */
export async function waDailyLimit(acc: typeof whatsappAccount.$inferSelect): Promise<number> {
  const known = limits.get(acc.phoneNumberId);
  if (known && Date.now() - known.at < 10 * 60_000) return known.limit;
  const tier = await call<{ whatsapp_business_manager_messaging_limit?: string }>(graph(`${acc.phoneNumberId}?fields=whatsapp_business_manager_messaging_limit`), decrypt(acc.tokenEnc)).then((r) => r.whatsapp_business_manager_messaging_limit ?? '', () => null);
  if (tier === null) return known?.limit ?? 250;
  const m = /^TIER_(\d+)(K?)$/.exec(tier);
  const limit = tier === 'TIER_UNLIMITED' ? 1_000_000_000 : m ? Number(m[1]) * (m[2] ? 1000 : 1) : 250;
  limits.set(acc.phoneNumberId, { limit, at: Date.now() });
  return limit;
}
/** For tests. */
export const forgetWaLimits = () => limits.clear();

/** The filled-in text of a template, for the activity log. */
export const fillTemplate = (body: string, params: string[]) => body.replace(/\{\{(\d+)\}\}/g, (_m, i) => params[Number(i) - 1] ?? '');

/** A client's message arriving on an organization's number (Zoho CRM, Interakt): it goes on their lead or contact; a
 * number the organization doesn't know yet becomes a new WhatsApp lead. Photos, documents and voice notes are saved in
 * the record's Files. Returns how many messages were logged. */
export async function receiveWhatsApp(value: Record<string, unknown>, log?: { info: (o: object, m: string) => void; warn: (o: object, m: string) => void }) {
  const phoneNumberId = String((value.metadata as { phone_number_id?: string } | undefined)?.phone_number_id ?? '');
  const [acc] = phoneNumberId ? await db.select().from(whatsappAccount).where(eq(whatsappAccount.phoneNumberId, phoneNumberId)) : [];
  const messages = Array.isArray(value.messages) ? (value.messages as WaInbound[]) : [];
  log?.info({ phoneNumberId, known: Boolean(acc), messages: messages.length, statuses: Array.isArray(value.statuses) ? value.statuses.length : 0 }, 'WhatsApp webhook');
  if (!acc) return 0;
  if (Array.isArray(value.statuses)) await campaignStatuses(acc.workspaceId, value.statuses as WaStatusEvent[]);
  const names = new Map((Array.isArray(value.contacts) ? (value.contacts as Array<{ wa_id?: string; profile?: { name?: string } }>) : []).map((c) => [c.wa_id ?? '', c.profile?.name ?? '']));
  let logged = 0;
  for (const m of messages) {
    const phone = m.from ? normalizePhone(`+${m.from}`) : null;
    if (!phone) continue;
    const media = m.image ?? m.document ?? m.audio ?? m.video ?? m.sticker ?? null;
    const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? media?.caption ?? (media ? '' : `(${m.type ?? 'message'})`);
    // The first message from someone who tapped a click-to-WhatsApp ad says which ad it was.
    const r = m.referral;
    const ad = r ? await keepAd(acc.workspaceId, r.source_id ?? null, async () => ({ headline: r.headline, body: r.body, url: r.source_url, imageUrl: r.image_url ?? r.thumbnail_url })).catch(() => null) : null;
    let target = await findRecord(acc.workspaceId, phone);
    // Someone in the firm answering a notification is not an enquiry.
    const member = await teamMemberBy(acc.workspaceId, phone);
    if (member) {
      await teamReply(acc.workspaceId, member.id, phone, choiceIn(m.text?.body ?? m.button?.text ?? ''), Boolean(target)).catch((err) => log?.warn({ err }, 'Team reply not answered'));
      if (!target) continue;
    }
    const isNew = !target;
    if (!target) target = { kind: 'lead', id: await newWhatsAppLead(acc.workspaceId, phone, names.get(m.from ?? '') || null, text, ad, r) };
    else if (ad && target.kind === 'lead') await db.update(lead).set({ ad }).where(and(eq(lead.id, target.id), sql`${lead.ad} is null`));
    let saved: string | null = null;
    if (media?.id) {
      try {
        saved = await saveMedia(acc, media, m.type ?? 'file', target);
      } catch (err) {
        log?.warn({ err, type: m.type }, 'WhatsApp media not saved');
      }
    }
    const body = [r ? `Wrote in from your ${r.source_type === 'post' ? 'post' : 'ad'}${r.headline ? ` “${r.headline.slice(0, 200)}”` : ''}` : null, text, saved ? `${mediaWord(m.type)} saved in Files: ${saved}` : media ? `(${mediaWord(m.type).toLowerCase()} could not be saved)` : null].filter(Boolean).join('\n');
    if (target.kind === 'lead') await db.insert(leadActivity).values({ workspaceId: acc.workspaceId, leadId: target.id, type: 'whatsapp', outcome: 'received', body });
    else await db.insert(contactActivity).values({ workspaceId: acc.workspaceId, contactId: target.id, type: 'whatsapp', outcome: 'received', body });
    // The record's owner hears about the reply (a new lead already told them it arrived).
    if (!isNew) {
      await notify([target.ownerId], { workspaceId: acc.workspaceId, actorId: null, kind: 'whatsapp', action: `${target.name ?? phone} sent a WhatsApp message`, recordType: target.kind, recordLabel: target.name ?? phone, link: `/app/inbox?c=${target.kind}:${target.id}`, snippet: body.slice(0, 200) }).catch(() => undefined);
    }
    logged++;
    await campaignReply(acc.workspaceId, phone, m.context?.id);
    // "STOP" ends offers to this number and nothing else; the answer says so and how to undo it.
    const choice = choiceIn(m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? '');
    if (choice && (await setMarketingChoice({ workspaceId: acc.workspaceId, channel: 'whatsapp', address: phone, optedOut: choice === 'stop', source: 'reply' })) && choice === 'stop') {
      const [firm] = await db.select({ name: workspace.name }).from(workspace).where(eq(workspace.id, acc.workspaceId));
      await sendWhatsAppText(acc.workspaceId, phone, `You will not get any more offers from ${firm?.name ?? 'us'} on WhatsApp. Reply START if you change your mind.`).catch((err) => log?.warn({ err }, 'Opt-out confirmation not sent'));
    }
    // Last, so someone whose first message is STOP is never sent anything.
    if (isNew) leadArrived(acc.workspaceId, target.id, { created: true });
  }
  return logged;
}

/** WhatsApp's own "stop marketing messages" switch, set by the person in their app. */
export async function receiveWhatsAppChoices(value: Record<string, unknown>) {
  const phoneNumberId = String((value.metadata as { phone_number_id?: string } | undefined)?.phone_number_id ?? '');
  const [acc] = phoneNumberId ? await db.select().from(whatsappAccount).where(eq(whatsappAccount.phoneNumberId, phoneNumberId)) : [];
  if (!acc || !Array.isArray(value.user_preferences)) return;
  for (const p of value.user_preferences as Array<{ wa_id?: string; category?: string; value?: string }>) {
    const phone = p.wa_id ? normalizePhone(`+${p.wa_id}`) : null;
    if (!phone || p.category !== 'marketing_messages' || (p.value !== 'stop' && p.value !== 'resume')) continue;
    await setMarketingChoice({ workspaceId: acc.workspaceId, channel: 'whatsapp', address: phone, optedOut: p.value === 'stop', source: 'provider' });
  }
}

interface WaMedia { id?: string; mime_type?: string; caption?: string; filename?: string }
interface WaInbound {
  from?: string;
  type?: string;
  /** The message this one answers. */
  context?: { id?: string };
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  image?: WaMedia;
  document?: WaMedia;
  audio?: WaMedia;
  video?: WaMedia;
  sticker?: WaMedia;
  /** Sent with the first message after a tap on a click-to-WhatsApp ad. */
  referral?: { source_url?: string; source_id?: string; source_type?: string; headline?: string; body?: string; image_url?: string; thumbnail_url?: string; ctwa_clid?: string };
}

export const mediaWord = (type?: string) => ({ image: 'Photo', document: 'Document', audio: 'Voice note', video: 'Video', sticker: 'Sticker' })[type ?? ''] ?? 'File';

async function findRecord(workspaceId: string, phone: string): Promise<{ kind: 'lead' | 'contact'; id: string; ownerId?: string | null; name?: string } | null> {
  const [l] = await db.select({ id: lead.id, ownerId: lead.ownerId, name: lead.name }).from(lead).where(and(eq(lead.workspaceId, workspaceId), or(eq(lead.phone, phone), eq(lead.altPhone, phone)))).orderBy(desc(lead.createdAt)).limit(1);
  if (l) return { kind: 'lead', id: l.id, ownerId: l.ownerId, name: l.name };
  const [c] = await db.select({ id: contact.id, ownerId: contact.ownerId, name: contact.name }).from(contact).where(and(eq(contact.workspaceId, workspaceId), eq(contact.phone, phone))).limit(1);
  return c ? { kind: 'contact', id: c.id, ownerId: c.ownerId, name: c.name } : null;
}

/** Someone the organization doesn't know wrote in: a new lead from that app, assigned by the organization's rules. */
export async function newMessageLead(tx: Tx, input: { workspaceId: string; source: 'whatsapp' | 'instagram' | 'facebook'; via: string; phone: string | null; name: string; firstMessage: string; ad?: LeadAd | null; from?: { headline: string | null; adId: string | null; organic: boolean; clickId?: string | null; url?: string | null } | null }) {
  const { workspaceId, firstMessage, from } = input;
  const headline = from?.headline?.slice(0, 200) || (from?.adId ? `Ad ${from.adId}` : null);
  const named = await labelled(tx, workspaceId, { adName: headline });
  const [firm] = await tx.select({ type: workspace.firmType }).from(workspace).where(eq(workspace.id, workspaceId));
  const service = named.service ?? matchService(firstMessage, firm?.type) ?? matchService(from?.headline, firm?.type);
  const read = readMessage(firstMessage);
  const owner = await pickOwner(tx, workspaceId, { source: input.source, city: read.city, service });
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${workspaceId}))`);
  const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, workspaceId));
  const [row] = await tx
    .insert(lead)
    .values({ workspaceId, number: (max?.value ?? 0) + 1, name: input.name.trim().slice(0, 120), phone: input.phone, source: input.source, status: 'new', priority: 'warm', ownerId: owner?.userId ?? null, nextFollowUpAt: now(), requirements: firstMessage.slice(0, 2000) || null, service, ...read, ad: input.ad ?? null, ...(from ? { adName: named.adName, clickId: from.clickId?.slice(0, 300) ?? null, utmMedium: from.organic ? 'organic' : 'paid_social', landingPage: from.url?.slice(0, 1000) ?? null } : {}) })
    .returning({ id: lead.id, number: lead.number, name: lead.name });
  await tx.insert(leadActivity).values({ workspaceId, leadId: row!.id, type: 'created', body: `Wrote in on ${input.via}` });
  const filled = [labelOf(leadOptions.configurations, read.configuration), labelOf(leadOptions.budgets, read.budget), read.city].filter(Boolean);
  // Said on the lead, so whoever picks it up knows these were not typed by anyone and checks them.
  if (filled.length) await tx.insert(leadActivity).values({ workspaceId, leadId: row!.id, type: 'note', body: `Filled from their message, please check: ${filled.join(', ')}` });
  await notify([owner?.userId], { workspaceId, actorId: null, kind: 'new_lead', action: `New lead on ${input.via}: ${row!.name}`, recordType: 'lead', recordLabel: `L-${String(row!.number).padStart(4, '0')} ${row!.name}`, link: `/app/leads/${row!.id}`, snippet: firstMessage.slice(0, 200) });
  return row!.id;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function newWhatsAppLead(workspaceId: string, phone: string, profileName: string | null, firstMessage: string, ad: LeadAd | null = null, referral?: WaInbound['referral']) {
  const id = await db.transaction((tx) =>
    newMessageLead(tx, { workspaceId, source: 'whatsapp', via: 'WhatsApp', phone, name: profileName?.trim() || phone, firstMessage, ad, from: referral ? { headline: referral.headline ?? null, adId: referral.source_id ?? null, organic: referral.source_type === 'post', clickId: referral.ctwa_clid, url: referral.source_url } : null }),
  );
  await linkLeadContact(workspaceId, id);
  return id;
}

const extByMime: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'video/mp4': 'mp4', 'video/3gpp': '3gp' };

/** Downloads a WhatsApp photo, document or voice note and keeps it in Documents on the client's record. */
async function saveMedia(acc: typeof whatsappAccount.$inferSelect, media: WaMedia, type: string, target: { kind: 'lead' | 'contact'; id: string }) {
  const token = decrypt(acc.tokenEnc);
  const meta = await call<{ url: string; mime_type?: string; file_size?: number }>(graph(media.id!), token);
  const res = await metaFetch(meta.url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Media download ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  return (await keepReceivedFile({ workspaceId: acc.workspaceId, bytes, mime: meta.mime_type ?? media.mime_type ?? '', fileName: media.filename, type, via: 'WhatsApp', target, caption: media.caption })).title;
}

/** Keeps a file someone sent in a message in Documents, on their lead or contact. */
export async function keepReceivedFile(f: { workspaceId: string; bytes: Buffer; mime: string; fileName?: string; type: string; via: string; target: { kind: 'lead' | 'contact'; id: string }; caption?: string }) {
  const mime = (f.mime || 'application/octet-stream').split(';')[0]!.trim();
  const ext = extByMime[mime] ?? (f.fileName?.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin');
  const key = path.join(f.workspaceId, 'documents', `${randomUUID()}.${ext}`);
  await mkdir(path.dirname(filePath(key)), { recursive: true });
  await writeFile(filePath(key), f.bytes);
  const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const title = f.fileName ? documentTitle(f.fileName.slice(0, 120), f.type === 'image' ? 'site_photo' : 'other', now()) : `${mediaWord(f.type)} on ${f.via}, ${day}`;
  const [doc] = await db
    .insert(document)
    .values({ workspaceId: f.workspaceId, title, category: f.type === 'image' ? 'site_photo' : 'other', leadId: f.target.kind === 'lead' ? f.target.id : null, contactId: f.target.kind === 'contact' ? f.target.id : null, notes: f.caption?.slice(0, 500) ?? null })
    .returning({ id: document.id });
  await db.insert(documentRevision).values({ documentId: doc!.id, revision: 0, fileName: f.fileName?.slice(0, 200) || `${f.via.toLowerCase()}-${f.type}.${ext}`, mimeType: mime, sizeBytes: f.bytes.length, storageKey: key, note: `Received on ${f.via}` });
  return { id: doc!.id, title };
}
