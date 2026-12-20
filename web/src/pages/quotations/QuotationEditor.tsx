import Button, { LinkButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Select from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { RecordLayout } from '../../components/Record';
import { API_URL } from '../../config';
import { QuoteSheet } from './QuotationPrint';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { lineAmount, quoteTotals, sectionTotals } from '../../lib/quote-math';
import {
  inr2,
  inrSigned,
  quoteNumber,
  roomArea,
  statusAppearance,
  useQuoteLibrary,
  useQuoteOptions,
  type LibraryItem,
  type QuoteDetail,
  type QuoteItem,
} from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { useCreateInvoice } from '../invoices/InvoicePages';

const t = labels.quotes;

/** Editable item: numbers are kept as text while typing. */
interface Row {
  key: string;
  section: string;
  description: string;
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
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <Editor key={`${id}-${query.data.quotation.status}`} data={query.data} />;
}

type Confirm = 'sent' | 'accepted' | 'rejected' | 'revise' | null;

function Editor({ data }: { data: QuoteDetail }) {
  const [askConfirm, confirmDialog] = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const createInvoice = useCreateInvoice();
  const options = useQuoteOptions().data;
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const q = data.quotation;
  const editable = q.status === 'draft' && can('quotations.edit');
  const library = useQuoteLibrary(editable).data?.items ?? [];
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
  });
  const [rows, setRows] = useState<Row[]>(() => data.items.map(toRow));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [savedToLibrary, setSavedToLibrary] = useState<Record<string, boolean>>({});
  const [linkCopied, setLinkCopied] = useState(false);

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
  const addFromLibrary = (section: string, item: LibraryItem) =>
    addItem(section, {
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
          items: rows.filter(isFilled).map((r) => ({ section: r.section, description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, ...toItem(r) })),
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

  const shareLink = async () => {
    const res = await api<{ token: string; phone: string | null }>(`/api/quotations/${q.id}/share`, { method: 'POST' });
    return { url: `${window.location.origin}/q/${res.token}`, phone: res.phone };
  };
  const shareOnWhatsApp = async () => {
    // Open the window first so phone browsers don't block it as a pop-up.
    const win = window.open('', '_blank');
    try {
      const { url, phone } = await shareLink();
      const text = t.shareText(data.firm.legalName || data.firm.name, quoteNumber(q.number, q.version), inr2(q.total), url);
      const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
      if (win) win.location.href = target;
      else window.location.href = target;
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const copyLink = async () => {
    try {
      const { url } = await shareLink();
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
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
  const libraryOptions = library.map((i) => ({ value: i.id, label: `${i.description}${i.rate ? ` · ${inr2(i.rate)}/${unitOptions.find((u) => u.key === i.unit)?.label ?? i.unit}` : ''}` }));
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
      <PageHeader
        crumbs={[{ label: labels.sections.money }, { label: t.title, to: '/app/quotations' }]}
        title={
          <span className="title-with-tag">
            {h.title || t.title}
            <Lozenge appearance={statusAppearance[q.status] ?? 'default'}>{t.status[q.status]}</Lozenge>
          </span>
        }
        description={[quoteNumber(q.number, q.version), q.clientName, inr2(editable ? totals.total : q.total)].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
            <LinkButton href={`/app/quotations/${q.id}/print`}>{t.print}</LinkButton>
            {q.status !== 'draft' && (
              <>
                <Button onClick={() => void shareOnWhatsApp()}>{t.share}</Button>
                <Button appearance="subtle" onClick={() => void copyLink()}>{linkCopied ? t.linkCopied : t.copyLink}</Button>
              </>
            )}
            {q.status === 'draft' && can('quotations.edit') && (
              <Button appearance="primary" onClick={() => setConfirm('sent')}>{t.markSent}</Button>
            )}
            {q.status === 'accepted' && can('invoices.create') && (
              <Button onClick={() => void createInvoice({ quotationId: q.id }).catch((e: Error) => setError(e))}>{labels.invoices.fromQuote}</Button>
            )}
            {q.status !== 'draft' && q.status !== 'superseded' && can('quotations.create') && (
              <Button onClick={() => (q.status === 'accepted' ? setConfirm('revise') : void revise())}>{t.newVersion}</Button>
            )}
          </span>
        }
      />
      {editable && missing.length > 0 && can('settings.workspace') && (
        <SectionMessage appearance="warning">
          <p>
            {`${t.firmIncomplete(missing.join(' and '))} `}
            <Link to="/app/settings/firm">{t.firmIncompleteLink}</Link>
          </p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />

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
                  </div>
                  <TextAreaField id="q-address" label={t.clientAddress} value={h.clientAddress} onChange={(v) => setH({ ...h, clientAddress: v })} />
                </Panel>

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
                                <TextAreaField id={`d-${r.key}`} label={t.description} required value={r.description} onChange={(v) => setRow(r.key, { description: v })} error={itemError(r, 'description')} rows={2} />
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
                            {libraryOptions.length > 0 && (
                              <div className="quote-library-pick">
                                <Select
                                  aria-label={t.fromLibrary}
                                  placeholder={t.fromLibrary}
                                  options={libraryOptions}
                                  value={null}
                                  onChange={(o) => {
                                    const item = library.find((i) => i.id === o?.value);
                                    if (item) addFromLibrary(section, item);
                                  }}
                                  menuPosition="fixed"
                                  menuPortalTarget={document.body}
                                  classNamePrefix="modal-select"
                                />
                              </div>
                            )}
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

                <Panel title={t.total}>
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
                      <Pair label={t.taxable} value={inr2(totals.taxable)} />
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
          {data.versions.length > 1 && (
            <Panel title={t.versions}>
              <ul className="followups">
                {data.versions.map((v) => (
                  <li key={v.id} className="followup">
                    <Link to={`/app/quotations/${v.id}`} className="followup-main">
                      <span className="followup-name">{`${quoteNumber(q.number, v.version)}${v.id === q.id ? ` (${labels.common.thisOne})` : ''}`}</span>
                      <span className="followup-when">{`${t.status[v.status]} · ${inr2(v.total)}`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      ) : (
        <RecordLayout
          main={<QuoteSheet data={data} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} embedded />}
          side={
            <>
              {q.status === 'sent' && can('quotations.edit') && (
                <Panel title={t.decisionTitle} className="quote-decision">
                  <p className="muted">{t.decisionBody}</p>
                  <div className="quick-actions">
                    <Button appearance="primary" onClick={() => setConfirm('accepted')}>{t.markAccepted}</Button>
                    <Button appearance="subtle" onClick={() => setConfirm('rejected')}>{t.markRejected}</Button>
                  </div>
                </Panel>
              )}
              <Panel title={t.summary}>
                <dl className="details">
                  <dt>{t.colClient}</dt>
                  <dd>{q.clientName}</dd>
                  <dt>{t.quoteDate}</dt>
                  <dd>{formatDate(q.quoteDate)}</dd>
                  <dt>{t.validUntil}</dt>
                  <dd>{q.validUntil ? formatDate(q.validUntil) : '—'}</dd>
                  <dt>{t.colAmount}</dt>
                  <dd className="strong">{inr2(q.total)}</dd>
                </dl>
              </Panel>
              {data.versions.length > 1 && (
                <Panel title={t.versions}>
                  <ul className="followups">
                    {data.versions.map((v) => (
                      <li key={v.id} className="followup">
                        <Link to={`/app/quotations/${v.id}`} className="followup-main">
                          <span className="followup-name">{`${quoteNumber(q.number, v.version)}${v.id === q.id ? ` (${labels.common.thisOne})` : ''}`}</span>
                          <span className="followup-when">{`${t.status[v.status]} · ${inr2(v.total)}`}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </>
          }
        />
      )}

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
