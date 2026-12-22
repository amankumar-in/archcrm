// The client's and the vendor's own page (Zoho Books' customer and vendor portals, Buildertrend's client portal):
// one link, no sign-in. A client sees quotations, documents, invoices, payments and projects; a vendor sees orders,
// bills, payments and snags. Both can write to the firm.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading } from '../../components/common';
import { PAPER, usePaperTheme } from '../../components/paper';
import { PortalThread, type PortalMessage } from '../../components/PortalThread';
import { api } from '../../lib/api';
import { formatDate, formatPhone } from '../../lib/leads';
import { inr2, type QuoteDetail } from '../../lib/quotations';
import { invoiceState } from '../../lib/invoices';
import { labels } from '../../labels';
import { DocumentsCard, PortalCard, PortalHead, QuotesCard, type Brand, type PortalDocument, type PortalQuote } from './parts';

const t = labels.portal;
const i18n = labels.invoices;
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

interface Base {
  firm: QuoteDetail['firm'];
  brand: Brand;
  client: { name: string };
}
interface ClientData extends Base {
  kind: 'client';
  quotes: PortalQuote[];
  documents: PortalDocument[];
  showsMoney: boolean;
  payable: number;
  credit: number;
  payments: Array<{ number: string | null; date: string; mode: string; amount: number }>;
  refunds?: Array<{ number: string; refundedOn: string; mode: string; reference: string | null; amount: number }>;
  invoices: Array<{ number: string | null; kind: string; invoiceDate: string; dueDate: string | null; status: string; paid: number; credited: number; total: number; balance: number; token: string }>;
  projects: Array<{ name: string; status: string; token: string | null }>;
}
interface VendorData extends Base {
  kind: 'vendor';
  vendor: {
    owed: number;
    orders: Array<{ number: string; orderDate: string; expectedDate: string | null; status: string; total: number; acknowledged: boolean; declined: boolean; percent: number | null; token: string }>;
    uploads: Array<{ billNumber: string; billDate: string; amount: number; status: string; reason: string | null }>;
    bills: Array<{ billNumber: string | null; billDate: string; dueDate: string | null; status: string; total: number; balance: number }>;
    payments: Array<{ date: string; amount: number; tds: number; reference: string | null; billNumber: string | null }>;
    snags: Array<{ token: string; project: string; open: number }>;
  };
}

export function PortalPage() {
  const { token = '' } = useParams();
  const preview = useSearchParams()[0].get('preview') === '1';
  usePaperTheme();
  const q = useQuery({ queryKey: ['portal', token, preview], queryFn: () => api<ClientData | VendorData>(`/api/public/portal/${token}${preview ? '?preview=1' : ''}`) });
  const d = q.data;
  const firm = d ? d.firm.legalName || d.firm.name : '';
  useEffect(() => {
    if (d) document.title = `${firm} · ${d.client.name}`;
  }, [d, firm]);
  if (q.isPending) return <Loading />;
  if (!d) return <ErrorNotice error={q.error} />;
  return (
    <main className={`portal-page portal-accent-${d.brand.accent}`} {...PAPER}>
      <div className="portal">
        {preview && <p className="portal-preview" role="status">{t.previewNote}</p>}
        <PortalHead firm={firm} logo={`/api/public/portal/${token}/logo`} brand={d.brand} title={d.client.name} />
        {d.kind === 'client' ? <ClientSections d={d} /> : <VendorSections d={d} />}
        {!preview && <Messages token={token} />}
        <footer className="portal-foot muted">{[firm, formatPhone(d.firm.phone), d.firm.email].filter(Boolean).join(' · ')}</footer>
      </div>
    </main>
  );
}

function Figures({ items }: { items: Array<{ label: string; value: string | number } | false> }) {
  return (
    <section className="kpi-grid">
      {items
        .filter((i) => i !== false)
        .map((i) => (
          <div key={i.label} className="kpi">
            <span className="kpi-label">{i.label}</span>
            <span className="kpi-value">{i.value}</span>
          </div>
        ))}
    </section>
  );
}

function ClientSections({ d }: { d: ClientData }) {
  const today = todayIst();
  const projects = d.projects.filter((p) => p.token);
  return (
    <>
      {d.showsMoney && (
        <Figures items={[{ label: i18n.portalPayable, value: inr2(d.payable) }, d.credit > 0 && { label: i18n.portalCredit, value: inr2(d.credit) }, { label: i18n.portalInvoices, value: d.invoices.filter((i) => i.kind !== 'credit_note').length }]} />
      )}
      {d.showsMoney && d.payable > 0 && (d.firm.bank.upi || d.firm.bank.number) && (
        <PortalCard id="pc-pay" title={i18n.portalHowToPay}>
          <dl className="details">
            {d.firm.bank.upi && (
              <>
                <dt>UPI</dt>
                <dd className="strong">{d.firm.bank.upi}</dd>
              </>
            )}
            {d.firm.bank.number && (
              <>
                <dt>{i18n.portalBank}</dt>
                <dd>{[d.firm.bank.name, d.firm.bank.number, d.firm.bank.ifsc ? `IFSC ${d.firm.bank.ifsc}` : null].filter(Boolean).join(' · ')}</dd>
              </>
            )}
          </dl>
        </PortalCard>
      )}
      {projects.length > 0 && (
        <PortalCard id="pc-projects" title={i18n.portalProjects}>
          <ul className="tool-list">
            {projects.map((p) => (
              <li key={p.token} className="tool-row">
                <span className="tool-main">
                  <a href={`/p/${p.token}`} className="strong">{p.name}</a>
                </span>
                <span className="muted">{labels.projects.status[p.status] ?? ''}</span>
              </li>
            ))}
          </ul>
        </PortalCard>
      )}
      <QuotesCard quotes={d.quotes} />
      <DocumentsCard documents={d.documents} />
      {d.showsMoney && (
        <PortalCard id="pc-inv" title={i18n.portalInvoices}>
          {d.invoices.length === 0 ? (
            <p className="muted">{i18n.empty}</p>
          ) : (
            <ul className="card-list">
              {d.invoices.map((i) => {
                const late = i.balance > 0 && i.dueDate && i.dueDate < today;
                const credit = i.kind === 'credit_note';
                return (
                  <li key={i.token} className="lead-card-item">
                    <a href={`/inv/${i.token}`} className="lead-card">
                      <span className="lead-card-top">
                        <span className="lead-card-name">{i.number ?? ''}</span>
                        {credit ? <Lozenge appearance="default">{i18n.portalCreditNote}</Lozenge> : <Lozenge appearance={late ? 'removed' : i.balance > 0 ? 'inprogress' : invoiceState(i).look}>{late ? i18n.overdue : i.balance > 0 ? i18n.portalDue : invoiceState(i).label}</Lozenge>}
                      </span>
                      <span className="lead-card-sub">{[formatDate(i.invoiceDate), i.dueDate && i.balance > 0 ? `${i18n.col.due} ${formatDate(i.dueDate)}` : null].filter(Boolean).join(' · ')}</span>
                      <span className="lead-card-meta">
                        <span className="print-strong">{credit ? `− ${inr2(i.total)}` : inr2(i.total)}</span>
                        {!credit && i.balance > 0 && <span className={late ? 'text-danger' : undefined}>{`${i18n.balance} ${inr2(i.balance)} · ${i18n.portalPay}`}</span>}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </PortalCard>
      )}
      {d.payments.length + (d.refunds ?? []).length > 0 && (
        <PortalCard id="pc-payments" title={i18n.portalPayments}>
          <ul className="tool-list">
            {[...d.payments].sort((a, b) => b.date.localeCompare(a.date) || (b.number ?? '').localeCompare(a.number ?? '')).map((p, n) => (
              <li key={`${p.number ?? n}-${p.date}-${p.amount}`} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{p.number ?? i18n.paymentTypes.advance}</span>
                  <span className="muted">{[formatDate(p.date), i18n.modes[p.mode] ?? p.mode].join(' · ')}</span>
                </span>
                <span>{inr2(p.amount)}</span>
              </li>
            ))}
            {(d.refunds ?? []).map((f) => (
              <li key={f.number} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{`${i18n.refundedLabel} ${f.number}`}</span>
                  <span className="muted">{[formatDate(f.refundedOn), i18n.modes[f.mode] ?? f.mode, f.reference].filter(Boolean).join(' · ')}</span>
                </span>
                <span>{`− ${inr2(f.amount)}`}</span>
              </li>
            ))}
          </ul>
        </PortalCard>
      )}
    </>
  );
}

function VendorSections({ d }: { d: VendorData }) {
  const v = d.vendor;
  const today = todayIst();
  const open = v.orders.filter((o) => o.status !== 'received');
  const snags = v.snags.reduce((s, x) => s + x.open, 0);
  return (
    <>
      <Figures items={[{ label: t.owedToYou, value: inr2(v.owed) }, { label: t.openOrders, value: open.length }, snags > 0 && { label: t.openSnags, value: snags }]} />
      <PortalCard id="pc-orders" title={t.orders}>
        {v.orders.length === 0 ? (
          <p className="muted">{t.noOrders}</p>
        ) : (
          <ul className="tool-list">
            {v.orders.map((o) => {
              const state = o.status !== 'sent' ? null : o.declined ? t.orderDeclined : !o.acknowledged && o.percent === null ? t.orderNew : o.percent === null ? t.orderAccepted : t.orderDone(o.percent);
              return (
                <li key={o.token} className="tool-row">
                  <span className="tool-main">
                    <a href={`/po/${o.token}`} className="strong">{o.number}</a>
                    <span className="muted">{[formatDate(o.orderDate), o.expectedDate && o.status !== 'received' ? t.deliverBy(formatDate(o.expectedDate)) : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="tool-amount strong">{inr2(o.total)}</span>
                  <Lozenge appearance={o.status === 'received' ? 'success' : o.declined ? 'removed' : state === t.orderNew ? 'moved' : 'inprogress'}>{state ?? labels.purchase.status[o.status]}</Lozenge>
                </li>
              );
            })}
          </ul>
        )}
      </PortalCard>
      {v.snags.length > 0 && (
        <PortalCard id="pc-snags" title={t.snags}>
          <ul className="tool-list">
            {v.snags.map((s) => (
              <li key={s.token} className="tool-row">
                <span className="tool-main">
                  <a href={`/snags/${s.token}`} className="strong">{s.project}</a>
                </span>
                <span className="muted">{t.snagsOpen(s.open)}</span>
              </li>
            ))}
          </ul>
        </PortalCard>
      )}
      <PortalCard id="pc-bills" title={t.bills}>
        {v.bills.length + v.uploads.length === 0 ? (
          <p className="muted">{t.noBills}</p>
        ) : (
          <ul className="tool-list">
            {v.uploads.map((b, n) => (
              <li key={`u-${b.billNumber}-${n}`} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{b.billNumber}</span>
                  <span className="muted">{[formatDate(b.billDate), b.reason].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="tool-amount strong">{inr2(b.amount)}</span>
                <Lozenge appearance={b.status === 'rejected' ? 'removed' : 'inprogress'}>{b.status === 'rejected' ? t.billSentBack : t.billChecking}</Lozenge>
              </li>
            ))}
            {v.bills.map((b, n) => (
              <li key={`b-${b.billNumber}-${n}`} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{b.billNumber ?? '—'}</span>
                  <span className={b.balance > 0 && b.dueDate && b.dueDate < today ? 'text-danger' : 'muted'}>{[formatDate(b.billDate), b.balance > 0 ? t.billDue(inr2(b.balance)) : null].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="tool-amount strong">{inr2(b.total)}</span>
                <Lozenge appearance={b.balance > 0 ? 'inprogress' : 'success'}>{b.balance > 0 ? i18n.portalDue : t.billPaid}</Lozenge>
              </li>
            ))}
          </ul>
        )}
      </PortalCard>
      {v.payments.length > 0 && (
        <PortalCard id="pc-vpay" title={t.payments}>
          <ul className="tool-list">
            {v.payments.map((p, n) => (
              <li key={`${p.date}-${p.amount}-${n}`} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{formatDate(p.date)}</span>
                  <span className="muted">{[p.billNumber, p.reference, p.tds > 0 ? t.tds(inr2(p.tds)) : null].filter(Boolean).join(' · ')}</span>
                </span>
                <span>{inr2(p.amount)}</span>
              </li>
            ))}
          </ul>
        </PortalCard>
      )}
    </>
  );
}

function Messages({ token }: { token: string }) {
  const q = useQuery({ queryKey: ['portal-messages', token], queryFn: () => api<{ messages: PortalMessage[] }>(`/api/public/portal/${token}/messages`) });
  return (
    <PortalCard id="pc-msg" title={labels.portalMessages.title}>
      <p className="muted">{labels.portalMessages.intro}</p>
      <ErrorNotice error={q.error} />
      <PortalThread
        messages={q.data?.messages ?? []}
        side="client"
        onSend={async (body) => {
          await api(`/api/public/portal/${token}/messages`, { method: 'POST', json: { body } });
          await q.refetch();
        }}
      />
    </PortalCard>
  );
}
