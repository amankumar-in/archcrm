/**
 * Creates (if needed) a test firm and its owner, then prints a one-time login link
 * valid for 30 minutes. Only firms whose name starts with "TEST DATA" are allowed.
 *
 *   node dist/scripts/test-login.js --firm "TEST DATA - Reviewer Interiors" --email test.reviewer.owner@example.com --name "Test Reviewer"
 *
 * Run it inside the API container. The owner's password is random and never shown.
 */
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { auth, testLoginLinks } from '../auth/auth.js';
import { db, pool } from '../db/client.js';
import { membership, role, user, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { createWorkspace } from '../lib/workspaces.js';

const { values } = parseArgs({
  options: {
    firm: { type: 'string' },
    email: { type: 'string' },
    /** Defaults to a name from the address (test.reviewer.supervisor@… → Test Supervisor), so two test users never share a name. */
    name: { type: 'string' },
    redirect: { type: 'string' },
    /** Add the user to an existing test firm with this role key (for example site_supervisor). */
    role: { type: 'string' },
  },
});

const firmName = values.firm?.trim();
const email = values.email?.trim().toLowerCase();
if (!firmName || !email) throw new Error('--firm and --email are required');
if (!firmName.startsWith('TEST DATA')) throw new Error('Login links are only for firms named "TEST DATA ..."');

function defaultName(address: string) {
  const last = address.split('@')[0]!.split(/[._-]/).filter(Boolean).pop() ?? 'user';
  return `Test ${last.charAt(0).toUpperCase()}${last.slice(1)}`;
}

let [existing] = await db.select().from(user).where(eq(user.email, email));
if (!existing) {
  await auth.api.signUpEmail({ body: { name: values.name ?? defaultName(email), email, password: randomBytes(24).toString('base64url') } });
  [existing] = await db.select().from(user).where(eq(user.email, email));
}
if (!existing) throw new Error('Could not create the user');

// The user must belong only to test firms, so a link can never open a real firm.
const firms = await db
  .select({ id: workspace.id, name: workspace.name })
  .from(membership)
  .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
  .where(eq(membership.userId, existing.id));
if (firms.some((f) => !f.name.startsWith('TEST DATA'))) throw new Error('This user belongs to a real firm; refusing.');

let firm = firms.find((f) => f.name === firmName);
if (!firm) {
  const [sameName] = await db.select().from(workspace).where(eq(workspace.name, firmName));
  if (sameName) {
    const [m] = await db.select().from(membership).where(and(eq(membership.workspaceId, sameName.id), eq(membership.userId, existing.id)));
    if (!m) {
      if (!values.role) throw new Error('A firm with this name exists and this user is not in it. Pass --role to add them.');
      const [r] = await db.select().from(role).where(and(eq(role.workspaceId, sameName.id), eq(role.key, values.role)));
      if (!r) throw new Error(`No role "${values.role}" in this firm.`);
      await db.insert(membership).values({ workspaceId: sameName.id, userId: existing.id, roleId: r.id, status: 'active' });
    }
    firm = sameName;
  } else {
    firm = await createWorkspace({ userId: existing.id, name: firmName, firmType: 'interior_design', city: 'Pune' });
  }
}

const webOrigin = env.WEB_ORIGINS[0]!;
let link = '';
testLoginLinks.capture = (url) => {
  link = url;
};
await auth.api.signInMagicLink({
  body: { email, callbackURL: values.redirect ?? `${webOrigin}/app`, errorCallbackURL: `${webOrigin}/login` },
  headers: new Headers({ origin: webOrigin }),
});
testLoginLinks.capture = null;

console.log(JSON.stringify({ firm: firm.name, email, link, expiresInMinutes: 30 }));
await pool.end();
