import { API_URL } from '../config';
import { persister } from './offline';
import { dropSince } from './outbox';
import { inSupport, SUPPORT_KEY } from './support-flag';

/**
 * A support session in this browser: ArchCRM staff signed in as one member of a firm (docs/research/support-login.md).
 * What this browser remembered before is set aside and put back afterwards, so nothing of the firm stays here.
 */
interface Kept { adminUrl: string | null; userId: string; since: number; before: Record<string, string> }
export const SUPPORT_PATH = '/app/support';

const post = (path: string, json?: unknown) =>
  fetch(`${API_URL}${path}`, { method: 'POST', credentials: 'include', ...(json ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) } : {}) });

/** Uses the one-time link and opens the firm. Rejects with the reason when the link no longer works. */
export async function startSupport(token: string): Promise<void> {
  const res = await post('/api/platform/support/start', { token });
  const body = (await res.json().catch(() => null)) as { workspaceId: string; userId: string; adminUrl: string | null; message?: string } | null;
  if (!res.ok || !body) throw new Error(body?.message);
  // A second session straight after the first keeps what was here before either of them.
  if (inSupport()) await tidy();
  const kept: Kept = { adminUrl: body.adminUrl, userId: body.userId, since: Date.now(), before: { ...localStorage } };
  for (const key of Object.keys(localStorage)) if (!/theme|color|language/i.test(key)) localStorage.removeItem(key);
  localStorage.setItem('archcrm.workspaceId', body.workspaceId);
  localStorage.setItem(SUPPORT_KEY, JSON.stringify(kept));
  window.location.replace('/app');
}

/** Ends the session on the server and leaves the browser as it was. Returns the firm's page in the admin app. */
export async function endSupport(): Promise<string | null> {
  await post('/api/support/end').catch(() => undefined);
  return tidy();
}

async function tidy(): Promise<string | null> {
  const saved = localStorage.getItem(SUPPORT_KEY);
  if (!saved) return null;
  const kept = JSON.parse(saved) as Kept;
  await dropSince(kept.userId, kept.since).catch(() => undefined);
  for (const key of Object.keys(localStorage)) localStorage.removeItem(key);
  for (const [key, value] of Object.entries(kept.before)) localStorage.setItem(key, value);
  await Promise.resolve(persister.removeClient()).catch(() => undefined);
  return kept.adminUrl;
}

/** The session is over: show that, once, instead of errors on the page that was open. */
export function supportOver() {
  if (window.location.pathname !== SUPPORT_PATH) window.location.replace(SUPPORT_PATH);
}
