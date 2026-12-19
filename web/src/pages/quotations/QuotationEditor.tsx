import Button, { LinkButton } from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { lineAmount, quoteTotals } from '../../lib/quote-math';
import { inr2, quoteNumber, statusAppearance, useQuoteOptions, type QuoteDetail, type QuoteItem } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';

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

export function QuotationEditor() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <Editor key={`${id}-${query.data.quotation.status}`} data={query.data} />;
}

function Editor({ data }: { data: QuoteDetail }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const options = useQuoteOptions().data;
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const q = data.quotation;
  const editable = q.status === 'draft' && can('quotations.edit');
  const [h, setH] = useState({
    title: q.title,
    clientName: q.clientName,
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

  const sections = [...new Set(rows.map((r) => r.section))];
  const totals = quoteTotals(rows.map(toItem), data.firm.state, h.placeOfSupply || null);
  const setRow = (key: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setSavedAt(null);
  };
  const addItem = (section: string) =>
    setRows((rs) => [...rs, { key: newKey(), section, description: '', hsnSac: '', unit: 'sqft', quantity: '', rate: '', discountPercent: '', gstRate: '18' }]);
  const unusedRooms = data.rooms.filter((r) => !sections.includes(r.name));

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['quotation'] });
    await queryClient.invalidateQueries({ queryKey: ['quotations'] });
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
          placeOfSupply: h.placeOfSupply || null,
          validUntil: h.validUntil || null,
          items: rows
            .filter((r) => r.description.trim() || r.quantity || r.rate)
            .map((r) => ({ section: r.section, description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, ...toItem(r) })),
        },
      });
      await refresh();
      setSavedAt(Date.now());
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) {
        setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      }
      setError(e as Error);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (status: string) => {
    setError(null);
    if (editable && !(await save())) return;
    try {
      await api(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };

  const unitOptions = options?.units ?? [];
  const gstOptions = (options?.gstRates ?? [0, 5, 12, 18, 28]).map((g) => ({ key: String(g), label: `${g}%` }));
  const itemError = (index: number, field: string) => errors[`items.${index}.${field}`];
  const filtered = rows.filter((r) => r.description.trim() || r.quantity || r.rate);

  return (
    <>
      <Link to={q.dealId ? `/app/pipeline/${q.dealId}` : '/app/quotations'} className="back-link">{q.dealId ? labels.deals.title : t.title}</Link>
      <PageHeader
        title={h.title || t.title}
        description={
          <span className="lead-head-meta">
            <span>{quoteNumber(q.number, q.version)}</span>
            <Lozenge appearance={statusAppearance[q.status] ?? 'default'}>{t.status[q.status]}</Lozenge>
            <span>{inr2(totals.total)}</span>
          </span>
        }
      />
      <div className="quick-actions">
        <LinkButton href={`/app/quotations/${q.id}/print`}>{t.print}</LinkButton>
        {q.status === 'draft' && can('quotations.edit') && <Button appearance="primary" onClick={() => void setStatus('sent')}>{t.markSent}</Button>}
        {q.status === 'sent' && can('quotations.edit') && (
          <>
            <Button appearance="primary" onClick={() => void setStatus('accepted')}>{t.markAccepted}</Button>
            <Button onClick={() => void setStatus('rejected')}>{t.markRejected}</Button>
          </>
        )}
        {q.status !== 'draft' && q.status !== 'superseded' && can('quotations.create') && (
          <Button
            onClick={async () => {
              const res = await api<{ quotation: { id: string } }>(`/api/quotations/${q.id}/revise`, { method: 'POST' });
              await refresh();
              navigate(`/app/quotations/${res.quotation.id}`);
            }}
          >
            {t.newVersion}
          </Button>
        )}
      </div>
      {!editable && q.status !== 'draft' && (
        <SectionMessage appearance="information">
          <p>{t.readOnly}</p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />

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
                <TextField id="q-gstin" label={t.clientGstin} value={h.clientGstin} onChange={(v) => setH({ ...h, clientGstin: v })} error={errors.clientGstin} />
                <SelectField id="q-pos" label={t.placeOfSupply} options={states} value={h.placeOfSupply || null} onChange={(v) => setH({ ...h, placeOfSupply: v ?? '' })} hint={t.placeHint} />
                <TextField id="q-date" label={t.quoteDate} type="date" value={h.quoteDate} onChange={(v) => setH({ ...h, quoteDate: v })} error={errors.quoteDate} />
                <TextField id="q-valid" label={t.validUntil} type="date" value={h.validUntil} onChange={(v) => setH({ ...h, validUntil: v })} error={errors.validUntil} />
              </div>
              <TextAreaField id="q-address" label={t.clientAddress} value={h.clientAddress} onChange={(v) => setH({ ...h, clientAddress: v })} />
            </Panel>

            {sections.map((section) => (
              <Panel key={section || '_'} title={section || t.unsectioned}>
                <div className="stack">
                  {editable && (
                    <TextField
                      id={`sec-${section}`}
                      label={t.section}
                      value={section}
                      onChange={(v) => setRows((rs) => rs.map((r) => (r.section === section ? { ...r, section: v } : r)))}
                    />
                  )}
                  <ul className="quote-items">
                    {rows.map((r) =>
                      r.section !== section ? null : (
                        <li key={r.key} className="quote-item">
                          <TextAreaField id={`d-${r.key}`} label={t.description} required value={r.description} onChange={(v) => setRow(r.key, { description: v })} error={itemError(filtered.indexOf(r), 'description')} />
                          <div className="quote-item-grid">
                            <TextField id={`q-${r.key}`} label={t.qty} inputMode="decimal" value={r.quantity} onChange={(v) => setRow(r.key, { quantity: v })} error={itemError(filtered.indexOf(r), 'quantity')} />
                            <SelectField id={`u-${r.key}`} label={t.unit} options={unitOptions} value={r.unit} onChange={(v) => setRow(r.key, { unit: v ?? 'nos' })} />
                            <TextField id={`r-${r.key}`} label={t.rate} inputMode="decimal" value={r.rate} onChange={(v) => setRow(r.key, { rate: v })} error={itemError(filtered.indexOf(r), 'rate')} />
                            <TextField id={`dc-${r.key}`} label={t.discount} inputMode="decimal" value={r.discountPercent} onChange={(v) => setRow(r.key, { discountPercent: v })} error={itemError(filtered.indexOf(r), 'discountPercent')} />
                            <SelectField id={`g-${r.key}`} label={t.gst} options={gstOptions} value={r.gstRate} onChange={(v) => setRow(r.key, { gstRate: v ?? '18' })} />
                            <TextField id={`h-${r.key}`} label={t.hsn} value={r.hsnSac} onChange={(v) => setRow(r.key, { hsnSac: v })} />
                          </div>
                          <div className="quote-item-foot">
                            <span className="quote-item-amount">{`${t.amount}: ${inr2(lineAmount(toItem(r)))}`}</span>
                            {editable && (
                              <Button appearance="subtle" spacing="compact" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                                {t.removeItem}
                              </Button>
                            )}
                          </div>
                        </li>
                      ),
                    )}
                  </ul>
                  {editable && (
                    <div>
                      <Button onClick={() => addItem(section)}>{t.addItem}</Button>
                    </div>
                  )}
                </div>
              </Panel>
            ))}

            {editable && (
              <Panel title={t.addSection}>
                {unusedRooms.length > 0 && <p className="muted">{t.roomSuggestions}</p>}
                <div className="room-suggestions">
                  {unusedRooms.map((room) => (
                    <button key={room.name} type="button" className="stage-tab" onClick={() => addItem(room.name)}>
                      {room.name}
                    </button>
                  ))}
                  {labels.visits.roomSuggestions
                    .filter((name) => !sections.includes(name) && !unusedRooms.some((r) => r.name === name))
                    .map((name) => (
                      <button key={name} type="button" className="stage-tab" onClick={() => addItem(name)}>
                        {name}
                      </button>
                    ))}
                  {!sections.includes('') && (
                    <button type="button" className="stage-tab" onClick={() => addItem('')}>
                      {t.unsectioned}
                    </button>
                  )}
                </div>
              </Panel>
            )}

            <Panel title={t.total}>
              <dl className="details quote-totals">
                <dt>{t.subtotal}</dt>
                <dd>{inr2(totals.subtotal)}</dd>
                {totals.discountTotal > 0 && (
                  <>
                    <dt>{t.discountTotal}</dt>
                    <dd>{`− ${inr2(totals.discountTotal)}`}</dd>
                  </>
                )}
                <dt>{t.taxable}</dt>
                <dd>{inr2(totals.taxable)}</dd>
                {totals.interState ? (
                  <>
                    <dt>{t.igst}</dt>
                    <dd>{inr2(totals.igst)}</dd>
                  </>
                ) : (
                  <>
                    <dt>{t.cgst}</dt>
                    <dd>{inr2(totals.cgst)}</dd>
                    <dt>{t.sgst}</dt>
                    <dd>{inr2(totals.sgst)}</dd>
                  </>
                )}
                <dt>{t.roundOff}</dt>
                <dd>{inr2(totals.roundOff)}</dd>
                <dt className="quote-grand">{t.total}</dt>
                <dd className="quote-grand">{inr2(totals.total)}</dd>
              </dl>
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
                  if (!window.confirm(`${t.deleteDraft}?`)) return;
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
                  <span className="followup-name">{`${quoteNumber(q.number, v.version)}${v.id === q.id ? ' (this one)' : ''}`}</span>
                  <span className="followup-when">{`${t.status[v.status]} · ${inr2(v.total)}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="muted">{`${t.quoteDate} ${formatDate(q.quoteDate)}`}</p>
    </>
  );
}
