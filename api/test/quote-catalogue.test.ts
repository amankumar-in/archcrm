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
    expect(d.items.map((i: { section: string; quantity: number }) => [i.section, i.quantity])).toEqual([['Kitchen', 80], ['Master bedroom', 168]]);
    expect(d.items[0].description).toContain('18.5 rft');
  });
});
