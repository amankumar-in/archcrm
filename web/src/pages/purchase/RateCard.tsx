// A vendor's rate card (Zoho's purchase price list, a rate contract): rates agreed for a period, typed one at a time or
// pasted from Excel. Purchase orders to this vendor pick them up, and warn when a line is priced above what was agreed.
import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { DataTable } from '../../components/DataTable';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { parseRates } from '../../lib/rate-paste';
import { units } from '../../lib/quote-math';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { nowIst, num } from './pickers';

const t = labels.rateCard;
const unitOptions = units.map((u) => ({ key: u.key, label: u.label }));
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

interface Rate { id: string; description: string; hsnSac: string | null; unit: string; rate: number; gstRate: number; minQty: number | null; validFrom: string; validTo: string | null; note: string | null; state: 'current' | 'later' | 'ended' }

export function RateCard({ vendorId }: { vendorId: string }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const canEdit = can('purchase.edit');
  const [editing, setEditing] = useState<Rate | 'new' | null>(null);
  const [pasting, setPasting] = useState(false);
  const q = useQuery({ queryKey: ['vendor-rates', vendorId], queryFn: () => api<{ rates: Rate[] }>(`/api/vendors/${vendorId}/rates`) });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['vendor-rates', vendorId] }), queryClient.invalidateQueries({ queryKey: ['purchase-rates'] })]);
  return (
    <Panel
      title={t.title}
      actions={
        canEdit && (
          <span className="quick-actions">
            <Button onClick={() => setPasting(true)}>{t.paste}</Button>
            <Button appearance="primary" onClick={() => setEditing('new')}>{t.add}</Button>
          </span>
        )
      }
    >
      <p className="muted">{t.intro}</p>
      <ErrorNotice error={q.error} />
      {q.isPending ? (
        <Loading />
      ) : (
        <DataTable
          id="vendor-rate-card"
          noun={t.count}
          rows={q.data?.rates ?? []}
          rowKey={(r) => r.id}
          onRowClick={canEdit ? (r) => setEditing(r) : undefined}
          exportName="rate-card"
          empty={<EmptyState header={t.empty} description={t.emptyBody} />}
          columns={[
            { key: 'material', label: labels.siteOps.colMaterial, fixed: true, value: (r) => r.description, render: (r) => <span className="cell-stack"><span className="strong">{r.description}</span>{r.minQty !== null && <span className="cell-sub">{t.fromQty(r.minQty, unitLabel(r.unit))}</span>}</span> },
            { key: 'rate', label: t.rate, align: 'end', value: (r) => r.rate, filter: 'number', render: (r) => labels.pay.rates.perUnit(inr2(r.rate), unitLabel(r.unit)) },
            { key: 'gst', label: labels.quotes.gst, align: 'end', value: (r) => r.gstRate, filter: 'number', render: (r) => `${r.gstRate}%` },
            { key: 'valid', label: t.valid, value: (r) => r.validFrom, filter: 'date', render: (r) => (r.validTo ? t.between(formatDate(r.validFrom), formatDate(r.validTo)) : t.since(formatDate(r.validFrom))) },
            { key: 'state', label: labels.pay.colStatus, value: (r) => t.states[r.state], render: (r) => <Lozenge appearance={r.state === 'current' ? 'success' : r.state === 'later' ? 'inprogress' : 'default'}>{t.states[r.state]}</Lozenge> },
            { secondary: true, hidden: true, key: 'note', label: labels.siteOps.note, value: (r) => r.note, render: (r) => r.note ?? '—' },
          ]}
        />
      )}
      {editing && <RateModal vendorId={vendorId} rate={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={refresh} />}
      {pasting && <PasteModal vendorId={vendorId} onClose={() => setPasting(false)} onDone={refresh} />}
    </Panel>
  );
}

function RateModal({ vendorId, rate, onClose, onDone }: { vendorId: string; rate: Rate | null; onClose: () => void; onDone: () => Promise<unknown> }) {
  const { workspace } = useSession();
  const [askConfirm, confirmDialog] = useConfirm();
  const [v, setV] = useState({ description: rate?.description ?? '', hsnSac: rate?.hsnSac ?? '', unit: rate?.unit ?? 'nos', rate: rate ? String(rate.rate) : '', gstRate: String(rate?.gstRate ?? 18), minQty: rate?.minQty ? String(rate.minQty) : '', validFrom: rate?.validFrom ?? nowIst(), validTo: rate?.validTo ?? '', note: rate?.note ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const gst = [...new Set([0, ...(workspace?.gstRates ?? [5, 18, 40]), Number(v.gstRate)])].sort((a, b) => a - b);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{rate ? t.edit : t.add}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="vr-item" label={labels.siteOps.item} required value={v.description} onChange={(description) => setV({ ...v, description })} hint={t.itemHint} />
          <div className="form-grid form-grid-pair">
            <MoneyField id="vr-rate" label={t.rateLabel} required value={v.rate} onChange={(r) => setV({ ...v, rate: r })} />
            <SelectField id="vr-unit" label={labels.siteOps.unit} options={unitOptions} value={v.unit} onChange={(unit) => setV({ ...v, unit: unit ?? 'nos' })} />
            <SelectField id="vr-gst" label={labels.quotes.gst} options={gst.map((g) => ({ key: String(g), label: `${g}%` }))} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '18' })} />
            <TextField id="vr-hsn" label={labels.quotes.hsn} inputMode="numeric" value={v.hsnSac} onChange={(h) => setV({ ...v, hsnSac: h.replace(/\D/g, '').slice(0, 8) })} />
            <TextField id="vr-from" label={t.from} type="date" value={v.validFrom} onChange={(validFrom) => setV({ ...v, validFrom })} />
            <TextField id="vr-to" label={t.to} type="date" value={v.validTo} onChange={(validTo) => setV({ ...v, validTo })} />
            <TextField id="vr-min" label={t.minQty} inputMode="decimal" value={v.minQty} onChange={(minQty) => setV({ ...v, minQty })} hint={t.minQtyHint} />
          </div>
          <TextAreaField id="vr-note" label={labels.siteOps.note} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        {rate && (
          <Button
            appearance="subtle"
            onClick={async () => {
              if (!(await askConfirm({ title: t.removeTitle, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
              await api(`/api/vendor-rates/${rate.id}`, { method: 'DELETE' });
              await onDone();
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const json = { description: v.description, hsnSac: v.hsnSac || null, unit: v.unit, rate: num(v.rate), gstRate: Number(v.gstRate), minQty: v.minQty.trim() ? num(v.minQty) : null, validFrom: v.validFrom || nowIst(), validTo: v.validTo || null, note: v.note || null };
              if (rate) await api(`/api/vendor-rates/${rate.id}`, { method: 'PUT', json });
              else await api(`/api/vendors/${vendorId}/rates`, { method: 'POST', json: { rates: [json] } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
      {confirmDialog}
    </ModalDialog>
  );
}

function PasteModal({ vendorId, onClose, onDone }: { vendorId: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [from, setFrom] = useState(nowIst());
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { rates, skipped, unread } = useMemo(() => parseRates(text), [text]);
  return (
    <ModalDialog onClose={onClose} width="large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.paste}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextAreaField id="vr-paste" label={t.pasteLabel} value={text} onChange={setText} rows={6} hint={t.pasteHint} />
          <div className="form-grid form-grid-pair">
            <TextField id="vp-from" label={t.from} type="date" value={from} onChange={setFrom} />
            <TextField id="vp-to" label={t.to} type="date" value={to} onChange={setTo} />
          </div>
          {rates.length > 0 && (
            <div className="rate-matrix-wrap">
              <table className="budget-table">
                <thead>
                  <tr>
                    <th scope="col">{labels.siteOps.colMaterial}</th>
                    <th scope="col">{labels.siteOps.unit}</th>
                    <th scope="col" className="num">{t.rate}</th>
                    <th scope="col" className="num">{labels.quotes.gst}</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r, i) => (
                    <tr key={i}>
                      <td>{r.description}</td>
                      <td>{unitLabel(r.unit)}</td>
                      <td className="num">{inr2(r.rate)}</td>
                      <td className="num">{`${r.gstRate}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {unread.length > 0 && (
            <ul className="plain-list text-warning">
              {unread.slice(0, 20).map((u, i) => <li key={i}>{t.unread(u.item, u.said, u.used)}</li>)}
              {unread.length > 20 && <li>{t.unreadMore(unread.length - 20)}</li>}
            </ul>
          )}
          {skipped.length > 0 && <p className="text-warning">{t.skipped(skipped.length, skipped.slice(0, 3).join('; '))}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!rates.length}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/vendors/${vendorId}/rates`, { method: 'POST', json: { rates: rates.map((r) => ({ ...r, validFrom: from || nowIst(), validTo: to || null })) } });
              await onDone();
              toast(t.added(rates.length), { kind: 'success' });
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.addMany(rates.length)}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
