// Reminders to clients before site visits and meetings (Calendly's workflows, Interakt's appointment reminders): one
// WhatsApp template from the organization's number, or an SMS, at each chosen lead time, sent once and logged.
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { calendarEvent, clientReminderSent, deal, lead, leadActivity, workspace } from '../db/schema/index.js';
import { occurrences } from '../routes/calendar.js';
import { now } from './clock.js';
import { sendSms, smsEnabled } from './sms.js';
import { sendWhatsAppTemplate, waAccount } from './whatsapp.js';

type Settings = NonNullable<typeof workspace.$inferSelect.clientReminders>;
const when = (d: Date) => d.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

interface Due { type: 'visit' | 'event'; id: string; start: Date; phone: string; name: string; what: string; leadId: string | null }

/** Visits and client meetings starting within the window that ends `hours` from now. */
async function dueFor(workspaceId: string, hours: number, at: Date): Promise<Due[]> {
  const until = new Date(at.getTime() + hours * 3600_000);
  // A reminder goes out once its time has come, up to 30 minutes late (the job runs every 10 minutes).
  const from = new Date(until.getTime() - 40 * 60_000);
  const visits = (await db.execute(sql`
    select v.id, v.scheduled_at as start, v.contact_phone as phone, v.contact_name as name, v.lead_id
    from site_visit v where v.workspace_id = ${workspaceId} and v.status = 'scheduled' and not v.no_client_reminder
      and v.contact_phone is not null and v.scheduled_at > ${from}::timestamptz and v.scheduled_at <= ${until}::timestamptz and v.scheduled_at > ${at}::timestamptz`)).rows as Array<{ id: string; start: Date; phone: string; name: string; lead_id: string | null }>;
  const events = (await db.execute(sql`
    select e.id, e.start_at as start, l.phone, l.name, e.lead_id
    from calendar_event e join lead l on l.id = coalesce(e.lead_id, (select d.lead_id from deal d where d.id = e.deal_id))
    where e.workspace_id = ${workspaceId} and l.phone is not null and e.type = 'client_meeting' and not e.no_client_reminder and not e.all_day and e.recurrence is null
      and e.start_at > ${from}::timestamptz and e.start_at <= ${until}::timestamptz and e.start_at > ${at}::timestamptz`)).rows as Array<{ id: string; start: Date; phone: string; name: string; lead_id: string | null }>;
  // Repeating meetings: the occurrence that falls in the window (days moved or removed are exceptions of the series).
  const series = await db
    .select({ e: calendarEvent, phone: lead.phone, name: lead.name })
    .from(calendarEvent)
    .leftJoin(deal, eq(deal.id, calendarEvent.dealId))
    .innerJoin(lead, sql`${lead.id} = coalesce(${calendarEvent.leadId}, ${deal.leadId})`)
    .where(and(eq(calendarEvent.workspaceId, workspaceId), eq(calendarEvent.type, 'client_meeting'), eq(calendarEvent.noClientReminder, false), eq(calendarEvent.allDay, false), isNotNull(calendarEvent.recurrence), sql`${calendarEvent.startAt} <= ${until}`));
  const repeats = series.flatMap(({ e, phone, name }) =>
    (phone === null ? [] : occurrences(e, from, new Date(until.getTime() + 1)))
      .filter((o) => o.start > from && o.start > at)
      .map((o) => ({ id: e.id, start: o.start, phone: phone!, name, lead_id: e.leadId })),
  );
  return [
    ...visits.map((v) => ({ type: 'visit' as const, id: v.id, start: new Date(v.start), phone: v.phone, name: v.name, what: 'Site visit', leadId: v.lead_id })),
    ...[...events, ...repeats].map((e) => ({ type: 'event' as const, id: e.id, start: new Date(e.start), phone: e.phone, name: e.name, what: 'Meeting', leadId: e.lead_id })),
  ];
}

export async function sendClientReminders(at = now(), log?: FastifyBaseLogger) {
  const firms = await db.select({ id: workspace.id, name: workspace.name, s: workspace.clientReminders }).from(workspace).where(sql`(${workspace.clientReminders}->>'on')::boolean is true`);
  let sent = 0;
  for (const f of firms) {
    const s = f.s as Settings;
    if (s.channel === 'whatsapp' && (!s.template || !(await waAccount(f.id)))) continue;
    if (s.channel === 'sms' && !smsEnabled()) continue;
    for (const hours of s.hours) {
      for (const d of await dueFor(f.id, hours, at)) {
        // Claim it first, so two runs never send the same reminder.
        const claimed = await db.insert(clientReminderSent).values({ workspaceId: f.id, recordType: d.type, recordId: d.id, startAt: d.start, hours, channel: s.channel }).onConflictDoNothing().returning({ id: clientReminderSent.id });
        if (!claimed.length) continue;
        const first = d.name.split(/\s+/)[0] ?? d.name;
        const text = `Hi ${first}, a reminder of your ${d.what.toLowerCase()} with ${f.name} on ${when(d.start)}.`;
        try {
          if (s.channel === 'whatsapp') await sendWhatsAppTemplate(f.id, d.phone, { name: s.template!.name, language: s.template!.language, params: [first, d.what, when(d.start), f.name] });
          else await sendSms(d.phone, text);
          sent++;
          if (d.leadId) await db.insert(leadActivity).values({ workspaceId: f.id, leadId: d.leadId, type: s.channel === 'whatsapp' ? 'whatsapp' : 'sms', body: `Reminder sent: ${d.what} on ${when(d.start)}`, outcome: 'sent' });
        } catch (err) {
          await db.update(clientReminderSent).set({ error: (err as Error).message.slice(0, 300) }).where(and(eq(clientReminderSent.recordType, d.type), eq(clientReminderSent.recordId, d.id), eq(clientReminderSent.startAt, d.start), eq(clientReminderSent.hours, hours)));
          log?.warn({ err, record: d.id }, 'Client reminder failed');
        }
      }
    }
  }
  return sent;
}

export function startClientReminderJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void sendClientReminders(now(), log).catch((err) => log.warn({ err }, 'Client reminder job failed')), 10 * 60 * 1000);
  timer.unref();
}
