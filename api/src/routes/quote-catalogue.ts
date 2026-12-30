// Quotation catalogue: kinds of work, quality tiers with package rates per sq ft, materials with a
// brand and rate per tier, and base templates. A firm's catalogue is filled with Indian starter data
// the first time anyone opens it, and is the firm's own to change from then on.
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, quotation, quotationItem, quoteLibraryItem, quoteTemplate, quoteTemplateItem, quoteTier, quoteTierRate, quoteWorkType, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { starterMaterials, starterTemplates, starterTiers, starterWorkTypes, type TierKey, type WorkKey } from '../modules/quote-catalogue.js';
import { kindOf } from '../modules/firm-kinds.js';
import { allGstRates, units } from '../modules/quote-math.js';

type Workspace = typeof workspace.$inferSelect;

/** A rate the firm has switched on: the wanted one, else 18%, else the firm's first. */
const firmRate = (w: Workspace, wanted: number) => {
  const rates = (w.gstRates?.length ? w.gstRates : [0, 5, 18, 40]).map(Number);
  return rates.includes(wanted) ? wanted : rates.includes(18) ? 18 : rates[0]!;
};

/** Adds the starter catalogue once per firm. Firms that already had library items keep them alongside. */
export async function ensureCatalogue(w: Workspace, userId: string | null) {
  if (w.quoteCatalogueSeededAt) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`quote-catalogue:${w.id}`}))`);
    const [fresh] = await tx.select({ at: workspace.quoteCatalogueSeededAt }).from(workspace).where(eq(workspace.id, w.id));
    if (fresh?.at) return;
    const tiers = await tx
      .insert(quoteTier)
      .values(starterTiers.map((t, position) => ({ workspaceId: w.id, name: t.name, description: t.description, position })))
      .returning();
    const tierId = Object.fromEntries(starterTiers.map((t, i) => [t.key, tiers[i]!.id])) as Record<TierKey, string>;
    // The firm's own kind of work first: it is the one a new quotation offers.
    const work = kindOf(w.firmType).work;
    const types = await tx
      .insert(quoteWorkType)
      .values(starterWorkTypes.map((t) => ({ workspaceId: w.id, name: t.name, areaBasis: t.areaBasis, sac: t.sac, gstRate: firmRate(w, t.gstRate), position: work.indexOf(t.key) })))
      .returning();
    const typeId = Object.fromEntries(starterWorkTypes.map((t, i) => [t.key, types[i]!.id])) as Record<WorkKey, string>;
    await tx.insert(quoteTierRate).values(
      starterWorkTypes.flatMap((t) =>
        starterTiers.map((tier) => ({ workspaceId: w.id, workTypeId: typeId[t.key], tierId: tierId[tier.key], ratePerSqft: t.rates[tier.key], inclusions: t.inclusions[tier.key] })),
      ),
    );
    await tx.insert(quoteLibraryItem).values(
      starterMaterials.flatMap((m) =>
        m.brands.map((b) => ({
          workspaceId: w.id,
          category: m.category,
          material: m.material,
          brand: b.brand,
          tierId: b.tier ? tierId[b.tier] : null,
          workTypeId: m.workType ? typeId[m.workType] : null,
          preferred: b.preferred ?? true,
          description: b.brand ? `${m.description}, ${b.brand}` : m.description,
          hsnSac: m.hsnSac,
          unit: m.unit,
          rate: b.rate,
          gstRate: firmRate(w, m.gstRate),
          createdBy: userId,
        })),
      ),
    );
    for (const t of starterTemplates) {
      const [tpl] = await tx
        .insert(quoteTemplate)
        .values({ workspaceId: w.id, name: t.name, workTypeId: typeId[t.workType], description: t.description, title: t.title, paymentTerms: t.paymentTerms, createdBy: userId })
        .returning();
      await tx.insert(quoteTemplateItem).values(
        t.lines.map((l, position) => {
          const m = starterMaterials.find((x) => x.material === l.material);
          return {
            templateId: tpl!.id,
            position,
            section: l.section,
            material: l.material ?? null,
            description: l.description ?? m?.description ?? l.material ?? '',
            hsnSac: l.hsnSac ?? m?.hsnSac ?? null,
            unit: l.unit ?? m?.unit ?? 'nos',
            quantityBasis: l.per === 'sqft' ? ('per_sqft' as const) : ('fixed' as const),
            quantity: l.qty,
            rate: l.rate ?? 0,
            gstRate: firmRate(w, m?.gstRate ?? 18),
          };
        }),
      );
    }
    await tx.update(workspace).set({ quoteCatalogueSeededAt: now() }).where(eq(workspace.id, w.id));
  });
}

export async function loadCatalogue(workspaceId: string, seeCosts: boolean) {
  const [workTypes, tiers, rates, items, templates, templateLines] = await Promise.all([
    db.select().from(quoteWorkType).where(eq(quoteWorkType.workspaceId, workspaceId)).orderBy(asc(quoteWorkType.position), asc(quoteWorkType.name)),
    db.select().from(quoteTier).where(eq(quoteTier.workspaceId, workspaceId)).orderBy(asc(quoteTier.position), asc(quoteTier.name)),
    db.select().from(quoteTierRate).where(eq(quoteTierRate.workspaceId, workspaceId)),
    db.select({ item: quoteLibraryItem, vendorName: sql<string | null>`coalesce(${contact.company}, ${contact.name})` }).from(quoteLibraryItem).leftJoin(contact, eq(contact.id, quoteLibraryItem.vendorId)).where(eq(quoteLibraryItem.workspaceId, workspaceId)).orderBy(asc(quoteLibraryItem.category), asc(quoteLibraryItem.material), asc(quoteLibraryItem.description)),
    db.select().from(quoteTemplate).where(eq(quoteTemplate.workspaceId, workspaceId)).orderBy(asc(quoteTemplate.name)),
    db
      .select({ templateId: quoteTemplateItem.templateId, n: sql<number>`count(*)::int`, sections: sql<string[]>`array_agg(distinct ${quoteTemplateItem.section})` })
      .from(quoteTemplateItem)
      .innerJoin(quoteTemplate, eq(quoteTemplate.id, quoteTemplateItem.templateId))
      .where(eq(quoteTemplate.workspaceId, workspaceId))
      .groupBy(quoteTemplateItem.templateId),
  ]);
  const counts = new Map(templateLines.map((r) => [r.templateId, r]));
  return {
    workTypes,
    tiers,
    rates,
    // Who the firm buys from is for people who can see cost prices.
    items: items.map(({ item, vendorName }) => (seeCosts ? { ...item, vendorName } : { ...item, vendorId: null, productUrl: null, vendorName: null })),
    templates: templates.map((t) => ({ ...t, lineCount: counts.get(t.id)?.n ?? 0, sections: (counts.get(t.id)?.sections ?? []).filter(Boolean) })),
  };
}

const unitKey = z.enum(units.map((u) => u.key) as [string, ...string[]]);
const gst = z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.');
const optText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

const workTypeBody = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(60),
  areaBasis: z.enum(['built_up', 'carpet', 'plot']).default('built_up'),
  sac: optText(10),
  gstRate: gst.default(18),
  active: z.boolean().default(true),
});
const tierBody = z.object({ name: z.string().trim().min(1, 'Enter a name.').max(40), description: optText(300), active: z.boolean().default(true) });

const templateLine = z.object({
  section: z.string().trim().max(80).default(''),
  material: optText(120),
  description: z.string().trim().min(1, 'Describe the line.').max(500),
  hsnSac: optText(10),
  unit: unitKey,
  quantityBasis: z.enum(['fixed', 'per_sqft']),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000).default(0),
  gstRate: gst,
});
const templateBody = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(120),
  workTypeId: z.uuid().nullish(),
  description: optText(500),
  title: optText(160),
  notes: optText(4000),
  terms: optText(4000),
  paymentTerms: optText(2000),
  validDays: z.number().int().min(1).max(365).default(15),
  active: z.boolean().default(true),
  lines: z.array(templateLine).max(500),
});

async function owned<T extends { workspaceId: string }>(rows: Promise<T[]>, ctx: WorkspaceContext, what: string) {
  const [row] = await rows;
  if (!row || row.workspaceId !== ctx.workspace.id) throw notFound(what);
  return row;
}
const uuidOr404 = (id: string, what: string) => {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound(what);
  return parsed.data;
};

export async function quoteCatalogueRoutes(app: FastifyInstance) {
  app.get('/api/quote-catalogue', async (request) => {
    const ctx = await requireMember(request);
    // The planners at a site visit work from the catalogue too; without quotations it comes with no rates at all.
    const priced = ctx.permissions.has('quotations.view');
    if (!priced) assertCan(ctx, 'site_visits.edit');
    await ensureCatalogue(ctx.workspace, ctx.user.id);
    const all = await loadCatalogue(ctx.workspace.id, priced && ctx.permissions.has('costs.view'));
    if (priced) return { ...all, priced };
    return { ...all, priced, rates: [], templates: [], items: all.items.map((i) => ({ ...i, rate: 0, purchaseRate: null })) };
  });

  // ----- Work types -----
  app.post('/api/quote-work-types', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const body = workTypeBody.parse(request.body);
    const [max] = await db.select({ p: sql<number>`coalesce(max(${quoteWorkType.position}), -1)::int` }).from(quoteWorkType).where(eq(quoteWorkType.workspaceId, ctx.workspace.id));
    const [row] = await db.insert(quoteWorkType).values({ ...body, workspaceId: ctx.workspace.id, position: (max?.p ?? -1) + 1 }).returning();
    return reply.code(201).send({ workType: row });
  });
  app.patch<{ Params: { id: string } }>('/api/quote-work-types/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const id = uuidOr404(request.params.id, 'Work type');
    await owned(db.select().from(quoteWorkType).where(eq(quoteWorkType.id, id)), ctx, 'Work type');
    const [row] = await db.update(quoteWorkType).set(workTypeBody.parse(request.body)).where(eq(quoteWorkType.id, id)).returning();
    return { workType: row };
  });
  app.delete<{ Params: { id: string } }>('/api/quote-work-types/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const id = uuidOr404(request.params.id, 'Work type');
    await owned(db.select().from(quoteWorkType).where(eq(quoteWorkType.id, id)), ctx, 'Work type');
    await db.delete(quoteWorkType).where(eq(quoteWorkType.id, id));
    return reply.code(204).send();
  });

  // ----- Tiers -----
  app.post('/api/quote-tiers', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const body = tierBody.parse(request.body);
    const [max] = await db.select({ p: sql<number>`coalesce(max(${quoteTier.position}), -1)::int` }).from(quoteTier).where(eq(quoteTier.workspaceId, ctx.workspace.id));
    const [row] = await db.insert(quoteTier).values({ ...body, workspaceId: ctx.workspace.id, position: (max?.p ?? -1) + 1 }).returning();
    return reply.code(201).send({ tier: row });
  });
  app.patch<{ Params: { id: string } }>('/api/quote-tiers/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const id = uuidOr404(request.params.id, 'Tier');
    await owned(db.select().from(quoteTier).where(eq(quoteTier.id, id)), ctx, 'Tier');
    const [row] = await db.update(quoteTier).set(tierBody.parse(request.body)).where(eq(quoteTier.id, id)).returning();
    return { tier: row };
  });
  app.delete<{ Params: { id: string } }>('/api/quote-tiers/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const id = uuidOr404(request.params.id, 'Tier');
    await owned(db.select().from(quoteTier).where(eq(quoteTier.id, id)), ctx, 'Tier');
    await db.delete(quoteTier).where(eq(quoteTier.id, id));
    return reply.code(204).send();
  });
  /** Reorder tiers, cheapest first. */
  app.post('/api/quote-tiers/order', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const { ids } = z.object({ ids: z.array(z.uuid()).max(20) }).parse(request.body);
    await db.transaction(async (tx) => {
      for (const [position, id] of ids.entries()) await tx.update(quoteTier).set({ position }).where(and(eq(quoteTier.id, id), eq(quoteTier.workspaceId, ctx.workspace.id)));
    });
    return { ok: true };
  });

  /** Package rates per sq ft: the whole work type × tier grid at once. */
  app.put('/api/quote-tier-rates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const { rates } = z
      .object({ rates: z.array(z.object({ workTypeId: z.uuid(), tierId: z.uuid(), ratePerSqft: z.number().min(0).max(1_000_000), inclusions: optText(2000) })).max(400) })
      .parse(request.body);
    const typeIds = new Set((await db.select({ id: quoteWorkType.id }).from(quoteWorkType).where(eq(quoteWorkType.workspaceId, ctx.workspace.id))).map((r) => r.id));
    const tierIds = new Set((await db.select({ id: quoteTier.id }).from(quoteTier).where(eq(quoteTier.workspaceId, ctx.workspace.id))).map((r) => r.id));
    if (rates.some((r) => !typeIds.has(r.workTypeId) || !tierIds.has(r.tierId))) throw badRequest('A work type or tier in the grid does not exist.');
    await db.transaction(async (tx) => {
      await tx.delete(quoteTierRate).where(eq(quoteTierRate.workspaceId, ctx.workspace.id));
      if (rates.length) await tx.insert(quoteTierRate).values(rates.map((r) => ({ ...r, workspaceId: ctx.workspace.id })));
    });
    return { ok: true };
  });

  // ----- Templates -----
  app.get<{ Params: { id: string } }>('/api/quote-templates/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const id = uuidOr404(request.params.id, 'Template');
    const template = await owned(db.select().from(quoteTemplate).where(eq(quoteTemplate.id, id)), ctx, 'Template');
    const lines = await db.select().from(quoteTemplateItem).where(eq(quoteTemplateItem.templateId, id)).orderBy(asc(quoteTemplateItem.position));
    return { template, lines };
  });

  const saveLines = async (templateId: string, lines: z.infer<typeof templateLine>[]) => {
    await db.transaction(async (tx) => {
      await tx.delete(quoteTemplateItem).where(eq(quoteTemplateItem.templateId, templateId));
      if (lines.length) await tx.insert(quoteTemplateItem).values(lines.map((l, position) => ({ ...l, templateId, position })));
    });
  };
  const checkWorkType = async (ctx: WorkspaceContext, id: string | null | undefined) => {
    if (!id) return;
    const [row] = await db.select({ id: quoteWorkType.id }).from(quoteWorkType).where(and(eq(quoteWorkType.id, id), eq(quoteWorkType.workspaceId, ctx.workspace.id)));
    if (!row) throw badRequest('That work type does not exist.');
  };

  app.post('/api/quote-templates', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const { lines, ...body } = templateBody.parse(request.body);
    await checkWorkType(ctx, body.workTypeId);
    const [row] = await db.insert(quoteTemplate).values({ ...body, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    await saveLines(row!.id, lines);
    return reply.code(201).send({ template: row });
  });

  app.put<{ Params: { id: string } }>('/api/quote-templates/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const id = uuidOr404(request.params.id, 'Template');
    await owned(db.select().from(quoteTemplate).where(eq(quoteTemplate.id, id)), ctx, 'Template');
    const { lines, ...body } = templateBody.parse(request.body);
    await checkWorkType(ctx, body.workTypeId);
    const [row] = await db.update(quoteTemplate).set(body).where(eq(quoteTemplate.id, id)).returning();
    await saveLines(id, lines);
    return { template: row };
  });

  app.post<{ Params: { id: string } }>('/api/quote-templates/:id/duplicate', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const id = uuidOr404(request.params.id, 'Template');
    const tpl = await owned(db.select().from(quoteTemplate).where(eq(quoteTemplate.id, id)), ctx, 'Template');
    const lines = await db.select().from(quoteTemplateItem).where(eq(quoteTemplateItem.templateId, id)).orderBy(asc(quoteTemplateItem.position));
    const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = tpl;
    const [row] = await db.insert(quoteTemplate).values({ ...rest, name: `${tpl.name} (copy)`.slice(0, 120), createdBy: ctx.user.id }).returning();
    if (lines.length) await db.insert(quoteTemplateItem).values(lines.map(({ id: _x, templateId: _t, ...l }) => ({ ...l, templateId: row!.id })));
    return reply.code(201).send({ template: row });
  });

  app.delete<{ Params: { id: string } }>('/api/quote-templates/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const id = uuidOr404(request.params.id, 'Template');
    await owned(db.select().from(quoteTemplate).where(eq(quoteTemplate.id, id)), ctx, 'Template');
    await db.delete(quoteTemplate).where(eq(quoteTemplate.id, id));
    return reply.code(204).send();
  });

  /** Save a quotation as a template: per-sq-ft lines stay per sq ft when the quotation has an area. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/save-as-template', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const id = uuidOr404(request.params.id, 'Quotation');
    const q = await owned(db.select().from(quotation).where(eq(quotation.id, id)), ctx, 'Quotation');
    const { name, perSqft } = z.object({ name: z.string().trim().min(1, 'Enter a name.').max(120), perSqft: z.boolean().default(false) }).parse(request.body);
    const items = await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position));
    const area = q.area && q.area > 0 ? q.area : null;
    const [tpl] = await db
      .insert(quoteTemplate)
      .values({ workspaceId: ctx.workspace.id, name, workTypeId: q.workTypeId, title: q.title, notes: q.notes, terms: q.terms, paymentTerms: q.paymentTerms, createdBy: ctx.user.id })
      .returning();
    if (items.length) {
      await db.insert(quoteTemplateItem).values(
        items.map((i, position) => {
          const scale = perSqft && area && i.unit !== 'lumpsum' && i.unit !== 'nos' && i.unit !== 'set';
          return {
            templateId: tpl!.id,
            position,
            section: i.section,
            material: i.material,
            description: i.description,
            hsnSac: i.hsnSac,
            unit: i.unit,
            quantityBasis: scale ? ('per_sqft' as const) : ('fixed' as const),
            quantity: scale ? Math.round((i.quantity / area) * 10_000) / 10_000 || 0.0001 : i.quantity,
            rate: i.material ? 0 : i.rate,
            gstRate: i.gstRate,
          };
        }),
      );
    }
    return reply.code(201).send({ template: tpl });
  });

  /** Change rates in bulk: every item of a material (or a category), by a percentage, as Zoho price lists mark up or down. */
  app.post('/api/quote-items/bulk-rate', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const body = z.object({ ids: z.array(z.uuid()).min(1).max(1000), percent: z.number().min(-90).max(500) }).parse(request.body);
    await db
      .update(quoteLibraryItem)
      .set({ rate: sql`round(${quoteLibraryItem.rate} * ${1 + body.percent / 100}, 0)` })
      .where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), inArray(quoteLibraryItem.id, body.ids)));
    return { ok: true };
  });

  /** Make one brand the first choice for its material and tier. */
  app.post<{ Params: { id: string } }>('/api/quote-items/:id/prefer', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const id = uuidOr404(request.params.id, 'Item');
    const item = await owned(db.select().from(quoteLibraryItem).where(eq(quoteLibraryItem.id, id)), ctx, 'Item');
    if (!item.material) throw badRequest('Give the item a material first.');
    await db.transaction(async (tx) => {
      await tx
        .update(quoteLibraryItem)
        .set({ preferred: false })
        .where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), eq(quoteLibraryItem.material, item.material!), item.tierId ? eq(quoteLibraryItem.tierId, item.tierId) : isNull(quoteLibraryItem.tierId)));
      await tx.update(quoteLibraryItem).set({ preferred: true }).where(eq(quoteLibraryItem.id, id));
    });
    return { ok: true };
  });
}
