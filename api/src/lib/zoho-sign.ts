// Zoho Sign (e-signatures): create a request with the PDF and one signer, place the signature on the last page and
// send it; read its status and download the signed copy. Aadhaar eSign is Zoho's provider 25 (India data centre only).
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';

export const esignEnabled = () => Boolean(env.ZOHO_SIGN_CLIENT_ID && env.ZOHO_SIGN_CLIENT_SECRET && env.ZOHO_SIGN_REFRESH_TOKEN);
export const aadhaarEnabled = () => esignEnabled() && env.ZOHO_SIGN_AADHAAR === '1';

let cached: { token: string; until: number } | null = null;

async function accessToken() {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const res = await fetch(`${env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`, {
    method: 'POST',
    body: new URLSearchParams({ refresh_token: env.ZOHO_SIGN_REFRESH_TOKEN!, client_id: env.ZOHO_SIGN_CLIENT_ID!, client_secret: env.ZOHO_SIGN_CLIENT_SECRET!, grant_type: 'refresh_token' }),
  });
  const data = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error?: string } | null;
  if (!data?.access_token) throw new HttpError(502, 'esign_failed', `Zoho Sign did not let us in: ${data?.error ?? res.status}`);
  cached = { token: data.access_token, until: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached.token;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env.ZOHO_SIGN_API_URL}/api/v1${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Zoho-oauthtoken ${await accessToken()}` } });
  const data = (await res.json().catch(() => null)) as (T & { status?: string; message?: string }) | null;
  if (!res.ok || !data || data.status === 'failure') throw new HttpError(502, 'esign_failed', `Zoho Sign: ${data?.message ?? res.status}`);
  return data;
}

interface ZRequest {
  request_id: string;
  request_name: string;
  request_status: string;
  document_ids: Array<{ document_id: string; total_pages: number }>;
  actions: Array<{ action_id: string; recipient_name: string; recipient_email: string; action_type: string }>;
}

/** Send a PDF for one signer to sign; returns Zoho's request id. */
export async function sendForSignature(opts: { pdf: Buffer; fileName: string; title: string; signerName: string; signerEmail: string; method: 'esign' | 'aadhaar'; note?: string | null }) {
  if (!esignEnabled()) throw badRequest('E-signatures are not set up yet.');
  if (opts.method === 'aadhaar' && !aadhaarEnabled()) throw badRequest('Aadhaar eSign is not available on this account yet.');
  const action: Record<string, unknown> = { action_type: 'SIGN', recipient_name: opts.signerName, recipient_email: opts.signerEmail, signing_order: 0, verify_recipient: false, private_notes: opts.note ?? '' };
  if (opts.method === 'aadhaar') action.allowed_cloud_provider_ids = [25];
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(opts.pdf)], { type: 'application/pdf' }), opts.fileName);
  form.append('data', JSON.stringify({ requests: { request_name: opts.title.slice(0, 200), expiration_days: 15, email_reminders: true, reminder_period: 3, is_sequential: true, actions: [action] } }));
  const created = await call<{ requests: ZRequest }>('/requests', { method: 'POST', body: form });
  const r = created.requests;
  const doc = r.document_ids[0]!;
  // The signature and date go at the bottom right of the last page.
  const fields = {
    image_fields: [{ field_name: 'Signature', field_label: 'Signature', field_type_name: 'Signature', document_id: doc.document_id, page_no: Math.max(0, doc.total_pages - 1), x_coord: 380, y_coord: 720, abs_width: 170, abs_height: 45, is_mandatory: true }],
    date_fields: [{ field_name: 'Sign Date', field_label: 'Sign Date', field_type_name: 'Date', document_id: doc.document_id, page_no: Math.max(0, doc.total_pages - 1), x_coord: 380, y_coord: 772, abs_width: 170, abs_height: 18, is_mandatory: true }],
  };
  const submitted = await call<{ requests: ZRequest }>(`/requests/${r.request_id}/submit`, {
    method: 'POST',
    body: new URLSearchParams({ data: JSON.stringify({ requests: { request_name: r.request_name, actions: r.actions.map((a) => ({ action_id: a.action_id, recipient_name: a.recipient_name, recipient_email: a.recipient_email, action_type: a.action_type, fields })) } }) }),
  });
  return submitted.requests.request_id;
}

export async function requestStatus(id: string) {
  const r = await call<{ requests: ZRequest }>(`/requests/${id}`);
  return r.requests.request_status;
}

export async function signedPdf(id: string) {
  const res = await fetch(`${env.ZOHO_SIGN_API_URL}/api/v1/requests/${id}/pdf`, { headers: { Authorization: `Zoho-oauthtoken ${await accessToken()}` } });
  if (!res.ok) throw new HttpError(502, 'esign_failed', `Zoho Sign: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
