// Which field each column of a spreadsheet is, from its heading and what is in it.
import { dateOrder, plain, readArea, readDate, readEmails, readPhones } from './import-read.js';

/** A field of ours; "keep": written into the notes under its heading; "skip": left out. */
export type Column = string;

type Heads = Array<[field: string, heading: RegExp]>;
const PHONE = /phone|mobile|\bmob\b|\bcell\b|\btel\b|contact\s*(no|num|#)|whats\s*app|फ़?ोन|मोबाइल|नंबर/i;
const EMAIL = /e-?\s*mail|mail\s*id|ईमेल/i;
const CITY = /\b(city|town|district)\b|शहर/i;
const NOTES = /note|remark|comment|message|description|details?\b|brief|feedback|टिप्पणी|विवरण/i;
const OWNER = /\bowner\b|assign|sales\s*(person|exec|rep|man)|handled|attended|allott?ed|\bagent\b|follow(ed)?\s*by/i;
const OTHER_PHONE = /(alt|other|second|2nd|spouse|wife|husband|home|residen|office|landline).*(phone|mob|no\b|number|contact)|(phone|mobile|contact)\s*(no\.?|number)?\s*[-(]?\s*2\b/i;

const leadHeads: Heads = [
  ['email', EMAIL],
  ['altPhone', OTHER_PHONE],
  ['nextFollowUpAt', /follow|next\s*(call|action|date|meeting)|call\s*back|remind/i],
  ['possessionDate', /possession|hand\s*over|move.?in|start\s*(date|by)/i],
  ['createdAt', /^(date|dt\.?|time\s*stamp|created|दिनांक|तारीख)$|(enq|inq|lead|received|created|entry|added|submitted).*(date|time|\bon\b)|date.*(enq|inq|lead|received|added)/i],
  ['configuration', /config|\bbhk\b|flat\s*type|unit\s*type|typology|home\s*size/i],
  ['carpetArea', /carpet|built.?up|sq\.?\s*(ft|feet|mt|yd)|\bsft\b/i],
  ['budget', /budget|बजट|approx.*(cost|value)|estimated\s*(cost|value)/i],
  ['propertyStatus', /(property|site|building|construction)\s*status/i],
  ['propertyType', /(property|building)\s*(type)?$|type\s*of\s*(property|building|home)/i],
  ['locality', /locality|location|\barea\b|address|society|project\s*name|building\s*name|पता|इलाका/i],
  ['city', CITY],
  ['sourceDetail', /referr?ed\s*by|reference|referr?er|campaign/i],
  ['source', /source|channel|platform|lead\s*from|how\s*did|heard|medium|came\s*from|स्रोत/i],
  ['status', /status|stage/i],
  ['priority', /priority|temperature|\brating\b/i],
  ['service', /requirement|service|scope|(project|work|job)\s*type|type\s*of\s*(work|project)|interest|looking\s*for|काम|ज़?रूरत/i],
  ['requirements', NOTES],
  ['ownerId', OWNER],
  ['lastName', /^(last|sur|family)\s*name$/i],
  ['phone', PHONE],
  ['name', /^(full\s*|first\s*|client.?s?\s*|customer.?s?\s*|contact\s*|lead\s*|party\s*)?(name|person)s?$|^(client|customer|party)s?$|name\s*of|client\s*name|नाम|ग्राहक/i],
];
const contactHeads: Heads = [
  ['email', EMAIL],
  ['altPhone', OTHER_PHONE],
  ['gstin', /\bgst/i],
  ['pan', /^pan\b|\bpan\s*(no|num|card)/i],
  ['msmeNumber', /msme|udyam/i],
  ['bankIfsc', /ifsc/i],
  ['bankAccountNumber', /(account|a\/?c)\s*(no|num)/i],
  ['bankAccountName', /(account|a\/?c)\s*(holder|name)|beneficiary/i],
  ['upiId', /\bupi\b|g\s*pay/i],
  ['bankName', /\bbank\b/i],
  ['paymentTermsDays', /credit\s*(days|period)|payment\s*terms/i],
  ['commissionPercent', /commission/i],
  ['type', /^type|category|relation|type\s*of\s*contact/i],
  ['state', /\bstate\b|राज्य/i],
  ['city', CITY],
  ['address', /address|location|locality|\barea\b|पता/i],
  ['company', /company|\bfirm\b|organi[sz]|business|agency|shop|(vendor|supplier|party|dealer|contractor)s?\s*(name)?$/i],
  ['notes', NOTES],
  ['ownerId', OWNER],
  ['lastName', /^(last|sur|family)\s*name$/i],
  ['phone', PHONE],
  ['name', /^(full\s*|first\s*|client.?s?\s*|customer.?s?\s*|contact\s*)?(name|person)s?$|^(client|customer)s?$|contact\s*person|name\s*of|नाम/i],
];
const SERIAL = /^(s\.?\s*(no|n|r)\.?|sr\.?\s*(no|n)?\.?|sl\.?\s*(no)?\.?|serial.*|no\.?|#|id|row|क्र\.?.*)$/i;

const words = (s: string) => plain(s).replace(/[_\s]+/g, ' ').replace(/^[*:\s]+|[*:\s]+$/g, '');
const share = (values: string[], ok: (v: string) => boolean) => (values.length ? values.filter(ok).length / values.length : 0);
const isPhone = (v: string) => readPhones(v).phones.length > 0;

/** What a row looks like as headings: how many of its cells name a field. A row with a phone number or an e-mail is data. */
function headingScore(row: string[], heads: Heads, own: Array<{ label: string }>) {
  const cells = row.map(words).filter(Boolean);
  if (!cells.length || cells.some((c) => c.length > 60 || isPhone(c) || /@/.test(c) || /^[\d.,/-]+$/.test(c))) return 0;
  return new Set(cells.map((c) => own.find((f) => f.label.toLowerCase() === c.toLowerCase())?.label ?? heads.find(([, re]) => re.test(c))?.[0]).filter(Boolean)).size;
}

/** The row with the headings, looked for in the first rows because many sheets start with a title. -1 when there are none. */
export function findHeadings(cells: string[][], object: 'leads' | 'contacts', own: Array<{ label: string }>): number {
  const heads = object === 'leads' ? leadHeads : contactHeads;
  let best = -1;
  let most = 0;
  cells.slice(0, 15).forEach((row, i) => {
    const n = headingScore(row, heads, own);
    if (n > most) [best, most] = [i, n];
  });
  if (most >= 2) return best;
  // One known heading is enough when phone numbers or e-mails follow it.
  return most === 1 && cells.slice(best + 1, best + 6).some((r) => r.some((c) => isPhone(c) || /@/.test(c))) ? best : -1;
}

/**
 * The field for each column. The heading decides, checked against what is in the column: "Area" with numbers is the
 * carpet area, "Contact" with phone numbers is the phone. A column nobody can place is kept in the notes.
 */
export function placeColumns(headings: string[], rows: string[][], object: 'leads' | 'contacts', allowed: Set<string>, own: Array<{ key: string; label: string }>, fits: (field: string, value: string) => boolean): Column[] {
  const heads = object === 'leads' ? leadHeads : contactHeads;
  const notes = object === 'leads' ? 'requirements' : 'notes';
  const used = new Set<string>();
  const out: Column[] = headings.map(() => '');
  const column = (i: number) => rows.map((r) => plain(r[i] ?? '')).filter(Boolean).slice(0, 300);
  const take = (i: number, field: string) => {
    if (out[i] || used.has(field) || !allowed.has(field)) return false;
    used.add(field);
    out[i] = field;
    return true;
  };
  /** Whether what is in the column can be that field at all. */
  const holds = (field: string, values: string[]) => {
    if (!values.length) return true;
    if (field === 'phone' || field === 'altPhone') return share(values, (v) => /\d{5}/.test(v.replace(/\D/g, '')) || /\d[.\d]*e\+?\d+/i.test(v)) >= 0.3;
    if (field === 'email') return share(values, (v) => readEmails(v).emails.length > 0) >= 0.3;
    if (['nextFollowUpAt', 'possessionDate', 'createdAt'].includes(field)) return share(values, (v) => readDate(v, dateOrder(values).order) !== null) >= 0.3;
    if (field === 'carpetArea') return share(values, (v) => readArea(v) !== null) >= 0.3;
    if (field === 'name') return share(values, (v) => !isPhone(v) && /\p{L}/u.test(v)) >= 0.5;
    return true;
  };
  headings.forEach((h, i) => {
    const mine = own.find((f) => f.label.toLowerCase() === words(h).toLowerCase());
    if (mine) take(i, mine.key);
  });
  headings.forEach((h, i) => {
    const head = words(h);
    if (!head || out[i]) return;
    const values = column(i);
    if (SERIAL.test(head) || !values.length) {
      out[i] = 'skip';
      return;
    }
    if (/^area/i.test(head) && object === 'leads' && share(values, (v) => (readArea(v)?.value ?? 0) >= 50) >= 0.6 && take(i, 'carpetArea')) return;
    if (/^contacts?$/i.test(head) && take(i, share(values, isPhone) >= 0.5 ? 'phone' : 'name')) return;
    // "Flat" is the home size when it says 3BHK, the kind of property when it says so, and a flat number otherwise.
    if (/^(flat|property|house|unit)$/i.test(head)) {
      const field = ['configuration', 'propertyType'].find((f) => share(values, (v) => fits(f, v)) >= 0.5);
      if (field) take(i, field);
      return;
    }
    for (const [field, re] of heads) {
      if (!re.test(head)) continue;
      // "Requirement" is either one of the services or a sentence about the job; "Reference" a source or a person.
      if (field === 'service' && share(values, (v) => fits('service', v)) < 0.5) {
        if (take(i, notes)) return;
        continue;
      }
      if (field === 'sourceDetail' && /^reference$/i.test(head) && share(values, (v) => fits('source', v)) >= 0.5 && take(i, 'source')) return;
      if (holds(field, values) && take(i, field)) return;
    }
  });
  // A second phone column is the other number, whatever it is called.
  headings.forEach((h, i) => {
    if (!out[i] && PHONE.test(words(h)) && holds('phone', column(i))) take(i, used.has('phone') ? 'altPhone' : 'phone');
  });
  // Without headings, or with one missing, phones and e-mails are known by how they look, and the first words are the name.
  headings.forEach((h, i) => {
    const values = column(i);
    if (out[i] || !values.length) return;
    const blank = !words(h);
    if (share(values, (v) => readEmails(v).emails.length > 0) >= 0.6) take(i, 'email');
    else if (share(values, isPhone) >= 0.6) take(i, used.has('phone') ? 'altPhone' : 'phone');
    else if (!blank) return;
    else if (share(values, (v) => /^\d{1,4}$/.test(v)) >= 0.9 && i === 0) out[i] = 'skip';
    else if (!used.has('name') && share(values, (v) => /\p{L}/u.test(v) && !/\d/.test(v)) >= 0.7) take(i, 'name');
    else if (object === 'leads') {
      if (share(values, (v) => /lakh|lac|crore|\bcr\b|₹|\d\s*l\b/i.test(v)) >= 0.5) take(i, 'budget');
      else for (const f of ['source', 'service', 'configuration']) if (share(values, (v) => fits(f, v)) >= 0.6 && take(i, f)) break;
      if (!out[i] && share(values, (v) => readDate(v) !== null) >= 0.6) take(i, 'createdAt');
    }
  });
  return out.map((f, i) => f || (column(i).length ? 'keep' : 'skip'));
}
