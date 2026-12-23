// Meta (Facebook and Instagram) lead ads through the Graph API.
// Flow: the firm logs in with Facebook (Facebook Login for Business), we swap the code for a
// long-lived user token, list the Pages they manage, and subscribe the chosen Pages to this app's
// `leadgen` webhook. Meta then calls /api/capture/meta/webhook with a leadgen id for each new lead,
// and we fetch the lead's answers with the Page token.
import { createHmac } from 'node:crypto';
import { env } from '../env.js';
import { safeEqual } from './secrets.js';

/** Permissions Meta's lead ads guides list for reading leads through webhooks. */
export const META_SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_metadata', 'pages_manage_ads', 'leads_retrieval', 'business_management'];

/** What reading and answering a Page's Messenger and its Instagram account's messages takes on top. */
export const META_MESSAGE_SCOPES = ['pages_messaging', 'instagram_basic', 'instagram_manage_messages'];

export const metaEnabled = () => Boolean(env.META_APP_ID && env.META_APP_SECRET && env.META_VERIFY_TOKEN);

const graph = (path: string) => `https://graph.facebook.com/${env.META_GRAPH_VERSION}/${path.replace(/^\//, '')}`;

export class MetaError extends Error {
  constructor(message: string, public readonly code?: number) {
    super(message);
  }
}

/** Calls the Graph API. Tests replace this with a fake. */
export let metaFetch: typeof fetch = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) });
export const setMetaFetch = (f: typeof fetch) => (metaFetch = f);

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await metaFetch(url, init);
  const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string; code?: number } }) | null;
  if (!res.ok || !body || body.error) throw new MetaError(body?.error?.message ?? `Meta returned ${res.status}`, body?.error?.code);
  return body;
}

export function redirectUri() {
  return `${(env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, '')}/api/integrations/meta/callback`;
}

export function loginUrl(state: string, messages = false) {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    redirect_uri: redirectUri(),
    state,
    response_type: 'code',
    // Facebook Login for Business apps name their permissions in a configuration; older apps pass a scope list.
    ...(env.META_CONFIG_ID ? { config_id: env.META_CONFIG_ID } : { scope: [...META_SCOPES, ...(messages ? META_MESSAGE_SCOPES : [])].join(',') }),
  });
  return `https://www.facebook.com/${env.META_GRAPH_VERSION}/dialog/oauth?${params}`;
}

/** Code -> short-lived token -> long-lived user token (about 60 days). */
export async function exchangeCode(code: string) {
  const short = await call<{ access_token: string }>(
    graph(`oauth/access_token?${new URLSearchParams({ client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, redirect_uri: redirectUri(), code })}`),
  );
  const long = await call<{ access_token: string; expires_in?: number }>(
    graph(
      `oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, fb_exchange_token: short.access_token })}`,
    ),
  );
  const me = await call<{ id: string; name?: string }>(graph(`me?fields=id,name&access_token=${encodeURIComponent(long.access_token)}`));
  return { token: long.access_token, expiresIn: long.expires_in ?? null, userId: me.id, userName: me.name ?? null };
}

export interface MetaPageInfo {
  id: string;
  name: string;
  access_token: string;
  tasks?: string[];
}

/** Pages the person manages, with Page tokens (which do not expire when taken from a long-lived user token). */
export async function listPages(userToken: string): Promise<MetaPageInfo[]> {
  const pages: MetaPageInfo[] = [];
  let url: string | null = graph(`me/accounts?fields=id,name,access_token,tasks&limit=100&access_token=${encodeURIComponent(userToken)}`);
  for (let i = 0; url && i < 10; i++) {
    const body: { data: MetaPageInfo[]; paging?: { next?: string } } = await call(url);
    pages.push(...body.data);
    url = body.paging?.next ?? null;
  }
  return pages;
}

/** What a Page tells us about. Messages are added only for Pages whose messages the firm turned on. */
const messageFields = 'messages,message_echoes,messaging_postbacks,messaging_referrals';
export async function subscribePage(pageId: string, pageToken: string, messages = false) {
  await call(graph(`${pageId}/subscribed_apps`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ subscribed_fields: messages ? `leadgen,${messageFields}` : 'leadgen', access_token: pageToken }),
  });
}

export async function unsubscribePage(pageId: string, pageToken: string) {
  await call(graph(`${pageId}/subscribed_apps?access_token=${encodeURIComponent(pageToken)}`), { method: 'DELETE' });
}

export interface MetaLead {
  id: string;
  created_time?: string;
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  form_id?: string;
  platform?: string;
  is_organic?: boolean;
  field_data?: Array<{ name: string; values: string[] }>;
}

const fullFields = 'id,created_time,ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,form_id,platform,is_organic,field_data';
const basicFields = 'id,created_time,ad_id,form_id,field_data';

/** Reads one lead. Asks for ad and campaign names too; if Meta refuses those fields, falls back to the basic set. */
export async function fetchLead(leadgenId: string, pageToken: string): Promise<MetaLead> {
  try {
    return await call<MetaLead>(graph(`${leadgenId}?fields=${fullFields}&access_token=${encodeURIComponent(pageToken)}`));
  } catch (err) {
    if (err instanceof MetaError && err.code === 100) {
      return call<MetaLead>(graph(`${leadgenId}?fields=${basicFields}&access_token=${encodeURIComponent(pageToken)}`));
    }
    throw err;
  }
}

export interface MetaAd {
  headline?: string | null;
  body?: string | null;
  url?: string | null;
  imageUrl?: string | null;
}

/** The ad's words and picture. Returns null where Meta does not let this connection read ads. */
export async function fetchAd(adId: string, token: string): Promise<MetaAd | null> {
  try {
    type Texts = Array<{ text?: string }>;
    type Story = { message?: string; name?: string; title?: string; description?: string; picture?: string; image_url?: string; link?: string };
    const { creative: c } = await call<{ creative?: { title?: string; body?: string; image_url?: string; thumbnail_url?: string; object_story_spec?: { link_data?: Story; video_data?: Story; photo_data?: Story }; asset_feed_spec?: { titles?: Texts; bodies?: Texts } } }>(
      graph(`${adId}?fields=${encodeURIComponent('creative{title,body,image_url,thumbnail_url,object_story_spec,asset_feed_spec}')}&access_token=${encodeURIComponent(token)}`),
    );
    if (!c) return null;
    const s = c.object_story_spec?.link_data ?? c.object_story_spec?.video_data ?? c.object_story_spec?.photo_data;
    return {
      headline: c.title ?? s?.name ?? s?.title ?? c.asset_feed_spec?.titles?.[0]?.text ?? null,
      body: c.body ?? s?.message ?? c.asset_feed_spec?.bodies?.[0]?.text ?? null,
      url: null,
      imageUrl: c.image_url ?? s?.picture ?? s?.image_url ?? c.thumbnail_url ?? null,
    };
  } catch {
    return null;
  }
}

/** Lead form name, for the lead's Source detail. Returns null if Meta does not allow it. */
export async function fetchFormName(formId: string, pageToken: string): Promise<string | null> {
  try {
    const form = await call<{ name?: string }>(graph(`${formId}?fields=name&access_token=${encodeURIComponent(pageToken)}`));
    return form.name ?? null;
  } catch {
    return null;
  }
}

/** Leads submitted on a Page's lead forms in the last few days (Zoho's "Sync now"), as a check that doesn't wait for the webhook. */
export async function recentLeads(pageId: string, pageToken: string, days = 7): Promise<Array<{ lead: MetaLead; formName: string | null }>> {
  const since = Math.floor(Date.now() / 1000) - days * 86_400;
  const forms = await call<{ data: Array<{ id: string; name?: string }> }>(graph(`${pageId}/leadgen_forms?fields=id,name&limit=50&access_token=${encodeURIComponent(pageToken)}`));
  const out: Array<{ lead: MetaLead; formName: string | null }> = [];
  for (const form of forms.data) {
    const filtering = encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: since }]));
    const leads = await call<{ data: MetaLead[] }>(graph(`${form.id}/leads?fields=${basicFields}&filtering=${filtering}&limit=100&access_token=${encodeURIComponent(pageToken)}`));
    for (const lead of leads.data) out.push({ lead: { ...lead, form_id: lead.form_id ?? form.id }, formName: form.name ?? null });
  }
  return out;
}

/** The Instagram professional account linked to a Page, if there is one. */
export async function pageInstagram(pageId: string, pageToken: string): Promise<{ id: string; username?: string } | null> {
  const p = await call<{ instagram_business_account?: { id: string; username?: string } }>(graph(`${pageId}?fields=${encodeURIComponent('instagram_business_account{id,username}')}&access_token=${encodeURIComponent(pageToken)}`));
  return p.instagram_business_account ?? null;
}

/** Who is writing. Null where Meta does not say, for example when the person has blocked it. */
export async function socialProfile(channel: 'instagram' | 'messenger', personId: string, pageToken: string): Promise<{ name: string | null; username: string | null } | null> {
  try {
    const p = await call<{ name?: string; username?: string; first_name?: string; last_name?: string }>(graph(`${personId}?fields=${channel === 'instagram' ? 'name,username' : 'first_name,last_name'}&access_token=${encodeURIComponent(pageToken)}`));
    return { name: p.name?.trim() || [p.first_name, p.last_name].filter(Boolean).join(' ') || null, username: p.username ?? null };
  } catch {
    return null;
  }
}

/** Sends a reply on Instagram or Messenger. Returns Meta's id for the message. */
export async function sendSocialText(pageId: string, pageToken: string, personId: string, text: string): Promise<string | null> {
  const r = await call<{ message_id?: string }>(graph(`${pageId}/messages`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pageToken}` },
    body: JSON.stringify({ recipient: { id: personId }, messaging_type: 'RESPONSE', message: { text } }),
  });
  return r.message_id ?? null;
}

/** X-Hub-Signature-256: sha256=<HMAC-SHA256 of the raw body with the app secret>. */
export function validSignature(rawBody: string, header: string | undefined): boolean {
  if (!env.META_APP_SECRET || !header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', env.META_APP_SECRET).update(rawBody, 'utf8').digest('hex');
  return safeEqual(header.slice(7), expected);
}
