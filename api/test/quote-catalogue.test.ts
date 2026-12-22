import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, signUp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

type Catalogue = {
  workTypes: Array<{ id: string; name: string }>;
  tiers: Array<{ id: string; name: string }>;
  rates: Array<{ workTypeId: string; tierId: string; ratePerSqft: number; inclusions: string | null }>;
  items: Array<{ id: string; material: string | null; brand: string | null; tierId: string | null; rate: number; preferred: boolean }>;
  templates: Array<{ id: string; name: string; lineCount: number }>;
};

describe('quotation catalogue', () => {
  it('fills a new firm with work types, tiers, Indian brands and templates once', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    expect(cat.tiers.map((t) => t.name)).toEqual(['Economy', 'Standard', 'Premium']);
    expect(cat.workTypes.map((t) => t.name)).toContain('Construction');
    const cement = cat.items.filter((i) => i.material === 'Cement, OPC 53 grade');
    expect(cement.map((i) => i.brand)).toEqual(expect.arrayContaining(['UltraTech', 'ACC', 'Birla Shakti']));
    expect(cat.templates.length).toBeGreaterThanOrEqual(4);
    // Opening it again does not add a second copy.
    const again = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    expect(again.items.length).toBe(cat.items.length);
  });

  it('builds a quotation from a template at a tier, with quantities from the area', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'KA' });
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    const premium = cat.tiers.find((t) => t.name === 'Premium')!;
    const house = cat.templates.find((t) => t.name === 'Independent house, itemised')!;
    const missingArea = await call(app, owner, 'POST', '/api/quotations', { templateId: house.id, tierId: premium.id });
    expect(missingArea.statusCode).toBe(400);
    const created = await call(app, owner, 'POST', '/api/quotations', { templateId: house.id, tierId: premium.id, area: 1500 });
    expect(created.statusCode).toBe(201);
    const detail = (await call(app, owner, 'GET', `/api/quotations/${created.json().quotation.id}`)).json();
    expect(detail.quotation).toMatchObject({ title: 'House construction', tierName: 'Premium', workTypeName: 'Construction', area: 1500 });
    const cement = detail.items.find((i: { material: string }) => i.material === 'Cement, OPC 53 grade');
    expect(cement).toMatchObject({ brand: 'UltraTech', quantity: 600, unit: 'bag', rate: 405 });
    const wc = detail.items.find((i: { material: string }) => i.material === 'Sanitaryware, wall-hung WC');
    expect(wc).toMatchObject({ quantity: 3, brand: 'Kohler' });
    expect(detail.quotation.total).toBeGreaterThan(0);
  });

  it('quotes a package rate per sq ft with what the tier includes', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    const construction = cat.workTypes.find((t) => t.name === 'Construction')!;
    const standard = cat.tiers.find((t) => t.name === 'Standard')!;
    const res = await call(app, owner, 'POST', '/api/quotations', { workTypeId: construction.id, tierId: standard.id, area: 1200, pricing: 'package' });
    expect(res.statusCode).toBe(201);
    const detail = (await call(app, owner, 'GET', `/api/quotations/${res.json().quotation.id}`)).json();
    expect(detail.items).toHaveLength(1);
    expect(detail.items[0]).toMatchObject({ unit: 'sqft', quantity: 1200, rate: 2200 });
    expect(detail.quotation.taxable).toBe(2_640_000);
    expect(detail.quotation.notes).toContain('JSW Neosteel');
  });

  it('lets the firm change rates, preferred brands and templates, and clone quotations', async () => {
    const { owner, member } = await firmWithMember(app, 'site_supervisor');
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    const standard = cat.tiers.find((t) => t.name === 'Standard')!;
    const ambuja = cat.items.find((i) => i.brand === 'Ambuja')!;
    expect((await call(app, owner, 'POST', `/api/quote-items/${ambuja.id}/prefer`)).statusCode).toBe(200);
    const after = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    const cementStandard = after.items.filter((i) => i.material === 'Cement, OPC 53 grade' && i.tierId === standard.id);
    expect(cementStandard.filter((i) => i.preferred).map((i) => i.brand)).toEqual(['Ambuja']);
    const bulk = await call(app, owner, 'POST', '/api/quote-items/bulk-rate', { ids: [ambuja.id], percent: 10 });
    expect(bulk.statusCode).toBe(200);
    const bumped = ((await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue).items.find((i) => i.id === ambuja.id)!;
    expect(bumped.rate).toBe(Math.round(ambuja.rate * 1.1));

    const rates = after.rates.map((r) => ({ ...r, ratePerSqft: r.ratePerSqft + 100 }));
    expect((await call(app, owner, 'PUT', '/api/quote-tier-rates', { rates })).statusCode).toBe(200);
    // A view-only role cannot change the catalogue.
    expect((await call(app, member, 'PUT', '/api/quote-tier-rates', { rates })).statusCode).toBe(403);

    const tpl = await call(app, owner, 'POST', '/api/quote-templates', {
      name: 'Kitchen only',
      lines: [{ section: 'Kitchen', material: 'Kitchen base units', description: 'Base units', unit: 'rft', quantityBasis: 'fixed', quantity: 12, gstRate: 18 }],
    });
    expect(tpl.statusCode).toBe(201);
    const q = (await call(app, owner, 'POST', '/api/quotations', { templateId: tpl.json().template.id, tierId: standard.id })).json().quotation;
    const clone = await call(app, owner, 'POST', `/api/quotations/${q.id}/clone`);
    expect(clone.statusCode).toBe(201);
    expect(clone.json().quotation.number).toBe(q.number + 1);
    const lines = (await call(app, owner, 'GET', `/api/quotations/${clone.json().quotation.id}`)).json().items;
    expect(lines[0]).toMatchObject({ brand: 'Laminate finish, soft-close', quantity: 12, rate: 13000 });
    const saved = await call(app, owner, 'POST', `/api/quotations/${q.id}/save-as-template`, { name: 'From quote' });
    expect(saved.statusCode).toBe(201);
  });

  it('opens a blank quotation at once and fills it from a template later, from a lead too', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    const blank = await call(app, owner, 'POST', '/api/quotations', {});
    expect(blank.statusCode).toBe(201);
    expect(blank.json().quotation).toMatchObject({ title: 'Quotation', status: 'draft' });
    const id = blank.json().quotation.id;
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json() as Catalogue;
    const tpl = cat.templates.find((t) => t.name === '2 BHK interiors')!;
    const standard = cat.tiers.find((t) => t.name === 'Standard')!;
    const applied = await call(app, owner, 'POST', `/api/quotations/${id}/apply-template`, { templateId: tpl.id, tierId: standard.id, area: 900, mode: 'append' });
    expect(applied.statusCode).toBe(200);
    const detail = (await call(app, owner, 'GET', `/api/quotations/${id}`)).json();
    expect(detail.quotation).toMatchObject({ title: '2 BHK interiors', tierName: 'Standard', area: 900 });
    expect(detail.items.length).toBe(tpl.lineCount);
    const construction = cat.workTypes.find((w) => w.name === 'Construction')!;
    await call(app, owner, 'POST', `/api/quotations/${id}/apply-template`, { pricing: 'package', workTypeId: construction.id, mode: 'append' });
    expect((await call(app, owner, 'GET', `/api/quotations/${id}`)).json().items.length).toBe(tpl.lineCount + 1);

    const l = await call(app, owner, 'POST', '/api/leads', { name: 'Kavya Iyer', phone: '9876544444', source: 'walk_in' });
    const fromLead = await call(app, owner, 'POST', '/api/quotations', { leadId: l.json().lead.id });
    expect(fromLead.statusCode).toBe(201);
    expect(fromLead.json().quotation).toMatchObject({ clientName: 'Kavya Iyer', clientPhone: '+919876544444' });
  });

  it('starts a quotation from a site visit with its measured rooms and the lead\'s area', async () => {
    const owner = await signUp(app, 'Visit Owner', 'visit-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Rao Studio', firmType: 'interior_design' })).json().workspace.id;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Arjun Rao', phone: '9876555555', source: 'walk_in', service: 'full_home', carpetArea: 1250 })).json().lead;
    const v = await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: '2026-12-21T05:00:00.000Z' });
    expect(v.statusCode).toBe(201);
    const visitId = v.json().visit.id;
    expect((await call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms`, { name: 'Kitchen', lengthFt: 10, widthFt: 8, notes: 'Counter 18.5 rft' })).statusCode).toBe(201);
    expect((await call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms`, { name: 'Master bedroom', lengthFt: 14, widthFt: 12 })).statusCode).toBe(201);
    const q = (await call(app, owner, 'POST', '/api/quotations', { visitId })).json().quotation;
    const d = (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json();
    expect(d.quotation).toMatchObject({ clientName: 'Arjun Rao', area: 1250, workTypeName: 'Interiors (turnkey)' });
    // Each room brings the lines its kind of room needs, each measured its own way: kitchen units along two walls
    // (10 + 8 = 18 rft), ceiling on the floor (80 sq ft), painted walls waiting for a height; the bedroom's wardrobe front
    // (12 ft × 7 ft) and ceiling (168 sq ft).
    const got = d.items.map((i: { section: string; unit: string; quantity: number }) => [i.section, i.unit, i.quantity]);
    expect(got).toEqual(expect.arrayContaining([['Kitchen', 'rft', 18], ['Kitchen', 'sqft', 80], ['Master bedroom', 'sqft', 84], ['Master bedroom', 'sqft', 168]]));
    expect(d.items.find((i: { details: string | null }) => /height not measured/.test(i.details ?? ''))).toBeTruthy();
    expect(d.items[0].details).toContain('18.5 rft');
  });

  it('takes doors and windows off the painted walls and prices the electrical points recorded on site', async () => {
    const owner = await signUp(app, 'Paint Owner', 'paint-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Paint Studio', firmType: 'interior_design' })).json().workspace.id;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Shah', phone: '9876555566', source: 'walk_in', service: 'full_home' })).json().lead;
    const visitId = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: '2026-12-21T05:00:00.000Z' })).json().visit.id;
    const room = (await call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms`, { name: 'Living', lengthFt: 15, widthFt: 12, heightFt: 10 })).json().room;
    const add = (b: object) => call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms/${room.id}/features`, b);
    await add({ kind: 'window', wall: 2, widthFt: 5, heightFt: 4, count: 2 });
    await add({ kind: 'door', wall: 1, widthFt: 3, heightFt: 7 });
    await add({ kind: 'beam', wall: 3, levelFt: 1.5 });
    await add({ kind: 'electrical', wall: 4, count: 4 });
    await add({ kind: 'switchboard', wall: 1 });
    const q = (await call(app, owner, 'POST', '/api/quotations', { visitId })).json().quotation;
    const d = (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json();
    // Walls 2 × (15 + 12) × 10 = 540 sq ft, less 2 windows of 20 and a door of 21 = 479.
    const paint = d.items.find((i: { material: string | null }) => i.material === 'Paint, interior emulsion');
    expect(paint.quantity).toBe(479);
    expect(paint.details).toContain('Less 61 sq ft of doors and windows');
    const points = d.items.find((i: { material: string | null }) => i.material === 'Electrical point, wiring');
    expect(points).toMatchObject({ section: 'Living', quantity: 5 });
    expect(d.items[0].details).toContain('On site: 1 door, 2 windows; beam on wall 3 (drop 1.5 ft); 4 electrical points, 1 switchboard');
  });

  it('applies a quote discount and adjustment, keeps unpicked optional lines out, and takes a signature on the link', async () => {
    const owner = await signUp(app, 'Doc Owner', 'doc-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Doc Studio', firmType: 'interior_design' })).json().workspace.id;
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const q = (await call(app, owner, 'POST', '/api/quotations', {})).json().quotation;
    const save = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, {
      title: 'Kitchen',
      quoteDate: q.quoteDate,
      clientName: 'Meera',
      clientPhone: '9876566666',
      placeOfSupply: 'MH',
      discountType: 'percent',
      discountValue: 10,
      adjustment: -0.5,
      items: [
        { description: 'Base units', unit: 'rft', quantity: 10, rate: 10000, gstRate: 18, lengthFt: null },
        { description: 'Wall tiles', unit: 'sqft', quantity: 168, lengthFt: 12, widthFt: 14, rate: 100, gstRate: 18 },
        { description: 'Chimney', unit: 'nos', quantity: 1, rate: 20000, gstRate: 18, optional: true, selected: false },
      ],
    });
    expect(save.statusCode).toBe(200);
    // (100000 + 16800) × 0.9 = 105120 taxable; GST 18% = 18921.6; −0.5 adjustment.
    expect(save.json().totals).toMatchObject({ taxable: 105120, docDiscount: 11680, adjustment: -0.5, total: Math.round(105120 * 1.18 - 0.5) });
    const share = (await call(app, owner, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    const pub = (await app.inject({ method: 'GET', url: `/api/public/quotations/${share.token}` })).json();
    const chimney = pub.items.find((i: { description: string }) => i.description === 'Chimney');
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const res = await app.inject({ method: 'POST', url: `/api/public/quotations/${share.token}/decision`, payload: { decision: 'accepted', name: 'Meera', signature: png, optionalIds: [chimney.id] } });
    expect(res.statusCode).toBe(200);
    const d = (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json();
    expect(d.quotation).toMatchObject({ status: 'accepted', signedName: 'Meera', signature: png, taxable: (116800 + 20000) * 0.9 });
  });

  it('books a lead\'s quotation: the lead becomes a booked deal and the project takes the quote\'s payment plan', async () => {
    const owner = await signUp(app, 'Book Owner', 'book-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Book Studio', firmType: 'interior_design' })).json().workspace.id;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Ravi Kumar', phone: '9876577777', source: 'walk_in' })).json().lead;
    const q = (await call(app, owner, 'POST', '/api/quotations', { leadId: l.id })).json().quotation;
    expect(q.leadId).toBe(l.id);
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'Kitchen', quoteDate: q.quoteDate, clientName: 'Ravi Kumar', paymentTerms: '50% booking advance\n40% when materials reach site\n10% on handover', items: [{ description: 'Kitchen', unit: 'lumpsum', quantity: 1, rate: 300000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    const link = await call(app, owner, 'POST', `/api/quotations/${q.id}/link-deal`);
    expect(link.statusCode).toBe(200);
    const dealId = link.json().dealId;
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.status).toBe('converted');
    expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted', updateDealValue: true })).statusCode).toBe(200);
    const project = (await call(app, owner, 'POST', '/api/projects', { dealId })).json().project;
    const p = (await call(app, owner, 'GET', `/api/projects/${project.id}`)).json();
    expect(p.milestones.map((m: { label: string; percent: number }) => [m.label, m.percent])).toEqual([['Booking advance', 50], ['When materials reach site', 40], ['On handover', 10]]);
    const list = (await call(app, owner, 'GET', `/api/quotations?projectId=${project.id}`)).json().quotations;
    expect(list[0]).toMatchObject({ id: q.id, projectName: project.name });
  });
});
