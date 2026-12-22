/**
 * Before 23 Dec 2026, issuing an invoice for one payment step took money received for another. This gives such money back
 * to its step, where the records leave no doubt, and lists what a person has to decide. Safe to run again.
 *   node dist/scripts/repair-step-money.js            (says what it would do)
 *   node dist/scripts/repair-step-money.js --apply    (does it)
 *   ... --firm "TEST DATA - Reviewer Interiors"
 */
import { parseArgs } from 'node:util';
import { pool } from '../db/client.js';
import { repairStepMoney } from '../lib/repair-step-money.js';

const { values } = parseArgs({ options: { firm: { type: 'string' }, apply: { type: 'boolean', default: false } } });
console.log(JSON.stringify(await repairStepMoney({ firm: values.firm?.trim(), apply: values.apply }), null, 2));
await pool.end();
