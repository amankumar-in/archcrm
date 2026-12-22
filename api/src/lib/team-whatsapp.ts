// WhatsApp notifications to the firm's own people, from the firm's own number (docs/research/team-whatsapp.md).
// WhatsApp only lets a business write first with an approved template, so ArchCRM keeps one and asks for its approval.
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { membership, user, whatsappAccount, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { now, nowMs } from './clock.js';
import type { Notice } from './notify.js';
import { graphGet, graphPost, sendTemplateMessage, sendWhatsAppText, waAccount } from './whatsapp.js';

type Account = typeof whatsappAccount.$inferSelect;

export const TEAM_TEMPLATE = { name: 'archcrm_team_update', language: 'en' };
const appUrl = () => (env.WEB_ORIGINS[0] ?? env.BETTER_AUTH_URL).replace(/\/$/, '');
const components = () => [
  {
    type: 'BODY',
    text: 'Hello {{1}}, you have a notification from ArchCRM.\n\n*{{2}}*\n{{3}}\n\nOpen it to see the details. Reply STOP to turn these notifications off.',
    example: { body_text: [['Asha', 'L-0042 Rohan Mehta', 'New enquiry from your website']] },
  },
  { type: 'BUTTONS', buttons: [{ type: 'URL', text: 'Open in ArchCRM', url: `${appUrl()}/{{1}}`, example: [`${appUrl()}/app/leads`] }] },
];

export type TeamTemplateState = 'none' | 'waiting' | 'approved' | 'refused' | 'paused';
export interface TeamTemplate {
  state: TeamTemplateState;
  reason: string | null;
  /** WhatsApp decided it is marketing, which costs more. */
  marketing: boolean;
  id: string | null;
}

const reasons: Record<string, string> = {
  INCORRECT_CATEGORY: 'WhatsApp thinks this message belongs in another category.',
  INVALID_FORMAT: 'WhatsApp did not accept how the message is laid out.',
  CATEGORY_NOT_AVAILABLE: 'Your WhatsApp account can’t use this kind of message yet.',
};

const cache = new Map<string, { at: number; t: TeamTemplate }>();
/** For tests. */
export const forgetTeamTemplates = () => {
  cache.clear();
  answered.clear();
};

/** Where WhatsApp's approval stands. Asked again every ten minutes when sending, and always on the settings page. */
export async function teamTemplate(acc: Account, fresh = false): Promise<TeamTemplate> {
  const known = cache.get(acc.wabaId);
  if (!fresh && known && nowMs() - known.at < 10 * 60_000) return known.t;
  const res = await graphGet<{ data: Array<{ id: string; name: string; language: string; status: string; category: string; rejected_reason?: string }> }>(acc, `${acc.wabaId}/message_templates?name=${TEAM_TEMPLATE.name}&fields=id,name,language,status,category,rejected_reason`);
  const row = res.data.find((x) => x.name === TEAM_TEMPLATE.name && x.language === TEAM_TEMPLATE.language);
  const state: TeamTemplateState = !row || row.status === 'DELETED' || row.status === 'PENDING_DELETION' ? 'none' : row.status === 'APPROVED' ? 'approved' : row.status === 'REJECTED' ? 'refused' : row.status === 'PAUSED' || row.status === 'DISABLED' ? 'paused' : 'waiting';
  const t: TeamTemplate = { state, reason: state === 'refused' ? (reasons[row!.rejected_reason ?? ''] ?? 'WhatsApp gave no clear reason. Look in WhatsApp Manager.') : null, marketing: row?.category === 'MARKETING', id: row?.id ?? null };
  cache.set(acc.wabaId, { at: nowMs(), t });
  return t;
}

/** Ask WhatsApp to approve the message, or to look again after a refusal. */
export async function askForTeamTemplate(acc: Account): Promise<TeamTemplate> {
  const cur = await teamTemplate(acc, true);
  if (cur.state === 'none') await graphPost(acc, `${acc.wabaId}/message_templates`, { ...TEAM_TEMPLATE, category: 'UTILITY', components: components() });
  else if (cur.state === 'refused' && cur.id) await graphPost(acc, cur.id, { category: 'UTILITY', components: components() });
  return teamTemplate(acc, true);
}

/** WhatsApp refuses a value with line breaks, tabs or long runs of spaces. */
const oneLine = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max) || '-';
const linkEnd = (link: string) => encodeURI(link.replace(/^\//, '')).replace(/:/g, '%3A');

export async function sendTeamMessage(acc: Account, person: { name: string; phone: string }, n: Pick<Notice, 'recordLabel' | 'action' | 'snippet' | 'link'>) {
  const text = `${n.action}${n.snippet ? `: ${n.snippet}` : ''}`;
  await sendTemplateMessage(acc, person.phone, { ...TEAM_TEMPLATE, params: [oneLine(person.name.split(/\s+/)[0] ?? '', 60), oneLine(n.recordLabel, 200), oneLine(text, 300)], buttonLink: linkEnd(n.link) });
}

const setProblem = (workspaceId: string, problem: string | null) =>
  db
    .update(workspace)
    .set({ teamWhatsapp: sql`${workspace.teamWhatsapp} || ${JSON.stringify({ problem, problemAt: problem ? now().toISOString() : null })}::jsonb` })
    .where(eq(workspace.id, workspaceId));

/** Sends a notice to these people's WhatsApp. They have already chosen to get this kind there. */
export async function teamWhatsApp(userIds: string[], notice: Notice) {
  const [firm] = await db.select({ s: workspace.teamWhatsapp }).from(workspace).where(eq(workspace.id, notice.workspaceId));
  if (!firm?.s.on) return;
  const acc = await waAccount(notice.workspaceId);
  if (!acc) return;
  const people = await db
    .select({ name: user.name, phone: membership.alertPhone })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.workspaceId, notice.workspaceId), eq(membership.status, 'active'), inArray(membership.userId, userIds)));
  let problem: string | null = null;
  let sent = 0;
  for (const p of people) {
    if (!p.phone) continue;
    try {
      const t = await teamTemplate(acc);
      if (t.state !== 'approved') {
        problem = 'WhatsApp has not approved the message, or has paused it.';
        break;
      }
      await sendTeamMessage(acc, { name: p.name, phone: p.phone }, notice);
      sent++;
    } catch (e) {
      problem = `${p.name}: ${(e as Error).message}`.slice(0, 300);
    }
  }
  if (problem) await setProblem(notice.workspaceId, problem);
  else if (sent && firm.s.problem) await setProblem(notice.workspaceId, null);
}

const answered = new Map<string, number>();

/** Someone in the firm wrote back to the number their notifications come from. Null when the number is not a team member's. */
export async function teamMemberBy(workspaceId: string, phone: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, workspaceId), eq(membership.alertPhone, phone), eq(membership.status, 'active')))
    .limit(1);
  return m ?? null;
}

export async function teamReply(workspaceId: string, memberId: string, phone: string, choice: 'stop' | 'start' | null, alsoClient: boolean) {
  if (choice) await db.update(membership).set({ notifyPrefs: sql`${membership.notifyPrefs} || ${JSON.stringify({ whatsapp: choice === 'start' })}::jsonb` }).where(eq(membership.id, memberId));
  else if (alsoClient || nowMs() - (answered.get(memberId) ?? 0) < 24 * 3_600_000) return;
  if (!choice) answered.set(memberId, nowMs());
  const text =
    choice === 'stop'
      ? 'Your ArchCRM notifications on WhatsApp are off. Reply START to turn them on again.'
      : choice === 'start'
        ? 'Your ArchCRM notifications on WhatsApp are on.'
        : 'This number only sends you ArchCRM notifications. Open ArchCRM to write to a client, or reply STOP to turn these off.';
  await sendWhatsAppText(workspaceId, phone, text);
}
