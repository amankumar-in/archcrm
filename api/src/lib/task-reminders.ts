// Task reminders (Todoist's per-task reminders) and the morning note of what is due (Asana's due-today digest),
// through the app's notifications: bell, push and e-mail by each person's settings.
import { sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { now } from './clock.js';
import { notify } from './notify.js';
import { sendWarrantyEnding } from '../routes/warranty.js';

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];
const time = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Reminders whose time has come: once per task, to the person it is assigned to. */
export async function sendTaskReminders(at = now()) {
  const due = await rows<{ id: string; workspace_id: string; number: number | null; title: string; assigned_to: string; due_at: Date }>(sql`
    select id, workspace_id, number, title, assigned_to, due_at from task
    where status = 'open' and assigned_to is not null and due_at is not null and remind_before is not null and reminder_sent_at is null
      and due_at - make_interval(mins => remind_before) <= ${at}::timestamptz and due_at > ${at}::timestamptz - interval '1 day'
    limit 500`);
  for (const t of due) {
    await db.execute(sql`update task set reminder_sent_at = ${at} where id = ${t.id}`);
    const when = new Date(t.due_at);
    await notify([t.assigned_to], {
      workspaceId: t.workspace_id,
      actorId: null,
      kind: 'due',
      action: `Task “${t.title}” is due ${when.getTime() <= at.getTime() + 60_000 ? 'now' : `at ${time(when)}`}`,
      recordType: 'task',
      recordLabel: t.number ? `T-${t.number} ${t.title}` : t.title,
      link: `/app/tasks?task=${t.id}`,
    });
  }
  return due.length;
}

/** At 9 AM India time: one note per person with tasks due today or overdue, once a day. */
export async function sendDueDigest(at = now()) {
  const ist = new Date(at.getTime() + 330 * 60_000);
  if (ist.getUTCHours() < 9) return 0;
  const people = await rows<{ workspace_id: string; assigned_to: string; today: number; overdue: number }>(sql`
    select t.workspace_id, t.assigned_to,
      count(*) filter (where t.due_at >= date_trunc('day', ${at}::timestamptz at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')::int as today,
      count(*) filter (where t.due_at < date_trunc('day', ${at}::timestamptz at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')::int as overdue
    from task t
    join membership m on m.workspace_id = t.workspace_id and m.user_id = t.assigned_to and m.status = 'active'
    where t.status = 'open' and t.due_at < (date_trunc('day', ${at}::timestamptz at time zone 'Asia/Kolkata') + interval '1 day') at time zone 'Asia/Kolkata'
      and not exists (select 1 from notification n where n.user_id = t.assigned_to and n.workspace_id = t.workspace_id and n.kind = 'due_digest'
        and n.created_at >= date_trunc('day', ${at}::timestamptz at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
    group by t.workspace_id, t.assigned_to`);
  for (const p of people) {
    const parts = [p.today ? `${p.today} due today` : null, p.overdue ? `${p.overdue} overdue` : null].filter(Boolean).join(' and ');
    await notify([p.assigned_to], { workspaceId: p.workspace_id, actorId: null, kind: 'due_digest', action: `Tasks: ${parts}`, recordType: 'task', recordLabel: 'Tasks', link: '/app/tasks?view=board' });
  }
  return people.length;
}

export function startTaskReminderJob(log: FastifyBaseLogger) {
  const run = () =>
    void (async () => {
      await sendTaskReminders();
      await sendDueDigest();
      await sendWarrantyEnding();
    })().catch((err) => log.warn({ err }, 'Task reminder job failed'));
  const timer = setInterval(run, 5 * 60 * 1000);
  timer.unref();
}
