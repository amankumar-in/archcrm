import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const boundary = 'esignboundary';
const form = (fields: Record<string, string>, name: string, type: string, body: string) =>
  Buffer.concat([
    ...Object.entries(fields).map(([k, v]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`),
    Buffer.from(body),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
const upload = (c: Client, payload: Buffer) =>
  app.inject({ method: 'POST', url: '/api/documents', payload, headers: { cookie: c.cookie, 'x-workspace-id': c.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });

describe('E-signatures through Zoho Sign', () => {
  it('sends the current PDF to the signer, and when it is signed saves the signed copy as a new revision and marks it approved', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Kavya Rao', phone: '9876594411', email: 'kavya@example.org', source: 'website' })).json().lead;
    const docId = (await upload(owner, form({ title: 'Design agreement', category: 'agreement', leadId: l.id }, 'agreement.pdf', 'application/pdf', '%PDF-1.4 agreement'))).json().document.id;
    const img = (await upload(owner, form({ title: 'Mood board', category: 'other' }, 'mood.png', 'image/png', 'png'))).json().document.id;

    const saved = { ...env };
    Object.assign(env, { ZOHO_SIGN_CLIENT_ID: 'c', ZOHO_SIGN_CLIENT_SECRET: 's', ZOHO_SIGN_REFRESH_TOKEN: 'r' });
    let state = 'inprogress';
    const sent: Array<{ url: string; body: unknown }> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      const u = String(url);
      if (u.includes('/oauth/v2/token')) return new Response(JSON.stringify({ access_token: 'at', expires_in: 3600 }));
      if (u.endsWith('/api/v1/requests') && init.method === 'POST') {
        sent.push({ url: u, body: (init.body as FormData).get('data') });
        return new Response(JSON.stringify({ status: 'success', requests: { request_id: 'Z1', request_name: 'Design agreement', request_status: 'draft', document_ids: [{ document_id: 'D1', total_pages: 2 }], actions: [{ action_id: 'A1', recipient_name: 'Kavya Rao', recipient_email: 'kavya@example.org', action_type: 'SIGN' }] } }));
      }
      if (u.endsWith('/requests/Z1/submit')) {
        sent.push({ url: u, body: new URLSearchParams(String(init.body)).get('data') });
        return new Response(JSON.stringify({ status: 'success', requests: { request_id: 'Z1' } }));
      }
      if (u.endsWith('/requests/Z1/pdf')) return new Response('%PDF-1.4 signed copy', { headers: { 'content-type': 'application/pdf' } });
      if (u.endsWith('/requests/Z1')) return new Response(JSON.stringify({ status: 'success', requests: { request_status: state } }));
      return realFetch(url, init);
    });
    try {
      const info = (await call(app, owner, 'GET', `/api/documents/${docId}/sign`)).json();
      expect(info).toMatchObject({ enabled: true, aadhaar: false, requests: [], suggested: { name: 'Kavya Rao', email: 'kavya@example.org' } });
      expect((await call(app, owner, 'POST', `/api/documents/${img}/sign`, { signerName: 'Kavya Rao', signerEmail: 'kavya@example.org' })).statusCode).toBe(400);
      expect((await call(app, owner, 'POST', `/api/documents/${docId}/sign`, { signerName: 'Kavya Rao', signerEmail: 'kavya@example.org', method: 'aadhaar' })).statusCode).toBe(400);

      const res = await call(app, owner, 'POST', `/api/documents/${docId}/sign`, { signerName: 'Kavya Rao', signerEmail: 'kavya@example.org' });
      expect(res.statusCode).toBe(201);
      const submit = JSON.parse(String(sent[1]!.body));
      expect(submit.requests.actions[0].fields.image_fields[0]).toMatchObject({ field_type_name: 'Signature', document_id: 'D1', page_no: 1 });
      // Only one request at a time.
      expect((await call(app, owner, 'POST', `/api/documents/${docId}/sign`, { signerName: 'Kavya Rao', signerEmail: 'kavya@example.org' })).statusCode).toBe(400);

      state = 'completed';
      const after = (await call(app, owner, 'GET', `/api/documents/${docId}/sign`)).json();
      expect(after.requests[0]).toMatchObject({ status: 'completed', signedRevision: 1 });
      const detail = (await call(app, owner, 'GET', `/api/documents/${docId}`)).json();
      expect(detail.document).toMatchObject({ currentRevision: 1, status: 'approved' });
      expect(detail.revisions.find((r: { revision: number }) => r.revision === 1)).toMatchObject({ label: 'Signed', fileName: 'agreement (signed).pdf' });
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, saved);
    }
  });
});
