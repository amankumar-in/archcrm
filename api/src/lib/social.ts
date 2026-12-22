// Instagram and Messenger in the inbox: what people write to a firm's Page or Instagram account lands on their lead or
// contact, replies go back on the same app, and replies sent from the phone apps show here too.
import { and, eq, inArray, sql } from 'drizzle-orm';
import { leadArrived } from './automation.js';
import { db } from '../db/client.js';
import { contact, contactActivity, document, lead, leadActivity, metaPage, socialChat, socialMessage, type LeadAd, type SocialChannel } from '../db/schema/index.js';
import { env } from '../env.js';
import { CONTACT_LINKS } from '../routes/contacts.js';
import { keepAd } from './ads.js';
import { now } from './clock.js';
import { badRequest, HttpError } from './errors.js';
import { fetchAd, metaFetch, MetaError, sendSocialText, socialProfile } from './meta.js';
import { notify } from './notify.js';
import { decrypt } from './secrets.js';
import { linkLeadContact } from './spine.js';
import { keepReceivedFile, mediaWord, newMessageLead } from './whatsapp.js';

type Page = typeof metaPage.$inferSelect;
export type Chat = typeof socialChat.$inferSelect;
type Target = { kind: 'lead' | 'contact'; id: string };
export const socialNames: Record<SocialChannel, string> = { instagram: 'Instagram', messenger: 'Messenger' };
const HOUR = 3_600_000;
const MAX_FILE = 25 * 1024 * 1024;

interface Referral { ref?: string; ad_id?: string; source?: string; type?: string; ads_context_data?: { ad_title?: string; photo_url?: string; video_url?: string } }
export interface SocialEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    is_deleted?: boolean;
    is_unsupported?: boolean;
    app_id?: number | string;
    attachments?: Array<{ type?: string; payload?: { url?: string; title?: string } }>;
    reply_to?: { mid?: string; story?: { url?: string; id?: string } };
    referral?: Referral;
  };
  postback?: { mid?: string; title?: string; payload?: string; referral?: Referral };
  referral?: Referral;
}
type Log = { warn: (o: object, m: string) => void; error: (o: object, m: string) => void };

/** Everything in one webhook entry, in the order it was sent. */
export async function receiveSocial(object: string, entry: { id?: string; messaging?: unknown }, log: Log) {
  const events = Array.isArray(entry.messaging) ? (entry.messaging as SocialEvent[]) : [];
  if (!events.length || !entry.id) return;
  const channel: SocialChannel = object === 'instagram' ? 'instagram' : 'messenger';
  const pages = await db.select().from(metaPage).where(and(channel === 'instagram' ? eq(metaPage.instagramId, String(entry.id)) : eq(metaPage.pageId, String(entry.id)), eq(metaPage.messages, true)));
  for (const page of pages) for (const e of events) await receiveOne(page, channel, e, log).catch((err) => log.error({ err }, 'Social message failed'));
}

async function receiveOne(page: Page, channel: SocialChannel, e: SocialEvent, log: Log) {
  const m = e.message;
  const mid = m?.mid ?? e.postback?.mid;
  if (!mid) return;
  const echo = Boolean(m?.is_echo);
  const personId = echo ? e.recipient?.id : e.sender?.id;
  if (!personId) return;
  const mine = and(eq(socialChat.metaPageId, page.id), eq(socialChat.channel, channel), eq(socialChat.personId, personId));

  if (m?.is_deleted) {
    const [chat] = await db.select().from(socialChat).where(mine);
    if (chat) await removeMessage(chat, mid);
    return;
  }
  // Our own replies are written down when they are sent.
  if (echo && env.META_APP_ID && String(m?.app_id ?? '') === env.META_APP_ID) return;

  let [chat] = await db.select().from(socialChat).where(mine);
  if (!chat) {
    // Someone in the firm writing to a person who never wrote here is not an enquiry.
    if (echo) return;
    const who = await socialProfile(channel, personId, decrypt(page.pageToken));
    await db.insert(socialChat).values({ workspaceId: page.workspaceId, metaPageId: page.id, channel, personId, name: who?.name ?? null, username: who?.username ?? null }).onConflictDoNothing();
    [chat] = await db.select().from(socialChat).where(mine);
  }
  if (!chat) return;
  // One delivery takes the message; a repeat stops here.
  const [taken] = await db.insert(socialMessage).values({ workspaceId: page.workspaceId, chatId: chat.id, mid }).onConflictDoNothing().returning({ id: socialMessage.id });
  if (!taken) return;
  try {
    await write(page, chat, taken.id, e, echo, log);
  } catch (err) {
    // Let Meta's next delivery of the same message try again.
    await db.delete(socialMessage).where(and(eq(socialMessage.id, taken.id), sql`${socialMessage.activityId} is null`));
    throw err;
  }
}

async function write(page: Page, chat: Chat, messageId: string, e: SocialEvent, echo: boolean, log: Log) {
  const m = e.message;
  const app = socialNames[chat.channel];
  const referral = m?.referral ?? e.postback?.referral ?? e.referral;
  const fromAd = referral?.source === 'ADS';
  const files = (m?.attachments ?? []).filter((a) => a.payload?.url && ['image', 'video', 'audio', 'file'].includes(a.type ?? ''));
  const other = (m?.attachments ?? []).filter((a) => !files.includes(a));
  const text = (m?.text ?? e.postback?.title ?? '').trim();
  const ad = fromAd && !echo ? await keepAd(chat.workspaceId, referral?.ad_id ?? null, async () => (referral?.ad_id ? await fetchAd(referral.ad_id, decrypt(page.pageToken)) : null) ?? { headline: referral?.ads_context_data?.ad_title, imageUrl: referral?.ads_context_data?.photo_url }).catch(() => null) : null;
  const headline = referral?.ads_context_data?.ad_title ?? ad?.headline ?? null;

  const { target, isNew } = await db.transaction(async (tx) => {
    const [c] = await tx.select().from(socialChat).where(eq(socialChat.id, chat.id)).for('update');
    if (c!.leadId) return { target: { kind: 'lead', id: c!.leadId } as Target, isNew: false };
    if (c!.contactId) return { target: { kind: 'contact', id: c!.contactId } as Target, isNew: false };
    const id = await newMessageLead(tx, {
      workspaceId: chat.workspaceId,
      source: chat.channel === 'instagram' ? 'instagram' : 'facebook',
      via: app,
      phone: null,
      name: chat.name || (chat.username ? `@${chat.username}` : `Someone on ${app}`),
      firstMessage: text,
      ad: ad as LeadAd | null,
      from: fromAd ? { headline, adId: referral?.ad_id ?? null, organic: false } : null,
    });
    await tx.update(socialChat).set({ leadId: id }).where(eq(socialChat.id, chat.id));
    return { target: { kind: 'lead', id } as Target, isNew: true };
  });
  if (isNew) await linkLeadContact(chat.workspaceId, target.id);
  else if (ad && target.kind === 'lead') await db.update(lead).set({ ad }).where(and(eq(lead.id, target.id), sql`${lead.ad} is null`));

  const lines: string[] = [];
  const documentIds: string[] = [];
  if (fromAd) lines.push(`Wrote in from your ad${headline ? ` “${headline.slice(0, 200)}”` : ''}`);
  if (m?.reply_to?.story) lines.push('Replied to your story');
  if (text) lines.push(text);
  for (const a of files) {
    try {
      const doc = await download(a.payload!.url!, a.type!, chat, target);
      documentIds.push(doc.id);
      lines.push(`${mediaWord(a.type)} saved in Files: ${doc.title}`);
    } catch (err) {
      log.warn({ err, type: a.type }, 'Social file not saved');
      lines.push(`(${mediaWord(a.type).toLowerCase()} could not be saved)`);
    }
  }
  for (const a of other) lines.push(a.type === 'story_mention' ? 'Mentioned you in their story' : a.payload?.title ? `Shared: ${a.payload.title.slice(0, 200)}` : 'Shared a post');
  if (!lines.length) lines.push(`(a message only the ${app} app can show)`);
  const body = lines.join('\n');

  // An echo is someone in the firm replying from the phone app, so it counts as sent, by nobody we can name.
  const outcome = echo ? 'sent_in_app' : 'received';
  await db.transaction(async (tx) => {
    const row = { workspaceId: chat.workspaceId, type: chat.channel, outcome, body };
    const [line] = target.kind === 'lead' ? await tx.insert(leadActivity).values({ ...row, leadId: target.id }).returning({ id: leadActivity.id }) : await tx.insert(contactActivity).values({ ...row, contactId: target.id }).returning({ id: contactActivity.id });
    await tx.update(socialMessage).set({ activityId: line!.id, documentIds }).where(eq(socialMessage.id, messageId));
    if (!echo) {
      const at = now();
      const until = new Date(at.getTime() + (fromAd ? 7 * 24 : 24) * HOUR);
      await tx.update(socialChat).set({ lastReceivedAt: at, replyUntil: sql`greatest(coalesce(${socialChat.replyUntil}, 'epoch'), ${until.toISOString()}::timestamptz)` }).where(eq(socialChat.id, chat.id));
    }
  });
  if (!echo && !isNew) {
    const [rec] = target.kind === 'lead' ? await db.select({ ownerId: lead.ownerId, name: lead.name }).from(lead).where(eq(lead.id, target.id)) : await db.select({ ownerId: contact.ownerId, name: contact.name }).from(contact).where(eq(contact.id, target.id));
    await notify([rec?.ownerId], { workspaceId: chat.workspaceId, actorId: null, kind: 'social', action: `${rec?.name ?? 'Someone'} sent a message on ${app}`, recordType: target.kind, recordLabel: rec?.name ?? app, link: `/app/inbox?c=${target.kind}:${target.id}`, snippet: body.slice(0, 200) });
  }
  if (isNew) leadArrived(chat.workspaceId, target.id, { created: true });
}

/** Files come only from Meta's own servers, so a forged link can't make this server fetch something else. */
const metaHost = /(^|\.)(fbcdn\.net|cdninstagram\.com|fbsbx\.com)$/;
async function download(url: string, type: string, chat: Chat, target: Target) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !metaHost.test(u.hostname)) throw new Error('Not a Meta file address');
  const res = await metaFetch(url, { redirect: 'error' });
  if (!res.ok) throw new Error(`File download ${res.status}`);
  if (Number(res.headers.get('content-length') ?? 0) > MAX_FILE) throw new Error('File too large');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_FILE) throw new Error('File too large');
  const mime = res.headers.get('content-type') ?? '';
  return keepReceivedFile({ workspaceId: chat.workspaceId, bytes, mime, type: type === 'file' ? 'document' : type, via: socialNames[chat.channel], target });
}

/** The person deleted a message in their app: its line and files go from here too. */
async function removeMessage(chat: Chat, mid: string) {
  await db.transaction(async (tx) => {
    const [gone] = await tx.delete(socialMessage).where(and(eq(socialMessage.chatId, chat.id), eq(socialMessage.mid, mid))).returning();
    if (!gone) return;
    if (gone.activityId) {
      await tx.delete(leadActivity).where(eq(leadActivity.id, gone.activityId));
      await tx.delete(contactActivity).where(eq(contactActivity.id, gone.activityId));
    }
    if (gone.documentIds?.length) await tx.delete(document).where(and(eq(document.workspaceId, chat.workspaceId), inArray(document.id, gone.documentIds)));
  });
}

export const chatsOf = (t: Target) => db.select().from(socialChat).where(t.kind === 'lead' ? eq(socialChat.leadId, t.id) : eq(socialChat.contactId, t.id));
export const chatOpen = (c: Pick<Chat, 'replyUntil'>) => Boolean(c.replyUntil && c.replyUntil.getTime() > now().getTime());

/** Sends a reply on the app the person wrote on and puts it on the timeline. */
export async function replyOnSocial(chat: Chat, text: string, userId: string) {
  const app = socialNames[chat.channel];
  if (!chatOpen(chat)) throw badRequest(`${app} no longer allows a reply here. You can reply once they write again.`);
  // Instagram counts bytes, Messenger counts characters.
  if (chat.channel === 'instagram' ? Buffer.byteLength(text) > 1000 : text.length > 2000) throw badRequest(`This is too long for ${app}. Send it in shorter parts.`);
  const [page] = await db.select().from(metaPage).where(eq(metaPage.id, chat.metaPageId));
  if (!page?.messages) throw badRequest(`${app} messages are turned off for this Page. Turn them on in Settings, Lead sources.`);
  let mid: string | null;
  try {
    mid = await sendSocialText(page.pageId, decrypt(page.pageToken), chat.personId, text);
  } catch (err) {
    if (!(err instanceof MetaError)) throw err;
    if (err.code === 190) throw badRequest('Your Facebook login has expired. Connect it again in Settings, Lead sources.');
    if (err.code === 551) throw badRequest('This person is not taking messages right now.');
    throw new HttpError(502, 'social_failed', `${app}: ${err.message}`);
  }
  return db.transaction(async (tx) => {
    const row = { workspaceId: chat.workspaceId, type: chat.channel, body: text, createdBy: userId };
    // The app's own copy of this message may have arrived first. This one says who wrote it, so it takes that one's place.
    const [early] = mid ? await tx.select().from(socialMessage).where(and(eq(socialMessage.chatId, chat.id), eq(socialMessage.mid, mid))).for('update') : [];
    if (early?.activityId) {
      await tx.delete(leadActivity).where(eq(leadActivity.id, early.activityId));
      await tx.delete(contactActivity).where(eq(contactActivity.id, early.activityId));
    }
    const [line] = chat.leadId ? await tx.insert(leadActivity).values({ ...row, leadId: chat.leadId }).returning({ id: leadActivity.id }) : await tx.insert(contactActivity).values({ ...row, contactId: chat.contactId! }).returning({ id: contactActivity.id });
    if (mid) await tx.insert(socialMessage).values({ workspaceId: chat.workspaceId, chatId: chat.id, mid, activityId: line!.id }).onConflictDoUpdate({ target: [socialMessage.chatId, socialMessage.mid], set: { activityId: line!.id } });
    return line!.id;
  });
}

/**
 * This person is someone the firm already knows: their chat, its lines and files move to that lead or contact. The lead
 * made for the chat is archived when nothing else was done on it.
 */
export async function moveChat(chat: Chat, to: Target, userId: string) {
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(socialChat).where(eq(socialChat.id, chat.id)).for('update');
    const from: Target | null = c!.leadId ? { kind: 'lead', id: c!.leadId } : c!.contactId ? { kind: 'contact', id: c!.contactId } : null;
    if (!from || (from.kind === to.kind && from.id === to.id)) return { archived: false };
    const messages = await tx.select().from(socialMessage).where(eq(socialMessage.chatId, chat.id));
    const ids = messages.flatMap((m) => (m.activityId ? [m.activityId] : []));
    const docs = messages.flatMap((m) => m.documentIds ?? []);
    if (ids.length) {
      const src = from.kind === 'lead' ? leadActivity : contactActivity;
      const rows = await tx.select({ id: src.id, type: src.type, outcome: src.outcome, body: src.body, createdBy: src.createdBy, createdAt: src.createdAt }).from(src).where(inArray(src.id, ids));
      await tx.delete(src).where(inArray(src.id, ids));
      const base = rows.map((r) => ({ ...r, type: chat.channel, workspaceId: chat.workspaceId }));
      if (base.length) {
        if (to.kind === 'lead') await tx.insert(leadActivity).values(base.map((r) => ({ ...r, leadId: to.id })));
        else await tx.insert(contactActivity).values(base.map((r) => ({ ...r, contactId: to.id })));
      }
    }
    if (docs.length) await tx.update(document).set({ leadId: to.kind === 'lead' ? to.id : null, contactId: to.kind === 'contact' ? to.id : null }).where(and(eq(document.workspaceId, chat.workspaceId), inArray(document.id, docs)));
    await tx.update(socialChat).set({ leadId: to.kind === 'lead' ? to.id : null, contactId: to.kind === 'contact' ? to.id : null }).where(eq(socialChat.id, chat.id));
    const body = `${socialNames[chat.channel]} chat with ${chat.name ?? (chat.username ? `@${chat.username}` : 'this person')} added here`;
    if (to.kind === 'lead') await tx.insert(leadActivity).values({ workspaceId: chat.workspaceId, leadId: to.id, type: 'note', body, createdBy: userId });
    else await tx.insert(contactActivity).values({ workspaceId: chat.workspaceId, contactId: to.id, type: 'note', body, createdBy: userId });
    if (from.kind !== 'lead') return { archived: false };
    const used = await tx.execute(sql`select 1 where exists (select 1 from lead_activity where lead_id = ${from.id} and type <> 'created')
      or exists (select 1 from social_chat where lead_id = ${from.id}) or exists (select 1 from deal where lead_id = ${from.id}) or exists (select 1 from task where lead_id = ${from.id})
      or exists (select 1 from site_visit where lead_id = ${from.id}) or exists (select 1 from document where lead_id = ${from.id})`);
    if (used.rows.length) return { archived: false };
    const [old] = await tx.update(lead).set({ archivedAt: now(), archivedBy: userId }).where(eq(lead.id, from.id)).returning({ contactId: lead.contactId });
    // So is the contact made with it, when it has no number or e-mail and nothing else points to it.
    if (old?.contactId) {
      const links = CONTACT_LINKS.map(([table, column]) => sql`not exists (select 1 from ${sql.identifier(table)} x where x.${sql.identifier(column)} = c.id${table === 'lead' ? sql` and x.id <> ${from.id}` : sql``})`);
      await tx.execute(sql`update contact c set archived_at = ${now().toISOString()}::timestamptz, archived_by = ${userId} where c.id = ${old.contactId} and c.phone is null and c.email is null and c.archived_at is null
        and not exists (select 1 from contact_relation r where r.from_id = c.id or r.to_id = c.id) and ${sql.join(links, sql` and `)}`);
    }
    return { archived: true };
  });
}
