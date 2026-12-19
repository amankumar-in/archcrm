// IndiaMART Lead Manager. Push API: IndiaMART posts {CODE, STATUS, RESPONSE: {...}} to the firm's
// listener URL for every enquiry. Pull API (backup): GET crmListing/v2 with the firm's key, at most
// once every 5 minutes, for windows of up to 7 days. Both use the same record fields, and
// UNIQUE_QUERY_ID keeps a lead from being saved twice when both deliver it.
import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { leadSource } from '../db/schema/index.js';
import { nowMs } from './clock.js';
import { ingestLead, recordFailure, type CapturedLead, type LeadSourceRow } from './capture.js';
import { decrypt } from './secrets.js';

export interface IndiaMartRecord {
  UNIQUE_QUERY_ID?: string | number;
  QUERY_TYPE?: string;
  QUERY_TIME?: string;
  SENDER_NAME?: string;
  SENDER_MOBILE?: string;
  SENDER_EMAIL?: string;
  SUBJECT?: string;
  SENDER_COMPANY?: string;
  SENDER_ADDRESS?: string;
  SENDER_CITY?: string;
  SENDER_STATE?: string;
  SENDER_PINCODE?: string;
  SENDER_COUNTRY_ISO?: string;
  SENDER_MOBILE_ALT?: string;
  SENDER_PHONE?: string;
  SENDER_PHONE_ALT?: string;
  SENDER_EMAIL_ALT?: string;
  QUERY_PRODUCT_NAME?: string;
  QUERY_MESSAGE?: string;
  QUERY_MCAT_NAME?: string;
  CALL_DURATION?: string;
  RECEIVER_MOBILE?: string;
}

const queryTypes: Record<string, string> = {
  W: 'Direct enquiry',
  B: 'Buy lead',
  P: 'Phone call (PNS)',
  BIZ: 'Catalog view',
  WA: 'WhatsApp enquiry',
};

const s = (v: unknown) => (v === null || v === undefined ? null : String(v).trim() || null);

export function mapIndiaMart(r: IndiaMartRecord): CapturedLead {
  const extra: Array<{ label: string; value: string }> = [];
  const add = (label: string, value: unknown) => {
    const v = s(value);
    if (v) extra.push({ label, value: v });
  };
  add('Enquiry type', queryTypes[s(r.QUERY_TYPE) ?? ''] ?? r.QUERY_TYPE);
  add('Product', r.QUERY_PRODUCT_NAME);
  add('Category', r.QUERY_MCAT_NAME);
  add('Company', r.SENDER_COMPANY);
  add('State', r.SENDER_STATE);
  add('PIN code', r.SENDER_PINCODE);
  add('Other email', r.SENDER_EMAIL_ALT);
  add('Call duration (seconds)', r.CALL_DURATION);
  add('Enquired at', r.QUERY_TIME);
  const name = s(r.SENDER_NAME);
  return {
    name: name && name !== 'IndiaMART Buyer' ? name : (name ?? 'IndiaMART buyer'),
    phone: s(r.SENDER_MOBILE) ?? s(r.SENDER_PHONE),
    altPhone: s(r.SENDER_MOBILE_ALT) ?? s(r.SENDER_PHONE_ALT),
    email: s(r.SENDER_EMAIL),
    city: s(r.SENDER_CITY),
    locality: s(r.SENDER_ADDRESS),
    message: [s(r.SUBJECT), s(r.QUERY_MESSAGE)].filter(Boolean).join('\n') || null,
    service: s(r.QUERY_PRODUCT_NAME) ?? s(r.QUERY_MCAT_NAME),
    formName: s(r.SUBJECT),
    extra,
  };
}

/** IndiaMART wants IST times as DD-MMM-YYYYHH:MM:SS (for example 01-Jan-202216:30:00). */
export function indiaMartTime(ms: number) {
  const ist = new Date(ms + 5.5 * 3600_000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(ist.getUTCDate())}-${months[ist.getUTCMonth()]}-${ist.getUTCFullYear()}${p(ist.getUTCHours())}:${p(ist.getUTCMinutes())}:${p(ist.getUTCSeconds())}`;
}

export let indiaMartFetch: typeof fetch = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(20_000) });
export const setIndiaMartFetch = (f: typeof fetch) => (indiaMartFetch = f);

/**
 * Pulls leads for one source. `fromMs` defaults to 5 minutes before the last pull (IndiaMART's
 * recommended overlap), and never more than 7 days back. Returns how many were new.
 */
export async function pullIndiaMart(source: LeadSourceRow, fromMs?: number): Promise<{ created: number; received: number; message: string }> {
  const sealed = (source.config as { pullKey?: string }).pullKey;
  if (!sealed) return { created: 0, received: 0, message: 'No Pull API key saved.' };
  const key = decrypt(sealed);
  const lastPulledAt = Number((source.config as { lastPulledAt?: number }).lastPulledAt ?? 0);
  const end = nowMs();
  const start = Math.max(fromMs ?? (lastPulledAt ? lastPulledAt - 5 * 60_000 : end - 24 * 3600_000), end - 7 * 24 * 3600_000 + 60_000);
  const url = `https://mapi.indiamart.com/wservce/crm/crmListing/v2/?${new URLSearchParams({ glusr_crm_key: key, start_time: indiaMartTime(start), end_time: indiaMartTime(end) })}`;
  const res = await indiaMartFetch(url);
  const body = (await res.json().catch(() => null)) as { CODE?: number; STATUS?: string; MESSAGE?: string; RESPONSE?: IndiaMartRecord[] } | null;
  const code = Number(body?.CODE ?? res.status);
  const saveTime = async () => {
    await db
      .update(leadSource)
      .set({ config: { ...source.config, lastPulledAt: end, lastPullMessage: null } })
      .where(eq(leadSource.id, source.id));
  };
  if (code === 204) {
    await saveTime();
    return { created: 0, received: 0, message: 'No new leads from IndiaMART.' };
  }
  if (code !== 200 || !Array.isArray(body?.RESPONSE)) {
    const message =
      code === 401
        ? 'IndiaMART refused the Pull API key. It may have expired after 7 days without use, or a newer key replaced it. Generate a new key in IndiaMART Lead Manager and save it here.'
        : code === 429
          ? 'IndiaMART allows one pull every 5 minutes. Try again shortly.'
          : `IndiaMART said: ${body?.MESSAGE ?? `error ${code}`}`;
    await recordFailure(source, message, body);
    return { created: 0, received: 0, message };
  }
  let created = 0;
  for (const record of body.RESPONSE) {
    const result = await ingestLead(source, mapIndiaMart(record), { externalId: s(record.UNIQUE_QUERY_ID), payload: record });
    if (result.outcome === 'created') created++;
  }
  await saveTime();
  return { created, received: body.RESPONSE.length, message: `Received ${body.RESPONSE.length} from IndiaMART, ${created} new.` };
}

/** Every 5 minutes: pull for each active IndiaMART source that has a key. */
export function startIndiaMartJob(log: { warn: (o: object, m: string) => void }) {
  const run = async () => {
    const sources = await db.select().from(leadSource).where(and(eq(leadSource.kind, 'indiamart'), eq(leadSource.paused, false)));
    for (const source of sources) {
      if (!(source.config as { pullKey?: string }).pullKey) continue;
      const last = Number((source.config as { lastPulledAt?: number }).lastPulledAt ?? 0);
      if (nowMs() - last < 5 * 60_000 + 5_000) continue;
      await pullIndiaMart(source).catch((err) => log.warn({ err, sourceId: source.id }, 'IndiaMART pull failed'));
    }
  };
  const timer = setInterval(() => void run().catch((err) => log.warn({ err }, 'IndiaMART job failed')), 60_000);
  timer.unref();
  return () => clearInterval(timer);
}
