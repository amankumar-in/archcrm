import { labels } from '../labels';
import { toast } from '../components/Toast';
import { enqueue, queueable, replayOutbox } from './offline';
import { API_URL } from '../config';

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

export async function api<T>(path: string, init: RequestInit & { json?: unknown; quiet?: boolean } = {}): Promise<T> {
  const { json, headers, quiet, ...rest } = init;
  const workspaceId = activeWorkspace.get();
  const method0 = (rest.method ?? 'GET').toUpperCase();
  // No signal: a site note, checklist or task update waits on the phone and sends when the signal is back.
  const park = async () => {
    await enqueue({ method: method0, path, json, workspaceId });
    toast(labels.offline.queued, { kind: 'info' });
    return { queued: true } as T;
  };
  if (!navigator.onLine && queueable(method0, path)) return park();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
      ...headers,
    },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
  } catch (e) {
    if (e instanceof TypeError && queueable(method0, path)) return park();
    throw e;
  }

  if (response.status === 204) {
    const gone = SAVED().find(([m, re]) => m === (rest.method ?? '').toUpperCase() && re.test(path.split('?')[0]!));
    if (gone) toast(gone[2]);
    return undefined as T;
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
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
  const saved = SAVED().find(([m, re]) => m === method && re.test(path.split('?')[0]!));
  // Autosave passes quiet: a toast on every keystroke pause would be noise.
  if (saved && !quiet) toast(saved[2]);
  return body as T;
}

/** Sends what waited on the phone, as the person who made it, then refreshes what's on screen. */
export async function sendOutbox(onDone?: () => void) {
  const r = await replayOutbox(async (item) => {
    const res = await fetch(`${API_URL}${item.path}`, {
      method: item.method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(item.workspaceId ? { 'x-workspace-id': item.workspaceId } : {}) },
      body: item.json === undefined ? undefined : JSON.stringify(item.json),
    });
    if (!res.ok) throw new Error(String(res.status));
  });
  if (r.sent) toast(labels.offline.sent(r.sent), { kind: 'success' });
  if (r.failed) toast(labels.offline.failed(r.failed), { kind: 'warning' });
  if (r.sent || r.failed) onDone?.();
}
