// Settings > Lead sources > Ads and forms: name each campaign, ad and form that has sent a lead, and say what it advertises.
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { adLabel, lead } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { serviceTypes } from '../modules/lead-options.js';

const columns = { campaign: lead.campaign, ad: lead.adName, form: lead.formName } as const;
const field = { campaign: 'campaign', ad: 'adName', form: 'formName' } as const;

export async function adLabelRoutes(app: FastifyInstance) {
  app.get('/api/ad-labels', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const [labels, ...seen] = await Promise.all([
      db.select().from(adLabel).where(eq(adLabel.workspaceId, ctx.workspace.id)),
      ...(['campaign', 'ad', 'form'] as const).map((kind) =>
        db
          .select({ kind: sql<typeof kind>`${kind}::text`, name: sql<string>`${columns[kind]}`, leads: sql<number>`count(*)::int`, last: sql<string>`max(${lead.createdAt})` })
          .from(lead)
          .where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.isTest, false), sql`${columns[kind]} is not null`))
          .groupBy(columns[kind])
          .orderBy(sql`max(${lead.createdAt}) desc`)
          .limit(200),
      ),
    ]);
    return { items: seen.flat().map((x) => ({ ...x, service: labels.find((l) => l.kind === x.kind && l.name === x.name)?.service ?? null })) };
  });

  app.put('/api/ad-labels', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ kind: z.enum(['campaign', 'ad', 'form']), current: z.string().min(1).max(200), name: z.string().trim().min(1, 'Enter a name.').max(200), service: z.string().max(40).nullable() }).parse(request.body);
    if (body.service && !serviceTypes.some((s) => s.key === body.service)) throw badRequest('Choose one of the services.');
    const mine = eq(lead.workspaceId, ctx.workspace.id);
    const col = columns[body.kind];
    const filled = await db.transaction(async (tx) => {
      const known = await tx.update(adLabel).set({ name: body.name, service: body.service }).where(and(eq(adLabel.workspaceId, ctx.workspace.id), eq(adLabel.kind, body.kind), eq(adLabel.name, body.current))).returning({ id: adLabel.id });
      if (!known.length) await tx.insert(adLabel).values({ workspaceId: ctx.workspace.id, kind: body.kind, raw: body.current, name: body.name, service: body.service });
      if (body.name !== body.current) {
        // Leads already here take the name too, so lists and reports show it.
        await tx.update(lead).set({ [field[body.kind]]: body.name, sourceDetail: sql`replace(${lead.sourceDetail}, ${body.current}, ${body.name})`, updatedAt: sql`${lead.updatedAt}` }).where(and(mine, eq(col, body.current)));
      }
      if (!body.service) return 0;
      const done = await tx.update(lead).set({ service: body.service, updatedAt: sql`${lead.updatedAt}` }).where(and(mine, eq(col, body.name), isNull(lead.service))).returning({ id: lead.id });
      return done.length;
    });
    return { ok: true, filled };
  });
}
