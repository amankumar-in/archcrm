import { useUnsaved } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Picks } from '../../ui/Picks';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { DataTable, type Column } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { goToPayu, type PayuForm } from '../../lib/payu';
import { formatDate } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.billing;
type Paid = 'standard' | 'professional' | 'premium';
interface Billing {
  plan: string;
  status: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  cycle: 'monthly' | 'yearly' | null;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  trialDaysLeft: number | null;
  trialOver: boolean;
  pastDue: boolean;
  blocked: boolean;
  seatsUsed: number;
  includedSeats: number;
  prices: Record<Paid, { monthly: number; yearly: number }>;
  online: boolean;
  gateway: 'payu' | 'razorpay' | null;
  invoices: Array<{ id: string; number: string; plan: string; cycle: string; seats: number; total: number; createdAt: string; periodStart: string | null; periodEnd: string | null }>;
}
interface Quote {
  perSeatMonth: number;
  months: number;
  gross: number;
  discount: number;
  taxable: number;
  gst: number;
  total: number;
}
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

declare global {
  interface Window {
    Razorpay?: new (o: Record<string, unknown>) => { open: () => void };
  }
}
/** Razorpay Checkout, loaded only when someone pays. */
const loadCheckout = () =>
  new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(t.checkoutFailed));
    document.body.appendChild(s);
  });

/** Settings > Plan and billing: the firm's plan, trial, seats, a plan picker with the live price, and our invoices. */
export function BillingSettings() {
  const q = useQuery({ queryKey: ['billing'], queryFn: () => api<Billing>('/api/billing') });
  const [plan, setPlan] = useState<Paid>('professional');
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [seats, setSeats] = useState<number | null>(null);
  const [coupon, setCoupon] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unsaved = useUnsaved(!paying && (coupon !== '' || seats !== null));
  const b = q.data;
  // Back from PayU: ?paid=1 or ?paid=failed.
  const paidParam = new URLSearchParams(window.location.search).get('paid');
  const seatCount = seats ?? Math.max(b?.seatsUsed ?? 1, 1);
  const quote = useQuery({
    queryKey: ['billing-quote', plan, cycle, seatCount, coupon],
    queryFn: () => api<{ quote: Quote; percentOff: number }>(`/api/billing/quote?plan=${plan}&cycle=${cycle}&seats=${seatCount}${coupon.trim() ? `&coupon=${encodeURIComponent(coupon.trim())}` : ''}`, { quiet: true }),
    enabled: Boolean(b),
    retry: false,
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorNotice error={q.error} />;
  if (!b) return null;
  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      // PayU: one payment for the month or year, on PayU's page; renewal is a new payment (Razorpay subscribes instead).
      if (b.gateway === 'payu') {
        unsaved.release();
        goToPayu(await api<PayuForm>('/api/billing/payu', { method: 'POST', json: { plan, cycle, seats: seatCount, coupon: coupon.trim() || null } }));
        return;
      }
      const res = await api<{ subscriptionId: string; keyId: string; shortUrl: string | null }>('/api/billing/checkout', { method: 'POST', json: { plan, cycle, seats: seatCount, coupon: coupon.trim() || null } });
      await loadCheckout();
      const Rzp = window.Razorpay!;
      new Rzp({ key: res.keyId, subscription_id: res.subscriptionId, name: 'ArchCRM', description: t.checkoutLine(t.plans[plan], seatCount), handler: () => toast(t.paidToast, { kind: 'success' }) }).open();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setPaying(false);
    }
  };
  const columns: Array<Column<Billing['invoices'][number]>> = [
    { key: 'number', label: t.colNumber, fixed: true, render: (i) => <span className="cell-main">{i.number}</span>, value: (i) => i.number },
    { key: 'date', label: t.colDate, render: (i) => formatDate(i.createdAt), value: (i) => i.createdAt, filter: 'date' },
    { key: 'plan', label: t.colPlan, render: (i) => `${t.plans[i.plan as Paid] ?? i.plan}, ${i.seats} ${t.seatsWord(i.seats)}, ${i.cycle === 'yearly' ? t.yearly : t.monthly}` },
    { key: 'period', label: t.colPeriod, render: (i) => (i.periodStart && i.periodEnd ? `${formatDate(i.periodStart)} to ${formatDate(i.periodEnd)}` : '—') },
    { key: 'total', label: t.colTotal, align: 'end', render: (i) => inr(i.total), value: (i) => i.total },
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      {paidParam === '1' && <SectionMessage appearance="success"><p>{t.paidToast}</p></SectionMessage>}
      {paidParam === 'failed' && <SectionMessage appearance="error"><p>{t.payFailed}</p></SectionMessage>}
      {b.blocked && <SectionMessage appearance="error" title={t.blockedTitle}><p>{t.blockedBody}</p></SectionMessage>}
      {b.pastDue && !b.blocked && <SectionMessage appearance="warning" title={t.pastDueTitle}><p>{t.pastDueBody}</p></SectionMessage>}
      <div className="lgrid lgrid-2">
        <Panel title={t.current}>
          <dl className="details">
            <dt>{t.plan}</dt>
            <dd>
              {t.plans[b.plan as Paid] ?? t.trial} <Lozenge appearance={b.status === 'active' ? 'success' : b.status === 'trialing' ? 'inprogress' : 'removed'}>{t.status[b.status]}</Lozenge>
            </dd>
            {b.status === 'trialing' && b.trialDaysLeft !== null && (
              <>
                <dt>{t.trial}</dt>
                <dd>{b.trialOver ? t.trialEnded : t.trialLeft(b.trialDaysLeft, b.trialEndsAt ? formatDate(b.trialEndsAt) : '')}</dd>
              </>
            )}
            {b.currentPeriodEnd && (
              <>
                <dt>{t.renews}</dt>
                <dd>{formatDate(b.currentPeriodEnd)}</dd>
              </>
            )}
            <dt>{t.seats}</dt>
            <dd>{t.seatsUsed(b.seatsUsed, b.includedSeats)}</dd>
          </dl>
        </Panel>
        {b.online ? (
          <Panel title={b.status === 'active' ? t.change : t.choose}>
            <div className="stack-sm">
              <div className="bill-plans" role="radiogroup" aria-label={t.plan}>
                {(['standard', 'professional', 'premium'] as const).map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={plan === p} className={plan === p ? 'bill-plan is-on' : 'bill-plan'} onClick={() => setPlan(p)}>
                    <strong>{t.plans[p]}</strong>
                    <span>{t.perSeat(inr(b.prices[p][cycle]))}</span>
                  </button>
                ))}
              </div>
              <Picks label={t.cycle} options={[{ key: 'yearly', label: t.payYearly }, { key: 'monthly', label: t.payMonthly }]} value={cycle} onChange={(c) => setCycle(c as 'yearly' | 'monthly')} />
              <label className="pe-field">
                <span>{t.seats}</span>
                <Textfield type="number" min={b.seatsUsed} value={String(seatCount)} onChange={(e) => setSeats(Math.max(1, Math.round(Number(e.currentTarget.value) || 1)))} />
              </label>
              <label className="pe-field">
                <span>{t.coupon}</span>
                <Textfield value={coupon} onChange={(e) => setCoupon(e.currentTarget.value.toUpperCase())} />
              </label>
              {quote.data && (
                <dl className="details">
                  <dt>{t.subtotal}</dt>
                  <dd>{inr(quote.data.quote.gross)}</dd>
                  {quote.data.quote.discount > 0 && (
                    <>
                      <dt>{t.discount(quote.data.percentOff)}</dt>
                      <dd>−{inr(quote.data.quote.discount)}</dd>
                    </>
                  )}
                  <dt>{t.gst}</dt>
                  <dd>{inr(quote.data.quote.gst)}</dd>
                  <dt>{t.total(cycle)}</dt>
                  <dd><strong>{inr(quote.data.quote.total)}</strong></dd>
                </dl>
              )}
              {quote.error && <p className="text-danger">{(quote.error as Error).message}</p>}
              {error && <p className="text-danger">{error}</p>}
              <div>
                <Button appearance="primary" isLoading={paying} isDisabled={Boolean(quote.error)} onClick={() => void pay()}>{t.pay}</Button>
              </div>
            </div>
          </Panel>
        ) : (
          <Panel title={t.pricesTitle}>
            <dl className="lines firm-lines">
              {(['standard', 'professional', 'premium'] as const).map((p) => (
                <Fragment key={p}>
                  <dt>{t.plans[p]}</dt>
                  <dd>{inr(b.prices[p].yearly)}</dd>
                </Fragment>
              ))}
            </dl>
            <p className="muted">{t.offline}</p>
          </Panel>
        )}
      </div>
      {b.invoices.length > 0 && (
        <>
      <h2 className="rcard-title">{t.invoices}</h2>
      <DataTable id="saas-invoices" rows={b.invoices} columns={columns} rowKey={(i) => i.id} noun={t.invoiceCount} empty={null} />
        </>
      )}
    </>
  );
}
