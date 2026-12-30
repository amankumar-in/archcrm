import Button, { LinkButton } from '../../ui/Button';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useRef, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatFullDate, formatPhone } from '../../lib/leads';
import { lineAmount, paymentSteps, quoteTotals, sectionTotals, units } from '../../lib/quote-math';
import { inr2, inrSigned, oneLineAddress, quoteNumber, type QuoteDetail, setQuotePrefix, sizeOf, detailsOnce, specOf } from '../../lib/quotations';
import { labels } from '../../labels';
import { PAPER, usePaperTheme, usePrintOnOpen } from '../../components/paper';
import { ClientQuote } from './ClientQuote';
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

/** Signed-in print page. */
export function QuotationPrint() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['quotation', id], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`) });
  usePrintOnOpen(Boolean(query.data));
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return (
    <QuoteSheet
      data={query.data}
      logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`}
      toolbar={<LinkButton href={`/app/quotations/${query.data.quotation.id}`}>{labels.common.back}</LinkButton>}
    />
  );
}

/** The client's view-only link, opened from WhatsApp without signing in. */
export function SharedQuotation() {
  const { token = '' } = useParams();
  const printView = new URLSearchParams(window.location.search).get('print') === '1';
  const query = useQuery({
    queryKey: ['shared-quote', token],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/public/quotations/${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error(res.status === 404 ? t.linkNotFound : labels.common.errorGeneric);
      const data = (await res.json()) as QuoteDetail & { firm: { quotePrefix?: string } };
      setQuotePrefix(data.firm.quotePrefix);
      return data;
    },
    retry: false,
  });
  if (query.isPending) return <Loading />;
  if (!query.data) {
    return (
      <div className="print-page">
        <div className="print-notice">
          <ErrorNotice error={query.error} />
        </div>
      </div>
    );
  }
  // The client sees the quotation page; ?print=1 opens the paper version for saving as PDF.
  if (!printView) {
    return <ClientQuote data={query.data} token={token} logoUrl={`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/logo`} onChanged={() => void query.refetch()} />;
  }
  return (
    <QuoteSheet
      data={query.data}
      logoUrl={`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/logo`}
      notice={query.data.quotation.status === 'superseded' ? t.newerVersion : null}
    />
  );
}

/** Draw a signature with finger or mouse (PandaDoc's e-signature); gives a PNG data URL. */
export function SignaturePad({ onChange, error }: { onChange: (dataUrl: string | null) => void; error?: string | undefined }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const ctx = () => {
    const c = ref.current!.getContext('2d')!;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.strokeStyle = getComputedStyle(ref.current!).color;
    return c;
  };
  return (
    <div className="field">
      <span className="field-label">{t.signHere}<span className="required" aria-hidden="true"> *</span></span>
      <canvas
        ref={ref}
        className="signature-pad"
        width={600}
        height={180}
        aria-label={t.signHere}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const p = point(e);
          const c = ctx();
          c.beginPath();
          c.moveTo(p.x, p.y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const p = point(e);
          const c = ctx();
          c.lineTo(p.x, p.y);
          c.stroke();
        }}
        onPointerUp={() => {
          drawing.current = false;
          onChange(ref.current!.toDataURL('image/png'));
        }}
      />
      <span>
        <Button
          appearance="subtle"
          spacing="compact"
          onClick={() => {
            ref.current!.getContext('2d')!.clearRect(0, 0, 600, 180);
            onChange(null);
          }}
        >
          {t.clearSignature}
        </Button>
      </span>
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  );
}

export function QuoteSheet({ data, logoUrl, toolbar, notice, embedded }: { data: QuoteDetail; logoUrl: string; toolbar?: ReactNode; notice?: string | null; embedded?: boolean }) {
  usePaperTheme();
  const states = useFirmTypes().data?.states ?? [];
  const { quotation: q, firm } = data;
  // "Hide zero-value line items" keeps ₹0 lines off the printed copy (they stay in the editor).
  const items = firm.quoteHideZero ? data.items.filter((i) => lineAmount(i) > 0) : data.items;
  // A column of nothing only squeezes the rest.
  const discounted = items.some((i) => Number(i.discountPercent) > 0 || Number((i as { discountAmount?: number | null }).discountAmount ?? 0) > 0);
  const coded = items.some((i) => i.hsnSac);
  const columns = 6 + (discounted ? 1 : 0) + (coded ? 1 : 0);
  const template = firm.quoteTemplate ?? 'standard';
  const totals = quoteTotals(items, firm.state, q.placeOfSupply, { discountType: q.discountType, discountValue: q.discountValue, adjustment: q.adjustment, shipping: { amount: Number(q.shipping ?? 0), gstRate: Number(q.shippingGstRate ?? 18) } });
  // The same steps and rupees as the client's page, the project and its invoices.
  const steps = data.money?.steps.length && !data.money.cancelled ? data.money.steps : paymentSteps(q.paymentTerms, totals.total).map((x) => ({ ...x, received: 0 }));
  const otherTerms = (q.paymentTerms ?? '').split('\n').filter((x) => x.trim() && !/^\s*\d+(?:\.\d+)?\s*%/.test(x)).join('\n');
  const rooms = sectionTotals(items);
  // A quotation with no section headings is one plain list: no "Other items" heading and no section total.
  const sectioned = rooms.some((r) => r.section);
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
  const roomName = (section: string) => section || t.unsectioned;
  const taxed = totals.taxBreakup.filter((b) => b.rate > 0);
  const oneRate = (half: number) => (taxed.length === 1 ? ` ${taxed[0]!.rate / half}%` : '');
  const numbered = new Map(items.map((i, index) => [i, index + 1]));
  // Number lines in printed order (room by room).
  let counter = 0;
  for (const room of rooms) for (const i of items) if (i.section === room.section) numbered.set(i, ++counter);

  const sheet = (
      <article className={`${embedded ? 'print-sheet print-sheet-embedded' : 'print-sheet'} print-tpl-${template} print-accent-${firm.quoteAccent ?? 'blue'}`} {...PAPER}>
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
            <h2>{t.printTitle}</h2>
            <p>{quoteNumber(q.number, q.version)}</p>
            <p>{`${t.quoteDate}: ${formatFullDate(q.quoteDate)}`}</p>
            {q.validUntil && <p>{`${t.validUntil}: ${formatFullDate(q.validUntil)}`}</p>}
            {q.referenceNumber && <p>{`${t.reference}: ${q.referenceNumber}`}</p>}
            {q.workTypeName && <p>{[q.workTypeName, q.tierName].filter(Boolean).join(' · ')}</p>}
            {q.area ? <p>{`${t.areaBasis[q.areaBasis ?? 'built_up']}: ${Number(q.area).toLocaleString('en-IN')} sq ft`}</p> : null}
          </div>
        </header>
        <section className="print-to">
          <h3>{t.to}</h3>
          <p className="print-strong">{q.clientName}</p>
          {q.clientAddress && <p>{oneLineAddress(q.clientAddress)}</p>}
          {q.clientPhone && <p>{formatPhone(q.clientPhone)}</p>}
          {q.clientEmail && <p>{q.clientEmail}</p>}
          {q.siteAddress && oneLineAddress(q.siteAddress) !== oneLineAddress(q.clientAddress) && <p>{`${t.siteAddress}: ${oneLineAddress(q.siteAddress)}`}</p>}
          {q.clientGstin && <p>{`GSTIN ${q.clientGstin}`}</p>}
          {q.placeOfSupply && <p>{`${t.placeOfSupply}: ${stateName(q.placeOfSupply)}`}</p>}
          {q.title && q.title !== t.printTitle && q.title !== q.clientName && (
            <p className="print-title">
              {`${t.subject}: `}
              <span className="print-strong">{q.title}</span>
            </p>
          )}
        </section>
        {q.scope && (
          <section className="print-terms">
            <h3>{t.scope}</h3>
            <p className="prewrap-inline">{q.scope}</p>
          </section>
        )}

        {rooms.length > 1 && (
          <section className="print-summary">
            <h3>{firm.firmType === 'architecture' || firm.firmType === 'design_build' ? t.summary : t.roomSummary}</h3>
            <table className="print-table">
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.section || '_'}>
                    <td>{roomName(r.section)}</td>
                    <td className="num">{inr2(r.amount)}</td>
                  </tr>
                ))}
                {/* What comes off or goes on between the rooms and the taxable value, so the column adds up. */}
                {totals.docDiscount > 0 && (
                  <tr>
                    <td>{t.discountTotal}</td>
                    <td className="num">{`− ${inr2(totals.docDiscount)}`}</td>
                  </tr>
                )}
                {totals.shipping > 0 && (
                  <tr>
                    <td>{labels.quoteX.transport.replace(' (₹)', '')}</td>
                    <td className="num">{inr2(totals.shipping)}</td>
                  </tr>
                )}
                <tr className="print-section">
                  <td>{t.taxable}</td>
                  <td className="num">{inr2(totals.taxable)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        <table className="print-table print-items">
          <thead>
            <tr>
              <th>{t.sno}</th>
              <th>{t.description}</th>
              {coded && <th>{t.hsn}</th>}
              <th className="num">{t.qty}</th>
              <th className="num">{t.rate}</th>
              {discounted && <th className="num">{t.discount}</th>}
              <th className="num">{t.gst}</th>
              <th className="num">{t.amount}</th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <Fragment key={room.section || '_'}>
                {sectioned && (
                  <tr className="print-section">
                    <td colSpan={columns}>{roomName(room.section)}</td>
                  </tr>
                )}
                {items
                  .filter((i) => i.section === room.section)
                  .map((i, n, inRoom) => (
                    <tr key={i.id ?? `${room.section}-${numbered.get(i)}`}>
                      <td className="print-cell-sno">{numbered.get(i)}</td>
                      <td className="prewrap-inline print-cell-desc">
                        {i.description}
                        {sizeOf(i) && <span className="print-sub">{` (${sizeOf(i)})`}</span>}
                        {i.optional && <span className="print-sub">{` · ${i.selected === false ? t.optionalNotIncluded : t.optional}`}</span>}
                        {detailsOnce(inRoom, n) && <span className="print-details">{detailsOnce(inRoom, n)}</span>}
                        {specOf(inRoom[n]!) && <span className="print-details">{specOf(inRoom[n]!)}</span>}
                      </td>
                      {coded && <td className="print-cell-meta" data-label={i.hsnSac ? t.hsn : undefined}>{i.hsnSac ?? ''}</td>}
                      <td className="num print-cell-meta">{`${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                      <td className="num print-cell-meta" data-label="×">{inr2(i.rate)}</td>
                      {discounted && <td className={i.discountPercent ? 'num print-cell-meta' : 'num print-cell-empty'} data-label={i.discountPercent ? t.discount : undefined}>{i.discountPercent ? `${i.discountPercent}%` : ''}</td>}
                      <td className="num" data-label="GST">{`${Number(i.gstRate)}%`}</td>
                      <td className={i.optional && i.selected === false ? 'num print-struck print-cell-amount' : 'num print-cell-amount'}>{inr2(lineAmount(i))}</td>
                    </tr>
                  ))}
                {sectioned && (
                  <tr className="print-subtotal">
                    <td colSpan={columns - 1}>{`${t.sectionTotal}: ${roomName(room.section)}`}</td>
                    <td className="num">{inr2(room.amount)}</td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>

        {/* With one rate the totals below already say it all. */}
        {taxed.length > 1 && template !== 'compact' && (
          <section className="print-tax">
            <h3>{t.taxTable}</h3>
            <table className="print-table">
              <thead>
                <tr>
                  <th>{t.taxRate}</th>
                  <th className="num">{t.taxableShort}</th>
                  {totals.interState ? (
                    <th className="num">{t.igst}</th>
                  ) : (
                    <>
                      <th className="num">{t.cgst}</th>
                      <th className="num">{t.sgst}</th>
                    </>
                  )}
                  <th className="num">{t.totalTax}</th>
                </tr>
              </thead>
              <tbody>
                {taxed.map((b) => (
                  <tr key={b.rate}>
                    <td>{`${b.rate}%`}</td>
                    <td className="num">{inr2(b.taxable)}</td>
                    {totals.interState ? (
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
            <h3>{t.amountWords}</h3>
            <p>{rupeesInWords(totals.total)}</p>
            {(!data.money || data.money.due > 0) && (firm.bank.number || firm.bank.upi) && (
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
              <tr>
                <td>{t.subtotal}</td>
                <td className="num">{inr2(totals.subtotal)}</td>
              </tr>
              {totals.discountTotal > 0 && (
                <tr>
                  <td>{t.discountTotal}</td>
                  <td className="num">{`− ${inr2(totals.discountTotal)}`}</td>
                </tr>
              )}
              {totals.taxable !== totals.subtotal && (
                <tr>
                  <td>{t.taxable}</td>
                  <td className="num">{inr2(totals.taxable)}</td>
                </tr>
              )}
              {totals.interState ? (
                <tr>
                  <td>{t.igst + oneRate(1)}</td>
                  <td className="num">{inr2(totals.igst)}</td>
                </tr>
              ) : (
                <>
                  <tr>
                    <td>{t.cgst + oneRate(2)}</td>
                    <td className="num">{inr2(totals.cgst)}</td>
                  </tr>
                  <tr>
                    <td>{t.sgst + oneRate(2)}</td>
                    <td className="num">{inr2(totals.sgst)}</td>
                  </tr>
                </>
              )}
              {totals.shipping > 0 && (
                <tr>
                  <td>{labels.quoteX.transport.replace(' (₹)', '')}</td>
                  <td className="num">{inr2(totals.shipping)}</td>
                </tr>
              )}
              {totals.adjustment !== 0 && (
                <tr>
                  <td>{t.adjustment}</td>
                  <td className="num">{inrSigned(totals.adjustment)}</td>
                </tr>
              )}
              {totals.roundOff !== 0 && (
                <tr>
                  <td>{t.roundOff}</td>
                  <td className="num">{inrSigned(totals.roundOff)}</td>
                </tr>
              )}
              <tr className="print-grand">
                <td>{t.total}</td>
                <td className="num">{inr2(totals.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {q.paymentTerms && (
          <section className="print-terms">
            <h3>{t.paymentTerms}</h3>
            {steps.length ? (
              <table className="print-table print-plan">
                <tbody>
                  {steps.map((x) => (
                    <tr key={x.label}>
                      <td>
                        {`${x.percent}% ${x.label}`}
                        {x.received > 0 && <span className="print-sub">{` · ${x.received + 0.5 >= x.amount ? t.cq.paid : t.cq.paidPart(inr2(x.received))}`}</span>}
                      </td>
                      <td className="num">{inr2(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="prewrap-inline">{q.paymentTerms}</p>
            )}
            {steps.length > 0 && otherTerms && <p className="prewrap-inline">{otherTerms}</p>}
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
        {q.confirmation && <p className="print-confirm">{`${q.confirmation} ${t.clientTotal(inr2(q.total))}`}</p>}
        <footer className="print-signs">
          <div className="print-sign">
            <p>{t.clientAcceptance}</p>
            {q.signature && <img className="print-signature" src={q.signature} alt={t.signedBy(q.signedName ?? '')} />}
            <p className="print-sign-line">{q.signedName && q.signedAt ? t.signedBy(`${q.signedName}, ${formatFullDate(q.signedAt)}`) : t.clientSignature}</p>
          </div>
          <div className="print-sign">
            <p>{`For ${firm.legalName || firm.name}`}</p>
            <p className="print-sign-line">{t.signature}</p>
          </div>
        </footer>
      </article>
  );
  if (embedded) return sheet;

  return (
    <div className="print-page">
      <div className="print-toolbar">
        {toolbar}
        <Button appearance="primary" onClick={() => window.print()}>{t.print}</Button>
      </div>
      {notice && (
        <div className="print-notice">
          <SectionMessage appearance="warning">
            <p>{notice}</p>
          </SectionMessage>
        </div>
      )}
      {sheet}
    </div>
  );
}
