import { randomBytes } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { invoice, invoiceReminder } from '../db/schema/index.js';
import { env } from '../env.js';
import { now } from './clock.js';
import { clientDues } from './client-money.js';
import { emailEnabled, sendMail, simpleEmail } from './mail.js';
import { logPurchase, rupees } from './purchase-log.js';

/**
 * Automatic payment reminders (Zoho Books' reminders): on the days the firm chose around each unpaid invoice's due date,
 * the client gets an e-mail with what is due and the invoice link to pay. Each reminder goes once; one that was missed
 * by more than two days (the server was down, the setting just turned on) is skipped rather than sent late.
 */
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

export function reminderText(firm: string, client: string, number: string, due: string, balance: number, daysFromDue: number) {
  const dueText = new Date(`${due}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const body =
    daysFromDue < 0
      ? `This is a reminder that invoice ${number} for ${rupees(balance)} is due on ${dueText}.`
      : daysFromDue === 0
        ? `Invoice ${number} for ${rupees(balance)} is due today.`
        : `Invoice ${number} was due on ${dueText}. ${rupees(balance)} is still to be paid.`;
  return { subject: daysFromDue > 0 ? `Payment overdue: invoice ${number} from ${firm}` : `Payment due: invoice ${number} from ${firm}`, greeting: `Dear ${client},`, body: `${body} You can see the invoice and pay at the link below. If you have already paid, please ignore this e-mail.` };
}

export async function sendDueReminders(log?: FastifyBaseLogger) {
  if (!emailEnabled()) return 0;
  const today = istToday();
  const rows = (
    await db.execute(sql`
      select i.id, i.workspace_id, coalesce(i.contact_id, (select p.contact_id from project p where p.id = i.project_id)) as contact_id, i.number, i.client_name, i.client_email, i.due_date, i.share_token, w.reminder_days, coalesce(w.legal_name, w.name) as firm,
        (select f.due from figures_invoice f where f.id = i.id)::float as balance,
        -- An invoice that names no payment step, while the project holds money: the team says first what that money is for.
        case when i.milestone_id is null then (select fp.unapplied from figures_project fp where fp.id = i.project_id) end::float as held
      from invoice i join workspace w on w.id = i.workspace_id
      where cardinality(w.reminder_days) > 0 and w.suspended_at is null and i.kind = 'tax' and i.status in ('issued', 'partly_paid')
        and i.client_email is not null and i.due_date is not null and i.due_date between (${today}::date - 400) and (${today}::date + 30)`)
  ).rows as Array<{ id: string; workspace_id: string; contact_id: string | null; number: string; client_name: string; client_email: string; due_date: string | Date; share_token: string | null; reminder_days: number[]; firm: string; balance: number; held: number | null }>;
  // Money on account comes off what is asked; a client whose money covers the bill is not asked at all.
  for (const r of rows) if (r.contact_id) r.balance = (await clientDues(r.contact_id)).get(r.id)?.due ?? r.balance;
  let sent = 0;
  for (const r of rows) {
    if (r.balance <= 0.5 || (r.held ?? 0) + 0.5 >= r.balance) continue;
    const due = typeof r.due_date === 'string' ? r.due_date.slice(0, 10) : new Date(r.due_date.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    const daysFromDue = dayDiff(today, due);
    // The reminder whose day is today (or up to two days ago if one was missed), and only the latest such.
    const offset = [...r.reminder_days].sort((a, b) => b - a).find((d) => d <= daysFromDue && daysFromDue - d <= 2);
    if (offset === undefined) continue;
    const [claimed] = await db.insert(invoiceReminder).values({ invoiceId: r.id, dayOffset: offset, sentTo: r.client_email }).onConflictDoNothing().returning({ id: invoiceReminder.id });
    if (!claimed) continue;
    let token = r.share_token;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(invoice).set({ shareToken: token }).where(and(eq(invoice.id, r.id), sql`${invoice.shareToken} is null`));
    }
    const t = reminderText(r.firm, r.client_name, r.number, due, r.balance, daysFromDue);
    const mail = simpleEmail({ greeting: t.greeting, body: t.body, action: 'View and pay the invoice', url: `${env.WEB_ORIGINS[0] ?? ''}/inv/${token}`, footer: r.firm });
    try {
      await sendMail({ to: r.client_email, subject: t.subject, text: mail.text, html: mail.html, fromName: r.firm });
      await db.update(invoice).set({ reminderSentAt: now() }).where(eq(invoice.id, r.id));
      await logPurchase(r.workspace_id, 'invoice', r.id, `Automatic payment reminder e-mailed to ${r.client_email}${daysFromDue > 0 ? ` (${daysFromDue} days overdue)` : ''}`, null);
      sent++;
    } catch (err) {
      await db.delete(invoiceReminder).where(eq(invoiceReminder.id, claimed.id));
      log?.warn({ err, invoice: r.id }, 'Payment reminder failed');
    }
  }
  return sent;
}

export function startReminderJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void sendDueReminders(log).catch((err) => log.warn({ err }, 'Reminder job failed')), 60 * 60 * 1000);
  timer.unref();
}
