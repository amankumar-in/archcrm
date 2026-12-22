// The ad behind a lead: its words and picture as the client saw them, the firm's own name for it, and the service it is for.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { adLabel, lead, type LeadAd } from '../db/schema/index.js';
import { filePath } from '../routes/media.js';
import { metaFetch, type MetaAd } from './meta.js';

const extOf: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const metaHost = /(^|\.)(fbcdn\.net|facebook\.com|cdninstagram\.com|whatsapp\.net|fbsbx\.com)$/;

/** Keeps a copy of the ad's picture. Only from Meta's own hosts, only a picture, and never more than 5 MB. */
async function saveImage(workspaceId: string, url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !metaHost.test(u.hostname)) return null;
    const res = await metaFetch(url, { redirect: 'error' });
    const ext = extOf[(res.headers.get('content-type') ?? '').split(';')[0]!.trim()];
    if (!res.ok || !ext || Number(res.headers.get('content-length') ?? 0) > 5_000_000) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.length || bytes.length > 5_000_000) return null;
    const key = path.join(workspaceId, 'ads', `${randomUUID()}.${ext}`);
    await mkdir(path.dirname(filePath(key)), { recursive: true });
    await writeFile(filePath(key), bytes);
    return key;
  } catch {
    return null;
  }
}

/** The ad as kept on the lead. The same ad on an earlier lead is reused, picture and all. */
export async function keepAd(workspaceId: string, adId: string | null, read: () => Promise<MetaAd | null>): Promise<LeadAd | null> {
  if (adId) {
    const [before] = await db.select({ ad: lead.ad }).from(lead).where(and(eq(lead.workspaceId, workspaceId), sql`${lead.ad} ->> 'id' = ${adId}`)).limit(1);
    if (before?.ad) return before.ad;
  }
  const a = await read();
  if (!a || !(a.headline || a.body || a.imageUrl)) return null;
  return { id: adId, headline: a.headline?.slice(0, 300) ?? null, body: a.body?.slice(0, 2000) ?? null, url: a.url && /^https:\/\//.test(a.url) ? a.url.slice(0, 1000) : null, image: await saveImage(workspaceId, a.imageUrl) };
}

/** The firm's names for the campaign, ad and form, and the service set on them (the ad's first, then the form's, then the campaign's). */
export async function labelled(tx: Pick<typeof db, 'select'>, workspaceId: string, from: { campaign?: string | null; adName?: string | null; formName?: string | null }) {
  const rows = from.campaign || from.adName || from.formName ? await tx.select().from(adLabel).where(eq(adLabel.workspaceId, workspaceId)) : [];
  const find = (kind: 'campaign' | 'ad' | 'form', v?: string | null) => (v ? rows.find((r) => r.kind === kind && r.raw === v) : undefined);
  const [campaign, ad, form] = [find('campaign', from.campaign), find('ad', from.adName), find('form', from.formName)];
  return {
    campaign: campaign?.name ?? from.campaign ?? null,
    adName: ad?.name ?? from.adName ?? null,
    formName: form?.name ?? from.formName ?? null,
    service: ad?.service ?? form?.service ?? campaign?.service ?? null,
  };
}
