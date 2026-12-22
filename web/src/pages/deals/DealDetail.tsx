import { RecordBranch } from '../../components/Branch';
import { useLayout } from '../../lib/layouts';
import { SummaryCard } from '../../components/SummaryCard';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { MessageComposer } from '../../components/MessageComposer';
import { CustomFieldsCard } from '../../components/CustomFields';
import { plusDays } from '../leads/LeadDetail';
import { useRecent } from '../../lib/recent';
import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import TextArea from '@atlaskit/textarea';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { daysInStage, dealNumber, inrShort, usePipelines, type Deal, type Pipeline } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { useNewQuote } from '../../lib/quotations';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { HsCard, HsRecord } from '../../components/HsRecord';
import EditIcon from '@atlaskit/icon/core/edit';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CommentIcon from '@atlaskit/icon/core/comment';
import LocationIcon from '@atlaskit/icon/core/location';
import { DealProgress } from '../../components/DealProgress';
import { Initials } from '../../components/Initials';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import { useSession } from '../../session/SessionProvider';
import { inr2, quoteNumber } from '../../lib/quotations';
import { RecordTasks } from '../tasks/TaskParts';
import { RecordSchedule } from '../calendar/CalendarPage';
import { RecordDocuments, UploadModal } from '../documents/DocumentsPages';
import AddIcon from '@atlaskit/icon/core/add';
import PhoneIcon from '@atlaskit/icon/core/phone';
import EmailIcon from '@atlaskit/icon/core/email';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import { useIsMobile } from '../../shell/use-is-mobile';
import { DealProject } from '../projects/ProjectsPages';
import { BookingDialog } from './BookingDialog';
import { DealApproval } from './DealApproval';
import { CommissionCard } from '../purchase/Commissions';
import { MapsLink } from '../../components/MapsLink';

const d = labels.deals;

interface DealResponse {
  deal: Deal & { ownerName: string | null; advanceAmount: number | null; bookedOn: string | null };
  lead: {
    id: string;
    number: number;
    name: string;
    phone: string | null;
    email: string | null;
    city: string | null;
    locality: string | null;
    service: string | null;
    propertyType: string | null;
    configuration: string | null;
    carpetArea: number | null;
    budget: string | null;
    possessionDate: string | null;
    requirements: string | null;
    contactId?: string | null;
  } | null;
  activities: Array<{ asLead?: boolean; id: string; type: string; body: string; createdAt: string; authorName: string | null }>;
  /** Quoted, billed, received and due from the server's one source of figures. */
  figures: { value: number | null; acceptedQuote: number | null; latestQuote: number | null; contract: number; billed: number; received: number; due: number } | null;
  pipeline: Pipeline;
  /** Set while the deal waits for approval to enter a stage. */
  approval: { stageName: string; byName: string | null; at: string; canDecide: boolean; mine: boolean; approvers: string[] } | null;
}

/** New deal, or editing the basic fields of an existing one. */

function DealQuotes({ dealId }: { dealId: string }) {
  const list = useQuery({
    queryKey: ['quotations', `deal-${dealId}`],
    queryFn: () => api<{ quotations: Array<{ id: string; number: number; version: number; status: string; total: number; title: string }> }>(`/api/quotations?dealId=${dealId}`),
  });
  const items = list.data?.quotations ?? [];
  if (!items.length) return <p className="muted">{labels.quotes.emptyBody}</p>;
  return (
    <ul className="followups">
      {items.map((x) => (
        <li key={x.id} className="followup">
          <Link to={`/app/quotations/${x.id}`} className="followup-main">
            <span className="followup-name">{`${quoteNumber(x.number, x.version)} · ${x.title}`}</span>
            <span className="followup-when">{`${labels.quotes.status[x.status]} · ${inr2(x.total)}`}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A booked job whose project has not been started: said at the top of the deal, with the button to start it. */
function NoProjectYet({ dealId, onStart }: { dealId: string; onStart: () => void }) {
  const query = useQuery({ queryKey: ['projects', 'deal', dealId], queryFn: () => api<{ projects: Array<{ id: string }> }>(`/api/projects?dealId=${dealId}`) });
  if (!query.data || query.data.projects.length) return null;
  return (
    <SectionMessage appearance="information" title={labels.jobBooking.noProjectTitle}>
      <div className="stack-sm">
        <p>{labels.jobBooking.noProjectBody}</p>
        <span className="quick-actions">
          <Button appearance="primary" onClick={onStart}>{labels.projects.start}</Button>
        </span>
      </div>
    </SectionMessage>
  );
}

export function DealDetail() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const shown = useLayout('deal');
  const queryClient = useQueryClient();
  const { can, workspace } = useSession();
  const [message, setMessage] = useState<'whatsapp' | 'email' | null>(null);
  const lostReasons = usePipelines().data?.lostReasons ?? [];
  const [error, setError] = useState<Error | null>(null);
  const [note, setNote] = useState('');
  const [composer, setComposer] = useState<'note' | 'activity'>('note');
  const [historyTab, setHistoryTab] = useState<'all' | 'notes' | 'changes'>('all');
  const [askConfirm, confirmDialog] = useConfirm();
  const [tab, setTab] = useState<'overview' | 'site' | 'design' | 'quotations' | 'tasks' | 'activity' | 'documents'>('overview');
  const isMobile = useIsMobile();
  const [lostReason, setLostReason] = useState<string | null>(null);
  const [lostTo, setLostTo] = useState('');
  const [lostComment, setLostComment] = useState('');
  const [revisitOn, setRevisitOn] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [edit, setEdit] = useState<{ value: string; expectedCloseDate: string; advance: string } | null>(null);
  const [booking, setBooking] = useState<'book' | 'start' | null>(null);
  const leadOptions = useLeadOptions().data;

  const query = useQuery({ queryKey: ['deal', id], queryFn: () => api<DealResponse>(`/api/deals/${id}`) });
  // Opens a new draft with the deal's client filled in (Zoho Books' New Quote).
  const newQuote = useNewQuote();
  const createQuote = () => newQuote({ dealId: id }).catch((e: Error) => setError(e));
  useRecent(query.data ? { to: `/app/pipeline/${id}`, title: query.data.deal.name, sub: dealNumber(query.data.deal.number), path: '/app/pipeline' } : null);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { deal, lead, activities, pipeline, figures: fig } = query.data;
  const stage = pipeline.stages.find((s) => s.id === deal.stageId);
  const lostStage = pipeline.stages.find((s) => s.kind === 'lost');
  // The stages this deal really passed through, from its "Moved from A to B" history.
  const stagesVisited = (() => {
    const names = new Set<string>();
    for (const a of activities) {
      const m = /^Moved from (.+?) to (.+?)(?: \(|,|$)/.exec(a.body);
      if (m) {
        names.add(m[1]!);
        names.add(m[2]!);
      }
    }
    return pipeline.stages.filter((st) => names.has(st.name)).map((st) => st.id);
  })();
  const wonStage = pipeline.stages.find((s) => s.kind === 'won');
  const startBooking = () => {
    setError(null);
    setBooking('book');
  };
  if (params.get('book') === '1' && !booking && wonStage && deal.stageId !== wonStage.id) {
    // Opened from the board by dropping the card on Booked.
    queueMicrotask(() => {
      setParams({}, { replace: true });
      startBooking();
    });
  }
  const canEdit = can('deals.edit');
  const losing = params.get('lose') === '1';

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['deal', id] });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const update = async (body: Record<string, unknown>) => {
    setError(null);
    try {
      await api(`/api/deals/${deal.id}`, { method: 'PATCH', json: body });
      await refresh();
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    }
  };
  const openLose = () => {
    const next = new URLSearchParams(params);
    next.set('lose', '1');
    setParams(next, { replace: true });
  };
  const closeLose = () => {
    setLostComment('');
    const next = new URLSearchParams(params);
    next.delete('lose');
    setParams(next, { replace: true });
    setLostReason(null);
  };

  return (
    <>

      {message && <MessageComposer channel={message} to={{ name: lead?.name ?? deal.name, phone: lead?.phone, email: lead?.email }} logUrl={`/api/deals/${deal.id}/activities`} onClose={() => setMessage(null)} onSent={() => queryClient.invalidateQueries({ queryKey: ['deal', id] })} />}
      {/* The same record shell as leads and contacts (HubSpot's record, design audit S1): highlight and details on the
          left, the stage bar, tabs and work in the middle, linked records on the right. */}
      <HsRecord
        back={{ to: `/app/pipeline?pipeline=${pipeline.id}`, label: labels.nav.pipeline }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={deal.name} title={false} />
            </span>
            <h1 className="hs-name">{deal.name}</h1>
            <span className="hs-tags">
            {stage?.kind === 'won' && <Lozenge appearance="success">{d.wonPill}</Lozenge>}
            {stage?.kind === 'lost' && <Lozenge appearance="removed">{d.lostPill}</Lozenge>}
            </span>
            <span className="hs-sub">{[dealNumber(deal.number), deal.value != null ? inrShort(deal.value) : null, lead ? [lead.locality, lead.city].filter(Boolean).join(', ') : null].filter(Boolean).join(' · ')}</span>
            <span className="hs-line">
            {/* Pipedrive's deal header: the owner, then Won and Lost (or Reopen once closed), then more. */}
            {deal.ownerName && (
              <span className="pd-owner">
                <Initials name={deal.ownerName} small title={false} />
                <span>
                  <strong>{deal.ownerName}</strong>
                  <span className="muted">{d.owner}</span>
                </span>
              </span>
            )}
            </span>
          </>
        }
        buttons={[
          { key: 'note', label: d.noteBtn, icon: EditIcon, onClick: () => { setTab('overview'); setComposer('note'); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.pd-composer textarea')?.focus()); } },
          { key: 'activity', label: d.activityBtn, icon: CalendarIcon, onClick: () => { setTab('overview'); setComposer('activity'); } },
          { key: 'call', label: labels.leads.call, icon: PhoneIcon, href: lead?.phone ? `tel:${lead.phone}` : undefined, disabled: !lead?.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'wa', label: labels.leads.whatsapp, icon: CommentIcon, onClick: () => setMessage('whatsapp'), disabled: !lead?.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'email', label: labels.leadRecord.email, icon: EmailIcon, onClick: () => setMessage('email'), disabled: !lead?.email, disabledReason: labels.hsRecord.noEmail },
          ...(can('site_visits.create') ? [{ key: 'visit', label: d.visitBtn, icon: LocationIcon, onClick: () => navigate(`/app/site-visits/new?dealId=${deal.id}`) }] : []),
        ]}
        more={
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={labels.invoices.more} />}
            >
              <DropdownItemGroup>
                {lead?.phone && <DropdownItem href={`tel:${lead.phone}`}>{`${labels.leads.call} ${formatPhone(lead.phone)}`}</DropdownItem>}
                {lead?.phone && <DropdownItem href={whatsappUrl(lead.phone)} target="_blank">{labels.leads.whatsapp}</DropdownItem>}
                {can('site_visits.create') && <DropdownItem onClick={() => navigate(`/app/site-visits/new?dealId=${deal.id}`)}>{labels.visits.schedule}</DropdownItem>}
                {can('deals.delete') && <DropdownItem onClick={() => setConfirmDelete(true)}>{d.deleteDeal}</DropdownItem>}
              </DropdownItemGroup>
            </DropdownMenu>
        }
        primary={
          <span className="quick-actions">
            {canEdit && stage?.kind === 'open' && wonStage && (
              <button type="button" className="pd-won-btn" onClick={() => startBooking()}>
                {d.wonButton}
              </button>
            )}
            {canEdit && stage?.kind === 'open' && lostStage && (
              <button type="button" className="pd-lost-btn" onClick={() => openLose()}>
                {d.lostButton}
              </button>
            )}
            {canEdit && stage?.kind !== 'open' && (
              <Button
                onClick={async () => {
                  const first = pipeline.stages.find((s2) => s2.kind === 'open');
                  if (!first) return;
                  const ok = stage?.kind === 'won' ? await askConfirm({ title: d.reopenTitle, body: d.reopenBody(deal.advanceAmount != null ? inrShort(deal.advanceAmount) : null), action: d.reopen }) : true;
                  if (ok) void update({ stageId: [...stagesVisited].reverse().map((sid) => pipeline.stages.find((x) => x.id === sid)).find((x) => x?.kind === 'open')?.id ?? first.id, reopen: true });
                }}
              >
                {d.reopen}
              </Button>
            )}
            {can('quotations.create') && (
              <Button appearance="primary" onClick={() => void createQuote()}>
                {labels.quotes.create}
              </Button>
            )}
          </span>
        }
        about={
          <>
                <Panel title={d.summary} actions={canEdit && !edit && <Button onClick={() => setEdit({ value: deal.value ? String(deal.value) : '', expectedCloseDate: deal.expectedCloseDate ?? '', advance: deal.advanceAmount != null ? String(deal.advanceAmount) : '' })}>{labels.common.edit}</Button>}>
                  {edit ? (
                    <form
                      className="form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const n = (x: string) => (x ? Number(x.replace(/[^\d]/g, '')) : null);
                        const ok = await update({
                          value: n(edit.value),
                          expectedCloseDate: edit.expectedCloseDate || null,
                          ...(deal.advanceAmount != null ? { advanceAmount: n(edit.advance) ?? 0 } : {}),
                        });
                        if (ok) setEdit(null);
                      }}
                    >
                      <div className="form-grid">
                        <TextField id="edit-value" label={d.value} inputMode="numeric" value={edit.value} onChange={(value) => setEdit({ ...edit, value })} />
                        {deal.advanceAmount != null ? (
                          <TextField id="edit-advance" label={d.advance} inputMode="numeric" value={edit.advance} onChange={(advance) => setEdit({ ...edit, advance })} />
                        ) : (
                          <TextField id="edit-close" label={d.expectedClose} type="date" value={edit.expectedCloseDate} onChange={(expectedCloseDate) => setEdit({ ...edit, expectedCloseDate })} />
                        )}
                      </div>
                      <ErrorNotice error={error} />
                      <div className="form-actions">
                        <Button type="submit" appearance="primary">{labels.common.save}</Button>
                        <Button appearance="subtle" onClick={() => setEdit(null)}>{labels.common.cancel}</Button>
                      </div>
                    </form>
                  ) : (
                    <dl className="details">
                      {shown('value') && (
                        <>
                          <dt>{d.value}</dt>
                          {/* HubSpot labels amounts; the quote total includes GST, so say which the deal value is. */}
                          <dd>{deal.value != null ? d.valueGst(`₹${deal.value.toLocaleString('en-IN')}`, Boolean(workspace?.dealValueIncludesGst)) : '—'}</dd>
                        </>
                      )}
                      {/* The deal's money as the project and invoices see it, from the one source of figures. */}
                      {fig && shown('money') && (fig.acceptedQuote ?? fig.latestQuote) != null && (
                        <>
                          <dt>{fig.acceptedQuote != null ? d.figAccepted : d.figQuoted}</dt>
                          <dd>{`₹${Math.round(fig.acceptedQuote ?? fig.latestQuote ?? 0).toLocaleString('en-IN')}`}</dd>
                        </>
                      )}
                      {fig && shown('money') && (fig.billed > 0 || fig.received > 0) && (
                        <>
                          <dt>{d.figBilled}</dt>
                          <dd>{`₹${Math.round(fig.billed).toLocaleString('en-IN')}`}</dd>
                          <dt>{d.figReceived}</dt>
                          <dd>{`₹${Math.round(fig.received).toLocaleString('en-IN')}`}</dd>
                          <dt>{d.figDue}</dt>
                          <dd className={fig.due > 0 ? 'text-danger' : undefined}>{`₹${Math.round(fig.due).toLocaleString('en-IN')}`}</dd>
                        </>
                      )}
                      {!deal.bookedOn && shown('expectedClose') && (
                        <>
                          <dt>{d.expectedClose}</dt>
                          <dd>{deal.expectedCloseDate ? formatDate(deal.expectedCloseDate) : '—'}</dd>
                        </>
                      )}
                      {!canEdit && (
                        <>
                          <dt>{d.owner}</dt>
                          <dd>{deal.ownerName ?? labels.leads.unassigned}</dd>
                        </>
                      )}
                      {deal.advanceAmount != null && shown('advance') && (
                        <>
                          <dt>{d.advance}</dt>
                          <dd>{`₹${deal.advanceAmount.toLocaleString('en-IN')}${deal.bookedOn ? `, ${d.bookedOn.toLowerCase()} ${formatDate(deal.bookedOn)}` : ''}`}</dd>
                        </>
                      )}
                      <dt>{d.pipeline}</dt>
                      <dd>{pipeline.name}</dd>
                      {deal.lostReason && (
                        <>
                          <dt>{d.lostReason}</dt>
                          <dd>{lostReasons.find((r) => r.key === deal.lostReason)?.label ?? deal.lostReason}</dd>
                          {deal.lostTo && (
                            <>
                              <dt>{d.lostTo}</dt>
                              <dd>{deal.lostTo}</dd>
                            </>
                          )}
                          {deal.revisitOn && (
                            <>
                              <dt>{d.revisitOn}</dt>
                              <dd>{formatDate(deal.revisitOn)}</dd>
                            </>
                          )}
                        </>
                      )}
                      {lead && (
                        <>
                          <dt>{d.fromLead}</dt>
                          <dd>
                            <Link to={`/app/leads/${lead.id}`}>{`${lead.name} (${leadNumber(lead.number)})`}</Link>
                          </dd>
                        </>
                      )}
                    </dl>
                  )}
                </Panel>
                {lead && (
                  <Panel title={d.requirement}>
                    <dl className="details">
                      {[
                        [labels.leads.service, labelOf(leadOptions?.services, lead.service)],
                        [labels.leads.propertyType, labelOf(leadOptions?.propertyTypes, lead.propertyType)],
                        [labels.leads.configuration, labelOf(leadOptions?.configurations, lead.configuration)],
                        [labels.leads.carpetArea, lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : ''],
                        [labels.leads.budget, labelOf(leadOptions?.budgets, lead.budget)],
                        [labels.leads.possessionDate, lead.possessionDate ? formatDate(lead.possessionDate) : ''],
                        [labels.leads.locality, [lead.locality, lead.city].filter(Boolean).join(', ')],
                      ]
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                          <div key={label} className="details-row">
                            <dt>{label}</dt>
                            <dd>
                              {value} {label === labels.leads.locality && <MapsLink address={value} />}
                            </dd>
                          </div>
                        ))}
                    </dl>
                    {lead.requirements && <p className="prewrap">{lead.requirements}</p>}
                    <p className="muted">
                      <Link to={`/app/leads/${lead.id}`}>{d.leadHistory}</Link>
                    </p>
                  </Panel>
                )}
            <Panel title={labels.deals.deal}>
              <dl className="details">
                <dt>{d.owner}</dt>
                <dd>
                  {canEdit ? (
                    <span className="inline-select">
                      <PersonField id="deal-owner" label={d.owner} value={deal.ownerId} onChange={(v) => v !== deal.ownerId && void update({ ownerId: v })} clearable />
                    </span>
                  ) : (
                    (deal.ownerName ?? labels.leads.unassigned)
                  )}
                </dd>
                <RecordBranch kind="deal" id={deal.id} value={deal.branchId} canEdit={canEdit} />
                <dt>{d.stage}</dt>
                <dd>{stage?.name ?? '—'}</dd>
                <dt>{d.inStage}</dt>
                <dd>{d.daysInStage(daysInStage(deal.stageChangedAt))}</dd>
              </dl>
            </Panel>
            <CustomFieldsCard object="deal" custom={deal.custom} endpoint={`/api/deals/${deal.id}`} canEdit={canEdit} queryKey={['deal', id]} />
          </>
        }
        tabs={[
          { key: 'overview', label: labels.leads.tabOverview },
          ...(can('site_visits.view') ? [{ key: 'site' as const, label: d.tabSite }] : []),
          ...(can('documents.view') ? [{ key: 'design' as const, label: d.tabDesign }] : []),
          ...(can('quotations.view') ? [{ key: 'quotations' as const, label: labels.quotes.title }] : []),
          ...(can('tasks.view') ? [{ key: 'tasks' as const, label: labels.tasks.title }] : []),
          { key: 'activity', label: d.activity, count: activities.length },
          ...(can('documents.view') ? [{ key: 'documents' as const, label: labels.documents.title }] : []),
        ]}
        active={tab}
        onTab={(k: string) => setTab(k as typeof tab)}
        main={
          <>
      {isMobile && (
        <PhoneStageStepper
          pipeline={pipeline}
          currentId={deal.stageId}
          onMove={
            canEdit && stage?.kind === 'open'
              ? (v) => {
                  if (v === lostStage?.id) openLose();
                  else if (v === wonStage?.id) startBooking();
                  else void update({ stageId: v });
                }
              : undefined
          }
        />
      )}
      {!isMobile && (
      <DealProgress
        pipeline={pipeline}
        currentId={deal.stageId}
        enteredAt={deal.stageChangedAt}
        moves={activities.filter((a) => /^Moved from /.test(a.body)).map((a) => ({ body: a.body, at: a.createdAt }))}
        createdAt={deal.createdAt}
        onSelect={
          canEdit
            ? async (v) => {
                if (v === lostStage?.id) openLose();
                else if (v === wonStage?.id) startBooking();
                else if (stage?.kind === 'won') {
                  const ok = await askConfirm({ title: d.reopenTitle, body: d.reopenBody(deal.advanceAmount != null ? inrShort(deal.advanceAmount) : null), action: d.reopen });
                  if (ok) void update({ stageId: v, reopen: true });
                } else void update({ stageId: v });
              }
            : undefined
        }
      />
      )}
            {!edit && !booking && <ErrorNotice error={error} />}
            {query.data.approval && <DealApproval dealId={deal.id} approval={query.data.approval} />}
            {stage?.kind === 'won' && can('projects.create') && <NoProjectYet dealId={deal.id} onStart={() => setBooking('start')} />}
            {tab === 'overview' && (
              <>
                <SummaryCard record={{ dealId: deal.id }} version={`${activities.length}-${activities[0]?.id ?? ''}`} />
                {/* Pipedrive's main column: a composer, Focus (what is planned) and History. */}
                <Panel title={d.composer}>
                  <div className="pd-composer">
                    <div className="seg" role="tablist" aria-label={d.composer}>
                      {(['note', 'activity'] as const).map((k) => (
                        <button key={k} type="button" role="tab" aria-selected={composer === k} className={composer === k ? 'is-on' : undefined} onClick={() => setComposer(k)}>
                          {d.composerTabs[k]}
                        </button>
                      ))}
                    </div>
                    {composer === 'note' ? (
                      <form
                        className="form"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!note.trim()) return;
                          try {
                            await api(`/api/deals/${deal.id}/activities`, { method: 'POST', json: { body: note } });
                            setNote('');
                            await refresh();
                          } catch (err) {
                            setError(err as Error);
                          }
                        }}
                      >
                        <TextArea aria-label={d.addNote} placeholder={labels.leads.notePlaceholder} value={note} minimumRows={2} resize="vertical" onChange={(e) => setNote(e.currentTarget.value)} />
                        <div>
                          <Button type="submit" appearance="primary" isDisabled={!note.trim()}>{d.addNote}</Button>
                        </div>
                      </form>
                    ) : (
                      <span className="quick-actions">
                        {can('calendar.create') && <Button onClick={() => navigate(`/app/calendar?new=1&dealId=${deal.id}&client=${encodeURIComponent(deal.name)}`)}>{d.scheduleMeeting}</Button>}
                        {can('site_visits.create') && <Button onClick={() => navigate(`/app/site-visits/new?dealId=${deal.id}`)}>{labels.visits.schedule}</Button>}
                        {can('tasks.create') && <Button onClick={() => setTab('tasks')}>{labels.tasks.add}</Button>}
                      </span>
                    )}
                  </div>
                </Panel>
                {can('calendar.view') && (
                  <Panel title={d.focus}>
                    <RecordSchedule dealId={deal.id} title={deal.name} />
                  </Panel>
                )}
                <Panel title={d.history}>
                  <div className="seg" role="tablist" aria-label={d.history}>
                    {(['all', 'notes', 'changes'] as const).map((k) => (
                      <button key={k} type="button" role="tab" aria-selected={historyTab === k} className={historyTab === k ? 'is-on' : undefined} onClick={() => setHistoryTab(k)}>
                        {d.historyTabs[k](k === 'all' ? activities.length : k === 'notes' ? activities.filter((x) => x.type === 'note').length : activities.filter((x) => x.type !== 'note').length)}
                      </button>
                    ))}
                  </div>
                  <ol className="timeline">
                    {activities
                      .filter((x) => historyTab === 'all' || (historyTab === 'notes') === ['note', 'whatsapp', 'instagram', 'messenger', 'email'].includes(x.type))
                      .map((x) => {
                        const moved = /^Moved from (.+?) to (.+?)(?: \(|,|$)/.exec(x.body);
                        return (
                          <li key={x.id} className={`timeline-item timeline-${x.type}`}>
                            <span className="timeline-meta">{[x.asLead ? d.asLead : null, x.authorName, formatDateTime(x.createdAt)].filter(Boolean).join(' · ')}</span>
                            {moved ? (
                              <span className="timeline-body">
                                {`${d.stage}: ${moved[1]} → `}
                                <strong className="text-success">{moved[2]}</strong>
                              </span>
                            ) : (
                              <span className="timeline-body">{labels.messages.channels[x.type] ? `${labels.messages.channels[x.type]}: ${x.body}` : x.body}</span>
                            )}
                          </li>
                        );
                      })}
                  </ol>
                </Panel>
              </>
            )}
            {tab === 'quotations' && (
              <Panel title={labels.quotes.title} actions={can('quotations.create') && <Button onClick={() => void createQuote()}>{labels.quotes.create}</Button>}>
                <DealQuotes dealId={deal.id} />
              </Panel>
            )}
            {tab === 'tasks' && (
              <Panel title={labels.tasks.title}>
                <RecordTasks dealId={deal.id} />
              </Panel>
            )}
            {tab === 'activity' && (
              <Panel title={d.activity}>
                <div className="stack">
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!note.trim()) return;
                try {
                  await api(`/api/deals/${deal.id}/activities`, { method: 'POST', json: { body: note } });
                  setNote('');
                  await refresh();
                } catch (err) {
                  setError(err as Error);
                }
              }}
            >
              <TextArea aria-label={d.addNote} placeholder={labels.leads.notePlaceholder} value={note} minimumRows={2} resize="vertical" onChange={(e) => setNote(e.currentTarget.value)} />
              <div>
                <Button type="submit" appearance="primary" isDisabled={!note.trim()}>{d.addNote}</Button>
              </div>
            </form>
            <ol className="timeline">
              {activities.map((a) => (
                <li key={a.id} className={`timeline-item timeline-${a.type}`}>
                  <span className="timeline-meta">{[a.asLead ? d.asLead : null, a.authorName, formatDateTime(a.createdAt)].filter(Boolean).join(' · ')}</span>
                  <span className="timeline-body">{a.body}</span>
                </li>
              ))}
            </ol>
                </div>
              </Panel>
            )}
            {tab === 'documents' && (
              <Panel title={labels.documents.title}>
                <RecordDocuments dealId={deal.id} clientName={deal.name} />
              </Panel>
            )}
            {tab === 'site' && <DealSite dealId={deal.id} leadId={deal.leadId ?? null} />}
            {tab === 'design' && <DealDesign dealId={deal.id} />}
          </>
        }
        right={
          <>
            {lead && (
              <HsCard title={labels.leads.title} count={1}>
                <Link to={`/app/leads/${lead.id}`}>{`${leadNumber(lead.number)} ${lead.name}`}</Link>
                <span className="cell-sub">{formatPhone(lead.phone) || lead.email}</span>
              </HsCard>
            )}
            {lead?.contactId && (
              <HsCard title={labels.contacts.title} count={1}>
                <Link to={`/app/contacts/${lead.contactId}`}>{lead.name}</Link>
              </HsCard>
            )}
            {can('projects.view') && (
              <HsCard title={labels.projects.title}>
                <DealProject dealId={deal.id} onStart={() => setBooking(stage?.kind === 'won' ? 'start' : 'book')} />
              </HsCard>
            )}
            <CommissionCard dealId={deal.id} />
            {can('tasks.view') && (
              <HsCard title={labels.tasks.title}>
                <RecordTasks dealId={deal.id} />
              </HsCard>
            )}
            <RelatedCustomRecords kind="deal" id={deal.id} label={deal.name} />
          </>
        }
      />
      {/* Pipedrive's floating pill on a phone: add a note, call, e-mail. */}
      {isMobile && (
        <div className="pd-phone-pill" role="group" aria-label={d.quickActions}>
          <button type="button" aria-label={d.phoneAddNote} onClick={() => { setTab('overview'); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.pd-composer textarea')?.focus()); }}>
            <AddIcon label="" color="currentColor" />
          </button>
          {lead?.phone && (
            <a href={`tel:${lead.phone}`} aria-label={`${labels.leads.call} ${formatPhone(lead.phone)}`}>
              <PhoneIcon label="" color="currentColor" />
            </a>
          )}
          {lead?.email && (
            <a href={`mailto:${lead.email}`} aria-label={labels.leadRecord.email}>
              <EmailIcon label="" color="currentColor" />
            </a>
          )}
        </div>
      )}

      <ModalTransition>
        {losing && lostStage && (
          <ModalDialog onClose={closeLose} width="small">
            <ModalHeader>
              <ModalTitle>{d.markLostTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <ErrorNotice error={error} />
              <div className="form">
                <SelectField id="lost-reason" label={d.lostReason} required options={lostReasons} value={lostReason} onChange={setLostReason} inModal />
                <TextAreaField id="lost-comment" label={d.lostComment} value={lostComment} onChange={setLostComment} hint={d.lostCommentHint} />
                <TextField id="lost-to" label={d.lostTo} value={lostTo} onChange={setLostTo} hint={d.lostToHint} />
                <TextField id="revisit-on" label={d.revisitOn} type="date" value={revisitOn} onChange={setRevisitOn} hint={d.revisitHint} />
                <div className="lchips" role="group" aria-label={labels.lost.quick}>
                  {labels.lost.quickDates.slice(2).map(([days, text]) => (
                    <button key={days} type="button" aria-pressed={revisitOn === plusDays(days)} className={revisitOn === plusDays(days) ? 'lchip is-on' : 'lchip'} onClick={() => setRevisitOn(plusDays(days))}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            </ModalBody>
            <ModalFooter>
              {/* Pipedrive: a link to the firm's reason list, then Cancel and a red Mark as lost. */}
              {can('settings.workspace') && (
                <Link className="pd-lost-manage" to="/app/settings/close-reasons">
                  {d.manageLostReasons}
                </Link>
              )}
              <span className="spacer" />
              <Button appearance="subtle" onClick={closeLose}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                isDisabled={!lostReason}
                onClick={async () => {
                  const ok = await update({ stageId: lostStage.id, lostReason, lostTo: lostTo.trim() || null, revisitOn: revisitOn || null, lostComment: lostComment.trim() || undefined });
                  if (ok) closeLose();
                }}
              >
                {d.markLost}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {booking && <BookingDialog deal={deal} startOnly={booking === 'start'} onClose={() => setBooking(null)} />}
        {confirmDelete && (
          <ModalDialog onClose={() => setConfirmDelete(false)} width="small">
            <ModalHeader>
              <ModalTitle appearance="danger">{d.deleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{d.deleteBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                onClick={async () => {
                  await api(`/api/deals/${deal.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['deals'] });
                  navigate('/app/pipeline', { replace: true });
                }}
              >
                {labels.common.delete}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
      {confirmDialog}
    </>
  );
}

/** The deal's Site tab: every site visit, including those made while it was a lead, with rooms and photos (spec step 2). */
function DealSite({ dealId, leadId }: { dealId: string; leadId: string | null }) {
  const q = useQuery({
    queryKey: ['visits', 'deal', dealId],
    queryFn: () => api<{ visits: Array<{ id: string; number: number; purpose: string; status: string; scheduledAt: string; roomCount?: number; photoCount?: number; assignedName?: string | null }> }>(`/api/site-visits?range=all&dealId=${dealId}`),
  });
  const visits = q.data?.visits ?? [];
  return (
    <Panel title={d.tabSite}>
      {visits.length === 0 ? (
        <div className="stack-sm">
          <p className="muted">{d.noVisits}</p>
          <div>
            <LinkButton href={`/app/site-visits/new?dealId=${dealId}${leadId ? `&leadId=${leadId}` : ''}`}>{labels.visits.schedule}</LinkButton>
          </div>
        </div>
      ) : (
        <ul className="lvisits">
          {visits.map((v) => (
            <li key={v.id}>
              <Link to={`/app/site-visits/${v.id}`}>{`SV-${String(v.number).padStart(4, '0')}`}</Link>
              <span>{formatDateTime(v.scheduledAt)}</span>
              <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'removed' : 'inprogress'}>{labels.leadRecord.visitStatus[v.status] ?? v.status}</Lozenge>
              {v.assignedName && <span className="muted">{v.assignedName}</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const DESIGN_SECTIONS: Array<{ key: string; cats: string[] }> = [
  { key: 'brief', cats: ['design_brief'] },
  { key: 'concepts', cats: ['concept', 'moodboard'] },
  { key: 'drawings', cats: ['drawing', 'approval'] },
  { key: 'renders', cats: ['3d_view', 'render'] },
];

/**
 * The deal's Design tab (spec step 2): the brief, concepts and moodboards, drawings, and 3D views and renders,
 * each with its revision, whether the client has seen it and their approval, and an upload in every section.
 */
function DealDesign({ dealId }: { dealId: string }) {
  const [uploading, setUploading] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['documents', `dealId=${dealId}`, 'design'],
    queryFn: () => api<{ documents: Array<{ id: string; title: string; category: string; status: string; currentRevision: number; sharedRevision: number | null; updatedAt: string }> }>(`/api/documents?dealId=${dealId}`),
  });
  const all = q.data?.documents ?? [];
  const design = all.filter((x) => DESIGN_SECTIONS.some((s) => s.cats.includes(x.category)));
  const approved = design.filter((x) => x.status === 'approved').length;
  const waiting = design.filter((x) => x.status === 'for_approval').length;
  const changes = design.filter((x) => x.status === 'changes_requested').length;
  return (
    <div className="stack-sm">
      <DesignBriefForm dealId={dealId} />
      <div className="lkpis">
        {(
          [
            [d.design.files, String(design.length)],
            [d.design.approved, String(approved)],
            [d.design.waiting, String(waiting)],
            [d.design.changes, String(changes)],
          ] as Array<[string, string]>
        ).map(([k, v]) => (
          <div key={k} className="lkpi">
            <span className="lkpi-text">
              <span className="lkpi-label">{k}</span>
              <span className="lkpi-value">{v}</span>
            </span>
          </div>
        ))}
      </div>
      {DESIGN_SECTIONS.map((sec) => {
        const docs = design.filter((x) => sec.cats.includes(x.category));
        return (
          <Panel key={sec.key} title={d.design.sections[sec.key]!} actions={<Button spacing="compact" iconBefore={AddIcon} onClick={() => setUploading(sec.cats[0]!)}>{d.design.upload}</Button>}>
            {docs.length === 0 ? (
              <p className="muted">{d.design.empty[sec.key]}</p>
            ) : (
              <table className="dtable">
                <thead>
                  <tr>
                    <th>{d.design.colTitle}</th>
                    <th>{d.design.colVersion}</th>
                    <th>{d.design.colClient}</th>
                    <th>{d.design.colUpdated}</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <Link to={`/app/documents/${x.id}`}>{x.title}</Link>
                      </td>
                      <td>{`R${x.currentRevision}${x.sharedRevision !== null && x.currentRevision > x.sharedRevision ? ` · ${d.design.notShared}` : ''}`}</td>
                      <td>
                        <Lozenge appearance={x.status === 'approved' ? 'success' : x.status === 'changes_requested' ? 'removed' : x.status === 'for_approval' ? 'inprogress' : 'default'}>{labels.documents.status[x.status] ?? x.status}</Lozenge>
                      </td>
                      <td>{formatDate(x.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        );
      })}
      {uploading && <UploadModal dealId={dealId} category={uploading} onClose={() => { setUploading(null); void q.refetch(); }} />}
    </div>
  );
}

interface Brief {
  rooms: string[];
  styles: string[];
  household: string | null;
  lifestyle: string | null;
  colours: string | null;
  materialsLiked: string | null;
  avoid: string | null;
  mustHaves: string | null;
  storage: string | null;
  vastu: string | null;
  budget: string | null;
  moveIn: string | null;
  references: string | null;
  notes: string | null;
}

/** The design brief as a real form (Programa / Houzz Pro client questionnaire), saved on the deal. */
function DesignBriefForm({ dealId }: { dealId: string }) {
  const b = d.design.brief;
  const { can } = useSession();
  const q = useQuery({ queryKey: ['deal-brief', dealId], queryFn: () => api<{ brief: Brief | null; suggested: { budget: string | null } | null; styles: string[] }>(`/api/deals/${dealId}/brief`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  return <BriefEditor key={dealId} dealId={dealId} initial={q.data.brief} suggestedBudget={q.data.suggested?.budget ?? null} styles={q.data.styles} editable={can('deals.edit')} labelsFor={b} />;
}

function BriefEditor({ dealId, initial, suggestedBudget, styles, editable, labelsFor: b }: { dealId: string; initial: Brief | null; suggestedBudget: string | null; styles: string[]; editable: boolean; labelsFor: (typeof d.design)['brief'] }) {
  const queryClient = useQueryClient();
  const empty: Brief = { rooms: [], styles: [], household: null, lifestyle: null, colours: null, materialsLiked: null, avoid: null, mustHaves: null, storage: null, vastu: null, budget: suggestedBudget, moveIn: null, references: null, notes: null };
  const [v, setV] = useState<Brief>(initial ?? empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const toggle = (key: 'rooms' | 'styles', value: string) => setV({ ...v, [key]: v[key].includes(value) ? v[key].filter((x) => x !== value) : [...v[key], value] });
  const field = (key: keyof Brief) => (value: string) => setV({ ...v, [key]: value });
  const str = (key: keyof Brief) => (v[key] as string | null) ?? '';
  return (
    <Panel title={b.title}>
      <fieldset className="fieldset form" disabled={!editable}>
        <p className="muted">{b.hint}</p>
        <ErrorNotice error={error} />
        <div className="field">
          <span className="field-label">{b.rooms}</span>
          <div className="chip-radio" role="group" aria-label={b.rooms}>
            {labels.visits.roomSuggestions.map((r) => (
              <button key={r} type="button" aria-pressed={v.rooms.includes(r)} className={`chip-radio-option${v.rooms.includes(r) ? ' is-selected' : ''}`} onClick={() => toggle('rooms', r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">{b.styles}</span>
          <div className="chip-radio" role="group" aria-label={b.styles}>
            {styles.map((st) => (
              <button key={st} type="button" aria-pressed={v.styles.includes(st)} className={`chip-radio-option${v.styles.includes(st) ? ' is-selected' : ''}`} onClick={() => toggle('styles', st)}>
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="form-grid form-grid-pair">
          <TextAreaField id="br-house" label={b.household} hint={b.householdHint} value={str('household')} onChange={field('household')} />
          <TextAreaField id="br-life" label={b.lifestyle} hint={b.lifestyleHint} value={str('lifestyle')} onChange={field('lifestyle')} />
          <TextField id="br-col" label={b.colours} value={str('colours')} onChange={field('colours')} />
          <TextField id="br-mat" label={b.materialsLiked} value={str('materialsLiked')} onChange={field('materialsLiked')} />
          <TextAreaField id="br-must" label={b.mustHaves} value={str('mustHaves')} onChange={field('mustHaves')} />
          <TextAreaField id="br-avoid" label={b.avoid} value={str('avoid')} onChange={field('avoid')} />
          <TextAreaField id="br-store" label={b.storage} value={str('storage')} onChange={field('storage')} />
          <TextField id="br-vastu" label={b.vastu} value={str('vastu')} onChange={field('vastu')} />
          <TextField id="br-budget" label={b.budget} value={str('budget')} onChange={field('budget')} />
          <TextField id="br-move" label={b.moveIn} type="date" value={str('moveIn')} onChange={field('moveIn')} />
        </div>
        <TextAreaField id="br-ref" label={b.references} value={str('references')} onChange={field('references')} />
        <TextAreaField id="br-notes" label={b.notes} value={str('notes')} onChange={field('notes')} />
        {editable && (
          <span>
            <Button
              appearance="primary"
              isLoading={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await api(`/api/deals/${dealId}/brief`, { method: 'PUT', json: { ...v, moveIn: v.moveIn || null } });
                  await queryClient.invalidateQueries({ queryKey: ['deal-brief', dealId] });
                  toast(b.saved);
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {b.save}
            </Button>
          </span>
        )}
      </fieldset>
    </Panel>
  );
}

/** Pipedrive's phone stage stepper: ‹ the current stage (n of N, pipeline) ›. The arrows move the deal one stage. */
function PhoneStageStepper({ pipeline, currentId, onMove }: { pipeline: Pipeline; currentId: string; onMove?: (stageId: string) => void }) {
  const open = pipeline.stages.filter((s) => s.kind === 'open');
  const i = open.findIndex((s) => s.id === currentId);
  const current = pipeline.stages.find((s) => s.id === currentId);
  const prev = i > 0 ? open[i - 1] : undefined;
  const next = i >= 0 && i < open.length - 1 ? open[i + 1] : undefined;
  return (
    <div className="pd-stepper">
      <IconButton appearance="subtle" icon={ChevronLeftIcon} label={prev ? d.moveBackTo(prev.name) : d.firstStage} isDisabled={!onMove || !prev} onClick={() => prev && onMove?.(prev.id)} />
      <span className="pd-stepper-mid">
        <strong>{current?.name}</strong>
        <span className="muted">{i >= 0 ? d.stageOf(i + 1, open.length, pipeline.name) : pipeline.name}</span>
        <span className="pd-stepper-bar" aria-hidden="true">
          {open.map((s, k) => (
            <span key={s.id} className={k <= i || current?.kind === 'won' ? 'is-on' : ''} />
          ))}
        </span>
      </span>
      <IconButton appearance="subtle" icon={ChevronRightIcon} label={next ? d.moveOnTo(next.name) : d.lastStage} isDisabled={!onMove || !next} onClick={() => next && onMove?.(next.id)} />
    </div>
  );
}
