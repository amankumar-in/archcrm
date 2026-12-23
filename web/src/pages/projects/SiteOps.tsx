// A project's Materials and Labour tabs (Powerplay's site app): ask the office for material, approve and order it, see
// what is on site, and mark daily labour attendance. All of it hangs off the project, so costs reach its margin.
import { WhenField } from '../../components/WhenField';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Panel, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, openUnsaved } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { quantityOf, units } from '../../lib/quote-math';
import { ProjectSelect, VendorSelect } from '../purchase/pickers';
import { unitLabel, useWarehouses, type Warehouse, type WarehouseRow } from '../purchase/StockPage';

const t = labels.siteOps;
const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const num = (v: string) => Number(v.replace(/[^0-9.-]/g, '')) || 0;

interface MaterialRequest {
  id: string;
  number: number;
  status: 'requested' | 'approved' | 'ordered' | 'issued' | 'rejected';
  neededBy: string | null;
  items: Array<{ description: string; unit: string; quantity: number; sent?: number }>;
  note: string | null;
  rejectReason: string | null;
  purchaseOrderId: string | null;
  byName: string | null;
}
interface StockRow {
  material: string;
  unit: string;
  received: number;
  movedIn: number;
  used: number;
  movedOut: number;
  inStock: number;
}
interface Attendance {
  id: string;
  date: string;
  trade: string;
  contractorId: string | null;
  contractorName: string | null;
  workers: number;
  halfDays: number;
  overtimeHours: number;
  dailyRate: number | null;
  amount: number | null;
  note: string | null;
}

/** What the day's report counted on site, as attendance names the same trades. */
type Crew = Array<{ trade: string; count: number }>;
const tradeKey = (trade: string) => ({ 'tile layer': 'tiler', polish: 'polisher', 'false ceiling': 'false_ceiling' } as Record<string, string>)[trade.toLowerCase()] ?? trade.toLowerCase();

const unitOptions = units.map((u) => ({ key: u.key, label: u.label }));
const mrNumber = (n: number) => `MR-${String(n).padStart(4, '0')}`;

export function MaterialsTab({ projectId, projectName }: { projectId: string; projectName: string }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canEdit = can('projects.edit');
  const canSend = can('purchase.edit');
  const warehouses = (useWarehouses(can('purchase.view')).data?.locations ?? []).filter((w) => !w.closedAt);
  const [sending, setSending] = useState<MaterialRequest | null>(null);
  const canBuy = can('purchase.create') && can('costs.view');
  const requests = useQuery({ queryKey: ['material-requests', projectId], queryFn: () => api<{ requests: MaterialRequest[] }>(`/api/material-requests?projectId=${projectId}`) });
  const stock = useQuery({ queryKey: ['site-stock', projectId], queryFn: () => api<{ stock: StockRow[] }>(`/api/projects/${projectId}/stock`) });
  const [asking, setAsking] = useState(false);
  const [recording, setRecording] = useState<StockRow | 'new' | null>(null);
  const [rejecting, setRejecting] = useState<MaterialRequest | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['material-requests', projectId] }), queryClient.invalidateQueries({ queryKey: ['site-stock', projectId] }), queryClient.invalidateQueries({ queryKey: ['warehouses'] })]);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <div className="stack">
      <ErrorNotice error={error ?? requests.error ?? stock.error} />
      <Panel title={t.requests} actions={canEdit && <Button onClick={() => setAsking(true)}>{t.ask}</Button>}>
        {(requests.data?.requests ?? []).length === 0 ? (
          <p className="muted">{t.noRequests}</p>
        ) : (
          <ul className="site-list">
            {(requests.data?.requests ?? []).map((r) => (
              <li key={r.id} className="site-list-item">
                <span className="site-list-head">
                  <strong>{mrNumber(r.number)}</strong>
                  <Lozenge appearance={r.status === 'ordered' || r.status === 'issued' ? 'success' : r.status === 'approved' ? 'inprogress' : r.status === 'rejected' ? 'removed' : 'default'}>{t.status[r.status]}</Lozenge>
                  {r.neededBy && <span className="muted">{`${t.colNeeded} ${formatDate(r.neededBy)}`}</span>}
                </span>
                <span>{r.items.map((i) => `${i.description} × ${quantityOf(i.quantity, i.unit)}${i.sent ? ` (${labels.stock.sentSoFar(i.sent, unitLabel(i.unit))})` : ''}`).join(', ')}</span>
                {(r.byName || r.rejectReason) && <span className="muted">{[r.byName, r.rejectReason].filter(Boolean).join(' · ')}</span>}
                <span className="quick-actions">
                  {canBuy && r.status === 'requested' && (
                    <>
                      <Button spacing="compact" onClick={() => void act(() => api(`/api/material-requests/${r.id}`, { method: 'PATCH', json: { action: 'approve' } }))}>
                        {t.approve}
                      </Button>
                      <Button spacing="compact" onClick={() => setRejecting(r)}>
                        {t.reject}
                      </Button>
                    </>
                  )}
                  {canSend && r.status === 'approved' && warehouses.some((w) => w.materials > 0) && (
                    <Button spacing="compact" onClick={() => setSending(r)}>
                      {labels.stock.issue}
                    </Button>
                  )}
                  {canBuy && r.status === 'approved' && (
                    <Button
                      spacing="compact"
                      appearance="primary"
                      onClick={() =>
                        void act(async () => {
                          navigate(`/app/purchase/${await openUnsaved('purchase-orders', '/api/purchase-orders', { fromRequest: r.id })}`);
                        })
                      }
                    >
                      {t.order}
                    </Button>
                  )}
                  {r.purchaseOrderId && (
                    <Button spacing="compact" onClick={() => navigate(`/app/purchase/${r.purchaseOrderId}`)}>
                      {t.openOrder}
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={t.stock} actions={canEdit && <Button onClick={() => setRecording('new')}>{t.record}</Button>}>
        {(stock.data?.stock ?? []).length === 0 ? (
          <p className="muted">{t.noStock}</p>
        ) : (
          <ul className="site-list">
            {(stock.data?.stock ?? []).map((x) => (
              <li key={`${x.material}|${x.unit}`} className="site-list-item">
                <span className="site-list-head">
                  {canEdit ? <button type="button" className="link-button" onClick={() => setRecording(x)}>{x.material}</button> : <strong>{x.material}</strong>}
                  <strong>{t.onSite(x.inStock, unitLabel(x.unit))}</strong>
                </span>
                <span className="muted">{t.stockLine(x.received, x.used, x.movedIn, x.movedOut, unitLabel(x.unit))}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {asking && <AskPanel projectId={projectId} onClose={() => setAsking(false)} onSaved={refresh} />}
      {recording && <RecordModal projectId={projectId} projectName={projectName} stock={stock.data?.stock ?? []} row={recording === 'new' ? null : recording} warehouses={warehouses} onClose={() => setRecording(null)} onSaved={refresh} />}
      {sending && <IssueModal request={sending} warehouses={warehouses.filter((w) => w.materials > 0)} onClose={() => setSending(null)} onSaved={refresh} />}
      {rejecting && <RejectModal request={rejecting} onClose={() => setRejecting(null)} onSaved={refresh} />}
    </div>
  );
}

export function AskPanel({ projectId: on, onClose, onSaved }: { /** Asked from a job; from the Purchase list the job is chosen here. */ projectId?: string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(null);
  const projectId = on ?? picked?.id;
  const [neededBy, setNeededBy] = useState('');
  const [items, setItems] = useState([{ description: '', unit: 'nos', quantity: '' }]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const patch = (i: number, p: Partial<(typeof items)[number]>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/material-requests', { method: 'POST', json: { projectId, neededBy: neededBy || null, note: note || null, items: items.filter((x) => x.description.trim()).map((x) => ({ description: x.description, unit: x.unit || 'nos', quantity: num(x.quantity) })) } });
      await onSaved();
      toast(t.sent, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <CreatePanel title={t.askTitle} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          {!on && <ProjectSelect id="mr-project" label={labels.purchase.project} value={picked} onChange={setPicked} />}
          <WhenField id="mr-needed" label={t.neededBy} timeOptional value={neededBy} onChange={setNeededBy} />
          {items.map((x, i) => (
            <fieldset key={i} className="fieldset">
              <TextField id={`mr-item-${i}`} label={t.item} value={x.description} onChange={(description) => patch(i, { description })} />
              <div className="mr-qty-row">
                <TextField id={`mr-qty-${i}`} label={t.qty} inputMode="decimal" value={x.quantity} onChange={(quantity) => patch(i, { quantity })} />
                <SelectField id={`mr-unit-${i}`} label={t.unit} options={unitOptions} value={x.unit} onChange={(unit) => patch(i, { unit: unit ?? 'nos' })} />
              </div>
              {items.length > 1 && (
                <span>
                  <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.removeItem(i + 1)} onClick={() => setItems(items.filter((_, j) => j !== i))} />
                </span>
              )}
            </fieldset>
          ))}
          <span>
            <Button iconBefore={AddIcon} onClick={() => setItems([...items, { description: '', unit: 'nos', quantity: '' }])}>
              {t.addItem}
            </Button>
          </span>
          <TextAreaField id="mr-note" label={t.note} value={note} onChange={setNote} />
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={onClose}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" type="submit" isLoading={busy} isDisabled={!projectId || !items.some((x) => x.description.trim() && num(x.quantity) > 0)}>
              {t.send}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}

function RejectModal({ request, onClose, onSaved }: { request: MaterialRequest; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{`${t.rejectTitle} ${mrNumber(request.number)}`}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextAreaField id="mr-reject" label={t.rejectReason} value={reason} onChange={setReason} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="danger"
          isDisabled={!reason.trim()}
          onClick={async () => {
            try {
              await api(`/api/material-requests/${request.id}`, { method: 'PATCH', json: { action: 'reject', reason } });
              await onSaved();
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {t.reject}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function RecordModal({ projectId, projectName, stock, row, warehouses, onClose, onSaved }: { projectId: string; projectName: string; stock: StockRow[]; row: StockRow | null; warehouses: Warehouse[]; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [to, setTo] = useState('site');
  const [kind, setKind] = useState('used');
  const [material, setMaterial] = useState(row?.material ?? stock[0]?.material ?? '');
  const [unit, setUnit] = useState(row?.unit ?? stock[0]?.unit ?? 'nos');
  const [qty, setQty] = useState('');
  const [other, setOther] = useState<{ id: string; label: string } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const known = stock.find((s) => s.material === material);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{`${t.recordTitle}: ${projectName}`}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="stk-kind" label={t.kind} options={Object.entries(t.kinds).map(([key, label]) => ({ key, label }))} value={kind} onChange={(v) => setKind(v ?? 'used')} />
          {kind === 'opening' || !stock.length ? (
            <>
              <TextField id="stk-mat" label={t.item} value={material} onChange={setMaterial} />
              <SelectField id="stk-unit" label={t.unit} options={unitOptions} value={unit} onChange={(u) => setUnit(u ?? 'nos')} />
            </>
          ) : (
            <SelectField
              id="stk-mat"
              label={t.item}
              options={stock.map((s) => ({ key: s.material, label: `${s.material} (${quantityOf(s.inStock, s.unit)})` }))}
              value={material}
              onChange={(v) => {
                setMaterial(v ?? '');
                setUnit(stock.find((s) => s.material === v)?.unit ?? 'nos');
              }}
            />
          )}
          <TextField id="stk-qty" label={known ? `${t.qty} (${unitLabel(known.unit)})` : t.qty} inputMode="decimal" value={qty} onChange={setQty} hint={kind === 'adjust' ? t.adjustHint : undefined} />
          {kind === 'transfer_out' && warehouses.length > 0 && <SelectField id="stk-to" label={t.otherSite} options={[{ key: 'site', label: labels.stock.aSite }, ...warehouses.map((w) => ({ key: w.id, label: w.name }))]} value={to} onChange={(k) => setTo(k ?? 'site')} />}
          {kind === 'transfer_out' && to === 'site' && <ProjectSelect id="stk-other" label={warehouses.length ? labels.stock.site : t.otherSite} value={other} onChange={setOther} />}
          <TextAreaField id="stk-note" label={t.note} value={note} onChange={setNote} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!material.trim() || !num(qty) || (kind === 'transfer_out' && to === 'site' && !other)}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/projects/${projectId}/stock`, { method: 'POST', json: { kind, material, unit, quantity: num(qty), otherProjectId: kind === 'transfer_out' && to === 'site' ? (other?.id ?? null) : null, otherLocationId: kind === 'transfer_out' && to !== 'site' ? to : null, note: note || null } });
              await onSaved();
              toast(t.recorded, { kind: 'success' });
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Meets an approved request from a warehouse: each item is matched to what is there, in the same unit. */
function IssueModal({ request, warehouses, onClose, onSaved }: { request: MaterialRequest; warehouses: Warehouse[]; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const s = labels.stock;
  const [from, setFrom] = useState(warehouses[0]!.id);
  const [picks, setPicks] = useState<Record<number, { material?: string; quantity?: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['warehouses', from], queryFn: () => api<{ stock: WarehouseRow[] }>(`/api/stock/locations/${from}`) });
  const lines = request.items
    .map((item, index) => ({ item, index, left: Math.round((item.quantity - (item.sent ?? 0)) * 1000) / 1000 }))
    .filter((x) => x.left > 0)
    .map((x) => {
      const choices = (q.data?.stock ?? []).filter((y) => y.unit === x.item.unit && y.inStock > 0);
      // Same name first; otherwise nothing is chosen, so the wrong material is never sent by default.
      const material = picks[x.index]?.material ?? choices.find((y) => y.material.toLowerCase() === x.item.description.trim().toLowerCase())?.material ?? '';
      const have = choices.find((y) => y.material === material)?.inStock ?? 0;
      return { ...x, choices, material, quantity: picks[x.index]?.quantity ?? String(Math.min(x.left, have || x.left)) };
    });
  const send = lines.filter((x) => x.material && num(x.quantity) > 0);
  const patch = (i: number, p: { material?: string; quantity?: string }) => setPicks({ ...picks, [i]: { ...picks[i], ...p } });
  return (
    <ModalDialog onClose={onClose} width="medium" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{s.issueTitle(mrNumber(request.number))}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error ?? q.error} />
          <SelectField id="is-from" label={s.issueFrom} options={warehouses.map((w) => ({ key: w.id, label: w.name }))} value={from} onChange={(k) => { setFrom(k ?? from); setPicks({}); }} />
          {lines.map((x) => (
            <div key={x.index} className="form-grid form-grid-pair">
              <SelectField id={`is-item-${x.index}`} label={s.issueItem(x.item.description)} options={[{ key: '', label: s.issueNone }, ...x.choices.map((y) => ({ key: y.material, label: `${y.material} (${y.inStock} ${unitLabel(y.unit)})` }))]} value={x.material} onChange={(m) => patch(x.index, { material: m ?? '', quantity: undefined })} hint={q.data && !x.choices.length ? s.issueNoMatch(unitLabel(x.item.unit)) : undefined} />
              {x.material && <TextField id={`is-qty-${x.index}`} label={s.issueQty(quantityOf(x.left, x.item.unit))} inputMode="decimal" value={x.quantity} onChange={(quantity) => patch(x.index, { quantity })} />}
            </div>
          ))}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!send.length}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/material-requests/${request.id}/issue`, { method: 'POST', quiet: true, json: { locationId: from, items: send.map((x) => ({ index: x.index, material: x.material, quantity: num(x.quantity) })) } });
              await onSaved();
              toast(s.issued, { kind: 'success' });
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {s.issue}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function LabourTab({ projectId, reports }: { projectId: string; reports: Array<{ reportDate: string; manpower: Crew }> }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const canEdit = can('projects.edit');
  const seeCosts = can('costs.view');
  const q = useQuery({
    queryKey: ['labour', projectId],
    queryFn: () => api<{ trades: string[]; attendance: Attendance[]; manDays: number; total: number | null; contractors: Array<{ id: string | null; name: string; manDays: number; amount: number | null }> }>(`/api/projects/${projectId}/labour`),
  });
  const [marking, setMarking] = useState<Attendance | 'new' | null>(null);
  const [confirm, confirmUi] = useConfirm();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['labour', projectId] });
  const d = q.data;
  return (
    <div className="stack">
      <ErrorNotice error={q.error} />
      <Panel title={t.labour} actions={canEdit && <Button iconBefore={AddIcon} onClick={() => setMarking('new')}>{t.mark}</Button>}>
        {d && d.attendance.length > 0 && (
          <div className="kpi-strip">
            <div className="kpi">
              <span className="kpi-label">{t.manDays}</span>
              <span className="kpi-value">{d.manDays}</span>
            </div>
            {d.total != null && (
              <div className="kpi">
                <span className="kpi-label">{t.wages}</span>
                <span className="kpi-value">{inr2(d.total)}</span>
              </div>
            )}
            {d.contractors.map((c) => (
              <div key={c.id ?? 'own'} className="kpi">
                <span className="kpi-label">{c.id ? c.name : t.ownWorkers}</span>
                <span className="kpi-value">{c.amount != null ? `${c.manDays} · ${inr2(c.amount)}` : c.manDays}</span>
              </div>
            ))}
          </div>
        )}
        {(d?.attendance ?? []).length === 0 ? (
          <p className="muted">{t.noLabour}</p>
        ) : (
          <div className="rate-matrix-wrap">
            <table className="budget-table">
              <thead>
                <tr>
                  <th scope="col">{t.colDate}</th>
                  <th scope="col" className="num">{t.colWorkers}</th>
                  {seeCosts && <th scope="col" className="num">{t.colAmount}</th>}
                  {canEdit && (
                    <th scope="col">
                      <span className="visually-hidden">{t.actions}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {(d?.attendance ?? []).map((a) => (
                  <tr key={a.id}>
                    <th scope="row">
                      {canEdit ? <button type="button" className="link-button" onClick={() => setMarking(a)}>{formatDate(a.date)}</button> : formatDate(a.date)}
                      <span className="cell-sub">{`${t.trades[a.trade] ?? a.trade}, ${a.contractorName ?? t.ownWorkers}`}</span>
                      {a.note && <span className="cell-sub">{a.note}</span>}
                    </th>
                    <td className="num">{[a.workers, a.halfDays ? `+ ${a.halfDays} ½` : null, a.overtimeHours ? `+ ${a.overtimeHours} h` : null].filter(Boolean).join(' ')}</td>
                    {seeCosts && <td className="num">{a.amount != null ? inr2(a.amount) : '—'}</td>}
                    {canEdit && (
                      <td>
                        <IconButton
                          appearance="subtle"
                          spacing="compact"
                          icon={DeleteIcon}
                          label={t.removeEntry}
                          onClick={async () => {
                            if (!(await confirm({ title: `${t.removeEntry}?`, action: t.removeEntry, danger: true }))) return;
                            await api(`/api/projects/${projectId}/labour/${a.id}`, { method: 'DELETE' });
                            await refresh();
                          }}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {confirmUi}
      {marking && d && <AttendancePanel projectId={projectId} trades={d.trades} reports={reports} marked={d.attendance} entry={marking === 'new' ? null : marking} seeCosts={seeCosts} onClose={() => setMarking(null)} onSaved={refresh} />}
    </div>
  );
}

function AttendancePanel({ projectId, trades, reports, marked, entry, seeCosts, onClose, onSaved }: { projectId: string; trades: string[]; reports: Array<{ reportDate: string; manpower: Crew }>; marked: Attendance[]; entry: Attendance | null; seeCosts: boolean; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [v, setV] = useState({
    date: entry?.date ?? istToday(),
    trade: entry?.trade ?? 'carpenter',
    contractor: entry?.contractorId ? { id: entry.contractorId, label: entry.contractorName ?? '' } : null,
    workers: entry ? String(entry.workers) : '',
    halfDays: entry ? String(entry.halfDays) : '',
    overtime: entry ? String(entry.overtimeHours) : '',
    rate: entry?.dailyRate != null ? String(entry.dailyRate) : '',
    note: entry?.note ?? '',
  });
  // Counts already typed into the day's report fill in with a press, not typed again.
  const counted = entry ? [] : (reports.find((r) => r.reportDate === v.date)?.manpower ?? []).map((m) => ({ ...m, key: tradeKey(m.trade) })).filter((m) => trades.includes(m.key) && !marked.some((a) => a.date === v.date && a.trade === m.key));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const json = { date: v.date, trade: v.trade, contractorId: v.contractor?.id ?? null, workers: Math.round(num(v.workers)), halfDays: Math.round(num(v.halfDays)), overtimeHours: num(v.overtime), dailyRate: num(v.rate), note: v.note || null };
      if (entry) await api(`/api/projects/${projectId}/labour/${entry.id}`, { method: 'PUT', json });
      else await api(`/api/projects/${projectId}/labour`, { method: 'POST', json });
      await onSaved();
      toast(t.saved, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <CreatePanel title={t.markTitle} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          {counted.length > 0 && (
            <div className="quick-actions">
              <span className="muted">{t.fromReport}</span>
              {counted.map((m) => (
                <button key={m.key} type="button" className="lk" onClick={() => setV({ ...v, trade: m.key, workers: String(m.count) })}>{`${m.trade} × ${m.count}`}</button>
              ))}
            </div>
          )}
          <div className="g2 create-row">
            <TextField id="lab-date" label={t.date} type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
            <SelectField id="lab-trade" label={t.trade} options={trades.map((k) => ({ key: k, label: t.trades[k] ?? k }))} value={v.trade} onChange={(trade) => setV({ ...v, trade: trade ?? 'carpenter' })} />
          </div>
          <VendorSelect id="lab-contractor" label={t.contractor} hint={t.contractorHint} value={v.contractor} onChange={(c) => setV({ ...v, contractor: c ? { id: c.id, label: c.label } : null })} />
          <div className="g2 create-row">
            <TextField id="lab-workers" label={t.workers} inputMode="numeric" value={v.workers} onChange={(workers) => setV({ ...v, workers })} />
            <TextField id="lab-half" label={t.halfDays} inputMode="numeric" value={v.halfDays} onChange={(halfDays) => setV({ ...v, halfDays })} />
            <TextField id="lab-ot" label={t.overtime} inputMode="decimal" value={v.overtime} onChange={(overtime) => setV({ ...v, overtime })} />
            {seeCosts && <MoneyField id="lab-rate" label={t.rate} hint={t.rateHint} value={v.rate} onChange={(rate) => setV({ ...v, rate })} />}
          </div>
          <TextField id="lab-names" label={t.names} value={v.note} onChange={(note) => setV({ ...v, note })} />
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={onClose}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" type="submit" isLoading={busy} isDisabled={!num(v.workers) && !num(v.halfDays)}>
              {t.save}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
