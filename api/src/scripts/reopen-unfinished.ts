/**
 * Test firms only: projects marked Completed while none of their stages is done (made before completion checked the
 * schedule) go back to In progress, so their progress and money read correctly.
 *   node dist/scripts/reopen-unfinished.js --firm "TEST DATA - Reviewer Interiors"
 */
import { parseArgs } from 'node:util';
import { and, eq, sql } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { project, workspace } from '../db/schema/index.js';

const { values } = parseArgs({ options: { firm: { type: 'string' } } });
const firmName = values.firm?.trim();
if (!firmName?.startsWith('TEST DATA')) throw new Error('Pass --firm "TEST DATA ..."; repairs only run on test firms.');
const [firm] = await db.select().from(workspace).where(eq(workspace.name, firmName));
if (!firm) throw new Error(`No firm named ${firmName}`);
const rows = await db
  .update(project)
  .set({ status: 'in_progress', completedOn: null })
  .where(
    and(
      eq(project.workspaceId, firm.id),
      eq(project.status, 'completed'),
      sql`exists (select 1 from project_stage s where s.project_id = "project"."id")`,
      sql`not exists (select 1 from project_stage s where s.project_id = "project"."id" and s.status = 'done')`,
    ),
  )
  .returning({ number: project.number, name: project.name });
console.log(JSON.stringify({ reopened: rows.map((r) => `P-${String(r.number).padStart(4, '0')} ${r.name}`) }));
await pool.end();
