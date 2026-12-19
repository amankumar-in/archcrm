/**
 * Creates a platform admin, or resets the password of an existing one, and prints the
 * generated password once. Run inside the API container:
 *
 *   node dist/scripts/create-platform-admin.js --email you@example.com --name "Your Name"
 */
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { platformAdmin, platformSession } from '../db/schema/index.js';
import { hashPassword } from '../lib/password.js';

const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string', default: 'Platform admin' } } });
const email = values.email?.trim().toLowerCase();
if (!email || !email.includes('@')) throw new Error('--email is required');

const password = randomBytes(15).toString('base64url');
const passwordHash = await hashPassword(password);
const [existing] = await db.select().from(platformAdmin).where(eq(platformAdmin.email, email));
if (existing) {
  await db.update(platformAdmin).set({ passwordHash }).where(eq(platformAdmin.id, existing.id));
  await db.delete(platformSession).where(eq(platformSession.adminId, existing.id));
} else {
  await db.insert(platformAdmin).values({ email, name: values.name!, passwordHash });
}
console.log(JSON.stringify({ email, password, action: existing ? 'password reset' : 'created' }));
await pool.end();
