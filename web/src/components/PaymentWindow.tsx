import { type ReactNode } from 'react';
import Textfield from '@atlaskit/textfield';
import { labels } from '../labels';
import { formatDate } from '../lib/leads';
import { inrFull } from '../lib/quotations';
import Button from '../ui/Button';
import { ChevronDownIcon } from '../ui/icons';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import { ErrorNotice } from './common';
import { MoneyField, SelectField, TextField } from './fields';
import { SameReference } from '../pages/invoices/SameReference';
import { PaidThroughField } from '../pages/purchase/pickers';
import { settleAmount } from '../lib/money';

const t = labels.payment;

export interface PaymentValues {
  amount: string;
  date: string;
  mode: string;
  reference: string;
  account: string;
  tds: string;
  charges: string;
  note: string;
}
export const emptyPayment = (over: Partial<PaymentValues> = {}): PaymentValues => ({ amount: '', date: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10), mode: 'upi', reference: '', account: '', tds: '', charges: '', note: '', ...over });

/** Amount, date, mode and reference: the four facts of money moving, in one order and with one set of words everywhere. */
export function PaymentFields({ id, v, onChange, amount = true, amountError, reference = true, own, received = false }: { id: string; v: PaymentValues; onChange: (patch: Partial<PaymentValues>) => void; /** Left out where the amount is typed against each bill. */ amount?: boolean; amountError?: string; reference?: boolean; /** The payment being edited, so its own reference is not called a repeat. */ own?: string | null; /** Money from a client: the same UTR typed twice is pointed out. */ received?: boolean }) {
  const modes = ['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card', ...(v.mode === 'online' ? ['online'] : [])];
  const date = <TextField id={`${id}-date`} label={t.date} type="date" required value={v.date} onChange={(d) => onChange({ date: d })} />;
  const mode = <SelectField id={`${id}-mode`} label={t.mode} options={modes.map((key) => ({ key, label: labels.invoices.modes[key] ?? key }))} value={v.mode} onChange={(m) => onChange({ mode: m ?? v.mode })} />;
  return (
    <>
      <div className="form-grid form-grid-pair">
        {amount && <MoneyField id={`${id}-amount`} label={t.amount} required value={v.amount} onChange={(x) => onChange({ amount: x })} error={amountError} />}
        {date}
        {!amount && mode}
      </div>
      {(amount || reference) && (
        <div className="form-grid form-grid-pair">
          {amount && mode}
          {reference && <TextField id={`${id}-ref`} label={t.reference} value={v.reference} onChange={(x) => onChange({ reference: x })} />}
        </div>
      )}
      {received && reference && <SameReference reference={v.reference} own={own} />}
    </>
  );
}

/**
 * The one window for money coming in or going out: an invoice, a project, a client, a vendor's bill, several bills, or a
 * refund. Who and what it is for come first, then the four facts, the account, what it settles, and one button. TDS, bank
 * charges and the invoice or bill appear only where they apply.
 */
export function PaymentWindow({ id, title = t.record, button, about, v, onChange, before, amount, amountError, reference, own, received, account, note = true, tds = false, charges = false, settles, summary, over = false, error, busy, disabled, extra, wide = false, onSave, onClose }: {
  id: string;
  title?: string;
  /** What the main button says: the title, unless an old payment is being changed. */
  button?: string;
  /** Whose payment it is, and what is still due. */
  about?: string;
  v: PaymentValues;
  onChange: (patch: Partial<PaymentValues>) => void;
  /** Choosing the client, the payment step or the bill. */
  before?: ReactNode;
  amount?: boolean;
  amountError?: string;
  reference?: boolean;
  own?: string | null;
  received?: boolean;
  /** The account the money went into or came out of, with the ones used before. */
  account?: { label: string; options: string[] };
  note?: boolean;
  tds?: boolean;
  charges?: boolean;
  /** The invoices or bills it settles, when there can be several. */
  settles?: ReactNode;
  summary?: string | null;
  over?: boolean;
  error: Error | null;
  busy: boolean;
  disabled?: boolean;
  /** A button on the left, such as Delete payment. */
  extra?: ReactNode;
  wide?: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const less = [tds && t.tds, charges && t.charges].filter(Boolean);
  return (
    <Window onClose={onClose} width={wide ? 'large' : 'medium'}>
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
        {about && <p className="t-detail create-intro">{about}</p>}
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {before}
          <PaymentFields id={id} v={v} onChange={onChange} amount={amount} amountError={amountError} reference={reference} own={own} received={received} />
          {(account || note) && (
            <div className="form-grid form-grid-pair">
              {account && <PaidThroughField id={`${id}-account`} label={account.label} value={v.account} onChange={(x) => onChange({ account: x })} options={account.options} hint={null} />}
              {note && <TextField id={`${id}-note`} label={t.note} value={v.note} onChange={(x) => onChange({ note: x })} />}
            </div>
          )}
          {less.length > 0 && (
            <div className="folds">
              <details className="fold" open={Boolean(Number(v.tds) || Number(v.charges)) || undefined}>
                <summary>
                  <span className="fold-title">{less.length > 1 ? t.less : t.tdsFold}</span>
                  <span className="fill" />
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </summary>
                <div className="form-grid form-grid-pair">
                  {tds && <MoneyField id={`${id}-tds`} label={t.tds} value={v.tds} onChange={(x) => onChange({ tds: x })} />}
                  {charges && <MoneyField id={`${id}-charges`} label={t.charges} value={v.charges} onChange={(x) => onChange({ charges: x })} />}
                </div>
              </details>
            </div>
          )}
          {settles}
          {summary && <p className={over ? 'pay-summary pay-summary-over' : 'pay-summary'} aria-live="polite">{summary}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        {extra}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={disabled} onClick={onSave}>{button ?? title}</Button>
      </ModalFooter>
    </Window>
  );
}

/** The invoices or bills a payment settles, each with how much goes on it. */
export function SettleTable({ head, rows, amounts, onChange, refs, onRef }: { head: string; rows: Array<{ id: string; name: string | null; sub?: string | null; date: string | null; due: number }>; amounts: Record<string, string>; onChange: (id: string, amount: string) => void; /** One transfer each: a reference against every row. */ refs?: Record<string, string>; onRef?: (id: string, ref: string) => void }) {
  return (
    <div className="rate-matrix-wrap">
      <table className="budget-table is-aligned is-narrow">
        <thead>
          <tr>
            <th scope="col">{head}</th>
            <th scope="col">{t.dueOn}</th>
            <th scope="col" className="num">{t.balance}</th>
            <th scope="col" className="num">{t.amount}</th>
            {refs && <th scope="col">{t.reference}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                {r.name}
                {r.sub && <span className="cell-sub">{r.sub}</span>}
              </th>
              <td>{r.date ? formatDate(r.date) : ''}</td>
              <td className="num">{inrFull(r.due)}</td>
              <td className="num">
                <Textfield aria-label={`${t.amount} ${r.name ?? ''}`} inputMode="decimal" value={amounts[r.id] ?? ''} onChange={(e) => onChange(r.id, e.currentTarget.value)} onBlur={() => amounts[r.id] && onChange(r.id, settleAmount(amounts[r.id]!))} isCompact />
              </td>
              {refs && (
                <td>
                  <Textfield aria-label={`${t.reference} ${r.name ?? ''}`} value={refs[r.id] ?? ''} onChange={(e) => onRef?.(r.id, e.currentTarget.value)} isCompact />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
