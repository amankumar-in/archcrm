import type { QuoteDetail, QuoteItem } from './quotations';

export type Field = 'description' | 'brand' | 'details' | 'size' | 'quantity' | 'unit' | 'rate' | 'discount' | 'gst' | 'optional';
export interface Change {
  kind: 'added' | 'removed' | 'changed';
  section: string;
  before?: QuoteItem;
  after?: QuoteItem;
  fields: Field[];
  /** After less before, in rupees before GST. */
  delta: number;
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();
const size = (i: QuoteItem) => `${Number(i.lengthFt ?? 0)}x${Number(i.widthFt ?? 0)}`;
const amount = (i: QuoteItem | undefined) => (i && !(i.optional && i.selected === false) ? Number(i.amount ?? 0) : 0);

function changed(a: QuoteItem, b: QuoteItem): Field[] {
  const out: Field[] = [];
  if (norm(a.description) !== norm(b.description)) out.push('description');
  if (norm(a.brand) !== norm(b.brand)) out.push('brand');
  if (norm(a.details) !== norm(b.details)) out.push('details');
  if (size(a) !== size(b)) out.push('size');
  if (Number(a.quantity) !== Number(b.quantity)) out.push('quantity');
  if (norm(a.unit) !== norm(b.unit)) out.push('unit');
  if (Number(a.rate) !== Number(b.rate)) out.push('rate');
  if (Number(a.discountPercent) !== Number(b.discountPercent) || Number(a.discountAmount ?? 0) !== Number(b.discountAmount ?? 0)) out.push('discount');
  if (Number(a.gstRate) !== Number(b.gstRate)) out.push('gst');
  if (Boolean(a.optional) !== Boolean(b.optional) || (a.optional && a.selected !== b.selected)) out.push('optional');
  return out;
}

/**
 * What changed between two versions of a quotation, by room. Lines have no lasting id, so they are paired from the
 * closest likeness down: same room and wording, same room and material, then same wording in another room.
 */
export function compareVersions(before: QuoteDetail, after: QuoteDetail): Change[] {
  const left = [...before.items];
  const pairs = new Map<QuoteItem, QuoteItem>();
  const likeness: Array<(i: QuoteItem) => string | null> = [
    (i) => `${norm(i.section)}|${norm(i.description)}|${norm(i.details)}`,
    (i) => `${norm(i.section)}|${norm(i.description)}`,
    (i) => (i.material ? `${norm(i.section)}|${norm(i.material)}` : null),
    (i) => norm(i.description),
  ];
  for (const like of likeness) {
    for (const b of after.items) {
      if (pairs.has(b)) continue;
      const k = like(b);
      const at = k === null ? -1 : left.findIndex((a) => like(a) === k);
      if (at >= 0) pairs.set(b, left.splice(at, 1)[0]!);
    }
  }
  const out: Change[] = [];
  for (const b of after.items) {
    const a = pairs.get(b);
    if (!a) out.push({ kind: 'added', section: b.section ?? '', after: b, fields: [], delta: amount(b) });
    else {
      const fields = changed(a, b);
      if (fields.length) out.push({ kind: 'changed', section: b.section ?? '', before: a, after: b, fields, delta: amount(b) - amount(a) });
    }
  }
  for (const a of left) out.push({ kind: 'removed', section: a.section ?? '', before: a, fields: [], delta: -amount(a) });
  return out;
}
