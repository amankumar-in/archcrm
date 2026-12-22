// WhatsApp Cloud API for each organization's own number (connected through Meta's Embedded Signup, ArchCRM being the
// tech provider): connect, send a text inside the 24-hour customer service window, send an approved template outside it,
// and log the client's replies on their lead or contact.
import { randomInt } from 'node:crypto';
import { and, eq, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, contactActivity, lead, leadActivity, whatsappAccount } from '../db/schema/index.js';
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';
import { metaFetch } from './meta.js';
import { normalizePhone } from './phone.js';
import { decrypt, encrypt } from './secrets.js';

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
    if (e?.code === 131047) throw badRequest('It is more than 24 hours since this client last wrote to you on WhatsApp. WhatsApp allows only an approved template message now.');
    if (e?.code === 131026) throw badRequest('This number is not on WhatsApp.');
    throw new HttpError(502, 'whatsapp_failed', `WhatsApp: ${e?.error_user_msg ?? e?.message ?? res.status}`);
  }
  return body;
}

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
  const acc = await waAccount(workspaceId);
  if (!acc) return [];
  const res = await call<{ data: Array<{ name: string; language: string; status: string; category: string; components: Array<{ type: string; text?: string }> }> }>(
    graph(`${acc.wabaId}/message_templates?fields=name,language,status,category,components&limit=100`),
    decrypt(acc.tokenEnc),
  );
  return res.data
    .filter((t) => t.status === 'APPROVED')
    .map((t) => {
      const body = t.components.find((c) => c.type === 'BODY')?.text ?? '';
      return { name: t.name, language: t.language, category: t.category, body, params: new Set(body.match(/\{\{\d+\}\}/g) ?? []).size };
    });
}

export async function sendWhatsAppTemplate(workspaceId: string, phone: string, tpl: { name: string; language: string; params: string[] }) {
  const acc = await waAccount(workspaceId);
  if (!acc) throw badRequest('Connect your WhatsApp number in Settings first.');
  await call(graph(`${acc.phoneNumberId}/messages`), decrypt(acc.tokenEnc), {
    method: 'POST',
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: to(phone),
      type: 'template',
      template: { name: tpl.name, language: { code: tpl.language }, components: tpl.params.length ? [{ type: 'body', parameters: tpl.params.map((text) => ({ type: 'text', text })) }] : [] },
    }),
  });
}

/** The filled-in text of a template, for the activity log. */
export const fillTemplate = (body: string, params: string[]) => body.replace(/\{\{(\d+)\}\}/g, (_m, i) => params[Number(i) - 1] ?? '');

/** A client's message arriving on an organization's number: log it on their lead, or their contact. */
export async function receiveWhatsApp(value: Record<string, unknown>) {
  const phoneNumberId = String((value.metadata as { phone_number_id?: string } | undefined)?.phone_number_id ?? '');
  const [acc] = phoneNumberId ? await db.select().from(whatsappAccount).where(eq(whatsappAccount.phoneNumberId, phoneNumberId)) : [];
  if (!acc) return 0;
  const messages = Array.isArray(value.messages) ? (value.messages as Array<{ from?: string; type?: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string } } }>) : [];
  let logged = 0;
  for (const m of messages) {
    const phone = m.from ? normalizePhone(`+${m.from}`) : null;
    if (!phone) continue;
    const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? `(${m.type ?? 'message'})`;
    const [l] = await db.select({ id: lead.id }).from(lead).where(and(eq(lead.workspaceId, acc.workspaceId), or(eq(lead.phone, phone), eq(lead.altPhone, phone))));
    if (l) {
      await db.insert(leadActivity).values({ workspaceId: acc.workspaceId, leadId: l.id, type: 'whatsapp', outcome: 'received', body: text });
      logged++;
      continue;
    }
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.workspaceId, acc.workspaceId), eq(contact.phone, phone)));
    if (c) {
      await db.insert(contactActivity).values({ workspaceId: acc.workspaceId, contactId: c.id, type: 'whatsapp', outcome: 'received', body: text });
      logged++;
    }
  }
  return logged;
}
