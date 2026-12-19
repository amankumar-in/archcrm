/**
 * One-time data fix: rows written while the server clock ran fast have server-made timestamps
 * that are too late. Such rows have a created_at in the future (by real time), which is how they
 * are found: rows with created_at after --skewed-after (default: the real time now). This moves
 * their server-written timestamps back by the given minutes. Times people typed in (follow-ups,
 * due dates, visit times) are correct and are not touched.
 *
 *   node dist/scripts/fix-clock-skew.js --minutes 330 [--skewed-after 2026-12-19T16:05:00Z] [--apply]
 *
 * Without --apply it only reports what it would change. Reversible by running with a negative --minutes.
 */
import { parseArgs } from 'node:util';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { now, syncClock } from '../lib/clock.js';

const { values } = parseArgs({ options: { minutes: { type: 'string' }, 'skewed-after': { type: 'string' }, apply: { type: 'boolean', default: false } } });
const minutes = Number(values.minutes);
await syncClock();
const after = values['skewed-after'] ? new Date(values['skewed-after']) : now();
if (!Number.isFinite(minutes) || !minutes || Number.isNaN(after.getTime())) throw new Error('--minutes is required');
console.log(`Real time now ${now().toISOString()}; fixing rows created after ${after.toISOString()}`);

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
    const where = sql`created_at > ${after.toISOString()}::timestamptz`;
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
