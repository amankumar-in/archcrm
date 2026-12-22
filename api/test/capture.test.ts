import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { firstPhone, matchBudget, matchConfiguration, matchService, mapRecord } from '../src/lib/capture.js';
import { nameFromSubject, parseLeadEmail, readLabelled } from '../src/lib/email-leads.js';
import { indiaMartTime, setIndiaMartFetch } from '../src/lib/indiamart.js';
import { setMetaFetch } from '../src/lib/meta.js';
import { metaWork } from '../src/routes/capture.js';
import { call, firmWithMember, freshApp, signUp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const json = (res: { json: () => unknown }) => res.json() as Record<string, any>;

describe('field mapping', () => {
  it('reads common field names and picklists', () => {
    const m = mapRecord({ full_name: 'Anil Kumar', mobile_no: '098765 43210', Email: 'anil@example.com', bhk: '3 BHK', budget: '₹12-15 lakh', 'What is your timeline?': 'Next month' });
    expect(m.name).toBe('Anil Kumar');
    expect(firstPhone(m.phone)).toBe('+919876543210');
    expect(m.extra).toEqual([{ label: 'What is your timeline?', value: 'Next month' }]);
    expect(matchConfiguration('3 BHK')).toBe('3bhk');
    expect(matchConfiguration('5+ bedrooms')).toBe('5bhk');
    expect(matchBudget('₹12-15 lakh')).toBe('10_20l');
    expect(matchBudget('1.2 cr')).toBe('a1cr');
    expect(matchBudget('7,50,000')).toBe('5_10l');
    expect(matchService('Need modular kitchen')).toBe('modular_kitchen');
    expect(firstPhone('12345, +91 99887 76655')).toBe('+919988776655');
  });

  it('formats IndiaMART times in IST', () => {
    expect(indiaMartTime(Date.UTC(2026, 0, 1, 11, 0, 0))).toBe('01-Jan-202616:30:00');
  });

  it('reads labelled lines and names from subjects', () => {
    const lead = readLabelled('Dear Partner,\nName : Kavita Joshi\nMobile: +91-9822012345\nEmail - kavita@example.com\nLocality: Kothrud\nRequirement:\nFull home interiors for 2BHK');
    expect(lead).toMatchObject({ name: 'Kavita Joshi', phone: '+91-9822012345', email: 'kavita@example.com', locality: 'Kothrud', message: 'Full home interiors for 2BHK' });
    expect(nameFromSubject('Fwd: Rahul Verma is interested in your listing')).toBe('Rahul Verma');
    expect(nameFromSubject('New enquiry from Sneha Patil for Interior Designers')).toBe('Sneha Patil');
  });
});

describe('lead sources', () => {
  let owner: Client;
  let sales: Client;
  let salesUserId: string;

  it('only firm admins can manage lead sources', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    expect((await call(app, sales, 'GET', '/api/lead-sources')).statusCode).toBe(403);
    const res = await call(app, owner, 'GET', '/api/lead-sources');
    expect(res.statusCode).toBe(200);
    expect(json(res).kinds.length).toBeGreaterThan(10);
    const members = json(await call(app, owner, 'GET', '/api/lead-assignment/options')).members as Array<{ id: string; name: string }>;
    salesUserId = members.find((m) => m.name === 'Member sales')!.id;
  });

  it('assigns website form leads by round robin and saves UTM details', async () => {
    const ownerId = json(await call(app, owner, 'GET', '/api/lead-assignment/options')).members.find((m: any) => m.name === 'Asha Rao').id;
    const rules = await call(app, owner, 'PUT', '/api/lead-assignment', {
      rules: [{ name: 'Website leads', sources: ['website'], method: 'round_robin', userIds: [salesUserId, ownerId] }],
    });
    expect(rules.statusCode).toBe(200);

    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form' }));
    const token = created.source.token as string;
    expect(created.source.links.formUrl).toContain(`/f/${token}`);

    const form = await app.inject({ method: 'GET', url: `/api/capture/forms/${token}`, headers: { origin: 'https://studio.example.com' } });
    expect(form.statusCode).toBe(200);
    expect(form.headers['access-control-allow-origin']).toBe('https://studio.example.com');

    const first = await app.inject({
      method: 'POST',
      url: `/api/capture/forms/${token}`,
      headers: { origin: 'https://studio.example.com' },
      payload: { name: 'Meera Nair', phone: '9845012345', city: 'Bengaluru', message: 'Kitchen and wardrobes', utm_source: 'instagram', utm_campaign: 'diwali', landing_page: 'https://studio.example.com/kitchens' },
    });
    expect(first.statusCode).toBe(201);
    const second = await app.inject({
      method: 'POST',
      url: `/api/capture/forms/${token}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'name=Arjun+Rao&phone=9845098450&service=Renovation',
    });
    expect(second.statusCode).toBe(201);

    const list = json(await call(app, owner, 'GET', '/api/leads?source=website')).leads as Array<{ id: string; name: string; ownerName: string }>;
    const meera = list.find((l) => l.name === 'Meera Nair')!;
    const arjun = list.find((l) => l.name === 'Arjun Rao')!;
    expect(meera.ownerName).toBe('Member sales');
    expect(arjun.ownerName).toBe('Asha Rao');
    const detail = json(await call(app, owner, 'GET', `/api/leads/${meera.id}`)).lead;
    expect(detail).toMatchObject({ utmSource: 'instagram', utmCampaign: 'diwali', landingPage: 'https://studio.example.com/kitchens', leadSourceId: created.source.id });
    expect(detail.nextFollowUpAt).toBeTruthy();
  });

  it('adds a repeat enquiry to the open lead instead of creating a duplicate', async () => {
    const sources = json(await call(app, owner, 'GET', '/api/lead-sources')).sources as Array<{ kind: string; token: string; id: string }>;
    const form = sources.find((s) => s.kind === 'website_form')!;
    const again = await app.inject({ method: 'POST', url: `/api/capture/forms/${form.token}`, payload: { name: 'Meera N', phone: '+91 98450 12345' } });
    expect(again.statusCode).toBe(201);
    const list = json(await call(app, owner, 'GET', '/api/leads?q=98450 12345')).leads;
    expect(list).toHaveLength(1);
    const detail = json(await call(app, owner, 'GET', `/api/leads/${list[0].id}`));
    expect(detail.activities.some((a: any) => a.type === 'enquiry')).toBe(true);
    const log = json(await call(app, owner, 'GET', `/api/lead-sources/${form.id}`)).events;
    expect(log[0].outcome).toBe('merged');
  });

  it('rejects form posts without a valid phone and ignores the honeypot', async () => {
    const sources = json(await call(app, owner, 'GET', '/api/lead-sources')).sources as Array<{ kind: string; token: string }>;
    const token = sources.find((s) => s.kind === 'website_form')!.token;
    expect((await app.inject({ method: 'POST', url: `/api/capture/forms/${token}`, payload: { name: 'X', phone: '123' } })).statusCode).toBe(400);
    const bot = await app.inject({ method: 'POST', url: `/api/capture/forms/${token}`, payload: { name: 'Bot', phone: '9811111111', company_website: 'spam.example' } });
    expect(bot.statusCode).toBe(200);
    expect(json(await call(app, owner, 'GET', '/api/leads?q=9811111111')).leads).toHaveLength(0);
  });

  it('receives Google Ads lead form webhooks with the right key only', async () => {
    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'google_ads' }));
    const detail = json(await call(app, owner, 'GET', `/api/lead-sources/${created.source.id}`));
    const url = new URL(detail.source.links.webhookUrl).pathname;
    const payload = {
      lead_id: 'TeSter-123-ABCDEFGHIJKLMNOPQRSTUVWXYZ-abcdefghijklmnopqrstuvwxyz-0123456789-AaBb',
      api_version: '1.0',
      form_id: 40000000000,
      campaign_id: 20000000000,
      google_key: detail.googleKey,
      is_test: true,
      gcl_id: 'TeSter-123',
      user_column_data: [
        { column_id: 'FULL_NAME', string_value: 'Sanjay Gupta' },
        { column_id: 'PHONE_NUMBER', string_value: '+919900112233' },
        { column_id: 'CITY', string_value: 'Delhi' },
        { column_name: 'Which rooms?', string_value: 'Living and kitchen', column_id: 'CUSTOM_1' },
      ],
    };
    expect((await app.inject({ method: 'POST', url, payload: { ...payload, google_key: 'wrong' } })).statusCode).toBe(403);
    const ok = await app.inject({ method: 'POST', url, payload });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({});
    // Google may deliver twice; the second is ignored.
    expect((await app.inject({ method: 'POST', url, payload })).statusCode).toBe(200);
    const leads = json(await call(app, owner, 'GET', '/api/leads?source=google_ads')).leads;
    expect(leads).toHaveLength(1);
    const lead = json(await call(app, owner, 'GET', `/api/leads/${leads[0].id}`)).lead;
    expect(lead).toMatchObject({ isTest: true, clickId: 'TeSter-123', campaign: 'Campaign 20000000000', city: 'Delhi' });
    expect(lead.requirements).toContain('Which rooms?: Living and kitchen');
  });

  it('receives IndiaMART pushes and pulls without saving the same enquiry twice', async () => {
    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'indiamart' }));
    const url = new URL(created.source.links.webhookUrl).pathname;
    const record = {
      UNIQUE_QUERY_ID: '621654886',
      QUERY_TYPE: 'B',
      QUERY_TIME: '2026-12-19 11:17:14',
      SENDER_NAME: 'Prabhat',
      SENDER_MOBILE: '+91-9811122233',
      SENDER_EMAIL: 'prabhat@example.com',
      SUBJECT: 'Requirement for Modular Kitchen',
      SENDER_CITY: 'Noida',
      SENDER_STATE: 'Uttar Pradesh',
      QUERY_PRODUCT_NAME: 'Modular Kitchen',
      QUERY_MESSAGE: 'Need L-shaped kitchen',
    };
    expect((await app.inject({ method: 'POST', url, payload: { CODE: 200, STATUS: 'SUCCESS', RESPONSE: record } })).statusCode).toBe(200);
    expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(200); // IndiaMART's Test button

    await call(app, owner, 'PATCH', `/api/lead-sources/${created.source.id}`, { pullKey: 'pull-key-123' });
    let requested = '';
    setIndiaMartFetch(async (input) => {
      requested = String(input);
      return new Response(JSON.stringify({ CODE: 200, STATUS: 'SUCCESS', TOTAL_RECORDS: 2, RESPONSE: [record, { ...record, UNIQUE_QUERY_ID: '621654887', SENDER_NAME: 'Ritu', SENDER_MOBILE: '+91-9811122244', SENDER_EMAIL: 'ritu@example.com' }] }));
    });
    const pulled = json(await call(app, owner, 'POST', `/api/lead-sources/${created.source.id}/pull`, {}));
    expect(requested).toContain('glusr_crm_key=pull-key-123');
    expect(pulled).toMatchObject({ received: 2, created: 1 });
    const leads = json(await call(app, owner, 'GET', '/api/leads?source=indiamart')).leads;
    expect(leads.map((l: any) => l.name).sort()).toEqual(['Prabhat', 'Ritu']);
    expect(leads.find((l: any) => l.name === 'Prabhat').service).toBe('modular_kitchen');
    // Within 5 minutes IndiaMART would refuse, so we do too.
    expect((await call(app, owner, 'POST', `/api/lead-sources/${created.source.id}/pull`, {})).statusCode).toBe(429);
  });

  it('accepts portal webhooks as query parameters (JustDial style)', async () => {
    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'justdial' }));
    const url = new URL(created.source.links.webhookUrl);
    const res = await app.inject({ method: 'GET', url: `${url.pathname}?leadid=JD123&prefix=Mr&name=Vikas&mobile=9820098200&category=Interior%20Designers&city=Mumbai&area=Andheri` });
    expect(res.statusCode).toBe(200);
    const leads = json(await call(app, owner, 'GET', '/api/leads?source=justdial')).leads;
    expect(leads[0]).toMatchObject({ name: 'Mr Vikas', city: 'Mumbai', locality: 'Andheri' });
  });

  it('accepts leads through the lead API with a key', async () => {
    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'api' }));
    expect(created.apiKey).toMatch(/^ak_/);
    const send = (key: string, payload: object) => app.inject({ method: 'POST', url: '/api/capture/v1/leads', headers: { authorization: `Bearer ${key}` }, payload });
    expect((await send('ak_wrong', { name: 'A', phone: '9876512345' })).statusCode).toBe(401);
    expect((await send(created.apiKey, { name: 'A' })).statusCode).toBe(400);
    const ok = await send(created.apiKey, { name: 'Deepa Iyer', phone: '9876512345', source: 'instagram', utm_campaign: 'reels', answers: { 'Possession date': 'March 2027' }, external_id: 'site-77' });
    expect(ok.statusCode).toBe(201);
    expect((await send(created.apiKey, { name: 'Deepa Iyer', phone: '9876512345', external_id: 'site-77' })).json().outcome).toBe('repeat');
    const lead = json(await call(app, owner, 'GET', `/api/leads/${ok.json().leadId}`)).lead;
    expect(lead).toMatchObject({ source: 'instagram', utmCampaign: 'reels' });
    expect(lead.requirements).toContain('Possession date: March 2027');
    // A rotated key stops the old one working.
    const rotated = json(await call(app, owner, 'POST', `/api/lead-sources/${created.source.id}/rotate`));
    expect((await send(created.apiKey, { name: 'B', phone: '9876512399' })).statusCode).toBe(401);
    expect((await send(rotated.apiKey, { name: 'B', phone: '9876512399' })).statusCode).toBe(201);
  });

  it('reads forwarded portal emails', async () => {
    const created = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'email' }));
    const address = created.source.links.emailAddress as string;
    expect(address).toMatch(/@leads\.example\.com$/);
    const raw = [
      'From: Sulekha <leads@sulekha.com>',
      `To: ${address}`,
      'Subject: New enquiry from Nisha Kapoor for Interior Designers',
      'Message-ID: <abc123@sulekha.com>',
      'Content-Type: text/plain; charset=utf-8',
      '',
      'Customer Name: Nisha Kapoor',
      'Mobile: 9890011223',
      'Location: Hyderabad',
      'Requirement: 2 BHK full interiors, budget 8 lakh',
      '',
      'Sulekha customer care: 1800 123 4567',
    ].join('\r\n');
    expect((await app.inject({ method: 'POST', url: '/api/capture/email', headers: { 'content-type': 'message/rfc822' }, payload: raw })).statusCode).toBe(401);
    const res = await app.inject({ method: 'POST', url: '/api/capture/email', headers: { 'content-type': 'message/rfc822', 'x-inbound-secret': 'inbound-secret' }, payload: raw });
    expect(res.json()).toMatchObject({ outcome: 'created' });
    const leads = json(await call(app, owner, 'GET', '/api/leads?source=sulekha')).leads;
    expect(leads[0]).toMatchObject({ name: 'Nisha Kapoor', phone: '+919890011223', city: 'Hyderabad' });

    const gmail = ['From: Gmail Team <forwarding-noreply@google.com>', `To: ${address}`, 'Subject: (#123456789) Gmail Forwarding Confirmation - Receive Mail from studio@gmail.com', 'Content-Type: text/plain', '', 'Confirmation code: 123456789', 'https://mail-settings.google.com/mail/vf-abc'].join('\r\n');
    await app.inject({ method: 'POST', url: '/api/capture/email', headers: { 'content-type': 'message/rfc822', 'x-inbound-secret': 'inbound-secret' }, payload: gmail });
    const detail = json(await call(app, owner, 'GET', `/api/lead-sources/${created.source.id}`));
    expect(detail.source.lastError).toContain('123456789');
  });

  it('parses HTML-only portal emails', async () => {
    const parsed = await parseLeadEmail(
      ['From: 99acres <noreply@99acres.com>', 'To: x@leads.example.com', 'Subject: Response on your listing', 'Content-Type: text/html', '', '<table><tr><td>Name</td><td>Gaurav Singh</td></tr><tr><td>Mobile</td><td>+91 98111 22334</td></tr><tr><td>Email</td><td>gaurav@example.com</td></tr></table>'].join('\r\n'),
    );
    expect(parsed.portal).toBe('99acres');
    expect(parsed.lead).toMatchObject({ name: 'Gaurav Singh', email: 'gaurav@example.com' });
    expect(firstPhone(parsed.lead.phone)).toBe('+919811122334');
  });

  it('sends test leads marked as tests, and pausing stops real leads', async () => {
    const sources = json(await call(app, owner, 'GET', '/api/lead-sources')).sources as Array<{ kind: string; id: string; token: string }>;
    const form = sources.find((s) => s.kind === 'website_form')!;
    const test = json(await call(app, owner, 'POST', `/api/lead-sources/${form.id}/test`));
    expect(test.outcome).toBe('test');
    const lead = json(await call(app, owner, 'GET', `/api/leads/${test.leadId}`)).lead;
    expect(lead.isTest).toBe(true);
    expect(lead.name).toMatch(/^Test lead/);
    await call(app, owner, 'PATCH', `/api/lead-sources/${form.id}`, { paused: true });
    expect((await app.inject({ method: 'POST', url: `/api/capture/forms/${form.token}`, payload: { name: 'Late', phone: '9822233344' } })).statusCode).toBe(404);
    const status = json(await call(app, owner, 'GET', `/api/lead-sources/${form.id}`)).source.status;
    expect(status).toBe('paused');
  });

  it('keeps firms apart', async () => {
    const other = await signUp(app, 'Other Owner', 'other@example.com');
    other.workspaceId = json(await call(app, other, 'POST', '/api/workspaces', { name: 'Other Studio', firmType: 'interior_design' })).workspace.id;
    const mine = json(await call(app, owner, 'GET', '/api/lead-sources')).sources[0];
    expect((await call(app, other, 'GET', `/api/lead-sources/${mine.id}`)).statusCode).toBe(404);
  });
});

describe('Meta lead ads', () => {
  let owner: Client;
  let sourceId: string;

  it('connects with Facebook, subscribes Pages and reads leads from the webhook', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const graphCalls: string[] = [];
    setMetaFetch(async (input, init) => {
      const url = String(input);
      graphCalls.push(`${init?.method ?? 'GET'} ${url}`);
      const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
      if (url.includes('oauth/access_token') && url.includes('code=')) return reply({ access_token: 'short' });
      if (url.includes('oauth/access_token')) return reply({ access_token: 'long-user-token', expires_in: 5184000 });
      if (url.includes('/me?')) return reply({ id: '100', name: 'Asha Rao' });
      if (url.includes('/me/accounts')) return reply({ data: [{ id: '555', name: 'Rao Interiors', access_token: 'page-token', tasks: ['ADVERTISE', 'MANAGE'] }] });
      if (url.includes('/555/subscribed_apps')) return reply({ success: true });
      if (url.includes('/9001?')) return reply({ name: 'Free design consultation' });
      if (url.includes('/555/leadgen_forms')) return reply({ data: [{ id: '9001', name: 'Free design consultation' }] });
      if (url.includes('/9001/leads'))
        return reply({ data: [{ id: '777', form_id: '9001', field_data: [{ name: 'full_name', values: ['Rekha Menon'] }, { name: 'phone_number', values: ['+919812345678'] }] }, { id: '778', form_id: '9001', field_data: [{ name: 'full_name', values: ['Vikram Shah'] }, { name: 'phone_number', values: ['+919812345679'] }] }] });
      if (url.includes('/777?'))
        return reply({
          id: '777',
          ad_id: '1',
          ad_name: 'Kitchen reel',
          adset_name: 'Pune 25-45',
          campaign_name: 'Diwali kitchens',
          form_id: '9001',
          platform: 'ig',
          field_data: [
            { name: 'full_name', values: ['Rekha Menon'] },
            { name: 'phone_number', values: ['+919812345678'] },
            { name: 'city', values: ['Pune'] },
            { name: 'what_is_your_budget?', values: ['10-20 lakh'] },
          ],
        });
      return new Response(JSON.stringify({ error: { message: 'unexpected ' + url, code: 1 } }), { status: 400 });
    });

    sourceId = json(await call(app, owner, 'POST', '/api/lead-sources', { kind: 'meta' })).source.id;
    expect((await call(app, owner, 'POST', '/api/lead-sources', { kind: 'meta' })).statusCode).toBe(409);
    const { url } = json(await call(app, owner, 'POST', `/api/lead-sources/${sourceId}/meta/connect`));
    const state = new URL(url).searchParams.get('state')!;
    expect(new URL(url).searchParams.get('scope')).toContain('leads_retrieval');

    const back = await app.inject({ method: 'GET', url: `/api/integrations/meta/callback?code=abc&state=${encodeURIComponent(state)}` });
    expect(back.statusCode).toBe(302);
    expect(back.headers.location).toContain('meta=connected');
    const forged = await app.inject({ method: 'GET', url: `/api/integrations/meta/callback?code=abc&state=${encodeURIComponent(state.slice(0, -2) + 'xx')}` });
    expect(forged.headers.location).toContain('meta=expired');

    const pages = json(await call(app, owner, 'GET', `/api/lead-sources/${sourceId}/meta/pages`)).pages;
    expect(pages).toEqual([{ id: '555', name: 'Rao Interiors', canAdvertise: true, selected: false }]);
    expect((await call(app, owner, 'PUT', `/api/lead-sources/${sourceId}/meta/pages`, { pageIds: ['555'] })).statusCode).toBe(200);
    expect(graphCalls.some((c) => c.startsWith('POST') && c.includes('/555/subscribed_apps'))).toBe(true);
    expect(json(await call(app, owner, 'GET', `/api/lead-sources/${sourceId}`)).source.status).toBe('waiting');

    // Webhook verification handshake.
    const verify = await app.inject({ method: 'GET', url: '/api/capture/meta/webhook?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=4242' });
    expect(verify.body).toBe('4242');
    expect((await app.inject({ method: 'GET', url: '/api/capture/meta/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1' })).statusCode).toBe(403);

    const body = JSON.stringify({ object: 'page', entry: [{ id: '555', time: 1, changes: [{ field: 'leadgen', value: { leadgen_id: '777', page_id: '555', form_id: '9001', ad_id: '1', created_time: 1 } }] }] });
    const unsigned = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', headers: { 'content-type': 'application/json' }, payload: body });
    expect(unsigned.statusCode).toBe(401);
    const signature = 'sha256=' + createHmac('sha256', 'test-app-secret').update(body).digest('hex');
    const res = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature }, payload: body });
    expect(res.statusCode).toBe(200);
    await metaWork();
    // Meta retries: a second delivery must not create a second lead.
    await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature }, payload: body });
    await metaWork();

    const leads = json(await call(app, owner, 'GET', '/api/leads?source=instagram')).leads;
    expect(leads).toHaveLength(1);
    const lead = json(await call(app, owner, 'GET', `/api/leads/${leads[0].id}`)).lead;
    expect(lead).toMatchObject({ name: 'Rekha Menon', campaign: 'Diwali kitchens', adSet: 'Pune 25-45', adName: 'Kitchen reel', formName: 'Free design consultation', externalId: '777', budget: '10_20l' });

    // Fetch now reads the forms' recent leads without waiting for the webhook, and skips the one already received.
    const fetched = await call(app, owner, 'POST', `/api/lead-sources/${sourceId}/meta/fetch`);
    expect(fetched.statusCode).toBe(200);
    expect(json(fetched)).toEqual({ found: 2, added: 1 });
    expect(json(await call(app, owner, 'GET', '/api/leads?q=Vikram')).leads).toHaveLength(1);
  });
});
