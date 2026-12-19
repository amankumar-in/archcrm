import Button, { LinkButton } from '@atlaskit/button/new';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatFullDate } from '../../lib/leads';
import { lineAmount } from '../../lib/quote-math';
import { inr2, quoteNumber, useQuoteOptions, type QuoteDetail } from '../../lib/quotations';
import { labels } from '../../labels';
import { useFirmTypes } from '../auth/fields';

const t = labels.quotes;

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n: number) => (n < 20 ? ones[n]! : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`);
const three = (n: number) => (n >= 100 ? `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${two(n % 100)}` : ''}` : two(n));

/** Indian system: crore, lakh, thousand. 226858 → "Rupees Two Lakh Twenty Six Thousand Eight Hundred Fifty Eight Only". */
export function rupeesInWords(amount: number) {
  let n = Math.round(amount);
  if (n === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(n / 1_00_00_000);
  n %= 1_00_00_000;
  const lakh = Math.floor(n / 1_00_000);
  n %= 1_00_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (n) parts.push(three(n));
  return `Rupees ${parts.join(' ')} Only`;
}

export function QuotationPrint() {
  const { id = '' } = useParams();
  const units = useQuoteOptions().data?.units ?? [];
  const states = useFirmTypes().data?.states ?? [];
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { quotation: q, items, firm, interState } = query.data;
  const sections = [...new Set(items.map((i) => i.section))];
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
  let sno = 0;

  return (
    <div className="print-page">
      <div className="print-toolbar">
        <LinkButton href={`/app/quotations/${q.id}`}>{labels.common.cancel}</LinkButton>
        <Button appearance="primary" onClick={() => window.print()}>{t.print}</Button>
      </div>
      <article className="print-sheet">
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
              <p>{[firm.addressLine, firm.city, stateName(firm.state), firm.pincode].filter(Boolean).join(', ')}</p>
              <p>{[firm.phone, firm.email, firm.website].filter(Boolean).join(' · ')}</p>
              {firm.gstin && <p>{`GSTIN ${firm.gstin}${firm.pan ? ` · PAN ${firm.pan}` : ''}`}</p>}
            </div>
          </div>
          <div className="print-meta">
            <h2>{t.printTitle}</h2>
            <p>{quoteNumber(q.number, q.version)}</p>
            <p>{`${t.quoteDate}: ${formatFullDate(q.quoteDate)}`}</p>
            {q.validUntil && <p>{`${t.validUntil}: ${formatFullDate(q.validUntil)}`}</p>}
          </div>
        </header>
        <section className="print-to">
          <h3>{t.to}</h3>
          <p className="print-strong">{q.clientName}</p>
          {q.clientAddress && <p>{q.clientAddress}</p>}
          {q.clientGstin && <p>{`GSTIN ${q.clientGstin}`}</p>}
          {q.placeOfSupply && <p>{`${t.placeOfSupply}: ${stateName(q.placeOfSupply)}`}</p>}
          <p className="print-title">{`${t.subject}: `}<span className="print-strong">{q.title}</span></p>
        </section>
        <table className="print-table">
          <thead>
            <tr>
              <th>{t.sno}</th>
              <th>{t.description}</th>
              <th>{t.hsn}</th>
              <th className="num">{t.qty}</th>
              <th className="num">{t.rate}</th>
              <th className="num">{t.discount}</th>
              <th className="num">{t.gst}</th>
              <th className="num">{t.amount}</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((section) => [
              section ? (
                <tr key={`s-${section}`} className="print-section">
                  <td colSpan={8}>{section}</td>
                </tr>
              ) : null,
              ...items
                .filter((i) => i.section === section)
                .map((i) => (
                  <tr key={i.id ?? `${section}-${sno}`}>
                    <td>{++sno}</td>
                    <td className="prewrap-inline">{i.description}</td>
                    <td>{i.hsnSac ?? ''}</td>
                    <td className="num">{`${i.quantity.toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                    <td className="num">{inr2(i.rate)}</td>
                    <td className="num">{i.discountPercent ? `${i.discountPercent}%` : ''}</td>
                    <td className="num">{`${i.gstRate}%`}</td>
                    <td className="num">{inr2(lineAmount(i))}</td>
                  </tr>
                )),
            ])}
          </tbody>
        </table>
        <div className="print-bottom">
          <div className="print-words">
            <h3>{t.amountWords}</h3>
            <p>{rupeesInWords(q.total)}</p>
            {(firm.bank.number || firm.bank.upi) && (
              <>
                <h3>{t.bankDetails}</h3>
                {firm.bank.name && <p>{firm.bank.name}</p>}
                {firm.bank.number && <p>{`A/c ${firm.bank.number}${firm.bank.ifsc ? ` · IFSC ${firm.bank.ifsc}` : ''}`}</p>}
                {(firm.bank.bank || firm.bank.branch) && <p>{[firm.bank.bank, firm.bank.branch].filter(Boolean).join(', ')}</p>}
                {firm.bank.upi && <p>{`UPI ${firm.bank.upi}`}</p>}
              </>
            )}
          </div>
          <table className="print-totals">
            <tbody>
              <tr><td>{t.subtotal}</td><td className="num">{inr2(q.subtotal)}</td></tr>
              {q.discountTotal > 0 && <tr><td>{t.discountTotal}</td><td className="num">{`− ${inr2(q.discountTotal)}`}</td></tr>}
              <tr><td>{t.taxable}</td><td className="num">{inr2(q.taxable)}</td></tr>
              {interState ? (
                <tr><td>{t.igst}</td><td className="num">{inr2(q.igst)}</td></tr>
              ) : (
                <>
                  <tr><td>{t.cgst}</td><td className="num">{inr2(q.cgst)}</td></tr>
                  <tr><td>{t.sgst}</td><td className="num">{inr2(q.sgst)}</td></tr>
                </>
              )}
              <tr><td>{t.roundOff}</td><td className="num">{inr2(q.roundOff)}</td></tr>
              <tr className="print-grand"><td>{t.total}</td><td className="num">{inr2(q.total)}</td></tr>
            </tbody>
          </table>
        </div>
        {q.paymentTerms && (
          <section className="print-terms">
            <h3>{t.paymentTerms}</h3>
            <p className="prewrap-inline">{q.paymentTerms}</p>
          </section>
        )}
        {q.terms && (
          <section className="print-terms">
            <h3>{t.terms}</h3>
            <p className="prewrap-inline">{q.terms}</p>
          </section>
        )}
        {q.notes && (
          <section className="print-terms">
            <p className="prewrap-inline">{q.notes}</p>
          </section>
        )}
        <footer className="print-sign">
          <p>{`For ${firm.legalName || firm.name}`}</p>
          <p className="print-sign-line">{t.signature}</p>
        </footer>
      </article>
    </div>
  );
}
