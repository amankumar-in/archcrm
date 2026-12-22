// Sending campaigns. A campaign's people are fixed when it starts, then sent to in small batches by a job, so a
// restart carries on where it stopped. Nobody is ever sent to twice: a person whose send was cut off halfway is marked
// as not known, never tried again.
import { and, asc, eq, gte, inArray, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { campaign, campaignRecipient, contactActivity, leadActivity } from '../db/schema/index.js';
import { standing } from './billing.js';
import { resolveAudience } from './campaign-audience.js';
import { now } from './clock.js';
import { memberContext } from './context.js';
import { optedOut, setMarketingChoice } from './marketing-choice.js';
import { notify } from './notify.js';
import { fillTemplate, sendTemplateMessage, uploadWhatsAppImage, waAccount, waDailyLimit } from './whatsapp.js';

type Campaign = typeof campaign.$inferSelect;
type Recipient = typeof campaignRecipient.$inferSelect;
type Log = Pick<FastifyBaseLogger, 'info' | 'warn'>;

const DAY = 86_400_000;
const BATCH = 20;
/** A send that has not finished after this long was cut off by a restart. */
const CUT_OFF = 10 * 60_000;

/** What Meta's error codes mean for one person. Anything else is shown in Meta's own words. */
const personReasons: Record<number, string> = {
  131026: 'not_on_whatsapp',
  131050: 'opted_out',
  131049: 'limited_by_meta',
  130472: 'limited_by_meta',
};
/** Sending too fast, or over the limit: these people wait and are tried again. */
const slowDown = new Set([4, 80007, 130429, 131048, 131056]);
/** Nothing will go out until someone fixes this, so the whole campaign waits. */
const blocked: Record<number, string> = {
  190: 'WhatsApp needs to be connected again in Settings > WhatsApp.',
  131031: 'WhatsApp has locked this business account. Check it in WhatsApp Manager.',
  131042: 'WhatsApp could not charge your business account. Check the payment method in WhatsApp Manager.',
  132001: 'This template is no longer approved on WhatsApp. Check it in WhatsApp Manager.',
  132015: 'WhatsApp paused this template because of low quality. Check it in WhatsApp Manager.',
  132016: 'WhatsApp turned this template off because of low quality. Check it in WhatsApp Manager.',
};

export const reasonFor = (code: number | undefined) => (code ? (personReasons[code] ?? 'other') : 'unknown');

const link = (c: Campaign) => `/app/campaigns/${c.id}`;
const tell = (c: Campaign, action: string, snippet?: string) =>
  notify([c.sentBy ?? c.createdBy], { workspaceId: c.workspaceId, actorId: null, kind: 'campaign', action: `Campaign ${c.name} ${action}`, recordType: 'campaign', recordLabel: c.name, link: link(c), snippet });

/** Back to a draft, with the reason on the campaign and in the sender's notifications. */
async function handBack(c: Campaign, note: string) {
  const [row] = await db.update(campaign).set({ status: 'draft', scheduledAt: null, note }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'scheduled'))).returning({ id: campaign.id });
  if (row) await tell(c, 'was not sent', note);
}

/** Fix who gets it and start sending. The people are worked out now, so anyone added or opted out since counts. */
export async function startCampaign(id: string) {
  const [c] = await db.select().from(campaign).where(and(eq(campaign.id, id), eq(campaign.status, 'scheduled')));
  if (!c) return;
  const ctx = c.sentBy ? await memberContext(c.sentBy, c.workspaceId) : null;
  if (!ctx || !ctx.permissions.has('campaigns.create')) return handBack(c, 'The person who scheduled this can no longer send campaigns. Send it again yourself.');
  if (ctx.workspace.suspendedAt || standing(ctx.workspace).blocked) return handBack(c, 'Your ArchCRM trial or subscription has ended. Choose a plan, then send it again.');
  if (!c.content.template) return handBack(c, 'Choose a template, then send it again.');
  if (!(await waAccount(c.workspaceId))) return handBack(c, 'WhatsApp is not connected. Connect it in Settings > WhatsApp, then send it again.');
  const { people, leftOut } = await resolveAudience(ctx, c.channel, c.audience, c.content.template.params);
  if (!people.length) return handBack(c, 'Nobody was left to send this to. Check who it goes to.');
  await db.transaction(async (tx) => {
    // The status and the people change together, so a crash can't leave a started campaign with nobody in it. If someone
    // edited it while the people were being worked out, nothing happens now and the next run starts the new version.
    const started = await tx.update(campaign).set({ status: 'sending', startedAt: now(), note: null, resumeAt: null, leftOut }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'scheduled'), eq(campaign.updatedAt, c.updatedAt))).returning({ id: campaign.id });
    if (!started.length) return;
    for (let i = 0; i < people.length; i += 1000) {
      await tx.insert(campaignRecipient).values(people.slice(i, i + 1000).map((p) => ({ workspaceId: c.workspaceId, campaignId: c.id, ...p }))).onConflictDoNothing();
    }
  });
}

/** How many more people WhatsApp lets this firm start a conversation with, and when the next place frees up. */
async function room(workspaceId: string, limit: number) {
  const since = new Date(now().getTime() - DAY);
  const r = await db.execute(sql`select count(*)::int as n, min(last) as oldest from (
    select max(sent_at) as last from campaign_recipient r join campaign c on c.id = r.campaign_id
    where r.workspace_id = ${workspaceId} and c.channel = 'whatsapp' and r.sent_at > ${since.toISOString()}::timestamptz group by r.address) x`);
  const row = r.rows[0] as { n: number; oldest: string | null };
  return { left: Math.max(0, limit - Number(row.n)), freeAt: row.oldest ? new Date(new Date(row.oldest).getTime() + DAY) : null };
}

const hold = (c: Campaign, resumeAt: Date, note: string) => db.update(campaign).set({ resumeAt, note }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'sending')));
/** Put people back in the queue: Meta refused the send, so nothing reached them. */
const requeue = (id: string) => db.update(campaignRecipient).set({ status: 'queued', claimedAt: null }).where(and(eq(campaignRecipient.id, id), eq(campaignRecipient.status, 'sending')));
const fail = (id: string, reason: string, detail: string | null = null) => db.update(campaignRecipient).set({ status: 'failed', reason, detail: detail?.slice(0, 300) ?? null }).where(and(eq(campaignRecipient.id, id), eq(campaignRecipient.status, 'sending')));

async function sendOne(c: Campaign, account: NonNullable<Awaited<ReturnType<typeof waAccount>>>, r: Recipient, imageId: string | null): Promise<{ wait?: 'slow' | string }> {
  const tpl = c.content.template!;
  let messageId: string | null;
  try {
    messageId = await sendTemplateMessage(account, r.address, { name: tpl.name, language: tpl.language, params: r.params, imageId, ref: r.id });
  } catch (err) {
    const { graphCode: code, message } = err as Error & { graphCode?: number };
    if (code && slowDown.has(code)) {
      await requeue(r.id);
      return { wait: 'slow' };
    }
    if (code && blocked[code]) {
      await requeue(r.id);
      return { wait: blocked[code] };
    }
    await fail(r.id, reasonFor(code), message);
    if (code === 131050) await setMarketingChoice({ workspaceId: c.workspaceId, channel: 'whatsapp', address: r.address, optedOut: true, source: 'provider' });
    return {};
  }
  // The delivery report can arrive before this line, so it never moves the person backwards.
  await db.update(campaignRecipient).set({ messageId, sentAt: sql`coalesce(${campaignRecipient.sentAt}, ${now().toISOString()}::timestamptz)`, status: sql`case when ${campaignRecipient.status} = 'sending' then 'sent' else ${campaignRecipient.status} end` }).where(eq(campaignRecipient.id, r.id));
  // On the timeline as a campaign message with no author, so it doesn't count as someone having answered the lead.
  const line = { workspaceId: c.workspaceId, type: 'whatsapp' as const, outcome: 'campaign', body: `Campaign: ${c.name}\n\n${fillTemplate(tpl.body, r.params)}` };
  if (r.leadId) await db.insert(leadActivity).values({ ...line, leadId: r.leadId });
  else if (r.contactId) await db.insert(contactActivity).values({ ...line, contactId: r.contactId });
  return {};
}

/** Send to everyone still waiting, until done, stopped, or WhatsApp asks to wait. */
export async function sendCampaign(id: string, log?: Log) {
  await db.update(campaignRecipient).set({ status: 'failed', reason: 'unknown' }).where(and(eq(campaignRecipient.campaignId, id), eq(campaignRecipient.status, 'sending'), lt(campaignRecipient.claimedAt, new Date(now().getTime() - CUT_OFF))));
  let imageId: string | null = null;
  for (;;) {
    // Read again before every batch: someone may have stopped it.
    const [c] = await db.select().from(campaign).where(and(eq(campaign.id, id), eq(campaign.status, 'sending')));
    if (!c || (c.resumeAt && c.resumeAt > now())) return;
    const [waiting] = await db.select({ queued: sql<number>`count(*) filter (where ${campaignRecipient.status} = 'queued')::int`, sending: sql<number>`count(*) filter (where ${campaignRecipient.status} = 'sending')::int` }).from(campaignRecipient).where(eq(campaignRecipient.campaignId, id));
    if (!waiting?.queued) {
      if (!waiting?.sending) await finish(c);
      return;
    }
    const account = await waAccount(c.workspaceId);
    if (!account) {
      await pause(c, 'WhatsApp is not connected. Connect it in Settings > WhatsApp and sending carries on.');
      return;
    }
    const { left, freeAt } = await room(c.workspaceId, await waDailyLimit(account));
    if (!left) {
      await hold(c, freeAt ?? new Date(now().getTime() + 60 * 60_000), 'limit');
      return;
    }
    const key = c.content.template?.imageKey;
    if (key && !imageId) {
      try {
        imageId = await uploadWhatsAppImage(account, key);
      } catch (err) {
        log?.warn({ err, campaign: id }, 'Campaign picture not uploaded');
        await pause(c, 'The picture could not be sent to WhatsApp. Trying again soon.');
        return;
      }
    }
    const claimed = await db.execute(sql`update campaign_recipient set status = 'sending', claimed_at = ${now().toISOString()}::timestamptz
      where id in (select id from campaign_recipient where campaign_id = ${id} and status = 'queued' order by created_at, id limit ${Math.min(BATCH, left)} for update skip locked) returning id`);
    const ids = (claimed.rows as Array<{ id: string }>).map((x) => x.id);
    if (!ids.length) return;
    const batch = await db.select().from(campaignRecipient).where(inArray(campaignRecipient.id, ids));
    // Anyone who opted out since the campaign started is left alone.
    const stopped = await optedOut(c.workspaceId, c.channel, batch.map((r) => r.address));
    const results = await Promise.all(
      batch.map(async (r) => {
        if (stopped.has(r.address)) {
          await db.update(campaignRecipient).set({ status: 'skipped', reason: 'opted_out' }).where(eq(campaignRecipient.id, r.id));
          return {};
        }
        return sendOne(c, account, r, imageId);
      }),
    );
    const wait = results.map((r) => (r as { wait?: string }).wait).find((w) => w && w !== 'slow') ?? (results.some((r) => (r as { wait?: string }).wait) ? 'slow' : null);
    if (wait === 'slow') {
      await hold(c, new Date(now().getTime() + 10 * 60_000), 'slow');
      return;
    }
    if (wait) {
      await pause(c, wait);
      return;
    }
    if (c.note) await db.update(campaign).set({ note: null, resumeAt: null }).where(eq(campaign.id, id));
  }
}

/** Something a person must fix. It is tried again every hour, and they are told once. */
async function pause(c: Campaign, note: string) {
  await hold(c, new Date(now().getTime() + 60 * 60_000), note);
  if (c.note !== note) await tell(c, 'is waiting', note);
}

async function finish(c: Campaign) {
  const [row] = await db.update(campaign).set({ status: 'sent', finishedAt: now(), note: null, resumeAt: null }).where(and(eq(campaign.id, c.id), eq(campaign.status, 'sending'))).returning({ id: campaign.id });
  if (!row) return;
  const [n] = await db.select({ sent: sql<number>`count(*) filter (where ${campaignRecipient.status} in ('sent','delivered','read'))::int`, failed: sql<number>`count(*) filter (where ${campaignRecipient.status} = 'failed')::int` }).from(campaignRecipient).where(eq(campaignRecipient.campaignId, c.id));
  await tell(c, 'was sent', `Sent to ${n?.sent ?? 0}${n?.failed ? `, ${n.failed} not delivered` : ''}`);
}

let running: Promise<void> | null = null;

/** Start what is due and carry on with what is being sent. One run at a time. */
export function runCampaigns(log?: Log): Promise<void> {
  running ??= (async () => {
    const due = await db.select({ id: campaign.id }).from(campaign).where(and(eq(campaign.status, 'scheduled'), lte(campaign.scheduledAt, now()))).orderBy(asc(campaign.scheduledAt));
    for (const c of due) await startCampaign(c.id).catch((err) => log?.warn({ err, campaign: c.id }, 'Campaign could not start'));
    const open = await db.select({ id: campaign.id }).from(campaign).where(and(eq(campaign.status, 'sending'), or(isNull(campaign.resumeAt), lte(campaign.resumeAt, now())))).orderBy(asc(campaign.startedAt));
    for (const c of open) await sendCampaign(c.id, log).catch((err) => log?.warn({ err, campaign: c.id }, 'Campaign sending failed'));
  })().finally(() => {
    running = null;
  });
  return running;
}

export function startCampaignJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void runCampaigns(log).catch((err) => log.warn({ err }, 'Campaign job failed')), 60_000);
  timer.unref();
}

// ---------- What comes back from WhatsApp ----------

export interface WaStatusEvent {
  id?: string;
  status?: string;
  timestamp?: string;
  biz_opaque_callback_data?: string;
  errors?: Array<{ code?: number; title?: string; message?: string; error_data?: { details?: string } }>;
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Delivery reports. They can arrive twice, late or out of order, so a person only ever moves forward. */
export async function campaignStatuses(workspaceId: string, events: WaStatusEvent[]) {
  for (const e of events) {
    const ref = e.biz_opaque_callback_data;
    const which = ref && uuid.test(ref) ? eq(campaignRecipient.id, ref) : e.id ? eq(campaignRecipient.messageId, e.id) : null;
    if (!which) continue;
    const mine = and(which, eq(campaignRecipient.workspaceId, workspaceId));
    const seconds = Number(e.timestamp);
    const at = (seconds > 0 ? new Date(seconds * 1000) : now()).toISOString();
    const first = (col: typeof campaignRecipient.sentAt | typeof campaignRecipient.deliveredAt | typeof campaignRecipient.readAt) => sql`coalesce(${col}, ${at}::timestamptz)`;
    if (e.status === 'sent') {
      await db.update(campaignRecipient).set({ status: 'sent', sentAt: first(campaignRecipient.sentAt) }).where(and(mine, inArray(campaignRecipient.status, ['sending', 'sent'])));
    } else if (e.status === 'delivered') {
      await db.update(campaignRecipient).set({ status: sql`case when ${campaignRecipient.status} = 'read' then 'read' else 'delivered' end`, reason: null, detail: null, sentAt: first(campaignRecipient.sentAt), deliveredAt: first(campaignRecipient.deliveredAt) }).where(mine);
    } else if (e.status === 'read') {
      // WhatsApp leaves out "delivered" when the message is read at once.
      await db.update(campaignRecipient).set({ status: 'read', reason: null, detail: null, sentAt: first(campaignRecipient.sentAt), deliveredAt: first(campaignRecipient.deliveredAt), readAt: first(campaignRecipient.readAt) }).where(mine);
    } else if (e.status === 'failed') {
      const problem = e.errors?.[0];
      const [row] = await db
        .update(campaignRecipient)
        .set({ status: 'failed', reason: reasonFor(problem?.code), detail: (problem?.error_data?.details ?? problem?.title ?? problem?.message ?? '').slice(0, 300) || null })
        .where(and(mine, inArray(campaignRecipient.status, ['sending', 'sent'])))
        .returning({ address: campaignRecipient.address });
      if (row && problem?.code === 131050) await setMarketingChoice({ workspaceId, channel: 'whatsapp', address: row.address, optedOut: true, source: 'provider' });
    }
  }
}

/** A reply counts for the campaign it quotes, else for the last campaign this number got within seven days. */
export async function campaignReply(workspaceId: string, phone: string, quoted?: string | null) {
  const mine = and(eq(campaignRecipient.workspaceId, workspaceId), eq(campaignRecipient.address, phone), ne(campaignRecipient.status, 'skipped'));
  const pick = (where: ReturnType<typeof and>) => db.select({ id: campaignRecipient.id }).from(campaignRecipient).where(where).orderBy(sql`${campaignRecipient.sentAt} desc nulls last`).limit(1);
  let [row] = quoted ? await pick(and(mine, eq(campaignRecipient.messageId, quoted))) : [];
  row ??= (await pick(and(mine, gte(campaignRecipient.sentAt, new Date(now().getTime() - 7 * DAY)))))[0];
  if (!row) return;
  const at = now().toISOString();
  const first = (col: typeof campaignRecipient.deliveredAt | typeof campaignRecipient.readAt | typeof campaignRecipient.repliedAt) => sql`coalesce(${col}, ${at}::timestamptz)`;
  await db.update(campaignRecipient).set({ status: 'read', reason: null, detail: null, deliveredAt: first(campaignRecipient.deliveredAt), readAt: first(campaignRecipient.readAt), repliedAt: first(campaignRecipient.repliedAt) }).where(eq(campaignRecipient.id, row.id));
}
