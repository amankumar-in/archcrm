import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { adConversionSent, adConversionSetting } from '../db/schema/index.js';
import { env } from '../env.js';
import { leadStatuses } from '../modules/lead-options.js';
import { now } from './clock.js';
import { decrypt } from './secrets.js';

/**
 * Meta's Conversions API for CRM (Conversion Leads): every stage a Meta lead reaches in ArchCRM (contacted, qualified,
 * each deal stage, booked) goes back to Meta with the lead's Meta ID, so Meta shows the ads to people who book, not
 * just people who fill forms. A job checks every few minutes and sends each stage once.
 */

const sha = (s: string) => createHash('sha256').update(s.trim().toLowerCase()).digest('hex');
/** Event names firms have already matched to their funnel in Meta, so they don't follow the words on our screens. */
const statusName = (k: string) => ({ qualified: 'Qualified', unqualified: 'Unqualified', converted: 'Converted to deal' } as Record<string, string>)[k] ?? leadStatuses.find((s) => s.key === k)?.label ?? k;

type Stage = { leadId: string; leadgenId: string; email: string | null; phone: string | null; event: string; at: Date };

/** The stages each recent Meta lead has reached that Meta hasn't been told about yet. */
async function pending(workspaceId: string): Promise<Stage[]> {
  const rows = (
    await db.execute(sql`
      select l.id, l.external_id, l.email, l.phone, l.status, l.created_at, s.name as stage, s.kind as stage_kind
      from lead l
      left join deal d on d.lead_id = l.id and d.archived_at is null
      left join pipeline_stage s on s.id = d.stage_id
      where l.workspace_id = ${workspaceId} and l.external_id ~ '^[0-9]{10,20}$' and l.source in ('facebook', 'instagram') and l.is_test = false
        and l.created_at > now() - interval '90 days'`)
  ).rows as Array<{ id: string; external_id: string; email: string | null; phone: string | null; status: string; created_at: string | Date; stage: string | null; stage_kind: string | null }>;
  if (!rows.length) return [];
  const sent = await db.select({ leadId: adConversionSent.leadId, eventName: adConversionSent.eventName }).from(adConversionSent).where(and(eq(adConversionSent.workspaceId, workspaceId), eq(adConversionSent.platform, 'meta')));
  const done = new Set(sent.map((x) => `${x.leadId}|${x.eventName}`));
  const out: Stage[] = [];
  const at = now();
  for (const r of rows) {
    // Meta wants every stage, the first being the lead itself. A lead that became a deal reports the deal's stage.
    const events = ['Lead', r.status !== 'new' ? statusName(r.status) : null, r.stage, r.stage_kind === 'won' ? 'Converted' : null].filter((x): x is string => Boolean(x));
    for (const event of events) {
      if (done.has(`${r.id}|${event}`)) continue;
      out.push({ leadId: r.id, leadgenId: r.external_id, email: r.email, phone: r.phone, event, at: at > new Date(r.created_at) ? at : new Date(new Date(r.created_at).getTime() + 1000) });
    }
  }
  return out;
}

export function metaPayload(stages: Stage[]) {
  return stages.map((s) => ({
    event_name: s.event,
    event_time: Math.floor(s.at.getTime() / 1000),
    action_source: 'system_generated',
    user_data: {
      lead_id: Number(s.leadgenId),
      ...(s.email ? { em: [sha(s.email)] } : {}),
      ...(s.phone ? { ph: [sha(s.phone.replace(/\D/g, ''))] } : {}),
    },
    custom_data: { event_source: 'crm', lead_event_source: 'ArchCRM' },
  }));
}

/** Send what's pending for one firm. Returns how many stages went. */
export async function sendMetaConversions(setting: typeof adConversionSetting.$inferSelect, log?: FastifyBaseLogger, post: typeof fetch = fetch) {
  const stages = await pending(setting.workspaceId);
  if (!stages.length) return 0;
  let sentNow = 0;
  for (let i = 0; i < stages.length; i += 500) {
    const batch = stages.slice(i, i + 500);
    const res = await post(`https://graph.facebook.com/${env.META_GRAPH_VERSION}/${encodeURIComponent(setting.datasetId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: metaPayload(batch), access_token: decrypt(setting.token) }),
    });
    if (!res.ok) {
      const message = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? `Meta answered ${res.status}`;
      await db.update(adConversionSetting).set({ lastError: message.slice(0, 300) }).where(eq(adConversionSetting.id, setting.id));
      log?.warn({ workspaceId: setting.workspaceId, message }, 'Meta conversions refused');
      return sentNow;
    }
    await db.insert(adConversionSent).values(batch.map((s) => ({ workspaceId: setting.workspaceId, leadId: s.leadId, platform: 'meta', eventName: s.event }))).onConflictDoNothing();
    sentNow += batch.length;
  }
  await db.update(adConversionSetting).set({ lastError: null, lastSentAt: now(), sentCount: sql`${adConversionSetting.sentCount} + ${sentNow}` }).where(eq(adConversionSetting.id, setting.id));
  return sentNow;
}

export function startConversionsJob(log: FastifyBaseLogger) {
  const run = async () => {
    const list = await db.select().from(adConversionSetting).where(and(eq(adConversionSetting.platform, 'meta'), eq(adConversionSetting.enabled, true)));
    for (const s of list) await sendMetaConversions(s, log).catch((err) => log.warn({ err }, 'Meta conversions failed'));
  };
  const timer = setInterval(() => void run().catch((err) => log.warn({ err }, 'Conversions job failed')), 10 * 60 * 1000);
  timer.unref();
}

/**
 * Google Ads offline conversions (Upload > Conversions from clicks): Google leads with their click ID (gclid), as
 * "ArchCRM qualified lead" when qualified or further and "ArchCRM booking" with the booked value.
 */
export async function googleConversionsCsv(workspaceId: string, from: string, to: string) {
  const rows = (
    await db.execute(sql`
      select l.click_id as gclid, 'ArchCRM qualified lead' as name, l.updated_at as at, null::float as value
      from lead l where l.workspace_id = ${workspaceId} and l.click_id is not null and (l.source = 'google_ads' or l.utm_source = 'google')
        and (l.status in ('qualified', 'converted') or exists (select 1 from deal d where d.lead_id = l.id))
        and (l.updated_at at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
      union all
      select l.click_id, 'ArchCRM booking', d.closed_at, d.value::float
      from deal d join lead l on l.id = d.lead_id join pipeline_stage s on s.id = d.stage_id
      where d.workspace_id = ${workspaceId} and s.kind = 'won' and l.click_id is not null and (l.source = 'google_ads' or l.utm_source = 'google')
        and (d.closed_at at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
      order by 3`)
  ).rows as Array<{ gclid: string; name: string; at: string | Date; value: number | null }>;
  const time = (d: string | Date) => {
    const ist = new Date(new Date(d).getTime() + 330 * 60_000).toISOString();
    return `${ist.slice(0, 10)} ${ist.slice(11, 19)}`;
  };
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = ['Parameters:TimeZone=Asia/Kolkata', 'Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency', ...rows.map((r) => [cell(r.gclid), r.name, time(r.at), r.value != null ? String(r.value) : '', r.value != null ? 'INR' : ''].join(','))];
  return { csv: `${lines.join('\r\n')}\r\n`, count: rows.length };
}
