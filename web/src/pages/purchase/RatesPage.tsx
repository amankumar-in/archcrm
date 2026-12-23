import { ListSearch, NoSearchMatch } from '../../components/ListSearch';
import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Select from '@atlaskit/select';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { DataTable } from '../../components/DataTable';
import Lozenge from '../../components/Lozenge';
import { api } from '../../lib/api';
import { inr2 } from '../../lib/quotations';
import { formatDate } from '../../lib/leads';
import { labels } from '../../labels';
import { PhoneRows, PurchaseHead } from './parts';
import { TextSelect } from '../../components/TextSelect';

const r = labels.pay.rates;

export interface RateVendor { vendorId: string | null; vendorName: string; lastRate: number; lastDate: string; lastOrderId: string; lastOrderNumber: number | null; lowestRate: number; orders: number }
interface RateItem { key: string; description: string; unit: string; orders: number; vendors: RateVendor[]; best: { vendorName: string; rate: number; date: string } | null; last: { vendorName: string; rate: number; date: string } | null; spread: number | null; agreed: Array<{ id: string; vendorId: string; vendorName: string; rate: number; minQty: number | null; validTo: string | null }> }

/** Vendor rate comparison (Zoho Inventory's purchase history per item, a builder's rate register). */
export function RatesPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const days = params.get('days') ?? '365';
  const q = params.get('q') ?? '';
  const [open, setOpen] = useState<RateItem | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setParams((p) => { const n = new URLSearchParams(p); if (search.trim()) n.set('q', search.trim()); else n.delete('q'); return n; }, { replace: true }), 300);
    return () => clearTimeout(id);
  }, [search, setParams]);
  const list = useQuery({ queryKey: ['purchase-rates', q, days], queryFn: () => api<{ items: RateItem[] }>(`/api/purchase/rates?days=${days}${q ? `&q=${encodeURIComponent(q)}` : ''}`), placeholderData: keepPreviousData });
  const periods = Object.entries(r.periods).map(([value, label]) => ({ value, label }));
  const items = list.data?.items ?? [];
  const empty = q ? <NoSearchMatch q={q} onClear={() => setSearch('')} /> : <EmptyState header={r.empty} description={r.emptyBody} />;
  const setDays = (v: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('days', v); return n; }, { replace: true });
  const filters = (
    <>
      <ListSearch aria-label={r.search} placeholder={r.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
      <div className="toolbar-select">
        <Select spacing="compact" aria-label={r.period} options={periods} value={periods.find((p) => p.value === days)} onChange={(o) => setDays(o?.value ?? '365')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
      </div>
    </>
  );
  return (
    <>
      <PurchaseHead area="rates" />
      <ErrorNotice error={list.error} />
      {list.isPending && !list.data ? (
        <Loading />
      ) : (
        <div className="list-panel">
          <DataTable
            id="purchase-rates"
            phone={{
              picker: <TextSelect label={r.period} options={periods.map((p) => ({ key: p.value, label: p.label }))} value={days} onChange={setDays} />,
              search: { value: search, onChange: setSearch, placeholder: r.search },
              list: (shown) => (
                <PhoneRows rows={shown.map((x) => ({ key: x.key, onClick: () => setOpen(x), title: x.description, meta: x.best ? [x.best.vendorName, x.last ? formatDate(x.last.date) : null] : [x.agreed[0]?.vendorName, x.agreed[0] ? labels.rateCard.agreed : null], amount: x.best ? r.perUnit(inr2(x.best.rate), x.unit) : x.agreed[0] ? r.perUnit(inr2(x.agreed[0].rate), x.unit) : null }))} />
              ),
            }}
            noun={r.count}
            rows={items}
            rowKey={(x) => x.key}
            onRowClick={(x) => setOpen(x)}
            exportName="vendor-rates"
            empty={empty}
            toolbar={filters}
            columns={[
              { key: 'item', label: r.item, fixed: true, value: (x) => x.description, render: (x) => <button type="button" className="link-button strong" onClick={() => setOpen(x)}>{x.description}</button> },
              { key: 'unit', label: r.unit, hidden: true, value: (x) => x.unit, render: (x) => x.unit },
              { key: 'vendors', hidden: true, label: r.vendors, align: 'end', value: (x) => x.vendors.length, filter: 'number', render: (x) => x.vendors.length },
              { key: 'best', label: r.best, align: 'end', value: (x) => x.best?.rate ?? null, filter: 'number', render: (x) => !x.best ? '' : <span className="cell-stack"><span className="strong">{r.perUnit(inr2(x.best.rate), x.unit)}</span><span className="cell-sub">{x.best.vendorName}</span></span> },
              { key: 'agreed', hidden: !items.some((x) => x.agreed.length), label: labels.rateCard.agreed, align: 'end', value: (x) => x.agreed[0]?.rate ?? null, filter: 'number', render: (x) => (!x.agreed[0] ? '' : <span className="cell-stack"><span className="strong">{inr2(x.agreed[0].rate)}</span><span className="cell-sub">{x.agreed[0].vendorName}</span></span>) },
              { key: 'last', label: r.last, align: 'end', value: (x) => x.last?.date ?? null, filter: 'date', render: (x) => !x.last ? '' : <span className="cell-stack"><span>{inr2(x.last.rate)}</span><span className="cell-sub">{`${x.last.vendorName} · ${formatDate(x.last.date)}`}</span></span> },
              { key: 'spread', hidden: !items.some((x) => x.spread), label: r.spread, align: 'end', value: (x) => x.spread ?? -1, filter: 'number', render: (x) => (!x.spread ? '' : <span title={r.spreadTip} className={x.spread >= 10 ? 'text-warning strong' : undefined}>{`${x.spread}%`}</span>) },
              { key: 'orders', hidden: true, label: r.orders, align: 'end', value: (x) => x.orders, filter: 'number', render: (x) => x.orders },
            ]}
          />
        </div>
      )}
      {open && (
        <ModalDialog onClose={() => setOpen(null)} width="large">
          <ModalHeader>
            <ModalTitle>{`${open.description} · ${open.unit}`}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            {open.agreed.length > 0 && (
              <ul className="site-list">
                {open.agreed.map((a) => (
                  <li key={a.id} className="site-list-item">
                    <span className="site-list-head">
                      <Link to={`/app/purchase/vendors/${a.vendorId}?tab=rates`}>{a.vendorName}</Link>
                      <span className="strong">{labels.rateCard.hintAgreed(r.perUnit(inr2(a.rate), open.unit), a.validTo ? formatDate(a.validTo) : null)}</span>
                    </span>
                    {a.minQty !== null && <span className="muted">{labels.rateCard.fromQty(a.minQty, open.unit)}</span>}
                  </li>
                ))}
              </ul>
            )}
            {open.vendors.length > 0 && <table className="rates-table">
              <thead>
                <tr>
                  <th scope="col">{r.colVendor}</th>
                  <th scope="col" className="num">{r.colLast}</th>
                  <th scope="col">{r.colDate}</th>
                  <th scope="col" className="num">{r.colLowest}</th>
                  <th scope="col" className="num">{r.colOrders}</th>
                </tr>
              </thead>
              <tbody>
                {open.vendors.map((v, i) => (
                  <tr key={`${v.vendorId ?? v.vendorName}`}>
                    <td>
                      {v.vendorId ? <Link to={`/app/purchase/vendors/${v.vendorId}`}>{v.vendorName}</Link> : v.vendorName} {i === 0 && open.vendors.length > 1 && <Lozenge appearance="success">{r.lowest}</Lozenge>}
                    </td>
                    <td className="num">{r.perUnit(inr2(v.lastRate), open.unit)}</td>
                    <td>
                      <Link to={`/app/purchase/${v.lastOrderId}`}>{formatDate(v.lastDate)}</Link>
                    </td>
                    <td className="num">{inr2(v.lowestRate)}</td>
                    <td className="num">{v.orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>}
          </ModalBody>
          <ModalFooter>
            <Button appearance="primary" onClick={() => setOpen(null)}>{labels.common.close}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}
