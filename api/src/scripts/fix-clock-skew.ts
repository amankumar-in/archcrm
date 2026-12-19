/**
 * One-time data fix: rows written while the server clock ran fast have server-made timestamps
 * that are too late. This moves those timestamps back by the given minutes, for rows created
 * before --before (the time the clock correction went live). Times people typed in (follow-ups,
 * due dates, visit times) are correct and are not touched.
 *
 *   node dist/scripts/fix-clock-skew.js --minutes 330 --before 2026-12-19T16:20:00Z [--apply]
 *
 * Without --apply it only reports what it would change. Reversible by running with a negative --minutes.
 */
import { parseArgs } from 'node:util';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/client.js';

const { values } = parseArgs({ options: { minutes: { type: 'string' }, before: { type: 'string' }, apply: { type: 'boolean', default: false } } });
const minutes = Number(values.minutes);
const before = values.before ? new Date(values.before) : null;
if (!Number.isFinite(minutes) || !minutes || !before || Number.isNaN(before.getTime())) throw new Error('--minutes and --before are required');

// table -> server-written timestamp columns. created_at decides which rows are affected.
const targets: Record<string, string[]> = {
  user: ['created_at', 'updated_at'],
  session: ['created_at', 'updated_at', 'expires_at'],
  account: ['created_at', 'updated_at'],
  verification: ['created_at', 'updated_at', 'expires_at'],
  workspace: ['created_at', 'updated_at'],
  role: ['created_at', 'updated_at'],
  membership: ['created_at', 'updated_at'],
  invitation: ['created_at', 'expires_at', 'accepted_at', 'revoked_at'],
  lead: ['created_at', 'updated_at'],
  lead_activity: ['created_at'],
  pipeline: ['created_at'],
  deal: ['created_at', 'updated_at', 'closed_at', 'stage_changed_at'],
  deal_activity: ['created_at'],
  site_visit: ['created_at', 'updated_at', 'check_in_at', 'check_out_at'],
  site_room: ['created_at'],
  site_media: ['created_at'],
  task: ['created_at', 'updated_at', 'completed_at'],
  site_enquiry: ['created_at'],
  platform_admin: ['created_at', 'last_login_at'],
  platform_session: ['created_at', 'expires_at'],
};

const interval = `${minutes} minutes`;
await db.transaction(async (tx) => {
  for (const [table, columns] of Object.entries(targets)) {
    const where = sql`created_at < ${before.toISOString()}::timestamptz`;
    const rows = (await tx.execute(sql`select count(*)::int as count from ${sql.identifier(table)} where ${where}`)).rows as Array<{ count: number }>;
    const count = rows[0]?.count ?? 0;
    if (!count) continue;
    if (values.apply) {
      const sets = sql.join(
        columns.map((c) => sql`${sql.identifier(c)} = ${sql.identifier(c)} - ${interval}::interval`),
        sql`, `,
      );
      await tx.execute(sql`update ${sql.identifier(table)} set ${sets} where ${where}`);
    }
    console.log(`${values.apply ? 'shifted' : 'would shift'} ${count} rows in ${table} (${columns.join(', ')}) by -${interval}`);
  }
});
await pool.end();
