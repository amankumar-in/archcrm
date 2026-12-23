// Commission owed to the people who refer clients (Sell.Do's brokerage): worked out from each booked deal, changed or
// waived here, and recorded as a bill with TDS, which is then paid like any vendor bill.
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../components/DataTable';
import { HsCard } from '../../components/HsRecord';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading } from '../../components/common';
import { MoneyField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { PhoneRows, PurchaseHead } from './parts';

const t = labels.commissions;

interface Commission {
  dealId: string;
  dealNumber: number;
  dealName: string;
  contactId: string;
  contactName: string;
  gstin: string | null;
  bookedOn: string | null;
  percent: number | null;
  base: number;
  amount: number;
  note: string | null;
  received: number;
  bill: { id: string; number: number; status: string } | null;
  status: 'due' | 'expected' | 'billed' | 'paid' | 'waived' | 'no_rate';
}

const look = { due: 'moved', expected: 'default', billed: 'default', paid: 'success', waived: 'default', no_rate: 'default' } as const;

/** What the button does: record what is owed, say how much, or change what was said. */
const actionOf = (c: Commission) => (c.status === 'due' ? t.pay : c.status === 'no_rate' ? t.setRate : t.change);

const useCommissions = (query: string, enabled = true) => useQuery({ queryKey: ['commissions', query], enabled, queryFn: () => api<{ commissions: Commission[]; due: number }>(`/api/commissions${query}`) });

function CommissionDialog({ c, onClose }: { c: Commission; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({ percent: c.percent != null ? String(c.percent) : '', base: String(c.base), note: c.note ?? '', waived: c.status === 'waived' });
  const [busy, setBusy] = useState<'save' | 'bill' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
  const amount = Math.round((num(v.base) * num(v.percent)) / 100);
  const save = async (bill: boolean) => {
    setBusy(bill ? 'bill' : 'save');
    setError(null);
    try {
      await api(`/api/commissions/${c.dealId}`, { method: 'PUT', json: { percent: v.percent === '' ? null : num(v.percent), base: num(v.base), note: v.note || null, waived: v.waived } });
      if (bill) await api(`/api/commissions/${c.dealId}/bill`, { method: 'POST' });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['commissions'] }), queryClient.invalidateQueries({ queryKey: ['purchase-bills'] })]);
      toast(bill ? t.billed : t.saved);
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(null);
    }
  };
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.editTitle(c.contactName)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{c.dealName}</p>
          <div className="form-grid form-grid-pair">
            <TextField id="cm-percent" label={t.percent} inputMode="decimal" value={v.percent} onChange={(percent) => setV({ ...v, percent })} />
            <MoneyField id="cm-base" label={t.base} hint={t.baseHint} value={v.base} onChange={(base) => setV({ ...v, base })} />
          </div>
          <Checkbox label={t.pays} isChecked={!v.waived} onChange={(e) => setV({ ...v, waived: !e.currentTarget.checked })} />
          <TextAreaField id="cm-note" label={t.note} rows={2} value={v.note} onChange={(note) => setV({ ...v, note })} />
          {!v.waived && <p className="strong">{t.amount(inr2(amount))}</p>}
          <p className="muted">{t.received(inr2(c.received))}</p>
          {c.status !== 'expected' && !v.waived && <p className="muted">{t.billHint(Boolean(c.gstin))}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button isLoading={busy === 'save'} isDisabled={busy === 'bill'} onClick={() => void save(false)}>{labels.common.save}</Button>
        {c.status !== 'expected' && !v.waived && (
          <Button appearance="primary" isLoading={busy === 'bill'} isDisabled={busy === 'save' || amount <= 0} onClick={() => void save(true)}>
            {t.makeBill}
          </Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

/** On a deal, what its referrer is owed; on a referrer's contact, every deal they brought. Hidden when there is none. */
export function CommissionCard({ dealId, contactId }: { dealId?: string; contactId?: string }) {
  const { can } = useSession();
  const [open, setOpen] = useState<Commission | null>(null);
  const q = useCommissions(dealId ? `?dealId=${dealId}` : `?contactId=${contactId}`, can('costs.view'));
  const list = q.data?.commissions ?? [];
  if (!list.length) return null;
  return (
    <HsCard title={t.title} count={list.length}>
      <ul className="assoc-list">
        {list.map((c) => (
          <li key={c.dealId} className="assoc-item">
            <span className="assoc-main">
              {dealId ? <Link to={`/app/contacts/${c.contactId}`} className="strong">{c.contactName}</Link> : <Link to={`/app/pipeline/${c.dealId}`} className="strong">{c.dealName}</Link>}
              {c.percent != null && <span className="muted">{t.line(inr2(c.amount), c.percent)}</span>}
              <span>
                <Lozenge appearance={look[c.status]}>{t.status[c.status]}</Lozenge>
              </span>
              {c.bill ? (
                <Link to={`/app/purchase/bills/${c.bill.id}`}>{t.openBill}</Link>
              ) : (
                can('purchase.create') && (
                  <span>
                    <Button spacing="compact" onClick={() => setOpen(c)}>{actionOf(c)}</Button>
                  </span>
                )
              )}
            </span>
          </li>
        ))}
      </ul>
      {open && <CommissionDialog c={open} onClose={() => setOpen(null)} />}
    </HsCard>
  );
}

export function CommissionsList() {
  const { can } = useSession();
  const q = useCommissions('');
  const [open, setOpen] = useState<Commission | null>(null);
  return (
    <>
      <PurchaseHead area="bills" view="commissions" />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="commissions"
            noun={t.noun}
            rows={q.data?.commissions ?? []}
            rowKey={(c) => c.dealId}
            exportName="commissions"
            phone={{
              list: (shown) => (
                <PhoneRows
                  rows={shown.map((c) => ({
                    key: c.dealId,
                    // A recorded bill opens; until then the row opens the same window as the button on a computer.
                    ...(c.bill ? { to: `/app/purchase/bills/${c.bill.id}` } : can('purchase.create') ? { onClick: () => setOpen(c) } : {}),
                    title: c.contactName,
                    meta: [c.dealName, c.bookedOn && formatDate(c.bookedOn), c.percent != null && `${c.percent}%`],
                    amount: c.percent != null ? inr2(c.amount) : null,
                    tag: <Lozenge appearance={look[c.status]}>{t.status[c.status]}</Lozenge>,
                  }))}
                />
              ),
            }}
            toolbar={q.data?.due ? <span className="muted">{t.totalDue(inr2(q.data.due))}</span> : undefined}
            empty={<EmptyState header={t.none} description={t.noneBody} />}
            columns={[
              { key: 'who', label: t.colWho, fixed: true, value: (c) => c.contactName, render: (c) => <Link to={`/app/contacts/${c.contactId}`} className="cell-main">{c.contactName}</Link> },
              { key: 'deal', label: t.colDeal, value: (c) => c.dealName, render: (c) => <Link to={`/app/pipeline/${c.dealId}`}>{c.dealName}</Link> },
              { key: 'booked', label: t.colBooked, filter: 'date', value: (c) => c.bookedOn, render: (c) => (c.bookedOn ? formatDate(c.bookedOn) : '') },
              { key: 'status', label: t.colStatus, value: (c) => t.status[c.status], render: (c) => <Lozenge appearance={look[c.status]}>{t.status[c.status]}</Lozenge> },
              { key: 'percent', label: t.percent, align: 'end', filter: 'number', value: (c) => c.percent, render: (c) => (c.percent != null ? `${c.percent}%` : '') },
              { key: 'base', label: t.base, align: 'end', filter: 'number', secondary: true, value: (c) => c.base, render: (c) => inr2(c.base) },
              { key: 'received', label: t.colReceived, align: 'end', filter: 'number', secondary: true, value: (c) => c.received, render: (c) => inr2(c.received) },
              { key: 'amount', label: t.colAmount, align: 'end', filter: 'number', value: (c) => c.amount, render: (c) => (c.percent != null ? <span className="strong">{inr2(c.amount)}</span> : '') },
              { key: 'bill', label: t.colBill, render: (c) => (c.bill ? <Link to={`/app/purchase/bills/${c.bill.id}`}>{t.openBill}</Link> : can('purchase.create') ? <Button spacing="compact" onClick={() => setOpen(c)}>{actionOf(c)}</Button> : '—') },
            ]}
          />
        )}
      </div>
      {open && <CommissionDialog c={open} onClose={() => setOpen(null)} />}
    </>
  );
}
