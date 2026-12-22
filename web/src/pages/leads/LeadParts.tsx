import Button, { IconButton } from '@atlaskit/button/new';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CalendarPlusIcon from '@atlaskit/icon/core/calendar-plus';
import CashIcon from '@atlaskit/icon/core/cash';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import CommentIcon from '@atlaskit/icon/core/comment';
import CopyIcon from '@atlaskit/icon/core/copy';
import DownloadIcon from '@atlaskit/icon/core/download';
import EditIcon from '@atlaskit/icon/core/edit';
import EmailIcon from '@atlaskit/icon/core/email';
import FileIcon from '@atlaskit/icon/core/file';
import FocusAreaIcon from '@atlaskit/icon/core/focus-area';
import LocationIcon from '@atlaskit/icon/core/location';
import OfficeBuildingIcon from '@atlaskit/icon/core/office-building';
import PersonIcon from '@atlaskit/icon/core/person';
import PhoneIcon from '@atlaskit/icon/core/phone';
import ScorecardIcon from '@atlaskit/icon/core/scorecard';
import TaskIcon from '@atlaskit/icon/core/task';
import EditNoteIcon from '@atlaskit/icon/core/page';
import ModalDialog, { ModalBody, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import TextArea from '@atlaskit/textarea';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatDate, formatDateTime, formatPhone, fromLocalInput, isOverdue, labelOf, toLocalInput, whatsappUrl, type Lead, type LeadActivity, type LeadOptions } from '../../lib/leads';
import { dealNumber, inrShort } from '../../lib/deals';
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

/**
 * Lead score out of 100, the way HubSpot and Zoho score: fit (budget, area, possession, contact details)
 * plus engagement (calls answered, site visit, recent touch) plus the priority the team set.
 */
export function leadScore(lead: Lead, activities: LeadActivity[], visits: LeadVisit[]) {
  let s = { hot: 25, warm: 15, cold: 5 }[lead.priority as 'hot' | 'warm' | 'cold'] ?? 10;
  if (lead.budget) s += 10;
  if (lead.carpetArea) s += 8;
  if (lead.possessionDate && new Date(lead.possessionDate).getTime() - Date.parse(lead.createdAt) < 200 * 86_400_000) s += 7;
  if (lead.email) s += 5;
  s += Math.min(15, activities.filter((a) => a.type === 'call' && (a.outcome === 'connected' || a.outcome === 'call_back')).length * 5);
  if (visits.some((v) => v.status === 'completed')) s += 20;
  else if (visits.length) s += 10;
  if (['qualified', 'converted'].includes(lead.status)) s += 10;
  return Math.min(100, s);
}

function Kpi({ icon, label, value, tone, wide, title }: { icon: ReactNode; label: string; value: ReactNode; tone?: 'danger'; wide?: boolean; title?: string }) {
  return (
    <div className={wide ? 'lkpi is-wide' : 'lkpi'} title={title}>
      <span className="lkpi-icon">{icon}</span>
      <span className="lkpi-text">
        <span className="lkpi-label">{label}</span>
        <span className={tone === 'danger' ? 'lkpi-value is-danger' : 'lkpi-value'}>{value}</span>
      </span>
    </div>
  );
}

/** The strip under the header on the reference: budget, carpet area, possession, next follow-up and lead score. */
export function LeadKpis({ lead, options, score }: { lead: Lead; options?: LeadOptions; score: number }) {
  const due = lead.nextFollowUpAt;
  return (
    <div className="lkpis">
      <Kpi icon={<CashIcon label="" color="currentColor" />} label={l.budget} value={labelOf(options?.budgets, lead.budget) || '—'} />
      <Kpi icon={<FocusAreaIcon label="" color="currentColor" />} label={r.carpetArea} value={lead.carpetArea ? `${lead.carpetArea.toLocaleString('en-IN')} sq ft` : '—'} />
      <Kpi icon={<CalendarIcon label="" color="currentColor" />} label={r.possession} value={lead.possessionDate ? new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date(lead.possessionDate)) : '—'} />
      <Kpi icon={<CalendarPlusIcon label="" color="currentColor" />} label={l.nextFollowUp} value={due ? formatDateTime(due) : '—'} tone={due && isOverdue(due) ? 'danger' : undefined} />
      {/* HubSpot explains a score on hover; the meter shows it out of 100 across the strip's last row. */}
      <Kpi
        icon={<ScorecardIcon label="" color="currentColor" />}
        label={r.score}
        title={r.scoreHow}
        wide
        value={
          <span className="lkpi-score">
            {r.scoreOf(score)}
            <meter className="lkpi-meter" min={0} max={100} low={35} high={70} optimum={100} value={score} aria-label={r.scoreOf(score)} />
          </span>
        }
      />
    </div>
  );
}

export type LogKind = 'call' | 'note' | 'email' | 'whatsapp' | 'task' | 'meeting';
const logIcons: Record<LogKind, typeof PhoneIcon> = { call: PhoneIcon, note: EditNoteIcon, email: EmailIcon, whatsapp: CommentIcon, task: TaskIcon, meeting: CalendarIcon };

/** "Log an activity" on the reference: one card with a tab per kind of touch, outcome chips for calls, and Save. */
/** Who the composer logs against: a lead, or a contact (notes and calls on the person themselves). */
export interface ContactTarget {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

export function LogActivity({ lead, contact, options, onSaved, initialKind = 'call' }: { lead?: Lead; contact?: ContactTarget; options?: LeadOptions; onSaved: () => Promise<void>; initialKind?: LogKind }) {
  const who = (lead ?? contact)!;
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<LogKind>(initialKind);
  const [body, setBody] = useState('');
  const [outcome, setOutcome] = useState<string | null>(null);
  const initial = toLocalInput(lead?.nextFollowUpAt ?? null);
  const [next, setNext] = useState(initial);
  const [due, setDue] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = kind === 'call' ? Boolean(outcome) : Boolean(body.trim());
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (kind === 'task') {
        await api('/api/tasks', { method: 'POST', json: { title: body.trim(), ...(lead ? { leadId: lead.id } : { contactId: who.id }), priority: 'normal', dueAt: due ? fromLocalInput(due) : null } });
        await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      } else {
        // Its own toast says what was logged, so the generic "Activity logged" is kept quiet.
        await api(lead ? `/api/leads/${lead.id}/activities` : `/api/contacts/${who.id}/activities`, {
          method: 'POST',
          quiet: true,
          json: { type: kind, body: body.trim(), ...(kind === 'call' ? { outcome } : {}), ...(lead && next !== initial ? { nextFollowUpAt: fromLocalInput(next) } : {}) },
        });
        toast(r.logged[kind]);
      }
      setBody('');
      setOutcome(null);
      await onSaved();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rcard">
      <h2 className="rcard-title">{r.logActivity}</h2>
      <div className="ltabs" role="tablist">
        {(Object.keys(logIcons) as LogKind[]).map((k) => {
          const Icon = logIcons[k];
          return (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'ltab is-active' : 'ltab'} onClick={() => setKind(k)}>
              <Icon label="" color="currentColor" />
              {r.logTabs[k]}
            </button>
          );
        })}
      </div>
      <ErrorNotice error={error} />
      <TextArea aria-label={r.placeholders[kind]} placeholder={r.placeholders[kind]} value={body} minimumRows={2} resize="vertical" onChange={(e) => setBody(e.currentTarget.value)} />
      {kind === 'call' && (
        <div className="lchips" role="group" aria-label={l.callOutcome}>
          <span className="muted">{l.callOutcome}</span>
          {(options?.callOutcomes ?? []).map((o) => (
            <button key={o.key} type="button" aria-pressed={outcome === o.key} className={outcome === o.key ? 'lchip is-on' : 'lchip'} onClick={() => setOutcome(outcome === o.key ? null : o.key)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      <div className="lform-foot">
        <span className="lform-date">
        {kind === 'task' ? (
          <TextField id="log-due" label={labels.tasks.board.due} type="datetime-local" value={due} onChange={setDue} />
        ) : kind !== 'note' && lead ? (
          <TextField id="log-next" label={l.nextFollowUp} type="datetime-local" value={next} onChange={setNext} />
        ) : null}
        </span>
        <span className="quick-actions">
          {kind === 'whatsapp' && (
            <Button onClick={() => window.open(whatsappUrl(who.phone ?? ''), '_blank', 'noopener')}>{r.openWhatsApp}</Button>
          )}
          {kind === 'email' && who.email && <Button onClick={() => window.open(`mailto:${who.email}`, '_self')}>{r.openEmail}</Button>}
          {kind === 'meeting' && <Button onClick={() => window.open(`/app/calendar?new=1${lead ? `&leadId=${lead.id}` : ''}&client=${encodeURIComponent(who.name)}`, '_self')}>{r.scheduleMeeting}</Button>}
          <Button appearance="primary" isDisabled={!ready} isLoading={busy} onClick={() => void save()}>
            {kind === 'task' ? r.addTask : labels.common.save}
          </Button>
        </span>
      </div>
    </section>
  );
}

type Item = { key: string; at: string; kind: 'call' | 'note' | 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'meeting' | 'visit' | 'quote' | 'system'; title: string; body?: string; chip?: string; photos?: LeadPhoto[]; extra?: number; link?: string; who?: string | null };
const FILTERS = ['all', 'call', 'note', 'visit', 'email'] as const;

/** Activity timeline on the reference: filter pills, Upcoming first, then month groups, a coloured icon per kind, photos and files inline. */
export function ActivityTimeline({ lead, activities, visits, photos, quotes, options }: { lead: Lead; activities: LeadActivity[]; visits: LeadVisit[]; photos: LeadPhoto[]; quotes: LeadQuote[]; options?: LeadOptions }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [closed, setClosed] = useState<Set<string>>(new Set());
  // Read the clock on every render: a clock frozen at first render hid anything logged after the page opened.
  const now = Date.now();
  const items: Item[] = [
    ...activities.map((a): Item => {
      const kind = (['call', 'note', 'email', 'whatsapp', 'instagram', 'messenger', 'meeting'] as const).find((k) => k === a.type) ?? 'system';
      if (a.type === 'whatsapp' && a.outcome === 'received') return { key: a.id, at: a.createdAt, kind, title: r.whatsappReceived, body: a.body };
      if ((a.type === 'instagram' || a.type === 'messenger') && a.outcome) return { key: a.id, at: a.createdAt, kind, title: a.outcome === 'received' ? r.socialReceived(labels.inbox.channels[a.type]!) : labels.inbox.fromApp(labels.inbox.channels[a.type]!), body: a.body };
      if (a.type === 'whatsapp' && a.outcome === 'campaign') return { key: a.id, at: a.createdAt, kind, title: labels.campaigns.timeline, body: a.body };
      if (a.outcome === 'automation') return { key: a.id, at: a.createdAt, kind, title: a.type === 'email' ? labels.automations.timelineEmail : labels.automations.timeline, body: a.body };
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
  const matches = (x: Item) => filter === 'all' || x.kind === filter || (filter === 'email' && ['whatsapp', 'instagram', 'messenger'].includes(x.kind));
  const upcoming: Item[] = [
    ...(lead.nextFollowUpAt && Date.parse(lead.nextFollowUpAt) > now - 86_400_000 ? [{ key: 'fu', at: lead.nextFollowUpAt, kind: 'call' as const, title: r.followUp, body: r.followUpBody }] : []),
    ...items.filter((x) => x.kind === 'visit' && Date.parse(x.at) > now),
  ].filter(matches);
  const past = items.filter((x) => !upcoming.includes(x) && Date.parse(x.at) <= now).filter(matches).sort((a, z) => z.at.localeCompare(a.at));
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
  const groups: Array<[string, Item[]]> = [];
  if (upcoming.length) groups.push([r.upcoming(upcoming.length), upcoming]);
  for (const x of past) {
    const g = month.format(new Date(x.at));
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(x);
    else groups.push([g, [x]]);
  }
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="rcard">
      <div className="rcard-head">
        <h2 className="rcard-title">{r.timeline}</h2>
        <span className="lpills" role="group" aria-label={r.timeline}>
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? 'lpill is-on' : 'lpill'} onClick={() => setFilter(f)}>
              {r.filters[f]}
            </button>
          ))}
        </span>
      </div>
      {groups.length === 0 && <p className="muted">{r.noActivity}</p>}
      {groups.map(([g, list]) => (
        <div key={g} className="ltl-group">
          <button
            type="button"
            className="ltl-group-head"
            aria-expanded={!closed.has(g)}
            onClick={() => {
              const n = new Set(closed);
              if (n.has(g)) n.delete(g);
              else n.add(g);
              setClosed(n);
            }}
          >
            {closed.has(g) ? <ChevronRightIcon label="" size="small" color="currentColor" /> : <ChevronDownIcon label="" size="small" color="currentColor" />}
            {g}
          </button>
          {!closed.has(g) && (
            <ol className="ltl">
              {list.map((x) => (
                <li key={x.key} className={`ltl-item k-${x.kind}`}>
                  <span className="ltl-when">
                    {date.format(new Date(x.at))}
                    <br />
                    {time.format(new Date(x.at))}
                  </span>
                  <span className="ltl-dot" aria-hidden="true">
                    {x.kind === 'call' ? <PhoneIcon label="" size="small" color="currentColor" /> : x.kind === 'visit' ? <LocationIcon label="" size="small" color="currentColor" /> : x.kind === 'quote' || x.kind === 'email' ? <EmailIcon label="" size="small" color="currentColor" /> : ['whatsapp', 'instagram', 'messenger'].includes(x.kind) ? <CommentIcon label="" size="small" color="currentColor" /> : x.kind === 'meeting' ? <CalendarIcon label="" size="small" color="currentColor" /> : <EditNoteIcon label="" size="small" color="currentColor" />}
                  </span>
                  <span className="ltl-main">
                    <span className="ltl-title">{x.link ? <Link to={x.link}>{x.title}</Link> : x.title}</span>
                    {x.body && <span className="ltl-body">{x.body}</span>}
                    {x.chip && (
                      <span className="ltl-chips">
                        <span className="muted">{`${r.outcome}:`}</span>
                        <span className="lchip is-static">{x.chip}</span>
                      </span>
                    )}
                    {x.photos && x.photos.length > 0 && (
                      <span className="ltl-photos">
                        {x.photos.map((p) => (
                          <img key={p.id} src={mediaUrl(p.id)} alt={p.caption ?? ''} loading="lazy" />
                        ))}
                        {x.extra ? <span className="ltl-more">{`+${x.extra}`}</span> : null}
                      </span>
                    )}
                    {x.who && <span className="ltl-who">{x.who}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </section>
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
    <RecordCard title={r.photos(total)} action={total > 0 ? <Button appearance="subtle" spacing="compact" onClick={() => setOpen(true)}>{r.viewAll}</Button> : undefined}>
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

const kb = (n: number | null | undefined) => (!n ? '' : n > 1_000_000 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Documents on the lead, newest first, with size, date and download (reference card). */
export function LeadDocuments({ leadId, onUpload }: { leadId: string; onUpload: () => void }) {
  const q = useQuery({
    queryKey: ['documents', `leadId=${leadId}`, 'card'],
    queryFn: () => api<{ documents: Array<{ id: string; title: string; currentRevision: number; fileName: string | null; mimeType: string | null; sizeBytes: number | null; updatedAt: string }> }>(`/api/documents?leadId=${leadId}`),
  });
  const docs = q.data?.documents ?? [];
  return (
    <RecordCard title={r.documents(docs.length)} action={<Button appearance="subtle" spacing="compact" onClick={onUpload}>{r.upload}</Button>}>
      {docs.length === 0 ? (
        <p className="muted">{r.noDocuments}</p>
      ) : (
        <ul className="ldocs">
          {docs.slice(0, 6).map((d) => (
            <li key={d.id}>
              <span className={`ldoc-icon${d.mimeType?.includes('pdf') ? ' is-pdf' : ''}`}>
                <FileIcon label="" size="small" color="currentColor" />
              </span>
              <Link to={`/app/documents/${d.id}`} className="ldoc-name">
                {d.title}
              </Link>
              <span className="ldoc-meta">{[kb(d.sizeBytes), formatDate(d.updatedAt)].filter(Boolean).join(' · ')}</span>
              <a className="ldoc-dl" href={`${API_URL}/api/documents/${d.id}/revisions/${d.currentRevision}/file?download=1&ws=${activeWorkspace.get() ?? ''}`} aria-label={`${r.download} ${d.title}`}>
                <DownloadIcon label="" size="small" color="currentColor" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </RecordCard>
  );
}

function Copy({ text }: { text: string }) {
  return (
    <IconButton
      appearance="subtle"
      spacing="compact"
      icon={CopyIcon}
      label={r.copy}
      onClick={async () => {
        await navigator.clipboard?.writeText(text).catch(() => undefined);
        toast(r.copied);
      }}
    />
  );
}

/** Contact card with copy buttons, as on the reference. */
export function ContactCard({ lead, onEdit }: { lead: Lead; onEdit?: () => void }) {
  return (
    <RecordCard title={r.contact} action={onEdit && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={onEdit} />}>
      <ul className="lcontact">
        {lead.phone && (
          <li>
            <PhoneIcon label={l.phone} size="small" color="currentColor" />
            <a href={`tel:${lead.phone}`}>{formatPhone(lead.phone)}</a>
            <Copy text={lead.phone} />
          </li>
        )}
        {lead.email && (
          <li>
            <EmailIcon label={l.email} size="small" color="currentColor" />
            <a href={`mailto:${lead.email}`}>{lead.email}</a>
            <Copy text={lead.email} />
          </li>
        )}
        {(lead.altPhone ?? lead.phone) && (
          <li>
            <CommentIcon label={l.whatsapp} size="small" color="currentColor" />
            <a href={whatsappUrl(lead.altPhone ?? lead.phone)} target="_blank" rel="noreferrer">
              {formatPhone(lead.altPhone ?? lead.phone)}
              <span className="cc-tag">{l.whatsapp}</span>
            </a>
            <Copy text={(lead.altPhone ?? lead.phone)!} />
          </li>
        )}
      </ul>
    </RecordCard>
  );
}

/** Associated deal and contact, each a card that opens the record (HubSpot's association cards). */
export function Associated({ deal, client }: { deal: { id: string; number: number; value?: number | null; stageName?: string | null } | null; client: { id: string; name: string } | null }) {
  return (
    <>
      {deal && (
        <Link to={`/app/pipeline/${deal.id}`} className="rcard lassoc">
          <OfficeBuildingIcon label="" color="currentColor" />
          <span className="lassoc-text">
            <strong>{r.assocDeal}</strong>
            <span className="lassoc-main">{dealNumber(deal.number)}</span>
            <span className="muted">{[deal.value ? `${r.value}: ${inrShort(deal.value)}` : null, deal.stageName ? `${r.stage}: ${deal.stageName}` : null].filter(Boolean).join(' · ')}</span>
          </span>
          <ChevronRightIcon label="" color="currentColor" />
        </Link>
      )}
      {client && (
        <Link to={`/app/contacts/${client.id}`} className="rcard lassoc">
          <PersonIcon label="" color="currentColor" />
          <span className="lassoc-text">
            <strong>{r.assocContact}</strong>
            <span className="lassoc-main">{client.name}</span>
            <span className="muted">{r.primary}</span>
          </span>
          <ChevronRightIcon label="" color="currentColor" />
        </Link>
      )}
    </>
  );
}
