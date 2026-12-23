import { describe, expect, it } from 'vitest';
import { dateOrder, readArea, readBudget, readDate, readEmails, readOption, readPhones, configurationWords, serviceWords, sourceWords, statusWords, importStatuses } from '../src/modules/import-read.js';
import { findHeadings, placeColumns } from '../src/modules/import-columns.js';
import { offeredTo } from '../src/modules/firm-kinds.js';
import { leadSources, serviceTypes } from '../src/modules/lead-options.js';

const interior = offeredTo('interior_design');
const architect = offeredTo('architecture');

describe('reading what people type in a spreadsheet', () => {
  it('finds the budget range that holds the amount', () => {
    const band = (s: string, unit: number | null = null, of = interior) => readBudget(s, of.budgets, unit)?.value ?? null;
    for (const s of ['12 lakh', '12L', '12 lacs', 'Rs 12,00,000', '₹12,00,000/-', '1200000', '12.5 Lakhs', '१२ लाख', '10-20 lakh', 'approx 12 lakh', '12']) expect([s, band(s)]).toEqual([s, '10_20l']);
    expect(band('10 lakh')).toBe('10_20l');
    expect(band('upto 10 lakh')).toBe('5_10l');
    expect(band('below 5 lakh')).toBe('u5l');
    expect(band('75k')).toBe('u5l');
    expect(band('15-25 lakh')).toBe('10_20l');
    expect(band('50L - 1Cr')).toBe('50l_1cr');
    expect(band('50 - 1 cr')).toBe('50l_1cr');
    expect(band('1.5 cr')).toBe('a1cr');
    expect(band('above 1 crore')).toBe('a1cr');
    expect(band('15', 1e5)).toBe('10_20l');
    // An architecture practice has its own ranges; an amount below them still has one.
    expect(band('1.5 cr', null, architect)).toBe('1_2cr');
    expect(band('12 lakh', null, architect)).toBe('10_20l');
    for (const s of ['as discussed', '3 BHK 12 lakh 2 baths', 'open', '500', '0']) expect([s, band(s)]).toEqual([s, null]);
    expect(readBudget('₹10–20 lakh', interior.budgets)).toMatchObject({ value: '10_20l', exact: true });
    expect(readBudget('12 lakh', interior.budgets)).toMatchObject({ exact: false, guess: false });
    expect(readBudget('12', interior.budgets)).toMatchObject({ guess: true });
  });

  it('matches sources, services, home sizes and statuses as a person would', () => {
    const source = (s: string) => readOption(s, leadSources, leadSources, sourceWords)?.value ?? null;
    expect(['Insta', 'instagram ad', 'IG', 'FB', 'Facebook lead form', 'Google', 'Just Dial', 'Ref', 'Reference - Mr Shah', 'walk in', 'Walk-In', '99 Acres', 'WhatsApp', 'Hoarding at Baner', 'Google Maps'].map(source)).toEqual(['instagram', 'instagram', 'instagram', 'facebook', 'facebook', 'google_ads', 'justdial', 'referral', 'referral', 'walk_in', 'walk_in', '99acres', 'whatsapp', null, null]);
    expect(readOption('Insta', leadSources, leadSources, sourceWords)?.exact).toBe(true);
    expect(readOption('Instagram ad', leadSources, leadSources, sourceWords)?.exact).toBe(false);
    const service = (s: string, of = interior) => readOption(s, of.services, serviceTypes, serviceWords)?.value ?? null;
    expect(service('Modular kitchen and wardrobes')).toBe('modular_kitchen');
    expect(service('Wardrobe + kitchen')).toBe('wardrobes');
    expect(service('Kitchen')).toBe('modular_kitchen');
    expect(service('Interior')).toBe('full_home');
    expect(service('Interior', architect)).toBe('interior_design');
    expect(service('House plan and elevation', architect)).toBe('architecture');
    expect(service('Vastu')).toBeNull();
    const size = (s: string) => readOption(s, [{ key: '2bhk', label: '2 BHK' }, { key: '3bhk', label: '3 BHK' }, { key: '5bhk', label: '5+ BHK' }], undefined, configurationWords)?.value ?? null;
    expect(['3BHK', '3 bhk flat', '3', '6 bhk', '2.5 BHK'].map(size)).toEqual(['3bhk', '3bhk', '3bhk', '5bhk', null]);
    const status = (s: string) => readOption(s, importStatuses, importStatuses, statusWords)?.value ?? null;
    expect(['Interested', 'Not interested', 'RNR', 'On hold', 'fresh', 'Won'].map(status)).toEqual(['contacted', 'unqualified', 'attempting', 'not_now', 'new', null]);
  });

  it('reads dates day first, unless the column is month first', () => {
    const d = (s: string, o: 'dm' | 'md' = 'dm') => readDate(s, o, '2026-12-23')?.date ?? null;
    for (const s of ['5/12/2026', '05-12-26', '5.12.2026', '5 Dec 2026', '5-Dec-26', '5th December 2026', 'Dec 5, 2026', '2026-12-05', 'Sat, 5 Dec 2026', '46361']) expect([s, d(s)]).toEqual([s, '2026-12-05']);
    expect(d('12/5/2026', 'md')).toBe('2026-12-05');
    expect(d('12/25/2026')).toBe('2026-12-25');
    expect(d('5 Jan')).toBe('2027-01-05');
    expect(d('Mar 2027')).toBe('2027-03-01');
    expect(readDate('5/12/2026 4:30 pm')).toMatchObject({ date: '2026-12-05', time: '16:30' });
    for (const s of ['31/2/2026', 'next month', 'ASAP', '12']) expect([s, d(s)]).toEqual([s, null]);
    expect(dateOrder(['12/25/2026', '1/2/2026'])).toEqual({ order: 'md', mixed: false });
    expect(dateOrder(['25/12/2026', '12/25/2026'])).toEqual({ order: 'dm', mixed: true });
  });

  it('takes phones, e-mails and areas out of a messy cell and says what is left', () => {
    expect(readPhones('98200 11111 / 9820022222')).toEqual({ phones: ['+919820011111', '+919820022222'], rest: '' });
    expect(readPhones('+91-98200-11111').phones).toEqual(['+919820011111']);
    expect(readPhones('0091 98200 11111').phones).toEqual(['+919820011111']);
    expect(readPhones('9820011111.0').phones).toEqual(['+919820011111']);
    expect(readPhones('९८२०० ११११1').phones).toEqual(['+919820011111']);
    expect(readPhones('98200 11111 (wife)')).toEqual({ phones: ['+919820011111'], rest: '98200 11111 (wife)' });
    expect(readPhones('9.82001E+09')).toEqual({ phones: [], rest: '9.82001E+09' });
    expect(readEmails('Asha <asha@example.com>, b@example.in')).toEqual({ emails: ['asha@example.com', 'b@example.in'], rest: 'Asha' });
    expect(readArea('1,200 sq.ft')).toEqual({ value: 1200, exact: true });
    expect(readArea('100 sqm')).toEqual({ value: 1076, exact: false });
    expect(readArea('2 floors')).toBeNull();
  });

  it('finds the headings under a title row and places each column', () => {
    const cells = [['Enquiry register 2026', '', ''], ['', '', ''], ['Sr No', 'Client Name', 'Mob No.', 'Area', 'Remarks'], ['1', 'Asha', '9820011111', 'Andheri', 'Call later']];
    expect(findHeadings(cells, 'leads', [])).toBe(2);
    expect(findHeadings([['Asha', '9820011111', 'Pune']], 'leads', [])).toBe(-1);
    const all = new Set(['name', 'phone', 'altPhone', 'email', 'locality', 'carpetArea', 'requirements', 'source', 'service', 'budget', 'createdAt', 'city']);
    const place = (h: string[], rows: string[][]) => placeColumns(h, rows, 'leads', all, [], (f, v) => f === 'service' && /kitchen/i.test(v));
    expect(place(cells[2]!, cells.slice(3))).toEqual(['skip', 'name', 'phone', 'locality', 'requirements']);
    expect(place(['Name', 'Contact', 'Area', 'Flat no'], [['Asha', '9820011111', '1200', 'B-204']])).toEqual(['name', 'phone', 'carpetArea', 'keep']);
    expect(place(['Name', 'Phone', 'Requirement'], [['Asha', '9820011111', 'Call after Diwali about the terrace']])).toEqual(['name', 'phone', 'requirements']);
    expect(place(['Name', 'Phone', 'Requirement'], [['Asha', '9820011111', 'Modular kitchen']])).toEqual(['name', 'phone', 'service']);
    expect(place(['', '', ''], [['Asha Rao', '9820011111', '12 lakh'], ['Ravi', '9820022222', '8 lakh']])).toEqual(['name', 'phone', 'budget']);
    expect(place(['नाम', 'मोबाइल नंबर'], [['आशा', '9820011111']])).toEqual(['name', 'phone']);
  });
});
