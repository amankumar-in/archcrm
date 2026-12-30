// The client's project page (Buildertrend's client portal): progress, schedule, payments, change
// orders to approve and selections to make. Opened from WhatsApp without signing in.
import { FilePick } from '../../components/FilePick';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatDate, formatDateTime, formatFullDate, formatPhone } from '../../lib/leads';
import { inr0 } from '../../lib/quotations';
import { labels } from '../../labels';
import { stageDates } from '../../lib/projects';
import { DocumentsCard, PhotosCard, PortalHead, type Brand, type PortalDocument, type PortalPhoto } from '../portal/parts';

const t = labels.ptools;

interface Portal {
  confirmations: { changeOrder: string; selection: string };
  brand: Brand;
  photos: PortalPhoto[];
  documents: PortalDocument[];
  firm: { name: string; phone: string | null; email: string | null };
  project: { name: string; number: string; clientName: string; siteAddress: string | null; status: string; startDate: string | null; targetDate: string | null };
  progress: number;
  stages: Array<{ id: string; name: string; status: 'not_started' | 'in_progress' | 'done'; plannedStart: string | null; plannedEnd: string | null; actualStart: string | null; actualEnd: string | null; progress: number }>;
  payments: { contract: number | null; received: number; refunded: number; balance: number | null; changes: number; extra: { received: number; due: number }; due: number; schedule: Array<{ label: string; percent: number; amount: number; received: number; due: boolean; by?: string | null }> };
  changeOrders: Array<{ id: string; number: number; title: string; description: string | null; amount: number; gstRate: number; scheduleDays: number; status: string; decidedBy: string | null }>;
  selections: Array<{ id: string; title: string; room: string | null; allowance: number; dueDate: string | null; status: string; chosenOptionId: string | null; options: Array<{ id: string; name: string; brand: string | null; description: string | null; price: number }> }>;
  warranty?: { covers: Array<{ id: string; item: string; startsOn: string; endsOn: string; terms: string | null }>; claims: Array<{ id: string; number: number; title: string; status: string; resolution: string | null; createdAt: string; visitAt: string | null }> } | null;
  updates?: Array<{ date: string; workDone: string; weather: string | null; nextPlan: string | null }>;
}

type Pending = { kind: 'approve' | 'decline'; id: string; title: string } | { kind: 'choose'; id: string; optionId: string; title: string } | null;

export function ClientProject() {
  const { token = '' } = useParams();
  const base = `${API_URL}/api/public/projects/${encodeURIComponent(token)}`;
  const query = useQuery({
    queryKey: ['client-project', token],
    queryFn: async () => {
      const res = await fetch(base);
      if (!res.ok) throw new Error(res.status === 404 ? t.portalNotFound : labels.common.errorGeneric);
      return (await res.json()) as Portal;
    },
    retry: false,
  });
  const [pending, setPending] = useState<Pending>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const title = query.data ? `${query.data.firm.name} · ${query.data.project.name}` : null;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
  if (query.isPending) return <Loading />;
  if (!query.data) {
    return (
      <div className="portal">
        <ErrorNotice error={query.error} />
      </div>
    );
  }
  const d = query.data;
  const done = d.stages.filter((s) => s.status === 'done').length;
  const progress = d.progress;
  const balance = d.payments.balance ?? 0;
  const cancelled = d.project.status === 'cancelled';
  const submit = async () => {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      const url = pending.kind === 'choose' ? `${base}/selections/${pending.id}` : `${base}/change-orders/${pending.id}`;
      const body = pending.kind === 'choose' ? { optionId: pending.optionId, name } : { decision: pending.kind === 'approve' ? 'approved' : 'declined', name, note: note || null };
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
      setPending(null);
      setNote('');
      await query.refetch();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className={`portal-page portal-accent-${d.brand.accent}`}>
    <div className="portal">
      <PortalHead firm={d.firm.name} logo={`/api/public/projects/${encodeURIComponent(token)}/logo`} brand={d.brand} title={d.project.name} sub={[d.project.number, d.project.siteAddress?.split('\n')[0]].filter(Boolean).join(' · ')} />

      {d.stages.length > 0 && !cancelled && <section className="portal-card" aria-labelledby="pp-progress">
        <h2 id="pp-progress" className="portal-h2">{t.portalProgress}</h2>
        <div className="portal-progress">
          <span className="portal-progress-value">{`${progress}%`}</span>
          <svg className="portal-progress-bar" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${progress}%`}>
            <rect className="budget-bar-bg" x={0} y={0} width={100} height={6} rx={3} />
            <rect className="budget-bar-fill" x={0} y={0} width={progress} height={6} rx={3} />
          </svg>
          <span className="muted">{`${done} / ${d.stages.length}`}</span>
        </div>
        <ol className="portal-stages">
          {d.stages.map((s) => (
            <li key={s.id} className={`portal-stage portal-stage-${s.status}`}>
              <span className="portal-stage-dot" aria-hidden="true" />
              <span className="portal-stage-name">{s.name}</span>
              <span className="muted">{stageDates(s)}</span>
            </li>
          ))}
        </ol>
      </section>}

      {d.warranty && <PortalWarranty base={base} warranty={d.warranty} onSent={() => query.refetch()} />}

      {d.changeOrders.length > 0 && (
        <section className="portal-card" aria-labelledby="pp-changes">
          <h2 id="pp-changes" className="portal-h2">{t.portalChanges}</h2>
          <ul className="tool-list">
            {d.changeOrders.map((co) => (
              <li key={co.id} className="tool-row">
                <span className="tool-key">{`CO-${co.number}`}</span>
                <span className="tool-main">
                  <span className="strong">{co.title}</span>
                  {co.description && <span className="muted">{co.description}</span>}
                </span>
                <span className="tool-amount">
                  <span className="strong">{inr0(co.amount)}</span>
                  <span className="muted">{t.withGst(inr0(Math.round(co.amount * (1 + co.gstRate / 100))))}</span>
                </span>
                {co.status === 'sent' ? (
                  <span className="tool-actions">
                    <Button appearance="primary" onClick={() => setPending({ kind: 'approve', id: co.id, title: co.title })}>{t.portalApprove}</Button>
                    <Button onClick={() => setPending({ kind: 'decline', id: co.id, title: co.title })}>{t.portalDecline}</Button>
                  </span>
                ) : (
                  <Lozenge appearance={co.status === 'approved' ? 'success' : 'removed'}>{t.coStatus[co.status]}</Lozenge>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(d.updates ?? []).length > 0 && (
        <section className="portal-card" aria-labelledby="pp-updates">
          <h2 id="pp-updates" className="portal-h2">{labels.projects.siteUpdates}</h2>
          <ol className="plain-list stack-sm">
            {d.updates!.map((u) => (
              <li key={u.date}>
                <span className="strong">{[formatFullDate(u.date), u.weather ? labels.projects.weathers[u.weather] : null].filter(Boolean).join(' · ')}</span>
                <p className="prewrap-inline">{u.workDone}</p>
                {u.nextPlan && <p className="muted">{`${labels.projects.nextPlan}: ${u.nextPlan}`}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <PhotosCard photos={d.photos} src={(id) => `/api/public/projects/${encodeURIComponent(token)}/photos/${id}`} />

      {d.selections.length > 0 && (
        <section className="portal-card" aria-labelledby="pp-sel">
          <h2 id="pp-sel" className="portal-h2">{t.portalSelections}</h2>
          <div className="selection-list">
            {d.selections.map((sel) => (
              <section key={sel.id} className="selection-card" aria-label={sel.title}>
                <header className="selection-head">
                  <span className="selection-title">
                    <span className="strong">{sel.title}</span>
                    <span className="muted">{[sel.room, sel.dueDate ? `${t.due} ${formatDate(sel.dueDate)}` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="selection-allowance">{`${t.allowanceShort} ${inr0(sel.allowance)}`}</span>
                </header>
                <ul className="option-grid">
                  {sel.options.map((o) => {
                    const chosen = sel.chosenOptionId === o.id;
                    const diff = o.price - sel.allowance;
                    return (
                      <li key={o.id} className={`option-card${chosen ? ' is-chosen' : ''}`}>
                        <span className="option-name">{o.name}</span>
                        {o.brand && <span className="material-tag">{o.brand}</span>}
                        <span className="option-price">{inr0(o.price)}</span>
                        {diff !== 0 && <span className={diff > 0 ? 'option-over' : 'option-under'}>{diff > 0 ? t.overage(inr0(diff)) : t.under(inr0(-diff))}</span>}
                        {chosen ? (
                          <Lozenge appearance="success">{t.chosen}</Lozenge>
                        ) : (
                          sel.status !== 'approved' && <Button spacing="compact" onClick={() => setPending({ kind: 'choose', id: sel.id, optionId: o.id, title: o.name })}>{t.portalChoose}</Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}

      {d.payments.contract !== null && (
        <section className="portal-card" aria-labelledby="pp-pay">
          <h2 id="pp-pay" className="portal-h2">{t.portalPayments}</h2>
          <dl className="details quote-totals">
            {!cancelled && <dt>{t.portalContract}</dt>}
            {!cancelled && <dd>{inr0(d.payments.contract)}</dd>}
            <dt>{t.portalReceived}</dt>
            <dd>{inr0(d.payments.received)}</dd>
            {d.payments.refunded > 0 && <dt>{t.portalRefunded}</dt>}
            {d.payments.refunded > 0 && <dd>{`− ${inr0(d.payments.refunded)}`}</dd>}
            <dt className="quote-grand">{balance < 0 || cancelled ? t.portalAdvance : t.portalBalance}</dt>
            <dd className="quote-grand">{inr0(Math.abs(balance))}</dd>
            {d.payments.due > 0 && (
              <>
                <dt>{t.portalDueNow}</dt>
                <dd className="strong">{inr0(d.payments.due)}</dd>
              </>
            )}
          </dl>
          {!cancelled && <ul className="portal-plan">
            {d.payments.schedule.map((m) => (
              <li key={m.label}>
                <span>
                  {`${m.percent}% ${m.label}`}
                  {m.received > 0 && <span className="muted">{m.received + 0.5 >= m.amount ? labels.quotes.cq.paid : labels.quotes.cq.paidPart(inr0(m.received))}</span>}
                  {m.due && <span className="text-warning">{m.by ? t.portalPayBy(formatFullDate(m.by)) : t.portalDueNow}</span>}
                </span>
                <span className="strong">{inr0(m.amount)}</span>
              </li>
            ))}
            {d.payments.changes !== 0 && (
              <li>
                <span>
                  {t.portalExtra}
                  {d.payments.extra.received > 0 && <span className="muted">{d.payments.extra.received + 0.5 >= d.payments.changes ? labels.quotes.cq.paid : labels.quotes.cq.paidPart(inr0(d.payments.extra.received))}</span>}
                  {d.payments.extra.due > 0 && <span className="text-warning">{t.portalExtraDue(inr0(d.payments.extra.due))}</span>}
                </span>
                <span className="strong">{inr0(d.payments.changes)}</span>
              </li>
            )}
          </ul>}
          {cancelled && <p className="muted">{t.portalCancelled}</p>}
        </section>
      )}

      <DocumentsCard documents={d.documents} />

      <footer className="portal-foot muted">{[d.firm.name, formatPhone(d.firm.phone), d.firm.email].filter(Boolean).join(' · ')}</footer>

      {pending && (
        <ModalDialog onClose={() => setPending(null)} width="small">
          <ModalHeader>
            <ModalTitle>{pending.kind === 'choose' ? t.portalChooseTitle(pending.title) : pending.kind === 'approve' ? t.portalApproveTitle(pending.title) : t.portalDeclineTitle(pending.title)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="form">
              <ErrorNotice error={error} />
              {pending.kind !== 'decline' && <p className="confirm-words">{pending.kind === 'choose' ? d.confirmations.selection : d.confirmations.changeOrder}</p>}
              <TextField id="pp-name" label={t.yourName} required value={name} onChange={setName} autoComplete="name" />
              {pending.kind !== 'choose' && <TextAreaField id="pp-note" label={t.note} value={note} onChange={setNote} />}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setPending(null)}>{labels.common.cancel}</Button>
            <Button appearance={pending.kind === 'decline' ? 'danger' : 'primary'} isLoading={busy} isDisabled={!name.trim()} onClick={() => void submit()}>
              {pending.kind === 'choose' ? t.portalChoose : pending.kind === 'approve' ? t.portalApprove : t.portalDecline}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </div>
    </main>
  );
}

/** After handover: what is covered, the claims raised, and a form to report a problem with a photo. */
function PortalWarranty({ base, warranty, onSent }: { base: string; warranty: NonNullable<Portal['warranty']>; onSent: () => Promise<unknown> }) {
  const w = labels.warranty;
  const empty = { title: '', location: '', description: '', name: '' };
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(empty);
  const [photo, setPhoto] = useState<File | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      for (const [k, x] of Object.entries(v)) if (x.trim()) form.append(k, x.trim());
      if (photo) form.append('file', photo);
      const res = await fetch(`${base}/claims`, photo ? { method: 'POST', body: form } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(v) });
      const body = (await res.json().catch(() => ({}))) as { number?: number; message?: string };
      if (!res.ok) throw new Error(body.message ?? labels.common.errorGeneric);
      setSent(body.number ?? 0);
      setOpen(false);
      setV({ ...empty, name: v.name });
      setPhoto(null);
      await onSent();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="portal-card" aria-labelledby="pp-warranty">
      <h2 id="pp-warranty" className="portal-h2">{warranty.covers.length > 0 ? w.portalTitleCovered : w.portalTitle}</h2>
      {warranty.covers.length > 0 && (
        <ul className="tool-list">
          {warranty.covers.map((c) => (
            <li key={c.id} className="tool-row">
              <span className="tool-main">
                <span className="strong">{c.item}</span>
                <span className="muted">{w.span(formatFullDate(c.startsOn), formatFullDate(c.endsOn))}</span>
                {c.terms && <span className="tool-note">{c.terms}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {warranty.claims.length > 0 && (
        <ul className="tool-list" aria-label={w.claims}>
          {warranty.claims.map((c) => (
            <li key={c.id} className="tool-row">
              <span className="tool-key">{`W-${c.number}`}</span>
              <span className="tool-main">
                <span className="strong">{c.title}</span>
                <span className="muted">{c.visitAt ? w.portalVisit(formatDateTime(c.visitAt)) : c.resolution ? w.resolutions[c.resolution] : formatDate(c.createdAt)}</span>
              </span>
              <Lozenge appearance={c.status === 'closed' ? 'success' : c.status === 'scheduled' ? 'inprogress' : 'moved'}>{w.status[c.status]}</Lozenge>
            </li>
          ))}
        </ul>
      )}
      {sent !== null && <p role="status">{w.portalSent(sent)}</p>}
      {open ? (
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="pw-title" label={w.problem} required value={v.title} onChange={(title) => setV({ ...v, title })} />
          <TextField id="pw-loc" label={w.portalWhere} value={v.location} onChange={(location) => setV({ ...v, location })} />
          <TextAreaField id="pw-desc" label={w.details} value={v.description} onChange={(description) => setV({ ...v, description })} />
          <TextField id="pw-name" label={t.yourName} required value={v.name} onChange={(name) => setV({ ...v, name })} autoComplete="name" />
          <div className="field">
            <span className="field-legend">{w.portalPhoto}</span>
            <FilePick id="pw-photo" accept="image/*" files={photo ? [photo] : []} onFiles={(f) => setPhoto(f[0] ?? null)} />
          </div>
          <div className="form-actions">
            <Button appearance="subtle" onClick={() => setOpen(false)}>{labels.common.cancel}</Button>
            <Button appearance="primary" isLoading={busy} isDisabled={!v.title.trim() || !v.name.trim()} onClick={() => void send()}>{w.portalSend}</Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setOpen(true)}>{w.portalReport}</Button>
      )}
    </section>
  );
}
