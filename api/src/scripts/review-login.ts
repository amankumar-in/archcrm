/**
 * Creates a login for an outside reviewer (Meta App Review) on its own demo organization, and prints the e-mail and a
 * random password once, as JSON. Redirect the output to a private file; never paste it into chat or the repo.
 *
 *   node dist/scripts/review-login.js --email reviewer@example.com --org "Demo - Kaya Interiors" > reviewer-login.json
 *
 * The user must not belong to any other organization, so this can never open a real customer's data.
 */
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { eq } from 'drizzle-orm';
import { auth } from '../auth/auth.js';
import { db, pool } from '../db/client.js';
import { membership, user, workspace } from '../db/schema/index.js';
import { createWorkspace } from '../lib/workspaces.js';

const { values } = parseArgs({ options: { email: { type: 'string' }, org: { type: 'string' }, name: { type: 'string', default: 'App Reviewer' } } });
const email = values.email?.trim().toLowerCase();
const org = values.org?.trim();
if (!email || !email.includes('@') || !org) throw new Error('--email and --org are required');
if (!org.startsWith('Demo')) throw new Error('Reviewer logins are only for organizations named "Demo ..."');

const [existing] = await db.select().from(user).where(eq(user.email, email));
if (existing) throw new Error('A user with this e-mail already exists; pick another address.');
const password = randomBytes(12).toString('base64url');
await auth.api.signUpEmail({ body: { name: values.name!, email, password } });
const [created] = await db.select().from(user).where(eq(user.email, email));
if (!created) throw new Error('Could not create the user');
const [taken] = await db.select({ id: workspace.id }).from(workspace).where(eq(workspace.name, org));
if (taken) throw new Error('An organization with this name exists; pick another name.');
const ws = await createWorkspace({ userId: created.id, name: org, firmType: 'interior_design', city: 'Pune' });
const firms = await db.select({ id: membership.workspaceId }).from(membership).where(eq(membership.userId, created.id));
console.log(JSON.stringify({ organization: ws.name, email, password, members: firms.length }));
await pool.end();
