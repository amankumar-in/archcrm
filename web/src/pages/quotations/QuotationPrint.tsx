import Button, { LinkButton } from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { TextAreaField, TextField } from '../../components/fields';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatFullDate, formatPhone } from '../../lib/leads';
import { lineAmount, quoteTotals, sectionTotals, units } from '../../lib/quote-math';
import { inr2, inrSigned, quoteNumber, type QuoteDetail } from '../../lib/quotations';
import { labels } from '../../labels';
import { PAPER, usePaperTheme } from '../../components/paper';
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
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return (
    <QuoteSheet
      data={query.data}
      logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`}
      toolbar={<LinkButton href={`/app/quotations/${query.data.quotation.id}`}>{labels.common.close}</LinkButton>}
    />
  );
}

/** The client's view-only link, opened from WhatsApp without signing in. */
export function SharedQuotation() {
  const { token = '' } = useParams();
  const query = useQuery({
    queryKey: ['shared-quote', token],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/public/quotations/${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error(res.status === 404 ? t.linkNotFound : labels.common.errorGeneric);
      return (await res.json()) as QuoteDetail;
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
  const q = query.data.quotation;
  const expired = Boolean(q.validUntil && q.validUntil < new Date().toISOString().slice(0, 10));
  return (
    <QuoteSheet
      data={query.data}
      logoUrl={`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/logo`}
      notice={q.status === 'superseded' ? t.newerVersion : null}
      toolbar={q.status === 'sent' && !expired ? <ClientDecision token={token} data={query.data} onDone={() => void query.refetch()} /> : q.status === 'accepted' ? <span className="print-decided">{t.clientThanksAccepted}</span> : q.status === 'rejected' ? <span className="print-decided">{t.clientThanksRejected}</span> : undefined}
    />
  );
}

/** Draw a signature with finger or mouse (PandaDoc's e-signature); gives a PNG data URL. */
function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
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
      <span className="field-label">{t.signHere}</span>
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
    </div>
  );
}

/** Accept or decline from the client's link (Zoho's customer portal). */
function ClientDecision({ token, data, onDone }: { token: string; data: QuoteDetail; onDone: () => void }) {
  const optional = data.items.filter((i) => i.optional);
  const [open, setOpen] = useState<'accepted' | 'rejected' | null>(null);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(optional.filter((o) => o.selected !== false && o.id).map((o) => o.id!)));
  const [signature, setSignature] = useState<string | null>(null);
  // The total the client agrees to includes the optional items they tick, worked out as the server will.
  const q = data.quotation;
  const total = inr2(
    quoteTotals(
      data.items.map((i) => (i.optional ? { ...i, selected: picked.has(i.id!) } : i)),
      data.firm.state,
      q.placeOfSupply,
      { discountType: q.discountType, discountValue: q.discountValue, adjustment: q.adjustment },
    ).total,
  );
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: open, name, comment: comment || undefined, ...(open === 'accepted' ? { signature: signature ?? undefined, optionalIds: [...picked] } : {}) }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
      setOpen(null);
      onDone();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button appearance="primary" onClick={() => setOpen('accepted')}>{t.clientAccept}</Button>
      <Button onClick={() => setOpen('rejected')}>{t.clientDecline}</Button>
      {open && (
        <ModalDialog onClose={() => setOpen(null)} width="small">
          <ModalHeader>
            <ModalTitle>{open === 'accepted' ? t.clientAcceptTitle : t.clientDeclineTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="form">
              <p>{open === 'accepted' ? t.clientAcceptBody(total) : t.clientDeclineBody}</p>
              <ErrorNotice error={error} />
              {open === 'accepted' && optional.length > 0 && (
                <fieldset className="fieldset stack-sm">
                  <legend className="field-label">{t.pickOptional}</legend>
                  {optional.map((o) => (
                    <Checkbox
                      key={o.id}
                      label={`${o.description} · ${inr2(lineAmount(o))}`}
                      isChecked={picked.has(o.id!)}
                      onChange={(e) => {
                        const next = new Set(picked);
                        if (e.currentTarget.checked) next.add(o.id!);
                        else next.delete(o.id!);
                        setPicked(next);
                      }}
                    />
                  ))}
                </fieldset>
              )}
              <TextField id="cd-name" label={t.clientName} required value={name} onChange={setName} autoComplete="name" />
              {open === 'accepted' && <SignaturePad onChange={setSignature} />}
              <TextAreaField id="cd-comment" label={t.clientComment} value={comment} onChange={setComment} />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setOpen(null)}>{labels.common.cancel}</Button>
            <Button appearance={open === 'accepted' ? 'primary' : 'danger'} isLoading={busy} isDisabled={!name.trim() || (open === 'accepted' && !signature)} onClick={() => void submit()}>
              {open === 'accepted' ? t.clientAccept : t.clientDecline}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

export function QuoteSheet({ data, logoUrl, toolbar, notice, embedded }: { data: QuoteDetail; logoUrl: string; toolbar?: ReactNode; notice?: string | null; embedded?: boolean }) {
  usePaperTheme();
  const states = useFirmTypes().data?.states ?? [];
  const { quotation: q, items, firm } = data;
  const totals = quoteTotals(items, firm.state, q.placeOfSupply, { discountType: q.discountType, discountValue: q.discountValue, adjustment: q.adjustment });
  const rooms = sectionTotals(items);
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
  const roomName = (section: string) => section || t.unsectioned;
  const taxed = totals.taxBreakup.filter((b) => b.rate > 0);
  const numbered = new Map(items.map((i, index) => [i, index + 1]));
  // Number lines in printed order (room by room).
  let counter = 0;
  for (const room of rooms) for (const i of items) if (i.section === room.section) numbered.set(i, ++counter);

  const sheet = (
      <article className={embedded ? 'print-sheet print-sheet-embedded' : 'print-sheet'} {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={logoUrl} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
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
          {q.clientAddress && <p>{q.clientAddress}</p>}
          {q.clientPhone && <p>{formatPhone(q.clientPhone)}</p>}
          {q.clientEmail && <p>{q.clientEmail}</p>}
          {q.siteAddress && <p>{`${t.siteAddress}: ${q.siteAddress}`}</p>}
          {q.clientGstin && <p>{`GSTIN ${q.clientGstin}`}</p>}
          {q.placeOfSupply && <p>{`${t.placeOfSupply}: ${stateName(q.placeOfSupply)}`}</p>}
          <p className="print-title">
            {`${t.subject}: `}
            <span className="print-strong">{q.title}</span>
          </p>
        </section>
        {q.scope && (
          <section className="print-terms">
            <h3>{t.scope}</h3>
            <p className="prewrap-inline">{q.scope}</p>
          </section>
        )}

        {rooms.length > 1 && (
          <section className="print-summary">
            <h3>{t.roomSummary}</h3>
            <table className="print-table">
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.section || '_'}>
                    <td>{roomName(r.section)}</td>
                    <td className="num">{inr2(r.amount)}</td>
                  </tr>
                ))}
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
              <th>{t.hsn}</th>
              <th className="num">{t.qty}</th>
              <th className="num">{t.rate}</th>
              <th className="num">{t.discount}</th>
              <th className="num">{t.gst}</th>
              <th className="num">{t.amount}</th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <Fragment key={room.section || '_'}>
                <tr className="print-section">
                  <td colSpan={8}>{roomName(room.section)}</td>
                </tr>
                {items
                  .filter((i) => i.section === room.section)
                  .map((i) => (
                    <tr key={i.id ?? `${room.section}-${numbered.get(i)}`}>
                      <td className="print-cell-sno">{numbered.get(i)}</td>
                      <td className="prewrap-inline print-cell-desc">
                        {i.description}
                        {i.lengthFt && i.widthFt ? <span className="print-sub">{` (${i.lengthFt} × ${i.widthFt} ft)`}</span> : null}
                        {i.optional && <span className="print-sub">{` · ${i.selected === false ? t.optionalNotIncluded : t.optional}`}</span>}
                        {i.details && <span className="print-details">{i.details}</span>}
                      </td>
                      <td className="print-cell-meta" data-label={i.hsnSac ? t.hsn : undefined}>{i.hsnSac ?? ''}</td>
                      <td className="num print-cell-meta">{`${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                      <td className="num print-cell-meta" data-label="×">{inr2(i.rate)}</td>
                      <td className={i.discountPercent ? 'num print-cell-meta' : 'num print-cell-empty'} data-label={i.discountPercent ? t.discount : undefined}>{i.discountPercent ? `${i.discountPercent}%` : ''}</td>
                      <td className="num" data-label={t.gst}>{`${Number(i.gstRate)}%`}</td>
                      <td className={i.optional && i.selected === false ? 'num print-struck print-cell-amount' : 'num print-cell-amount'}>{inr2(lineAmount(i))}</td>
                    </tr>
                  ))}
                <tr className="print-subtotal">
                  <td colSpan={7}>{`${t.roomTotal}: ${roomName(room.section)}`}</td>
                  <td className="num">{inr2(room.amount)}</td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>

        {taxed.length > 0 && (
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
              <tr>
                <td>{t.taxable}</td>
                <td className="num">{inr2(totals.taxable)}</td>
              </tr>
              {totals.interState ? (
                <tr>
                  <td>{t.igst}</td>
                  <td className="num">{inr2(totals.igst)}</td>
                </tr>
              ) : (
                <>
                  <tr>
                    <td>{t.cgst}</td>
                    <td className="num">{inr2(totals.cgst)}</td>
                  </tr>
                  <tr>
                    <td>{t.sgst}</td>
                    <td className="num">{inr2(totals.sgst)}</td>
                  </tr>
                </>
              )}
              {totals.adjustment !== 0 && (
                <tr>
                  <td>{t.adjustment}</td>
                  <td className="num">{inrSigned(totals.adjustment)}</td>
                </tr>
              )}
              <tr>
                <td>{t.roundOff}</td>
                <td className="num">{inrSigned(totals.roundOff)}</td>
              </tr>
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
        <footer className="print-signs">
          <div className="print-sign">
            <p>{t.clientAcceptance}</p>
            {q.signature && <img className="print-signature" src={q.signature} alt={t.signedBy(q.signedName ?? '')} />}
            <p className="print-sign-line">{q.signedName && q.signedAt ? t.signedBy(`${q.signedName}, ${formatFullDate(q.signedAt.slice(0, 10))}`) : t.clientSignature}</p>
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
