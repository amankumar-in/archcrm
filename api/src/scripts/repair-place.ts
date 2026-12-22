/**
 * Before 23 Dec 2026 a quotation or draft invoice could be given the organization's own state as place of supply when its
 * site is in another. This corrects drafts whose site address says its state, and lists what a person has to decide:
 * papers already sent, and drafts whose address does not say. Safe to run again.
 *   node dist/scripts/repair-place.js            (says what it would do)
 *   node dist/scripts/repair-place.js --apply    (does it)
 *   ... --firm "TEST DATA - Reviewer Interiors"
 */
import { parseArgs } from 'node:util';
import { pool } from '../db/client.js';
import { repairPlace } from '../lib/repair-place.js';

const { values } = parseArgs({ options: { firm: { type: 'string' }, apply: { type: 'boolean', default: false } } });
console.log(JSON.stringify(await repairPlace({ firm: values.firm?.trim(), apply: values.apply }), null, 2));
await pool.end();
