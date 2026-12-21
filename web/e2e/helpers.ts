import { readFileSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';

const firm = () => JSON.parse(readFileSync('e2e/.auth/firm.json', 'utf8')) as { wsId: string };
export const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Call the API as the test firm's owner. */
export async function api<T = Record<string, unknown>>(request: APIRequestContext, method: string, url: string, data?: unknown): Promise<T> {
  const base = process.env.E2E_BASE ?? 'http://localhost:5191';
  const r = await request.fetch(base + url, { method, data, headers: { origin: base, 'x-workspace-id': firm().wsId } });
  if (r.status() >= 400) throw new Error(`${method} ${url} ${r.status()} ${await r.text()}`);
  return (await r.json().catch(() => ({}))) as T;
}

/** An issued tax invoice for ₹59,000 (₹50,000 + 18% GST). */
export async function issuedInvoice(request: APIRequestContext) {
  const { invoice } = await api<{ invoice: { id: string } }>(request, 'POST', '/api/invoices', { kind: 'tax' });
  await api(request, 'PUT', `/api/invoices/${invoice.id}`, { clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today(), dueDate: today(), items: [{ description: 'Design fee', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate: 50000, gstRate: 18 }] });
  await api(request, 'POST', `/api/invoices/${invoice.id}/issue`, {});
  return invoice.id;
}
