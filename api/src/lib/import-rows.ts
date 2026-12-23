// Turns a spreadsheet into records, the same way for the check before an import and for the import itself, so what the
// person was shown is what is saved. No words are dropped: what does not fit its column is written into the notes.
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, lead, membership, user } from '../db/schema/index.js';
import type { Permission } from '../access/permissions.js';
import { findHeadings, placeColumns, type Column } from '../modules/import-columns.js';
import {
  configurationWords, contactTypeWords, dateOrder, importStatuses, plain, priorityWords, propertyStatusWords, propertyTypeWords, readAmount, readArea, readBudget, readDate, readEmails, readNumber,
  readOption, readPhones, readYes, serviceWords, sourceWords, statusWords, wordKey, type Option,
} from '../modules/import-read.js';
import { offeredTo } from '../modules/firm-kinds.js';
import { indianStates, isValidGstin } from '../modules/india.js';
import { configurations, leadPriorities, leadSources, leadOptions } from '../modules/lead-options.js';
import { contactTypes } from '../routes/contacts.js';
import { fieldsFor, hiddenFieldKeys, valueFor, type Field as OwnField } from './custom-fields.js';
import type { WorkspaceContext } from './context.js';
import { evaluate } from './formula.js';
import { formatPhone } from './phone.js';
import { canSeeRecord } from './record-access.js';

export type ImportObject = 'leads' | 'contacts';
export interface ImportField { key: string; label: string; kind: 'text' | 'long' | 'phone' | 'email' | 'date' | 'moment' | 'number' | 'area' | 'option' | 'own'; max?: number; options?: Option[]; own?: OwnField }

export interface ImportInput {
  cells: string[][];
  /** The row with the headings (0-based), -1 for none; worked out when left out. */
  heading?: number | undefined;
  /** The field for each column, when the person has changed one. */
  columns?: Column[] | undefined;
  /** "12:phone": what the person typed or chose for that cell. */
  edits: Record<string, string>;
  /** "service": {"interiors": "full_home"}: what a word stands for, in every row that has it. Empty: keep the words. */
  words: Record<string, Record<string, string>>;
  /** "12": what to do with a row that is here already or repeats one above. */
  choices: Record<string, RowChoice>;
  all: { here?: 'add' | 'new' | 'skip' | undefined; same?: 'join' | 'new' | 'skip' | undefined };
  ownerId: string;
  source: string;
  type: string;
}
export type RowChoice = 'add' | 'join' | 'new' | 'skip';

export interface ImportRow {
  /** Place in the cells sent. The number shown to the person is this plus one, as in their spreadsheet. */
  i: number;
  state: 'new' | 'here' | 'same' | 'stop';
  /** What will happen to it. */
  choice: RowChoice;
  /** What each field will read, as people read it. */
  texts: Record<string, string>;
  /** What is wrong with a cell, by field. */
  marks: Record<string, string>;
  /** Why the row cannot be saved. */
  stop?: string;
  here?: { id: string; name: string; number: number; owner: string | null; canOpen: boolean; adds: string[] };
  /** The row it repeats. */
  same?: number;
}
export interface WordGroup { field: string; word: string; key: string; rows: number; value: string; guess: boolean }

/** A row ready to save. */
export interface Ready { i: number; values: Record<string, unknown>; own: Record<string, unknown>; existing: Record<string, unknown> | null; set: Record<string, unknown>; ownSet: Record<string, unknown>; note: string }

const text = (key: string, label: string, max: number): ImportField => ({ key, label, kind: 'text', max });
const NOTES_MAX = 4000;
const VENDOR_KEYS = ['pan', 'msmeNumber', 'paymentTermsDays', 'bankAccountName', 'bankAccountNumber', 'bankIfsc', 'bankName', 'upiId'];
export const notesOf = (obj: ImportObject) => (obj === 'leads' ? 'requirements' : 'notes');

/** What a file can fill in, for this kind of organization and this person's role, with the organization's own fields. */
export async function importFields(ctx: WorkspaceContext, obj: ImportObject): Promise<ImportField[]> {
  const [own, hidden, people] = await Promise.all([
    fieldsFor(ctx.workspace.id, obj === 'leads' ? 'lead' : 'contact'),
    hiddenFieldKeys(ctx.workspace.id, ctx.role.key),
    db.select({ key: user.id, label: user.name }).from(membership).innerJoin(user, eq(user.id, membership.userId)).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active'))),
  ]);
  const mine = own.filter((f) => !hidden.has(f.key) && !['formula', 'file'].includes(f.type)).map((f): ImportField => ({ key: `custom.${f.key}`, label: f.label, kind: 'own', own: f, ...(f.type === 'select' ? { options: f.options } : f.type === 'user' ? { options: people } : {}) }));
  const owner: ImportField = { key: 'ownerId', label: 'Owner', kind: 'option', options: people };
  if (obj === 'contacts') {
    const can = (p: Permission) => ctx.permissions.has(p);
    return [
      text('name', 'Name', 120), text('company', 'Company', 160), { key: 'phone', label: 'Phone', kind: 'phone' }, { key: 'altPhone', label: 'Alternate phone', kind: 'phone' }, { key: 'email', label: 'Email', kind: 'email' },
      { key: 'type', label: 'Type', kind: 'option', options: [...contactTypes] }, text('city', 'City', 80), text('address', 'Address', 500),
      { key: 'state', label: 'State', kind: 'option', options: indianStates.map(({ key, label }) => ({ key, label })) }, text('gstin', 'GSTIN', 15), { key: 'commissionPercent', label: 'Commission (%)', kind: 'number' },
      // A vendor's bank and payment details, for those who may see them.
      ...(can('purchase.edit') && can('costs.view')
        ? [text('pan', 'PAN', 10), text('msmeNumber', 'MSME number', 30), { key: 'paymentTermsDays', label: 'Payment terms (days)', kind: 'number' as const }, text('bankAccountName', 'Account name', 120), text('bankAccountNumber', 'Account number', 30), text('bankIfsc', 'IFSC', 11), text('bankName', 'Bank', 80), text('upiId', 'UPI ID', 80)]
        : []),
      ...mine, owner, { key: 'notes', label: 'Notes', kind: 'long', max: NOTES_MAX },
    ];
  }
  const k = offeredTo(ctx.workspace.firmType);
  const building = ctx.workspace.firmType === 'architecture' || ctx.workspace.firmType === 'design_build';
  return [
    text('name', 'Name', 120), { key: 'phone', label: 'Phone', kind: 'phone' }, { key: 'altPhone', label: 'Alternate phone', kind: 'phone' }, { key: 'email', label: 'Email', kind: 'email' },
    text('city', 'City', 80), text('locality', 'Area or locality', 120),
    { key: 'source', label: 'Lead source', kind: 'option', options: [...leadSources] }, text('sourceDetail', 'Source details', 200),
    { key: 'service', label: 'Service needed', kind: 'option', options: [...k.services] },
    { key: 'budget', label: ctx.workspace.firmType === 'architecture' ? 'Construction budget' : 'Budget', kind: 'option', options: k.budgets },
    { key: 'propertyType', label: building ? 'Building type' : 'Property type', kind: 'option', options: k.propertyTypes },
    { key: 'propertyStatus', label: building ? 'Site status' : 'Property status', kind: 'option', options: k.propertyStatuses },
    { key: 'configuration', label: 'Home size', kind: 'option', options: [...configurations] }, { key: 'carpetArea', label: 'Carpet area (sq ft)', kind: 'area' },
    { key: 'possessionDate', label: building ? 'Start date' : 'Possession or start date', kind: 'date' }, { key: 'nextFollowUpAt', label: 'Next follow-up', kind: 'moment' }, { key: 'createdAt', label: 'Enquiry date', kind: 'moment' },
    { key: 'status', label: 'Status', kind: 'option', options: importStatuses.map(({ key, label }) => ({ key, label })) }, { key: 'priority', label: 'Priority', kind: 'option', options: [...leadPriorities] },
    ...mine, owner, { key: 'requirements', label: 'Requirements', kind: 'long', max: NOTES_MAX },
  ];
}

const wordsFor: Record<string, typeof sourceWords> = {
  source: sourceWords, service: serviceWords, configuration: configurationWords, propertyType: propertyTypeWords, propertyStatus: propertyStatusWords, status: statusWords, priority: priorityWords, type: contactTypeWords,
  state: { ...Object.fromEntries(indianStates.map((s) => [s.key, { same: new RegExp(`^(${s.key.toLowerCase()}|${s.code})$`) }])), OD: { same: /^(od|or|orissa|21)$/ }, TS: { same: /^(ts|tg|telengana|36)$/ }, UK: { same: /^(uk|ut|uttaranchal|05)$/ }, DL: { same: /^(dl|new delhi|07)$/ }, PY: { same: /^(py|pondicherry|34)$/ } },
};
const everyOption: Record<string, readonly Option[]> = { service: leadOptions.services, propertyType: leadOptions.propertyTypes, propertyStatus: leadOptions.propertyStatuses };

/** Words with the heading they had, unless that only says again that these are requirements or notes. */
const under = (heading: string, said: string) => (heading && !/^(client.?s?\s*)?(requirements?|scope|notes?|remarks?|comments?|details)$/i.test(heading) ? `${heading}: ${said}` : said);

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const clock = (t: string) => new Date(`2000-01-01T${t}:00Z`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).toLowerCase();

interface Working { i: number; values: Record<string, unknown>; own: Record<string, unknown>; texts: Record<string, string>; marks: Record<string, string>; kept: string[]; notesTyped: boolean }

export async function readRows(ctx: WorkspaceContext, obj: ImportObject, input: ImportInput, today: string) {
  const fields = await importFields(ctx, obj);
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const notes = notesOf(obj);
  const notesField = byKey.get(notes)!;
  const cells = input.cells.map((r) => r.map((c) => (c ?? '').trim()));
  const width = Math.max(0, ...cells.map((r) => r.length));
  const ownFields = fields.filter((f) => f.own).map((f) => ({ key: f.key, label: f.label }));
  const heading = input.heading ?? findHeadings(cells, obj, ownFields);
  const headings = Array.from({ length: width }, (_, c) => (heading >= 0 ? plain(cells[heading]?.[c] ?? '') : ''));

  // What is under the headings: blank rows go, and a heading row repeated further down is not a person.
  const headKey = headings.map(wordKey).join('|');
  const left: Array<{ row: number; text: string }> = [];
  const data: Array<{ i: number; r: string[] }> = [];
  cells.forEach((r, i) => {
    if (i === heading || !r.some(Boolean)) return;
    if (i < heading || (heading >= 0 && Array.from({ length: width }, (_, c) => wordKey(r[c] ?? '')).join('|') === headKey)) left.push({ row: i + 1, text: r.filter(Boolean).join(' ').slice(0, 80) });
    else data.push({ i, r });
  });

  const optionFor = (f: ImportField, raw: string, unit: number | null = null) => {
    if (f.key === 'budget') return f.options!.some((o) => o.key === raw) || leadOptions.budgets.some((o) => o.key === raw) ? { value: raw, exact: true } : (leadOptions.budgets.find((o) => wordKey(o.label) === wordKey(raw)) ? { value: leadOptions.budgets.find((o) => wordKey(o.label) === wordKey(raw))!.key, exact: true } : readBudget(raw, f.options!, unit));
    if (f.key === 'ownerId' || f.own?.type === 'user') {
      const t = wordKey(raw);
      const people = f.options!;
      const hit = people.find((p) => p.key === raw || wordKey(p.label) === t);
      if (hit) return { value: hit.key, exact: true };
      const first = people.filter((p) => wordKey(p.label).split(' ')[0] === t);
      return first.length === 1 ? { value: first[0]!.key, exact: true } : null;
    }
    return readOption(raw, f.options!, everyOption[f.key] ?? f.options!, wordsFor[f.key] ?? {});
  };
  const placed = input.columns?.length === width ? input.columns : placeColumns(headings, data.map((d) => d.r), obj, new Set([...fields.map((f) => f.key), 'lastName']), ownFields, (key, value) => Boolean(byKey.get(key) && optionFor(byKey.get(key)!, value)));
  const columns = placed.map((c) => (c === 'keep' || c === 'skip' || c === 'lastName' || byKey.has(c) ? c : 'keep'));

  const headOf = (key: string) => {
    const at = columns.indexOf(key);
    return (at >= 0 && headings[at]) || byKey.get(key)?.label || '';
  };
  const orders = new Map(columns.map((c, n) => [c, dateOrder(data.map((d) => d.r[n] ?? ''))]));
  const unitOf = (key: string) => (/lakh|lac\b|lacs|लाख/i.test(headOf(key)) ? 1e5 : /crore|\bcr\b/i.test(headOf(key)) ? 1e7 : null);
  const groups = new Map<string, WordGroup>();
  const optionLabel = (f: ImportField, key: string) => (f.key === 'budget' ? leadOptions.budgets : (everyOption[f.key] ?? f.options ?? [])).find((o) => o.key === key)?.label ?? f.options?.find((o) => o.key === key)?.label ?? key;
  /** Values already checked for the organization's own fields, so 500 rows with the same words are looked up once. */
  const checked = new Map<string, unknown>();

  async function read(w: Working, f: ImportField, raw: string, typed: boolean) {
    const put = (value: unknown, shown: string) => {
      if (f.own) w.own[f.own.key] = value;
      else w.values[f.key] = value;
      w.texts[f.key] = shown;
    };
    /** The words go to the notes, under the heading they had in the file. */
    const keep = (words = raw) => {
      if (typed) return;
      w.kept.push(under(headOf(f.key), plain(words)));
    };
    /** Not understood: kept as words, and marked so the person can put it right. */
    const odd = (why: string) => {
      w.marks[f.key] = typed ? why : `${why} Kept in ${notesField.label}.`;
      w.texts[f.key] = plain(raw);
      keep();
    };
    switch (f.kind) {
      case 'phone': {
        const { phones, rest } = readPhones(raw);
        if (!phones.length) return odd(/\d[.\d]*e\+?\d+/i.test(raw) ? 'Excel has cut this number short.' : 'Not a full phone number.');
        const spare = f.key === 'phone' ? 'altPhone' : 'phone';
        put(phones[0], formatPhone(phones[0]));
        if (phones[1] && !w.values[spare]) {
          w.values[spare] = phones[1];
          w.texts[spare] = formatPhone(phones[1]);
        } else if (phones[1]) keep(phones.slice(1).map((p) => formatPhone(p)).join(', '));
        if (phones.length > 2) keep(phones.slice(2).map((p) => formatPhone(p)).join(', '));
        if (rest) keep(rest);
        return;
      }
      case 'email': {
        const { emails, rest } = readEmails(raw);
        if (!emails.length) return odd('Not a full email address.');
        put(emails[0], emails[0]!);
        if (emails.length > 1) keep(emails.slice(1).join(', '));
        if (rest) keep(rest);
        return;
      }
      case 'date':
      case 'moment': {
        const o = orders.get(f.key);
        const d = readDate(raw, typed && /^\d{4}-/.test(raw) ? 'dm' : o?.order, today);
        if (!d) return odd('Not a date.');
        if (f.key === 'createdAt' && d.date > today) return odd('This date is still to come.');
        const at = f.kind === 'moment' ? new Date(`${d.date}T${d.time ?? (f.key === 'createdAt' ? '12:00' : '11:00')}:00+05:30`) : d.date;
        put(at, f.kind === 'moment' && d.time ? `${day(d.date)}, ${clock(d.time)}` : day(d.date));
        if (!d.exact) keep();
        if (o?.mixed && d.either) w.marks[f.key] = `Read as ${day(d.date)}. Other dates in this column put the month first.`;
        return;
      }
      case 'area': {
        const a = readArea(raw);
        if (!a) return odd('Not an area.');
        put(a.value, a.value.toLocaleString('en-IN'));
        if (!a.exact) keep();
        return;
      }
      case 'number': {
        const n = readNumber(f.key === 'paymentTermsDays' ? raw.replace(/\s*days?.*$/i, '') : raw);
        const most = f.key === 'commissionPercent' ? 100 : 365;
        if (n === null || n < 0 || n > most) return odd('Not a number that fits here.');
        return put(f.key === 'paymentTermsDays' ? Math.round(n) : n, String(n));
      }
      case 'option':
        return choose(w, f, raw, typed, put, keep);
      case 'own': {
        const own = f.own!;
        if (own.type === 'select' || own.type === 'user') return choose(w, f, raw, typed, put, keep);
        const id = `${f.key}|${raw}`;
        if (!checked.has(id)) {
          let v: unknown = raw;
          if (own.type === 'multi_select') {
            const parts = own.options.some((x) => x.key === raw) ? [raw] : raw.split(/[,;/\n]+/).map((x) => x.trim()).filter(Boolean);
            const hits = parts.map((p) => readOption(p, own.options)?.value);
            v = hits.every(Boolean) ? hits : null;
          } else if (own.type === 'number') v = readNumber(raw);
          else if (own.type === 'currency') v = readAmount(raw);
          else if (own.type === 'date') v = readDate(raw, orders.get(f.key)?.order, today)?.date ?? null;
          else if (own.type === 'checkbox') v = readYes(raw);
          else if (own.type === 'phone') v = readPhones(raw).phones[0] ?? null;
          else if (own.type === 'location') v = { address: plain(raw).slice(0, 500) };
          try {
            checked.set(id, v === null ? null : await valueFor(ctx.workspace.id, own, v));
          } catch {
            checked.set(id, null);
          }
        }
        const v = checked.get(id);
        if (v === null || v === undefined) return odd(own.type === 'multi_select' ? 'Not one of the choices.' : own.type === 'link' ? 'No record has this name.' : `Does not fit ${own.label}.`);
        const shown = own.type === 'multi_select' ? (v as string[]).map((x) => own.options.find((o) => o.key === x)?.label ?? x).join(', ') : own.type === 'date' ? day(v as string) : own.type === 'checkbox' ? (v ? 'Yes' : 'No') : own.type === 'phone' ? formatPhone(v as string) : own.type === 'number' || own.type === 'currency' ? (v as number).toLocaleString('en-IN') : typeof v === 'object' ? plain(raw) : String(v);
        if (own.type === 'phone' && readPhones(raw).rest) keep();
        return put(v, shown);
      }
      default: {
        let v = plain(raw);
        if (f.key === 'gstin') {
          v = v.replace(/\s/g, '').toUpperCase();
          if (!isValidGstin(v)) return odd('Not a valid GSTIN.');
        }
        if (f.key === 'pan' && !/^[A-Z]{5}\d{4}[A-Z]$/.test((v = v.replace(/\s/g, '').toUpperCase()))) return odd('Not a valid PAN.');
        if (f.key === 'bankIfsc' && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test((v = v.replace(/\s/g, '').toUpperCase()))) return odd('Not a valid IFSC.');
        if (f.key === 'bankAccountNumber' && !/^\d{6,20}$/.test((v = v.replace(/[\s-]/g, '')))) return odd('Not a full account number.');
        if (f.key === 'upiId' && !/^[\w.-]+@[\w.-]+$/.test(v)) return odd('Not a UPI ID.');
        if (f.kind === 'long') v = raw.trim();
        // Longer than the field holds: the whole of it is in the notes.
        if (f.max && v.length > f.max && f.kind !== 'long') {
          keep();
          v = v.slice(0, f.max).trim();
        }
        return put(v, v);
      }
    }
  }

  function choose(w: Working, f: ImportField, raw: string, typed: boolean, put: (v: unknown, s: string) => void, keep: (words?: string) => void) {
    const found = optionFor(f, raw, unitOf(f.key));
    const key = wordKey(raw);
    const said = typed ? undefined : input.words[f.key]?.[key];
    // A bare "8" is read as lakh only where the organization's budgets go that low.
    const guess = Boolean(found && 'guess' in found && found.guess);
    const value = said ?? (guess && !f.options!.some((o) => o.key === found!.value) ? '' : (found?.value ?? ''));
    if (!typed && (!found || guess)) {
      const id = `${f.key}|${key}`;
      const g = groups.get(id) ?? { field: f.key, word: plain(raw), key, rows: 0, value, guess: Boolean(found) };
      g.rows++;
      groups.set(id, g);
    }
    if (value) put(value, optionLabel(f, value));
    // One of the choices this kind of organization is not offered, but the file has it.
    if (value && !f.options!.some((o) => o.key === value)) f.options!.push({ key: value, label: optionLabel(f, value) });
    if (value && found?.exact && said === undefined) return;
    if (typed && value) return;
    if (f.key === 'source') {
      // Where they came from, in the file's own words, has its own place on the lead.
      if (!value) put('other', optionLabel(f, 'other'));
      const more = plain(raw).slice(0, 200);
      const now = w.values.sourceDetail as string | undefined;
      w.values.sourceDetail = w.texts.sourceDetail = now && now !== more ? `${more}, ${now}`.slice(0, 200) : more;
      if (more.length < plain(raw).length || (now && `${more}, ${now}`.length > 200)) keep();
    } else keep();
    if (typed && !value) w.marks[f.key] = 'Not one of the choices.';
  }

  const works: Working[] = [];
  for (const { i, r } of data) {
    const w: Working = { i, values: {}, own: {}, texts: {}, marks: {}, kept: [], notesTyped: false };
    const from: Record<string, string> = {};
    columns.forEach((c, n) => {
      const raw = r[n] ?? '';
      if (!raw || c === 'skip') return;
      if (c === 'keep') w.kept.push(under(headings[n]!, raw));
      else if (c === notes && from[notes]) from[notes] += `\n${raw}`;
      else from[c] = raw;
    });
    if (from.lastName) from.name = [from.name, from.lastName].filter(Boolean).join(' ');
    delete from.lastName;
    if (obj === 'contacts' && !from.name && from.company) from.name = from.company;
    const columnsKept = w.kept.splice(0);
    for (const f of fields) {
      const edit = input.edits[`${i}:${f.key}`];
      const raw = edit ?? from[f.key];
      if (f.key === notes && edit !== undefined) w.notesTyped = true;
      if (raw === undefined || !raw.trim()) continue;
      await read(w, f, raw, edit !== undefined);
    }
    w.kept.push(...columnsKept);
    // "Referred by: Mr Shah" with no source is a referral.
    if (obj === 'leads' && w.values.sourceDetail && !w.values.source && /referr|reference/i.test(headOf('sourceDetail'))) {
      w.values.source = 'referral';
      w.texts.source = 'Referral';
    }
    works.push(w);
  }

  // Repeats inside the file: the same phone, or the same e-mail when one of the two has no phone.
  const phonesOf = (v: Record<string, unknown>) => [v.phone, v.altPhone].filter((p): p is string => typeof p === 'string');
  const firstPhone = new Map<string, Working>();
  const firstMail = new Map<string, Working>();
  const states = new Map<number, { state: ImportRow['state']; choice: RowChoice; same?: number; into?: Working }>();
  const labelOfKey = (key: string) => byKey.get(key)?.label ?? key;
  const addNote = (w: Working, line: string) => {
    if (line && !w.kept.includes(line)) w.kept.push(line);
  };
  for (const w of works) {
    const pick = input.choices[String(w.i)];
    const phones = phonesOf(w.values);
    const mail = w.values.email as string | undefined;
    const byMail = mail ? firstMail.get(mail) : undefined;
    const twin = phones.map((p) => firstPhone.get(p)).find(Boolean) ?? (byMail && (!phones.length || !phonesOf(byMail.values).length) ? byMail : undefined);
    if (twin) {
      const named = wordKey(String(w.values.name ?? ''));
      const other = Boolean(named) && named !== wordKey(String(twin.values.name ?? ''));
      // Two people in Contacts can share an office number; two enquiries from one number are one job.
      const choice = (pick === 'add' ? undefined : pick) ?? input.all.same ?? (obj === 'contacts' && other ? 'new' : 'join');
      states.set(w.i, { state: 'same', choice, same: twin.i, into: twin });
      if (choice === 'join') {
        for (const [bag, mine, prefix] of [[twin.values, w.values, ''], [twin.own, w.own, 'custom.']] as const)
          for (const [key, v] of Object.entries(mine)) {
            const full = prefix + key;
            if (full === notes) continue;
            const shown = w.texts[full] ?? '';
            if (bag[key] === undefined || (key === 'source' && bag[key] === 'other')) {
              bag[key] = v;
              twin.texts[full] = shown;
              delete twin.marks[full];
            } else if ((twin.texts[full] ?? '') !== shown && full !== 'createdAt' && full !== 'sourceDetail' && !(full === 'name' && wordKey(twin.texts.name ?? '').startsWith(wordKey(shown)))) addNote(twin, `${labelOfKey(full)} (row ${w.i + 1}): ${shown}`);
          }
        const said = w.values[notes] as string | undefined;
        if (said && said !== twin.values[notes]) addNote(twin, said);
        for (const line of w.kept) addNote(twin, line);
        for (const p of phonesOf(w.values)) firstPhone.set(p, twin);
        continue;
      }
    } else states.set(w.i, { state: 'new', choice: pick === 'skip' ? 'skip' : 'new' });
    if (states.get(w.i)!.choice === 'skip') continue;
    for (const p of phones) if (!firstPhone.has(p)) firstPhone.set(p, w);
    if (mail && !firstMail.has(mail)) firstMail.set(mail, w);
  }

  // The notes: what the file says, then everything that had no place of its own.
  for (const w of works) {
    if (w.notesTyped) continue;
    const own = (w.values[notes] as string | undefined) ?? '';
    const whole = [own, ...w.kept.filter((line) => !own.includes(line))].filter(Boolean).join('\n');
    if (whole) w.values[notes] = w.texts[notes] = whole;
  }

  const existing = await findExisting(ctx, obj, works);
  const rows: ImportRow[] = [];
  const ready: Ready[] = [];
  const formulas = (await fieldsFor(ctx.workspace.id, obj === 'leads' ? 'lead' : 'contact')).filter((f) => f.type === 'formula' && f.formula);
  const withFormulas = (own: Record<string, unknown>) => {
    for (const f of formulas) {
      try {
        const v = evaluate(f.formula!, own);
        if (v !== null) own[f.key] = v;
      } catch {
        // Not enough filled in to work it out.
      }
    }
    return own;
  };
  for (const w of works) {
    const s = states.get(w.i)!;
    const row: ImportRow = { i: w.i, state: s.state, choice: s.choice, texts: w.texts, marks: w.marks, ...(s.same !== undefined ? { same: s.same } : {}) };
    rows.push(row);
    if (s.choice === 'skip' || (s.state === 'same' && s.choice === 'join')) continue;
    const pick = input.choices[String(w.i)];
    const old = s.state === 'same' ? null : existing(w.values);
    let set: Record<string, unknown> = {};
    let ownSet: Record<string, unknown> = {};
    let note = '';
    if (old) {
      const canOpen = canSeeRecord(ctx, old);
      row.state = 'here';
      // Someone else's client is not changed or named; the person is told whose it is.
      row.choice = pick && pick !== 'join' && (pick !== 'add' || canOpen) ? pick : input.all.here && (input.all.here !== 'add' || canOpen) ? input.all.here : canOpen ? 'add' : 'skip';
      ({ set, ownSet, note } = gaps(old, w));
      const adds = [...Object.keys(set), ...Object.keys(ownSet).map((k) => `custom.${k}`)].map(labelOfKey);
      row.here = { id: old.id, name: canOpen ? old.name : '', number: old.number, owner: old.ownerName, canOpen, adds: note ? [...adds, 'a note'] : adds };
    }
    if (row.choice === 'skip') continue;
    // Here already, with everything the file says: nothing to save.
    const bank = VENDOR_KEYS.some((k) => w.values[k] !== undefined);
    if (row.choice === 'add' && row.here && !row.here.adds.length && !bank) continue;
    if (bank && row.here) row.here.adds.push('payment details');
    if (row.choice !== 'add') {
      const name = String(w.values.name ?? '');
      const why = !name && !w.values.phone && !w.values.email ? 'Needs a name, and a phone number or an email.' : !name ? 'Needs a name.' : !w.values.phone && !w.values.email ? 'Needs a phone number or an email.' : null;
      if (why) {
        row.state = 'stop';
        row.stop = why;
        continue;
      }
    }
    const said = String(w.values[notes] ?? '');
    if (said.length > NOTES_MAX) {
      row.state = 'stop';
      row.stop = `${notesField.label} has ${said.length.toLocaleString('en-IN')} letters. Up to ${NOTES_MAX.toLocaleString('en-IN')} fit.`;
      row.marks[notes] = row.stop;
      continue;
    }
    ready.push({ i: w.i, values: w.values, own: withFormulas({ ...w.own }), existing: row.choice === 'add' ? old : null, set, ownSet, note });
  }

  /** What a row adds to the record that is here: empty fields are filled, and anything that differs is written in a note. */
  function gaps(old: Existing, w: Working) {
    const set: Record<string, unknown> = {};
    const ownSet: Record<string, unknown> = {};
    const lines: string[] = [];
    const empty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
    for (const [key, v] of Object.entries(w.values)) {
      if (VENDOR_KEYS.includes(key) || key === 'createdAt' || key === 'ownerId') continue;
      const cur = old[key];
      if (key === notes) {
        const said = String(v);
        const missing = said.split('\n').filter((line) => line.trim() && !String(cur ?? '').includes(line.trim())).join('\n');
        if (empty(cur)) set[key] = said;
        else if (missing) lines.push(missing);
      } else if (key === 'phone' && !empty(cur)) {
        if (v !== cur && v !== old.altPhone) {
          if (empty(old.altPhone)) set.altPhone = v;
          else lines.push(`${labelOfKey(key)}: ${w.texts[key]}`);
        }
      } else if (key === 'altPhone' && (v === old.phone || v === cur)) continue;
      else if (key === 'status' || key === 'priority' || key === 'type' || key === 'source' || key === 'sourceDetail') {
        if (empty(cur)) set[key] = v;
        else if (cur !== v && !(key === 'sourceDetail' && String(cur).includes(String(v)))) lines.push(`${labelOfKey(key)}: ${w.texts[key]}`);
      } else if (empty(cur)) set[key] = v;
      else if (cur instanceof Date ? cur.getTime() !== (v as Date).getTime() : wordKey(String(cur)) !== wordKey(String(v))) lines.push(`${labelOfKey(key)}: ${w.texts[key]}`);
    }
    for (const [key, v] of Object.entries(w.own)) {
      const cur = (old.custom as Record<string, unknown>)[key];
      if (empty(cur)) ownSet[key] = v;
      else if (JSON.stringify(cur) !== JSON.stringify(v)) lines.push(`${labelOfKey(`custom.${key}`)}: ${w.texts[`custom.${key}`]}`);
    }
    return { set, ownSet, note: lines.join('\n') };
  }

  return {
    heading,
    columns: columns.map((field, n) => ({ heading: headings[n]!, field, sample: data.map((d) => d.r[n] ?? '').find(Boolean) ?? '' })),
    fields: fields.map(({ own, max: _max, ...f }) => ({ ...f, kind: own ? own.type : f.kind, ...(own?.type === 'multi_select' ? { options: own.options } : {}) })),
    left,
    groups: [...groups.values()].sort((a, b) => b.rows - a.rows),
    rows,
    ready,
  };
}

type Existing = Record<string, unknown> & { id: string; number: number; name: string; ownerId: string | null; createdBy: string | null; ownerName: string | null; phone: string | null; altPhone: string | null };

/** The records that have these phones or e-mails already. A phone decides; an e-mail counts when one side has no phone. */
async function findExisting(ctx: WorkspaceContext, obj: ImportObject, works: Working[]) {
  const t = obj === 'leads' ? lead : contact;
  const phones = [...new Set(works.flatMap((w) => [w.values.phone, w.values.altPhone]).filter((p): p is string => typeof p === 'string'))];
  const mails = [...new Set(works.map((w) => w.values.email).filter((e): e is string => typeof e === 'string'))];
  const byPhone = new Map<string, Existing>();
  const byMail = new Map<string, Existing>();
  if (phones.length || mails.length) {
    const found = await db
      .select({ rec: t, ownerName: user.name })
      .from(t)
      .leftJoin(user, eq(user.id, t.ownerId))
      .where(and(eq(t.workspaceId, ctx.workspace.id), isNull(t.archivedAt), or(phones.length ? or(inArray(t.phone, phones), inArray(t.altPhone, phones)) : undefined, mails.length ? inArray(t.email, mails) : undefined)))
      .orderBy(t.createdAt);
    for (const { rec, ownerName } of found) {
      const r = { ...(rec as Record<string, unknown>), ownerName } as Existing;
      // Of several, the newest one.
      for (const p of [r.phone, r.altPhone]) if (p) byPhone.set(p, r);
      if (typeof r.email === 'string') byMail.set(r.email.toLowerCase(), r);
    }
  }
  return (v: Record<string, unknown>): Existing | null => {
    const p = [v.phone, v.altPhone].filter((x): x is string => typeof x === 'string');
    const hit = p.map((x) => byPhone.get(x)).find(Boolean);
    if (hit) return hit;
    const mail = typeof v.email === 'string' ? byMail.get(v.email) : undefined;
    return mail && (!p.length || !mail.phone) ? mail : null;
  };
}

export { VENDOR_KEYS };
