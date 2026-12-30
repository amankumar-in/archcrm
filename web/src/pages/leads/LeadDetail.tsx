import { useWhatsapp } from '../../lib/useWhatsapp';
import { placeText } from '../../lib/map';
import { useFirmKind } from '../../lib/firm-kind';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { RecordBranch } from '../../components/Branch';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { ConsentCard, StoppedNotice } from '../../components/Consent';
import { MoneyField, TextField } from '../../components/fields';
import { HsRecord, useSideColumn } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { LayoutCards } from '../../components/LayoutCards';
import Lozenge from '../../components/Lozenge';
import { MapPlace } from '../../components/MapPlace';
import { mediaSrc } from '../../components/media/Gallery';
import { MessageComposer } from '../../components/MessageComposer';
import { PersonSelect } from '../../components/People';
import { PropertyHistoryPanel } from '../../components/RecordHistory';
import { RowsCard } from '../../components/RecordRows';
import { SummariseButton, SummaryCard } from '../../components/SummaryCard';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { Upcoming } from '../../components/Upcoming';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { usePipelines, type Deal } from '../../lib/deals';
import { refreshLeads, type PathLead } from '../../lib/leadPath';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions, type Lead, type LeadActivity } from '../../lib/leads';
import { inr } from '../../lib/money';
import { quoteNumber, useNewQuote } from '../../lib/quotations';
import { leadValueBasis } from '../../lib/lead-value';
import { useFields } from '../../lib/fields';
import { useRecent } from '../../lib/recent';
import { useVisitOptions, visitNumber } from '../../lib/visits';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import Button, { IconButton, LinkButton, LinkIconButton } from '../../ui/Button';
import { AddIcon, ArrowRightIcon, EditIcon, EmailIcon, PhoneIcon, ShowMoreHorizontalIcon, WhatsappIcon } from '../../ui/icons';
import { useFirmTypes } from '../auth/fields';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { BookingDialog } from '../deals/BookingDialog';
import { DealApproval } from '../deals/DealApproval';
import { RecordDocuments } from '../documents/DocumentsPages';
import { CommissionCard } from '../purchase/Commissions';
import { BookVisit } from '../visits/BookVisit';
import { Measurements } from '../visits/Measurements';
import { wantOf } from './LeadCells';
import { Journey } from '../../components/Journey';
import { LeadDesign } from './LeadDesign';
import { WantsCard } from './WantsCard';
import { MergeLeads, type Duplicate } from './MergeLeads';
import { ActivityTimeline, LogActivity, SitePhotos, isLogKind, type LeadPhoto, type LeadQuote, type LeadVisit, type LogKind, withoutUndone } from './LeadParts';
import { LeadSequenceCard } from './LeadSequence';
import { FollowUp } from './FollowUp';
import { StageBar, pipelineOf } from './StageBar';
import { useMoveLead } from './useMoveLead';

const l = labels.leads;
const p = labels.leadPath;
const d = labels.deals;

interface KnownLead { id: string; number: number; name: string | null; ownerName: string | null; status?: string | null; canOpen: boolean }
interface LeadAnswer {
  lead: Lead & { ownerName: string | null };
  pipelineId: string;
  following: boolean;
  activities: LeadActivity[];
  duplicates: KnownLead[];
  deal: { id: string; number: number; stageName: string; kind: 'open' | 'won' | 'lost'; pipelineId: string } | null;
  project: { id: string; number: number; name: string; status: string } | null;
  referredBy: { id: string; name: string } | null;
  client: { id: string; name: string; number: number } | null;
  visits: LeadVisit[];
  photos: LeadPhoto[];
  photoCount: number;
  quotations: LeadQuote[];
  counts: { documents: number };
}
interface DealAnswer {
  deal: Deal & { ownerName: string | null; advanceAmount: number | null; bookedOn: string | null };
  /** Whether this person may open the lead behind it. */
  leadOpen: boolean;
  lead: Partial<Lead> & { id: string; number: number; name: string; phone: string | null; email: string | null } | null;
  activities: LeadActivity[];
  followUp: { id: string; dueAt: string } | null;
  figures: { acceptedQuote: number | null; latestQuote: number | null; billed: number; received: number; refunded: number; due: number; balance: number | null } | null;
  approval: { stageName: string; byName: string | null; at: string; canDecide: boolean; mine: boolean; approvers: string[] } | null;
}

const Row = ({ label, children }: { label: string; children?: ReactNode }) =>
  children ? (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  ) : null;

/** /app/leads/:id */
export function LeadDetail() {
  const { id = '' } = useParams();
  return <LeadPage key={id} leadId={id} dealId={null} />;
}

/** /app/pipeline/:id, the address deals had: it opens the lead. One with no lead behind it, or none this person may see, opens the same page here. */
export function PipelineLead() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const q = useQuery({ queryKey: ['deal', id], queryFn: () => api<DealAnswer>(`/api/deals/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  if (q.data.leadOpen) return <Navigate to={`/app/leads/${q.data.deal.leadId}${params.size ? `?${params}` : ''}`} replace />;
  return <LeadPage key={id} leadId={null} dealId={id} />;
}

type Tab = 'overview' | 'site' | 'design' | 'quotes' | 'documents';

/**
 * One lead, from the first call to the booking: where it stands, what is next, what was said, and its visits, design,
 * quotations and documents. Before the pipeline it is a lead; from the first pipeline stage a deal carries its stage and
 * value behind it. The person reading sees one page either way.
 */
function LeadPage({ leadId, dealId: ownDeal }: { leadId: string | null; dealId: string | null }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const newQuote = useNewQuote();
  const { can, workspace } = useSession();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const logParam = params.get('log');
  const [composer, setComposer] = useState<LogKind | null>(isLogKind(logParam) ? logParam : null);
  const [addingTask, setAddingTask] = useState(logParam === 'task');
  // A link may name the tab: the handover notice and the quotation open the design.
  const [asked] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (['design', 'site', 'quotes', 'documents'] as const).find((k) => k === asked.get('tab')) ?? 'overview');
  const [message, setMessage] = useState<'whatsapp' | 'email' | 'sms' | null>(null);
  const wa = useWhatsapp();
  const [window_, setWindow] = useState<'visit' | 'history' | 'archive' | 'project' | 'plan' | 'merge' | null>(null);
  // Someone who came in twice: the same phone, email or name on another lead.
  const twins = useQuery({ queryKey: ['lead', 'duplicates', leadId], enabled: Boolean(leadId && can('leads.edit')), queryFn: () => api<{ duplicates: Duplicate[] }>(`/api/leads/${leadId}/duplicates`) }).data?.duplicates ?? [];
  const [error, setError] = useState<Error | null>(null);
  const [sideOpen, setSideOpen] = useSideColumn();
  const [openedAt] = useState(() => Date.now());
  // The pipeline looked at before the lead is in one.
  const smsOn = Boolean(useFirmTypes().data?.smsEnabled);
  const options = useLeadOptions().data;
  const firm = useFirmKind();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const pipelineData = usePipelines().data;
  const pipelines = pipelineData?.pipelines ?? [];
  const mover = useMoveLead(pipelines);

  const leadQ = useQuery({ queryKey: ['lead', leadId], enabled: Boolean(leadId), queryFn: () => api<LeadAnswer>(`/api/leads/${leadId}`) });
  const dealId = ownDeal ?? leadQ.data?.deal?.id ?? null;
  const dealQ = useQuery({ queryKey: ['deal', dealId], enabled: Boolean(dealId) && can('deals.view'), queryFn: () => api<DealAnswer>(`/api/deals/${dealId}`) });
  // Without the lead behind it, its visits and quotations come from their own lists.
  const alone = Boolean(ownDeal);
  const visitsQ = useQuery({ queryKey: ['visits', 'deal', ownDeal], enabled: alone && can('site_visits.view'), queryFn: () => api<{ visits: LeadVisit[] }>(`/api/site-visits?range=all&dealId=${ownDeal}`) });
  const quotesQ = useQuery({ queryKey: ['quotations', `deal-${ownDeal}`], enabled: alone && can('quotations.view'), queryFn: () => api<{ quotations: LeadQuote[] }>(`/api/quotations?dealId=${ownDeal}`) });
  const projectQ = useQuery({ queryKey: ['projects', 'deal', dealId], enabled: Boolean(dealId) && can('projects.view'), queryFn: () => api<{ projects: Array<{ id: string; number: number; name: string }> }>(`/api/projects?dealId=${dealId}`) });

  const answer = leadQ.data;
  const lead = answer?.lead ?? null;
  const inPipeline = dealQ.data ?? null;
  const deal = inPipeline?.deal ?? null;
  const person = lead ?? inPipeline?.lead ?? null;
  const name = person?.name ?? deal?.name ?? '';
  const ref = person ? leadNumber(person.number) : deal ? `D-${String(deal.number).padStart(4, '0')}` : '';
  useRecent(name ? { to: leadId ? `/app/leads/${leadId}` : `/app/pipeline/${ownDeal}`, title: name, sub: ref, path: '/app/leads' } : null);
  const loaded = Boolean(name);
  useEffect(() => {
    if (!loaded || !logParam) return;
    requestAnimationFrame(() => document.getElementById('lead-composer')?.scrollIntoView({ block: 'start' }));
    setParams((x) => { x.delete('log'); return x; }, { replace: true });
  }, [loaded, logParam, setParams]);

  if ((leadId && leadQ.isPending) || (dealId && can('deals.view') && dealQ.isPending) || !pipelineData) return <Loading />;
  if ((leadId && !answer) || (alone && !deal)) return <ErrorNotice error={leadQ.error ?? dealQ.error} />;

  const pipeline = pipelineOf(pipelines, deal?.pipelineId ?? answer?.deal?.pipelineId ?? answer?.pipelineId)!;
  const stage = deal ? pipeline.stages.find((s) => s.id === deal.stageId) : pipeline.stages.find((s) => s.name === answer?.deal?.stageName);
  const kind: PathLead['kind'] = stage ? stage.kind : lead?.status === 'unqualified' ? 'lost' : lead?.status === 'not_now' ? 'not_now' : 'open';
  const subject: PathLead = {
    leadId, dealId, name, kind,
    stage: stage ? stage.id : kind === 'open' ? (lead!.status === 'qualified' ? 'contacted' : lead!.status) : kind,
    pipelineId: stage ? pipeline.id : null,
    ownerId: deal?.ownerId ?? lead?.ownerId ?? null,
    value: deal?.value ?? null,
    expectedCloseDate: deal?.expectedCloseDate ?? null,
    notes: deal?.notes ?? null,
    dealCustom: deal?.custom ?? null,
  };
  const editLead = can('leads.edit') && Boolean(leadId);
  const editDeal = can('deals.edit') && Boolean(deal);
  const editAny = editLead || editDeal;
  // In the pipeline the lead's own history is already part of the deal's; its opening line says the same as the lead's.
  const activities: LeadActivity[] = inPipeline ? inPipeline.activities.filter((a) => !(a.type === 'created' && person && !(a as { asLead?: boolean }).asLead)) : (answer?.activities ?? []);
  const visits = answer?.visits ?? visitsQ.data?.visits ?? [];
  const quotes = answer?.quotations ?? quotesQ.data?.quotations ?? [];
  const photos = answer?.photos ?? [];
  const project = answer?.project ?? projectQ.data?.projects[0] ?? null;
  // Once a visit has said exactly where the site is, that is the address; the city typed at the start is not repeated.
  const site = visits.find((v) => v.address)?.address ?? null;
  const place = [person?.locality, person?.city].filter(Boolean).join(', ');
  const want = person ? wantOf({ configuration: person.configuration ?? null, service: person.service ?? null, requirements: person.requirements ?? null }, options) : '';
  const log = dealId && can('deals.view') ? `/api/deals/${dealId}/activities` : `/api/leads/${leadId}/activities`;
  const record = dealId && can('deals.view') ? { dealId } : { leadId: leadId! };
  const version = `${activities.length}-${activities[0]?.id ?? ''}`;

  const canLog = dealId ? can('deals.view') : editLead;
  const refresh = () => refreshLeads(client);
  const save = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    }
  };
  const patchLead = (json: Record<string, unknown>) => save(() => api(`/api/leads/${leadId}`, { method: 'PATCH', json }));
  const patchDeal = (json: Record<string, unknown>) => save(() => api(`/api/deals/${dealId}`, { method: 'PATCH', json }));

  // The next follow-up, wherever it is kept: one line, one control, before the pipeline and in it.
  const followAt = deal ? (inPipeline?.followUp?.dueAt ?? null) : (lead?.nextFollowUpAt ?? null);
  const followLate = Boolean(followAt && new Date(followAt).getTime() < openedAt);
  const setFollowUp = async (at: string | null) => {
    const ok = await save(() => (deal ? api(`/api/deals/${dealId}/follow-up`, { method: 'PUT', quiet: true, json: { at } }) : api(`/api/leads/${leadId}`, { method: 'PATCH', quiet: true, json: { nextFollowUpAt: at } })));
    if (ok && at) toast(labels.leadTop.followSet(formatDateTime(at)));
  };

  const createQuote = () => newQuote(dealId ? { dealId } : { leadId: leadId! }).catch((e: Error) => setError(e));

  /** The one filled button: the next thing this lead needs. */
  const quote = quotes.find((x) => x.status === 'accepted') ?? quotes.find((x) => ['draft', 'approved', 'sent', 'viewed'].includes(x.status));
  const planned = [...visits].reverse().find((v) => ['scheduled', 'checked_in'].includes(v.status));
  const next: { key: string; node: ReactNode } | null =
    kind === 'won'
      ? project
        ? { key: 'project', node: <LinkButton appearance="primary" iconAfter={ArrowRightIcon} href={`/app/projects/${project.id}`}>{d.openProject}</LinkButton> }
        : can('projects.create') && dealId ? { key: 'start', node: <Button appearance="primary" onClick={() => setWindow('project')}>{labels.projects.start}</Button> } : null
      : kind !== 'open'
        ? editAny ? { key: 'reopen', node: <Button appearance="primary" onClick={() => void mover.reopen(subject, lastOpen(activities))}>{labels.lost.reopen}</Button> } : null
        : quote?.status === 'accepted' && stage && mover.mayMove(subject, pipeline.stages.find((s) => s.kind === 'won')!)
          ? { key: 'book', node: <Button appearance="primary" onClick={() => void mover.move(subject, pipeline.stages.find((s) => s.kind === 'won')!)}>{can('projects.create') ? labels.projects.start : p.book}</Button> }
          : quote && can('quotations.view')
            ? { key: 'quote', node: <LinkButton appearance="primary" iconAfter={ArrowRightIcon} href={`/app/quotations/${quote.id}`}>{p.openQuote(quoteNumber(quote.number, quote.version))}</LinkButton> }
            : !visits.length && can('site_visits.create')
              ? { key: 'visit', node: <Button appearance="primary" onClick={() => setWindow('visit')}>{labels.visits.schedule}</Button> }
              : planned && can('site_visits.view')
                ? { key: 'planned', node: <LinkButton appearance="primary" iconAfter={ArrowRightIcon} href={`/app/site-visits/${planned.id}`}>{p.openVisit}</LinkButton> }
              : can('quotations.create')
                ? { key: 'quote', node: <Button appearance="primary" onClick={() => void createQuote()}>{labels.quotes.newQuote}</Button> }
                : null;

  const back = params.get('book') === '1' || params.get('lose') === '1';
  if (back) {
    // Old links that opened the booking or lost window on the deal's page.
    const lose = params.get('lose') === '1';
    queueMicrotask(() => {
      setParams({}, { replace: true });
      if (kind === 'open') void mover.move(subject, lose ? 'lost' : pipeline.stages.find((s) => s.kind === 'won')!);
    });
  }

  const same = (answer?.duplicates ?? []).filter((x) => x.canOpen);
  const editLink = editLead && <LinkIconButton spacing="compact" icon={EditIcon} label={labels.common.edit} href={`/app/leads/${leadId}/edit`} />;

  const about = tab === 'overview' && (
    <>
      <LayoutCards
        object="lead"
        action={editLink}
        before={deal && <MoneyRows answer={inPipeline!} canEdit={editDeal} onSave={patchDeal} reason={pipelineData.lostReasons.find((r) => r.key === deal.lostReason)?.label ?? deal.lostReason} />}
        standard={
          person
            ? {
                propertyType: <Row label={firm.lead.propertyType}>{labelOf(options?.propertyTypes, person.propertyType)}</Row>,
                location: <Row label={labels.leadRecord.location}>{site || place ? <>{placeText(site ?? place)} {leadId && (site || person.locality) && <MapPlace kind="lead" id={leadId} address={site ?? place} />}</> : null}</Row>,
                source: <Row label={l.source}>{[labelOf(options?.sources, person.source), lead?.sourceDetail].filter(Boolean).join(': ')}</Row>,
                budget: <Row label={firm.lead.budget}>{labelOf(options?.budgets, person.budget)}</Row>,
                carpetArea: firm.asks('carpetArea', person.carpetArea) && <Row label={l.carpetArea}>{person.carpetArea ? person.carpetArea.toLocaleString('en-IN') : ''}</Row>,
                possessionDate: <Row label={firm.lead.possessionDate}>{person.possessionDate && formatDate(person.possessionDate)}</Row>,
                altPhone: <Row label={l.altPhone}>{lead?.altPhone && lead.altPhone !== lead.phone ? formatPhone(lead.altPhone) : ''}</Row>,
              }
            : {}
        }
        extra={
          <>
            <dt>{l.owner}</dt>
            <dd>{editAny ? <PersonSelect inline label={l.owner} value={subject.ownerId} placeholder={l.unassigned} onChange={(v) => v && v !== subject.ownerId && void (editDeal ? patchDeal({ ownerId: v }) : patchLead({ ownerId: v }))} /> : (deal?.ownerName ?? lead?.ownerName ?? l.unassigned)}</dd>
            {leadId ? <RecordBranch kind="lead" id={leadId} value={lead?.branchId} canEdit={editLead} /> : <RecordBranch kind="deal" id={dealId!} value={deal?.branchId} canEdit={editDeal} />}
            {lead && kind === 'open' && (
              <>
                <dt>{l.priority}</dt>
                <dd>{editLead && options ? <TextSelect label={l.priority} value={lead.priority} onChange={(priority) => void patchLead({ priority })} options={options.priorities} /> : labelOf(options?.priorities, lead.priority)}</dd>
              </>
            )}
            {kind === 'open' && pipelines.length > 1 && (
              <Row label={labels.deals.pipeline}>
                {(stage ? editDeal : editLead && can('deals.create')) ? (
                  <TextSelect label={labels.deals.pipeline} value={pipeline.id} options={pipelines.map((x) => ({ key: x.id, label: x.name }))} onChange={(id) => { const to = pipelines.find((x) => x.id === id)!; if (!stage) void patchLead({ pipelineId: id }); else void mover.move(subject, to.stages.find((x) => x.kind === 'open' && x.name === stage.name) ?? to.stages.find((x) => x.kind === 'open')!); }} />
                ) : pipeline.name}
              </Row>
            )}
            {answer?.client && can('contacts.view') && <Row label={labels.leadRecord.contact}><Link className="lk" to={`/app/contacts/${answer.client.id}`}>{answer.client.name === name ? labels.quotes.linkContact : answer.client.name}</Link></Row>}
            {answer?.referredBy && <Row label={labels.contacts.referredBy}><Link className="lk" to={`/app/contacts/${answer.referredBy.id}`}>{answer.referredBy.name}</Link></Row>}
            {same.length > 0 && <Row label={p.otherLeads}>{same.map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link className="lk" to={`/app/leads/${x.id}`}>{leadNumber(x.number)}</Link></span>)}</Row>}
            {!deal && kind === 'lost' && <Row label={p.reason}>{labelOf(options?.unqualifiedReasons, lead?.unqualifiedReason)}</Row>}
            <Row label={l.createdOn}>{formatDate(lead?.createdAt ?? deal!.createdAt)}</Row>
          </>
        }
        after={lead && <SourceDetails lead={lead} />}
        custom={lead?.custom ?? null}
        endpoint={`/api/leads/${leadId}`}
        canEdit={editLead}
        queryKey={['lead', leadId ?? '']}
      />
    </>
  );

  return (
    <>
      {window_ === 'merge' && leadId && <MergeLeads leadId={leadId} name={name} duplicates={twins} onClose={() => setWindow(null)} />}
      {message && <MessageComposer channel={message} to={{ name, phone: person?.phone, email: person?.email }} logUrl={log} person={leadId ? { kind: 'lead', id: leadId } : undefined} onClose={() => setMessage(null)} onSent={refresh} />}
      <HsRecord
        back={{ to: '/app/leads', label: l.title }}
        highlight={
          <>
            <span className="hs-avatar"><Initials name={name} title={false} /></span>
            <h1 className="hs-name">{name}</h1>
            <span className="hs-tags">
              {kind !== 'open' && <Lozenge appearance={kind === 'won' ? 'success' : 'default'}>{kind === 'won' ? stage!.name : kind === 'lost' ? p.lost : p.notNow}</Lozenge>}
              {lead?.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
            </span>
            <span className="hs-sub">
              {[ref, formatPhone(person?.phone) || person?.email, want].filter(Boolean).join(' · ')}
            </span>
          </>
        }
        buttons={[
          // Calling opens "how did it go", so writing it down is one press once you hang up.
          ...(person?.phone ? [{ key: 'call', label: l.call, icon: PhoneIcon, href: `tel:${person.phone}`, onClick: () => { setTab('overview'); setComposer('call'); } }, { key: 'wa', label: l.whatsapp, icon: WhatsappIcon, ...wa.button(person.phone, () => setMessage('whatsapp')) }] : []),
          ...(person?.email ? [{ key: 'email', label: labels.leadRecord.email, icon: EmailIcon, onClick: () => setMessage('email') }] : []),
          ...(canLog ? [{ key: 'note', label: labels.leadRecord.noteOrCall, icon: EditIcon, onClick: () => { setTab('overview'); setComposer('note'); } }] : []),
        ]}
        primary={next?.node}
        more={
          <DropdownMenu<HTMLButtonElement>
            placement="bottom-end"
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={labels.hsLead.more} />}
          >
            <DropdownItemGroup>
              {/* A booked, lost or paused lead has no stage bar, so its way back is here when the button above is another. */}
              {kind === 'won' && editDeal && <DropdownItem onClick={() => void mover.reopen(subject, lastOpen(activities))}>{labels.lost.reopen}</DropdownItem>}
              {can('quotations.create') && !(next?.key === 'quote' && !quote) && <DropdownItem onClick={() => void createQuote()}>{labels.quotes.newQuote}</DropdownItem>}
              {leadId && can('leads.edit') && <DropdownItem onClick={() => setWindow('merge')}>{labels.mergeLeads.menu}</DropdownItem>}
              {smsOn && person?.phone && <DropdownItem onClick={() => setMessage('sms')}>{labels.messages.sms}</DropdownItem>}
              {leadId && (
                <DropdownItem
                  onClick={() => void save(async () => {
                    await api(`/api/leads/${leadId}/follow`, { method: 'POST', quiet: true, json: { follow: !answer!.following } });
                    toast(answer!.following ? labels.leadRecord.unfollowed : labels.leadRecord.followed);
                  })}
                >
                  {answer!.following ? labels.leadRecord.following : labels.leadRecord.follow}
                </DropdownItem>
              )}
              {editLead && kind === 'open' && !deal && <DropdownItem onClick={() => { setTab('overview'); setWindow('plan'); }}>{labels.sequences.add}</DropdownItem>}
              {leadId && <DropdownItem onClick={() => setWindow('history')}>{labels.recordHistory.viewHistory}</DropdownItem>}
              <DropdownItem href={`https://www.google.com/search?q=${encodeURIComponent([name, person?.city].filter(Boolean).join(' '))}`} target="_blank">{labels.hsLead.searchGoogle}</DropdownItem>
              {!isMobile && <DropdownItem onClick={() => setSideOpen(!sideOpen)}>{sideOpen ? labels.hsRecord.hideRight : labels.hsRecord.showRight}</DropdownItem>}
            </DropdownItemGroup>
            {kind !== 'won' && (leadId ? can('leads.delete') : can('deals.delete')) && (
              <DropdownItemGroup hasSeparator>
                <DropdownItem onClick={() => setWindow('archive')}>{labels.common.archive}</DropdownItem>
              </DropdownItemGroup>
            )}
          </DropdownMenu>
        }
        strip={kind === 'won' ? <Journey {...(leadId ? { from: 'lead' as const, id: leadId } : { from: 'deal' as const, id: dealId! })} here="enquiry" /> : kind === 'open' && <StageBar lead={subject} pipeline={pipeline} history={withoutUndone(activities)} createdAt={lead?.createdAt ?? deal!.createdAt} since={stage ? deal?.stageChangedAt : null} visitOn={visits.some((v) => v.status === 'completed') ? null : planned?.scheduledAt} may={(to) => mover.mayMove(subject, to)} onMove={(to) => void mover.move(subject, to)} />}
        hub
        bare
        about={about}
        tabs={[
          { key: 'overview', label: labels.contactRecord.overview },
          ...(can('site_visits.view') ? [{ key: 'site', label: labels.nav.siteVisits, count: visits.length }] : []),
          ...(can('documents.view') ? [{ key: 'design', label: d.tabDesign }] : []),
          ...(can('quotations.view') ? [{ key: 'quotes', label: labels.quotes.title, count: quotes.length }] : []),
          ...(can('documents.view') ? [{ key: 'documents', label: labels.nav.documents, count: answer?.counts.documents }] : []),
        ]}
        active={tab}
        onTab={(k) => setTab(k as Tab)}
        main={
          <>
            <ErrorNotice error={error ?? mover.error} />
            {tab === 'overview' && (
              <>
                {leadId && <StoppedNotice kind="lead" id={leadId} />}
                {twins.length > 0 && (
                  <section className="card whats-next">
                    <span className="item-main"><span className="item-title">{labels.mergeLeads.found(twins.length)}</span></span>
                    <span className="item-acts"><Button onClick={() => setWindow('merge')}>{labels.mergeLeads.review}</Button></span>
                  </section>
                )}
                {inPipeline?.approval && <DealApproval dealId={dealId!} approval={inPipeline.approval} />}
                {/* A parked lead is a state, not something to press: a plain card, not a blue banner. */}
                {kind === 'not_now' && lead?.reengageOn && (
                  <section className="card">
                    <h2 className="item-title">{labels.lost.notNowBanner(formatDate(lead.reengageOn))}</h2>
                    {lead.closeNote && <p className="item-detail">{lead.closeNote}</p>}
                  </section>
                )}
                {lead?.returnedFromLeadId && (
                  <SectionMessage appearance="information">
                    <p>{labels.lost.returned} <Link to={`/app/leads/${lead.returnedFromLeadId}`}>{labels.lost.seeEarlier}</Link></p>
                  </SectionMessage>
                )}
                {lead?.status === 'new' && lead.responseLateAt && workspace?.leadResponseMinutes != null && (
                  <SectionMessage appearance="warning">
                    <p>{l.lateBanner(formatDateTime(new Date(new Date(lead.createdAt).getTime() + workspace.leadResponseMinutes * 60_000)))}</p>
                  </SectionMessage>
                )}
                <WantsCard {...(dealId ? { dealId } : { leadId: leadId! })} person={person} home={person ? wantOf({ configuration: person.configuration ?? null, service: person.service ?? null, requirements: null }, options) : ''} options={options} onOpen={can('documents.view') ? () => setTab('design') : undefined} />
                <Upcoming
                  planned={kind === 'open' && (editAny || Boolean(followAt))}
                  first={
                    kind === 'open' && (followAt || editAny) && (
                      <FollowUp at={followAt} late={followLate} canEdit={editAny} onSet={(x) => void setFollowUp(x)} onLog={() => setComposer('call')} />
                    )
                  }
                  without={inPipeline?.followUp?.id} {...(dealId ? { dealId } : { leadId: leadId! })} name={name} onVisit={next?.key === 'visit' ? undefined : () => setWindow('visit')} adding={addingTask} onAdding={setAddingTask} />
                <SummaryCard record={record} version={version} start={false} />
                <div id="lead-composer">
                  <LogActivity addAbove key={`${composer ?? 'closed'}-${followAt}`} followUpAt={kind === 'open' ? followAt : undefined} url={log} options={options} onCancel={() => setComposer(null)} onSaved={async () => { setComposer(null); await refresh(); }} initialKind={composer} readOnly={!canLog} action={<SummariseButton record={record} version={version} />}>
                    <ActivityTimeline activities={activities} visits={visits} photos={photos} quotes={dealId ? [] : quotes} options={options} />
                  </LogActivity>
                </div>
              </>
            )}
            {tab === 'site' && (
              <>
                {/* What was measured comes first: it is what a designer opens this for. */}
                <Measurements name={name} {...(dealId ? { dealId } : { leadId: leadId! })} />
                <RowsCard
                  title={labels.nav.siteVisits}
                  empty={labels.contactRecord.noVisits}
                  action={can('site_visits.create') && next?.key !== 'visit' && <Button spacing="compact" iconBefore={AddIcon} onClick={() => setWindow('visit')}>{labels.visits.schedule}</Button>}
                  rows={visits.map((v) => ({ key: v.id, to: `/app/site-visits/${v.id}`, title: purposes.find((x) => x.key === v.purpose)?.label ?? visitNumber(v.number), detail: [formatDateTime(v.scheduledAt), v.outcome], status: labels.leadRecord.visitStatus[v.status] ?? v.status, tone: v.status === 'completed' ? 'success' : v.status === 'scheduled' ? 'inprogress' : 'default' }))}
                />
                {Boolean(answer?.photoCount) && <SitePhotos photos={photos} total={answer!.photoCount} />}
              </>
            )}
            {tab === 'design' && <LeadDesign leadId={dealId ? undefined : leadId!} dealId={dealId ?? undefined} phone={person?.phone} name={name} asked={(want || person?.requirements) && <><p>{want}</p>{person?.requirements && person.requirements.trim() !== want && <p className="prewrap about-words">{person.requirements}</p>}</>} />}
            {tab === 'quotes' && (
              <RowsCard
                title={labels.quotes.title}
                empty={p.noQuotes}
                action={can('quotations.create') && !(next?.key === 'quote' && !quote) && <Button spacing="compact" iconBefore={AddIcon} onClick={() => void createQuote()}>{labels.quotes.newQuote}</Button>}
                rows={quotes.map((q) => ({ key: q.id, to: `/app/quotations/${q.id}`, title: q.title || quoteNumber(q.number, q.version), detail: [quoteNumber(q.number, q.version), q.sentAt && formatDate(q.sentAt)], amount: inr(Math.round(q.total)), status: labels.quotes.status[q.status], tone: q.status === 'accepted' ? 'success' : q.status === 'sent' ? 'inprogress' : 'default' }))}
              />
            )}
            {tab === 'documents' && <RecordDocuments {...(dealId ? { dealId } : { leadId: leadId! })} clientName={name} />}
          </>
        }
        right={tab === 'overview' && (
          <>
            {leadId && <LeadSequenceCard leadId={leadId} canEdit={editLead} starting={window_ === 'plan'} onStarted={() => setWindow(null)} />}
            {deal && <DealFields deal={deal} canEdit={editDeal} />}
            {leadId && <ConsentCard kind="lead" id={leadId} canEdit={editLead} />}
            {dealId && <CommissionCard dealId={dealId} />}
            {leadId && <RelatedCustomRecords kind="lead" id={leadId} label={name} />}
            {dealId && <RelatedCustomRecords kind="deal" id={dealId} label={name} />}
          </>
        )}
      />
      {window_ === 'visit' && <BookVisit target={{ ...(dealId ? { dealId } : { leadId: leadId! }), name, ref, phone: formatPhone(person?.phone ?? null), area: place || undefined, configuration: person?.configuration }} onClose={() => { setWindow(null); void refresh(); }} />}
      {window_ === 'history' && leadId && <PropertyHistoryPanel object="leads" recordId={leadId} name={name} onClose={() => setWindow(null)} onRestored={() => void refresh()} />}
      <>
        {window_ === 'project' && deal && <BookingDialog deal={deal} startOnly onClose={() => setWindow(null)} />}
        {window_ === 'archive' && (
          <Window onClose={() => setWindow(null)} width="small">
            <ModalHeader><ModalTitle>{p.archiveTitle(name)}</ModalTitle></ModalHeader>
            <ModalBody><p>{p.archiveBody}</p></ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setWindow(null)}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                onClick={() => void save(async () => {
                  await (leadId ? api(`/api/leads/${leadId}`, { method: 'DELETE' }) : api('/api/deals/archive', { method: 'POST', json: { ids: [dealId], archived: true } }));
                  navigate('/app/leads', { replace: true });
                })}
              >
                {labels.common.archive}
              </Button>
            </ModalFooter>
          </Window>
        )}
      </>
      {mover.windows}
    </>
  );
}

/** The open stage it was in before it was booked or lost, from its history. */
const lastOpen = (activities: LeadActivity[]) => activities.map((a) => /^Moved from (.+?) to /.exec(a.body)?.[1]).find(Boolean) ?? null;

/** What it is worth, at the top of the details: the value, when it should book, and the money once there is some. Edited in one small window. */
function MoneyRows({ answer, canEdit, onSave, reason }: { answer: DealAnswer; canEdit: boolean; onSave: (json: Record<string, unknown>) => Promise<boolean>; reason: string | null }) {
  const { workspace } = useSession();
  const { deal, figures: fig } = answer;
  const [edit, setEdit] = useState<{ value: string; close: string; advance: string; name: string } | null>(null);
  const booked = deal.advanceAmount != null;
  const num = (x: string) => (x ? Number(x) : null);
  const quoted = fig ? (fig.acceptedQuote ?? fig.latestQuote) : null;
  const text = deal.value != null ? `${inr(deal.value)} ${leadValueBasis(workspace)}` : null;
  const open = () => setEdit({ value: deal.value ? String(deal.value) : '', close: deal.expectedCloseDate ?? '', advance: booked ? String(deal.advanceAmount) : '', name: deal.name });
  return (
    <>
      {(text || canEdit) && <Row label={p.value}>{canEdit ? <button type="button" className={text ? 'value-edit' : 'lk'} onClick={open}>{text ?? p.addValue}{text && <EditIcon label={labels.common.edit} size="small" color="currentColor" />}</button> : text}</Row>}
      {!deal.bookedOn && deal.expectedCloseDate && <Row label={p.bookingDate}>{formatDate(deal.expectedCloseDate)}</Row>}
      {quoted != null && <Row label={fig!.acceptedQuote != null ? d.figAccepted : d.figQuoted}>{inr(Math.round(quoted))}</Row>}
      {fig && (fig.billed > 0 || fig.received + fig.refunded > 0) && (
        <>
          <Row label={d.figBilled}>{inr(Math.round(fig.billed))}</Row>
          <Row label={d.figReceived}>{inr(Math.round(fig.received + fig.refunded))}</Row>
          {fig.refunded > 0 && <Row label={labels.projectView.refunded}>{inr(Math.round(fig.refunded))}</Row>}
          {/* The project's own figure, so the lead and its project never disagree. */}
          {fig.balance != null && <Row label={fig.balance < 0 ? labels.projectView.advanceHeld : labels.projectView.toCollect}>{inr(Math.abs(Math.round(fig.balance)))}</Row>}
        </>
      )}
      {/* Once received says the same amount, the advance is not said twice. */}
      {Boolean(deal.advanceAmount) && Math.round(fig ? fig.received + fig.refunded : 0) !== Math.round(deal.advanceAmount!) && <Row label={d.advance}>{[inr(deal.advanceAmount!), deal.bookedOn ? formatDate(deal.bookedOn) : null].filter(Boolean).join(', ')}</Row>}
      {answer.lead && deal.name !== answer.lead.name && <Row label={p.projectName}>{deal.name}</Row>}
      {deal.lostReason && <Row label={p.reason}>{reason}</Row>}
      <Row label={p.wentWith}>{deal.lostTo}</Row>
      <Row label={p.contactAgain}>{deal.lostReason && deal.revisitOn ? formatDate(deal.revisitOn) : null}</Row>
      {edit && (
        <Window onClose={() => setEdit(null)} width="small">
          <ModalHeader><ModalTitle>{p.valueTitle}</ModalTitle></ModalHeader>
          <ModalBody>
            <div className="form">
              <MoneyField id="edit-value" label={workspace?.dealValueIncludesGst ? p.valueWithGst : p.valueBeforeGst} value={edit.value} onChange={(value) => setEdit({ ...edit, value })} />
              {booked ? <MoneyField id="edit-advance" label={d.advance} value={edit.advance} onChange={(advance) => setEdit({ ...edit, advance })} /> : <TextField id="edit-close" label={p.bookingDate} type="date" value={edit.close} onChange={(close) => setEdit({ ...edit, close })} />}
              <TextField id="edit-name" label={p.projectName} value={edit.name} onChange={(name) => setEdit({ ...edit, name })} />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setEdit(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              onClick={async () => {
                await onSave({ value: num(edit.value), expectedCloseDate: edit.close || null, name: edit.name.trim() || deal.name, ...(booked ? { advanceAmount: num(edit.advance) ?? 0 } : {}) });
                setEdit(null);
              }}
            >
              {labels.common.save}
            </Button>
          </ModalFooter>
        </Window>
      )}
    </>
  );
}

/** The firm's own fields for a lead in the pipeline, when it has any. */
function DealFields({ deal, canEdit }: { deal: DealAnswer['deal']; canEdit: boolean }) {
  if (!useFields('deal').length) return null;
  return <LayoutCards object="deal" pipelineId={deal.pipelineId} standard={{}} custom={deal.custom} endpoint={`/api/deals/${deal.id}`} canEdit={canEdit} queryKey={['deal', deal.id]} />;
}

/** Where a captured lead came from: campaign, ad, form and website tracking (UTM) details. */
function SourceDetails({ lead }: { lead: Lead }) {
  const filled = (
    [
      [l.campaign, lead.campaign],
      [l.adSet, lead.adSet],
      [l.adName, lead.adName],
      [l.formName, lead.formName],
      [l.utmSource, lead.utmSource],
      [l.utmMedium, lead.utmMedium],
      [l.utmCampaign, lead.utmCampaign],
      [l.utmTerm, lead.utmTerm],
      [l.utmContent, lead.utmContent],
      [l.landingPage, lead.landingPage],
      [l.referrer, lead.referrer],
      [l.clickId, lead.clickId],
    ] as Array<[string, string | null]>
  ).filter(([, v]) => v);
  const ad = lead.ad;
  if (!filled.length && !ad) return null;
  return (
    <Panel title={l.sectionSource}>
      {ad && (
        <figure className="lead-ad" aria-label={l.adSeen}>
          {ad.image && <img src={mediaSrc(`/api/leads/${lead.id}/ad-image`)} alt={l.adPicture} loading="lazy" />}
          <figcaption>
            {ad.headline && <strong>{ad.headline}</strong>}
            {ad.body && <span className="lead-ad-text">{ad.body}</span>}
            {ad.url && <a href={ad.url} target="_blank" rel="noreferrer noopener">{l.adOpen}</a>}
          </figcaption>
        </figure>
      )}
      <dl className="details details-wrap">
        {filled.map(([label, value]) => (
          <Row key={label} label={label}>{/^https?:\/\//.test(value!) ? <a href={value!} target="_blank" rel="noreferrer noopener">{value}</a> : value}</Row>
        ))}
      </dl>
    </Panel>
  );
}
