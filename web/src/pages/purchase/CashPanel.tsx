// Cash with people (Zoho Expense's advances, a site's petty cash): what each person was given, what they spent from it,
// and what they still hold or are owed. The office sees everyone; other people see their own.
import { PersonField } from '../../components/People';
import { emptyPayment, PaymentWindow } from '../../components/PaymentWindow';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Panel, useConfirm } from '../../components/common';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { modeOptions } from './BillPages';
import { nowIst, num, PaidThroughField } from './pickers';

const c = labels.cash;

interface Person { id: string; name: string; given: number; returned: number; spent: number; pending: number; balance: number }
interface Entry { id: string; userId: string; kind: string; date: string; amount: number; mode: string; paidThrough: string; reference: string | null; note: string | null; byName: string | null }
export interface CashData { people: Person[]; entries: Entry[]; members: Array<{ id: string; name: string }>; me: string; canEdit: boolean }

export const useCash = () => useQuery({ queryKey: ['cash-advances'], queryFn: () => api<CashData>('/api/cash-advances') });

export function CashPanel({ paidThrough }: { paidThrough: string[] }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [giving, setGiving] = useState<string | true | null>(null);
  const [history, setHistory] = useState(false);
  const [payingBack, setPayingBack] = useState<Person | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const q = useCash();
  const d = q.data;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['cash-advances'] });
  if (!d || (!d.people.length && !d.canEdit)) return null;
  const office = can('costs.view');
  const standing = (p: Person) => {
    if (Math.abs(p.balance) < 0.005) return c.settled;
    if (p.balance > 0) return office ? c.holds(inr2(p.balance)) : c.youHold(inr2(p.balance));
    return office ? c.owed(inr2(-p.balance)) : c.youOwed(inr2(-p.balance));
  };
  const nameOf = (id: string) => d.people.find((p) => p.id === id)?.name ?? d.members.find((m) => m.id === id)?.name ?? '';
  return (
    <Panel title={office ? undefined : c.mine} actions={d.canEdit && <Button onClick={() => setGiving(true)}>{c.give}</Button>}>
      <ErrorNotice error={error} />
      {d.people.length > 0 && (
        <ul className="tool-list">
          {d.people.map((p) => (
            <li key={p.id} className="tool-row">
              <span className="tool-main">
                <span className="strong">{office ? `${p.name} · ${standing(p)}` : standing(p)}</span>
                <span className="muted">{c.line(inr2(p.given), p.returned ? inr2(p.returned) : null, inr2(p.spent), p.pending ? inr2(p.pending) : null)}</span>
              </span>
              {d.canEdit && (p.balance < -0.005 ? <Button onClick={() => setPayingBack(p)} aria-label={`${c.payBack}: ${p.name}`}>{c.payBack}</Button> : <Button onClick={() => setGiving(p.id)} aria-label={`${c.give}: ${p.name}`}>{c.record}</Button>)}
            </li>
          ))}
        </ul>
      )}
      {d.entries.length > 0 && (
        <span>
          <Button spacing="compact" aria-expanded={history} onClick={() => setHistory(!history)}>
            {c.history}
          </Button>
        </span>
      )}
      {history && (
        <ul className="site-list">
          {d.entries.map((e) => (
            <li key={e.id} className="site-list-item">
              <span className="site-list-head">
                <span className="strong">{c.entry(e.kind, nameOf(e.userId))}</span>
                <span className="strong">{inr2(e.amount)}</span>
              </span>
              <span className="muted">{[formatDate(e.date), e.paidThrough, e.reference, e.note, e.byName].filter(Boolean).join(' · ')}</span>
              {d.canEdit && can('purchase.delete') && (
                <span>
                  <Button
                    appearance="subtle"
                    spacing="compact"
                    onClick={async () => {
                      if (!(await askConfirm({ title: c.removeTitle, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
                      setError(null);
                      try {
                        await api(`/api/cash-advances/${e.id}`, { method: 'DELETE' });
                        await refresh();
                      } catch (err) {
                        setError(err as Error);
                      }
                    }}
                  >
                    {labels.common.delete}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {payingBack && <PayBack person={payingBack} paidThrough={paidThrough} onClose={() => setPayingBack(null)} onDone={refresh} />}
      {giving && <GiveModal data={d} person={giving === true ? null : giving} paidThrough={paidThrough} onClose={() => setGiving(null)} onDone={refresh} />}
      {confirmDialog}
    </Panel>
  );
}

/** Someone paid for the firm out of their own pocket: the one payment window, filled with what they are owed. */
function PayBack({ person, paidThrough, onClose, onDone }: { person: Person; paidThrough: string[]; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState(() => emptyPayment({ amount: String(-person.balance), mode: 'upi', account: paidThrough.find((p) => /petty/i.test(p)) ?? paidThrough[0] ?? '' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/cash-advances', { method: 'POST', quiet: true, json: { userId: person.id, kind: 'given', amount: num(v.amount), date: v.date, mode: v.mode, paidThrough: v.account, reference: v.reference || null, note: v.note || null } });
      await onDone();
      toast(c.saved, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PaymentWindow
      id="pb"
      title={`${c.payBack}: ${person.name}`}
      button={c.payBack}
      about={c.owed(inr2(-person.balance))}
      v={v}
      onChange={(p) => setV((cur) => ({ ...cur, ...p }))}
      account={{ label: labels.payment.from, options: paidThrough }}
      error={error}
      busy={busy}
      disabled={num(v.amount) <= 0}
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

function GiveModal({ data, person, paidThrough, onClose, onDone }: { data: CashData; person: string | null; paidThrough: string[]; onClose: () => void; onDone: () => Promise<unknown> }) {
  const owed = data.people.find((p) => p.id === person);
  const [v, setV] = useState({ userId: person, kind: 'given', amount: owed && owed.balance < 0 ? String(-owed.balance) : '', date: nowIst(), mode: 'cash', paidThrough: paidThrough.find((p) => /petty/i.test(p)) ?? paidThrough[0] ?? '', reference: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{c.give}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <PersonField id="ca-person" label={c.person} required value={v.userId} onChange={(userId) => setV({ ...v, userId })} />
          <SelectField id="ca-kind" label={c.kind} options={Object.entries(c.kinds).map(([key, label]) => ({ key, label }))} value={v.kind} onChange={(kind) => setV({ ...v, kind: kind ?? 'given' })} />
          <div className="form-grid form-grid-pair">
            <MoneyField id="ca-amount" label={c.amount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="ca-date" label={labels.pay.colDate} type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
            <SelectField id="ca-mode" label={labels.pay.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'cash' })} />
            <PaidThroughField id="ca-through" label={v.kind === 'returned' ? c.returnedTo : undefined} value={v.paidThrough} onChange={(x) => setV({ ...v, paidThrough: x })} options={paidThrough} />
          </div>
          <TextField id="ca-ref" label={labels.pay.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          <TextField id="ca-note" label={labels.siteOps.note} value={v.note} onChange={(note) => setV({ ...v, note })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!v.userId || num(v.amount) <= 0}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api('/api/cash-advances', { method: 'POST', quiet: true, json: { ...v, amount: num(v.amount), reference: v.reference || null, note: v.note || null } });
              await onDone();
              toast(c.saved, { kind: 'success' });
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
