/**
 * One-off after the payments fix: money received on a project before it was applied automatically now settles the
 * project's open tax invoices (oldest first), as recording it today would. Safe to run again.
 *   node dist/scripts/apply-project-credits.js            (every firm)
 *   node dist/scripts/apply-project-credits.js --firm "TEST DATA - Reviewer Interiors"
 */
import { parseArgs } from 'node:util';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { applyProjectCredits } from '../routes/invoices.js';

const { values } = parseArgs({ options: { firm: { type: 'string' } } });
const firm = values.firm?.trim();
const rows = (
  await db.execute(sql`select distinct p.id, p.name from project p join project_payment pp on pp.project_id = p.id join workspace w on w.id = p.workspace_id
    where pp.invoice_id is null ${firm ? sql`and w.name = ${firm}` : sql``}
      and exists (select 1 from invoice i where i.project_id = p.id and i.kind = 'tax' and i.status in ('issued', 'partly_paid'))`)
).rows as Array<{ id: string; name: string }>;
const done: Array<{ project: string; applied: number }> = [];
for (const r of rows) {
  const applied = await applyProjectCredits(r.id);
  if (applied) done.push({ project: r.name, applied });
}
console.log(JSON.stringify({ projects: done }));
await pool.end();
