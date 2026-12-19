import fs from 'node:fs';
const API = 'http://localhost:3100'; let cookie = '';
const c = async (path, opts = {}) => { const h = { origin: 'http://localhost:5174', cookie }; let body; if (opts.form) body = opts.form; else if (opts.json !== undefined) { h['content-type'] = 'application/json'; body = JSON.stringify(opts.json); }
  const r = await fetch(API + path, { method: opts.method || 'GET', headers: h, body }); const sc = r.headers.getSetCookie?.() || []; if (sc.length) cookie = sc.map((x) => x.split(';')[0]).join('; ');
  const t = await r.text(); if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + t.slice(0, 300)); return t ? JSON.parse(t) : {}; };
await c('/api/auth/sign-in/email', { method: 'POST', json: { email: 'meera@kaarigar.example', password: process.env.SITE_DEMO_PASSWORD } });
await c('/api/workspace', { method: 'PATCH', json: { legalName: 'Kaarigar Interiors LLP', addressLine: 'Office 4, Laxmi Chambers, Baner Road', state: 'MH', pincode: '411045', city: 'Pune', phone: '9822012345', email: 'studio@kaarigar.example' } });
const opts = await c('/api/quotations/options'); console.log('gst', opts.gstRates);
const g = opts.gstRates.includes(18) ? 18 : opts.gstRates[opts.gstRates.length - 1];
const deals = (await c('/api/deals')).deals; const kav = deals.find((d) => d.name === 'Kavya Iyer');
const q = (await c('/api/quotations', { method: 'POST', json: { dealId: kav.id, title: 'Kitchen and wardrobes, Villa 14' } })).quotation; console.log('quote', q.id);
const it = (section, description, unit, quantity, rate, hsnSac = '9403') => ({ section, description, unit, quantity, rate, discountPercent: 0, gstRate: g, hsnSac });
const items = [
  it('Kitchen', 'Modular kitchen base units, BWP plywood with acrylic shutters', 'rft', 16, 14500),
  it('Kitchen', 'Wall units with lift-up shutters', 'rft', 12, 9800),
  it('Kitchen', 'Quartz countertop, 20 mm, with backsplash', 'sqft', 38, 650, '6810'),
  it('Kitchen', 'Tall unit with pantry pull-out', 'nos', 1, 48000),
  it('Master bedroom', 'Sliding wardrobe, walnut veneer with cane panels', 'sqft', 84, 2200),
  it('Master bedroom', 'Bed back panel with fluted MDF and lighting', 'sqft', 60, 1350),
  it('Bedroom 2', 'Hinged wardrobe, laminate finish', 'sqft', 56, 1650),
  it('Living and dining', 'TV unit with fluted panel and storage', 'rft', 9, 7800),
];
await c('/api/quotations/' + q.id, { method: 'PUT', json: { title: 'Kitchen and wardrobes, Villa 14', quoteDate: '2026-12-19', validUntil: '2027-01-18', placeOfSupply: 'KA', clientName: 'Kavya Iyer', clientAddress: 'Villa 14, Prestige Lakeside, Whitefield, Bengaluru 560066', clientPhone: '9845012345', notes: 'Hardware: Hettich soft-close hinges and channels. Final colours as per the approved material board.', terms: opts.defaultTerms, paymentTerms: opts.defaultPaymentTerms, items } });
await c('/api/quotations/' + q.id + '/status', { method: 'POST', json: { status: 'sent' } });
const share = await c('/api/quotations/' + q.id + '/share', { method: 'POST', json: {} }); console.log('qtoken', share.token);
const up = async (file, title, category, mime) => { const fd = new FormData(); fd.append('title', title); fd.append('category', category); fd.append('dealId', kav.id); fd.append('file', new Blob([fs.readFileSync(file)], { type: mime }), file); return (await c('/api/documents', { method: 'POST', form: fd })).document; };
const d1 = await up('kitchen-layout-option-b.jpg', 'Kitchen and bedroom layout, option B', 'drawing', 'image/jpeg');
const d2 = await up('kitchen-3d.jpg', '3D view, kitchen and dining', '3d_view', 'image/jpeg');
const t1 = await c('/api/documents/' + d1.id + '/request-approval', { method: 'POST', json: {} }); console.log('dtoken', t1.token, 'doc', d1.id);
await c('/api/documents/' + d2.id + '/request-approval', { method: 'POST', json: {} });
const members = (await c('/api/members')).members; const mid = (n) => { const m = members.find((m) => JSON.stringify(m).includes(n)); return m?.userId || m?.id; };
const leads = (await c('/api/leads?status=all')).leads || []; const lid = (n) => leads.find((l) => l.name === n)?.id ?? null;
const ev = (title, type, s, e, extra = {}) => c('/api/calendar/events', { method: 'POST', json: { title, type, startAt: s, endAt: e, attendees: [], reminderMinutes: 30, ...extra } });
await ev('Design review with Kavya and her husband', 'client_meeting', '2026-12-20T10:00:00+05:30', '2026-12-20T11:00:00+05:30', { location: 'Studio, Baner', dealId: kav.id });
await ev('Showroom visit: Hettich and Merino', 'showroom_visit', '2026-12-21T15:00:00+05:30', '2026-12-21T16:30:00+05:30', { location: 'Hettich design centre, Aundh' });
await ev('Carpenter briefing for Rohan’s site', 'vendor_meeting', '2026-12-22T11:30:00+05:30', '2026-12-22T12:30:00+05:30');
await ev('Weekly studio review', 'internal', '2026-12-22T17:00:00+05:30', '2026-12-22T18:00:00+05:30', { recurrence: 'weekly' });
await ev('Tile selection with Pooja', 'client_meeting', '2026-12-23T12:00:00+05:30', '2026-12-23T13:00:00+05:30', { location: 'Nitco showroom, Banjara Hills' });
console.log('done');
