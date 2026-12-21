/**
 * Work out every invoice's and bill's status and paid amount again from its payments (safe to repeat).
 *   node dist/scripts/recompute-money.js
 */
import { pool } from '../db/client.js';
import { recomputeMoney } from '../lib/recompute.js';

console.log(JSON.stringify(await recomputeMoney()));
await pool.end();
