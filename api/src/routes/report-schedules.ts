// Reports e-mailed on a schedule (HubSpot's report subscriptions, Zoho Analytics' e-mail schedules): pick a report,
// how often and who gets it; at 8 AM India time each person receives the headline figures and a link to the report.
import { visiblePeople } from '../lib/record-access.js';
import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { membership, reportSchedule, savedReport, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, memberContext, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { emailEnabled, sendMail } from '../lib/mail.js';
import { builderConfig, runBuilt } from '../lib/report-builder.js';
import { env } from '../env.js';
import { build, reportKeys, type ReportKey } from './reports.js';

const istDate = (d = now()) => new Date(d.getTime() + 330 * 60_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000));

/** The period a scheduled e-mail covers, ending yesterday. */
export function periodFor(frequency: 'daily' | 'weekly' | 'monthly', today: string) {
  const y = addDays(today, -1);
  if (frequency === 'daily') return { from: y, to: y };
  if (frequency === 'weekly') return { from: addDays(today, -7), to: y };
  const first = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(first, -1);
  return { from: `${lastEnd.slice(0, 7)}-01`, to: lastEnd };
}

/** Whether a schedule is due today: daily, Mondays, or the 1st, once a day from 8 AM. */
export function isDue(frequency: 'daily' | 'weekly' | 'monthly', lastSentOn: string | null, at = istDate()) {
  const today = iso(at);
  if (lastSentOn === today || at.getUTCHours() < 8) return false;
  if (frequency === 'weekly') return at.getUTCDay() === 1;
  if (frequency === 'monthly') return at.getUTCDate() === 1;
  return true;
}

const names: Record<string, string> = {
  funnel: 'Lead funnel', sources: 'Lead sources', acquisition: 'Cost per lead', forecast: 'Sales forecast', response: 'Response time',
  winloss: 'Won and lost', team: 'Team performance', visits: 'Site visits', collections: 'Collections and ageing', margin: 'Project margin',
};
const kpiNames: Record<string, string> = {
  leads: 'Leads', visitRate: 'Got a site visit', bookRate: 'Booked', bookedValue: 'Booked value', sourcesUsed: 'Sources', calls: 'Calls logged',
  visitsDone: 'Visits done', booked: 'Deals booked', medianResponse: 'Typical first response', withinHour: 'Answered within 1 hour',
  notContacted: 'Not contacted yet', winRate: 'Win rate', avgDeal: 'Average booking', daysToBook: 'Typical days to book', visitsScheduled: 'Visits planned',
  completionRate: 'Visits done (of past)', noShows: 'No-shows', received: 'Received', outstanding: 'Due by schedule', over60: 'Due by schedule, over 60 days',
  projectsOwing: 'Projects owing', creditDue: 'Credit or refund due to clients', contractValue: 'Contract value', contractBeforeGst: 'Contract value before GST',
  purchases: 'Purchases before GST', materialMargin: 'Margin after costs', marginPct: 'Margin %', costs: 'Costs before GST', weighted: 'Weighted forecast',
  commit: 'Commit', openValue: 'Open pipeline', noCloseDate: 'Open deals without a close date', spend: 'Spend', costPerLead: 'Cost per lead',
  returnOnSpend: 'Booked value per ₹1 spent',
};
const fmt = (v: number | null, f: string) => {
  if (v == null) return '—';
  if (f === 'inr') return `₹${Math.round(v).toLocaleString('en-IN')}`;
  if (f === 'pct') return `${v}%`;
  if (f === 'minutes') return v < 60 ? `${v} min` : `${Math.round((v / 60) * 10) / 10} h`;
  if (f === 'days') return `${v} days`;
  return v.toLocaleString('en-IN');
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The report's headline figures for the period, as the person who set up the schedule sees them. */
async function snapshot(ctx: WorkspaceContext, reportKey: string, period: { from: string; to: string }) {
  if (reportKey.startsWith('custom:')) {
    const [row] = await db.select().from(savedReport).where(and(eq(savedReport.id, reportKey.slice(7)), eq(savedReport.workspaceId, ctx.workspace.id)));
    if (!row) return null;
    const r = await runBuilt(ctx, builderConfig.parse(row.config), { ...period, owners: visiblePeople(ctx) ?? undefined });
    const lines = [
      ...r.kpis.map((k) => ({ label: k.label, value: fmt(k.value, k.format) })),
      ...r.rows.slice(0, 10).map((x) => ({ label: String(x.group), value: fmt(Number(x.value), r.columns[1]!.format) })),
    ];
    return { name: row.name, lines, link: `/app/reports?custom=${row.id}` };
  }
  const key = reportKey as ReportKey;
  const days = Math.round((Date.parse(period.to) - Date.parse(period.from)) / 86_400_000) + 1;
  const prevTo = addDays(period.from, -1);
  const q = { ...period, owners: visiblePeople(ctx) ?? undefined, ws: ctx.workspace.id };
  const r = await build(key, ctx, q, { ...q, from: addDays(prevTo, -(days - 1)), to: prevTo });
  const lines = r.kpis.map((k) => {
    const change = k.prev != null && k.value != null && k.prev !== 0 ? Math.round(((k.value - k.prev) / Math.abs(k.prev)) * 100) : null;
    return { label: kpiNames[k.key] ?? k.key, value: `${fmt(k.value, k.format)}${change != null ? ` (${change > 0 ? '+' : ''}${change}% on the period before)` : ''}` };
  });
  return { name: names[key] ?? key, lines, link: `/app/reports?report=${key}&range=custom&from=${period.from}&to=${period.to}` };
}

/** Send one schedule now: one e-mail to each recipient who is still an active member. */
export async function sendSchedule(s: typeof reportSchedule.$inferSelect, today = iso(istDate())) {
  const ctx = await memberContext(s.createdBy, s.workspaceId);
  if (!ctx || !ctx.permissions.has('reports.view')) return 0;
  const period = periodFor(s.frequency, today);
  const snap = await snapshot(ctx, s.reportKey, period).catch(() => null);
  if (!snap) return 0;
  const people = s.recipients.length
    ? await db
        .select({ email: user.email, name: user.name })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .where(and(eq(membership.workspaceId, s.workspaceId), eq(membership.status, 'active'), inArray(membership.userId, s.recipients)))
    : [];
  const url = `${env.WEB_ORIGINS[0] ?? ''}${snap.link}`;
  const span = period.from === period.to ? day(period.from) : `${day(period.from)} to ${day(period.to)}`;
  const subject = `${snap.name}: ${span}`;
  const text = `${snap.name}, ${span}\n\n${snap.lines.map((l) => `${l.label}: ${l.value}`).join('\n')}\n\nOpen the report: ${url}\n\n${ctx.workspace.name} · ArchCRM`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#172B4D;max-width:560px">
<p style="font-size:18px;font-weight:bold;margin:0">${esc(snap.name)}</p><p style="color:#44546F;margin:4px 0 16px">${esc(span)} · ${esc(ctx.workspace.name)}</p>
<table style="border-collapse:collapse;width:100%">${snap.lines.map((l) => `<tr><td style="padding:6px 0;border-bottom:1px solid #DCDFE4">${esc(l.label)}</td><td style="padding:6px 0;border-bottom:1px solid #DCDFE4;text-align:right;font-weight:bold">${esc(l.value)}</td></tr>`).join('')}</table>
<p><a href="${esc(url)}" style="display:inline-block;margin-top:16px;padding:10px 16px;background:#0C66E4;color:#ffffff;text-decoration:none;border-radius:4px">Open the report</a></p>
<p style="font-size:13px;color:#44546F">You get this ${s.frequency === 'daily' ? 'every morning' : s.frequency === 'weekly' ? 'every Monday' : 'on the 1st of each month'} because it was scheduled in ArchCRM Reports.</p></div>`;
  let sent = 0;
  for (const p of people) {
    await sendMail({ to: p.email, subject, text, html });
    sent++;
  }
  await db.update(reportSchedule).set({ lastSentOn: today }).where(eq(reportSchedule.id, s.id));
  return sent;
}

export async function sendDueSchedules(log?: FastifyBaseLogger, at = istDate()) {
  if (!emailEnabled()) return 0;
  const all = await db.select().from(reportSchedule);
  let n = 0;
  for (const s of all) {
    if (!isDue(s.frequency, s.lastSentOn, at)) continue;
    try {
      n += await sendSchedule(s, iso(at));
    } catch (err) {
      log?.warn({ err, schedule: s.id }, 'Scheduled report failed');
    }
  }
  return n;
}

export function startReportScheduleJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void sendDueSchedules(log).catch((err) => log.warn({ err }, 'Report schedule job failed')), 30 * 60 * 1000);
  timer.unref();
}

const body = z.object({
  reportKey: z.string().refine((k) => (reportKeys as readonly string[]).includes(k) || /^custom:[0-9a-f-]{36}$/.test(k), 'Choose a report.'),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  recipients: z.array(z.string()).min(1, 'Choose who gets it.').max(50),
});

export async function reportScheduleRoutes(app: FastifyInstance) {
  app.get('/api/report-schedules', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const { report } = z.object({ report: z.string().optional() }).parse(request.query);
    const rows = await db
      .select({ s: reportSchedule, byName: user.name })
      .from(reportSchedule)
      .leftJoin(user, eq(user.id, reportSchedule.createdBy))
      .where(and(eq(reportSchedule.workspaceId, ctx.workspace.id), report ? eq(reportSchedule.reportKey, report) : undefined));
    return { schedules: rows.map((r) => ({ ...r.s, byName: r.byName })), emailReady: emailEnabled() };
  });

  app.post('/api/report-schedules', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const b = body.parse(request.body);
    if (b.reportKey === 'margin' || b.reportKey === 'collections' || b.reportKey === 'acquisition') {
      if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see this report.');
    }
    const active = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active'), inArray(membership.userId, b.recipients)));
    if (active.length !== new Set(b.recipients).size) throw badRequest('Choose people in your organization.');
    const [row] = await db.insert(reportSchedule).values({ workspaceId: ctx.workspace.id, reportKey: b.reportKey, frequency: b.frequency, recipients: [...new Set(b.recipients)], createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ schedule: row });
  });

  /** Send it now, to check how it looks (Zoho's Send now). */
  app.post<{ Params: { id: string } }>('/api/report-schedules/:id/send', async (request) => {
    const ctx = await requireMember(request);
    const [s] = await db.select().from(reportSchedule).where(and(eq(reportSchedule.id, z.uuid().parse(request.params.id)), eq(reportSchedule.workspaceId, ctx.workspace.id)));
    if (!s) throw notFound('Schedule');
    if (!emailEnabled()) throw badRequest('E-mail is not set up for ArchCRM yet.');
    const sent = await sendSchedule({ ...s, lastSentOn: s.lastSentOn }, iso(istDate()));
    // Sending now doesn't skip today's scheduled one.
    await db.update(reportSchedule).set({ lastSentOn: s.lastSentOn }).where(eq(reportSchedule.id, s.id));
    return { sent };
  });

  app.delete<{ Params: { id: string } }>('/api/report-schedules/:id', async (request) => {
    const ctx = await requireMember(request);
    const [s] = await db.select().from(reportSchedule).where(and(eq(reportSchedule.id, z.uuid().parse(request.params.id)), eq(reportSchedule.workspaceId, ctx.workspace.id)));
    if (!s) throw notFound('Schedule');
    if (s.createdBy !== ctx.user.id && ctx.role.key !== 'owner') throw forbidden('Only the person who set this up, or an owner, can stop it.');
    await db.delete(reportSchedule).where(eq(reportSchedule.id, s.id));
    return { ok: true };
  });
}
