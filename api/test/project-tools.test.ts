import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let supervisor: Client;
let projectId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
  const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
  const supervisorId = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
  const res = await call(app, owner, 'POST', '/api/projects', { supervisorId, name: 'Rao villa', clientName: 'Mrs. Rao', clientPhone: '9876511111', jobType: 'full_home', startDate: '2027-02-01', contractValue: 2_000_000 });
  projectId = res.json().project.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const ORIGIN = 'http://localhost:5173';

describe('project tools', () => {
  it('adds approved change orders to the contract and hides money from site staff', async () => {
    const co = await call(app, owner, 'POST', `/api/projects/${projectId}/change-orders`, { title: 'Extra wardrobe in study', amount: 85_000, scheduleDays: 5 });
    expect(co.statusCode).toBe(201);
    expect(co.json().changeOrder.number).toBe(1);
    const id = co.json().changeOrder.id;
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/change-orders`, { title: 'x', amount: 1 })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/change-orders/${id}/status`, { status: 'sent' })).statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/change-orders/${id}/status`, { status: 'approved' })).statusCode).toBe(200);
    const tools = (await call(app, owner, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(tools.changeSummary).toMatchObject({ approved: 100_300, revisedContract: 2_100_300, scheduleDays: 5 });
    expect((await call(app, owner, 'DELETE', `/api/projects/${projectId}/change-orders/${id}`)).statusCode).toBe(400);
    const siteView = (await call(app, supervisor, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(siteView.changeOrders[0].amount).toBeNull();
    expect(siteView.changeSummary).toBeNull();
  });

  it('lets the client choose a selection and approve a change order on their page', async () => {
    const sel = await call(app, owner, 'POST', `/api/projects/${projectId}/selections`, {
      title: 'Living room floor tiles',
      room: 'Living room',
      allowance: 60_000,
      options: [
        { name: 'Kajaria Eternity 800×1600', brand: 'Kajaria', price: 72_000 },
        { name: 'Somany 600×600', brand: 'Somany', price: 48_000 },
      ],
    });
    expect(sel.statusCode).toBe(201);
    const { token } = (await call(app, owner, 'POST', `/api/projects/${projectId}/client-link`)).json();
    const page = await app.inject({ method: 'GET', url: `/api/public/projects/${token}` });
    expect(page.statusCode).toBe(200);
    const pub = page.json();
    expect(pub.payments.contract).toBe(2_100_300);
    const selection = pub.selections[0];
    const kajaria = selection.options.find((o: { brand: string }) => o.brand === 'Kajaria');
    const choose = await app.inject({ method: 'POST', url: `/api/public/projects/${token}/selections/${selection.id}`, headers: { origin: ORIGIN }, payload: { optionId: kajaria.id, name: 'Mrs. Rao' } });
    expect(choose.statusCode).toBe(200);
    const tools = (await call(app, owner, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(tools.selections[0]).toMatchObject({ status: 'chosen', overage: 12_000 });
    const overage = await call(app, owner, 'POST', `/api/projects/${projectId}/selections/${selection.id}/change-order`);
    expect(overage.json().changeOrder).toMatchObject({ amount: 12_000, reason: 'selection_overage', number: 2 });
    await call(app, owner, 'POST', `/api/projects/${projectId}/change-orders/${overage.json().changeOrder.id}/status`, { status: 'sent' });
    const decide = await app.inject({ method: 'POST', url: `/api/public/projects/${token}/change-orders/${overage.json().changeOrder.id}`, headers: { origin: ORIGIN }, payload: { decision: 'approved', name: 'Mrs. Rao' } });
    expect(decide.statusCode).toBe(200);
    const after = (await call(app, owner, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(after.changeSummary.revisedContract).toBe(2_114_460);
  });

  it('runs a snag list and RFIs with sign-off', async () => {
    const snag = await call(app, supervisor, 'POST', `/api/projects/${projectId}/punch`, { title: 'Wardrobe shutter not aligned', location: 'Master bedroom', trade: 'Carpenter', priority: 'high' });
    expect(snag.statusCode).toBe(201);
    const id = snag.json().item.id;
    const closed = await call(app, owner, 'PATCH', `/api/projects/${projectId}/punch/${id}`, { status: 'closed' });
    expect(closed.json().item.closedAt).toBeTruthy();
    const q = await call(app, supervisor, 'POST', `/api/projects/${projectId}/rfis`, { subject: 'Beam depth at staircase', question: 'Drawing shows 450 mm; site has 380 mm. Proceed?', askedTo: 'Structural consultant' });
    expect(q.statusCode).toBe(201);
    const ans = await call(app, owner, 'PATCH', `/api/projects/${projectId}/rfis/${q.json().rfi.id}`, { answer: 'Proceed with 380 mm and add a 12 mm bar.' });
    expect(ans.json().rfi).toMatchObject({ status: 'answered' });
  });

  it('tracks budget against purchase orders and moves linked stages on the timeline', async () => {
    const budget = await call(app, owner, 'PUT', `/api/projects/${projectId}/budget`, { lines: [{ costCode: 'Carpentry', budget: 400_000 }, { costCode: 'Electrical', budget: 150_000 }] });
    expect(budget.statusCode).toBe(200);
    const vendor = (await call(app, owner, 'POST', '/api/contacts', { name: 'Shree Plywood', kind: 'vendor', phone: '9876533333' })).json().contact;
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { projectId, vendorId: vendor?.id })).json().order;
    const save = await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, {
      vendorName: 'Shree Plywood',
      // Registered, so the GST is claimed back and the cost is the value before it.
      vendorGstin: '27AAPFU0939F1ZV',
      orderDate: '2027-02-02',
      costCode: 'Carpentry',
      items: [{ description: 'BWP ply 18 mm', unit: 'sheet', quantity: 20, rate: 3000, gstRate: 18 }],
    });
    expect(save.statusCode).toBe(200);
    // A draft is not a cost yet; it counts from the moment it goes to the vendor.
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    const tools = (await call(app, owner, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(tools.budget.find((b: { costCode: string }) => b.costCode === 'Carpentry')).toMatchObject({ budget: 400_000, committed: 60_000, remaining: 340_000 });

    const stages = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().stages as Array<{ id: string; plannedEnd: string; plannedStart: string }>;
    const [a, b] = stages;
    expect((await call(app, owner, 'PATCH', `/api/projects/${projectId}/stages/${b!.id}/schedule`, { dependsOnId: a!.id })).statusCode).toBe(200);
    expect((await call(app, owner, 'PATCH', `/api/projects/${projectId}/stages/${a!.id}/schedule`, { dependsOnId: b!.id })).statusCode).toBe(400);
    const newEnd = new Date(Date.parse(a!.plannedEnd) + 3 * 86_400_000).toISOString().slice(0, 10);
    await call(app, owner, 'PATCH', `/api/projects/${projectId}/stages/${a!.id}/schedule`, { plannedEnd: newEnd });
    const moved = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().stages.find((s: { id: string }) => s.id === b!.id);
    expect(moved.plannedEnd).toBe(new Date(Date.parse(b!.plannedEnd) + 3 * 86_400_000).toISOString().slice(0, 10));
  });

  it('turns the accepted quotation into a budget and purchase orders (Create PO from BOQ)', async () => {
    const q = (await call(app, owner, 'POST', '/api/quotations', { projectId })).json().quotation;
    const cat = (await call(app, owner, 'GET', '/api/quote-catalogue')).json();
    const ply = cat.items.find((i: { brand: string }) => i.brand === 'Greenply BWP');
    await call(app, owner, 'PATCH', `/api/quote-items/${ply.id}`, { ...ply, purchaseRate: 90 });
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, {
      title: 'Rao villa interiors',
      quoteDate: q.quoteDate,
      clientName: 'Mrs. Rao',
      items: [
        { section: 'Kitchen', description: ply.description, libraryItemId: ply.id, unit: 'sqft', quantity: 200, rate: 108, gstRate: 18 },
        { section: 'Living room', description: 'Gypsum false ceiling', unit: 'sqft', quantity: 300, rate: 110, gstRate: 18 },
      ],
    });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' })).statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/budget/from-quote`)).statusCode).toBe(200);
    const tools = (await call(app, owner, 'GET', `/api/projects/${projectId}/tools`)).json();
    expect(tools.budget.find((b: { costCode: string }) => b.costCode === 'Carpentry').budget).toBe(18000);
    // No purchase rate on the ceiling line: no made-up cost, the head is marked as an estimate and shows no margin.
    expect(tools.budget.find((b: { costCode: string }) => b.costCode === 'False ceiling')).toMatchObject({ budget: 0, quoted: 33000, margin: null, estimated: true });
    const boq = (await call(app, owner, 'GET', `/api/projects/${projectId}/boq`)).json().lines;
    expect(boq).toHaveLength(2);
    const po = await call(app, owner, 'POST', '/api/purchase-orders', { projectId, newVendor: { name: 'Century Ply Depot', phone: '9876588888' }, fromQuote: [{ quotationItemId: boq[0].id, quantity: 200 }] });
    expect(po.statusCode).toBe(201);
    const order = (await call(app, owner, 'GET', `/api/purchase-orders/${po.json().order.id}`)).json();
    expect(order.items[0]).toMatchObject({ quantity: 200, rate: 90, quotationItemId: boq[0].id });
    expect(order.order.costCode).toBe('Carpentry');
    const after = (await call(app, owner, 'GET', `/api/projects/${projectId}/boq`)).json().lines;
    expect(after[0].ordered).toBe(200);
    // No purchase rate for the ceiling: the PO takes the quoted 110 less 25% and says so in its notes.
    const po2 = await call(app, owner, 'POST', '/api/purchase-orders', { projectId, newVendor: { name: 'Gyproc Point' }, fromQuote: [{ quotationItemId: boq[1].id, quantity: 300 }] });
    const order2 = (await call(app, owner, 'GET', `/api/purchase-orders/${po2.json().order.id}`)).json();
    expect(order2.items[0].rate).toBe(83);
    expect(order2.order.notes).toContain('Confirm with the vendor');
    // The guessed rate is flagged and the order cannot go to the vendor until someone confirms it.
    expect(order2.items[0].rateEstimated).toBe(true);
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${po2.json().order.id}/status`, { status: 'sent' })).statusCode).toBe(400);
  });

  it('makes one task per trade from the accepted quotation, once', async () => {
    const res = await call(app, owner, 'POST', `/api/projects/${projectId}/tasks/from-quote`);
    expect(res.statusCode).toBe(200);
    expect(res.json().created).toBe(2);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/tasks/from-quote`)).json().created).toBe(0);
    const tasks = (await call(app, owner, 'GET', `/api/tasks?projectId=${projectId}&assigned=all`)).json();
    const titles = (tasks.tasks ?? tasks.items ?? []).map((x: { title: string }) => x.title);
    expect(titles).toEqual(expect.arrayContaining(['Carpentry: Rao villa', 'False ceiling: Rao villa']));
  });

  it('sets up a project started without a template from its accepted quotation, once', async () => {
    // How "Start project" used to make one: type 'custom', no stages, no payment plan.
    const pr = (await call(app, owner, 'POST', '/api/projects', { name: 'Iyer flat', clientName: 'Mr. Iyer', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json().project;
    const q = (await call(app, owner, 'POST', '/api/quotations', { projectId: pr.id })).json().quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, {
      title: 'Wardrobes and kitchen',
      quoteDate: q.quoteDate,
      clientName: 'Mr. Iyer',
      paymentTerms: '40% on booking\n50% on installation\n10% on handover',
      items: [{ section: 'Master bedroom', description: 'Sliding wardrobe, laminate finish', unit: 'sqft', quantity: 60, rate: 1500, gstRate: 18 }],
    });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' });
    const res = await call(app, owner, 'POST', `/api/projects/${pr.id}/setup-from-quote`, { quotationId: q.id });
    expect(res.statusCode).toBe(200);
    expect(res.json().done).toEqual(['stages', 'payment schedule', 'budget', 'tasks']);
    const view = (await call(app, owner, 'GET', `/api/projects/${pr.id}`)).json();
    expect(view.project.jobType).toBe('modular');
    expect(view.stages.length).toBeGreaterThan(0);
    expect(view.milestones.map((m: { percent: number }) => m.percent)).toEqual([40, 50, 10]);
    // "On installation" is tied to the installation stage, not to the first stage.
    const install = view.stages.find((st: { name: string }) => /installation/i.test(st.name));
    expect(view.milestones[1].stageId).toBe(install.id);
    const tools = (await call(app, owner, 'GET', `/api/projects/${pr.id}/tools`)).json();
    expect(tools.budget.map((b: { costCode: string }) => b.costCode)).toEqual(['Carpentry']);
    expect((await call(app, owner, 'POST', `/api/projects/${pr.id}/setup-from-quote`, {})).json().done).toEqual([]);
  });
});

describe('payment plan stages', () => {
  it('ties "materials reach site" to the end of factory work, not civil work', async () => {
    const { stageTriggers } = await import('../src/routes/projects.js');
    const names = ['Design sign-off', 'Site preparation and civil work', 'Electrical and plumbing', 'False ceiling', 'Carpentry and modular (factory)', 'Installation', 'Painting and polishing', 'Cleaning and handover'];
    const plan = stageTriggers([{ label: 'On booking', percent: 50, stage: null }, { label: 'When materials reach site', percent: 40, stage: null }, { label: 'On handover', percent: 10, stage: null }], names)!;
    expect(plan.map((p) => p.stage)).toEqual([null, 4, 7]);
  });
});
