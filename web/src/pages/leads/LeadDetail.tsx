import { RecordBranch } from '../../components/Branch';
import { mediaSrc } from '../../components/media/Gallery';
import { PersonSelect } from '../../components/People';
import { useFirmTypes } from '../auth/fields';
import MobileIcon from '@atlaskit/icon/core/device-mobile';
import { useLayout } from '../../lib/layouts';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { LeadSequenceCard } from './LeadSequence';
import { MessageComposer } from '../../components/MessageComposer';
import { SummaryCard } from '../../components/SummaryCard';
import { CustomFieldsCard } from '../../components/CustomFields';
import { PropertyHistoryPanel } from '../../components/RecordHistory';
import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  labelOf,
  leadNumber,
  priorityAppearance,
  statusAppearance,
  useLeadOptions,
  type Duplicate,
  type Lead,
  type LeadOptions,
  type LeadActivity,
  timeAgo,
} from '../../lib/leads';
import { MapPlace } from '../../components/MapPlace';
import { MapsLink } from '../../components/MapsLink';
import { dealNumber, usePipelines } from '../../lib/deals';
import { RecordTasks } from '../tasks/TaskParts';
import { RecordSchedule } from '../calendar/CalendarPage';
import { RecordDocuments } from '../documents/DocumentsPages';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { Initials } from '../../components/Initials';
import { toast } from '../../components/Toast';
import { useRecent } from '../../lib/recent';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CommentIcon from '@atlaskit/icon/core/comment';
import EditIcon from '@atlaskit/icon/core/edit';
import EmailIcon from '@atlaskit/icon/core/email';
import PhoneIcon from '@atlaskit/icon/core/phone';
import { ActivityTimeline, Associated, ContactCard, LeadDocuments, LeadKpis, LogActivity, RecordCard, SitePhotos, leadScore, type LeadPhoto, type LeadQuote, type LeadVisit, type LogKind } from './LeadParts';
import { HsAdd, HsCard, HsRecord } from '../../components/HsRecord';
import { ConsentCard, StoppedNotice } from '../../components/Consent';
import TaskIcon from '@atlaskit/icon/core/task';
import CopyIcon from '@atlaskit/icon/core/copy';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import { useSession } from '../../session/SessionProvider';

const l = labels.leads;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children || <span className="muted">{l.notSet}</span>}</dd>
    </>
  );
}

/** Where a captured lead came from: campaign, ad, form and website tracking (UTM) details. */
function SourceDetails({ lead }: { lead: Lead }) {
  const rows: Array<[string, string | null]> = [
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
  ];
  const filled = rows.filter(([, v]) => v);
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
            {ad.url && (
              <a href={ad.url} target="_blank" rel="noreferrer noopener">
                {l.adOpen}
              </a>
            )}
          </figcaption>
        </figure>
      )}
      <dl className="details details-wrap">
        {filled.map(([label, value]) => (
          <Detail key={label} label={label}>
            {/^https?:\/\//.test(value!) ? <a href={value!} target="_blank" rel="noreferrer noopener">{value}</a> : value}
          </Detail>
        ))}
      </dl>
    </Panel>
  );
}

/** A copy icon beside a phone number or e-mail (HubSpot's highlight block). */
function CopyText({ text, label }: { text: string; label: string }) {
  return (
    <IconButton
      appearance="subtle"
      spacing="compact"
      icon={CopyIcon}
      label={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        toast(labels.hsLead.copied);
      }}
    />
  );
}

/** "8 minutes", "3 days": how long the lead has been in its stage. */

export function LeadDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const newQuote = useNewQuote();
  const shown = useLayout('lead');
  const queryClient = useQueryClient();
  const { can, workspace } = useSession();
  const [message, setMessage] = useState<'whatsapp' | 'email' | 'sms' | null>(null);
  const smsOn = Boolean(useFirmTypes().data?.smsEnabled);
  const options = useLeadOptions().data;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusError, setStatusError] = useState<Error | null>(null);
  const [reasonFor, setReasonFor] = useState(false);
  const [notNow, setNotNow] = useState(false);
  const [converting, setConverting] = useState(false);
  const [history, setHistory] = useState(false);
  const [tab, setTab] = useState<'overview' | 'site' | 'quotes' | 'tasks' | 'activity' | 'documents'>('overview');
  // ?log=call|task|note (phone swipe actions, notifications) opens the composer on that kind.
  const [params, setParams] = useSearchParams();
  const logParam = params.get('log') as LogKind | null;
  const [composer, setComposer] = useState<LogKind>(() => (logParam && ['call', 'note', 'email', 'whatsapp', 'task', 'meeting'].includes(logParam) ? logParam : 'call'));

  const query = useQuery({
    queryKey: ['lead', id],
    queryFn: () =>
      api<{
        lead: Lead & { ownerName: string | null; ownerImage: string | null };
        following: boolean;
        activities: LeadActivity[];
        duplicates: Duplicate[];
        deal: { id: string; number: number; value?: number | null; stageName?: string | null } | null;
        project: { id: string; number: number; name: string; status: string } | null;
        referredBy: { id: string; name: string } | null;
        client: { id: string; name: string; number: number } | null;
        visits: LeadVisit[];
        photos: LeadPhoto[];
        photoCount: number;
        quotations: LeadQuote[];
        counts: { tasks: number; documents: number };
      }>(
        `/api/leads/${id}`,
      ),
  });

  useRecent(query.data ? { to: `/app/leads/${id}`, title: query.data.lead.name, sub: leadNumber(query.data.lead.number), path: '/app/leads' } : null);
  const loaded = Boolean(query.data);
  useEffect(() => {
    if (!loaded || !logParam) return;
    // Bring the composer into view once, then drop the parameter so a reload does not jump again.
    requestAnimationFrame(() => document.getElementById('lead-composer')?.scrollIntoView({ block: 'start' }));
    setParams((p) => { p.delete('log'); return p; }, { replace: true });
  }, [loaded, logParam, setParams]);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { lead, activities, duplicates, deal, project, referredBy, client, following, visits, photos, photoCount, quotations, counts } = query.data;
  const score = leadScore(lead, activities, visits);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['lead', id] });
    await queryClient.invalidateQueries({ queryKey: ['leads'] });
  };
  const canEdit = can('leads.edit');

  const update = async (body: Record<string, unknown>) => {
    setStatusError(null);
    try {
      await api(`/api/leads/${lead.id}`, { method: 'PATCH', json: body });
      await queryClient.invalidateQueries({ queryKey: ['lead', id] });
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
    } catch (e) {
      setStatusError(e as Error);
    }
  };

  const place = [lead.locality, lead.city].filter(Boolean).join(', ');

  const lastActivity = activities[0]?.createdAt ?? null;
  const stageSteps = (options?.statuses ?? []).filter((st) => st.key !== 'unqualified' && st.key !== 'not_now');
  const stageAt = stageSteps.findIndex((st) => st.key === lead.status);
  const statusSince = activities.find((x) => x.type === 'status')?.createdAt ?? lead.createdAt;
  const compose = (k: LogKind) => {
    setComposer(k);
    setTab('overview');
    requestAnimationFrame(() => document.getElementById('lead-composer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const actionsMenu = (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-start"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <button {...props} ref={triggerRef} type="button" className="hs-round">
          <span className="hs-round-icon">
            <ShowMoreHorizontalIcon label="" color="currentColor" />
          </span>
          <span className="hs-round-label">{labels.hsLead.more}</span>
        </button>
      )}
    >
      <DropdownItemGroup>
        <DropdownItem
          onClick={async () => {
            await api(`/api/leads/${lead.id}/follow`, { method: 'POST', json: { follow: !following } });
            toast(following ? labels.leadRecord.unfollowed : labels.leadRecord.followed);
            await refresh();
          }}
        >
          {following ? labels.leadRecord.following : labels.leadRecord.follow}
        </DropdownItem>
        {canEdit && <DropdownItem onClick={() => navigate(`/app/leads/${lead.id}/edit`)}>{labels.hsLead.viewAllProperties}</DropdownItem>}
        <DropdownItem onClick={() => setHistory(true)}>{labels.recordHistory.viewHistory}</DropdownItem>
        {can('site_visits.create') && <DropdownItem onClick={() => navigate(`/app/site-visits/new?leadId=${lead.id}`)}>{labels.visits.schedule}</DropdownItem>}
        {can('quotations.create') && <DropdownItem onClick={() => void newQuote(deal ? { dealId: deal.id } : { leadId: lead.id }).catch(() => undefined)}>{labels.quotes.newQuote}</DropdownItem>}
        <DropdownItem href={`https://www.google.com/search?q=${encodeURIComponent([lead.name, lead.city].filter(Boolean).join(' '))}`} target="_blank">{labels.hsLead.searchGoogle}</DropdownItem>
        {canEdit && lead.status !== 'not_now' && lead.status !== 'converted' && <DropdownItem onClick={() => setNotNow(true)}>{labels.lost.notNow}</DropdownItem>}
        {canEdit && lead.status !== 'unqualified' && lead.status !== 'converted' && <DropdownItem onClick={() => setReasonFor(true)}>{l.markUnqualified}</DropdownItem>}
        {canEdit && (lead.status === 'unqualified' || lead.status === 'not_now') && <DropdownItem onClick={() => void update({ status: 'contacted' })}>{labels.lost.reopen}</DropdownItem>}
        {can('leads.delete') && <DropdownItem onClick={() => setConfirmDelete(true)}>{labels.common.archive}</DropdownItem>}
      </DropdownItemGroup>
    </DropdownMenu>
  );

  return (
    <>
      {message && <MessageComposer channel={message} to={{ name: lead.name, phone: lead.phone, email: lead.email }} logUrl={`/api/leads/${lead.id}/activities`} onClose={() => setMessage(null)} onSent={() => queryClient.invalidateQueries({ queryKey: ['lead', id] })} />}
      <HsRecord
        back={{ to: '/app/leads', label: l.title }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={lead.name} title={false} />
            </span>
            <h1 className="hs-name">{lead.name}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
              <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
              {lead.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
            </span>
            <span className="hs-sub">{[leadNumber(lead.number), [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' '), place].filter(Boolean).join(' · ')}</span>
            {lead.phone && (
              <span className="hs-line">
                <a href={`tel:${lead.phone}`}>{formatPhone(lead.phone)}</a>
                <CopyText text={lead.phone} label={labels.hsLead.copyPhone} />
              </span>
            )}
            {lead.email && (
              <span className="hs-line">
                <a href={`mailto:${lead.email}`}>{lead.email}</a>
                <CopyText text={lead.email} label={labels.hsLead.copyEmail} />
              </span>
            )}
          </>
        }
        buttons={[
          { key: 'note', label: labels.hsLead.note, icon: EditIcon, onClick: () => compose('note') },
          { key: 'call', label: l.call, icon: PhoneIcon, href: lead.phone ? `tel:${lead.phone}` : undefined, disabled: !lead.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'wa', label: l.whatsapp, icon: CommentIcon, onClick: () => setMessage('whatsapp'), disabled: !lead.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'email', label: labels.leadRecord.email, icon: EmailIcon, onClick: () => setMessage('email'), disabled: !lead.email, disabledReason: labels.hsRecord.noEmail },
          ...(smsOn ? [{ key: 'sms', label: labels.messages.sms, icon: MobileIcon, onClick: () => setMessage('sms'), disabled: !lead.phone, disabledReason: labels.hsRecord.noPhone }] : []),
          { key: 'task', label: labels.hsLead.task, icon: TaskIcon, onClick: () => compose('task') },
          { key: 'visit', label: labels.hsLead.visit, icon: CalendarIcon, onClick: () => navigate(`/app/site-visits/new?leadId=${lead.id}`) },
        ]}
        more={actionsMenu}
        primary={
          <span className="hs-primary-row">
            {deal ? (
              <LinkButton appearance="primary" href={`/app/pipeline/${deal.id}`} iconBefore={ArrowRightIcon}>
                {labels.deals.openDeal(dealNumber(deal.number))}
              </LinkButton>
            ) : (
              can('deals.create') &&
              canEdit &&
              lead.status !== 'unqualified' && (
                <Button appearance="primary" iconBefore={ArrowRightIcon} onClick={() => setConverting(true)}>
                  {labels.deals.convert}
                </Button>
              )
            )}
          </span>
        }
        about={
          <>
            {/* HubSpot's lead stage tracker: owner, stage, time in stage and created, a segmented bar, last and next activity. */}
            <HsCard title={labels.hsLead.tracker}>
              <dl className="details hs-props">
                <dt>{l.owner}</dt>
                <dd>
                  {canEdit ? (
                    <PersonSelect inline label={l.owner} value={lead.ownerId} placeholder={l.unassigned} onChange={(v) => v && v !== lead.ownerId && void update({ ownerId: v })} />
                  ) : (
                    (lead.ownerName ?? l.unassigned)
                  )}
                </dd>
                <RecordBranch kind="lead" id={lead.id} value={lead.branchId} canEdit={canEdit} />
                <dt>{l.status}</dt>
                <dd>
                  {canEdit && lead.status !== 'converted' && options ? (
                    <select
                      className="hs-inline-select"
                      aria-label={l.status}
                      value={lead.status}
                      onChange={(e) => {
                        const v = e.currentTarget.value;
                        if (v === 'converted') setConverting(true);
                        else if (v === 'unqualified') setReasonFor(true);
                        else if (v === 'not_now') setNotNow(true);
                        else void update({ status: v });
                      }}
                    >
                      {options.statuses.map((st) => (
                        <option key={st.key} value={st.key}>{st.label}</option>
                      ))}
                    </select>
                  ) : (
                    labelOf(options?.statuses, lead.status)
                  )}
                  <span className="muted">{` ${labels.hsLead.forTime(timeAgo(statusSince))}`}</span>
                </dd>
                <dt>{l.priority}</dt>
                <dd>
                  {canEdit && options ? (
                    <select className="hs-inline-select" aria-label={l.priority} value={lead.priority} onChange={(e) => void update({ priority: e.currentTarget.value })}>
                      {options.priorities.map((pr) => (
                        <option key={pr.key} value={pr.key}>{pr.label}</option>
                      ))}
                    </select>
                  ) : (
                    labelOf(options?.priorities, lead.priority)
                  )}
                </dd>
                <dt>{l.createdOn}</dt>
                <dd>{formatDate(lead.createdAt)}</dd>
                <dt>{labels.hsLead.lastActivity}</dt>
                <dd>{lastActivity ? formatDateTime(lastActivity) : <span className="muted">{labels.hsLead.none}</span>}</dd>
                <dt>{labels.hsLead.nextActivity}</dt>
                <dd>
                  {lead.nextFollowUpAt ? formatDateTime(lead.nextFollowUpAt) : (
                    <button type="button" className="link-button" onClick={() => compose('call')}>{labels.hsLead.schedule}</button>
                  )}
                </dd>
              </dl>
              {stageAt >= 0 && (
                <span className="hs-segbar" aria-label={labels.hsLead.progress(stageAt + 1, stageSteps.length)}>
                  {stageSteps.map((st, i) => (
                    <span key={st.key} className={i <= stageAt ? 'hs-seg is-on' : 'hs-seg'} title={st.label} />
                  ))}
                </span>
              )}
              {/* Salesforce's Path names the steps: where the lead is and what comes next. */}
              {stageAt >= 0 && <span className="hs-segcap">{labels.hsLead.stepCaption(stageAt + 1, stageSteps.length, stageSteps[stageAt]!.label, stageSteps[stageAt + 1]?.label ?? null)}</span>}
            </HsCard>
            <HsCard title={labels.leadRecord.about} action={canEdit && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => navigate(`/app/leads/${lead.id}/edit`)} />}>
              <dl className="details hs-props">
                {shown('requirement') && <Detail label={labels.leadRecord.requirement}>{[labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ')}</Detail>}
                {shown('propertyType') && <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>}
                {shown('location') && <Detail label={labels.leadRecord.location}>{place}</Detail>}
                {shown('source') && <Detail label={l.source}>{[labelOf(options?.sources, lead.source), lead.sourceDetail].filter(Boolean).join(': ')}</Detail>}
                {shown('budget') && <Detail label={l.budget}>{labelOf(options?.budgets, lead.budget)}</Detail>}
                {shown('carpetArea') && <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>}
                {shown('possessionDate') && <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>}
                {shown('score') && <Detail label={labels.leadRecord.score}>{String(score)}</Detail>}
                {lead.status === 'unqualified' && <Detail label={l.unqualifiedReason}>{labelOf(options?.unqualifiedReasons, lead.unqualifiedReason)}</Detail>}
                {referredBy && (
                  <Detail label={labels.contacts.referredBy}>
                    <Link to={`/app/contacts/${referredBy.id}`}>{referredBy.name}</Link>
                  </Detail>
                )}
              </dl>
              {lead.requirements && <p className="prewrap">{lead.requirements}</p>}
            </HsCard>
            <SourceDetails lead={lead} />
            <CustomFieldsCard object="lead" custom={lead.custom} endpoint={`/api/leads/${lead.id}`} canEdit={canEdit} queryKey={['lead', id]} />
          </>
        }
        tabs={[
          { key: 'overview', label: labels.hsLead.activities },
          { key: 'site', label: labels.leadRecord.siteDetails },
          ...(can('quotations.view') ? [{ key: 'quotes', label: labels.leadRecord.quotations, count: quotations.length }] : []),
          ...(can('documents.view') ? [{ key: 'documents', label: labels.leadRecord.files, count: counts.documents }] : []),
        ]}
        active={tab === 'activity' || tab === 'tasks' ? 'overview' : tab}
        onTab={(k) => setTab(k as typeof tab)}
        main={
          <>
            <ErrorNotice error={statusError} />
            <StoppedNotice kind="lead" id={lead.id} />
            {lead.status === 'new' && lead.responseLateAt && workspace?.leadResponseMinutes != null && (
              <SectionMessage appearance="warning">
                <p>{labels.leads.lateBanner(formatDateTime(new Date(new Date(lead.createdAt).getTime() + workspace.leadResponseMinutes * 60_000)))}</p>
              </SectionMessage>
            )}
            {lead.status === 'not_now' && lead.reengageOn && (
              <SectionMessage appearance="information" title={labels.lost.notNowBanner(formatDate(lead.reengageOn))}>
                {lead.closeNote && <p>{lead.closeNote}</p>}
              </SectionMessage>
            )}
            {lead.returnedFromLeadId && (
              <SectionMessage appearance="information">
                <p>
                  {labels.lost.returned} <Link to={`/app/leads/${lead.returnedFromLeadId}`}>{labels.lost.seeEarlier}</Link>
                </p>
              </SectionMessage>
            )}
            {duplicates.length > 0 && (
              <SectionMessage appearance="warning">
                <p>
                  {`${l.possibleDuplicate} `}
                  {duplicates.map((dd, i) => (
                    <span key={dd.id}>
                      {i > 0 && ', '}
                      {dd.canOpen ? <Link to={`/app/leads/${dd.id}`}>{`${dd.name} (${leadNumber(dd.number)})`}</Link> : `${leadNumber(dd.number)} (${l.duplicateHidden(dd.ownerName)})`}
                    </span>
                  ))}
                </p>
              </SectionMessage>
            )}
            {(tab === 'overview' || tab === 'activity' || tab === 'tasks') && (
              <>
                <LeadKpis lead={lead} options={options} score={score} />
                <SummaryCard record={{ leadId: lead.id }} version={`${activities.length}-${activities[0]?.id ?? ''}`} />
                <div id="lead-composer">
                  <LogActivity key={`${lead.id}-${lead.nextFollowUpAt}-${composer}`} lead={lead} options={options} onSaved={refresh} initialKind={composer} />
                </div>
                <ActivityTimeline lead={lead} activities={activities} visits={visits} photos={photos} quotes={quotations} options={options} />
              </>
            )}
            {tab === 'site' && (
              <>
                <RecordCard title={l.sectionProperty}>
                  <dl className="details">
                    <Detail label={l.service}>{labelOf(options?.services, lead.service)}</Detail>
                    <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>
                    <Detail label={l.configuration}>{labelOf(options?.configurations, lead.configuration)}</Detail>
                    <Detail label={l.propertyStatus}>{labelOf(options?.propertyStatuses, lead.propertyStatus)}</Detail>
                    <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>
                    <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>
                    <Detail label={l.locality}>{place && <>{place} <MapsLink address={place} /></>}</Detail>
                    <Detail label={labels.map.title}><MapPlace kind="lead" id={lead.id} address={place} /></Detail>
                  </dl>
                </RecordCard>
                <SitePhotos photos={photos} total={photoCount} />
              </>
            )}
            {tab === 'quotes' && (
              <RecordCard title={labels.leadRecord.quotations}>
                {quotations.length === 0 ? (
                  <p className="muted">{deal ? labels.leadRecord.noQuotes : labels.leadRecord.quotesNeedDeal}</p>
                ) : (
                  <ul className="hs-assoc-list">
                    {quotations.map((q) => (
                      <li key={q.id}>
                        <Link to={`/app/quotations/${q.id}`}>{`Q-${String(q.number).padStart(4, '0')}${q.version > 1 ? ` v${q.version}` : ''}`}</Link>
                        <span>{q.title}</span>
                        <span className="muted">{`₹${q.total.toLocaleString('en-IN')}${q.sentAt ? ` · ${formatDate(q.sentAt)}` : ''}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </RecordCard>
            )}
            {tab === 'documents' && (
              <RecordCard title={labels.leadRecord.files}>
                <RecordDocuments leadId={lead.id} clientName={lead.name} />
              </RecordCard>
            )}
          </>
        }
        right={
          <>
            <HsCard title={labels.hsLead.contacts} count={client ? 1 : 1}>
              <ContactCard lead={lead} onEdit={canEdit ? () => navigate(`/app/leads/${lead.id}/edit`) : undefined} />
              <Associated deal={null} client={client} />
            </HsCard>
            <HsCard title={labels.hsLead.deals} count={deal ? 1 : 0} empty={labels.hsLead.noDeal} action={!deal && can('deals.create') && canEdit ? <HsAdd label={labels.hsLead.add} onClick={() => setConverting(true)} /> : undefined}>
              {deal && <Associated deal={deal} client={null} />}
            </HsCard>
            {project && (
              <HsCard title={labels.projects.title} count={1}>
                <Link to={`/app/projects/${project.id}`} className="followup-main">
                  <span className="followup-name">{`P-${String(project.number).padStart(4, '0')} · ${project.name}`}</span>
                  <span className="followup-when">{labels.projects.status[project.status]}</span>
                </Link>
              </HsCard>
            )}
            <LeadSequenceCard leadId={lead.id} canEdit={canEdit} />
            <ConsentCard kind="lead" id={lead.id} canEdit={canEdit} />
            <HsCard title={labels.hsLead.visits} count={visits.length} empty={labels.leadRecord.noVisits} action={can('site_visits.create') ? <HsAdd label={labels.hsLead.add} onClick={() => navigate(`/app/site-visits/new?leadId=${lead.id}`)} /> : undefined}>
              <ul className="hs-assoc-list">
                {visits.slice(0, 5).map((v) => (
                  <li key={v.id}>
                    <Link to={`/app/site-visits/${v.id}`}>{`SV-${String(v.number).padStart(4, '0')}`}</Link>
                    <span className="muted">{formatDateTime(v.scheduledAt)}</span>
                    <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'removed' : 'inprogress'}>{labels.leadRecord.visitStatus[v.status] ?? v.status}</Lozenge>
                  </li>
                ))}
              </ul>
            </HsCard>
            {can('tasks.view') && (
              <HsCard title={labels.tasks.title} count={counts.tasks}>
                <RecordTasks leadId={lead.id} />
              </HsCard>
            )}
            {can('calendar.view') && (
              <HsCard title={labels.calendar.upcoming}>
                <RecordSchedule leadId={lead.id} title={lead.name} />
              </HsCard>
            )}
            <HsCard title={labels.hsLead.photos} count={photoCount} empty={labels.hsLead.noPhotos}>
              <SitePhotos photos={photos} total={photoCount} />
            </HsCard>
            {can('documents.view') && <LeadDocuments leadId={lead.id} onUpload={() => setTab('documents')} />}
            <RelatedCustomRecords kind="lead" id={lead.id} label={lead.name} />
          </>
        }
      />

      <ModalTransition>
        {confirmDelete && (
          <ModalDialog onClose={() => setConfirmDelete(false)} width="small">
            <ModalHeader>
              <ModalTitle appearance="danger">{l.deleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{l.deleteBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                onClick={async () => {
                  await api(`/api/leads/${lead.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['leads'] });
                  navigate('/app/leads', { replace: true });
                }}
              >
                {labels.common.archive}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {notNow && (
          <NotNowModal
            onClose={() => setNotNow(false)}
            onSave={async (date, note) => {
              setNotNow(false);
              await update({ status: 'not_now', reengageOn: date, closeNote: note || null });
            }}
          />
        )}
        {history && <PropertyHistoryPanel object="leads" recordId={lead.id} name={lead.name} onClose={() => setHistory(false)} onRestored={() => void refresh()} />}
        {converting && options && <ConvertModal lead={lead} options={options} onClose={() => setConverting(false)} />}
        {reasonFor && options && (
          <ReasonModal
            options={options.unqualifiedReasons}
            onClose={() => setReasonFor(false)}
            onSave={async (reason, note) => {
              setReasonFor(false);
              await update({ status: 'unqualified', unqualifiedReason: reason, closeNote: note || null });
            }}
          />
        )}
      </ModalTransition>
    </>
  );
}

function ConvertModal({ lead, options, onClose }: { lead: Lead; options: LeadOptions; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pipelines = usePipelines().data?.pipelines ?? [];
  const detail = [labelOf(options.configurations, lead.configuration), labelOf(options.services, lead.service)].filter(Boolean).join(' ');
  const [name, setName] = useState(detail ? `${lead.name}, ${detail}` : lead.name);
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [stageId, setStageId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const pipeline = pipelines.find((p) => p.id === pipelineId) ?? pipelines[0];
  const openStages = (pipeline?.stages ?? []).filter((s) => s.kind === 'open');
  const stage = openStages.find((s) => s.id === stageId) ?? openStages[0];
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{labels.deals.convertTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p className="muted">{labels.deals.convertBody}</p>
          <ErrorNotice error={error} />
          <TextField id="cv-name" label={labels.deals.name} required value={name} onChange={setName} hint={labels.deals.nameHint} />
          <div className="form-grid">
            <SelectField id="cv-pipeline" label={labels.deals.pipeline} options={pipelines.map((p) => ({ key: p.id, label: p.name }))} value={pipeline?.id ?? null} onChange={(v) => { setPipelineId(v); setStageId(null); }} />
            <SelectField id="cv-stage" label={labels.deals.stage} options={openStages.map((s) => ({ key: s.id, label: s.name }))} value={stage?.id ?? null} onChange={setStageId} />
          </div>
          <TextField id="cv-value" label={labels.deals.value} inputMode="numeric" value={value} onChange={setValue} hint={lead.budget ? `${labels.leads.budget}: ${labelOf(options.budgets, lead.budget)}` : undefined} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!name.trim() || !stage}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const res = await api<{ deal: { id: string } }>(`/api/leads/${lead.id}/convert`, {
                method: 'POST',
                json: { name: name.trim(), stageId: stage!.id, value: value ? Number(value.replace(/[^\d]/g, '')) || null : null },
              });
              await queryClient.invalidateQueries({ queryKey: ['leads'] });
              await queryClient.invalidateQueries({ queryKey: ['deals'] });
              await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
              navigate(`/app/pipeline/${res.deal.id}`);
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {labels.deals.convert}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function ReasonModal({ options, onClose, onSave }: { options: { key: string; label: string }[]; onClose: () => void; onSave: (r: string, note: string) => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{labels.lost.unqualifiedTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <SelectField id="reason" label={l.unqualifiedReason} required options={options} value={reason} onChange={setReason} inModal />
          <TextAreaField id="reason-note" label={labels.lost.note} value={note} onChange={setNote} rows={2} />
          <p className="muted">{labels.lost.stayInContacts}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!reason} onClick={() => reason && onSave(reason, note)}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Not now (spec step 7): the client is real but not ready; the lead reopens on the chosen day with a Call back task. */
export const plusDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function NotNowModal({ onClose, onSave }: { onClose: () => void; onSave: (date: string, note: string) => void }) {
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [why, setWhy] = useState<string | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{labels.lost.notNowTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p className="muted">{labels.lost.notNowBody}</p>
          <div className="lchips" role="group" aria-label={labels.lost.why}>
            <span className="muted">{labels.lost.why}</span>
            {labels.lost.notNowReasons.map((r) => (
              <button key={r} type="button" aria-pressed={why === r} className={why === r ? 'lchip is-on' : 'lchip'} onClick={() => setWhy(why === r ? null : r)}>
                {r}
              </button>
            ))}
          </div>
          <TextField id="reengage" label={labels.lost.reengageOn} type="date" required value={date} onChange={setDate} />
          <div className="lchips" role="group" aria-label={labels.lost.quick}>
            {labels.lost.quickDates.map(([days, text]) => (
              <button key={days} type="button" aria-pressed={date === plusDays(days)} className={date === plusDays(days) ? 'lchip is-on' : 'lchip'} onClick={() => setDate(plusDays(days))}>
                {text}
              </button>
            ))}
          </div>
          <TextAreaField id="notnow-note" label={labels.lost.note} value={note} onChange={setNote} rows={2} hint={labels.lost.noteHint} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!date} onClick={() => onSave(date, [why, note.trim()].filter(Boolean).join(': '))}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
