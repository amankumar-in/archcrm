// Reads what people type in spreadsheets: "12 lakh", "Insta", "3bhk", "5/12/26", "98200 11111 / 98200 22222". Each
// reader says what the value is, and whether anything in the cell was left over, so that no words are lost.
import { budgetBands, leadStatuses } from './lead-options.js';
import { normalizePhone } from '../lib/phone.js';

export type Option = { key: string; label: string };
/** exact: the value says all the cell said. guess: a unit or a year was assumed, so the person is shown it. */
export interface Found<T> { value: T; exact: boolean; guess?: boolean }

const DEVANAGARI = '०१२३४५६७८९';
/** Hindi digits as 0-9, odd spaces and dashes made plain. */
export const plain = (s: string) =>
  s
    .replace(/[०-९]/g, (d) => String(DEVANAGARI.indexOf(d)))
    .replace(/[\u00A0\u2000-\u200B\u202F\u3000]/g, ' ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[ \t]+/g, ' ')
    .trim();
/** How two words are compared: "Rs. 12 Lakh " and "rs 12 lakh" are the same. */
export const wordKey = (s: string) => plain(s).toLowerCase().replace(/[.\s,;:!]+$/g, '').replace(/\s+/g, ' ');
const bare = (s: string) => wordKey(s).replace(/&/g, ' and ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

// ---------- Money ----------
const UNIT = String.raw`(crores?|crs?|करोड़|करोड|lakhs?|lacs?|laks?|lk|l|लाख|thousand|k|हजार|हज़ार)`;
const times = (u: string | undefined): number | null => (!u ? null : /^(cr|करोड)/.test(u) ? 1e7 : /^(l|लाख)/.test(u) ? 1e5 : 1e3);

/** "12 lakh", "15-20L", "Rs 12,00,000", "above 1 cr" as a range in rupees. A bare "12" is read as lakh, and says so. */
export function readMoney(text: string, unitHint: number | null = null): { lo: number; hi: number; guess: boolean } | null {
  const s = plain(text)
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/₹|\brs\b\.?|\binr\b|\/-|रुपये|रु\.?/g, ' ')
    .replace(/(\d)\s*(?:to|se|से)\s*(?=\d)/g, '$1-')
    .replace(/(\d)\s*\/\s*(?=\d)/g, '$1-');
  // The same letters inside a word are not a unit: "12 living rooms" is not 12 lakh.
  const nums = [...s.matchAll(new RegExp(String.raw`(\d+(?:\.\d+)?)\s*(?:${UNIT}(?![\p{L}\p{M}]))?`, 'gu'))].map((m) => ({ n: Number(m[1]), unit: times(m[2]) }));
  if (!nums.length || nums.length > 2) return null;
  let guess = false;
  const last = nums.at(-1)!;
  const rupees = (x: { n: number; unit: number | null }, first: boolean): number | null => {
    if (x.unit) return x.n * x.unit;
    if (first && nums.length === 2 && last.unit) {
      // "50-1 cr" is 50 lakh to 1 crore.
      return last.unit === 1e7 && x.n > last.n ? x.n * 1e5 : x.n * last.unit;
    }
    if (unitHint && x.n < 1000) return x.n * unitHint;
    if (x.n >= 1000) return x.n;
    if (x.n > 0 && x.n < 100) {
      guess = true;
      return x.n * 1e5;
    }
    return null;
  };
  const values = nums.map((x, i) => rupees(x, i === 0));
  if (values.some((v) => v === null || v === 0)) return null;
  const [a, b] = values as number[];
  if (b !== undefined) return a! <= b ? { lo: a!, hi: b, guess } : { lo: b, hi: a!, guess };
  if (/\b(under|below|less|up ?to|upto|max|maximum|within|not more)\b|<|से कम|तक/.test(s)) return { lo: 0, hi: a!, guess };
  if (/\b(above|over|more than|min|minimum|at ?least|starting|onwards?)\b|>|\+|से ज्यादा|से अधिक/.test(s)) return { lo: a!, hi: Infinity, guess };
  return { lo: a!, hi: a!, guess };
}

const L = 1e5;
const bandEnds: Record<(typeof budgetBands)[number]['key'], [number, number]> = {
  u5l: [0, 5 * L], '5_10l': [5 * L, 10 * L], '10_20l': [10 * L, 20 * L], '20_35l': [20 * L, 35 * L], '35_50l': [35 * L, 50 * L], '50l_1cr': [50 * L, 100 * L],
  a1cr: [100 * L, Infinity], '1_2cr': [100 * L, 200 * L], '2_5cr': [200 * L, 500 * L], a5cr: [500 * L, Infinity],
};

/** The budget range that holds the amount: one the firm is offered if there is one, else any. */
export function readBudget(text: string, offered: readonly Option[], unitHint: number | null = null): Found<string> | null {
  const m = readMoney(text, unitHint);
  if (!m) return null;
  const all = [...offered.map((o) => o.key), ...budgetBands.map((b) => b.key).filter((k) => !offered.some((o) => o.key === k))] as Array<keyof typeof bandEnds>;
  const same = all.find((k) => bandEnds[k][0] === m.lo && bandEnds[k][1] === m.hi);
  if (same) return { value: same, exact: true, guess: m.guess };
  const share = (k: keyof typeof bandEnds) => {
    const [lo, hi] = bandEnds[k];
    if (m.lo === m.hi) return m.lo >= lo && m.lo < hi ? 1 : 0;
    // "Up to 10 lakh" is about the 10, "above 1 crore" about the 1.
    if (m.lo === 0) return m.hi > lo && m.hi <= hi ? 1 : 0;
    if (m.hi === Infinity) return m.lo >= lo && m.lo < hi ? 1 : 0;
    return Math.max(0, Math.min(hi, m.hi) - Math.max(lo, m.lo)) / (m.hi - m.lo);
  };
  let best: keyof typeof bandEnds | null = null;
  for (const k of all) if (share(k) > (best ? share(best) + 1e-9 : 0)) best = k;
  return best ? { value: best, exact: false, guess: m.guess } : null;
}

export function readNumber(text: string): number | null {
  const s = plain(text).replace(/₹|\brs\b\.?|\binr\b|\/-|,|\s/gi, '');
  return /^-?\d+(\.\d+)?%?$/.test(s) ? Number(s.replace('%', '')) : null;
}
/** An amount for a money field of the firm's own: "₹45,000" or "4.5 lakh". */
export function readAmount(text: string): number | null {
  const n = readNumber(text);
  if (n !== null) return n;
  const m = readMoney(text);
  return m && m.lo === m.hi && !m.guess ? m.lo : null;
}

/** Carpet area in square feet, from square feet, metres or yards (gaj). */
export function readArea(text: string): Found<number> | null {
  const s = plain(text).toLowerCase().replace(/(\d),(?=\d)/g, '$1');
  const m = /^(?:approx\.?|about|~)?\s*(\d+(?:\.\d+)?)\s*(.*)$/.exec(s);
  if (!m) return null;
  const unit = m[2]!.replace(/[.\s]/g, '');
  const factor = /^(|sqft|sft|sf|ft2|squarefeet|squarefoot|sqfeet|sqfts|sqftcarpet|carpet|वर्गफुट)$/.test(unit) ? 1 : /^(sqm|sqmt|sqmtr|sqmts|m2|squaremet(er|re)s?)$/.test(unit) ? 10.7639 : /^(sqyd|sqyds|sqyard|sqyards|squareyards?|gaj|गज)$/.test(unit) ? 9 : 0;
  const value = Math.round(Number(m[1]) * factor);
  return value > 0 && value <= 10_000_000 ? { value, exact: factor === 1 } : null;
}

// ---------- Choices ----------
/** Words people use for each choice. same: says no more than the choice does. has: the cell mentions it among other words. */
type Words = Record<string, { same?: RegExp; has?: RegExp }>;
const re = (s: string) => new RegExp(`^(?:${s})$`, 'u');

export const sourceWords: Words = {
  instagram: { same: re('insta|ig|insta gram'), has: /\b(insta|instagram|ig)\b/ },
  facebook: { same: re('fb|face book|meta'), has: /\b(fb|facebook|meta)\b/ },
  google_ads: { same: re('google ad|google adwords|adwords'), has: /\badwords\b|\bgoogle\b(?!.*\b(map|maps|business|gmb|review|reviews)\b)/ },
  website: { same: re('web|web site|our website|site'), has: /\b(website|web site|webform|web form)\b/ },
  whatsapp: { same: re('wa|whats app|wp'), has: /\bwhats ?app\b/ },
  phone_call: { same: re('call|phone|telephone|tele|incoming call|inbound call|phone calls?|calls?'), has: /\b(incoming call|inbound|telephon\w*|called|phone call)\b/ },
  walk_in: { same: re('walkin|walk ins?|walked in|studio visit|office visit|direct walk in'), has: /\bwalk(ed)? ?in\b/ },
  referral: { same: re('ref|reference|referrals|referred|word of mouth|refferal|referal|refrence'), has: /\b(ref|reference|referr?al|referred|refferal|refrence|word of mouth|friend|relative|through)\b/ },
  existing_client: { same: re('old client|existing customer|old customer|repeat client|repeat customer|repeat|past client'), has: /\b(existing|old|repeat|past) (client|customer)\b/ },
  builder: { same: re('builder|channel partner|cp|broker|developer'), has: /\b(builder|channel partner|broker|developer)\b/ },
  exhibition: { same: re('exhibition|event|expo|trade fair|fair|stall'), has: /\b(exhibition|expo|trade fair|stall)\b/ },
  indiamart: { same: re('india mart'), has: /\bindia ?mart\b/ },
  justdial: { same: re('jd|just dial'), has: /\bjust ?dial\b/ },
  sulekha: { has: /\bsulekha\b/ },
  houzz: { has: /\bhouzz\b/ },
  nobroker: { same: re('no broker'), has: /\bno ?broker\b/ },
  '99acres': { same: re('99 acres'), has: /\b99 ?acres\b/ },
  magicbricks: { same: re('magic bricks'), has: /\bmagic ?bricks\b/ },
  housing: { same: re('housing|housing com'), has: /\bhousing com\b/ },
  other: { same: re('others|misc|miscellaneous|any other') },
};
export const serviceWords: Words = {
  modular_kitchen: { same: re('kitchen|modular kitchens|kitchens'), has: /\bkitchens?\b|किचन|रसोई/ },
  wardrobes: { same: re('wardrobe|wardrobes|storage'), has: /\b(wardrobes?|almirah|cupboards?)\b|अलमारी/ },
  renovation: { same: re('renovate|remodelling|remodeling'), has: /\b(renovat\w*|remodel\w*|refurbish\w*)\b/ },
  approval_drawings: { same: re('approvals?|sanction drawings?'), has: /\b(approval|sanction)\b/ },
  landscape: { same: re('landscaping|landscape'), has: /\b(landscap\w*|garden)\b/ },
  architecture: { same: re('architecture|architectural design|architect|architectural'), has: /\b(architect\w*|elevation|floor plans?)\b/ },
  turnkey: { same: re('turnkey|turn key|design and build|design build|turnkey project'), has: /\b(turn ?key|design (and )?build)\b/ },
  commercial: { same: re('commercial|commercial interiors?|office interiors?|office'), has: /\b(office|commercial|shop|showroom|clinic|restaurant|cafe|salon|retail)\b/ },
  construction: { same: re('construction|civil work|house construction|building construction'), has: /\b(construct\w*|civil)\b/ },
  interior_design: { same: re('interiors?|interior designing|interior work'), has: /\binteriors?\b/ },
  full_home: { same: re('full home|full house|complete home|full home interior|home interiors?|full interiors?|complete interiors?|whole house'), has: /\binteriors?\b|\b(full|complete|whole|entire) (home|house|flat)\b/ },
  other: { same: re('others') },
};
export const configurationWords: Words = {
  '1rk': { same: re('1 ?r ?k|studio|studio apartment'), has: /\b1 ?rk\b/ },
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`${n}bhk`, { same: re(`${n}|${n} ?b ?h ?k|${n} ?bed(room)?s?`), has: new RegExp(String.raw`(?<![\d.] ?)\b${n} ?(bhk|bed(room)?s?)\b`) }])),
  '5bhk': { same: re('5|5 ?bhk'), has: /(?<![\d.] ?)\b([5-9]|1\d) ?(bhk|bed(room)?s?)\b/ },
  na: { same: re('na|n a|none|nil') },
};
export const propertyTypeWords: Words = {
  apartment_building: { has: /\b(apartment building|residential building|housing society)\b/ },
  apartment: { same: re('flat|flats|apartments?|apt'), has: /\b(flat|apartment|apt|penthouse|duplex)\b/ },
  row_house: { same: re('rowhouse|row house|town ?house'), has: /\b(row ?house|town ?house)\b/ },
  farmhouse: { same: re('farm house'), has: /\bfarm ?house\b/ },
  villa: { same: re('villas'), has: /\bvilla\b/ },
  independent_house: { same: re('house|bungalow|independent|kothi|individual house|home'), has: /\b(bungalow|bunglow|independent house|kothi|individual house)\b/ },
  plot: { same: re('plot|land'), has: /\bplot\b/ },
  office: { same: re('offices|office space'), has: /\boffice\b/ },
  retail: { same: re('shop|showroom|retail|store'), has: /\b(shop|showroom|retail)\b/ },
  hospitality: { same: re('hotel|restaurant|cafe|hospitality'), has: /\b(hotel|restaurant|cafe|resort)\b/ },
  institution: { same: re('school|hospital|institution|clinic'), has: /\b(school|college|hospital|clinic|institut\w*)\b/ },
  industrial: { same: re('factory|warehouse|industrial'), has: /\b(factory|warehouse|industrial|godown)\b/ },
  other: { same: re('others') },
};
export const propertyStatusWords: Words = {
  ready: { same: re('ready|ready possession|possession taken|possession done|new flat'), has: /\bready\b/ },
  under_construction: { same: re('uc|construction|under const'), has: /\bunder ?construction\b/ },
  renovation: { same: re('renovation|old|existing|resale|occupied|to renovate'), has: /\b(renovat\w*|existing|resale)\b/ },
  vacant_plot: { same: re('plot|open plot|vacant|land'), has: /\bplot\b/ },
};
export const statusWords: Words = {
  attempting: { same: re('no reply|not picked|not picking|no response|rnr|ringing|no answer|not answered|call not picked|not reachable'), has: /\b(no reply|not pick\w*|no response|rnr|no answer|not reachable|switched off)\b/ },
  unqualified: { same: re('lost|dead|closed lost|dropped|rejected|cancelled|junk|not qualified|disqualified'), has: /\b(lost|dead|not interested|dropped|reject\w*|cancel\w*|junk|spam|wrong number)\b/ },
  not_now: { same: re('later|on hold|hold|postponed|future'), has: /\b(hold|postponed?|later|not now)\b/ },
  contacted: { same: re('called|spoken|spoke|in touch|interested|follow ?up|in ?progress|in process|open|warm|active'), has: /\b(called|spoke\w*|interested|follow ?up|contacted|quot\w* sent|site visit)\b/ },
  new: { same: re('fresh|not called|not contacted|pending|new lead|untouched'), has: /\b(fresh|not contacted|yet to call)\b/ },
};
export const priorityWords: Words = {
  hot: { same: re('high|urgent|very hot|a'), has: /\b(hot|urgent|high)\b/ },
  warm: { same: re('medium|normal|mid|b'), has: /\b(warm|medium)\b/ },
  cold: { same: re('low|c'), has: /\b(cold|low)\b/ },
};
export const contactTypeWords: Words = {
  client: { same: re('customer|clients|customers|party'), has: /\b(client|customer)\b/ },
  vendor: { same: re('vendors?|suppliers?|dealer|shop|material supplier|trader'), has: /\b(vendor|supplier|dealer|trader)\b/ },
  contractor: { same: re('contractors|labour contractor|carpenter|electrician|plumber|painter'), has: /\b(contractor|carpenter|electrician|plumber|painter|mason|fabricator)\b/ },
  consultant: { same: re('architect|consultant|architects|designer|structural engineer|engineer'), has: /\b(architect|consultant|engineer)\b/ },
  builder: { same: re('builders?|developers?'), has: /\b(builder|developer)\b/ },
  channel_partner: { same: re('cp|broker|channel partners'), has: /\b(channel partner|broker)\b/ },
  referrer: { same: re('referral|reference|referred by'), has: /\breferr?(er|al)\b/ },
  other: { same: re('others') },
};
/** Statuses a file can give a lead. Booked work is a project, so "Won" is not one of them. */
export const importStatuses = leadStatuses.filter((s) => ['new', 'attempting', 'contacted', 'not_now', 'unqualified'].includes(s.key));

/** The choice a person would pick for these words: from the ones offered first, then from every choice there is. */
export function readOption(text: string, offered: readonly Option[], all: readonly Option[] = offered, words: Words = {}): Found<string> | null {
  const raw = plain(text);
  const t = bare(text);
  if (!t) return null;
  const lists = [offered, all.filter((o) => !offered.some((x) => x.key === o.key))];
  for (const list of lists) {
    const named = list.find((o) => o.key === raw || bare(o.label) === t);
    if (named) return { value: named.key, exact: true };
  }
  for (const list of lists) {
    const same = list.find((o) => words[o.key]?.same?.test(t));
    if (same) return { value: same.key, exact: true };
    // Of several choices in one cell ("Kitchen and wardrobes"), the one written first.
    let best: { key: string; at: number } | null = null;
    for (const o of list) {
      const label = bare(o.label);
      // A choice of the firm's own is found by its name; a short one ("No") only when it is the whole cell.
      const own = !words[o.key] && label.length > 3 ? ` ${t} `.indexOf(` ${label} `) : -1;
      const m = words[o.key]?.has?.exec(t);
      const at = m ? m.index : own;
      if (at >= 0 && (!best || at < best.at)) best = { key: o.key, at };
    }
    if (best) return { value: best.key, exact: false };
  }
  return null;
}

// ---------- Phones and e-mail ----------
/** The numbers in a cell, in order, and the words around them that are not numbers. */
export function readPhones(text: string): { phones: string[]; rest: string } {
  const s = plain(text).replace(/\.0+$/, '').replace(/^00(?=[1-9])/, '+');
  const whole = normalizePhone(s);
  if (whole && !/[/,;|]/.test(s) && !/\p{L}/u.test(s)) return { phones: [whole], rest: '' };
  const phones: string[] = [];
  const parts = s.split(/[/,;|\n&]|\bor\b|\band\b/i);
  const left: string[] = [];
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    const m = /(\+?\d[\d\s().-]{6,}\d)/.exec(p);
    const n = m ? normalizePhone(m[1]!) : null;
    if (n) {
      if (!phones.includes(n)) phones.push(n);
      const words = p.replace(m![1]!, '').replace(/[()\s:-]+/g, ' ').trim();
      if (words && !/^(mob(ile)?|ph(one)?|m|p|tel|no|wa|whatsapp)\.?$/i.test(words)) left.push(p);
    } else left.push(p);
  }
  return { phones, rest: left.join(', ') };
}

export function readEmails(text: string): { emails: string[]; rest: string } {
  const found = plain(text).match(/[^\s,;/<>()]+@[^\s,;/<>()]+\.[^\s,;/<>().]{2,}/g) ?? [];
  const emails = [...new Set(found.map((e) => e.replace(/^mailto:/i, '').toLowerCase()).filter((e) => /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) && e.length <= 200))];
  let rest = plain(text);
  for (const f of found) if (emails.includes(f.replace(/^mailto:/i, '').toLowerCase())) rest = rest.replace(f, '');
  return { emails, rest: rest.replace(/^[\s,;/<>()&-]+|[\s,;/<>()&-]+$/g, '') };
}

// ---------- Dates ----------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
export type DateOrder = 'dm' | 'md';
export interface ReadDate { date: string; time: string | null; exact: boolean; guess: boolean; /** Day and month could be the other way round. */ either: boolean }

const pad = (n: number) => String(n).padStart(2, '0');
const make = (y: number, m: number, d: number) => {
  const x = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
};
const year = (s: string) => (s.length === 2 ? 2000 + Number(s) : Number(s));

/** A date as written in India, day first, unless the column shows it is month first. A date without a year is the one nearest to `today`. */
export function readDate(text: string, order: DateOrder = 'dm', today = new Date().toISOString().slice(0, 10)): ReadDate | null {
  let s = plain(text).toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/, '');
  let time: string | null = null;
  const t = /[\s,t]+(\d{1,2})[:.](\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?\s*(?:z|ist)?$/.exec(s) ?? /[\s,]+(\d{1,2})()\s*(am|pm)$/.exec(s);
  if (t) {
    const h = (Number(t[1]) % (t[3] ? 12 : 24)) + (t[3] === 'pm' ? 12 : 0);
    time = `${pad(h)}:${t[2] || '00'}`;
    s = s.slice(0, t.index);
  }
  const done = (date: string | null, o: Partial<ReadDate> = {}): ReadDate | null => (date ? { date, time, exact: true, guess: false, either: false, ...o } : null);
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return done(make(Number(m[1]), Number(m[2]), Number(m[3])));
  m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/.exec(s);
  if (m) {
    const [a, b, y] = [Number(m[1]), Number(m[2]), year(m[3]!)];
    const dm = make(y, b, a);
    const md = make(y, a, b);
    return done(order === 'dm' ? (dm ?? md) : (md ?? dm), { either: Boolean(dm && md && a !== b) });
  }
  m = new RegExp(String.raw`^(\d{1,2})(?:st|nd|rd|th)?[-/. ]*(?:of )?${MONTH}[-/., ']*(\d{4}|\d{2})?$`).exec(s) ?? null;
  const w = m ? null : new RegExp(String.raw`^${MONTH}[-/. ]+(\d{1,2})(?:st|nd|rd|th)?(?:[-/., ']+(\d{4}|\d{2}))?$`).exec(s);
  // "Dec 26" and "Dec-26" are a month and a year, as Excel writes them; "Dec 26, 2026" is a day.
  if (m || (w && w[3])) {
    const [d, mon, y] = m ? [Number(m[1]), monthOf(m[2]!), m[3]] : [Number(w![2]), monthOf(w![1]!), w![3]];
    if (y) return done(make(year(y), mon, d));
    const near = [-1, 0, 1].map((k) => make(Number(today.slice(0, 4)) + k, mon, d)).filter((x): x is string => Boolean(x)).sort((p, q) => Math.abs(Date.parse(p) - Date.parse(today)) - Math.abs(Date.parse(q) - Date.parse(today)))[0];
    return done(near ?? null, { guess: true, exact: false });
  }
  const my = new RegExp(String.raw`^${MONTH}[-/., ']*(\d{4}|\d{2})$`).exec(s);
  if (my) return done(make(year(my[2]!), monthOf(my[1]!), 1), { exact: false });
  m = /^(\d{1,2})[-/](\d{4})$/.exec(s);
  if (m) return done(make(Number(m[2]), Number(m[1]), 1), { exact: false });
  // A date Excel saved as its day number.
  if (/^\d{5}(\.\d+)?$/.test(s) && Number(s) > 32000 && Number(s) < 73000) return done(new Date((Number(s) - 25569) * 86_400_000).toISOString().slice(0, 10));
  return null;
}

/** Whether a column writes the month first: some value only makes sense that way, and none only the other way. */
export function dateOrder(values: string[]): { order: DateOrder; mixed: boolean } {
  let dm = 0;
  let md = 0;
  for (const v of values) {
    const m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})\b/.exec(plain(v));
    if (!m) continue;
    if (Number(m[1]) > 12) dm++;
    if (Number(m[2]) > 12) md++;
  }
  return { order: md && !dm ? 'md' : 'dm', mixed: Boolean(md && dm) };
}

export const readYes = (text: string): boolean | null => {
  const t = bare(text);
  if (/^(yes|y|true|1|haan|ha|done|हाँ|हां|✓)$/.test(t) || /^[✓✔☑]$/.test(text.trim())) return true;
  return /^(no|n|false|0|nahi|नहीं|x)$/.test(t) ? false : null;
};
