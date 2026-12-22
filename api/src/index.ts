import { buildApp } from './app.js';
import { pool } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { env } from './env.js';

import { startClockSync } from './lib/clock.js';
import { startGoogleCalendarJob } from './lib/google-calendar.js';
import { startSequenceJob } from './lib/sequences.js';
import { startCampaignJob } from './lib/campaigns.js';
import { startConversionsJob } from './lib/ad-conversions.js';
import { startLeadSlaJob } from './lib/lead-sla.js';
import { startGmailJob } from './lib/gmail.js';
import { startReminderJob } from './lib/payment-reminders.js';
import { startRecurringExpenseJob } from './routes/purchase-pay.js';
import { startIndiaMartJob } from './lib/indiamart.js';
import { startReengageJob } from './lib/reengage.js';
import { startSignJob } from './routes/esign.js';
import { startReportScheduleJob } from './routes/report-schedules.js';
import { startTaskReminderJob } from './lib/task-reminders.js';
import { fillMissingSizes } from './lib/storage.js';
import { startClientReminderJob } from './lib/client-reminders.js';
import { startRecurringInvoiceJob } from './routes/invoices-more.js';
import { startSupportJob } from './lib/support.js';
import { startAutomationJob } from './lib/automation-schedule.js';
import { startSentChangeJob } from './lib/sent-changes.js';

await runMigrations();

const app = await buildApp({
  logger: true,
});

startClockSync(app.log);
if (!env.DISABLE_JOBS) startIndiaMartJob(app.log);
if (!env.DISABLE_JOBS) startReengageJob(app.log);
if (!env.DISABLE_JOBS) startRecurringInvoiceJob(app.log);
if (!env.DISABLE_JOBS) startGoogleCalendarJob(app.log);
if (!env.DISABLE_JOBS) startSequenceJob(app.log);
if (!env.DISABLE_JOBS) startCampaignJob(app.log);
if (!env.DISABLE_JOBS) startConversionsJob(app.log);
if (!env.DISABLE_JOBS) startLeadSlaJob(app.log);
if (!env.DISABLE_JOBS) startGmailJob(app.log);
if (!env.DISABLE_JOBS) startReminderJob(app.log);
if (!env.DISABLE_JOBS) startReportScheduleJob(app.log);
if (!env.DISABLE_JOBS) startTaskReminderJob(app.log);
if (!env.DISABLE_JOBS) startClientReminderJob(app.log);
if (!env.DISABLE_JOBS) void fillMissingSizes().catch((err) => app.log.warn({ err }, 'File sizes not filled in'));
if (!env.DISABLE_JOBS) startRecurringExpenseJob(app.log);
if (!env.DISABLE_JOBS) startSignJob(app.log);
if (!env.DISABLE_JOBS) startSupportJob(app.log);
if (!env.DISABLE_JOBS) startSentChangeJob(app.log);
if (!env.DISABLE_JOBS) startAutomationJob(app.log);

const shutdown = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
