import { useFirmKind } from '../../lib/firm-kind';
import { planImport, seedOf, type Choice, type QuoteLineSeen } from '../../lib/design-import';
import { isUnsaved } from '../../lib/unsaved';
import { RecordBranch } from '../../components/Branch';
import { KitchenPlanner, type KitchenPlan, type PlannedLine } from './KitchenPlanner';
import { itemTotal } from '../../lib/site-items';
import type { Room as SiteRoom } from '../../lib/visits';
import { WardrobePlanner } from './WardrobePlanner';
import { VersionsPanel } from './QuoteVersions';
import type { WardrobePlan } from '../../lib/wardrobe';
// The quotation as a document you type into, as Zoho Books' "New Quote" and PandaDoc's pricing table:
// customer, number, dates and validity at the top; one line table with search-as-you-type from the
// catalogue, free-text rows, section headings and area × rate rows; GST per line, a live total, and
// autosave as a draft. Templates, tiers and package rates are an optional "Start from template".
import { BackLink } from '../../ui/BackLink';
import Button, { IconButton, LinkButton, LinkIconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { AddIcon, EditIcon, ChevronDownIcon, ChevronLeftIcon, CrossIcon, ShowMoreHorizontalIcon as ShowMoreIcon } from '../../ui/icons';
import { DragHandleVerticalIcon as DragIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type KeyboardEvent, useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { activeWorkspace, api, ApiError, openUnsaved } from '../../lib/api';
import { formatTime } from '../../lib/calendar';
import { feetInchesInput, formatFeetInches as feetInches, parseLength } from '../../lib/measure';
import { formatPhone } from '../../lib/leads';
import { lineAmount, quoteTotals, stepDues, units } from '../../lib/quote-math';
import { inr0, inr2, inrSigned, pickForTier, quoteNumber, rateFor, useQuoteCatalogue, useQuoteOptions, type Catalogue, type LibraryItem, type QuoteDetail } from '../../lib/quotations';
import { PersonSelect } from '../../components/People';
import { TextSelect } from '../../components/TextSelect';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { ChoiceCard } from './ChoiceCard';
import { BrandPicker, CompareTiers, SaveTemplateDialog, TierPicker } from './QuoteParts';
import { AiDraftNote } from './AiDraft';
import { EmailQuoteModal, evalMaths, marginText, QuoteActivity, QuoteFiles } from './QuoteExtras';
import { QuoteVisuals } from './QuoteVisuals';
import { Journey } from '../../components/Journey';
import { useIsMobile } from '../../shell/use-is-mobile';
import { formatDate } from '../../lib/leads';
import { API_URL } from '../../config';
import { QuoteSheet } from './QuotationPrint';
import { SendQuote } from './SendQuote';
import { settleAmount } from '../../lib/money';
import { QuoteDesignList } from './QuoteDesignList';
import { lineQuantity, type DesignLine, type DesignList } from '../../lib/design-list';
import Lozenge from '../../components/Lozenge';

const t = labels.quotes;
const e = labels.quoteEdit;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const nowMs = () => Date.now();
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

interface Item {
  kind: 'item';
  key: string;
  description: string;
  material: string;
  brand: string;
  finish: string;
  product: string;
  /** The line of the design's material list this came from. */
  designLineId: string;
  visitItemId: string;
  visitSeed: string;
  libraryItemId: string;
  details: string;
  showDetails: boolean;
  showSize: boolean;
  /** Where the quantity came from (shown under it), for example "Floor 13 × 11 ft". */
  qtyNote?: string;
  /** The measured room this line started from (kept when units change, so switching back restores it). */
  room?: Room;
  lengthFt: string;
  widthFt: string;
  optional: boolean;
  hsnSac: string;
  unit: string;
  quantity: string;
  rate: string;
  discountPercent: string;
  /** Discount typed in rupees instead of percent (Zoho's ₹ / % switch). */
  discountMode?: 'pct' | 'amt';
  discountAmount?: string;
  /** The client may change the quantity on their link. */
  clientQty?: boolean;
  gstRate: string;
}
interface Heading {
  kind: 'heading';
  key: string;
  name: string;
}
type Line = Item | Heading;

let seq = 0;
const key = () => `l${++seq}`;
const toNums = (r: Item) => ({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: r.discountMode === 'amt' ? 0 : num(r.discountPercent), discountAmount: r.discountMode === 'amt' ? num(r.discountAmount ?? '') || null : null, gstRate: num(r.gstRate), optional: r.optional, selected: !r.optional });
/** "12x14", "12 × 14" or "12*14" in a quantity box means length × breadth. */
const dims = (s: string) => {
  const m = /^\s*(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*$/i.exec(s);
  return m ? { l: m[1]!, b: m[2]! } : null;
};
const product = (l: string, b: string) => String(Math.round(num(l) * num(b) * 100) / 100);
/**
 * Select the whole number when the field is entered by Tab or by a click, so typing replaces it (Zoho, Sheets).
 * A click would put the caret back on mouse-up, so the first mouse-up after focus is cancelled.
 */
const selectAll = (e: { currentTarget: HTMLInputElement }) => {
  const el = e.currentTarget;
  el.dataset.justFocused = '1';
  el.select();
};
const keepSelection = (e: { currentTarget: HTMLInputElement; preventDefault: () => void }) => {
  if (e.currentTarget.dataset.justFocused) {
    e.preventDefault();
    delete e.currentTarget.dataset.justFocused;
  }
};
/** A row the person has put something on. A new row's quantity of 1 is ours, not theirs, so it does not count. */
const isFilled = (r: Item) => Boolean(r.description.trim() || r.rate || r.details || r.lengthFt || (r.quantity && r.quantity !== '1'));

interface Step {
  key: string;
  label: string;
  share: string;
}
/** A length typed as on site (11'2", 11.2, 3400) and kept in feet, so the sizes on a quotation read as they were measured. */
function SizeBox({ label, value, invalid, onChange }: { label: string; value: string; invalid?: boolean; onChange: (feet: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const feet = typed === null ? null : parseLength(typed);
  return (
    <Textfield
      isCompact
      aria-label={label}
      placeholder={`10'6"`}
      value={typed ?? feetInchesInput(num(value) || null)}
      isInvalid={invalid || Number.isNaN(feet)}
      onFocus={selectAll}
      onMouseUp={keepSelection}
      onBlur={() => setTyped(null)}
      onChange={(ev) => {
        const x = ev.currentTarget.value;
        setTyped(x);
        const n = parseLength(x);
        if (n === null) onChange('');
        else if (!Number.isNaN(n)) onChange(String(r2(n)));
      }}
    />
  );
}

/** The size of a measured line in words, as long as nobody has written anything of their own beside it. */
const onlyRoom = (l: Item) => Boolean(l.room?.h && l.lengthFt !== '0') && (!l.details || /^Room [^.\n]*$/.test(l.details));

/** A new line nobody has typed on: shown as one box, the rest comes with the first letter. */
const untyped = (l: Item) => !l.description.trim() && !l.rate && !l.showDetails && !l.showSize && !l.lengthFt;

/** "50% advance" a line becomes a step with its share; a line without a percentage keeps its words. */
function parsePlan(text: string): Step[] {
  return text
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((line) => {
      const m = /^(\d+(?:\.\d+)?)\s*%\s*(.*)$/.exec(line);
      const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
      return m ? { key: key(), share: m[1]!, label: cap(m[2]!) } : { key: key(), share: '', label: cap(line) };
    });
}

/** Lines with their section (the heading above them), as the API stores them. */
function withSections(lines: Line[]) {
  let section = '';
  const out: Array<Item & { section: string }> = [];
  for (const l of lines) {
    if (l.kind === 'heading') section = l.name.trim();
    else out.push({ ...l, section });
  }
  return out;
}

/** A measured room on a line: sizes, height (0 when not measured), door and window area to leave out, and whether the
 *  ceiling is painted too. Kept in the line's details, so it survives a reload. */
interface Room {
  l: number;
  b: number;
  h: number;
  openings: number;
  ceiling: boolean;
}
type Measure = 'count' | 'twoWalls' | 'floor' | 'walls' | 'front' | null;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function measureOf(item: { unit: string; category?: string; material?: string | null; description: string }): Measure {
  const text = `${item.category ?? ''} ${item.material ?? ''} ${item.description}`.toLowerCase();
  if (['nos', 'set', 'pair', 'lumpsum', 'lot', 'point'].includes(item.unit)) return 'count';
  if (item.unit === 'rft') return 'twoWalls';
  if (item.unit !== 'sqft') return null;
  if (/paint|putty|emulsion|wallpaper|texture/.test(text)) return 'walls';
  if (/floor|tile|ceiling|gypsum|rug|carpet|waterproof/.test(text)) return 'floor';
  return 'front';
}

export function parseRoom(i: { lengthFt?: number | null; widthFt?: number | null; details?: string | null; description: string }): Room | undefined {
  const d = i.details ?? '';
  if (!i.lengthFt || !i.widthFt || !(/Room /.test(d) || /, measured /.test(i.description))) return undefined;
  return {
    l: Number(i.lengthFt),
    b: Number(i.widthFt),
    // "height 9'6\"" as written now, or "height 9.5 ft" on older lines.
    h: Number(/height ([\d.]+) ft/i.exec(d)?.[1] ?? 0) || parseLength(/height (\d+[′']\s*(?:[\d.]+[″"])?)/i.exec(d)?.[1] ?? '') || 0,
    openings: Number(/less ([\d.]+) sq ft/.exec(d)?.[1] ?? 0),
    ceiling: /ceiling included/.test(d),
  };
}

export function roomDetails(room: Room, measure: Measure) {
  const parts = [`Room ${feetInches(room.l)} × ${feetInches(room.b)}, ${room.h ? `height ${feetInches(room.h)}` : 'height not measured'}`];
  if (measure === 'walls' && room.openings) parts.push(`less ${room.openings} sq ft doors and windows`);
  if (measure === 'walls' && room.ceiling) parts.push('ceiling included');
  return parts.join(', ');
}

/** The quantity a measured room gives an item of this kind, and the note shown with it. */
export function fromRoom(room: Room, measure: Measure): { quantity: string; qtyNote: string; showSize: boolean; lengthFt: string; widthFt: string } {
  const L = String(room.l);
  const B = String(room.b);
  const none = { showSize: false, lengthFt: '', widthFt: '' };
  if (measure === 'count') return { ...none, quantity: '1', qtyNote: '' };
  if (measure === 'twoWalls') return { ...none, quantity: String(r2(room.l + room.b)), qtyNote: t.qtyFromTwoWalls(feetInches(room.l), feetInches(room.b)) };
  if (measure === 'floor') return { showSize: true, lengthFt: L, widthFt: B, quantity: String(r2(room.l * room.b)), qtyNote: '' };
  if (measure === 'walls') {
    if (!room.h) return { ...none, quantity: '', qtyNote: t.qtyNeedHeight };
    const walls = 2 * (room.l + room.b) * room.h;
    const total = r2(Math.max(0, walls - room.openings) + (room.ceiling ? room.l * room.b : 0));
    return { ...none, quantity: String(total), qtyNote: t.qtyFromWallsFull(feetInches(room.l), feetInches(room.b), feetInches(room.h), room.openings, room.ceiling) };
  }
  if (measure === 'front') {
    const w = Math.min(room.l, room.b);
    return { ...none, quantity: String(r2(w * 7)), qtyNote: t.qtyFront(feetInches(w)) };
  }
  return { ...none, quantity: '', qtyNote: '' };
}

/** A saved line's room, and the note and size boxes that go with its measure (the saved quantity is kept). */
function roomState(i: QuoteDetail['items'][number]) {
  const room = parseRoom(i);
  if (!room) return { showSize: Boolean(i.lengthFt || i.widthFt), room: undefined, qtyNote: undefined };
  const measure = /, measured /.test(i.description) ? 'floor' : measureOf({ unit: i.unit, material: i.material, description: i.description });
  const calc = fromRoom(room, measure);
  return { room, showSize: measure === 'floor', qtyNote: calc.qtyNote };
}

function fromData(data: QuoteDetail): Line[] {
  const lines: Line[] = [];
  let section = '';
  for (const i of data.items) {
    if (i.section !== section) {
      section = i.section;
      if (section) lines.push({ kind: 'heading', key: key(), name: section });
    }
    lines.push({
      kind: 'item',
      key: key(),
      description: i.description,
      material: i.material ?? '',
      brand: i.brand ?? '',
      finish: i.finish ?? '',
      product: i.product ?? '',
      designLineId: i.designLineId ?? '',
      visitItemId: i.visitItemId ?? '',
      visitSeed: i.visitSeed ?? '',
      libraryItemId: i.libraryItemId ?? '',
      details: i.details ?? '',
      showDetails: Boolean(i.details || i.brand || i.finish || i.product || i.designLineId),
      ...roomState(i),
      lengthFt: i.lengthFt ? String(i.lengthFt) : '',
      widthFt: i.widthFt ? String(i.widthFt) : '',
      optional: Boolean(i.optional),
      hsnSac: i.hsnSac ?? '',
      unit: i.unit,
      quantity: (() => {
        const r = parseRoom(i);
        return r && !r.h && measureOf({ unit: i.unit, material: i.material, description: i.description }) === 'walls' ? '' : String(i.quantity);
      })(),
      rate: i.rate ? String(i.rate) : '',
      discountPercent: i.discountPercent ? String(i.discountPercent) : '',
      discountMode: i.discountAmount ? 'amt' : 'pct',
      discountAmount: i.discountAmount ? String(i.discountAmount) : '',
      clientQty: Boolean(i.clientQty),
      gstRate: String(i.gstRate),
    });
  }
  return lines;
}

export function QuoteDocument({ data, onReload }: { data: QuoteDetail; onReload: () => Promise<void> }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const catalogue = useQuoteCatalogue().data;
  const options = useQuoteOptions().data;
  const firmTypes = useFirmTypes().data;
  const states = useMemo(() => firmTypes?.states ?? [], [firmTypes]);
  const q = data.quotation;
  const defaultRate = data.firm.gstRates.includes(18) ? '18' : String(data.firm.gstRates[0] ?? 0);
  const blankItem = (patch: Partial<Item> = {}): Item => ({ kind: 'item', key: key(), description: '', material: '', brand: '', finish: '', product: '', designLineId: '', visitItemId: '', visitSeed: '', libraryItemId: '', details: '', showDetails: false, showSize: false, lengthFt: '', widthFt: '', optional: false, hsnSac: '', unit: 'nos', quantity: '1', rate: '', discountPercent: '', gstRate: defaultRate, ...patch });

  const [h, setH] = useState({
    title: q.title === t.printTitle ? '' : q.title,
    clientName: q.clientName === 'Client' ? '' : q.clientName,
    clientPhone: formatPhone(q.clientPhone),
    clientAddress: q.clientAddress ?? '',
    clientGstin: q.clientGstin ?? '',
    clientEmail: q.clientEmail ?? '',
    siteAddress: q.siteAddress ?? '',
    scope: q.scope ?? '',
    discountType: (q.discountType ?? 'percent') as 'percent' | 'amount',
    discountValue: q.discountValue ? String(q.discountValue) : '',
    adjustment: q.adjustment ? String(q.adjustment) : '',
    reverseCharge: Boolean(q.reverseCharge),
    shipping: q.shipping ? String(q.shipping) : '',
    shippingGstRate: String(q.shippingGstRate ?? 18),
    retainerPercent: q.retainerPercent ? String(q.retainerPercent) : '',
    contactId: q.contactId ?? '',
    placeOfSupply: q.placeOfSupply ?? '',
    placeChosen: Boolean(q.placeChosen),
    quoteDate: q.quoteDate,
    validUntil: q.validUntil ?? '',
    referenceNumber: q.referenceNumber ?? '',
    salespersonId: q.salespersonId ?? '',
    notes: q.notes ?? '',
    terms: q.terms ?? '',
    paymentTerms: q.paymentTerms ?? '',
    workTypeId: q.workTypeId ?? '',
    tierId: q.tierId ?? '',
    area: q.area ? String(q.area) : '',
  });
  const [lines, setLines] = useState<Line[]>(() => {
    const l = fromData(data);
    return l.length ? l : [blankItem()];
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [snapshot, setSnapshot] = useState(q.designSnapshot ?? null);
  const [error, setError] = useState<Error | null>(null);
  const [state, setState] = useState<{ kind: 'idle' | 'dirty' | 'saving' | 'saved' | 'failed'; at?: number }>({ kind: 'idle' });
  const [billingOpen, setBillingOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const kind = useFirmKind();
  const [kitchenOpen, setKitchenOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [plans, setPlans] = useState(q.plans ?? null);
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const phone = useIsMobile();
  const [sendOpen, setSendOpen] = useState(false);
  const [preview, setPreview] = useState<QuoteDetail | null>(null);
  // The payment schedule is the quotation's payment terms, one step a line ("50% advance"). Its first step is
  // the advance, so the share is typed once and the advance invoice, the print and the project agree.
  const [plan, setPlan] = useState<Step[]>(() => parsePlan(q.paymentTerms ?? ''));
  const [planFocus, setPlanFocus] = useState<string | null>(null);
  // Boxes come when they are wanted: the schedule reads as text until it is changed, the scope and reference until asked for.
  const [planOpen, setPlanOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(Boolean(q.scope));
  const [refOpen, setRefOpen] = useState(Boolean(q.referenceNumber));
  const items = withSections(lines);
  const opts = { discountType: h.discountType, discountValue: num(h.discountValue), adjustment: num(h.adjustment), shipping: { amount: num(h.shipping), gstRate: num(h.shippingGstRate) } };
  const totals = quoteTotals(items.map(toNums), data.firm.state, h.placeOfSupply || null, opts);
  // The state the site is in, read from the address by the server. It fills the place of supply unless someone picked another.
  const [site, setSite] = useState<string | null>(null);
  const [placeNote, setPlaceNote] = useState<string | null>(null);
  const address = h.siteAddress || h.clientAddress;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (asked.current === `${address}|${h.contactId}`) return;
    const timer = setTimeout(
      () => {
        asked.current = `${address}|${h.contactId}`;
        void api<{ place: string | null }>(`/api/place-of-supply?quotationId=${q.id}&address=${encodeURIComponent(address)}`, { quiet: true })
          .then(({ place }) => {
            setSite(place);
            if (h.placeChosen || (place ?? '') === h.placeOfSupply) return;
            const name = (k: string) => states.find((s) => s.key === k)?.label ?? k;
            setPlaceNote(place ? t.placeMoved(h.placeOfSupply ? name(h.placeOfSupply) : '', name(place)) || null : null);
            setH((x) => ({ ...x, placeOfSupply: place ?? '' }));
            setState({ kind: 'dirty' });
          })
          .catch(() => undefined);
      },
      asked.current === null ? 0 : 700,
    );
    return () => clearTimeout(timer);
  }, [address, h.contactId, h.placeChosen, h.placeOfSupply, q.id, states]);
  const library = (catalogue?.items ?? []).filter((i) => i.active);
  /** The catalogue cost of a line, for people who see costs (PandaDoc's hidden Cost column). */
  const costOf = (l: Item) => {
    if (!can('costs.view') || !l.libraryItemId) return null;
    const c = library.find((x) => x.id === l.libraryItemId)?.purchaseRate;
    return c ? Number(c) : null;
  };
  const touch = () => setState({ kind: 'dirty' });
  const change = (patch: Partial<typeof h>) => {
    setH((x) => ({ ...x, ...patch }));
    touch();
  };
  const writePlan = (next: Step[]) => {
    setPlan(next);
    change({ paymentTerms: next.filter((r) => r.label.trim() || num(r.share)).map((r) => (num(r.share) ? `${num(r.share)}% ${r.label.trim()}`.trim() : r.label.trim())).join('\n'), retainerPercent: next[0] && num(next[0].share) ? String(num(next[0].share)) : '' });
  };
  const setStep = (k: string, patch: Partial<Step>) => writePlan(plan.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  const addStep = () => {
    const left = Math.max(0, 100 - plan.reduce((n, r) => n + num(r.share), 0));
    const step: Step = { key: key(), label: '', share: left ? String(left) : '' };
    setPlanFocus(step.key);
    writePlan([...plan, step]);
  };
  /** The same rupees as the client's page, the print and the project: the last step takes what rounding leaves. */
  const stepAmount = stepDues(totals.total, plan.map((r) => ({ percent: num(r.share) })));
  const planSum = Math.round(plan.reduce((n, r) => n + num(r.share), 0) * 100) / 100;
  /** Measured lines whose size is being changed; the others say it in one line. */
  const [sizing, setSizing] = useState<string[]>([]);
  const folded = (l: Item) => onlyRoom(l) && !sizing.includes(l.key);
  const setLine = (k: string, patch: Partial<Item> | Partial<Heading>) => {
    setLines((ls) => ls.map((l) => (l.key === k ? ({ ...l, ...(l.kind === 'item' && l.designLineId ? rateOnly(patch as Partial<Item>) : patch) } as Line) : l)));
    touch();
  };
  const insertAfter = (k: string | null, line: Line) => {
    setLines((all) => {
      // A measured line takes the place of the empty row a new quotation opens with.
      const ls = !k && line.kind === 'item' && line.showSize && all.length === 1 && all[0]!.kind === 'item' && untyped(all[0]!) ? [] : all;
      const i = k ? ls.findIndex((l) => l.key === k) : ls.length - 1;
      return [...ls.slice(0, i + 1), line, ...ls.slice(i + 1)];
    });
    setFocusKey(line.key);
    touch();
  };
  /** The first heading goes above lines that have none, so no row is left outside a section; later ones start a new section at the end. */
  const addHeading = () => {
    const heading: Heading = { kind: 'heading', key: key(), name: '' };
    if (!lines.some((l) => l.kind === 'heading') && lines.some((l) => l.kind === 'item' && isFilled(l))) {
      setLines((ls) => [heading, ...ls]);
      setFocusKey(heading.key);
      touch();
      return;
    }
    const item = blankItem();
    setLines((ls) => [...ls.filter((l) => !(l.kind === 'item' && !isFilled(l) && ls.length > 1)), heading, item]);
    setFocusKey(heading.key);
    touch();
  };
  const [dragKey, setDragKey] = useState<string | null>(null);
  const dropOn = (target: string) => {
    if (!dragKey || dragKey === target) return;
    setLines((ls) => {
      const from = ls.findIndex((l) => l.key === dragKey);
      const to = ls.findIndex((l) => l.key === target);
      if (from < 0 || to < 0) return ls;
      const next = [...ls];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved!);
      return next;
    });
    setDragKey(null);
    touch();
  };
  const saveToCatalogue = async (r: Item) => {
    try {
      await api('/api/quote-items', { method: 'POST', json: { category: '', description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, rate: num(r.rate), gstRate: num(r.gstRate) } });
      await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
      toast(t.savedToLibrary);
    } catch (e) {
      setError(e as Error);
    }
  };
  const move = (k: string, dir: -1 | 1) => {
    setLines((ls) => {
      const i = ls.findIndex((l) => l.key === k);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ls.length) return ls;
      const next = [...ls];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
    touch();
  };
  const remove = (k: string) => {
    setLines((ls) => {
      const next = ls.filter((l) => l.key !== k);
      return next.length ? next : [blankItem()];
    });
    touch();
  };
  /** An area quantity (sq ft) makes no sense in running feet or numbers: clear it and say so. */
  const unitChange = (l: Item, unit: string): Partial<Item> => {
    if (l.room) return { unit, ...quantityFor(l, { unit, description: l.description, material: l.material }) };
    const area = ['sqft', 'sqm'];
    if (unit !== l.unit && area.includes(l.unit) && !area.includes(unit) && num(l.quantity) > 1) {
      toast(t.unitChanged(l.quantity, unitLabel(l.unit), unitLabel(unit)));
      return { unit, quantity: '', lengthFt: '', widthFt: '', showSize: false };
    }
    return { unit };
  };
  /**
   * Quantity for a catalogue item picked on a line: from the measurement that fits its unit, never the room's floor
   * area for everything. Floor and ceiling work take L × B; painting takes the walls (2 × (L + B) × height);
   * counts start at 1; running feet and front areas (wardrobes, TV units) are left for the designer, with a note.
   */
  const quantityFor = (l: Item, item: { unit: string; category?: string; material?: string | null; description: string }): Partial<Item> => {
    const measure = measureOf(item);
    if (!l.room) return measure === 'count' ? { quantity: l.quantity || '1' } : { quantity: l.quantity || '' };
    return { ...fromRoom(l.room, measure), details: roomDetails(l.room, measure) };
  };
  /** Height, doors and windows, or ceiling changed on a painted line: work the wall area out again. */
  const setRoom = (l: Item, patch: Partial<Room>) => {
    if (!l.room) return;
    const room = { ...l.room, ...patch };
    setLine(l.key, { room, ...fromRoom(room, 'walls'), details: roomDetails(room, 'walls') });
  };
  const fromCatalogue = (item: LibraryItem): Partial<Item> => ({
    description: item.description,
    material: item.material ?? '',
    brand: item.brand ?? '',
    libraryItemId: item.id,
    hsnSac: item.hsnSac ?? '',
    unit: item.unit,
    rate: item.rate ? String(item.rate) : '',
    gstRate: data.firm.gstRates.includes(Number(item.gstRate)) ? String(Number(item.gstRate)) : defaultRate,
  });

  /**
   * A planner's lines go under its room (the existing heading if the quote has one). A room planned before has its
   * lines updated in place, keeping any discount set on them.
   */
  const stamp = (visitItemId: string | undefined, l: Item): Item => (visitItemId ? { ...l, visitItemId, visitSeed: seedOf(l.description, l.quantity, l.unit, l.rate) } : l);
  const addPlanned = (section: string, planned: PlannedLine[], replanned: boolean) => {
    const made: Item[] = planned.map((p) => stamp(p.visitItemId, blankItem({ ...(p.item ? fromCatalogue(p.item) : { material: p.material }), description: p.item?.description ?? p.description, unit: p.unit, quantity: String(p.quantity), details: p.details, showDetails: Boolean(p.details), ...(p.size ? { lengthFt: String(p.size.heightFt), widthFt: String(p.size.widthFt), showSize: true } : {}) })));
    setLines((ls) => {
      // An untouched starting row would make the quotation fail to save: drop it.
      let kept = ls.filter((l) => !(l.kind === 'item' && (!isFilled(l) || (!l.description.trim() && !l.rate.trim()))));
      const at = kept.findIndex((l) => l.kind === 'heading' && l.name.trim().toLowerCase() === section.toLowerCase());
      if (at < 0) return [...kept, { kind: 'heading', key: key(), name: section }, ...made];
      let end = at + 1;
      while (end < kept.length && kept[end]!.kind === 'item') end++;
      const left = [...made];
      if (replanned)
        kept = kept.map((l, i) => {
          if (l.kind !== 'item' || i <= at || i >= end) return l;
          const m = left.findIndex((x) => x.material === l.material);
          if (m < 0) return l;
          const [x] = left.splice(m, 1) as [Item];
          // The same catalogue item keeps the rate typed on the line; another finish brings its own.
          const same = x.libraryItemId === l.libraryItemId;
          return { ...l, ...(same ? {} : { description: x.description, brand: x.brand, libraryItemId: x.libraryItemId, rate: x.rate, hsnSac: x.hsnSac, gstRate: x.gstRate }), unit: x.unit, quantity: x.quantity, details: x.details, showDetails: x.showDetails };
        });
      return [...kept.slice(0, end), ...left, ...kept.slice(end)];
    });
    touch();
  };
  /** The catalogue prices a line the designer wrote; it never changes what they wrote. */
  const rateOnly = (patch: Partial<Item>): Partial<Item> => {
    if (!patch.libraryItemId) return patch;
    const { libraryItemId, rate, hsnSac, gstRate } = patch;
    return { libraryItemId, rate, hsnSac, gstRate };
  };
  const sizeOf = (l: Item) => (num(l.lengthFt) && num(l.widthFt) ? `${feetInches(num(l.lengthFt)!)} × ${feetInches(num(l.widthFt)!)}` : '');
  /** The designer's specification read in one line: only what is filled in. */
  const specLine = (l: Item) => [l.material, l.brand, l.product, l.finish && `${labels.materialList.finishIs} ${l.finish}`, sizeOf(l), l.details].filter(Boolean).join(', ');
  /** The quotation's lines as the import needs them, each under the room of the heading above it. */
  const seen = () => {
    let room = '';
    return lines.flatMap((l): QuoteLineSeen[] => {
      if (l.kind === 'heading') return (room = l.name), [];
      if (!isFilled(l)) return [];
      return [{ key: l.key, room, description: l.description, rate: num(l.rate) ?? 0, quantity: num(l.quantity) ?? 0, unit: l.unit, finish: l.finish, product: l.product, discount: num(l.discountPercent) ?? 0, size: Math.abs((num(l.lengthFt) ?? 0) * (num(l.widthFt) ?? 0) - (num(l.quantity) ?? 0)) < 0.5 ? sizeOf(l) : '', designLineId: l.designLineId, visitItemId: l.visitItemId, visitSeed: l.visitSeed }];
    });
  };
  /** Brings the design's material list in, or takes the designer's later changes. Rates typed here stay. */
  const takeDesign = (list: DesignList, choices: Record<string, Choice>) => {
    const plan = planImport(seen(), list.lines, snapshot, list.visit);
    const words = (d: DesignLine): Partial<Item> => {
      const sized = d.heightFt && d.widthFt && d.count === 1;
      return { designLineId: d.id, description: d.item, material: d.material, brand: d.brand, product: d.product, finish: d.finish, unit: d.unit, quantity: String(lineQuantity(d)), lengthFt: sized ? String(d.heightFt) : '', widthFt: sized ? String(d.widthFt) : '', showSize: Boolean(sized), showDetails: true, details: d.heightFt && d.widthFt && d.count > 1 ? `${feetInches(d.heightFt)} × ${feetInches(d.widthFt)} × ${d.count}` : '' };
    };
    const made = (d: DesignLine) => {
      const r = list.rates?.[d.id];
      return blankItem({ ...words(d), visitItemId: d.visitItemId ?? '', libraryItemId: d.catalogItemId ?? '', ...(r ? { rate: r.rate ? String(r.rate) : '', hsnSac: r.hsnSac ?? '', gstRate: data.firm.gstRates.includes(r.gstRate) ? String(r.gstRate) : defaultRate } : {}) });
    };
    setLines((ls) => {
      let kept = ls
        .filter((l) => !(l.kind === 'item' && (plan.remove.includes(l.key) || (!l.designLineId && !isFilled(l)))))
        .map((l) => {
          const change = l.kind === 'item' ? plan.update.find((u) => u.key === l.key) : undefined;
          return change && l.kind === 'item' ? { ...l, ...words(change.line), details: words(change.line).details || l.details } : l;
        });
      for (const x of plan.incoming) {
        const choice = x.replace ? 'designer' : x.match ? choices[x.line.id] : 'both';
        const old = x.match && kept.find((l): l is Item => l.kind === 'item' && l.key === x.match!.key);
        if (old && choice === 'mine') continue;
        if (old && choice === 'designer') {
          const line = made(x.line);
          // A price somebody worked on is kept when the designer's line has none; a price the system filled in is not.
          const price = !x.replace && !line.rate && old.unit === line.unit ? { rate: old.rate, hsnSac: old.hsnSac, gstRate: old.gstRate, discountPercent: old.discountPercent } : {};
          kept = kept.map((l) => (l === old ? { ...line, ...price, visitItemId: line.visitItemId || old.visitItemId } : l));
          continue;
        }
        const d = x.line;
        const at = kept.findIndex((l) => l.kind === 'heading' && l.name.trim().toLowerCase() === d.room.toLowerCase());
        if (at < 0) {
          kept = [...kept, { kind: 'heading', key: key(), name: d.room || labels.materialList.other }, made(d)];
          continue;
        }
        let end = at + 1;
        while (end < kept.length && kept[end]!.kind === 'item') end++;
        kept = [...kept.slice(0, end), made(d), ...kept.slice(end)];
      }
      return kept.length ? kept : [blankItem()];
    });
    setSnapshot(list.lines);
    touch();
    toast(labels.materialList.brought(plan.update.length + plan.incoming.filter((x) => x.replace || !x.match || choices[x.line.id] !== 'mine').length, plan.incoming.filter((x) => x.replace).length));
  };
  /** The items written down on the latest site visit, room by room, with their sizes and materials. Nothing is typed twice. */
  const addFromVisit = async () => {
    const on = q.projectId ? `projectId=${q.projectId}` : q.dealId ? `dealId=${q.dealId}` : q.leadId ? `leadId=${q.leadId}` : `contactId=${q.contactId}`;
    const res = await api<{ visits: Array<{ rooms: SiteRoom[] }> }>(`/api/site-visits/measurements?${on}`).catch((err: Error) => (setError(err), null));
    if (!res) return;
    const rooms = res.visits.find((x) => x.rooms.some((r) => r.items?.length))?.rooms.filter((r) => r.items?.length) ?? [];
    if (!rooms.length) return toast(e.noVisitItems);
    let added = 0;
    for (const room of rooms) {
      // An item already on the quotation under this room is not added again.
      const at = lines.findIndex((l) => l.kind === 'heading' && l.name.trim().toLowerCase() === room.name.toLowerCase());
      const next = lines.findIndex((l, i) => i > at && l.kind === 'heading');
      const there = at < 0 ? [] : lines.slice(at + 1, next < 0 ? lines.length : next).map((l) => (l.kind === 'item' ? l.description.trim().toLowerCase() : ''));
      const fresh = (room.items ?? []).filter((x) => !there.includes(x.name.toLowerCase()) && !lines.some((l) => l.kind === 'item' && l.visitItemId === x.id));
      added += fresh.length;
      if (fresh.length)
        addPlanned(room.name, fresh.map((x): PlannedLine => {
          const total = itemTotal(x);
          return { visitItemId: x.id, material: x.name, item: undefined, description: x.name, unit: total.unit, quantity: total.quantity, details: [x.material, x.brand].filter(Boolean).join(' · '), ...(x.heightFt && x.widthFt && x.count === 1 ? { size: { heightFt: x.heightFt, widthFt: x.widthFt } } : {}) };
        }), false);
    }
    toast(added ? e.addedFromVisit(added) : e.visitItemsThere);
  };
  const savePlan = async (body: { kitchen: KitchenPlan } | { wardrobe: WardrobePlan }) => {
    const res = await api<{ plans: NonNullable<typeof plans> }>(`/api/quotations/${q.id}/plans`, { method: 'PUT', json: body, quiet: true }).catch(() => null);
    if (res) setPlans(res.plans);
  };

  const payload = (strict: boolean) => ({
    title: h.title.trim() || t.printTitle,
    clientName: h.clientName.trim() || 'Client',
    clientPhone: h.clientPhone || null,
    clientAddress: h.clientAddress || null,
    clientGstin: h.clientGstin || null,
    clientEmail: h.clientEmail || null,
    siteAddress: h.siteAddress || null,
    scope: h.scope || null,
    discountType: h.discountType,
    discountValue: num(h.discountValue),
    adjustment: num(h.adjustment),
    reverseCharge: h.reverseCharge,
    shipping: num(h.shipping),
    shippingGstRate: num(h.shippingGstRate),
    // The first step of the payment schedule is the advance, whether or not the schedule was touched here.
    retainerPercent: (plan[0] && num(plan[0].share)) || null,
    contactId: h.contactId || null,
    placeOfSupply: h.placeOfSupply || null,
    placeChosen: h.placeChosen,
    quoteDate: h.quoteDate,
    validUntil: h.validUntil || null,
    referenceNumber: h.referenceNumber || null,
    salespersonId: h.salespersonId || null,
    notes: h.notes || null,
    terms: h.terms || null,
    paymentTerms: h.paymentTerms || null,
    workTypeId: h.workTypeId || null,
    tierId: h.tierId || null,
    area: num(h.area) || null,
    ...(snapshot ? { designSnapshot: snapshot } : {}),
    // Autosave keeps half-typed rows on screen and saves only complete ones.
    items: items
      .filter((r) => (strict ? isFilled(r) : r.description.trim() && num(r.quantity) > 0))
      .map((r) => ({ section: r.section, description: r.description, details: r.details || null, lengthFt: num(r.lengthFt) || r.room?.l || null, widthFt: num(r.widthFt) || r.room?.b || null, material: r.material || null, brand: r.brand || null, finish: r.finish.trim() || null, libraryItemId: r.libraryItemId || null, product: r.product.trim() || null, designLineId: r.designLineId || null, visitItemId: r.visitItemId || null, visitSeed: r.visitSeed || null, hsnSac: r.hsnSac || null, unit: r.unit, clientQty: Boolean(r.clientQty), ...toNums(r) })),
  });

  const save = async (strict: boolean, quiet = !strict) => {
    setState({ kind: 'saving' });
    if (strict) {
      setErrors({});
      setError(null);
    }
    try {
      await api(`/api/quotations/${q.id}`, { method: 'PUT', json: payload(strict), quiet });
      setState({ kind: 'saved', at: nowMs() });
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      return true;
    } catch (e) {
      setState({ kind: 'failed' });
      if (strict) {
        if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
        setError(e as Error);
      }
      return false;
    }
  };
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  // Autosave a second and a half after the last change, as Zoho and PandaDoc do for drafts.
  useEffect(() => {
    if (state.kind !== 'dirty') return;
    const timer = setTimeout(() => void saveRef.current(false), 1500);
    return () => clearTimeout(timer);
  }, [state, h, lines]);

  /** Lines or rooms still at ₹0 are usually forgotten rates: ask before the client sees them. */
  /** Lines that would show ₹0 to the client: say for each whether the rate or the quantity is missing, with a way to go to it. */
  const [zeroAsk, setZeroAsk] = useState<{ rows: Item[]; resolve: (ok: boolean) => void } | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  /** The designer's line with no rate yet: this one stops the send. */
  const unpriced = (r: Item) => Boolean(r.designLineId) && !num(r.rate);
  const zeroCheck = () => {
    const zero = items.filter((r) => isFilled(r) && (unpriced(r) || (!r.optional && lineAmount(toNums(r)) === 0)));
    if (!zero.length) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => setZeroAsk({ rows: zero, resolve }));
  };
  const goToLine = (k: string, field: 'qty' | 'rate') => {
    const row = document.getElementById(`qd-row-${k}`);
    row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row?.querySelector<HTMLInputElement>(`input[aria-label="${field === 'qty' ? t.qty : t.rate}"]`)?.focus({ preventScroll: true });
    setFlashKey(k);
  };
  const markSent = async () => {
    if (!(await zeroCheck())) return;
    setSending(true);
    if (!(await save(true))) {
      setSending(false);
      return;
    }
    try {
      const res = await api<{ pendingApproval?: boolean }>(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status: 'sent' } });
      toast(res.pendingApproval ? labels.quoteX.heldForApproval : e.sentToast(quoteNumber(q.number, q.version)));
      setSendOpen(false);
      await onReload();
    } catch (e) {
      setError(e as Error);
    } finally {
      setSending(false);
    }
  };
  /** WhatsApp or copy link: saves, sends (the API marks a shared draft as sent) and opens the share. */
  const share = async (how: 'whatsapp' | 'copy', message = '') => {
    // The send window has already shown the message and said that sending locks this version.
    const win = how === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      if (!(await save(true))) {
        win?.close();
        return;
      }
      const res = await api<{ token: string; phone: string | null }>(`/api/quotations/${q.id}/share`, { method: 'POST' });
      const url = `${window.location.origin}/q/${res.token}`;
      if (how === 'whatsapp') {
        const text = `${message.trim()}\n${url}`.trim();
        const target = `https://wa.me/${res.phone ? res.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
        if (win) win.location.href = target;
        else window.open(target, '_blank', 'noopener');
      } else {
        await navigator.clipboard.writeText(url);
        toast(e.copiedToast(quoteNumber(q.number, q.version)));
      }
      setSendOpen(false);
      await onReload();
    } catch (e) {
      win?.close();
      // Above the firm's limits the quotation goes to an owner first: say so and show its new status.
      if ((e as { status?: number }).status === 409) {
        toast(labels.quoteX.heldForApproval);
        await onReload();
      } else setError(e as Error);
    }
  };
  /** Saves first, so the window shows what is on the page; a missing rate or quantity is asked about before anything can go. */
  const openSend = async () => {
    if (!items.some(isFilled)) {
      setError(new Error(t.noItems));
      return;
    }
    if (!(await zeroCheck())) return;
    if (placeUnknown) {
      setError(new Error(t.placeAsk));
      document.getElementById('qd-place')?.scrollIntoView({ block: 'center' });
      return;
    }
    setError(null);
    if (await save(true, true)) setSendOpen(true);
  };
  const openPreview = async () => {
    if (!(await save(true, true))) return;
    try {
      setPreview(await api<QuoteDetail>(`/api/quotations/${q.id}`));
    } catch (err) {
      setError(err as Error);
    }
  };
  const clone = async () => {
    await save(false);
    try {
      navigate(`/app/quotations/${await openUnsaved('quotations', `/api/quotations/${q.id}/clone`)}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const pickContact = async (c: { id: string; name: string; company: string | null }) => {
    try {
      const res = await api<{ contact: { phone: string | null; address: string | null; city: string | null; gstin: string | null; state: string | null } }>(`/api/contacts/${c.id}`);
      const x = res.contact;
      change({
        contactId: c.id,
        clientName: c.company ? `${c.name}, ${c.company}` : c.name,
        clientPhone: x.phone ? formatPhone(x.phone) : h.clientPhone,
        clientAddress: [x.address, x.city].filter(Boolean).join(', ') || h.clientAddress,
        clientGstin: x.gstin ?? h.clientGstin,
      });
      if (x.gstin || x.address) setBillingOpen(true);
    } catch (e) {
      setError(e as Error);
    }
  };
  const switchTier = (tierId: string) => {
    let changed = 0;
    const next = lines.map((l) => {
      if (l.kind !== 'item' || !l.material || l.designLineId) return l;
      const pick = pickForTier(library, l.material, tierId || null);
      if (!pick || pick.id === l.libraryItemId) return l;
      changed += 1;
      return { ...l, ...fromCatalogue(pick), quantity: l.quantity };
    });
    setLines(next);
    change({ tierId });
    toast(t.tierSwitched(catalogue?.tiers.find((x) => x.id === tierId)?.name ?? '', changed));
  };

  const rateList = [...new Set([...data.firm.gstRates, ...items.map((r) => num(r.gstRate))])].sort((a, b) => a - b);
  const gstOptions = rateList.map((g) => ({ key: String(g), label: `${g}%` }));
  const unitOptions = options?.units ?? [];
  const filledItems = items.filter(isFilled);
  const itemError = (r: Item, field: string) => errors[`items.${filledItems.findIndex((x) => x.key === r.key)}.${field}`];
  const hasMaterials = items.some((r) => r.material);
  const sectionTotal = (k: string) => {
    const i = lines.findIndex((l) => l.key === k);
    let sum = 0;
    for (const l of lines.slice(i + 1)) {
      if (l.kind === 'heading') break;
      if (!l.optional) sum += lineAmount(toNums(l));
    }
    return sum;
  };
  const stateName = (k: string) => states.find((s) => s.key === k)?.label ?? k;
  const placeUnknown = !h.placeOfSupply && Boolean(data.firm.state) && totals.cgst + totals.sgst + totals.igst > 0;
  const otherState = h.placeOfSupply && data.firm.state && h.placeOfSupply !== data.firm.state ? (states.find((s) => s.key === h.placeOfSupply)?.label ?? h.placeOfSupply) : null;
  const priced = totals.subtotal > 0 || num(h.discountValue) > 0 || num(h.shipping) > 0 || num(h.adjustment) !== 0;
  const missing: string[] = [];
  if (!data.firm.gstin) missing.push(t.missingGstin);
  if (!(data.firm.bank.number || data.firm.bank.upi)) missing.push(t.missingBank);
  // Never empty, so the line keeps its height and nothing below it moves.
  const statusText = isUnsaved(q.id) && (state.kind === 'idle' || state.kind === 'dirty') ? '' : state.kind === 'saving' ? t.saving : state.kind === 'saved' && state.at ? t.savedAt(formatTime(new Date(state.at))) : state.kind === 'failed' ? t.notSaved : q.updatedAt ? t.savedAt(formatTime(new Date(q.updatedAt))) : '\u00a0';

  const more = (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreIcon} label={t.moreActions} />}
    >
      <DropdownItemGroup>
        {phone && <DropdownItem onClick={() => void openPreview()}>{e.preview}</DropdownItem>}
        {phone && <DropdownItem href={`/app/quotations/${q.id}/print?pdf=1`}>{t.print}</DropdownItem>}
        {can('quotations.create') && <DropdownItem onClick={() => void clone()}>{t.clone}</DropdownItem>}
        {can('quotations.create') && <DropdownItem onClick={() => setSaveTplOpen(true)}>{t.saveAsTemplate}</DropdownItem>}
        {can('quotations.delete') && (
          <DropdownItem
            onClick={async () => {
              if (!(await askConfirm({ title: `${t.deleteDraft}?`, body: labels.common.cannotUndo, action: t.deleteDraft, danger: true }))) return;
              await api(`/api/quotations/${q.id}`, { method: 'DELETE' });
              await queryClient.invalidateQueries({ queryKey: ['quotations'] });
              navigate(q.dealId ? `/app/pipeline/${q.dealId}` : '/app/quotations', { replace: true });
            }}
          >
            {t.deleteDraft}
          </DropdownItem>
        )}
      </DropdownItemGroup>
    </DropdownMenu>
  );
  const oneLine = (x: string) => x.split('\n').map((y) => y.trim()).filter(Boolean).join(', ');
  // A client already on file is read, not typed again; the fields open on Edit, for a new one, or where something is wrong.
  const editClient = clientOpen || !h.contactId || Boolean(errors.clientName || errors.clientPhone || errors.clientEmail || errors.clientGstin);
  // On a phone the dates and the rest are one line until asked for, so the items are on the first screen.
  const foldDetails = phone && !detailsOpen && Boolean(h.placeOfSupply) && !placeUnknown && !placeNote && !(site && site !== h.placeOfSupply) && !(errors.quoteDate || errors.validUntil || errors.title);
  const addressParts = [h.clientAddress.trim() && e.billTo(oneLine(h.clientAddress)), h.siteAddress.trim() && h.siteAddress.trim() !== h.clientAddress.trim() && e.siteAt(oneLine(h.siteAddress)), h.clientGstin && `${t.clientGstin} ${h.clientGstin}`].filter(Boolean);

  return (
    <>
      <div className={phone ? 'rec qedit rec-phone' : 'rec qedit'}>
        {/* A phone keeps the arrow beside the name, as on every other record. */}
        {!phone && (
          <div className="rec-back">
            <BackLink to="/app/quotations">{e.back}</BackLink>
          </div>
        )}
        <header className="rec-head qedit-head">
          <div className="rec-top">
            {phone && <LinkIconButton href="/app/quotations" icon={ChevronLeftIcon} label={e.back} appearance="subtle" isTooltipDisabled />}
            <div className="rec-id qedit-id">
            <h1 className="hs-name">{quoteNumber(q.number, q.version)}</h1>
            <span className="hs-tags">
              <span className="pill">{t.status.draft}</span>
              <span className={`autosave autosave-${state.kind}`} aria-live="polite">{statusText}</span>
            </span>
            <span className="hs-sub">{[phone ? '' : h.clientName.trim(), h.title.trim() === t.printTitle ? '' : h.title.trim()].filter(Boolean).join(' · ')}</span>
            </div>
            {phone && more}
          </div>
          <div className="rec-acts">
            {!phone && <Button onClick={() => void openPreview()}>{e.preview}</Button>}
            {!phone && <LinkButton href={`/app/quotations/${q.id}/print?pdf=1`}>{t.print}</LinkButton>}
            <Button onClick={() => void save(true)}>{t.saveDraft}</Button>
            <Button appearance="primary" isLoading={sending} onClick={() => void openSend()}>{e.send}</Button>
            {!phone && more}
          </div>
        </header>
        <Journey from="quotation" id={q.id} here="quotation" />
        {missing.length > 0 && can('settings.workspace') && (
          <SectionMessage appearance="warning">
            <p>
              {`${t.firmIncomplete(missing.join(' and '))} `}
              <Link to="/app/settings/firm">{t.firmIncompleteLink}</Link>
            </p>
          </SectionMessage>
        )}
        <ErrorNotice error={error} />
        {q.status === 'draft' && can('quotations.edit') && <QuoteDesignList leadId={q.leadId} dealId={q.dealId} snapshot={snapshot} lines={seen} onTake={takeDesign} />}
        <AiDraftNote quotationId={q.id} />

        {/* Who it is for and its dates, kept low: the items are what this page is for. */}
        <div className="card qedit-top" aria-label={quoteNumber(q.number, q.version)}>
          {phone && foldDetails && !editClient ? (
            <section className="qedit-who">
              <div className="hstack">
                <h2 className="qedit-who-name">{h.clientName}</h2>
                <button type="button" className="lk" onClick={() => { setClientOpen(true); setDetailsOpen(true); }}>{labels.common.edit}</button>
                {h.contactId && <Link className="lk" to={`/app/contacts/${h.contactId}`}>{t.linkContact}</Link>}
              </div>
              <p>{h.clientPhone}</p>
              <p className="muted">{e.dated(formatDate(h.quoteDate), h.validUntil ? formatDate(h.validUntil) : null)}</p>
              <p className="muted">{`${t.placeOfSupply}: ${stateName(h.placeOfSupply)}`}</p>
            </section>
          ) : (<>
          {editClient ? (
            <section className="qedit-client">
              <div className="qedit-client-row is-one">
                <ContactTypeahead id="qd-customer" value={h.clientName} onChange={(clientName) => change({ clientName, contactId: '' })} onPick={(c) => void pickContact(c)} error={errors.clientName} />
              </div>
              {(h.clientName.trim() || h.clientPhone || h.clientEmail) && (
                <>
                  <div className="qedit-client-row">
                    <TextField id="qd-phone" label={e.phone} type="tel" inputMode="tel" value={h.clientPhone} onChange={(clientPhone) => change({ clientPhone })} error={errors.clientPhone} />
                    <TextField id="qd-email" label={e.email} type="email" inputMode="email" value={h.clientEmail} onChange={(clientEmail) => change({ clientEmail })} error={errors.clientEmail} />
                  </div>
                <div className="folds">
                  <details className="fold" open={billingOpen} onToggle={(ev) => setBillingOpen(ev.currentTarget.open)}>
                    <summary>
                      <span className="fold-title">{e.address}</span>
                      <span className="fill">{addressParts.join(' · ')}</span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <div className="qedit-address">
                      <TextAreaField id="qd-addr" label={t.billingAddress} value={h.clientAddress} onChange={(clientAddress) => change({ clientAddress })} />
                      <TextAreaField id="qd-site" label={t.siteAddress} value={h.siteAddress} onChange={(siteAddress) => change({ siteAddress })} />
                      <TextField id="qd-gstin" label={t.clientGstin} value={h.clientGstin} onChange={(clientGstin) => change({ clientGstin })} error={errors.clientGstin} />
                    </div>
                  </details>
                </div>
                </>
              )}
            </section>
          ) : (
            <section className="qedit-who">
              <div className="hstack">
                <h2 className="qedit-who-name">{h.clientName}</h2>
                <button type="button" className="lk" onClick={() => setClientOpen(true)}>{labels.common.edit}</button>
                {h.contactId && <Link className="lk" to={`/app/contacts/${h.contactId}`}>{t.linkContact}</Link>}
              </div>
              <p>{[h.clientPhone, h.clientEmail].filter(Boolean).join(' · ')}</p>
              {addressParts.map((x) => <p key={String(x)} className="muted">{x}</p>)}
            </section>
          )}
          {foldDetails ? (
            <section className="qedit-who" aria-label={e.details}>
              <p>{e.dated(formatDate(h.quoteDate), h.validUntil ? formatDate(h.validUntil) : null)}</p>
              <p className="muted">{stateName(h.placeOfSupply)}</p>
              <button type="button" className="lk" onClick={() => setDetailsOpen(true)}>{e.editDetails}</button>
            </section>
          ) : (<>
          <section className="qedit-details" aria-label={e.details}>
            <TextField id="qd-date" label={t.quoteDate} type="date" required value={h.quoteDate} onChange={(quoteDate) => change({ quoteDate })} error={errors.quoteDate} />
            <TextField id="qd-valid" label={t.validUntil} type="date" value={h.validUntil} onChange={(validUntil) => change({ validUntil })} error={errors.validUntil} />
            <div className="field">
              <span className="field-label">{t.salesperson}</span>
              <PersonSelect id="qd-sales" label={t.salesperson} inline value={h.salespersonId || null} onChange={(v) => change({ salespersonId: v ?? '' })} />
            </div>
            <div className="field" id="qd-place">
              <span className="field-label">{t.placeOfSupply}</span>
              <TextSelect
                label={t.placeOfSupply}
                options={[...(h.placeOfSupply ? [] : [{ key: '', label: labels.leads.choose }]), ...states.map((s) => ({ key: s.key as string, label: s.label }))]}
                value={h.placeOfSupply}
                onChange={(placeOfSupply) => {
                  setPlaceNote(null);
                  setError(null);
                  change({ placeOfSupply, placeChosen: placeOfSupply !== site });
                }}
              />
              {placeUnknown && error?.message !== t.placeAsk && <span className="field-hint text-warning">{t.placeAsk}</span>}
              {site && h.placeOfSupply && site !== h.placeOfSupply && <span className="field-hint text-warning">{t.placeDiffers(stateName(site))}</span>}
              {placeNote && <span className="field-hint text-warning" role="status">{placeNote}</span>}
              {otherState && <span className="field-hint">{t.posOtherState(otherState)}</span>}
            </div>
            {refOpen ? (
              <TextField id="qd-ref" label={t.reference} value={h.referenceNumber} onChange={(referenceNumber) => change({ referenceNumber })} />
            ) : (
              <button type="button" className="lk" onClick={() => setRefOpen(true)}>{e.addReference}</button>
            )}
            <RecordBranch field kind="quotation" id={q.id} value={q.branchId} canEdit />
          </section>
          <div className="qedit-about">
            <TextField id="qd-title" label={t.subject} value={h.title} onChange={(title) => change({ title })} error={errors.title} />
            {scopeOpen ? <TextAreaField id="qd-scope" label={t.scope} value={h.scope} onChange={(scope) => change({ scope })} /> : <button type="button" className="lk" onClick={() => setScopeOpen(true)}>{e.addScope}</button>}
          </div>
          </>)}
          </>)}
        </div>

        {/* Item table */}
        <section className="card qdoc-items" aria-labelledby="qd-items-title">
          <header className="qdoc-items-head">
            <h2 id="qd-items-title" className="card-title fill">{e.items}</h2>
          </header>
          {catalogue && (hasMaterials || h.tierId) && catalogue.tiers.length > 0 && (
            <div className="qdoc-tier">
              <TierPicker tiers={catalogue.tiers.filter((x) => x.active || x.id === h.tierId)} value={h.tierId} onChange={switchTier} rates={catalogue.rates} workTypeId={h.workTypeId} />
            </div>
          )}
          <div className="qt" role="table" aria-labelledby="qd-items-title">
            <div className={lines.every((l) => l.kind === 'item' && untyped(l)) ? 'qt-head is-off' : 'qt-head'} role="row">
              <span role="columnheader">{t.itemDetails}</span>
              <span role="columnheader" className="num">{t.qty}</span>
              <span role="columnheader">{t.unit}</span>
              <span role="columnheader" className="num">{t.rate}</span>
              <span role="columnheader" className="num">{t.discount}</span>
              <span role="columnheader">{t.gst}</span>
              <span role="columnheader" className="num">{t.amount}</span>
              <span role="columnheader" aria-label={t.rowActions} />
            </div>
            {lines.map((l, index) =>
              l.kind === 'heading' ? (
                <div
                  key={l.key}
                  className={`qt-heading${dragKey === l.key ? ' is-dragging' : ''}`}
                  role="row"
                  onDragOver={(e) => dragKey && e.preventDefault()}
                  onDrop={() => dropOn(l.key)}
                >
                  <DragHandle onStart={() => setDragKey(l.key)} onEnd={() => setDragKey(null)} />
                  <Textfield aria-label={kind.heading} placeholder={kind.heading} value={l.name} autoFocus={focusKey === l.key} onChange={(e) => setLine(l.key, { name: e.currentTarget.value })} />
                  <span className="qt-heading-total">{`${t.sectionSubtotal}: ${inr2(sectionTotal(l.key))}`}</span>
                  <RowMenu first={index === 0} last={index === lines.length - 1} onMove={(d) => move(l.key, d)} onDelete={() => remove(l.key)} deleteLabel={t.deleteHeading} />
                </div>
              ) : (
                <div
                  key={l.key}
                  id={`qd-row-${l.key}`}
                  className={`qt-row${untyped(l) ? ' is-bare' : ''}${l.optional ? ' is-optional' : ''}${dragKey === l.key ? ' is-dragging' : ''}${flashKey === l.key ? ' is-flagged' : ''}`}
                  role="row"
                  onDragOver={(e) => dragKey && e.preventDefault()}
                  onDrop={() => dropOn(l.key)}
                >
                  <div className="qt-details" role="cell">
                    <div className="qt-details-top">
                      <DragHandle onStart={() => setDragKey(l.key)} onEnd={() => setDragKey(null)} />
                      <CatalogueTypeahead
                        id={`qd-d-${l.key}`}
                        value={l.description}
                        items={library}
                        tierId={h.tierId}
                        tiers={catalogue?.tiers ?? []}
                        autoFocus={focusKey === l.key}
                        error={itemError(l, 'description')}
                        placeholder={l.showSize ? t.areaPlaceholder : t.typeOrSearch}
                        onChange={(description) => setLine(l.key, { description })}
                        onPick={(item) => setLine(l.key, { ...fromCatalogue(item), ...quantityFor(l, item) })}
                        onEnter={() => insertAfter(l.key, blankItem())}
                      />
                    </div>
                    {l.designLineId && !sizing.includes(l.key) ? (
                      <button type="button" className="qt-room" aria-label={labels.materialList.editSpec(l.description)} onClick={() => setSizing((x) => [...x, l.key])}>{specLine(l) || labels.materialList.addSpec}<EditIcon label="" size="small" color="currentColor" /></button>
                    ) : folded(l) ? (
                      <button type="button" className="qt-room" aria-label={t.editSize} onClick={() => setSizing((x) => [...x, l.key])}>{roomDetails(l.room!, null).replace(/^Room /, '')}<EditIcon label="" size="small" color="currentColor" /></button>
                    ) : (
                      <>
                    {l.showDetails && (
                      <TextArea aria-label={t.itemDescription} placeholder={t.itemDescription} value={l.details} minimumRows={Math.min(10, Math.max(1, l.details.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 40)), 0)))} resize="smart" onChange={(e) => setLine(l.key, { details: e.currentTarget.value })} />
                    )}
                    {l.showDetails && (
                      <div className="qt-spec">
                        {l.designLineId && <TextField id={`qt-material-${l.key}`} label={labels.materialList.col.material} value={l.material} onChange={(material) => setLine(l.key, { material })} />}
                        <TextField id={`qt-brand-${l.key}`} label={t.brand} value={l.brand} onChange={(brand) => setLine(l.key, { brand })} />
                        {l.designLineId && <TextField id={`qt-product-${l.key}`} label={labels.materialList.col.product} value={l.product} onChange={(product) => setLine(l.key, { product })} />}
                        <TextField id={`qt-finish-${l.key}`} label={t.finishCode} value={l.finish} onChange={(finish) => setLine(l.key, { finish })} />
                      </div>
                    )}
                    {l.room && measureOf({ unit: l.unit, material: l.material, description: l.description }) === 'walls' && (
                      <div className="qt-walls">
                        <label className="qt-walls-field">
                          <span>{t.roomHeight}</span>
                          <SizeBox label={t.roomHeight} value={l.room.h ? String(l.room.h) : ''} invalid={!l.room.h} onChange={(h) => setRoom(l, { h: num(h) })} />
                        </label>
                        <label className="qt-walls-field">
                          <span>{t.openings}</span>
                          <Textfield aria-label={t.openings} inputMode="decimal" value={l.room.openings ? String(l.room.openings) : ''} placeholder="0" onChange={(e) => setRoom(l, { openings: num(e.currentTarget.value) })} isCompact />
                        </label>
                        <Checkbox label={t.paintCeiling} isChecked={l.room.ceiling} onChange={(e) => setRoom(l, { ceiling: e.currentTarget.checked })} />
                      </div>
                    )}
                    {(l.showSize || l.lengthFt || l.widthFt) && (
                      <span className="qt-size">
                        <span>{t.size}</span>
                        <SizeBox label={t.lengthFt} value={l.lengthFt} onChange={(lengthFt) => setLine(l.key, { lengthFt, ...(lengthFt && l.widthFt ? { quantity: product(lengthFt, l.widthFt) } : {}) })} />
                        <span aria-hidden="true">×</span>
                        <SizeBox label={t.widthFt} value={l.widthFt} onChange={(widthFt) => setLine(l.key, { widthFt, ...(l.lengthFt && widthFt ? { quantity: product(l.lengthFt, widthFt) } : {}) })} />
                      </span>
                    )}
                    {l.qtyNote && <span className="qt-note">{l.qtyNote}</span>}
                      </>
                    )}
                    <div className="qt-sub">
                      {l.optional && <span className="tier-tag tier-tag-2">{t.optional}</span>}
                      {l.designLineId && !num(l.rate) && <Lozenge appearance="moved">{labels.materialList.needsRate}</Lozenge>}
                      {l.material && catalogue && <BrandPicker id={`qd-b-${l.key}`} items={library} tiers={catalogue.tiers} material={l.material} tierId={h.tierId} value={l.libraryItemId} onPick={(item) => setLine(l.key, { ...fromCatalogue(item), quantity: l.quantity })} />}
                      {l.hsnSac && <span className="muted">{`${t.hsn} ${l.hsnSac}`}</span>}
                      {!l.showDetails && !untyped(l) && (
                        <button type="button" className="link-button" onClick={() => setLine(l.key, { showDetails: true })}>
                          {t.addDescription}
                        </button>
                      )}
                    </div>
                  </div>
                  {!untyped(l) && (
                    <>
                  <Cell label={t.qty} className="num">
                    <Textfield
                      isCompact
                      aria-label={t.qty}
                      inputMode="decimal"
                      value={l.quantity}
                      onFocus={selectAll} onMouseUp={keepSelection}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), insertAfter(l.key, blankItem()))}
                      onChange={(e) => {
                        const v = e.currentTarget.value;
                        const d = dims(v);
                        setLine(l.key, d ? { quantity: product(d.l, d.b), lengthFt: d.l, widthFt: d.b, showSize: true } : { quantity: v });
                      }}
                      isInvalid={Boolean(itemError(l, 'quantity')) || (l.quantity !== '' && !Number.isFinite(Number(l.quantity.replace(/,/g, ''))))}
                    />
                  </Cell>
                  <Cell label={t.unit}>
                    <SelectField id={`qd-u-${l.key}`} label={t.unit} options={unitOptions} value={l.unit} onChange={(v) => setLine(l.key, unitChange(l, v ?? 'nos'))} />
                  </Cell>
                  <Cell label={t.rate} className="num">
                    <Textfield isCompact elemBeforeInput={<span className="field-affix">₹</span>} aria-label={t.rate} inputMode="decimal" value={l.rate} onFocus={selectAll} onMouseUp={keepSelection} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), insertAfter(l.key, blankItem()))} onChange={(e) => setLine(l.key, { rate: e.currentTarget.value })} onBlur={() => setLine(l.key, { rate: evalMaths(l.rate) ?? settleAmount(l.rate) })} isInvalid={Boolean(itemError(l, 'rate'))} />
                    {costOf(l) !== null && <span className="qt-note">{[labels.quoteX.cost(inr2(costOf(l)!)), marginText(costOf(l), num(l.quantity), lineAmount(toNums(l)))].filter(Boolean).join(' · ')}</span>}
                  </Cell>
                  <Cell label={t.discount} className="num">
                    <Textfield
                      isCompact
                      aria-label={t.discount}
                      inputMode="decimal"
                      value={l.discountMode === 'amt' ? (l.discountAmount ?? '') : l.discountPercent}
                      placeholder="0"
                      onFocus={selectAll}
                      onMouseUp={keepSelection}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), insertAfter(l.key, blankItem()))}
                      onChange={(e) => setLine(l.key, l.discountMode === 'amt' ? { discountAmount: e.currentTarget.value } : { discountPercent: e.currentTarget.value })}
                      elemAfterInput={
                        <TextSelect className="field-unit-select" label={labels.quoteX.discountIn} value={l.discountMode === 'amt' ? 'amt' : 'pct'} onChange={(v) => setLine(l.key, v === 'amt' ? { discountMode: 'amt', discountPercent: '' } : { discountMode: 'pct', discountAmount: '' })} options={[{ key: 'pct', label: labels.quoteX.discountPct }, { key: 'amt', label: labels.quoteX.discountRs }]} />
                      }
                    />
                  </Cell>
                  <Cell label={t.gst}>
                    <SelectField id={`qd-g-${l.key}`} label={t.gst} options={gstOptions} value={l.gstRate} onChange={(v) => setLine(l.key, { gstRate: v ?? defaultRate })} />
                  </Cell>
                  <Cell label={t.amount} className="num qt-amount">
                    <span className={l.optional ? 'qt-optional-amount' : undefined}>{inr2(lineAmount(toNums(l)))}</span>
                    {(num(l.quantity) > 50_000 || lineAmount(toNums(l)) > 50_000_000) && <span className="qt-warn">{t.checkNumber}</span>}
                  </Cell>
                    </>
                  )}
                  <span className="qt-actions" role="cell">
                    <RowMenu
                      first={index === 0}
                      last={index === lines.length - 1}
                      onMove={(d) => move(l.key, d)}
                      onDelete={() => remove(l.key)}
                      onDuplicate={() => insertAfter(l.key, { ...l, key: key() })}
                      extra={[
                        { label: l.showDetails ? t.hideDescription : t.addDescription, onClick: () => setLine(l.key, { showDetails: !l.showDetails }) },
                        { label: l.showSize || l.lengthFt ? t.hideSize : t.addSize, onClick: () => setLine(l.key, l.showSize || l.lengthFt ? { showSize: false, lengthFt: '', widthFt: '' } : { showSize: true }) },
                        { label: l.optional ? t.makeRequired : t.makeOptional, onClick: () => setLine(l.key, { optional: !l.optional }) },
                        { label: `${l.clientQty ? '✓ ' : ''}${labels.quoteX.clientQty}`, onClick: () => setLine(l.key, { clientQty: !l.clientQty }) },
                        ...(can('quotations.create') && l.description.trim() && !l.libraryItemId ? [{ label: e.saveToCatalogue, onClick: () => void saveToCatalogue(l) }] : []),
                      ]}
                    />
                  </span>
                </div>
              ),
            )}
          </div>
          <div className="qt-add">
            <Button iconBefore={AddIcon} onClick={() => insertAfter(null, blankItem())}>{t.addRow}</Button>
            <DropdownMenu<HTMLButtonElement> shouldRenderToParent placement="bottom-start" trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <Button {...props} ref={triggerRef} appearance="subtle">{e.addMore}</Button>}>
              <DropdownItemGroup>
                <DropdownItem onClick={addHeading}>{t.addHeading}</DropdownItem>
                <DropdownItem onClick={() => insertAfter(null, blankItem({ unit: 'sqft', quantity: '', showSize: true }))}>{t.addAreaRow}</DropdownItem>
              </DropdownItemGroup>
              {can('quotations.edit') && (
                <DropdownItemGroup hasSeparator>
                  {can('site_visits.view') && (q.projectId || q.dealId || q.leadId || q.contactId) && <DropdownItem onClick={() => void addFromVisit()}>{e.fromVisit}</DropdownItem>}
                  <DropdownItem onClick={() => setTemplateOpen(true)}>{t.startFromTemplate}</DropdownItem>
                  {catalogue && kind.planners && <DropdownItem onClick={() => setKitchenOpen(true)}>{e.kitchen}</DropdownItem>}
                  {catalogue && kind.planners && <DropdownItem onClick={() => setWardrobeOpen(true)}>{e.wardrobe}</DropdownItem>}
                </DropdownItemGroup>
              )}
            </DropdownMenu>
          </div>
        </section>

        <div className="qedit-cols">
          <div className="qedit-main">
            <section className="card qplan" aria-labelledby="qd-plan-title">
              <header className="hstack">
                <h2 id="qd-plan-title" className="card-title fill">{e.plan}</h2>
                {!planOpen && <IconButton spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => setPlanOpen(true)} />}
              </header>
              {planOpen ? (
                <>
                  <div className="qplan-table" role="table" aria-labelledby="qd-plan-title">
                    <div className="qplan-head" role="row">
                      <span role="columnheader">{e.step}</span>
                      <span role="columnheader">{e.share}</span>
                      <span role="columnheader" className="num">{e.amount}</span>
                      <span role="columnheader" />
                    </div>
                    {plan.map((r, i) => (
                      <div key={r.key} className="qplan-row" role="row">
                        <span role="cell">
                          <Textfield aria-label={e.step} placeholder={e.stepPlaceholder} value={r.label} autoFocus={planFocus === r.key} onChange={(ev) => setStep(r.key, { label: ev.currentTarget.value })} />
                        </span>
                        <span role="cell">
                          <Textfield aria-label={e.share} inputMode="decimal" value={r.share} placeholder="0" onFocus={selectAll} onMouseUp={keepSelection} onChange={(ev) => setStep(r.key, { share: ev.currentTarget.value })} elemAfterInput={<span className="field-affix field-affix-after">%</span>} />
                        </span>
                        <span role="cell" className="num qplan-amount">{num(r.share) > 0 ? inr2(stepAmount[i] ?? 0) : ''}</span>
                        <span role="cell">
                          <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={`${e.removeStep} ${i + 1}`} onClick={() => writePlan(plan.filter((x) => x.key !== r.key))} />
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="hstack qplan-foot">
                    <button type="button" className="lk" onClick={addStep}>{`+ ${e.addStep}`}</button>
                    {planSum > 0 && planSum !== 100 && <span className="t-detail text-warning">{e.addsUpShort(planSum)}</span>}
                  </div>
                </>
              ) : (
                <dl className="qplan-read">
                  {plan.map((r, i) => (
                    <div key={r.key}>
                      <dt>{[num(r.share) ? `${num(r.share)}%` : '', r.label].filter(Boolean).join(' ')}</dt>
                      <dd className="num">{num(r.share) > 0 && totals.total > 0 ? inr2(stepAmount[i] ?? 0) : ''}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section className="card qedit-folds">
              <div className="folds">
                <details className="fold">
                  <summary>
                    <span className="fold-title">{t.notes}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <TextAreaField id="qd-notes" label={t.notes} value={h.notes} onChange={(notes) => change({ notes })} />
                </details>
                <details className="fold">
                  <summary>
                    <span className="fold-title">{t.terms}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <TextAreaField id="qd-terms" label={t.terms} value={h.terms} onChange={(terms) => change({ terms })} />
                </details>
                <details className="fold">
                  <summary>
                    <span className="fold-title">{e.designs}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <QuoteVisuals quoteId={q.id} canEdit={can('quotations.edit')} />
                </details>
                <details className="fold">
                  <summary>
                    <span className="fold-title">{e.files}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <QuoteFiles id={q.id} canEdit={can('quotations.edit')} />
                </details>
                <details className="fold">
                  <summary>
                    <span className="fold-title">{e.comments}</span>
                    <span className="fill" />
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                  </summary>
                  <QuoteActivity id={q.id} />
                </details>
              </div>
            </section>
          </div>

          <aside className="card qtot" aria-label={t.total} aria-live="polite">
            <dl className="qtot-list">
              {priced && (
                <>
                  <dt>{t.subtotal}</dt>
                  <dd>{inr2(totals.subtotal)}</dd>
                </>
              )}
              {totals.discountTotal - totals.docDiscount > 0 && (
                <>
                  <dt>{t.lineDiscounts}</dt>
                  <dd>{`− ${inr2(totals.discountTotal - totals.docDiscount)}`}</dd>
                </>
              )}
              {priced && (
                <>
              <dt>
                {e.discount}
                {totals.docDiscount > 0 && <span className="qtot-sub">{`− ${inr2(totals.docDiscount)}`}</span>}
              </dt>
              <dd>
                <Textfield
                  aria-label={t.quoteDiscount}
                  inputMode="decimal"
                  value={h.discountValue}
                  placeholder="0"
                  onFocus={selectAll}
                  onMouseUp={keepSelection}
                  onChange={(ev) => change({ discountValue: ev.currentTarget.value })}
                  elemAfterInput={
                    <TextSelect className="field-unit-select" label={labels.quoteX.discountIn} value={h.discountType} onChange={(v) => change({ discountType: v })} options={[{ key: 'percent', label: labels.quoteX.discountPct }, { key: 'amount', label: labels.quoteX.discountRs }]} />
                  }
                />
              </dd>
                </>
              )}
              {totals.taxable !== totals.subtotal && (
                <>
                  <dt>{t.taxable}</dt>
                  <dd>{inr2(totals.taxable)}</dd>
                </>
              )}
              {totals.taxBreakup
                .filter((b) => b.rate > 0 && b.taxable > 0)
                .flatMap((b) =>
                  totals.interState
                    ? [<Pair key={`i${b.rate}`} label={t.igstAt(b.rate)} value={inr2(b.igst)} />]
                    : [<Pair key={`c${b.rate}`} label={t.cgstAt(b.rate)} value={inr2(b.cgst)} />, <Pair key={`s${b.rate}`} label={t.sgstAt(b.rate)} value={inr2(b.sgst)} />],
                )}
              {priced && (
                <>
              <dt>{e.transport}</dt>
              <dd>
                <Textfield elemBeforeInput={<span className="field-affix">₹</span>} aria-label={labels.quoteX.transport} inputMode="decimal" value={h.shipping} placeholder="0" onFocus={selectAll} onMouseUp={keepSelection} onChange={(ev) => change({ shipping: ev.currentTarget.value })} />
              </dd>
              {num(h.shipping) > 0 && (
                <>
                  <dt>{labels.quoteX.transportGst}</dt>
                  <dd>
                    <SelectField id="qd-ship-gst" label={labels.quoteX.transportGst} options={gstOptions} value={h.shippingGstRate} onChange={(v) => change({ shippingGstRate: v ?? '18' })} />
                  </dd>
                </>
              )}
              <dt>{t.adjustment}</dt>
              <dd>
                <Textfield elemBeforeInput={<span className="field-affix">₹</span>} aria-label={t.adjustment} inputMode="decimal" value={h.adjustment} placeholder="0" onFocus={selectAll} onMouseUp={keepSelection} onChange={(ev) => change({ adjustment: ev.currentTarget.value })} />
              </dd>
                </>
              )}
              {totals.roundOff !== 0 && (
                <>
                  <dt>{t.roundOff}</dt>
                  <dd>{inrSigned(totals.roundOff)}</dd>
                </>
              )}
              <dt className="qtot-grand">{t.total}</dt>
              <dd className="qtot-grand">{inr2(totals.total)}</dd>
            </dl>
            <Checkbox label={labels.quoteX.reverseCharge} isChecked={h.reverseCharge} onChange={(ev) => change({ reverseCharge: ev.currentTarget.checked })} />
          </aside>
        </div>
        {catalogue && h.tierId && hasMaterials && (
          <CompareTiers
            catalogue={catalogue}
            rows={items.filter(isFilled).map((r) => ({ ...toNums(r), material: r.material, libraryItemId: r.libraryItemId, description: r.description, section: r.section }))}
            currentTier={h.tierId}
            workTypeId={h.workTypeId}
            firmState={data.firm.state}
            placeOfSupply={h.placeOfSupply || null}
            onUse={switchTier}
          />
        )}

        <VersionsPanel data={data} />
      </div>

      {sendOpen && (
        <SendQuote
          number={quoteNumber(q.number, q.version)}
          client={h.clientName.trim()}
          phone={h.clientPhone}
          email={h.clientEmail}
          total={inr2(totals.total)}
          validUntil={h.validUntil}
          firm={data.firm.legalName || data.firm.name}
          onClose={() => setSendOpen(false)}
          onWhatsApp={(message) => void share('whatsapp', message)}
          onCopy={() => void share('copy')}
          onEmail={() => {
            setSendOpen(false);
            setEmailing(true);
          }}
          onMarkSent={() => void markSent()}
        />
      )}
      {preview && (
        <ModalDialog onClose={() => setPreview(null)} width="x-large">
          <ModalHeader hasCloseButton>
            <ModalTitle>{e.previewTitle(quoteNumber(q.number, q.version))}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="qedit-preview">
              <QuoteSheet data={preview} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} embedded />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button onClick={() => setPreview(null)}>{labels.common.close}</Button>
            <Button
              appearance="primary"
              onClick={() => {
                setPreview(null);
                void openSend();
              }}
            >
              {e.send}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {emailing && <EmailQuoteModal id={q.id} number={quoteNumber(q.number, q.version)} clientEmail={h.clientEmail || null} clientName={h.clientName || q.clientName} onClose={() => setEmailing(false)} onDone={onReload} />}
      {kitchenOpen && catalogue && (
        <KitchenPlanner
          quoteId={q.id}
          saved={plans?.kitchen as KitchenPlan | undefined}
          catalogue={catalogue}
          tierId={h.tierId}
          onAdd={(made, plan) => {
            addPlanned(labels.kitchen.section, made, Boolean(plans?.kitchen));
            void savePlan({ kitchen: plan });
            setKitchenOpen(false);
            toast(plans?.kitchen ? labels.wardrobe.updated(labels.kitchen.section) : labels.kitchen.added);
          }}
          onClose={() => setKitchenOpen(false)}
        />
      )}
      {wardrobeOpen && catalogue && (
        <WardrobePlanner
          catalogue={catalogue}
          tierId={h.tierId}
          saved={plans?.wardrobes ?? []}
          rooms={data.rooms}
          sections={lines.flatMap((l) => (l.kind === 'heading' && l.name.trim() ? [l.name.trim()] : []))}
          onAdd={(room, made, plan) => {
            const before = Boolean(plans?.wardrobes?.some((w) => w.room.toLowerCase() === room.toLowerCase()));
            addPlanned(room, made, before);
            void savePlan({ wardrobe: plan });
            setWardrobeOpen(false);
            toast(before ? labels.wardrobe.updated(room) : labels.wardrobe.added);
          }}
          onClose={() => setWardrobeOpen(false)}
        />
      )}
      {templateOpen && catalogue && (
        <TemplatePicker
          catalogue={catalogue}
          quoteId={q.id}
          initial={{ workTypeId: h.workTypeId, tierId: h.tierId, area: h.area }}
          hasLines={filledItems.length > 0}
          beforeApply={() => save(false)}
          onClose={() => setTemplateOpen(false)}
          onApplied={async () => {
            setTemplateOpen(false);
            await onReload();
          }}
        />
      )}
      {saveTplOpen && (
        <SaveTemplateDialog
          quoteId={q.id}
          defaultName={h.title}
          hasArea={Boolean(num(h.area))}
          onClose={() => setSaveTplOpen(false)}
          onSaved={async () => {
            setSaveTplOpen(false);
            await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
            toast(t.templateSaved);
          }}
        />
      )}
      {confirmDialog}
      {zeroAsk && (
        <ModalDialog
          onClose={() => {
            zeroAsk.resolve(false);
            setZeroAsk(null);
          }}
          width="medium"
        >
          <ModalHeader>
            <ModalTitle appearance="warning">{t.zeroTitle(zeroAsk.rows.length)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{zeroAsk.rows.some(unpriced) ? t.zeroStop : t.zeroIntro}</p>
            <ul className="tool-list">
              {zeroAsk.rows.map((r) => {
                const noQty = num(r.quantity) === 0;
                const noRate = num(r.rate) === 0;
                return (
                  <li key={r.key} className="tool-row">
                    <span className="tool-main">
                      <span className="strong">{r.description || t.untitledLine}</span>
                      <span className="text-warning">{noQty && noRate ? t.zeroBoth : noQty ? t.zeroQty : t.zeroRate}</span>
                    </span>
                    <Button
                      spacing="compact"
                      onClick={() => {
                        zeroAsk.resolve(false);
                        setZeroAsk(null);
                        goToLine(r.key, noQty ? 'qty' : 'rate');
                      }}
                    >
                      {t.goToLine}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </ModalBody>
          <ModalFooter>
            <Button
              appearance="subtle"
              onClick={() => {
                zeroAsk.resolve(false);
                setZeroAsk(null);
              }}
            >
              {labels.common.cancel}
            </Button>
            {!zeroAsk.rows.some(unpriced) && (
              <Button
                appearance="warning"
                onClick={() => {
                  zeroAsk.resolve(true);
                  setZeroAsk(null);
                }}
              >
                {t.zeroSendAnyway}
              </Button>
            )}
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

/** A cell with its own label on phones, where the table becomes a card per row. */
function Cell({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`qt-cell${className ? ` ${className}` : ''}`} role="cell">
      <span className="qt-cell-label" aria-hidden="true">{label}</span>
      {children}
    </div>
  );
}

function DragHandle({ onStart, onEnd }: { onStart: () => void; onEnd: () => void }) {
  return (
    <span
      className="qt-drag"
      draggable
      role="button"
      tabIndex={-1}
      aria-label={t.dragRow}
      title={t.dragRow}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onStart();
      }}
      onDragEnd={onEnd}
    >
      <DragIcon label="" color="currentColor" />
    </span>
  );
}

function RowMenu({ first, last, onMove, onDelete, onDuplicate, extra = [], deleteLabel = t.deleteRow }: { deleteLabel?: string; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onDelete: () => void; onDuplicate?: () => void; extra?: Array<{ label: string; onClick: () => void }> }) {
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreIcon} label={t.rowActions} />}
    >
      <DropdownItemGroup>
        {!first && <DropdownItem onClick={() => onMove(-1)}>{t.moveUp}</DropdownItem>}
        {!last && <DropdownItem onClick={() => onMove(1)}>{t.moveDown}</DropdownItem>}
        {onDuplicate && <DropdownItem onClick={onDuplicate}>{t.duplicateRow}</DropdownItem>}
        {extra.map((x) => (
          <DropdownItem key={x.label} onClick={x.onClick}>{x.label}</DropdownItem>
        ))}
        <DropdownItem onClick={onDelete}>{deleteLabel}</DropdownItem>
      </DropdownItemGroup>
    </DropdownMenu>
  );
}

/** Item cell: type anything; matching catalogue items (with brand, tier and rate) appear below to pick from. */
function CatalogueTypeahead({
  id,
  value,
  items,
  tiers,
  tierId,
  autoFocus,
  error,
  onChange,
  onPick,
  onEnter,
  placeholder,
}: {
  id: string;
  placeholder?: string;
  value: string;
  items: LibraryItem[];
  tiers: Catalogue['tiers'];
  tierId: string;
  autoFocus?: boolean;
  error?: string;
  onChange: (v: string) => void;
  onPick: (item: LibraryItem) => void;
  onEnter: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const words = value.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  // Opened empty, it lists what can be picked, so the catalogue can be browsed without knowing what to type.
  const matches = open
    ? items
        .filter((i) => {
          if (!words.length) return true;
          const text = `${i.material ?? ''} ${i.brand ?? ''} ${i.description} ${i.category} ${i.sku ?? ''}`.toLowerCase();
          return words.every((w) => text.includes(w));
        })
        .sort((a, b) => Number(b.tierId === tierId) - Number(a.tierId === tierId) || Number(b.preferred) - Number(a.preferred))
        .slice(0, words.length ? 8 : 40)
    : [];
  const tierName = (tid: string | null) => tiers.find((x) => x.id === tid)?.name;
  const choose = (i: LibraryItem) => {
    onPick(i);
    setOpen(false);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (matches.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % matches.length : (a - 1 + matches.length) % matches.length));
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (matches.length && matches[active]) choose(matches[active]!);
      else onEnter();
    } else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="typeahead">
      <TextArea
        id={id}
        aria-label={t.itemDetails}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={matches.length > 0}
        role="combobox"
        placeholder={placeholder ?? t.typeOrSearch}
        value={value}
        minimumRows={1}
        resize="smart"
        autoFocus={autoFocus}
        isInvalid={Boolean(error)}
        onChange={(e) => {
          onChange(e.currentTarget.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {matches.length > 0 && (
        <ul id={listId} role="listbox" className="typeahead-list" aria-label={t.matches(matches.length)}>
          {matches.map((i, n) => (
            <li
              key={i.id}
              role="option"
              aria-selected={n === active}
              className={`typeahead-option${n === active ? ' is-active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(i);
              }}
              onMouseEnter={() => setActive(n)}
            >
              <span className="typeahead-main">
                <span className="strong">{i.material ?? i.description}</span>
                {i.brand && <span className="material-tag">{i.brand}</span>}
                {tierName(i.tierId) && <span className="tier-tag">{tierName(i.tierId)}</span>}
              </span>
              <span className="typeahead-rate">{i.rate ? `${inr2(i.rate)} / ${unitLabel(i.unit)}` : unitLabel(i.unit)}</span>
            </li>
          ))}
          <li role="presentation" className="typeahead-foot muted">{t.keepTyped}</li>
        </ul>
      )}
      {error && <span className="qt-error">{error}</span>}
    </div>
  );
}

/** Customer cell: free text, or pick a saved contact as you type. */
function ContactTypeahead({ id, value, onChange, onPick, error }: { id: string; value: string; onChange: (v: string) => void; onPick: (c: { id: string; name: string; company: string | null }) => void; error?: string }) {
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Array<{ id: string; name: string; company: string | null; phone: string | null; city: string | null }>>([]);
  const [active, setActive] = useState(0);
  const listId = useId();
  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const timer = setTimeout(() => {
      api<{ contacts: typeof found }>(`/api/contacts?pageSize=8&q=${encodeURIComponent(value.trim())}`)
        .then((r) => setFound(r.contacts ?? []))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [value, open]);
  const shown = open && value.trim().length >= 2 ? found : [];
  return (
    <div className="field typeahead">
      <label htmlFor={id} className="field-label">
        {t.customer}
        <span className="required" aria-hidden="true"> *</span>
      </label>
      <Textfield
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={shown.length > 0}
        placeholder={t.customerHint}
        value={value}
        isInvalid={Boolean(error)}
        onChange={(e) => {
          onChange(e.currentTarget.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!shown.length) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % shown.length : (a - 1 + shown.length) % shown.length));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const c = shown[active];
            if (c) {
              onPick(c);
              setOpen(false);
            }
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {shown.length > 0 && (
        <ul id={listId} role="listbox" className="typeahead-list" aria-label={t.customer}>
          {shown.map((c, n) => (
            <li
              key={c.id}
              role="option"
              aria-selected={n === active}
              className={`typeahead-option${n === active ? ' is-active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(c);
                setOpen(false);
              }}
            >
              <span className="typeahead-main">
                <span className="strong">{c.name}</span>
                {c.company && <span className="muted">{c.company}</span>}
              </span>
              <span className="typeahead-rate">{[formatPhone(c.phone), c.city].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
      {error && <span className="qt-error">{error}</span>}
    </div>
  );
}

/** Optional starting point: a template at a tier, or a package rate per sq ft, added to (or replacing) the lines. */
function TemplatePicker({
  catalogue,
  quoteId,
  initial,
  hasLines,
  beforeApply,
  onClose,
  onApplied,
}: {
  catalogue: Catalogue;
  quoteId: string;
  initial: { workTypeId: string; tierId: string; area: string };
  hasLines: boolean;
  beforeApply: () => Promise<boolean>;
  onClose: () => void;
  onApplied: () => void;
}) {
  const workTypes = catalogue.workTypes.filter((w) => w.active);
  const tiers = catalogue.tiers.filter((x) => x.active);
  const [workTypeId, setWorkTypeId] = useState(initial.workTypeId || workTypes[0]?.id || '');
  const [tierId, setTierId] = useState(initial.tierId || tiers[Math.min(1, tiers.length - 1)]?.id || '');
  const [area, setArea] = useState(initial.area);
  const [choice, setChoice] = useState<string>('');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const templates = catalogue.templates.filter((tp) => tp.active && (!tp.workTypeId || tp.workTypeId === workTypeId));
  const selected = choice || templates[0]?.id || 'package';
  const pkg = rateFor(catalogue.rates, workTypeId, tierId);
  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      await beforeApply();
      await api(`/api/quotations/${quoteId}/apply-template`, {
        method: 'POST',
        json: { pricing: selected === 'package' ? 'package' : 'itemised', templateId: selected === 'package' ? null : selected, workTypeId: workTypeId || null, tierId: tierId || null, area: num(area) || null, mode: replace ? 'replace' : 'append' },
      });
      onApplied();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.tplTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="new-quote">
          <ErrorNotice error={error} />
          <div className="form-grid">
            <SelectField id="tp-work" label={t.workType} options={workTypes.map((w) => ({ key: w.id, label: w.name }))} value={workTypeId || null} onChange={(v) => { setWorkTypeId(v ?? ''); setChoice(''); }} />
            <SelectField id="tp-tier" label={t.tier} options={tiers.map((x) => ({ key: x.id, label: `${x.name}${rateFor(catalogue.rates, workTypeId, x.id)?.ratePerSqft ? ` · ${t.perSqft(inr0(rateFor(catalogue.rates, workTypeId, x.id)!.ratePerSqft))}` : ''}` }))} value={tierId || null} onChange={(v) => setTierId(v ?? '')} />
            <TextField id="tp-area" label={t.area} inputMode="decimal" value={area} onChange={setArea} />
          </div>
          <div className="choice-grid" role="radiogroup" aria-label={t.startFrom}>
            {templates.map((tp) => (
              <ChoiceCard key={tp.id} selected={selected === tp.id} onSelect={() => setChoice(tp.id)} title={tp.name} meta={t.templateLines(tp.lineCount, tp.sections.slice(0, 4).join(', '))}>
                {tp.description}
              </ChoiceCard>
            ))}
            <ChoiceCard selected={selected === 'package'} onSelect={() => setChoice('package')} title={t.pricingPackage} meta={pkg?.ratePerSqft ? t.perSqft(inr0(pkg.ratePerSqft)) : t.noRate}>
              {pkg?.inclusions}
            </ChoiceCard>
          </div>
          {hasLines && <Checkbox label={t.tplReplace} isChecked={replace} onChange={(e) => setReplace(e.currentTarget.checked)} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void apply()}>{replace ? t.tplApplyReplace : t.tplApply}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export { Loading };
