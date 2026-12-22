import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { SelectField } from '../../components/fields';
import { api } from '../../lib/api';
import { compareVersions, type Change, type Field } from '../../lib/quote-compare';
import { units } from '../../lib/quote-math';
import { inr0, inr2, inrSigned, quoteNumber, type QuoteDetail, type QuoteItem } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.quotes;
const c = labels.quoteCompare;

/** Every version of the quotation, and what changed between any two of them. */
export function VersionsPanel({ data, always = false }: { data: QuoteDetail; always?: boolean }) {
  const [open, setOpen] = useState(false);
  const { quotation: q, versions } = data;
  if (versions.length < 2)
    return always ? (
      <Panel title={t.versions}>
        <p className="t-detail">{labels.quoteSent.onlyVersion}</p>
      </Panel>
    ) : null;
  return (
    <Panel title={t.versions}>
      <ul className="followups">
        {versions.map((v) => (
          <li key={v.id} className="followup">
            <Link to={`/app/quotations/${v.id}`} className="followup-main">
              <span className="followup-name">{`${quoteNumber(q.number, v.version)}${v.id === q.id ? ` (${labels.common.thisOne})` : ''}`}</span>
              <span className="followup-when">{`${t.status[v.status]} · ${inr2(v.total)}`}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="quick-actions">
        <Button onClick={() => setOpen(true)}>{c.open}</Button>
      </div>
      {open && <CompareVersions data={data} onClose={() => setOpen(false)} />}
    </Panel>
  );
}

const useVersion = (id: string) => useQuery({ queryKey: ['quotation', id, 'compare'], queryFn: () => api<QuoteDetail>(`/api/quotations/${id}`), staleTime: 0 });

function CompareVersions({ data, onClose }: { data: QuoteDetail; onClose: () => void }) {
  const { quotation: q, versions } = data;
  const at = versions.findIndex((v) => v.id === q.id);
  // This version against the one before it; from the first version, against the one after it.
  const [from, setFrom] = useState(versions[Math.max(0, at - 1)]!.id);
  const [to, setTo] = useState(at > 0 ? q.id : versions[1]!.id);
  const [a, b] = [useVersion(from), useVersion(to)];
  const options = versions.map((v) => ({ key: v.id, label: `${quoteNumber(q.number, v.version)} · ${t.status[v.status]}` }));
  const changes = a.data && b.data ? compareVersions(a.data, b.data) : [];
  const sections = [...new Set(changes.map((x) => x.section))];
  const [qa, qb] = [a.data?.quotation, b.data?.quotation];
  const gst = (x: { cgst: number; sgst: number; igst: number }) => Number(x.cgst) + Number(x.sgst) + Number(x.igst);
  const rows = qa && qb ? ([[t.subtotal, qa.subtotal, qb.subtotal], [t.discount, qa.discountTotal, qb.discountTotal], [c.gst, gst(qa), gst(qb)], [t.total, qa.total, qb.total]] as Array<[string, number, number]>) : [];
  const short = (id: string) => `v${versions.find((v) => v.id === id)?.version ?? ''}`;
  return (
    <ModalDialog onClose={onClose} width="large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{c.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <div className="form-grid form-grid-pair">
            <SelectField id="qc-from" label={c.from} options={options} value={from} onChange={(x) => x && setFrom(x)} />
            <SelectField id="qc-to" label={c.to} options={options} value={to} onChange={(x) => x && setTo(x)} />
          </div>
          <ErrorNotice error={a.error ?? b.error} />
          {!qa || !qb ? (
            !(a.error ?? b.error) && <Loading />
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table quote-compare-totals">
                  <thead>
                    <tr>
                      <th scope="col">{c.amount}</th>
                      <th scope="col" className="num">{short(from)}</th>
                      <th scope="col" className="num">{short(to)}</th>
                      <th scope="col" className="num">{c.difference}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([name, x, y]) => (
                      <tr key={name}>
                        <th scope="row">{name}</th>
                        <td className="num">{inr0(Number(x))}</td>
                        <td className="num">{inr0(Number(y))}</td>
                        <td className="num strong">{Number(y) === Number(x) ? c.same : signed0(Number(y) - Number(x))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {changes.length === 0 ? (
                <p className="muted">{c.noChanges}</p>
              ) : (
                sections.map((s) => (
                  <section key={s} aria-label={s || c.noRoom}>
                    <h3 className="panel-subtitle">{s || c.noRoom}</h3>
                    <ul className="quote-changes">
                      {changes.filter((x) => x.section === s).map((x, i) => (
                        <ChangeRow key={i} change={x} />
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button onClick={onClose}>{labels.common.close}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${inrSigned(n)}`;
const signed0 = (n: number) => `${n > 0 ? '+' : '−'}${inr0(Math.abs(n))}`;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const qty = (i: QuoteItem) => `${Number(i.quantity)} ${unitLabel(i.unit)} × ${inr2(Number(i.rate))}`;
function valueOf(i: QuoteItem, f: Field) {
  switch (f) {
    case 'description': return i.description;
    case 'brand': return i.brand || c.none;
    case 'details': return i.details || c.none;
    case 'size': return i.lengthFt ? `${Number(i.lengthFt)} × ${Number(i.widthFt ?? 0)} ft` : c.none;
    case 'quantity': return `${Number(i.quantity)} ${unitLabel(i.unit)}`;
    case 'unit': return unitLabel(i.unit);
    case 'rate': return inr2(Number(i.rate));
    case 'discount': return i.discountAmount ? inr2(Number(i.discountAmount)) : `${Number(i.discountPercent)}%`;
    case 'gst': return `${Number(i.gstRate)}%`;
    case 'optional': return i.optional ? (i.selected === false ? c.optionalOff : c.optionalOn) : c.included;
  }
}

function ChangeRow({ change: x }: { change: Change }) {
  const i = (x.after ?? x.before)!;
  return (
    <li className="quote-change">
      <span className="quote-change-main">
        <Lozenge appearance={x.kind === 'added' ? 'success' : x.kind === 'removed' ? 'removed' : 'inprogress'}>{c.kinds[x.kind]}</Lozenge>
        <span className="strong">{i.description}</span>
        {x.kind !== 'changed' && <span className="muted">{qty(i)}</span>}
      </span>
      <span className="quote-change-delta">{x.delta === 0 ? c.same : signed(x.delta)}</span>
      {x.kind === 'changed' && (
        <dl className="quote-change-fields">
          {x.fields.map((f) => (
            <div key={f}>
              <dt>{c.fields[f]}</dt>
              <dd>
                <del>{valueOf(x.before!, f)}</del> <ins>{valueOf(x.after!, f)}</ins>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
