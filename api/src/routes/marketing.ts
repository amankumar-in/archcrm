import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { adConversionSetting } from '../db/schema/index.js';
import { googleConversionsCsv, sendMetaConversions } from '../lib/ad-conversions.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { encrypt } from '../lib/secrets.js';

/** Settings > Ad conversions: lead progress back to Meta, and Google Ads offline conversions as a file. */
export async function marketingRoutes(app: FastifyInstance) {
  const metaOf = async (workspaceId: string) => (await db.select().from(adConversionSetting).where(and(eq(adConversionSetting.workspaceId, workspaceId), eq(adConversionSetting.platform, 'meta'))))[0] ?? null;

  app.get('/api/ad-conversions', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const m = await metaOf(ctx.workspace.id);
    return { meta: m ? { datasetId: m.datasetId, enabled: m.enabled, tokenSet: true, sentCount: m.sentCount, lastSentAt: m.lastSentAt, lastError: m.lastError } : null };
  });

  app.put('/api/ad-conversions/meta', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z.object({ datasetId: z.string().trim().regex(/^\d{6,20}$/, 'The dataset ID is the number shown in Events Manager.'), token: z.string().trim().min(20).max(1000).optional(), enabled: z.boolean().default(true) }).parse(request.body);
    const cur = await metaOf(ctx.workspace.id);
    if (!cur && !b.token) throw badRequest('Paste the access token from Events Manager too.');
    if (cur) await db.update(adConversionSetting).set({ datasetId: b.datasetId, enabled: b.enabled, ...(b.token ? { token: encrypt(b.token) } : {}), lastError: null, updatedAt: now() }).where(eq(adConversionSetting.id, cur.id));
    else await db.insert(adConversionSetting).values({ workspaceId: ctx.workspace.id, platform: 'meta', datasetId: b.datasetId, token: encrypt(b.token!), enabled: b.enabled });
    return { ok: true };
  });

  app.delete('/api/ad-conversions/meta', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    await db.delete(adConversionSetting).where(and(eq(adConversionSetting.workspaceId, ctx.workspace.id), eq(adConversionSetting.platform, 'meta')));
    return { ok: true };
  });

  app.post('/api/ad-conversions/meta/send', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const m = await metaOf(ctx.workspace.id);
    if (!m) throw badRequest('Connect Meta conversions first.');
    const sent = await sendMetaConversions(m, request.log);
    const after = await metaOf(ctx.workspace.id);
    return { sent, lastError: after?.lastError ?? null };
  });

  app.get('/api/ad-conversions/google.csv', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { from, to } = z.object({ from: z.iso.date(), to: z.iso.date() }).refine((x) => x.from <= x.to, 'The start date is after the end date.').parse(request.query);
    const { csv } = await googleConversionsCsv(ctx.workspace.id, from, to);
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="google-ads-conversions-${from}-to-${to}.csv"`);
    return reply.send(csv);
  });
}
