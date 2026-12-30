import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalHeader, ModalTitle } from '../../ui/Window';
import TextArea from '@atlaskit/textarea';
import { History } from '../../components/History';
import { WhenField } from '../../components/WhenField';
import { useState, type ReactNode } from 'react';
import { ErrorNotice } from '../../components/common';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { fromLocalInput, labelOf, toLocalInput, type LeadActivity, type LeadOptions } from '../../lib/leads';
import { inrShort } from '../../lib/deals';
import { labels } from '../../labels';

const l = labels.leads;
const r = labels.leadRecord;

export interface LeadVisit {
  id: string;
  number: number;
  purpose: string;
  status: string;
  scheduledAt: string;
  completedAt: string | null;
  outcome: string | null;
  nextStep: string | null;
  photoCount: number;
  address?: string | null;
}
export interface LeadPhoto {
  id: string;
  visitId: string;
  caption: string | null;
}
export interface LeadQuote {
  id: string;
  number: number;
  version: number;
  title: string;
  status: string;
  total: number;
  sentAt: string | null;
  createdAt: string;
}

export const mediaUrl = (id: string) => `${API_URL}/api/media/${id}?ws=${activeWorkspace.get() ?? ''}`;
const visitNumber = (n: number) => `SV-${String(n).padStart(4, '0')}`;
const quoteNumber = (n: number, v: number) => `Q-${String(n).padStart(4, '0')}${v > 1 ? ` v${v}` : ''}`;

/** What can be written down after the fact. Messages and e-mails sent from the page log themselves; tasks and meetings to come are planned under Upcoming. */
export type LogKind = 'note' | 'call';
export const isLogKind = (k: string | null): k is LogKind => k === 'note' || k === 'call';

/**
 * The Activity card of a lead, deal or contact: what has happened, newest first, with one button to add a note.
 * Pressing Call in the header opens the same form asking how the call went, so that is one tap once you hang up.
 */
export function LogActivity({ followUpAt, url, options, onSaved, onCancel, initialKind = null, readOnly, action, children, addAbove }: { /** Closed without saving: the page that opened it must know, or its button would find it open already. */ onCancel?: () => void; /** "Note or call" is already pressed from the page's header, so the card does not repeat it. */ addAbove?: boolean; /** Given, a call also asks for the next follow-up; this is the one planned now. */ followUpAt?: string | null; url: string; options?: LeadOptions; onSaved: () => Promise<void>; initialKind?: LogKind | null; readOnly?: boolean; action?: ReactNode; children?: ReactNode }) {
  const [kind, setKind] = useState<LogKind | null>(initialKind);
  const [body, setBody] = useState('');
  const [outcome, setOutcome] = useState<string | null>(null);
  // A call is the follow-up that was due, so its date is asked again rather than kept.
  const [due] = useState(() => (followUpAt && new Date(followUpAt).getTime() > Date.now() ? followUpAt : null));
  const initial = toLocalInput(due);
  const [next, setNext] = useState(initial);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = kind === 'call' ? Boolean(outcome) : Boolean(body.trim());
  const save = async () => {
    if (!kind) return;
    setBusy(true);
    setError(null);
    try {
      // Its own toast says what was logged, so the generic "Activity logged" is kept quiet.
      await api(url, {
        method: 'POST',
        quiet: true,
        json: { type: kind, body: body.trim(), ...(kind === 'call' ? { outcome } : {}), ...(kind === 'call' && followUpAt !== undefined ? { nextFollowUpAt: fromLocalInput(next) } : {}) },
      });
      toast(r.logged[kind]);
      setBody('');
      setOutcome(null);
      setKind(null);
      await onSaved();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card next-card">
      <div className="hstack up-head">
        <h2 className="card-title fill">{r.timeline}</h2>
        {!readOnly && !addAbove && kind === null && (
          <>
            <Button spacing="compact" iconBefore={AddIcon} onClick={() => setKind('note')}>{r.noteOrCall}</Button>
          </>
        )}
      </div>
      <ErrorNotice error={error} />
      {!readOnly && kind !== null && (
        <div className="log-form" role="form" aria-label={r.noteOrCall}>
          <Tabs label={r.noteOrCall} value={kind} onChange={(k) => setKind(k as LogKind)} tabs={[{ key: 'note', label: r.noteWord }, { key: 'call', label: l.call }]} />
          {kind === 'call' && (
            <div className="field" role="group" aria-label={r.howCall}>
              <span className="field-label">{r.howCall}</span>
              <Picks label={r.howCall} value={outcome} onChange={(k) => setOutcome(outcome === k ? null : k)} options={options?.callOutcomes ?? []} />
            </div>
          )}
          <TextArea autoFocus={kind !== 'call'} aria-label={r.placeholders[kind]} placeholder={r.placeholders[kind]} value={body} minimumRows={2} resize="vertical" onChange={(e) => setBody(e.currentTarget.value)} />
          {kind === 'call' && followUpAt !== undefined && <WhenField id="log-next" label={l.nextFollowUp} value={next} onChange={setNext} />}
          <div className="log-foot">
            <Button appearance="subtle" onClick={() => { setKind(null); onCancel?.(); }}>{labels.common.cancel}</Button>
            <Button appearance="primary" isDisabled={!ready} isLoading={busy} onClick={() => void save()}>{r.logSave[kind]}</Button>
          </div>
        </div>
      )}
      {children}
      {action}
    </section>
  );
}

type Item = { key: string; at: string; kind: 'call' | 'note' | 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'meeting' | 'visit' | 'quote' | 'system'; title: string; body?: string; chip?: string; photos?: LeadPhoto[]; extra?: number; link?: string; who?: string | null };
const SPLIT = ['history', 'calls'] as const;

/** A move taken back within a few minutes (Undo) left nothing to read about: both lines go. */
export function withoutUndone(rows: LeadActivity[]) {
  const move = (a: LeadActivity) => /^Moved from (.+?) to (.+?)(?: \(.*?\)| until .*?)?(?:\. [\s\S]*)?$/.exec(a.body);
  const gone = new Set<string>();
  const moves = rows.filter(move).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  for (let i = 1; i < moves.length; i += 1) {
    const [there, back] = [moves[i - 1]!, moves[i]!];
    const [x, y] = [move(there)!, move(back)!];
    if (!gone.has(there.id) && x[1] === y[2] && x[2] === y[1] && Date.parse(back.createdAt) - Date.parse(there.createdAt) < 5 * 60_000) gone.add(there.id).add(back.id);
  }
  return rows.filter((a) => !gone.has(a.id));
}

/** What happened on a lead: calls, notes, messages, visits with their photos, and quotations sent. What is still to come is under Upcoming. */
export function ActivityTimeline({ activities, visits, photos, quotes, options }: { activities: LeadActivity[]; visits: LeadVisit[]; photos: LeadPhoto[]; quotes: LeadQuote[]; options?: LeadOptions }) {
  // Calls have their own log: a lead may take many calls before anyone talks, and they would bury everything else.
  const [split, setSplit] = useState<(typeof SPLIT)[number]>('history');
  // Read the clock on every render: a clock frozen at first render hid anything logged after the page opened.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  // The app writes a line when a visit is booked and when it is finished; the visit's own entry says both, with its photos.
  const told = new Set(visits.map((v) => visitNumber(v.number)));
  const items: Item[] = [
    ...withoutUndone(activities).filter((a) => !(/^Site visit (SV-\d+)/.test(a.body) && told.has(/SV-\d+/.exec(a.body)![0]))).map((a): Item => {
      const kind = (['call', 'note', 'email', 'whatsapp', 'instagram', 'messenger', 'meeting'] as const).find((k) => k === a.type) ?? 'system';
      if (a.type === 'whatsapp' && a.outcome === 'received') return { key: a.id, at: a.createdAt, kind, title: r.whatsappReceived, body: a.body };
      if ((a.type === 'instagram' || a.type === 'messenger') && a.outcome) return { key: a.id, at: a.createdAt, kind, title: a.outcome === 'received' ? r.socialReceived(labels.inbox.channels[a.type]!) : labels.inbox.fromApp(labels.inbox.channels[a.type]!), body: a.body };
      if (a.type === 'whatsapp' && a.outcome === 'campaign') return { key: a.id, at: a.createdAt, kind, title: labels.campaigns.timeline, body: a.body };
      if (a.outcome === 'automation') return { key: a.id, at: a.createdAt, kind, title: a.type === 'email' ? labels.automations.timelineEmail : labels.automations.timeline, body: a.body };
      if (a.type === 'whatsapp' && a.outcome === 'opened') return { key: a.id, at: a.createdAt, kind, title: r.whatsappOpened, body: a.body, who: a.authorName };
      const outcome = a.outcome ? labelOf(options?.callOutcomes, a.outcome) : '';
      const body = a.type === 'call' && outcome && a.body.startsWith(outcome) ? a.body.slice(outcome.length).replace(/^:\s*/, '') : a.body;
      return { key: a.id, at: a.createdAt, kind, title: kind === 'system' ? a.body : (r.titles[kind]?.(outcome) ?? a.body), body: kind === 'system' ? undefined : body, chip: outcome || undefined, who: a.authorName };
    }),
    ...visits.map((v): Item => {
      const ph = photos.filter((p) => p.visitId === v.id);
      return {
        key: v.id,
        at: v.completedAt ?? v.scheduledAt,
        kind: 'visit',
        title: v.status === 'completed' ? r.visitDone(visitNumber(v.number)) : r.visitPlanned(visitNumber(v.number)),
        body: [v.outcome, v.nextStep ? `${r.next}: ${v.nextStep}` : null].filter(Boolean).join(' · ') || undefined,
        photos: ph.slice(0, 5),
        extra: Math.max(0, v.photoCount - 5),
        link: `/app/site-visits/${v.id}`,
      };
    }),
    ...quotes.filter((q) => q.sentAt).map((q): Item => ({ key: q.id, at: q.sentAt!, kind: 'quote', title: r.quoteSent(quoteNumber(q.number, q.version)), body: `${q.title} · ${inrShort(q.total)}`, link: `/app/quotations/${q.id}` })),
  ];
  const calls = items.filter((x) => x.kind === 'call');
  const past = items
    .filter((x) => (split === 'calls' ? x.kind === 'call' : x.kind !== 'call') && !(x.kind === 'visit' && !visits.find((v) => v.id === x.key && v.status !== 'scheduled') && Date.parse(x.at) > now))
    .sort((a, z) => Date.parse(z.at) - Date.parse(a.at));
  return (
    <>
      <Tabs label={r.timeline} value={split} onChange={setSplit} tabs={SPLIT.map((key) => ({ key, label: key === 'calls' && calls.length ? r.callLogs(calls.length) : r.splits[key] }))} />
      {split === 'calls' && !calls.length ? <p className="muted">{r.noCalls}</p> : <History
        items={past.map((x) => ({
          ...x,
          kind: x.kind === 'instagram' || x.kind === 'messenger' ? 'note' : x.kind,
          extra: x.photos && x.photos.length > 0 && (
            <span className="ltl-photos">
              {x.photos.map((p) => (
                <img key={p.id} src={mediaUrl(p.id)} alt={p.caption ?? ''} loading="lazy" />
              ))}
              {x.extra ? <span className="ltl-more">{`+${x.extra}`}</span> : null}
            </span>
          ),
        }))}
      />}
    </>
  );
}

export function RecordCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rcard">
      <div className="rcard-head">
        <h2 className="rcard-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Site photos from the lead's visits: a 3 by 2 grid with "+N" and a gallery behind View all. */
export function SitePhotos({ photos, total }: { photos: LeadPhoto[]; total: number }) {
  const [open, setOpen] = useState(false);
  const shown = photos.slice(0, 6);
  return (
    <RecordCard title={r.photos(total)} action={total > 0 ? <Button spacing="compact" onClick={() => setOpen(true)}>{r.viewAll}</Button> : undefined}>
      {total === 0 ? (
        <p className="muted">{r.noPhotos}</p>
      ) : (
        <div className="lphotos">
          {shown.map((p, i) => (
            <button key={p.id} type="button" className="lphoto" onClick={() => setOpen(true)} aria-label={p.caption ?? r.photo}>
              <img src={mediaUrl(p.id)} alt="" loading="lazy" />
              {i === 5 && total > 6 && <span className="lphoto-more">{`+${total - 5}`}</span>}
            </button>
          ))}
        </div>
      )}
      {open && (
        <ModalDialog onClose={() => setOpen(false)} width="x-large">
          <ModalHeader>
            <ModalTitle>{r.photos(total)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="lgallery">
              {photos.map((p) => (
                <a key={p.id} href={mediaUrl(p.id)} target="_blank" rel="noreferrer">
                  <img src={mediaUrl(p.id)} alt={p.caption ?? ''} loading="lazy" />
                </a>
              ))}
            </div>
          </ModalBody>
        </ModalDialog>
      )}
    </RecordCard>
  );
}
