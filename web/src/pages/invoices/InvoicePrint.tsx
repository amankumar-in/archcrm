import { goToPayu, type PayuForm } from '../../lib/payu';
import SectionMessage from '@atlaskit/section-message';
import Button, { LinkButton } from '../../ui/Button';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { upiLink, type InvoiceDetail } from '../../lib/invoices';
import { formatFullDate, formatPhone } from '../../lib/leads';
import { lineAmount, units } from '../../lib/quote-math';
import { inr2, inrSigned, oneLineAddress } from '../../lib/quotations';
import { labels } from '../../labels';
import { PAPER, usePaperTheme, usePrintOnOpen } from '../../components/paper';
import { useFirmTypes } from '../auth/fields';
import { rupeesInWords } from '../quotations/QuotationPrint';

const t = labels.invoices;
const q = labels.quotes;

export function InvoicePrint() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['invoices', 'detail', id], queryFn: () => api<InvoiceDetail>(`/api/invoices/${id}`) });
  usePrintOnOpen(Boolean(query.data));
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <InvoiceSheet data={query.data} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} toolbar={<LinkButton href={`/app/invoices/${id}`}>{labels.common.back}</LinkButton>} />;
}

export function SharedInvoice() {
  const { token = '' } = useParams();
  const query = useQuery({ queryKey: ['public-invoice', token], queryFn: () => api<InvoiceDetail>(`/api/public/invoices/${token}`) });
  useEffect(() => {
    if (query.data) document.title = t.sharedTitle(query.data.firm.legalName || query.data.firm.name);
  }, [query.data]);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  // Back from PayU: say how the payment went above the invoice.
  const paid = new URLSearchParams(window.location.search).get('paid');
  return (
    <>
      {paid === '1' && <SectionMessage appearance="success"><p>{t.paidOnlineDone}</p></SectionMessage>}
      {paid === 'failed' && <SectionMessage appearance="error"><p>{t.paidOnlineFailed}</p></SectionMessage>}
      <InvoiceSheet data={query.data} logoUrl={`${API_URL}/api/public/invoices/${token}/logo`} showPay token={token} />
    </>
  );
}

/** The e-invoice's signed QR from the IRP, as GST rules require on the printed invoice. */
function IrnQr({ value }: { value: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(value, { margin: 1, width: 220, errorCorrectionLevel: 'L' }).then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [value]);
  return src ? <img className="print-qr" src={src} alt={t.irnQr} /> : null;
}

function UpiQr({ value }: { value: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(value, { margin: 1, width: 240, errorCorrectionLevel: 'M' }).then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [value]);
  return src ? <img className="print-qr" src={src} alt={t.scanToPay} /> : null;
}

export function InvoiceSheet({ data, logoUrl, toolbar, showPay, embedded, token }: { data: InvoiceDetail; logoUrl: string; toolbar?: ReactNode; showPay?: boolean; embedded?: boolean; token?: string }) {
  usePaperTheme();
  const states = useFirmTypes().data?.states ?? [];
  const { invoice: inv, items, firm } = data;
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const stateCode = (key: string | null) => states.find((s) => s.key === key)?.code;
  const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
  const taxed = data.taxBreakup.filter((b) => b.rate > 0);
  const oneRate = (half: number) => (taxed.length === 1 ? ` ${taxed[0]!.rate / half}%` : '');
  const isTax = inv.kind === 'tax';
  const isCredit = inv.kind === 'credit_note';
  const isDebit = inv.kind === 'debit_note';
  // Only what is still to come in: received money, and money the client has on account, is never asked for again.
  const due = isCredit || inv.status === 'void' ? 0 : data.ask.due;
  const otherSite = inv.siteAddress && oneLineAddress(inv.siteAddress) !== oneLineAddress(inv.clientAddress) ? oneLineAddress(inv.siteAddress) : null;
  const settled = !isCredit && inv.status !== 'void' && due <= 0;
  const upi = firm.bank.upi && due > 0 && inv.status !== 'void' ? upiLink(firm.bank.upi, firm.legalName || firm.name, due, inv.number ?? '') : null;
  const original = isCredit || isDebit ? data.related?.find((r) => r.kind === 'tax') : null;
  const tds = (data.payments ?? []).reduce((s, p) => s + (p.tds ?? 0), 0);
  const template = firm.invoiceTemplate ?? 'standard';
  const isRetainer = inv.kind === 'retainer';
  const irn = inv.irn && !inv.irnCancelledAt ? inv : null;
  const credited = (data.credits ?? []).filter((c) => c.status !== 'draft' && c.status !== 'void').reduce((s, c) => s + Number(c.total), 0);

  // A column of nothing only squeezes the rest.
  const discounted = items.some((i) => Number(i.discountPercent) > 0 || Number(i.discountAmount ?? 0) > 0);
  const coded = items.some((i) => i.hsnSac);
  // Which invoice a note is against stands at the top; older notes carried it here as well.
  const notes = isCredit || isDebit ? (inv.notes ?? '').replace(/^Against \S+ dated \d{4}-\d\d-\d\d\.\s*/, '') : inv.notes;
  // Lines about paying go once there is nothing to pay.
  const terms = settled ? (inv.terms ?? '').split('\n').filter((x) => !t.payTerms.includes(x.trim())).join('\n') : inv.terms;
  const sheet = (
      <article className={`${embedded ? 'print-sheet print-sheet-embedded' : 'print-sheet'} print-tpl-${template}`} {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={logoUrl} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
              {firm.branchName && <p>{firm.branchName}</p>}
              <p>{[firm.addressLine, firm.city, stateName(firm.state), firm.pincode].filter(Boolean).join(', ')}</p>
              <p>{[firm.phone ? formatPhone(firm.phone) : null, firm.email, firm.website].filter(Boolean).join(' · ')}</p>
              {firm.gstin && <p>{`GSTIN ${firm.gstin}${firm.pan ? ` · PAN ${firm.pan}` : ''}`}</p>}
            </div>
          </div>
          <div className="print-meta">
            <h2>{isTax ? t.printTitleTax : isCredit ? t.printTitleCredit : isDebit ? t.printTitleDebit : isRetainer ? t.printTitleRetainer : t.printTitleProforma}</h2>
            {!inv.kind.startsWith('proforma') && <p className="muted">{t.original}</p>}
            <p>{`${isTax ? t.invoiceNo : isCredit ? t.creditNo : isDebit ? t.debitNo : isRetainer ? t.retainerNo : t.proformaNo} ${inv.number ?? t.draftNumber}`}</p>
            {original && <><p>{t.againstInvoice(original.number ?? '')}</p>{original.invoiceDate && <p>{`${t.invoiceDate}: ${formatFullDate(original.invoiceDate)}`}</p>}</>}
            <p>{`${isCredit ? t.creditDate : isDebit ? t.debitDate : t.invoiceDate}: ${formatFullDate(inv.invoiceDate)}`}</p>
            {inv.dueDate && due > 0 && <p>{`${t.payBy}: ${formatFullDate(inv.dueDate)}`}</p>}
            {inv.status === 'void' && <p className="print-strong">{t.status.void}</p>}
            {(isTax || isDebit || isRetainer) && inv.status === 'paid' && data.paid > 0 && <p className="print-strong">{t.paidStamp}</p>}
          </div>
        </header>
        {irn && (
          <section className="print-irn">
            <div>
              <p>{`IRN ${irn.irn}`}</p>
              <p>{`${t.ackNo} ${irn.irnAckNo ?? ''}${irn.irnAckDate ? ` · ${t.ackDate} ${formatFullDate(irn.irnAckDate.slice(0, 10))}` : ''}`}</p>
            </div>
            {irn.irnQr && <IrnQr value={irn.irnQr} />}
          </section>
        )}
        <section className="print-to">
          <h3>{t.client}</h3>
          <p className="print-strong">{inv.clientName}</p>
          {inv.clientAddress && <p className="prewrap-inline">{inv.clientAddress}</p>}
          {inv.clientPhone && <p>{formatPhone(inv.clientPhone)}</p>}
          {inv.clientGstin && <p>{`GSTIN ${inv.clientGstin}`}</p>}
          {otherSite && <p>{`${t.siteAddress}: ${otherSite}`}</p>}
          {inv.placeOfSupply && <p>{`${t.placeOfSupply}: ${stateName(inv.placeOfSupply)}${stateCode(inv.placeOfSupply) ? ` (${stateCode(inv.placeOfSupply)})` : ''}`}</p>}
          {isTax && <p>{t.reverseCharge}</p>}
        </section>

        <table className="print-table print-items">
          <thead>
            <tr>
              <th>{q.sno}</th>
              <th>{q.description}</th>
              {coded && <th>{q.hsn}</th>}
              <th className="num">{q.qty}</th>
              <th className="num">{q.rate}</th>
              {discounted && <th className="num">{q.discount}</th>}
              <th className="num">{q.gst}</th>
              <th className="num">{q.amount}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i, idx) => (
              <tr key={i.id ?? idx}>
                <td className="print-cell-sno">{idx + 1}</td>
                <td className="prewrap-inline print-cell-desc">{i.description}</td>
                {coded && <td className={i.hsnSac ? 'print-cell-meta' : 'print-cell-sno'} data-label={q.hsn}>{i.hsnSac ?? ''}</td>}
                <td className="num print-cell-meta">{`${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                <td className="num print-cell-meta" data-label="×">
                  {inr2(Number(i.rate))}
                </td>
                {discounted && (
                  <td className={Number(i.discountPercent) || Number(i.discountAmount) ? 'num print-cell-meta' : 'num print-cell-sno'} data-label={q.discount}>
                    {Number(i.discountAmount) ? inr2(Number(i.discountAmount)) : Number(i.discountPercent) ? `${Number(i.discountPercent)}%` : ''}
                  </td>
                )}
                <td className="num" data-label="GST">{`${Number(i.gstRate)}%`}</td>
                <td className="num print-cell-amount">{inr2(lineAmount({ quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: Number(i.discountAmount ?? 0), gstRate: 0 }))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* With one rate the totals below already say it all. */}
        {taxed.length > 1 && template !== 'compact' && (
          <section className="print-tax">
            <h3>{q.taxTable}</h3>
            <table className="print-table">
              <thead>
                <tr>
                  <th>{q.taxRate}</th>
                  <th className="num">{q.taxableShort}</th>
                  {data.interState ? (
                    <th className="num">{q.igst}</th>
                  ) : (
                    <>
                      <th className="num">{q.cgst}</th>
                      <th className="num">{q.sgst}</th>
                    </>
                  )}
                  <th className="num">{q.totalTax}</th>
                </tr>
              </thead>
              <tbody>
                {taxed.map((b) => (
                  <tr key={b.rate}>
                    <td>{`${b.rate}%`}</td>
                    <td className="num">{inr2(b.taxable)}</td>
                    {data.interState ? (
                      <td className="num">{`${inr2(b.igst)} (${b.rate}%)`}</td>
                    ) : (
                      <>
                        <td className="num">{`${inr2(b.cgst)} (${b.rate / 2}%)`}</td>
                        <td className="num">{`${inr2(b.sgst)} (${b.rate / 2}%)`}</td>
                      </>
                    )}
                    <td className="num">{inr2(b.tax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <div className="print-bottom">
          <div className="print-words">
            <h3>{q.amountWords}</h3>
            <p>{rupeesInWords(Number(inv.total))}</p>
            {due > 0 && (firm.bank.number || firm.bank.upi) && (
              <>
                <h3>{q.bankDetails}</h3>
                {firm.bank.name && <p>{firm.bank.name}</p>}
                {firm.bank.number && <p>{`A/c ${firm.bank.number}${firm.bank.ifsc ? ` · IFSC ${firm.bank.ifsc}` : ''}`}</p>}
                {(firm.bank.bank || firm.bank.branch) && <p>{[firm.bank.bank, firm.bank.branch].filter(Boolean).join(', ')}</p>}
                {firm.bank.upi && <p>{`UPI ${firm.bank.upi}`}</p>}
              </>
            )}
            {upi && (
              <div className="print-pay">
                <UpiQr value={upi} />
                <p>{`${t.scanToPay} · ${inr2(due)}`}</p>
              </div>
            )}
          </div>
          <table className="print-totals">
            <tbody>
              {/* Subtotal and discount only when a discount makes them differ from the taxable value. */}
              {Number(inv.discountTotal) > 0 && (
                <>
                  <tr>
                    <td>{q.subtotal}</td>
                    <td className="num">{inr2(Number(inv.subtotal))}</td>
                  </tr>
                  <tr>
                    <td>{q.discountTotal}</td>
                    <td className="num">{`− ${inr2(Number(inv.discountTotal))}`}</td>
                  </tr>
                </>
              )}
              <tr>
                <td>{q.taxable}</td>
                <td className="num">{inr2(Number(inv.taxable))}</td>
              </tr>
              {data.interState ? (
                <tr>
                  <td>{q.igst + oneRate(1)}</td>
                  <td className="num">{inr2(Number(inv.igst))}</td>
                </tr>
              ) : Number(inv.cgst) > 0 && (
                <>
                  <tr>
                    <td>{q.cgst + oneRate(2)}</td>
                    <td className="num">{inr2(Number(inv.cgst))}</td>
                  </tr>
                  <tr>
                    <td>{q.sgst + oneRate(2)}</td>
                    <td className="num">{inr2(Number(inv.sgst))}</td>
                  </tr>
                </>
              )}
              {Number(inv.roundOff) !== 0 && (
                <tr>
                  <td>{q.roundOff}</td>
                  <td className="num">{inrSigned(Number(inv.roundOff))}</td>
                </tr>
              )}
              <tr className="print-grand">
                <td>{q.total}</td>
                <td className="num">{inr2(Number(inv.total))}</td>
              </tr>
              {(isTax || isDebit || isRetainer) && (data.paid > 0 || credited > 0 || data.ask.account > 0) && (
                <>
                  {data.paid > 0 && (
                    <tr>
                      <td>{t.received}</td>
                      <td className="num">{`− ${inr2(data.paid - tds)}`}</td>
                    </tr>
                  )}
                  {tds > 0 && (
                    <tr>
                      <td>{t.tdsDeducted}</td>
                      <td className="num">{`− ${inr2(tds)}`}</td>
                    </tr>
                  )}
                  {credited > 0 && (
                    <tr>
                      <td>{t.credited}</td>
                      <td className="num">{`− ${inr2(credited)}`}</td>
                    </tr>
                  )}
                  {data.ask.account > 0 && (
                    <tr>
                      <td>{t.advanceUsed}</td>
                      <td className="num">{`− ${inr2(data.ask.account)}`}</td>
                    </tr>
                  )}
                  <tr className="print-grand">
                    <td>{t.balance}</td>
                    <td className="num">{inr2(data.balance - data.ask.account)}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        {terms && (
          <section className="print-terms">
            <h3>{t.termsText}</h3>
            <p className="prewrap-inline">{terms}</p>
          </section>
        )}
        {notes && (
          <section className="print-terms">
            <p className="prewrap-inline">{notes}</p>
          </section>
        )}
        <footer className="print-signs">
          <div className="print-sign" />
          <div className="print-sign">
            <p>{`For ${firm.legalName || firm.name}`}</p>
            <p className="print-sign-line">{q.signature}</p>
          </div>
        </footer>
      </article>
  );
  if (embedded) return sheet;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        {toolbar}
        {showPay && due > 0 && data.online && token && <PayOnline token={token} label={`${t.payOnline} ${inr2(due)}`} />}
        {showPay && upi && (
          <a className="btn-link btn-link-primary" href={upi}>
            {`${t.payNow} ${inr2(due)}`}
          </a>
        )}
        <Button appearance={showPay && due > 0 && (upi || (data.online && token)) ? 'default' : 'primary'} onClick={() => window.print()}>
          {q.print}
        </Button>
      </div>
      {sheet}
    </div>
  );
}

/** Pay now by UPI, card or net banking on the firm's PayU (or Razorpay) page, when the firm has set up online payment. */
function PayOnline({ token, label }: { token: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <>
      <Button
        appearance="primary"
        isLoading={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await api<{ url?: string; form?: PayuForm }>(`/api/public/invoices/${token}/pay`, { method: 'POST' });
            if (res.form) goToPayu(res.form);
            else if (res.url) window.location.href = res.url;
          } catch (e) {
            setError(e as Error);
            setBusy(false);
          }
        }}
      >
        {label}
      </Button>
      <ErrorNotice error={error} />
    </>
  );
}
