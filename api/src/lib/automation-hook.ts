// A message from another system that starts an automation (HubSpot's "When a webhook is received", Zapier's Catch Hook).
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { automation, automationRun } from '../db/schema/index.js';
import { inBackground, mayRun, startRun } from './automation.js';
import { recordBy } from './automation-client.js';
import { now } from './clock.js';
import { holds } from './conditions.js';
import { rowOf } from './validation.js';

/** The message as a flat list: {"client":{"phone":"98…"}} becomes client.phone. Kept short on purpose. */
export function hookFields(body: unknown): Record<string, string> {
  const out: Array<[string, string]> = [];
  const walk = (v: unknown, path: string, depth: number) => {
    if (out.length >= 60) return;
    if (v && typeof v === 'object') {
      if (depth < 5) for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k, depth + 1);
    } else if (path && path.length <= 200 && !/[{}]/.test(path) && v != null && v !== '') out.push([path, String(v).slice(0, 1000)]);
  };
  walk(body, '', 0);
  return Object.fromEntries(out);
}

/** Keeps the message to show while setting up, then starts the automation if it is on and a record matches. */
export async function receiveHook(a: typeof automation.$inferSelect, fields: Record<string, string>) {
  await db.update(automation).set({ lastHook: { at: now().toISOString(), fields }, updatedAt: a.updatedAt }).where(eq(automation.id, a.id));
  const t = a.trigger;
  if (!a.enabled || t.type !== 'webhook' || !t.field) return;
  inBackground(
    (async () => {
      if (!(await mayRun(a.workspaceId))) return;
      const value = fields[t.field];
      const id = value ? await recordBy(a.workspaceId, a.object, t.by, value) : null;
      const record = id ? await rowOf(a.object, id) : null;
      if (!record) {
        await db.insert(automationRun).values({ automationId: a.id, status: 'skipped', log: [value ? 'No record matches this message.' : `The message had no “${t.field}”.`] });
        return;
      }
      if (a.conditions.every((c) => holds(c, record))) await startRun(a, record, { message: fields });
    })(),
  );
}
