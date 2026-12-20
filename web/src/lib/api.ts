import { labels } from '../labels';
import { toast } from '../components/Toast';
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
  ['POST', /^\/api\/calendar\/events$/, labels.saved.meetingScheduled],
];

export async function api<T>(path: string, init: RequestInit & { json?: unknown; quiet?: boolean } = {}): Promise<T> {
  const { json, headers, quiet, ...rest } = init;
  const workspaceId = activeWorkspace.get();
  const response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(workspaceId ? { 'x-workspace-id': workspaceId } : {}),
      ...headers,
    },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });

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
  const method = (rest.method ?? 'GET').toUpperCase();
  const saved = SAVED().find(([m, re]) => m === method && re.test(path.split('?')[0]!));
  // Autosave passes quiet: a toast on every keystroke pause would be noise.
  if (saved && !quiet) toast(saved[2]);
  return body as T;
}
