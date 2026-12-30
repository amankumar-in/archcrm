import { Counter } from '../../ui/Counter';
// The client's quotation page (PandaDoc's recipient view, Zoho's customer portal): branded header, a clear
// summary with the total, readable room sections, optional items the client can include, the price summary,
// payment plan and terms, and a sticky Accept / Decline bar. The PDF view (QuoteSheet) stays for printing.
import { ClientQuoteVisuals } from './QuoteVisuals';
import Button, { LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { PhoneIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useState } from 'react';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { PAPER, usePaperTheme } from '../../components/paper';
import { API_URL } from '../../config';
import { formatFullDate, formatPhone } from '../../lib/leads';
import { lineAmount, paymentSteps, quoteTotals, sectionTotals, units } from '../../lib/quote-math';
import { inr0, inr2, inrSigned, oneLineAddress, quoteNumber, type ClientMoney, type QuoteDetail, sizeOf, detailsOnce, specOf } from '../../lib/quotations';
import { labels } from '../../labels';
import { rupeesInWords, SignaturePad } from './QuotationPrint';

const t = labels.quotes;
const c = labels.quotes.cq;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const todayIso = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function ClientQuote({ data, token, logoUrl, onChanged }: { data: QuoteDetail; token: string; logoUrl: string; onChanged: () => void }) {
  usePaperTheme();
  const { quotation: q, firm } = data;
  const [picked, setPicked] = useState<Set<string>>(() => new Set(data.items.filter((i) => i.optional && i.selected !== false && i.id).map((i) => i.id!)));
  const [open, setOpen] = useState<'accepted' | 'rejected' | null>(null);
  const deciding = q.status === 'sent';
  const today = todayIso();
  const expired = Boolean(q.validUntil && q.validUntil < today);
  const extra = data as QuoteDetail & { attachments?: Array<{ id: string; fileName: string; sizeBytes: number }>; comments?: Array<{ text: string; at: string }>; canDecide?: boolean };
  const canDecide = deciding && !expired && extra.canDecide !== false;
  // Lines the firm lets the client size (PandaDoc's editable quantity), with a − / + stepper.
  const [qty, setQty] = useState<Record<string, number>>({});
  // While deciding, ticked optional items count; afterwards the saved choice does.
  const items = data.items.map((i) => {
    const sized = canDecide && i.clientQty && i.id && qty[i.id] ? { ...i, quantity: qty[i.id] ?? i.quantity } : i;
    return sized.optional ? { ...sized, selected: canDecide ? picked.has(i.id!) : i.selected !== false } : sized;
  });
  const opts = { discountType: q.discountType, discountValue: q.discountValue, adjustment: q.adjustment, shipping: { amount: Number(q.shipping ?? 0), gstRate: Number(q.shippingGstRate ?? 18) } };
  const totals = quoteTotals(items, firm.state, q.placeOfSupply, opts);
  const rooms = sectionTotals(items);
  const status = q.status === 'accepted' ? 'accepted' : q.status === 'rejected' ? 'declined' : q.status === 'superseded' ? 'older' : expired ? 'expired' : 'awaiting';
  const statusAppearance = { accepted: 'success', declined: 'removed', older: 'default', expired: 'moved', awaiting: 'inprogress' } as const;
  const firmName = firm.legalName || firm.name;
  const [asking, setAsking] = useState(false);
  // Before the client answers, the steps follow the total on the page. Once accepted the server says what each step is,
  // what has come in and what is left to pay now.
  const money = data.money ?? null;
  const plan = money?.steps.length ? money.steps : paymentSteps(q.paymentTerms, totals.total).map((x) => ({ ...x, received: 0, due: false }));
  const contactPhone = firm.phone ? formatPhone(firm.phone) : null;

  return (
    <div className="cq" {...PAPER}>
      <header className="cq-brand">
        <div className="cq-brand-inner">
          <div className="cq-firm">
            {firm.hasLogo && <img className="cq-logo" src={logoUrl} alt="" />}
            <div>
              <span className="cq-firm-name">{firmName}</span>
              <span className="cq-firm-meta">{[oneLineAddress([firm.addressLine, firm.city].filter(Boolean).join('\n')), firm.gstin ? `GSTIN ${firm.gstin}` : null].filter(Boolean).join(' · ')}</span>
            </div>
          </div>
          <div className="cq-brand-actions">
            {firm.phone && <LinkButton href={`tel:${firm.phone}`} iconBefore={PhoneIcon}>{contactPhone}</LinkButton>}
            {firm.email && <LinkButton href={`mailto:${firm.email}`}>{firm.email}</LinkButton>}
            <LinkButton href={`/q/${token}?print=1`} target="_blank">{c.download}</LinkButton>
          </div>
        </div>
      </header>

      <main className="cq-main">
        {q.status === 'accepted' && q.signedName && (
          <div className="cq-banner cq-banner-ok" role="status">
            {q.signature && <img className="cq-signature" src={q.signature} alt="" />}
            <span>{c.acceptedBanner(q.signedName, q.signedAt ? formatFullDate(q.signedAt) : '')}</span>
            {q.confirmation && <span className="confirm-words">{`${q.confirmation} ${t.clientTotal(inr2(q.total))}`}</span>}
          </div>
        )}
        {q.status === 'rejected' && <div className="cq-banner" role="status">{c.declinedBanner}</div>}
        {q.status === 'superseded' && (
          <div className="cq-banner" role="status">{data.newer ? <>{t.newerSent} <a href={`/q/${data.newer}`}>{t.seeNewer}</a></> : t.newerVersion}</div>
        )}

        <section className="cq-hero" aria-labelledby="cq-title">
          <div className="cq-hero-main">
            <span className="cq-eyebrow">{`${quoteNumber(q.number, q.version)} · ${formatFullDate(q.quoteDate)}`}</span>
            <h1 id="cq-title" className="cq-title">{q.title}</h1>
            <p className="cq-for">{c.quotationFor(q.clientName)}</p>
            {(q.siteAddress || q.clientAddress) && <p className="cq-muted">{oneLineAddress(q.siteAddress || q.clientAddress)}</p>}
            <div className="cq-chips">
              <Lozenge appearance={statusAppearance[status]}>{c[status]}</Lozenge>
              {q.validUntil && (q.status === 'sent' || q.status === 'draft') && <span className="cq-muted">{expired ? c.expiredOn(formatFullDate(q.validUntil)) : c.validFor(daysBetween(today, q.validUntil))}</span>}
              {q.workTypeName && <span className="cq-muted">{[q.workTypeName, q.tierName].filter(Boolean).join(' · ')}</span>}
            </div>
          </div>
          <div className="cq-hero-total">
            <span className="cq-total-label">{t.total}</span>
            <span className="cq-total">{inr0(totals.total)}</span>
            <span className="cq-muted">{c.inclGst}</span>
          </div>
        </section>

        <ClientQuoteVisuals token={token} />

        {q.status === 'accepted' && (
          <section className="cq-card cq-next" aria-labelledby="cq-next">
            <h2 id="cq-next" className="cq-h2">{!money || money.due > 0 || !plan.length ? c.nextTitle : money.cancelled || plan.every((x) => x.received + 0.5 >= x.amount) ? c.payments : c.nextPayment}</h2>
            <NextPayment plan={plan} money={money} />
            {(money?.due ?? 0) > 0 && (firm.bank.number || firm.bank.upi) && (
              <dl className="cq-bank">
                <dt>{c.bank}</dt>
                <dd>{[firm.bank.name, firm.bank.bank, firm.bank.number ? `A/c ${firm.bank.number}` : null, firm.bank.ifsc ? `IFSC ${firm.bank.ifsc}` : null, firm.bank.upi ? `UPI ${firm.bank.upi}` : null].filter(Boolean).join(' · ')}</dd>
              </dl>
            )}
          </section>
        )}

        {q.scope && (
          <section className="cq-card" aria-labelledby="cq-scope">
            <h2 id="cq-scope" className="cq-h2">{c.scope}</h2>
            <p className="cq-prose">{q.scope}</p>
          </section>
        )}

        <section className="cq-card" aria-labelledby="cq-items">
          <h2 id="cq-items" className="cq-h2">{c.items}</h2>
          {rooms.map((room) => {
            const lines = items.filter((i) => i.section === room.section);
            return (
              <div key={room.section || '_'} className="cq-room">
                {/* One unnamed list needs no heading: its total is the subtotal below. */}
                {(room.section || rooms.length > 1) && (
                  <div className="cq-room-head">
                    <h3 className="cq-h3">{room.section || t.unsectioned}</h3>
                    <span className="cq-room-total">{inr2(room.amount)}</span>
                  </div>
                )}
                <ul className="cq-lines">
                  {lines.map((i, n) => {
                    const off = i.optional && i.selected === false;
                    return (
                      <li key={i.id ?? n} className={`cq-line${i.optional ? ' is-optional' : ''}${off ? ' is-off' : ''}`}>
                        <div className="cq-line-main">
                          <span className="cq-line-name">
                            {i.optional && <span className="cq-tag">{c.optionalItem}</span>}
                            {i.description}
                          </span>
                          {detailsOnce(lines, n) && <span className="cq-line-details">{detailsOnce(lines, n)}</span>}
                          {specOf(lines[n]!) && <span className="cq-line-details">{specOf(lines[n]!)}</span>}
                          <span className="cq-line-meta">
                            {[
                              `${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}${sizeOf(i) ? ` (${sizeOf(i)})` : ''} × ${inr2(i.rate)}`,
                              i.discountAmount ? c.off(inr2(Number(i.discountAmount))) : Number(i.discountPercent) ? c.off(`${Number(i.discountPercent)}%`) : null,
                              `GST ${Number(i.gstRate)}%`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {i.clientQty && canDecide && i.id && (
                            <Counter label={c.changeQty} min={1} max={100000} unit={unitLabel(i.unit)} value={Number(i.quantity)} onChange={(n) => setQty({ ...qty, [i.id!]: n })} />
                          )}
                          {i.optional && canDecide && (
                            <Checkbox
                              label={c.include}
                              isChecked={picked.has(i.id!)}
                              onChange={(e) => {
                                const next = new Set(picked);
                                if (e.currentTarget.checked) next.add(i.id!);
                                else next.delete(i.id!);
                                setPicked(next);
                              }}
                            />
                          )}
                        </div>
                        <span className="cq-line-amount">{inr2(lineAmount(i))}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>

        <div className="cq-grid">
          <section className="cq-card" aria-labelledby="cq-sum">
            <h2 id="cq-sum" className="cq-h2">{c.summary}</h2>
            <dl className="cq-totals">
              <dt>{t.subtotal}</dt>
              <dd>{inr2(totals.subtotal)}</dd>
              {totals.discountTotal > 0 && (
                <>
                  <dt>{t.discountTotal}</dt>
                  <dd>{`− ${inr2(totals.discountTotal)}`}</dd>
                </>
              )}
              {/* Zoho Books: no Taxable value row when it is the same as the subtotal. */}
              {totals.taxable !== totals.subtotal && (
                <>
                  <dt>{t.taxable}</dt>
                  <dd>{inr2(totals.taxable)}</dd>
                </>
              )}
              {totals.taxBreakup
                .filter((b) => b.rate > 0)
                .map((b) => (
                  <Pair key={b.rate} label={totals.interState ? t.igstAt(b.rate) : `${t.cgstAt(b.rate)} + ${t.sgstAt(b.rate)}`} value={inr2(b.tax)} />
                ))}
              {totals.shipping > 0 && <Pair label={c.transport} value={inr2(totals.shipping)} />}
              {totals.adjustment !== 0 && <Pair label={t.adjustment} value={inrSigned(totals.adjustment)} />}
              {totals.roundOff !== 0 && <Pair label={t.roundOff} value={inrSigned(totals.roundOff)} />}
              <dt className="cq-grand">{t.total}</dt>
              <dd className="cq-grand">{inr2(totals.total)}</dd>
            </dl>
            <p className="cq-muted">{`${c.words}: ${rupeesInWords(totals.total)}`}</p>
          </section>

          <div className="cq-side">
            {q.paymentTerms && !money?.cancelled && (
              <section className="cq-card" aria-labelledby="cq-pay">
                <h2 id="cq-pay" className="cq-h2">{c.payment}</h2>
                {plan.length ? (
                  <ol className="cq-plan">
                    {plan.map((x) => (
                      <li key={x.label} className="cq-plan-row">
                        <span>
                          {`${x.percent}% ${x.label}`}
                          {x.received > 0 && <span className="cq-muted cq-plan-got">{x.received + 0.5 >= x.amount ? c.paid : c.paidPart(inr0(x.received))}</span>}
                        </span>
                        <span className="cq-plan-amount">{inr0(x.amount)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="cq-prose">{q.paymentTerms}</p>
                )}
                {q.status !== 'accepted' && (firm.bank.number || firm.bank.upi) && (
                  <dl className="cq-bank">
                    <dt>{c.bank}</dt>
                    <dd>{[firm.bank.name, firm.bank.bank, firm.bank.number ? `A/c ${firm.bank.number}` : null, firm.bank.ifsc ? `IFSC ${firm.bank.ifsc}` : null, firm.bank.upi ? `UPI ${firm.bank.upi}` : null].filter(Boolean).join(' · ')}</dd>
                  </dl>
                )}
              </section>
            )}
            {q.notes && (
              <section className="cq-card" aria-labelledby="cq-notes">
                <h2 id="cq-notes" className="cq-h2">{c.notes}</h2>
                <p className="cq-prose">{q.notes}</p>
              </section>
            )}
          </div>
        </div>

        {q.terms && (
          <details className="cq-card cq-terms">
            <summary className="cq-h2">{c.terms}</summary>
            <p className="cq-prose">{q.terms}</p>
          </details>
        )}

        {(extra.attachments ?? []).length > 0 && (
          <section className="cq-card" aria-labelledby="cq-files">
            <h2 id="cq-files" className="cq-h2">{c.files}</h2>
            <ul className="cq-files">
              {extra.attachments!.map((f) => (
                <li key={f.id}>
                  <a href={`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/files/${f.id}`} target="_blank" rel="noopener noreferrer">{f.fileName}</a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(extra.comments ?? []).length > 0 && (
          <section className="cq-card" aria-labelledby="cq-notes">
            <h2 id="cq-notes" className="cq-h2">{c.yourQuestions}</h2>
            <ul className="cq-files">
              {extra.comments!.map((m) => (
                <li key={m.at}>{`${formatFullDate(m.at)}: ${m.text}`}</li>
              ))}
            </ul>
          </section>
        )}
        <footer className="cq-foot">
          <span>{firmName}</span>
          {canDecide && <button type="button" className="lk cq-foot-ask" onClick={() => setAsking(true)}>{c.ask}</button>}
          {firm.phone && <a href={`tel:${firm.phone}`}>{`${c.questions} ${contactPhone}`}</a>}
          {firm.email && <a href={`mailto:${firm.email}`}>{firm.email}</a>}
        </footer>
      </main>

      {canDecide && (
        <div className="cq-bar" role="region" aria-label={c.awaiting}>
          <div className="cq-bar-inner">
            <div className="cq-bar-total">
              <span className="cq-muted">{t.total}</span>
              <span className="cq-bar-amount">{inr0(totals.total)}</span>
            </div>
            <div className="cq-bar-actions">
              <span className="cq-bar-ask"><Button onClick={() => setAsking(true)}>{c.ask}</Button></span>
              <Button onClick={() => setOpen('rejected')}>{t.clientDecline}</Button>
              <Button appearance="primary" onClick={() => setOpen('accepted')}>{t.clientAccept}</Button>
            </div>
          </div>
        </div>
      )}

      {asking && <QuestionModal token={token} onClose={() => setAsking(false)} />}
      {open && <DecisionModal token={token} kind={open} total={inr2(totals.total)} confirmation={q.confirmation ?? ''} picked={[...picked]} quantities={qty} onClose={() => setOpen(null)} onDone={onChanged} />}
    </div>
  );
}

/** What the client does next about money: only what is still to come in, never what they have already paid. */
function NextPayment({ plan, money }: { plan: ClientMoney['steps']; money: ClientMoney | null }) {
  if (money?.cancelled) return <p>{[c.cancelled, money.received > 0 ? [c.receivedSoFar(inr0(money.received)), money.refunded ? c.refunded(inr0(money.refunded)) : ''].filter(Boolean).join(', ') : ''].filter(Boolean).join(' ')}</p>;
  const got = money && money.received > 0 ? <p className="cq-muted">{c.receivedSoFar(inr0(money.received))}</p> : null;
  const due = plan.filter((x) => x.due);
  if (due.length) {
    return (
      <>
        {due.length > 1 && due[0]!.by ? (
          <p className="cq-ask">{c.toPayAll(inr0(money!.due), formatFullDate(due[0]!.by))}</p>
        ) : due.map((x) => (
          <p key={x.label} className="cq-ask">{c.toPay(x.label, inr0(x.amount - x.received), x.by ? formatFullDate(x.by) : '')}</p>
        ))}
        {got}
        {due[0] === plan[0] && !money?.running && <p className="cq-muted">{c.startOnce}</p>}
      </>
    );
  }
  const later = plan.find((x) => x.received + 0.5 < x.amount);
  if (!plan.length || !money) return <p>{c.nextGeneric}</p>;
  if (!later) return (
    <>
      <p className="cq-ask">{c.paidFull}</p>
      {Boolean(money.refunded) && <p className="cq-muted">{[c.receivedSoFar(inr0(money.received)), c.refunded(inr0(money.refunded!))].join(', ')}</p>}
    </>
  );
  return (
    <>
      <p className="cq-ask">{c.later(later.label, inr0(later.amount - later.received))}</p>
      {got}
    </>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function QuestionModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{c.ask}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        {sent ? (
          <p>{c.askSent}</p>
        ) : (
          <div className="form">
            <ErrorNotice error={error} />
            <TextField id="cq-q-name" label={t.clientName} required value={name} onChange={setName} autoComplete="name" />
            <TextAreaField id="cq-q-msg" label={c.question} required value={message} onChange={setMessage} />
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{sent ? labels.common.close : labels.common.cancel}</Button>
        {!sent && (
          <Button
            appearance="primary"
            isLoading={busy}
            isDisabled={!name.trim() || !message.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await fetch(`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/question`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, message }) });
                if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
                setSent(true);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {c.send}
          </Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

function DecisionModal({ token, kind, total, confirmation, picked, quantities, onClose, onDone }: { token: string; kind: 'accepted' | 'rejected'; total: string; confirmation: string; picked: string[]; quantities: Record<string, number>; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [signature, setSignature] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  // The button always answers: what is missing is said at its own box.
  const [tried, setTried] = useState(false);
  const submit = async () => {
    setTried(true);
    if (!name.trim() || (kind === 'accepted' && !signature)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/public/quotations/${encodeURIComponent(token)}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: kind, name, comment: comment || undefined, ...(kind === 'accepted' ? { signature: signature ?? undefined, optionalIds: picked, quantities } : {}) }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
      onClose();
      onDone();
      // The answer shows at the top of the page, so that is where the client is taken.
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{kind === 'accepted' ? t.clientAcceptTitle : t.clientDeclineTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          {kind === 'accepted' ? (
            <>
              <p className="confirm-words">{confirmation}</p>
              <p>{t.clientAcceptBody(total)}</p>
            </>
          ) : (
            <p>{t.clientDeclineBody}</p>
          )}
          <ErrorNotice error={error} />
          <TextField id="cq-name" label={t.clientName} required value={name} onChange={setName} autoComplete="name" error={tried && !name.trim() ? t.nameMissing : undefined} />
          {kind === 'accepted' && <SignaturePad onChange={setSignature} error={tried && !signature ? t.signMissing : undefined} />}
          <TextAreaField id="cq-comment" label={t.clientComment} value={comment} onChange={setComment} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance={kind === 'accepted' ? 'primary' : 'danger'} isLoading={busy} onClick={() => void submit()}>
          {kind === 'accepted' ? t.clientAccept : t.clientDecline}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
