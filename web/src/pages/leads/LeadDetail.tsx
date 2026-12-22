import { RecordBranch } from '../../components/Branch';
import { mediaSrc } from '../../components/media/Gallery';
import { PersonSelect } from '../../components/People';
import { useFirmTypes } from '../auth/fields';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { LeadSequenceCard } from './LeadSequence';
import { MessageComposer } from '../../components/MessageComposer';
import { SummaryCard } from '../../components/SummaryCard';
import { LayoutCards } from '../../components/LayoutCards';
import { PropertyHistoryPanel } from '../../components/RecordHistory';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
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
import { ArrowRightIcon } from '../../ui/icons';
import { CommentIcon } from '../../ui/icons';
import { EmailIcon } from '../../ui/icons';
import { PhoneIcon } from '../../ui/icons';
import { ActivityTimeline, LogActivity, RecordCard, SitePhotos, leadScore, type LeadPhoto, type LeadQuote, type LeadVisit, type LogKind } from './LeadParts';
import { HsRecord, useSideColumn } from '../../components/HsRecord';
import { Journey } from '../../components/Journey';
import { BookVisit } from '../visits/BookVisit';
import { ClockIcon, LocationIcon } from '../../ui/icons';
import { ConsentCard, StoppedNotice } from '../../components/Consent';
import { CopyIcon } from '../../ui/icons';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ShowMoreHorizontalIcon } from '../../ui/icons';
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

/** One line of the linked list: what it is, how many, and its action. It opens when it has something to show. */
function Linked({ title, count, action, children }: { title: string; count?: number | string; action?: ReactNode; children?: ReactNode }) {
  const head = (
    <>
      <span className="t-title fill">{title}</span>
      {count !== undefined && <span className="t-detail">{count}</span>}
    </>
  );
  return children ? (
    <details className="linked-line">
      <summary className="item item-sm">
        {head}
        {action && <span onClick={(e) => e.stopPropagation()}>{action}</span>}
      </summary>
      <div className="linked-body">{children}</div>
    </details>
  ) : (
    <div className="item item-sm linked-line">
      {head}
      {action}
    </div>
  );
}


export function LeadDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const newQuote = useNewQuote();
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
  const [booking, setBooking] = useState(false);
  const [history, setHistory] = useState(false);
  const [sideOpen, setSideOpen] = useSideColumn();
  // When the page was opened, for "is the follow-up overdue".
  const [openedAt] = useState(() => Date.now());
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
  const statusSince = activities.find((x) => x.type === 'status')?.createdAt ?? lead.createdAt;
  const compose = (k: LogKind) => {
    setComposer(k);
    setTab('overview');
    requestAnimationFrame(() => document.getElementById('lead-composer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const closed = lead.status === 'converted' || lead.status === 'unqualified' || lead.status === 'not_now';
  const actionsMenu = (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={labels.hsLead.more} />}
    >
      {/* How a lead ends without a deal comes first: it used to take four clicks to find. */}
      {canEdit && lead.status !== 'converted' && (
        <DropdownItemGroup>
          {lead.status !== 'unqualified' && <DropdownItem onClick={() => setReasonFor(true)} description={labels.lost.unqualifiedAbout}>{l.markUnqualified}</DropdownItem>}
          {lead.status !== 'not_now' && <DropdownItem onClick={() => setNotNow(true)} description={labels.lost.notNowAbout}>{labels.lost.notNow}</DropdownItem>}
          {(lead.status === 'unqualified' || lead.status === 'not_now') && <DropdownItem onClick={() => void update({ status: 'contacted' })}>{labels.lost.reopen}</DropdownItem>}
        </DropdownItemGroup>
      )}
      <DropdownItemGroup hasSeparator>
        {canEdit && <DropdownItem onClick={() => navigate(`/app/leads/${lead.id}/edit`)}>{labels.hsLead.viewAllProperties}</DropdownItem>}
        <DropdownItem onClick={() => setHistory(true)}>{labels.recordHistory.viewHistory}</DropdownItem>
        <DropdownItem
          onClick={async () => {
            await api(`/api/leads/${lead.id}/follow`, { method: 'POST', json: { follow: !following } });
            toast(following ? labels.leadRecord.unfollowed : labels.leadRecord.followed);
            await refresh();
          }}
        >
          {following ? labels.leadRecord.following : labels.leadRecord.follow}
        </DropdownItem>
        {smsOn && lead.phone && <DropdownItem onClick={() => setMessage('sms')}>{labels.messages.sms}</DropdownItem>}
        {can('quotations.create') && <DropdownItem onClick={() => void newQuote(deal ? { dealId: deal.id } : { leadId: lead.id }).catch(() => undefined)}>{labels.quotes.newQuote}</DropdownItem>}
        <DropdownItem href={`https://www.google.com/search?q=${encodeURIComponent([lead.name, lead.city].filter(Boolean).join(' '))}`} target="_blank">{labels.hsLead.searchGoogle}</DropdownItem>
        <DropdownItem onClick={() => setSideOpen(!sideOpen)}>{sideOpen ? labels.hsRecord.hideRight : labels.hsRecord.showRight}</DropdownItem>
      </DropdownItemGroup>
      {can('leads.delete') && (
        <DropdownItemGroup hasSeparator>
          <DropdownItem onClick={() => setConfirmDelete(true)}>{labels.common.archive}</DropdownItem>
        </DropdownItemGroup>
      )}
    </DropdownMenu>
  );
  const requirement = [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ');
  // Set the next follow-up in one press.
  const followAt = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const setFollowUp = async (d: Date | null) => {
    await update({ nextFollowUpAt: d ? d.toISOString() : null });
    if (d) toast(labels.leadTop.followSet(formatDateTime(d)));
  };
  const followLate = Boolean(lead.nextFollowUpAt && new Date(lead.nextFollowUpAt).getTime() < openedAt);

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
              {lead.priority === 'hot' && <span className="pill pill-late">{labelOf(options?.priorities, 'hot')}</span>}
              {lead.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
            </span>
            {/* What the client wants sits right under the name; when it is missing the page asks for it here. */}
            <span className="hs-sub">
              {leadNumber(lead.number)}
              {' · '}
              {requirement || (lead.requirements ? (lead.requirements.length > 70 ? `${lead.requirements.slice(0, 68)}…` : lead.requirements) : canEdit ? <Link className="lk" to={`/app/leads/${lead.id}/edit`}>{labels.leadTop.addRequirement}</Link> : labels.leadsList.notFilled)}
              {place && ` · ${place}`}
              {lead.phone && (
                <>
                  {' · '}
                  <a className="lk" href={`tel:${lead.phone}`}>{formatPhone(lead.phone)}</a>
                </>
              )}
              {lead.email && (
                <>
                  {' · '}
                  <a className="lk" href={`mailto:${lead.email}`}>{lead.email}</a>
                </>
              )}
            </span>
          </>
        }
        buttons={[
          { key: 'call', label: l.call, icon: PhoneIcon, href: lead.phone ? `tel:${lead.phone}` : undefined, disabled: !lead.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'wa', label: l.whatsapp, icon: CommentIcon, onClick: () => setMessage('whatsapp'), disabled: !lead.phone, disabledReason: labels.hsRecord.noPhone },
          { key: 'email', label: labels.leadRecord.email, icon: EmailIcon, onClick: () => setMessage('email'), disabled: !lead.email, disabledReason: labels.hsRecord.noEmail },
          ...(can('site_visits.create') ? [{ key: 'visit', label: labels.visits.schedule, icon: LocationIcon, onClick: () => setBooking(true) }] : []),
        ]}
        more={actionsMenu}
        primary={
          deal ? (
            <LinkButton appearance="primary" href={`/app/pipeline/${deal.id}`} iconAfter={ArrowRightIcon}>
              {labels.deals.openDeal(dealNumber(deal.number))}
            </LinkButton>
          ) : (
            can('deals.create') &&
            canEdit &&
            lead.status !== 'unqualified' && (
              <Button appearance="primary" iconAfter={ArrowRightIcon} onClick={() => setConverting(true)}>
                {labels.deals.convert}
              </Button>
            )
          )
        }
        strip={
          <>
            <Journey from="lead" id={lead.id} here="enquiry" />
            {/* The lead's own status, as steps you press. Unqualified and Not now sit alongside. */}
            {options && (
              <div className="card status-path" role="group" aria-label={l.status}>
                <span className="t-detail status-path-label">{l.status}</span>
                <span className="chips status-path-steps">
                  {stageSteps.filter((st) => st.key !== 'converted').map((st) => (
                    <button key={st.key} type="button" className="chip chip-sm" aria-pressed={lead.status === st.key} disabled={!canEdit || lead.status === 'converted'} onClick={() => lead.status !== st.key && void update({ status: st.key })}>
                      {st.label}
                    </button>
                  ))}
                  {lead.status === 'converted' && <span className="chip chip-sm is-on">{labelOf(options.statuses, 'converted')}</span>}
                </span>
                <span className="t-detail fill">{labels.hsLead.forTime(timeAgo(statusSince))}</span>
                {canEdit && lead.status !== 'converted' && (
                  <span className="chips">
                    <button type="button" className="chip chip-sm" aria-pressed={lead.status === 'not_now'} onClick={() => (lead.status === 'not_now' ? undefined : setNotNow(true))}>{labelOf(options.statuses, 'not_now')}</button>
                    <button type="button" className="chip chip-sm" aria-pressed={lead.status === 'unqualified'} onClick={() => (lead.status === 'unqualified' ? undefined : setReasonFor(true))}>{labelOf(options.statuses, 'unqualified')}</button>
                  </span>
                )}
              </div>
            )}
          </>
        }
        lead={
          <>
            <ErrorNotice error={statusError} />
            <StoppedNotice kind="lead" id={lead.id} />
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
            {/* The next follow-up: amber with one-press answers when there is none, red when it is overdue. */}
            {!closed && (
              <section className={lead.nextFollowUpAt && !followLate ? 'card follow-bar' : followLate ? 'card card-warn follow-bar is-late' : 'card card-warn follow-bar'}>
                <span className={followLate ? 'ic ic-late' : lead.nextFollowUpAt ? 'ic' : 'ic ic-due'} aria-hidden="true"><ClockIcon label="" /></span>
                <span className="item-main">
                  <span className="item-title">{lead.nextFollowUpAt ? (followLate ? labels.leadTop.followLate(formatDateTime(lead.nextFollowUpAt)) : labels.leadTop.followNext(formatDateTime(lead.nextFollowUpAt))) : labels.leadTop.followNone}</span>
                  <span className="item-detail">{labels.leadTop.inStatus(labelOf(options?.statuses, lead.status), timeAgo(statusSince), lastActivity ? formatDateTime(lastActivity) : null)}</span>
                </span>
                {canEdit && (
                  <span className="chips">
                    {new Date().getHours() < 17 && <button type="button" className="chip" onClick={() => void setFollowUp(followAt(0, 17))}>{labels.leadTop.today5}</button>}
                    <button type="button" className="chip" onClick={() => void setFollowUp(followAt(1, 11))}>{labels.leadTop.tomorrow11}</button>
                    <button type="button" className="chip" onClick={() => compose('call')}>{labels.leadTop.pick}</button>
                    {lead.nextFollowUpAt && <button type="button" className="chip" onClick={() => void setFollowUp(null)}>{labels.leadTop.clear}</button>}
                  </span>
                )}
              </section>
            )}
            {lead.status === 'new' && lead.responseLateAt && workspace?.leadResponseMinutes != null && (
              <SectionMessage appearance="warning">
                <p>{labels.leads.lateBanner(formatDateTime(new Date(new Date(lead.createdAt).getTime() + workspace.leadResponseMinutes * 60_000)))}</p>
              </SectionMessage>
            )}
            <div id="lead-composer">
              <LogActivity key={`${lead.id}-${lead.nextFollowUpAt}-${composer}`} lead={lead} options={options} onSaved={refresh} initialKind={composer} />
            </div>
            <SummaryCard record={{ leadId: lead.id }} version={`${activities.length}-${activities[0]?.id ?? ''}`} />
          </>
        }
        about={
          <LayoutCards
            object="lead"
            action={canEdit && <Link className="lk" to={`/app/leads/${lead.id}/edit`}>{labels.common.edit}</Link>}
            standard={{
              requirement: <Detail label={labels.leadRecord.requirement}>{requirement}</Detail>,
              propertyType: <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>,
              location: <Detail label={labels.leadRecord.location}>{place}</Detail>,
              source: <Detail label={l.source}>{[labelOf(options?.sources, lead.source), lead.sourceDetail].filter(Boolean).join(': ')}</Detail>,
              budget: <Detail label={l.budget}>{labelOf(options?.budgets, lead.budget)}</Detail>,
              carpetArea: <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>,
              possessionDate: <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>,
              score: <Detail label={labels.leadRecord.score}>{labels.leadTop.scoreOf(score)}</Detail>,
            }}
            extra={
              <>
                <dt>{l.owner}</dt>
                <dd>
                  {canEdit ? (
                    <PersonSelect inline label={l.owner} value={lead.ownerId} placeholder={l.unassigned} onChange={(v) => v && v !== lead.ownerId && void update({ ownerId: v })} />
                  ) : (
                    (lead.ownerName ?? l.unassigned)
                  )}
                </dd>
                <RecordBranch kind="lead" id={lead.id} value={lead.branchId} canEdit={canEdit} />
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
                {lead.status === 'unqualified' && <Detail label={l.unqualifiedReason}>{labelOf(options?.unqualifiedReasons, lead.unqualifiedReason)}</Detail>}
                {referredBy && (
                  <Detail label={labels.contacts.referredBy}>
                    <Link to={`/app/contacts/${referredBy.id}`}>{referredBy.name}</Link>
                  </Detail>
                )}
              </>
            }
            footer={lead.requirements && <p className="prewrap about-words">{lead.requirements}</p>}
            after={<SourceDetails lead={lead} />}
            custom={lead.custom}
            endpoint={`/api/leads/${lead.id}`}
            canEdit={canEdit}
            queryKey={['lead', id]}
          />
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
            {(tab === 'overview' || tab === 'activity' || tab === 'tasks') && <ActivityTimeline lead={lead} activities={activities} visits={visits} photos={photos} quotes={quotations} options={options} />}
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
            <section className="card">
              <div className="hstack">
                <h2 className="card-title fill">{labels.leadRecord.contact}</h2>
                {client && <Link className="lk" to={`/app/contacts/${client.id}`}>{labels.leadTop.openContact}</Link>}
              </div>
              <dl className="side-kv">
                {lead.phone && (
                  <>
                    <dt>{l.phone}</dt>
                    <dd><a href={`tel:${lead.phone}`}>{formatPhone(lead.phone)}</a> <CopyText text={lead.phone} label={labels.hsLead.copyPhone} /></dd>
                  </>
                )}
                {(lead.altPhone ?? lead.phone) && (
                  <>
                    <dt>{l.whatsapp}</dt>
                    <dd>{lead.altPhone && lead.altPhone !== lead.phone ? formatPhone(lead.altPhone) : labels.leadTop.sameNumber}</dd>
                  </>
                )}
                {lead.email && (
                  <>
                    <dt>{l.email}</dt>
                    <dd><a href={`mailto:${lead.email}`}>{lead.email}</a> <CopyText text={lead.email} label={labels.hsLead.copyEmail} /></dd>
                  </>
                )}
              </dl>
            </section>
            {/* Everything linked to this lead as one list: a line each, with its count and its action. A line opens to show what it holds. */}
            <section className="card linked" aria-label={labels.leadTop.linked}>
              <Linked title={labels.hsLead.deals} count={deal ? dealNumber(deal.number) : labels.leadTop.noneYet} action={deal ? <Link className="lk" to={`/app/pipeline/${deal.id}`}>{labels.home.t.open}</Link> : can('deals.create') && canEdit && lead.status !== 'unqualified' ? <button type="button" className="lk" onClick={() => setConverting(true)}>{labels.leadTop.convertShort}</button> : null} />
              {project && <Linked title={labels.projects.colProject} count={`P-${String(project.number).padStart(4, '0')}`} action={<Link className="lk" to={`/app/projects/${project.id}`}>{labels.home.t.open}</Link>} />}
              <Linked title={labels.hsLead.visits} count={visits.length} action={can('site_visits.create') ? <button type="button" className="lk" onClick={() => setBooking(true)}>{labels.leadTop.book}</button> : null}>
                {visits.length > 0 && (
                  <ul className="hs-assoc-list">
                    {visits.slice(0, 5).map((v) => (
                      <li key={v.id}>
                        <Link to={`/app/site-visits/${v.id}`}>{`SV-${String(v.number).padStart(4, '0')}`}</Link>
                        <span className="muted">{formatDateTime(v.scheduledAt)}</span>
                        <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'default' : 'inprogress'}>{labels.leadRecord.visitStatus[v.status] ?? v.status}</Lozenge>
                      </li>
                    ))}
                  </ul>
                )}
              </Linked>
              {can('tasks.view') && (
                <Linked title={labels.tasks.title} count={counts.tasks} action={can('tasks.create') ? <button type="button" className="lk" onClick={() => compose('task')}>{labels.hsLead.add}</button> : null}>
                  {counts.tasks > 0 && <RecordTasks leadId={lead.id} />}
                </Linked>
              )}
              {can('calendar.view') && (
                <Linked title={labels.leadTop.meetings} action={can('calendar.create') ? <button type="button" className="lk" onClick={() => compose('meeting')}>{labels.leadTop.schedule}</button> : null}>
                  <RecordSchedule leadId={lead.id} title={lead.name} />
                </Linked>
              )}
              <Linked title={labels.hsLead.photos} count={photoCount}>{photoCount > 0 && <SitePhotos photos={photos} total={photoCount} />}</Linked>
              {can('documents.view') && <Linked title={labels.nav.documents} count={counts.documents} action={<button type="button" className="lk" onClick={() => setTab('documents')}>{labels.leadTop.upload}</button>} />}
            </section>
            <LeadSequenceCard leadId={lead.id} canEdit={canEdit} />
            <ConsentCard kind="lead" id={lead.id} canEdit={canEdit} />
            <RelatedCustomRecords kind="lead" id={lead.id} label={lead.name} />
          </>
        }
      />

      {booking && <BookVisit target={{ leadId: lead.id, name: lead.name, ref: leadNumber(lead.number), phone: formatPhone(lead.phone), area: place, configuration: lead.configuration }} onClose={() => setBooking(false)} />}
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
