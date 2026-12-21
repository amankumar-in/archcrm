// A fresh test firm for each run: sign up a test user on the local dev server, make a firm and keep the session.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type FullConfig } from '@playwright/test';

export default async function globalSetup(config: FullConfig) {
  const base = config.projects[0]!.use.baseURL!;
  const browser = await chromium.launch(config.projects[0]!.use.launchOptions);
  const ctx = await browser.newContext();
  const email = `e2e-${Date.now()}@example.test`;
  const headers = { origin: base };
  const r = await ctx.request.post(`${base}/api/auth/sign-up/email`, { data: { name: 'E2E Tester', email, password: 'e2e-password-123' }, headers });
  if (!r.ok()) throw new Error(`sign-up failed: ${r.status()}`);
  const ws = await (await ctx.request.post(`${base}/api/workspaces`, { data: { name: 'E2E Interiors', firmType: 'interior_design' }, headers })).json();
  const wsId = ws.workspace.id as string;
  await ctx.request.patch(`${base}/api/workspace`, { data: { state: 'MH', gstin: '27AAPFU0939F1ZV', city: 'Pune', addressLine: 'Baner Road', pincode: '411045' }, headers: { ...headers, 'x-workspace-id': wsId } });
  mkdirSync('e2e/.auth', { recursive: true });
  await ctx.storageState({ path: 'e2e/.auth/state.json' });
  writeFileSync('e2e/.auth/firm.json', JSON.stringify({ wsId }));
  await browser.close();
}
