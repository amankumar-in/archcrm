/**
 * Run the booking set-up (stages, payment plan from the quotation's terms, budget, trade tasks) on a project that was
 * started before every path ran it. Each part is skipped when the project already has it.
 *   node dist/scripts/setup-project.js --firm "TEST DATA - Reviewer Interiors" --number 3
 */
import { parseArgs } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { project, workspace } from '../db/schema/index.js';
import { setupFromQuote } from '../routes/project-tools.js';

const { values } = parseArgs({ options: { firm: { type: 'string' }, number: { type: 'string' } } });
const firmName = values.firm?.trim();
if (!firmName?.startsWith('TEST DATA')) throw new Error('Pass --firm "TEST DATA ..."; repairs only run on test firms.');
const [firm] = await db.select().from(workspace).where(eq(workspace.name, firmName));
if (!firm) throw new Error(`No firm named ${firmName}`);
const [p] = await db
  .select()
  .from(project)
  .where(and(eq(project.workspaceId, firm.id), eq(project.number, Number(values.number))));
if (!p) throw new Error(`No project P-${String(values.number).padStart(4, '0')} in ${firmName}`);
const result = await setupFromQuote(p, p.createdBy ?? p.managerId);
console.log(JSON.stringify({ project: p.name, ...result }));
await pool.end();
