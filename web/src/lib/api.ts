import { labels } from '../labels';
import { toast } from '../components/Toast';
import { queueable } from './offline';
import { otherChange, putOnPhone, signedInAs } from './outbox';
import { API_URL } from '../config';
import { saved } from './saved';
import { forgetUnsaved, keepUnsaved, stored, unsavedIn } from './unsaved';

const WORKSPACE_KEY = 'archcrm.workspaceId';

export const activeWorkspace = {
  get: () => localStorage.getItem(WORKSPACE_KEY),
  set: (id: string) => localStorage.setItem(WORKSPACE_KEY, id),
  clear: () => localStorage.removeItem(WORKSPACE_KEY),
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields: Array<{ path: string; message: string }> = [],
    public readonly body: unknown = null,
  ) {
    super(message);
  }
}

/** Confirmations for saved changes, by method and path. Paths not listed (drags, checklists) stay quiet. */
const SAVED = (): Array<[string, RegExp, string]> => [
  ['POST', /^\/api\/leads$/, labels.saved.leadAdded],
  ['PATCH', /^\/api\/leads\/[^/]+$/, labels.saved.leadUpdated],
  ['PUT', /^\/api\/leads\/[^/]+$/, labels.saved.leadSaved],
  ['DELETE', /^\/api\/leads\/[^/]+$/, labels.saved.leadDeleted],
  ['POST', /^\/api\/leads\/[^/]+\/activities$/, labels.saved.activityLogged],
  ['POST', /^\/api\/leads\/[^/]+\/convert$/, labels.saved.dealCreated],
  ['POST', /^\/api\/deals$/, labels.saved.dealCreated],
  ['PATCH', /^\/api\/deals\/[^/]+$/, labels.saved.dealUpdated],
  ['DELETE', /^\/api\/deals\/[^/]+$/, labels.saved.dealDeleted],
  ['POST', /^\/api\/contacts$/, labels.saved.contactAdded],
  ['PUT', /^\/api\/contacts\/[^/]+$/, labels.saved.contactSaved],
  ['PATCH', /^\/api\/contacts\/[^/]+$/, labels.saved.contactSaved],
  ['DELETE', /^\/api\/contacts\/[^/]+$/, labels.saved.contactDeleted],
  ['POST', /^\/api\/projects$/, labels.saved.projectCreated],
  ['PUT', /^\/api\/projects\/[^/]+$/, labels.saved.projectSaved],
  ['POST', /^\/api\/projects\/[^/]+\/reports$/, labels.saved.siteReportSaved],
  ['POST', /^\/api\/projects\/[^/]+\/payments$/, labels.saved.paymentRecorded],
  ['POST', /^\/api\/tasks$/, labels.saved.taskCreated],
  ['DELETE', /^\/api\/tasks\/[^/]+$/, labels.saved.taskDeleted],
  ['POST', /^\/api\/site-visits$/, labels.saved.siteVisitScheduled],
  ['POST', /^\/api\/quotations\/[^/]+\/status$/, labels.saved.quotationUpdated],
  ['PUT', /^\/api\/quotations\/[^/]+$/, labels.saved.draftSaved],
  ['POST', /^\/api\/invoices\/[^/]+\/issue$/, labels.saved.invoiceIssued],
  ['POST', /^\/api\/invoices\/[^/]+\/payments$/, labels.saved.paymentRecorded],
  ['PUT', /^\/api\/invoices\/[^/]+$/, labels.saved.draftSaved],
  ['PUT', /^\/api\/purchase-orders\/[^/]+$/, labels.saved.orderSaved],
];

const storing = new Map<string, Promise<unknown>>();
/** What was shown for papers that are only open, by address. */
const shown = new Map<string, Promise<unknown>>();

/**
 * Opens a new paper without storing it and gives the id its page has. When there already is one being drafted (a credit
 * note for the same invoice), that one's id comes back instead. What is wrong is thrown, as from any other request.
 */
export async function openUnsaved(of: 'quotations' | 'invoices' | 'purchase-orders', url: string, json?: unknown): Promise<string> {
  const id = crypto.randomUUID();
  const seen = await api<{ existing?: string }>('/api/unsaved', { method: 'POST', json: { id, url, json, get: `/api/${of}/${id}` } });
  if (seen.existing) return seen.existing;
  keepUnsaved(id, { url, json });
  return id;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown; quiet?: boolean } = {}): Promise<T> {
  // A paper that is only open: reading it asks the server to show it; the first change stores it.
  const open = path === '/api/unsaved' ? null : unsavedIn(path);
  if (open) {
    const { id, made } = open;
    const how = (init.method ?? 'GET').toUpperCase();
    if (how === 'GET') {
      // The same answer each time it is asked: the server would make its lines anew, and the page would start over under
      // whoever is typing.
      const same = shown.get(path) ?? api<T>('/api/unsaved', { method: 'POST', json: { id, ...made, get: path } });
      shown.set(path, same);
      return same.catch((e: unknown) => {
        shown.delete(path);
        throw e;
      }) as Promise<T>;
    }
    if (how === 'DELETE' && path.split('?')[0]!.endsWith(id)) {
      forgetUnsaved(id);
      return { removed: true } as T;
    }
    const wait = storing.get(id) ?? fetchApi(`${made.url}?newId=${id}`, { method: 'POST', json: made.json ?? {}, quiet: true });
    storing.set(id, wait);
    try {
      await wait;
      forgetUnsaved(id);
      for (const p of [...shown.keys()]) if (p.includes(id)) shown.delete(p);
      stored(id);
    } finally {
      storing.delete(id);
    }
  }
  return fetchApi<T>(path, init);
}

async function fetchApi<T>(path: string, init: RequestInit & { json?: unknown; quiet?: boolean } = {}): Promise<T> {
  const { json, headers, quiet, ...rest } = init;
  const workspaceId = activeWorkspace.get();
  const method0 = (rest.method ?? 'GET').toUpperCase();
  // No signal: a site note, checklist or task update waits on the phone and sends when the signal is back.
  // Its number goes with the first try too: if only the answer is lost, sending it again saves nothing twice.
  const parkable = queueable(method0, path);
  const changeId = parkable ? crypto.randomUUID() : null;
  const madeBy = signedInAs();
  const park = async () => {
    await putOnPhone(otherChange(method0 as 'POST', path, json as Record<string, unknown> | undefined), { id: changeId! });
    toast(labels.offline.queued, { kind: 'info' });
    return { queued: true } as T;
  };
  if (!navigator.onLine && parkable) return park();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
      ...(changeId ? { 'x-change-id': changeId, ...(madeBy ? { 'x-change-user': madeBy } : {}) } : {}),
      ...headers,
    },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
  } catch (e) {
    if (e instanceof TypeError && parkable) return park();
    throw e;
  }

  if (response.status === 204) {
    const gone = SAVED().find(([m, re]) => m === (rest.method ?? '').toUpperCase() && re.test(path.split('?')[0]!));
    if (gone) toast(gone[2]);
    return undefined as T;
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (body?.code === 'support_ended') window.location.replace('/app/support');
    throw new ApiError(
      response.status,
      body?.code ?? 'error',
      body?.message ?? 'Something went wrong. Please try again.',
      body?.fields ?? [],
      body,
    );
  }
  // The change waits for someone's approval: say who has it, wherever the change was made.
  if (response.status === 202 && body?.held) {
    toast(body.held, { kind: 'info' });
    return body as T;
  }
  const method = (rest.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && path !== '/api/unsaved') saved();
  const word = SAVED().find(([m, re]) => m === method && re.test(path.split('?')[0]!));
  // Autosave passes quiet: a toast on every keystroke pause would be noise.
  if (word && !quiet) toast(word[2]);
  return body as T;
}
