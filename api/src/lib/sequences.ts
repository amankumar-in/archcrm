import { and, asc, eq, gt, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { deal, lead, leadActivity, messageTemplate, sequence, sequenceEnrollment, user, workspace, type SequenceStep } from '../db/schema/index.js';
import { startersFor } from '../routes/messages.js';
import { now } from './clock.js';
import { askedNow } from './client-money.js';
import { formatPhone } from './phone.js';
import { rupees } from './purchase-log.js';
import { fillTemplate, sendAs } from './messages.js';

/**
 * Follow-up sequences (HubSpot sequences, in an Indian design firm's channels): each step runs on its day. E-mail
 * steps send themselves; WhatsApp, call and task steps put a task on the lead owner's list with the message ready.
 * A lead leaves the sequence once the client is reached (a connected call or a meeting), the lead becomes a deal,
 * or it is closed.
 */

const DAY = 86_400_000;
const closed = ['unqualified', 'converted', 'not_now'];

export function dueAt(start: Date, step: SequenceStep | undefined): Date | null {
  if (!step) return null;
  // Day 0 runs at once; later days run at 10 am India time on that day.
  if (step.day <= 0) return start;
  const ist = new Date(start.getTime() + 330 * 60_000);
  ist.setUTCDate(ist.getUTCDate() + step.day);
  ist.setUTCHours(10, 0, 0, 0);
  return new Date(ist.getTime() - 330 * 60_000);
}

async function stopReason(e: typeof sequenceEnrollment.$inferSelect, l: typeof lead.$inferSelect): Promise<string | null> {
  if (closed.includes(l.status)) return `Lead ${l.status.replace('_', ' ')}`;
  const [d] = await db.select({ id: deal.id }).from(deal).where(and(eq(deal.leadId, l.id), isNull(deal.archivedAt)));
  if (d) return 'Moved into the pipeline';
  const [reached] = await db
    .select({ id: leadActivity.id })
    .from(leadActivity)
    .where(and(eq(leadActivity.leadId, l.id), gt(leadActivity.createdAt, e.startedAt), sql`(${leadActivity.type} = 'meeting' or (${leadActivity.type} = 'call' and ${leadActivity.outcome} in ('connected', 'call_back')))`));
  return reached ? 'Client reached' : null;
}

async function templateText(workspaceId: string, step: SequenceStep) {
  if (step.templateId) {
    const [firm] = await db.select({ type: workspace.firmType }).from(workspace).where(eq(workspace.id, workspaceId));
    const starter = startersFor(firm?.type ?? '').find((t) => t.id === step.templateId);
    if (starter) return { subject: starter.subject, body: starter.body, name: starter.name };
    const [own] = await db.select().from(messageTemplate).where(and(eq(messageTemplate.workspaceId, workspaceId), eq(messageTemplate.id, step.templateId)));
    if (own) return { subject: own.subject, body: own.body, name: own.name };
  }
  return { subject: step.subject ?? null, body: step.body ?? '', name: null };
}

const kindTitle: Record<SequenceStep['kind'], string> = { email: 'E-mail', whatsapp: 'WhatsApp', call: 'Call', task: 'Follow up with' };

/** Run one due step for one enrolment, then schedule the next. */
export async function runEnrollment(e: typeof sequenceEnrollment.$inferSelect, log?: FastifyBaseLogger) {
  const [row] = await db
    .select({ l: lead, s: sequence, w: workspace })
    .from(lead)
    .innerJoin(sequence, eq(sequence.id, e.sequenceId))
    .innerJoin(workspace, eq(workspace.id, e.workspaceId))
    .where(eq(lead.id, e.leadId));
  if (!row) return;
  const { l, s, w } = row;
  const reason = await stopReason(e, l);
  if (reason) {
    await db.update(sequenceEnrollment).set({ status: 'stopped', stopReason: reason, nextAt: null }).where(eq(sequenceEnrollment.id, e.id));
    return;
  }
  const step = s.steps[e.nextStep];
  if (!step) {
    await db.update(sequenceEnrollment).set({ status: 'finished', nextAt: null }).where(eq(sequenceEnrollment.id, e.id));
    return;
  }
  const [sender] = e.senderId ? await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, e.senderId)) : [];
  const vars = { name: l.name, first_name: l.name.split(/\s+/)[0], firm: w.name, organization: w.name, me: sender?.name, my_phone: formatPhone(w.phone), amount_due: undefined as string | undefined };
  const text = await templateText(w.id, step);
  // A payment reminder names what is really asked for now. With nothing to pay there is nothing to remind about.
  if (/\{\{\s*amount_due\s*\}\}/.test(text.body)) {
    const due = l.contactId ? (await askedNow(w.id, l.contactId)).due : 0;
    if (due > 0) vars.amount_due = rupees(due);
  }
  const nothingDue = /\{\{\s*amount_due\s*\}\}/.test(text.body) && !vars.amount_due;
  const body = fillTemplate(text.body, vars);
  const subject = fillTemplate(text.subject ?? w.name, vars) || w.name;
  try {
    if (nothingDue) {
      await db.insert(leadActivity).values({ workspaceId: w.id, leadId: l.id, type: 'note', body: `Follow-up plan “${s.name}”: payment reminder skipped, nothing is due.`, createdBy: e.senderId });
    } else if (step.kind === 'email') {
      if (l.email && sender) {
        await sendAs(sender, w.name, l.email, subject, body);
        await db.insert(leadActivity).values({ workspaceId: w.id, leadId: l.id, type: 'email', body: `${subject}\n\n${body}`, createdBy: e.senderId });
        if (l.status === 'new') await db.update(lead).set({ status: 'attempting' }).where(eq(lead.id, l.id));
      } else {
        await db.insert(leadActivity).values({ workspaceId: w.id, leadId: l.id, type: 'note', body: `Follow-up plan “${s.name}”: e-mail step skipped, no e-mail address.`, createdBy: e.senderId });
      }
    } else {
      // A person sends WhatsApps and makes calls: the step becomes a task due today, with the message ready.
      const title = `${kindTitle[step.kind]} ${l.name}${text.name ? `: ${text.name}` : ''}`.slice(0, 300);
      const assignee = l.ownerId ?? e.senderId;
      await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${w.id}`}))`);
        await tx.execute(sql`insert into task (workspace_id, number, title, notes, assigned_to, due_at, priority, status, created_by, lead_id)
          values (${w.id}, (select coalesce(max(number), 0) + 1 from task where workspace_id = ${w.id}), ${title}, ${body || null}, ${assignee}, ${now()}, 'normal', 'open', ${e.senderId}, ${l.id})`);
      });
    }
  } catch (err) {
    log?.warn({ err, enrollment: e.id }, 'Sequence step failed');
    await db.insert(leadActivity).values({ workspaceId: w.id, leadId: l.id, type: 'note', body: `Follow-up plan “${s.name}”: step ${e.nextStep + 1} could not run (${(err as Error).message}).`, createdBy: e.senderId });
  }
  const next = e.nextStep + 1;
  const nextAt = dueAt(e.startedAt, s.steps[next]);
  await db
    .update(sequenceEnrollment)
    .set(next >= s.steps.length ? { nextStep: next, status: 'finished', nextAt: null } : { nextStep: next, nextAt: nextAt && nextAt > now() ? nextAt : now() })
    .where(eq(sequenceEnrollment.id, e.id));
}

/** Run every step that is due. Steps due together for one lead run in order. */
export async function runSequences(log?: FastifyBaseLogger) {
  let ran = 0;
  for (let round = 0; round < 10; round++) {
    const due = await db.select().from(sequenceEnrollment).where(and(eq(sequenceEnrollment.status, 'active'), lte(sequenceEnrollment.nextAt, now()))).orderBy(asc(sequenceEnrollment.nextAt)).limit(200);
    if (!due.length) break;
    for (const e of due) {
      await runEnrollment(e, log);
      ran++;
    }
  }
  return ran;
}

export function startSequenceJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void runSequences(log).catch((err) => log.warn({ err }, 'Sequence job failed')), 5 * 60 * 1000);
  timer.unref();
}

export async function activeEnrollments(leadIds: string[]) {
  if (!leadIds.length) return [];
  return db
    .select({ id: sequenceEnrollment.id, leadId: sequenceEnrollment.leadId, sequenceId: sequenceEnrollment.sequenceId, name: sequence.name, status: sequenceEnrollment.status, stopReason: sequenceEnrollment.stopReason, nextStep: sequenceEnrollment.nextStep, nextAt: sequenceEnrollment.nextAt, steps: sequence.steps, startedAt: sequenceEnrollment.startedAt })
    .from(sequenceEnrollment)
    .innerJoin(sequence, eq(sequence.id, sequenceEnrollment.sequenceId))
    .where(inArray(sequenceEnrollment.leadId, leadIds))
    .orderBy(asc(sequenceEnrollment.startedAt));
}
