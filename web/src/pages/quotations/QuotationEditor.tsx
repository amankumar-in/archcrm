import { RecordBranch } from '../../components/Branch';
import { Journey } from '../../components/Journey';
import { SendQuote } from './SendQuote';
import { ArrowRightIcon, CheckMarkIcon, ChevronDownIcon } from '../../ui/icons';
import { HsRecord } from '../../components/HsRecord';
import Button, { LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { MoreActions } from '../../components/Record';
import { EmailQuoteModal, QuoteActivity, QuoteApprovalBanner, QuoteFiles } from './QuoteExtras';
import { QuoteVisuals } from './QuoteVisuals';
import { useIsMobile } from '../../shell/use-is-mobile';
import { API_URL } from '../../config';
import { QuoteSheet } from './QuotationPrint';
import { QuoteDocument } from './QuoteDocument';
import { VersionsPanel } from './QuoteVersions';
import { BookingDialog } from '../deals/BookingDialog';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/leads';
import { lineAmount, quoteTotals, sectionTotals } from '../../lib/quote-math';
import {
  displayStatus,
  inr2,
  inrSigned,
  pickForTier,
  quoteNumber,
  rateFor,
  roomArea,
  statusAppearance,
  useQuoteCatalogue,
  useQuoteOptions,
  type Catalogue,
  type LibraryItem,
  type QuoteDetail,
  type QuoteItem,
} from '../../lib/quotations';
import { toast } from '../../components/Toast';
import { TierPicker, CompareTiers, BrandPicker, CataloguePicker, QuoteHistory, SaveTemplateDialog } from './QuoteParts';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';

const t = labels.quotes;

/** Editable item: numbers are kept as text while typing. */
interface Row {
  key: string;
  section: string;
  description: string;
  material: string;
  brand: string;
  libraryItemId: string;
  hsnSac: string;
  unit: string;
  quantity: string;
  rate: string;
  discountPercent: string;
  gstRate: string;
}

let seq = 0;
const newKey = () => `r${++seq}`;
const toRow = (i: QuoteItem): Row => ({
  key: newKey(),
  section: i.section,
  description: i.description,
  material: i.material ?? '',
  brand: i.brand ?? '',
  libraryItemId: i.libraryItemId ?? '',
  hsnSac: i.hsnSac ?? '',
  unit: i.unit,
  quantity: String(i.quantity),
  rate: String(i.rate),
  discountPercent: i.discountPercent ? String(i.discountPercent) : '',
  gstRate: String(i.gstRate),
});
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const toItem = (r: Row) => ({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: num(r.discountPercent), gstRate: num(r.gstRate) });
const isFilled = (r: Row) => Boolean(r.description.trim() || r.quantity || r.rate);

export function QuotationEditor() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`), refetchOnMount: 'always' });
  const { can } = useSession();
  const [rev, setRev] = useState(0);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  // A draft is a document you type into (Zoho Books, PandaDoc); a sent quotation is shown as the client sees it.
  if (query.data.quotation.status === 'draft' && can('quotations.edit')) {
    // The editor starts from the server's copy, never the one kept in this browser: autosaving from an older copy
    // would undo newer changes. Offline, the kept copy is all there is.
    if (!query.isFetchedAfterMount && query.fetchStatus === 'fetching') return <Loading />;
    return (
      <QuoteDocument
        key={`${id}-${rev}`}
        data={query.data}
        onReload={async () => {
          await query.refetch();
          setRev((r) => r + 1);
        }}
      />
    );
  }
  return <Editor key={`${id}-${query.data.quotation.status}`} data={query.data} />;
}

type Confirm = 'sent' | 'accepted' | 'rejected' | 'revise' | null;

function Editor({ data }: { data: QuoteDetail }) {
  const [askConfirm, confirmDialog] = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const options = useQuoteOptions().data;
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const q = data.quotation;
  const editable = q.status === 'draft' && can('quotations.edit');
  const catalogue = useQuoteCatalogue().data;
  const library = (catalogue?.items ?? []).filter((i) => i.active);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [tierNote, setTierNote] = useState<string | null>(null);
  const [h, setH] = useState({
    title: q.title,
    clientName: q.clientName,
    clientPhone: q.clientPhone ?? '',
    clientAddress: q.clientAddress ?? '',
    clientGstin: q.clientGstin ?? '',
    placeOfSupply: q.placeOfSupply ?? '',
    quoteDate: q.quoteDate,
    validUntil: q.validUntil ?? '',
    notes: q.notes ?? '',
    terms: q.terms ?? '',
    paymentTerms: q.paymentTerms ?? '',
    workTypeId: q.workTypeId ?? '',
    tierId: q.tierId ?? '',
    area: q.area ? String(q.area) : '',
    referenceNumber: q.referenceNumber ?? '',
    salespersonId: q.salespersonId ?? '',
  });
  const [rows, setRows] = useState<Row[]>(() => data.items.map(toRow));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [booking, setBooking] = useState<'accept' | 'start' | null>(null);
  const [emailing, setEmailing] = useState(false);
  const [sendAgain, setSendAgain] = useState(false);
  const [savedToLibrary, setSavedToLibrary] = useState<Record<string, boolean>>({});
  const isMobile = useIsMobile();

  const sections = [...new Set(rows.map((r) => r.section))];
  const items = rows.map((r) => ({ ...toItem(r), section: r.section }));
  const totals = quoteTotals(items, data.firm.state, h.placeOfSupply || null);
  const roomTotals = sectionTotals(items);
  const setRow = (key: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setSavedAt(null);
  };
  const defaultRate = data.firm.gstRates.includes(18) ? '18' : String(data.firm.gstRates[0] ?? 0);
  // Rooms are quoted by area; general items (design fee, cleaning) as a lump sum.
  const blankRow = (section: string, patch: Partial<Row> = {}): Row => ({
    key: newKey(),
    section,
    description: '',
    material: '',
    brand: '',
    libraryItemId: '',
    hsnSac: '',
    unit: section ? 'sqft' : 'lumpsum',
    quantity: section ? '' : '1',
    rate: '',
    discountPercent: '',
    gstRate: defaultRate,
    ...patch,
  });
  const addItem = (section: string, patch?: Partial<Row>) => {
    setRows((rs) => {
      // Keep each room's items together: insert after the room's last item.
      const last = rs.map((r) => r.section).lastIndexOf(section);
      const row = blankRow(section, patch);
      return last < 0 ? [...rs, row] : [...rs.slice(0, last + 1), row, ...rs.slice(last + 1)];
    });
    setSavedAt(null);
  };
  const fromCatalogue = (item: LibraryItem): Partial<Row> => ({
    description: item.description,
    material: item.material ?? '',
    brand: item.brand ?? '',
    libraryItemId: item.id,
    hsnSac: item.hsnSac ?? '',
    unit: item.unit,
    rate: item.rate ? String(item.rate) : '',
    gstRate: data.firm.gstRates.includes(Number(item.gstRate)) ? String(Number(item.gstRate)) : defaultRate,
  });
  /** Re-price every material line to the tier's brand, and the package line to the tier's rate (Zoho price lists, applied to the whole quote). */
  const repriceRows = (list: Row[], cat: Catalogue | undefined, fromTier: string, toTier: string) => {
    let changed = 0;
    const work = cat?.workTypes.find((w) => w.id === h.workTypeId);
    const oldRate = cat ? rateFor(cat.rates, h.workTypeId || null, fromTier || null) : undefined;
    const newRate = cat ? rateFor(cat.rates, h.workTypeId || null, toTier || null) : undefined;
    const oldName = cat?.tiers.find((x) => x.id === fromTier)?.name;
    const newName = cat?.tiers.find((x) => x.id === toTier)?.name;
    const next = list.map((r) => {
      if (r.material) {
        const pick = pickForTier(library, r.material, toTier || null);
        if (!pick || pick.id === r.libraryItemId) return r;
        changed += 1;
        return { ...r, ...fromCatalogue(pick), quantity: r.quantity };
      }
      // The package line: "<work>, <tier> package, on built-up area" at the tier's rate.
      if (work && oldName && newName && newRate?.ratePerSqft && r.description.startsWith(`${work.name}, ${oldName} package`) && (!oldRate || num(r.rate) === oldRate.ratePerSqft)) {
        changed += 1;
        return { ...r, description: r.description.replace(`${oldName} package`, `${newName} package`), rate: String(newRate.ratePerSqft) };
      }
      return r;
    });
    return { next, changed };
  };
  const switchTier = (tierId: string) => {
    const { next, changed } = repriceRows(rows, catalogue, h.tierId, tierId);
    setRows(next);
    setH({ ...h, tierId });
    setSavedAt(null);
    setTierNote(t.tierSwitched(catalogue?.tiers.find((x) => x.id === tierId)?.name ?? '', changed));
  };
  const addFromLibrary = (section: string, item: LibraryItem) =>
    addItem(section, {
      ...fromCatalogue(item),
      description: item.description,
      hsnSac: item.hsnSac ?? '',
      unit: item.unit,
      rate: item.rate ? String(item.rate) : '',
      gstRate: data.firm.gstRates.includes(Number(item.gstRate)) ? String(Number(item.gstRate)) : defaultRate,
      quantity: item.unit === 'lumpsum' ? '1' : '',
    });
  const measured = data.rooms.filter((r) => !sections.includes(r.name));
  const otherRooms = labels.visits.roomSuggestions.filter((name) => !sections.includes(name) && !data.rooms.some((r) => r.name === name));

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['quotation'] });
    await queryClient.invalidateQueries({ queryKey: ['quotations'] });
    await queryClient.invalidateQueries({ queryKey: ['deal'] });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      await api(`/api/quotations/${q.id}`, {
        method: 'PUT',
        json: {
          ...h,
          clientPhone: h.clientPhone || null,
          placeOfSupply: h.placeOfSupply || null,
          validUntil: h.validUntil || null,
          workTypeId: h.workTypeId || null,
          tierId: h.tierId || null,
          area: num(h.area) || null,
          referenceNumber: h.referenceNumber || null,
          salespersonId: h.salespersonId || null,
          items: rows.filter(isFilled).map((r) => ({ section: r.section, description: r.description, material: r.material || null, brand: r.brand || null, libraryItemId: r.libraryItemId || null, hsnSac: r.hsnSac || null, unit: r.unit, ...toItem(r) })),
        },
      });
      await refresh();
      setSavedAt(Date.now());
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      setError(e as Error);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (status: string, updateDealValue = false) => {
    setError(null);
    if (editable && !(await save())) return false;
    try {
      await api(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status, updateDealValue } });
      await refresh();
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    }
  };

  const revise = async () => {
    try {
      const res = await api<{ quotation: { id: string } }>(`/api/quotations/${q.id}/revise`, { method: 'POST' });
      await refresh();
      navigate(`/app/quotations/${res.quotation.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };

  const clone = async () => {
    try {
      if (editable && !(await save())) return;
      const res = await api<{ quotation: { id: string } }>(`/api/quotations/${q.id}/clone`, { method: 'POST' });
      await refresh();
      navigate(`/app/quotations/${res.quotation.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const shown = displayStatus(q);
  const s2 = labels.quoteSent;
  const ago = (iso: string) => formatDateTime(iso);
  /** A new version replaces this one with a draft, so it asks first. */
  const askRevise = async () => {
    if (q.status === 'accepted') return setConfirm('revise');
    if (await askConfirm({ title: s2.reviseTitle(quoteNumber(q.number, q.version)), body: s2.reviseBody, action: t.newVersion })) await revise();
  };
  const nextText =
    shown === 'viewed' && q.viewedAt
      ? s2.nextViewed(ago(q.viewedAt))
      : shown === 'expired'
        ? t.nextExpired
        : shown === 'accepted' || shown === 'invoiced'
          ? q.projectId
            ? s2.nextProject
            : t.nextAccepted
          : shown === 'sent'
            ? s2.nextSent(q.sentAt ? ago(q.sentAt) : '')
            : shown === 'rejected'
              ? s2.nextDeclined
              : null;

  const shareLink = async () => {
    const res = await api<{ token: string; phone: string | null }>(`/api/quotations/${q.id}/share`, { method: 'POST' });
    return { url: `${window.location.origin}/q/${res.token}`, phone: res.phone };
  };
  const shareOnWhatsApp = async (message: string) => {
    // Open the window first so phone browsers don't block it as a pop-up.
    const win = window.open('', '_blank');
    try {
      const { url, phone } = await shareLink();
      const text = `${message.trim()} ${url}`.trim();
      const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const copyLink = async () => {
    try {
      const { url } = await shareLink();
      await navigator.clipboard.writeText(url);
      toast(t.linkCopied);
    } catch (e) {
      setError(e as Error);
    }
  };

  const saveToLibrary = async (r: Row) => {
    try {
      await api('/api/quote-items', {
        method: 'POST',
        json: { category: '', description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, rate: num(r.rate), gstRate: num(r.gstRate) },
      });
      setSavedToLibrary((s) => ({ ...s, [r.key]: true }));
      await queryClient.invalidateQueries({ queryKey: ['quote-items'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  const unitOptions = options?.units ?? [];
  // The firm's rates, plus any older rate already on a line so it still shows (saving then asks to change it).
  const rateList = [...new Set([...data.firm.gstRates, ...rows.map((r) => num(r.gstRate))])].sort((a, b) => a - b);
  const gstOptions = rateList.map((g) => ({ key: String(g), label: `${g}%` }));
  const filled = rows.filter(isFilled);
  const itemError = (r: Row, field: string) => errors[`items.${filled.indexOf(r)}.${field}`];
  const missing: string[] = [];
  if (!data.firm.gstin) missing.push(t.missingGstin);
  if (!(data.firm.bank.number || data.firm.bank.upi)) missing.push(t.missingBank);
  // GST: a registered client's state code is the first two digits of their GSTIN.
  const allStates = useFirmTypes().data?.states ?? [];
  const gstinState = /^\d{2}/.test(h.clientGstin) ? allStates.find((st) => st.code === h.clientGstin.slice(0, 2)) : undefined;
  const posMismatch = gstinState && h.placeOfSupply && gstinState.key !== h.placeOfSupply ? gstinState.label : null;
  const dealValue = data.firm.dealValueIncludesGst ? (editable ? totals.total : q.total) : editable ? totals.taxable : q.taxable;

  return (
    <>
      <HsRecord
        back={{ to: '/app/quotations', label: t.title }}
        highlight={
          <>
            <h1 className="hs-name">{h.title || t.title}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[shown] ?? 'default'}>{t.status[shown] ?? t.status2[shown]}</Lozenge>
            </span>
            <span className="hs-sub">{[quoteNumber(q.number, q.version), q.clientName, inr2(editable ? totals.total : q.total), q.validUntil && q.status === 'sent' ? s2.validUntil(formatDate(q.validUntil)) : null].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={(() => {
          // Zoho's flat toolbar: a few outline buttons, one primary for the next step, and the rest in More.
          // On a phone only the primary and More stay, so the bar is one row.
          const sent = q.status !== 'draft' && q.status !== 'pending_approval';
          const toInvoice = async () => {
            try {
              const res = await api<{ invoice: { id: string } }>(`/api/quotations/${q.id}/invoice`, { method: 'POST' });
              navigate(`/app/invoices/${res.invoice.id}`);
            } catch (e) {
              setError(e as Error);
            }
          };
          const canInvoice = (q.status === 'accepted' || q.status === 'sent') && can('invoices.create');
          const reviseItem = q.status !== 'draft' && q.status !== 'superseded' && can('quotations.create') && { label: t.newVersion, onClick: () => void askRevise() };
          const primary =
            q.status === 'draft' && can('quotations.edit') ? (
              <Button appearance="primary" onClick={() => setConfirm('sent')}>{t.markSent}</Button>
            ) : q.status === 'accepted' ? (
              q.projectId ? (
                <LinkButton appearance="primary" href={`/app/projects/${q.projectId}`}>{t.openProject}</LinkButton>
              ) : can('projects.create') ? (
                <Button appearance="primary" onClick={() => setBooking('start')}>{t.startProjectBtn}</Button>
              ) : null
            ) : q.status === 'sent' && can('quotations.edit') ? (
              <Button appearance="primary" iconBefore={CheckMarkIcon} onClick={() => setBooking('accept')}>{t.markAccepted}</Button>
            ) : null;
          return (
            <>
              {!isMobile && sent && q.status !== 'superseded' && <Button onClick={() => setSendAgain(true)}>{s2.sendAgain}</Button>}
              {!isMobile && <LinkButton href={`/app/quotations/${q.id}/print`}>{t.print}</LinkButton>}
              {primary}
              <MoreActions
                label={labels.quoteX.more}
                items={[
                  isMobile && sent && q.status !== 'superseded' && { label: s2.sendAgain, onClick: () => setSendAgain(true) },
                  isMobile && { label: t.print, onClick: () => navigate(`/app/quotations/${q.id}/print`) },
                  reviseItem,
                  canInvoice && { label: labels.quoteX.toInvoice, onClick: () => void toInvoice() },
                  can('quotations.create') && { label: t.clone, onClick: () => void clone() },
                  can('quotations.create') && { label: t.saveAsTemplate, onClick: () => setTemplateOpen(true) },
                  can('quotations.edit') &&
                    data.quotation.shared && {
                      label: labels.quoteX.disableLink,
                      onClick: async () => {
                        await api(`/api/quotations/${q.id}/link`, { method: 'POST', json: { disable: true } });
                        toast(labels.quoteX.linkOff);
                        await refresh();
                      },
                    },
                ]}
              />
            </>
          );
        })()}
        strip={<Journey from="quotation" id={q.id} here="quotation" />}
        lead={
          !editable && q.status !== 'pending_approval' && q.status !== 'approved' && nextText ? (
            <section className={`card whats-next ${shown === 'expired' ? 'card-warn' : 'card-next'}`}>
              <span className="ic" aria-hidden="true"><ArrowRightIcon label="" /></span>
              <span className="item-main">
                <span className="item-title">{labels.next.title}</span>
                <span className="item-detail">{nextText}</span>
              </span>
              <span className="item-acts">
                {q.status === 'sent' && can('quotations.edit') && <Button onClick={() => setConfirm('rejected')}>{s2.declined}</Button>}
                {q.status === 'sent' && can('quotations.create') && <Button onClick={() => void askRevise()}>{t.newVersion}</Button>}
              </span>
            </section>
          ) : null
        }
        about={
          editable ? null : (
            <>
              <section className="card side-card">
                <h2 className="card-title">{t.summary}</h2>
                <dl className="side-kv">
                  <dt>{t.colClient}</dt>
                  <dd>{q.contactId ? <Link className="lk" to={`/app/contacts/${q.contactId}`}>{q.clientName}</Link> : q.clientName}</dd>
                  {q.workTypeName && (
                    <>
                      <dt>{t.workType}</dt>
                      <dd>{[q.workTypeName, q.tierName].filter(Boolean).join(' · ')}</dd>
                    </>
                  )}
                  {q.area ? (
                    <>
                      <dt>{t.areaBasis[q.areaBasis ?? 'built_up']}</dt>
                      <dd>{`${Number(q.area).toLocaleString('en-IN')} sq ft`}</dd>
                    </>
                  ) : null}
                  {q.referenceNumber && (
                    <>
                      <dt>{t.reference}</dt>
                      <dd>{q.referenceNumber}</dd>
                    </>
                  )}
                  {q.salespersonName && (
                    <>
                      <dt>{t.salesperson}</dt>
                      <dd>{q.salespersonName}</dd>
                    </>
                  )}
                  <RecordBranch kind="quotation" id={q.id} value={q.branchId} canEdit={false} />
                  <dt>{t.quoteDate}</dt>
                  <dd>{formatDate(q.quoteDate)}</dd>
                  <dt>{t.validUntil}</dt>
                  <dd>{q.validUntil ? formatDate(q.validUntil) : '—'}</dd>
                  <dt>{t.colAmount}</dt>
                  <dd className="strong">{inr2(q.total)}</dd>
                </dl>
              </section>
              <VersionsPanel data={data} always />
              <QuoteHistory q={q} />
              <QuoteActivity id={q.id} />
              <section className="card side-card">
                <div className="folds side-folds">
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{labels.quoteEdit.files}</span>
                      <span className="fill" />
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <QuoteFiles id={q.id} canEdit={can('quotations.edit')} />
                  </details>
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{labels.quoteEdit.designs}</span>
                      <span className="fill" />
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <QuoteVisuals quoteId={q.id} canEdit={can('quotations.edit')} />
                  </details>
                </div>
              </section>
            </>
          )
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
      {editable && missing.length > 0 && can('settings.workspace') && (
        <SectionMessage appearance="warning">
          <p>
            {`${t.firmIncomplete(missing.join(' and '))} `}
            <Link to="/app/settings/firm">{t.firmIncompleteLink}</Link>
          </p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />
      <QuoteApprovalBanner id={q.id} status={q.status} canApprove={data.canApprove} onChange={refresh} />

      {editable ? (
        <>
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset className="fieldset" disabled={!editable}>
              <div className="stack">
                <Panel>
                  <div className="form-grid">
                    <TextField id="q-title" label={t.titleField} required value={h.title} onChange={(v) => setH({ ...h, title: v })} error={errors.title} />
                    <TextField id="q-client" label={t.client} required value={h.clientName} onChange={(v) => setH({ ...h, clientName: v })} error={errors.clientName} />
                    <TextField id="q-phone" label={t.clientPhone} type="tel" inputMode="tel" value={h.clientPhone} onChange={(v) => setH({ ...h, clientPhone: v })} error={errors.clientPhone} />
                    <TextField id="q-gstin" label={t.clientGstin} value={h.clientGstin} onChange={(v) => setH({ ...h, clientGstin: v })} error={errors.clientGstin} />
                    <SelectField id="q-pos" label={t.placeOfSupply} options={states} value={h.placeOfSupply || null} onChange={(v) => setH({ ...h, placeOfSupply: v ?? '' })} hint={posMismatch ? t.posMismatch(posMismatch) : h.placeOfSupply && data.firm.state && h.placeOfSupply !== data.firm.state ? t.posOtherState(states.find((x) => x.key === h.placeOfSupply)?.label ?? h.placeOfSupply) : t.placeHint} />
                    <TextField id="q-date" label={t.quoteDate} type="date" value={h.quoteDate} onChange={(v) => setH({ ...h, quoteDate: v })} error={errors.quoteDate} />
                    <TextField id="q-valid" label={t.validUntil} type="date" value={h.validUntil} onChange={(v) => setH({ ...h, validUntil: v })} error={errors.validUntil} />
                    <TextField id="q-ref" label={t.reference} value={h.referenceNumber} onChange={(v) => setH({ ...h, referenceNumber: v })} error={errors.referenceNumber} />
                    <RecordBranch field kind="quotation" id={q.id} value={q.branchId} canEdit={editable} />
                    <PersonField id="q-sales" label={t.salesperson} value={h.salespersonId || null} onChange={(v) => setH({ ...h, salespersonId: v ?? '' })} />
                  </div>
                  <TextAreaField id="q-address" label={t.clientAddress} value={h.clientAddress} onChange={(v) => setH({ ...h, clientAddress: v })} />
                </Panel>

                {catalogue && (
                  <Panel title={t.workPanel} className="quote-work-panel">
                    <div className="quote-work-grid">
                      <SelectField
                        id="q-work"
                        label={t.workType}
                        options={catalogue.workTypes.filter((w) => w.active || w.id === h.workTypeId).map((w) => ({ key: w.id, label: w.name }))}
                        value={h.workTypeId || null}
                        onChange={(v) => setH({ ...h, workTypeId: v ?? '' })}
                      />
                      <TextField
                        id="q-area"
                        label={t.area}
                        inputMode="decimal"
                        value={h.area}
                        onChange={(v) => setH({ ...h, area: v })}
                        error={errors.area}
                        hint={t.areaHint(t.areaBasis[catalogue.workTypes.find((w) => w.id === h.workTypeId)?.areaBasis ?? 'built_up'] ?? '')}
                      />
                      <TierPicker tiers={catalogue.tiers.filter((x) => x.active || x.id === h.tierId)} value={h.tierId} onChange={switchTier} rates={catalogue.rates} workTypeId={h.workTypeId} />
                    </div>
                    {tierNote && <p className="muted" role="status">{tierNote}</p>}
                  </Panel>
                )}

                {sections.map((section) => {
                  const sectionRows = rows.filter((r) => r.section === section);
                  return (
                    <Panel
                      key={section || '_'}
                      title={section || t.unsectioned}
                      actions={<span className="quote-room-total">{`${t.roomTotal}: ${inr2(roomTotals.find((x) => x.section === section)?.amount ?? 0)}`}</span>}
                    >
                      <div className="stack">
                        {editable && section !== '' && (
                          <TextField
                            id={`sec-${section}`}
                            label={t.section}
                            value={section}
                            onChange={(v) => setRows((rs) => rs.map((r) => (r.section === section ? { ...r, section: v } : r)))}
                          />
                        )}
                        <div className="quote-table" role="table" aria-label={section || t.unsectioned}>
                          <div className="quote-table-head" role="row" aria-hidden="true">
                            <span>{t.description}</span>
                            <span>{t.qty}</span>
                            <span>{t.unit}</span>
                            <span>{t.rate}</span>
                            <span>{t.discount}</span>
                            <span>{t.gst}</span>
                            <span>{t.hsn}</span>
                            <span className="num">{t.amount}</span>
                            <span />
                          </div>
                          <ul className="quote-items">
                            {sectionRows.map((r) => (
                              <li key={r.key} className="quote-item" role="row">
                                <div className="quote-item-desc">
                                <TextAreaField id={`d-${r.key}`} label={t.description} required value={r.description} onChange={(v) => setRow(r.key, { description: v })} error={itemError(r, 'description')} rows={2} />
                                {r.material && catalogue && (
                                  <div className="quote-item-material">
                                    <span className="material-tag">{r.material}</span>
                                    <BrandPicker id={`b-${r.key}`} items={library} tiers={catalogue.tiers} material={r.material} tierId={h.tierId} value={r.libraryItemId} onPick={(item) => setRow(r.key, { ...fromCatalogue(item), quantity: r.quantity })} />
                                  </div>
                                )}
                                </div>
                                <div className="quote-item-grid">
                                  <TextField id={`q-${r.key}`} label={t.qty} inputMode="decimal" value={r.quantity} onChange={(v) => setRow(r.key, { quantity: v })} error={itemError(r, 'quantity')} />
                                  <SelectField id={`u-${r.key}`} label={t.unit} options={unitOptions} value={r.unit} onChange={(v) => setRow(r.key, { unit: v ?? 'nos' })} />
                                  <TextField id={`r-${r.key}`} label={t.rate} inputMode="decimal" value={r.rate} onChange={(v) => setRow(r.key, { rate: v })} error={itemError(r, 'rate')} />
                                  <TextField id={`dc-${r.key}`} label={t.discount} inputMode="decimal" value={r.discountPercent} onChange={(v) => setRow(r.key, { discountPercent: v })} error={itemError(r, 'discountPercent')} />
                                  <SelectField id={`g-${r.key}`} label={t.gst} options={gstOptions} value={r.gstRate} onChange={(v) => setRow(r.key, { gstRate: v ?? defaultRate })} />
                                  <TextField id={`h-${r.key}`} label={t.hsn} value={r.hsnSac} onChange={(v) => setRow(r.key, { hsnSac: v })} />
                                </div>
                                <div className="quote-item-foot">
                                  <span className="quote-item-amount">
                                    <span className="quote-item-amount-label">{`${t.amount}: `}</span>
                                    {inr2(lineAmount(toItem(r)))}
                                  </span>
                                  {editable && (
                                    <span className="quote-item-actions">
                                      {r.description.trim() && can('quotations.create') && (
                                        <Button appearance="subtle" spacing="compact" isDisabled={savedToLibrary[r.key]} onClick={() => void saveToLibrary(r)}>
                                          {savedToLibrary[r.key] ? t.savedToLibrary : t.saveToLibrary}
                                        </Button>
                                      )}
                                      <Button appearance="subtle" spacing="compact" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                                        {t.removeItem}
                                      </Button>
                                    </span>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {editable && (
                          <div className="quote-add-row">
                            <Button onClick={() => addItem(section)}>{t.addItem}</Button>
                            {library.length > 0 && <CataloguePicker items={library} tierId={h.tierId} onPick={(item) => addFromLibrary(section, item)} />}
                          </div>
                        )}
                      </div>
                    </Panel>
                  );
                })}

                {editable && (
                  <Panel title={t.addSection}>
                    <div className="stack">
                      {measured.length > 0 && (
                        <ChipGroup title={t.measuredRooms}>
                          {measured.map((room) => {
                            const area = roomArea(room);
                            return (
                              <button
                                key={room.name}
                                type="button"
                                className="stage-tab"
                                onClick={() => addItem(room.name, area ? { quantity: String(area), unit: 'sqft' } : {})}
                              >
                                {area ? t.areaChip(room.name, area) : room.name}
                              </button>
                            );
                          })}
                        </ChipGroup>
                      )}
                      <ChipGroup title={measured.length > 0 ? t.otherRooms : undefined}>
                        {otherRooms.map((name) => (
                          <button key={name} type="button" className="stage-tab" onClick={() => addItem(name)}>
                            {name}
                          </button>
                        ))}
                        {!sections.includes('') && (
                          <button type="button" className="stage-tab" onClick={() => addItem('')}>
                            {t.unsectioned}
                          </button>
                        )}
                      </ChipGroup>
                    </div>
                  </Panel>
                )}

                <Panel>
                  <div className="stack">
                    {roomTotals.length > 1 && (
                      <dl className="details quote-totals">
                        {roomTotals.map((r) => (
                          <Pair key={r.section || '_'} label={r.section || t.unsectioned} value={inr2(r.amount)} />
                        ))}
                      </dl>
                    )}
                    <dl className="details quote-totals">
                      <Pair label={t.subtotal} value={inr2(totals.subtotal)} />
                      {totals.discountTotal > 0 && <Pair label={t.discountTotal} value={`− ${inr2(totals.discountTotal)}`} />}
                      {totals.taxable !== totals.subtotal && <Pair label={t.taxable} value={inr2(totals.taxable)} />}
                      {totals.taxBreakup
                        .filter((b) => b.rate > 0)
                        .map((b) =>
                          totals.interState ? (
                            <Pair key={b.rate} label={`${t.igstAt(b.rate)} ${labels.common.on} ${inr2(b.taxable)}`} value={inr2(b.igst)} />
                          ) : (
                            <Pair
                              key={b.rate}
                              label={`${t.cgstAt(b.rate)} + ${t.sgstAt(b.rate)} ${labels.common.on} ${inr2(b.taxable)}`}
                              value={inr2(b.cgst + b.sgst)}
                            />
                          ),
                        )}
                      <Pair label={t.roundOff} value={inrSigned(totals.roundOff)} />
                      <Pair label={t.total} value={inr2(totals.total)} className="quote-grand" />
                    </dl>
                  </div>
                </Panel>

 {catalogue && h.tierId && (
                  <CompareTiers
                    catalogue={catalogue}
                    rows={rows.filter(isFilled).map((r) => ({ ...toItem(r), material: r.material, libraryItemId: r.libraryItemId, description: r.description, section: r.section }))}
                    currentTier={h.tierId}
                    workTypeId={h.workTypeId}
                    firmState={data.firm.state}
                    placeOfSupply={h.placeOfSupply || null}
                    onUse={switchTier}
                  />
                )}

                <Panel>
                  <TextAreaField id="q-pay" label={t.paymentTerms} value={h.paymentTerms} onChange={(v) => setH({ ...h, paymentTerms: v })} />
                  <TextAreaField id="q-terms" label={t.terms} value={h.terms} onChange={(v) => setH({ ...h, terms: v })} />
                  <TextAreaField id="q-notes" label={t.notes} value={h.notes} onChange={(v) => setH({ ...h, notes: v })} />
                </Panel>
              </div>
            </fieldset>

            {editable && (
              <div className="form-actions form-actions-sticky">
                <Button type="submit" appearance="primary" isLoading={saving}>{t.saveDraft}</Button>
                {savedAt && <span className="muted">{t.saved}</span>}
                {can('quotations.delete') && (
                  <Button
                    appearance="subtle"
                    onClick={async () => {
                      if (!(await askConfirm({ title: `${t.deleteDraft}?`, body: labels.common.cannotUndo, action: t.deleteDraft }))) return;
                      await api(`/api/quotations/${q.id}`, { method: 'DELETE' });
                      await refresh();
                      navigate(q.dealId ? `/app/pipeline/${q.dealId}` : '/app/quotations', { replace: true });
                    }}
                  >
                    {t.deleteDraft}
                  </Button>
                )}
              </div>
            )}
          </form>
          <VersionsPanel data={data} />
        </>
      ) : (
        <QuoteSheet data={data} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} embedded />
      )}
          </div>
        }
        right={null}
      />

      {confirm && (
        <ConfirmStatus
          kind={confirm}
          total={inr2(editable ? totals.total : q.total)}
          dealValue={t.acceptDealValue(inr2(Math.round(dealValue)), data.firm.dealValueIncludesGst)}
          hasDeal={Boolean(q.dealId)}
          onClose={() => setConfirm(null)}
          onConfirm={async (updateDealValue) => {
            const ok = confirm === 'revise' ? (await revise(), true) : await setStatus(confirm, updateDealValue);
            if (ok) setConfirm(null);
          }}
        />
      )}
      {templateOpen && (
        <SaveTemplateDialog
          quoteId={q.id}
          defaultName={h.title}
          hasArea={Boolean(num(h.area))}
          onClose={() => setTemplateOpen(false)}
          onSaved={async () => {
            setTemplateOpen(false);
            await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
            toast(t.templateSaved);
          }}
        />
      )}
      {booking && <BookingDialog quote={q} accept={booking === 'accept'} onClose={() => setBooking(null)} />}
      {emailing && <EmailQuoteModal id={q.id} number={quoteNumber(q.number, q.version)} clientEmail={q.clientEmail ?? null} clientName={q.clientName} onClose={() => setEmailing(false)} onDone={refresh} />}
      {sendAgain && (
        <SendQuote
          again
          number={quoteNumber(q.number, q.version)}
          client={q.clientName}
          phone={q.clientPhone ?? ''}
          email={q.clientEmail ?? ''}
          total={inr2(q.total)}
          validUntil={q.validUntil ?? ''}
          firm={data.firm.legalName || data.firm.name}
          onClose={() => setSendAgain(false)}
          onWhatsApp={(message) => {
            setSendAgain(false);
            void shareOnWhatsApp(message);
          }}
          onCopy={() => {
            setSendAgain(false);
            void copyLink();
          }}
          onEmail={() => {
            setSendAgain(false);
            setEmailing(true);
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

function Pair({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <>
      <dt className={className}>{label}</dt>
      <dd className={className}>{value}</dd>
    </>
  );
}

function ChipGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="stack-sm">
      {title && <p className="muted">{title}</p>}
      <div className="room-suggestions">{children}</div>
    </div>
  );
}

function ConfirmStatus({
  kind,
  total,
  dealValue,
  hasDeal,
  onClose,
  onConfirm,
}: {
  kind: Exclude<Confirm, null>;
  total: string;
  dealValue: string;
  hasDeal: boolean;
  onClose: () => void;
  onConfirm: (updateDealValue: boolean) => Promise<void>;
}) {
  const [updateDeal, setUpdateDeal] = useState(true);
  const [busy, setBusy] = useState(false);
  const text = {
    sent: { title: t.sendTitle, body: t.sendBody, action: t.markSent },
    accepted: { title: t.acceptTitle, body: t.acceptBody(total), action: t.markAccepted },
    rejected: { title: t.rejectTitle, body: t.rejectBody, action: t.markRejected },
    revise: { title: t.reviseAcceptedTitle, body: t.reviseAcceptedBody, action: t.newVersion },
  }[kind];
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{text.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p>{text.body}</p>
          {kind === 'accepted' && hasDeal && <Checkbox label={dealValue} isChecked={updateDeal} onChange={(e) => setUpdateDeal(e.currentTarget.checked)} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance={kind === 'rejected' ? 'danger' : 'primary'}
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm(kind === 'accepted' && hasDeal && updateDeal);
            setBusy(false);
          }}
        >
          {text.action}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
