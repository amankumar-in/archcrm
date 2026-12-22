import { BranchField } from '../../components/Branch';
// Warehouses (Zoho Inventory's Locations): what the firm keeps outside its sites, what is low, what is on the way, and
// every movement in and out. Material goes to a site, another warehouse, or is used up; a site can send it back.
import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { DataTable } from '../../components/DataTable';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { MoreActions } from '../../components/Record';
import { toast } from '../../components/Toast';
import { ViewPicker } from '../../components/ViewPicker';
import { api } from '../../lib/api';
import { formatDate} from '../../lib/leads';
import { poNumber } from '../../lib/purchase';
import { units } from '../../lib/quote-math';
import { inr2 } from '../../lib/quotations';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { PhoneRows, PurchaseHead } from './parts';
import { useIsMobile } from '../../shell/use-is-mobile';
import { num, ProjectSelect } from './pickers';

const t = labels.stock;
export const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const unitOptions = units.map((u) => ({ key: u.key, label: u.label }));

export interface Warehouse { branchId?: string | null; id: string; name: string; address: string | null; keeperId: string | null; keeperName: string | null; closedAt: string | null; materials: number; low: number; value: number | null }
export interface WarehouseRow { material: string; unit: string; inStock: number; received: number; movedIn: number; used: number; movedOut: number; minimum: number | null; low: boolean; rate: number | null; value: number | null }
export interface StockMove { id: string; date: string; material: string; unit: string; quantity: number; kind: string; otherName: string | null; note: string | null; byName: string | null; charge: number | null }
interface Detail { location: Warehouse; stock: WarehouseRow[]; moves: StockMove[]; incoming: Array<{ id: string; number: number; vendorName: string; expectedDate: string | null }> }

export const useWarehouses = (enabled = true) => useQuery({ queryKey: ['warehouses'], queryFn: () => api<{ locations: Warehouse[] }>('/api/stock/locations'), enabled });

export function StockPage() {
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [askConfirm, confirmDialog] = useConfirm();
  const office = can('purchase.edit') && can('costs.view');
  const list = useWarehouses();
  const all = list.data?.locations ?? [];
  const place = all.find((l) => l.id === params.get('place')) ?? all.find((l) => !l.closedAt) ?? all[0];
  const q = useQuery({ queryKey: ['warehouses', place?.id], queryFn: () => api<Detail>(`/api/stock/locations/${place!.id}`), enabled: Boolean(place) });
  const [editing, setEditing] = useState<Warehouse | 'new' | null>(null);
  const [moving, setMoving] = useState<{ row: WarehouseRow | null; kind: string } | null>(null);
  const [minimum, setMinimum] = useState<WarehouseRow | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['warehouses'] }), queryClient.invalidateQueries({ queryKey: ['site-stock'] })]);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const low = (q.data?.stock ?? []).filter((s) => s.low);
  const orderLow = () =>
    act(async () => {
      const res = await api<{ order: { id: string } }>('/api/purchase-orders', { method: 'POST', json: { locationId: place!.id, items: low.map((s) => ({ description: s.material, unit: s.unit, quantity: Math.ceil((s.minimum! - s.inStock) * 1000) / 1000 })) } });
      navigate(`/app/purchase/${res.order.id}`);
    });
  const canMove = can('purchase.edit') && place && !place.closedAt;
  const isMobile = useIsMobile();
  const picker = all.length > 1 && place ? <ViewPicker label={t.title} views={all.map((l) => ({ key: l.id, label: l.closedAt ? `${l.name} (${t.closed})` : l.name }))} active={place.id} onChange={(k) => setParams({ place: k })} /> : undefined;
  return (
    <>
      <PurchaseHead
        area="stock"
        actions={
          <>
            {office && <Button onClick={() => setEditing('new')}>{t.add}</Button>}
            {canMove && <Button appearance="primary" onClick={() => setMoving({ row: null, kind: q.data?.stock.length ? 'transfer_out' : 'opening' })}>{t.move}</Button>}
          </>
        }
      />
      <ErrorNotice error={error ?? list.error ?? q.error} />
      {list.isPending ? (
        <Loading />
      ) : !place ? (
        <div className="list-panel">
          <EmptyState header={t.none} description={office ? t.noneBody : t.noneAsk} primaryAction={office ? <Button appearance="primary" onClick={() => setEditing('new')}>{t.add}</Button> : undefined} />
        </div>
      ) : (
        <div className="stack">
          <Panel
            title={place.name}
            actions={
              office && (
                <MoreActions
                  label={labels.pay.more}
                  items={[
                    { label: labels.common.edit, onClick: () => setEditing(place) },
                    place.closedAt
                      ? { label: t.reopen, onClick: () => void act(() => api(`/api/stock/locations/${place.id}`, { method: 'PATCH', json: { closed: false } })) }
                      : {
                          label: t.close,
                          onClick: () =>
                            void askConfirm({ title: `${t.close}: ${place.name}?`, body: t.closeBody, action: t.close }).then((ok) => {
                              if (ok) void act(() => api(`/api/stock/locations/${place.id}`, { method: 'PATCH', json: { closed: true } }));
                            }),
                        },
                  ]}
                />
              )
            }
          >
            <p className="muted">{[place.address, place.keeperName ? t.keptBy(place.keeperName) : null, place.value ? t.worth(inr2(place.value)) : null, place.closedAt ? t.closed : null].filter(Boolean).join(' · ') || t.noAddress}</p>
            {low.length > 0 && office && !place.closedAt && (
              <span className="quick-actions">
                <span className="text-warning">{t.lowCount(low.length)}</span>
                <Button spacing="compact" onClick={() => void orderLow()}>{t.orderLow}</Button>
              </span>
            )}
            {(q.data?.incoming ?? []).length > 0 && (
              <ul className="site-list">
                {q.data!.incoming.map((o) => (
                  <li key={o.id} className="site-list-item">
                    <span className="site-list-head">
                      <Link to={`/app/purchase/${o.id}`}>{`${poNumber(o.number)} ${o.vendorName}`}</Link>
                      <span className="muted">{o.expectedDate ? t.arriving(formatDate(o.expectedDate)) : t.onTheWay}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {q.isPending ? (
            <Loading />
          ) : (
            <div className="list-panel">
              {isMobile ? (
                <>
                {picker && <div className="toolbar">{picker}</div>}
                {!q.data?.stock.length && <EmptyState header={t.empty} description={t.emptyBody} />}
                <PhoneRows
                  rows={(q.data?.stock ?? []).map((row) => ({
                    key: `${row.material}|${row.unit}`,
                    onClick: () => canMove && setMoving({ row, kind: 'transfer_out' }),
                    title: row.material,
                    meta: [row.minimum === null ? null : `${t.minimum} ${row.minimum}`, office && row.value !== null ? inr2(row.value) : null],
                    amount: `${row.inStock} ${unitLabel(row.unit)}`,
                    tag: row.low ? <Lozenge appearance="moved">{t.low}</Lozenge> : null,
                  }))}
                />
                </>
              ) : (
              <DataTable
                id="warehouse-stock"
                noun={t.count}
                rows={q.data?.stock ?? []}
                rowKey={(s) => `${s.material}|${s.unit}`}
                onRowClick={canMove ? (s) => setMoving({ row: s, kind: 'transfer_out' }) : undefined}
                exportName={`stock-${place.name}`}
                empty={<EmptyState header={t.empty} description={t.emptyBody} />}
                toolbar={picker}
                columns={[
                  { key: 'material', label: labels.siteOps.colMaterial, fixed: true, value: (s) => s.material, render: (s) => <span className="title-with-tag"><span className="strong">{s.material}</span>{s.low && <Lozenge appearance="moved">{t.low}</Lozenge>}</span> },
                  { key: 'inStock', label: t.inStock, align: 'end', value: (s) => s.inStock, filter: 'number', render: (s) => <span className="strong">{`${s.inStock} ${unitLabel(s.unit)}`}</span> },
                  { key: 'minimum', label: t.minimum, align: 'end', value: (s) => s.minimum, filter: 'number', render: (s) => (office ? <Button spacing="compact" appearance="subtle" onClick={(e) => { e.stopPropagation(); setMinimum(s); }} aria-label={t.setMinimum(s.material)}>{s.minimum === null ? t.set : String(s.minimum)}</Button> : (s.minimum ?? '')) },
                  { secondary: true, key: 'in', label: t.cameIn, align: 'end', value: (s) => s.received + s.movedIn, filter: 'number', render: (s) => s.received + s.movedIn },
                  { secondary: true, key: 'out', label: t.wentOut, align: 'end', value: (s) => s.used + s.movedOut, filter: 'number', render: (s) => s.used + s.movedOut },
                  ...(office ? [{ key: 'rate', label: t.lastRate, align: 'end' as const, value: (s: WarehouseRow) => s.rate, filter: 'number' as const, render: (s: WarehouseRow) => (s.rate === null ? '' : inr2(s.rate)) }, { key: 'value', label: t.value, align: 'end' as const, value: (s: WarehouseRow) => s.value, filter: 'number' as const, render: (s: WarehouseRow) => (s.value === null ? '' : inr2(s.value)) }] : []),
                ]}
              />
              )}
            </div>
          )}
          {(q.data?.moves ?? []).length > 0 && (
            <Panel title={labels.siteOps.moves}>
              <MoveList moves={q.data!.moves} />
            </Panel>
          )}
        </div>
      )}
      {editing && <WarehouseModal warehouse={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={async (id) => { await refresh(); setParams({ place: id }); }} />}
      {moving && place && <WarehouseMoveModal place={place} others={all.filter((l) => l.id !== place.id && !l.closedAt)} stock={q.data?.stock ?? []} row={moving.row} startKind={moving.kind} onClose={() => setMoving(null)} onDone={refresh} />}
      {minimum && place && <MinimumModal place={place} row={minimum} onClose={() => setMinimum(null)} onDone={refresh} />}
      {confirmDialog}
    </>
  );
}

/** Movements in words: "10 sheets of plywood sent to Kulkarni flat". */
export function MoveList({ moves }: { moves: StockMove[] }) {
  return (
    <ul className="site-list">
      {moves.map((m) => (
        <li key={m.id} className="site-list-item">
          <span className="site-list-head">
            <span className="strong">{m.material}</span>
            <span className={m.quantity < 0 ? 'strong' : 'strong text-success'}>{`${m.quantity > 0 ? '+' : '−'}${Math.abs(m.quantity)} ${unitLabel(m.unit)}`}</span>
          </span>
          <span className="muted">{[formatDate(m.date), `${t.moveKinds[m.kind] ?? m.kind}${m.otherName ? ` ${m.otherName}` : ''}`, m.charge ? t.charged(inr2(Math.abs(m.charge)), m.charge > 0 === m.quantity > 0) : null, m.byName, m.note].filter(Boolean).join(' · ')}</span>
        </li>
      ))}
    </ul>
  );
}

function WarehouseModal({ warehouse, onClose, onDone }: { warehouse: Warehouse | null; onClose: () => void; onDone: (id: string) => Promise<unknown> }) {
  const [v, setV] = useState({ name: warehouse?.name ?? '', address: warehouse?.address ?? '', keeperId: warehouse?.keeperId ?? null, branchId: warehouse?.branchId ?? undefined });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{warehouse ? t.edit : t.add}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="wh-name" label={t.name} required value={v.name} onChange={(name) => setV({ ...v, name })} hint={t.nameHint} />
          <TextAreaField id="wh-address" label={t.address} value={v.address} onChange={(address) => setV({ ...v, address })} rows={2} />
          <PersonField id="wh-keeper" label={t.keeper} value={v.keeperId} onChange={(keeperId) => setV({ ...v, keeperId })} clearable hint={t.keeperHint} />
          <BranchField id="wh-branch" value={v.branchId} onChange={(branchId) => setV({ ...v, branchId: branchId ?? undefined })} placeholder={labels.branches.ofKeeper} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!v.name.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const json = { ...v, address: v.address || null };
              const res = await api<{ location: { id: string } }>(warehouse ? `/api/stock/locations/${warehouse.id}` : '/api/stock/locations', { method: warehouse ? 'PATCH' : 'POST', json });
              await onDone(res.location.id);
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
    </ModalDialog>
  );
}

function WarehouseMoveModal({ place, others, stock, row, startKind, onClose, onDone }: { place: Warehouse; others: Warehouse[]; stock: WarehouseRow[]; row: WarehouseRow | null; startKind: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const { can } = useSession();
  const held = stock.filter((s) => s.inStock > 0);
  const [kind, setKind] = useState(startKind);
  const [key, setKey] = useState(row ? `${row.material}|${row.unit}` : held[0] ? `${held[0].material}|${held[0].unit}` : '');
  const [fresh, setFresh] = useState({ material: '', unit: 'nos' });
  const [qty, setQty] = useState('');
  const [to, setTo] = useState('site');
  const [site, setSite] = useState<{ id: string; label: string } | null>(null);
  const [charge, setCharge] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const opening = kind === 'opening';
  const s = stock.find((x) => `${x.material}|${x.unit}` === key);
  const material = opening ? fresh.material : (s?.material ?? '');
  const unit = opening ? fresh.unit : (s?.unit ?? 'nos');
  const toSite = kind === 'transfer_out' && to === 'site';
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{`${t.move}: ${place.name}`}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="wm-kind" label={labels.siteOps.kind} options={Object.entries(t.kinds).map(([k, label]) => ({ key: k, label }))} value={kind} onChange={(k) => setKind(k ?? 'transfer_out')} />
          {opening ? (
            <div className="form-grid form-grid-pair">
              <TextField id="wm-new" label={labels.siteOps.item} required value={fresh.material} onChange={(m) => setFresh({ ...fresh, material: m })} />
              <SelectField id="wm-unit" label={labels.siteOps.unit} options={unitOptions} value={fresh.unit} onChange={(u) => setFresh({ ...fresh, unit: u ?? 'nos' })} />
            </div>
          ) : (
            <SelectField id="wm-item" label={labels.siteOps.item} options={(kind === 'adjust' ? stock : held).map((x) => ({ key: `${x.material}|${x.unit}`, label: `${x.material} (${x.inStock} ${unitLabel(x.unit)})` }))} value={key} onChange={(k) => { setKey(k ?? ''); setCharge(null); }} />
          )}
          <TextField id="wm-qty" label={`${labels.siteOps.qty} (${unitLabel(unit)})`} required inputMode="decimal" value={qty} onChange={setQty} hint={kind === 'adjust' ? labels.siteOps.adjustHint : undefined} />
          {kind === 'transfer_out' && others.length > 0 && <SelectField id="wm-to" label={labels.siteOps.otherSite} options={[{ key: 'site', label: t.aSite }, ...others.map((o) => ({ key: o.id, label: o.name }))]} value={to} onChange={(k) => setTo(k ?? 'site')} />}
          {toSite && <ProjectSelect id="wm-site" label={t.site} value={site} onChange={setSite} />}
          {toSite && can('costs.view') && charge === null && s?.rate != null && num(qty) > 0 && (
            <span className="quick-actions">
              <span className="muted">{t.chargeAuto(inr2(s.rate))}</span>
              <Button spacing="compact" appearance="subtle" onClick={() => setCharge(String(Math.round(s.rate! * num(qty))))}>{t.changeCharge}</Button>
            </span>
          )}
          {toSite && charge !== null && <MoneyField id="wm-charge" label={t.charge} value={charge} onChange={setCharge} hint={t.chargeHint} />}
          <TextAreaField id="wm-note" label={labels.siteOps.note} value={note} onChange={setNote} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!material.trim() || !num(qty) || (toSite && !site)}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/stock/locations/${place.id}/moves`, { method: 'POST', json: { kind, material, unit, quantity: num(qty), otherProjectId: toSite ? site!.id : null, otherLocationId: kind === 'transfer_out' && !toSite ? to : null, charge: toSite && charge !== null ? num(charge) : null, note: note || null } });
              await onDone();
              toast(labels.siteOps.recorded, { kind: 'success' });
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
    </ModalDialog>
  );
}

function MinimumModal({ place, row, onClose, onDone }: { place: Warehouse; row: WarehouseRow; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [value, setValue] = useState(row.minimum === null ? '' : String(row.minimum));
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.setMinimum(row.material)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="wh-min" label={`${t.minimum} (${unitLabel(row.unit)})`} inputMode="decimal" value={value} onChange={setValue} hint={t.minimumHint} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          onClick={async () => {
            try {
              await api(`/api/stock/locations/${place.id}/minimum`, { method: 'PUT', json: { material: row.material, unit: row.unit, minimum: value.trim() ? num(value) : null } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
