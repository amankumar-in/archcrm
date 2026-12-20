import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import {
  formatDate,
  formatDateTime,
  labelOf,
  leadNumber,
  priorityAppearance,
  statusAppearance,
  useLeadOptions,
  useMembers,
  whatsappUrl,
  type Duplicate,
  type Lead,
  type LeadOptions,
  type LeadActivity,
} from '../../lib/leads';
import { dealNumber, usePipelines } from '../../lib/deals';
import { RecordTasks } from '../tasks/TaskParts';
import { RecordSchedule } from '../calendar/CalendarPage';
import { RecordDocuments } from '../documents/DocumentsPages';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { PathBar, RecordTabs } from '../../components/Record';
import { Initials } from '../../components/Initials';
import { toast } from '../../components/Toast';
import { useRecent } from '../../lib/recent';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CommentIcon from '@atlaskit/icon/core/comment';
import EditIcon from '@atlaskit/icon/core/edit';
import EmailIcon from '@atlaskit/icon/core/email';
import PhoneIcon from '@atlaskit/icon/core/phone';
import StarIcon from '@atlaskit/icon/core/star-unstarred';
import StarFilledIcon from '@atlaskit/icon/core/star-starred';
import { ActivityTimeline, Associated, ContactCard, LeadDocuments, LeadKpis, LogActivity, RecordCard, SitePhotos, leadScore, type LeadPhoto, type LeadQuote, type LeadVisit } from './LeadParts';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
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
  if (!filled.length) return null;
  return (
    <Panel title={l.sectionSource}>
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

export function LeadDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const newQuote = useNewQuote();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const options = useLeadOptions().data;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusError, setStatusError] = useState<Error | null>(null);
  const [reasonFor, setReasonFor] = useState(false);
  const [notNow, setNotNow] = useState(false);
  const [converting, setConverting] = useState(false);
  const [tab, setTab] = useState<'overview' | 'site' | 'quotes' | 'tasks' | 'activity' | 'documents'>('overview');
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');

  const query = useQuery({
    queryKey: ['lead', id],
    queryFn: () =>
      api<{
        lead: Lead & { ownerName: string | null; ownerImage: string | null };
        following: boolean;
        activities: LeadActivity[];
        duplicates: Duplicate[];
        deal: { id: string; number: number; value?: number | null; stageName?: string | null } | null;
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
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { lead, activities, duplicates, deal, referredBy, client, following, visits, photos, photoCount, quotations, counts } = query.data;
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
  const hot = lead.priority === 'hot';

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.leadsList.crumbs }, { label: l.title, to: '/app/leads' }]}
        title={
          <span className="lhead">
            <span className="lhead-avatar">
              <Initials name={lead.name} title={false} />
            </span>
            <span className="lhead-text">
              <span className="title-with-tag">
                {lead.name}
                <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
                <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{`${hot ? '🔥 ' : ''}${labelOf(options?.priorities, lead.priority)}`}</Lozenge>
                {lead.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
              </span>
              <span className="lhead-meta">{[leadNumber(lead.number), [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' '), place, labelOf(options?.sources, lead.source)].filter(Boolean).join(' · ')}</span>
            </span>
            <Button
              spacing="compact"
              iconBefore={following ? StarFilledIcon : StarIcon}
              isSelected={following}
              onClick={async () => {
                await api(`/api/leads/${lead.id}/follow`, { method: 'POST', json: { follow: !following } });
                toast(following ? labels.leadRecord.unfollowed : labels.leadRecord.followed);
                await refresh();
              }}
            >
              {following ? labels.leadRecord.following : labels.leadRecord.follow}
            </Button>
            <span className="lhead-owner">
              <span className="lhead-owner-label">{l.owner}</span>
              {canEdit ? (
                <DropdownMenu<HTMLButtonElement>
                  shouldRenderToParent
                  trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                    <button {...props} ref={triggerRef} type="button" className="lhead-owner-btn">
                      <Initials name={lead.ownerName ?? l.unassigned} image={lead.ownerImage} small title={false} />
                      {lead.ownerName ?? l.unassigned}
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </button>
                  )}
                >
                  <DropdownItemGroup title={l.owner}>
                    {members.map((m) => (
                      <DropdownItem key={m.userId} elemBefore={<Initials name={m.name} image={m.image} small title={false} />} onClick={() => m.userId !== lead.ownerId && void update({ ownerId: m.userId })}>
                        {m.name}
                      </DropdownItem>
                    ))}
                  </DropdownItemGroup>
                </DropdownMenu>
              ) : (
                <span className="lhead-owner-btn">{lead.ownerName ?? l.unassigned}</span>
              )}
            </span>
          </span>
        }
        actions={
          <span className="quick-actions">
            <LinkButton href={`tel:${lead.phone}`} iconBefore={PhoneIcon}>{l.call}</LinkButton>
            <LinkButton href={whatsappUrl(lead.phone)} target="_blank" iconBefore={CommentIcon}>
              {l.whatsapp}
            </LinkButton>
            {lead.email && <LinkButton href={`mailto:${lead.email}`} iconBefore={EmailIcon}>{labels.leadRecord.email}</LinkButton>}
            {can('site_visits.create') && <LinkButton href={`/app/site-visits/new?leadId=${lead.id}`} iconBefore={CalendarIcon}>{labels.visits.schedule}</LinkButton>}
            {can('quotations.create') && <Button onClick={() => void newQuote(deal ? { dealId: deal.id } : { leadId: lead.id }).catch(() => undefined)}>{labels.quotes.newQuote}</Button>}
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
            {(canEdit || can('leads.delete')) && (
              <DropdownMenu<HTMLButtonElement>
                placement="bottom-end"
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={labels.invoices.more} />}
              >
                <DropdownItemGroup>
                  {canEdit && <DropdownItem onClick={() => navigate(`/app/leads/${lead.id}/edit`)}>{labels.common.edit}</DropdownItem>}
                  {canEdit && lead.status !== 'not_now' && lead.status !== 'converted' && <DropdownItem onClick={() => setNotNow(true)}>{labels.lost.notNow}</DropdownItem>}
                  {canEdit && lead.status !== 'unqualified' && lead.status !== 'converted' && <DropdownItem onClick={() => setReasonFor(true)}>{l.markUnqualified}</DropdownItem>}
                  {canEdit && (lead.status === 'unqualified' || lead.status === 'not_now') && <DropdownItem onClick={() => void update({ status: 'contacted' })}>{labels.lost.reopen}</DropdownItem>}
                  {can('leads.delete') && <DropdownItem onClick={() => setConfirmDelete(true)}>{labels.common.archive}</DropdownItem>}
                </DropdownItemGroup>
              </DropdownMenu>
            )}
          </span>
        }
      />

      <LeadKpis lead={lead} options={options} score={score} />

      {options && lead.status !== 'unqualified' && lead.status !== 'not_now' && (
        <PathBar
          label={l.status}
          steps={options.statuses.filter((s) => s.key !== 'unqualified' && s.key !== 'not_now')}
          current={lead.status}
          visited={[
            'new',
            ...options.statuses
              .filter((st) => activities.some((a) => a.type === 'status' && (a.body.includes(`from ${st.label} to`) || a.body.includes(`to ${st.label}`))))
              .map((st) => st.key),
          ]}
          onSelect={canEdit && lead.status !== 'converted' ? (k) => (k === 'converted' ? setConverting(true) : void update({ status: k })) : undefined}
        />
      )}
      <ErrorNotice error={statusError} />
      <RecordTabs
        label={lead.name}
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: l.tabOverview },
          { key: 'site', label: labels.leadRecord.siteDetails },
          ...(can('quotations.view') ? [{ key: 'quotes' as const, label: labels.leadRecord.quotations, count: quotations.length }] : []),
          ...(can('tasks.view') ? [{ key: 'tasks' as const, label: labels.tasks.title, count: counts.tasks }] : []),
          ...(can('documents.view') ? [{ key: 'documents' as const, label: labels.leadRecord.files, count: counts.documents }] : []),
          { key: 'activity', label: l.activity },
        ]}
      />
      {lead.status === 'not_now' && lead.reengageOn && (
        <SectionMessage appearance="information" title={labels.lost.notNowBanner(formatDate(lead.reengageOn))}>
          {lead.closeNote && <p>{lead.closeNote}</p>}
        </SectionMessage>
      )}
      {lead.returnedFromLeadId && (
        <SectionMessage appearance="information">
          <p>
            {labels.lost.returned}{' '}
            <Link to={`/app/leads/${lead.returnedFromLeadId}`}>{labels.lost.seeEarlier}</Link>
          </p>
        </SectionMessage>
      )}
      {duplicates.length > 0 && (
        <SectionMessage appearance="warning">
          <p>
            {`${l.possibleDuplicate} `}
            {duplicates.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ', '}
                {d.canOpen ? <Link to={`/app/leads/${d.id}`}>{`${d.name} (${leadNumber(d.number)})`}</Link> : `${leadNumber(d.number)} (${l.duplicateHidden(d.ownerName)})`}
              </span>
            ))}
          </p>
        </SectionMessage>
      )}
      {tab === 'overview' && (
        <div className="lgrid">
          <div className="lcol">
            <LogActivity key={`${lead.id}-${lead.nextFollowUpAt}`} lead={lead} options={options} onSaved={refresh} />
            <ActivityTimeline lead={lead} activities={activities} visits={visits} photos={photos} quotes={quotations} options={options} />
          </div>
          <div className="lcol">
            <RecordCard title={labels.leadRecord.about} action={canEdit && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => navigate(`/app/leads/${lead.id}/edit`)} />}>
              <dl className="details ldetails">
                <Detail label={labels.leadRecord.requirement}>{[labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ')}</Detail>
                <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>
                <Detail label={labels.leadRecord.location}>{place}</Detail>
                <Detail label={l.source}>{[labelOf(options?.sources, lead.source), lead.sourceDetail].filter(Boolean).join(': ')}</Detail>
                <Detail label={l.priority}>
                  {canEdit && options ? (
                    <DropdownMenu<HTMLButtonElement>
                      shouldRenderToParent
                      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                        <button type="button" {...props} ref={triggerRef} className="tag-button" aria-label={`${l.priority}: ${labelOf(options.priorities, lead.priority)}`}>
                          <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options.priorities, lead.priority)}</Lozenge>
                          <ChevronDownIcon label="" size="small" color="currentColor" />
                        </button>
                      )}
                    >
                      <DropdownItemGroup>
                        {options.priorities.map((pr) => (
                          <DropdownItem key={pr.key} onClick={() => pr.key !== lead.priority && void update({ priority: pr.key })}>
                            {pr.label}
                          </DropdownItem>
                        ))}
                      </DropdownItemGroup>
                    </DropdownMenu>
                  ) : (
                    <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
                  )}
                </Detail>
                <Detail label={l.status}>
                  <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
                </Detail>
                <Detail label={l.budget}>{labelOf(options?.budgets, lead.budget)}</Detail>
                <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>
                <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>
                <Detail label={labels.leadRecord.score}>{String(score)}</Detail>
                {lead.status === 'unqualified' && <Detail label={l.unqualifiedReason}>{labelOf(options?.unqualifiedReasons, lead.unqualifiedReason)}</Detail>}
                {referredBy && (
                  <Detail label={labels.contacts.referredBy}>
                    <Link to={`/app/contacts/${referredBy.id}`}>{referredBy.name}</Link>
                  </Detail>
                )}
                <Detail label={l.createdOn}>{formatDate(lead.createdAt)}</Detail>
              </dl>
              {lead.requirements && <p className="prewrap">{lead.requirements}</p>}
            </RecordCard>
            <SitePhotos photos={photos} total={photoCount} />
            {can('documents.view') && <LeadDocuments leadId={lead.id} onUpload={() => setTab('documents')} />}
            <SourceDetails lead={lead} />
          </div>
          <div className="lcol">
            <ContactCard lead={lead} onEdit={canEdit ? () => navigate(`/app/leads/${lead.id}/edit`) : undefined} />
            <Associated deal={deal} client={client} />
            {can('tasks.view') && (
              <RecordCard title={labels.leadRecord.tasksN(counts.tasks)}>
                <RecordTasks leadId={lead.id} />
              </RecordCard>
            )}
            {can('calendar.view') && (
              <RecordCard title={labels.calendar.upcoming}>
                <RecordSchedule leadId={lead.id} title={lead.name} />
              </RecordCard>
            )}
          </div>
        </div>
      )}
      {tab === 'site' && (
        <div className="lgrid lgrid-2">
          <RecordCard title={l.sectionProperty}>
            <dl className="details">
              <Detail label={l.service}>{labelOf(options?.services, lead.service)}</Detail>
              <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>
              <Detail label={l.configuration}>{labelOf(options?.configurations, lead.configuration)}</Detail>
              <Detail label={l.propertyStatus}>{labelOf(options?.propertyStatuses, lead.propertyStatus)}</Detail>
              <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>
              <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>
              <Detail label={l.locality}>{place}</Detail>
            </dl>
          </RecordCard>
          <RecordCard title={labels.leadRecord.visits(visits.length)} action={can('site_visits.create') && <Link className="rcard-link" to={`/app/site-visits/new?leadId=${lead.id}`}>{labels.visits.schedule}</Link>}>
            {visits.length === 0 ? (
              <p className="muted">{labels.leadRecord.noVisits}</p>
            ) : (
              <ul className="lvisits">
                {visits.map((v) => (
                  <li key={v.id}>
                    <Link to={`/app/site-visits/${v.id}`}>{`SV-${String(v.number).padStart(4, '0')}`}</Link>
                    <span>{formatDateTime(v.scheduledAt)}</span>
                    <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'removed' : 'inprogress'}>{labels.leadRecord.visitStatus[v.status] ?? v.status}</Lozenge>
                    <span className="muted">{labels.leadRecord.photoCount(v.photoCount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </RecordCard>
          <SitePhotos photos={photos} total={photoCount} />
        </div>
      )}
      {tab === 'quotes' && (
        <RecordCard title={labels.leadRecord.quotations}>
          {quotations.length === 0 ? (
            <div className="stack-sm">
              <p className="muted">{deal ? labels.leadRecord.noQuotes : labels.leadRecord.quotesNeedDeal}</p>
              {deal ? (
                can('quotations.create') && (
                  <div>
                    <LinkButton appearance="primary" href={`/app/pipeline/${deal.id}`}>{labels.deals.openDeal(dealNumber(deal.number))}</LinkButton>
                  </div>
                )
              ) : (
                can('deals.create') &&
                canEdit && (
                  <div>
                    <Button appearance="primary" iconBefore={ArrowRightIcon} onClick={() => setConverting(true)}>
                      {labels.deals.convert}
                    </Button>
                  </div>
                )
              )}
            </div>
          ) : (
            <table className="dtable">
              <thead>
                <tr>
                  <th>{labels.leadRecord.quote}</th>
                  <th>{labels.leadRecord.title}</th>
                  <th>{l.status}</th>
                  <th className="r">{labels.leadRecord.total}</th>
                  <th>{labels.leadRecord.sent}</th>
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id} className="is-clickable" onClick={() => navigate(`/app/quotations/${q.id}`)}>
                    <td>
                      <Link to={`/app/quotations/${q.id}`}>{`Q-${String(q.number).padStart(4, '0')}${q.version > 1 ? ` v${q.version}` : ''}`}</Link>
                    </td>
                    <td>{q.title}</td>
                    <td>
                      <Lozenge appearance={q.status === 'accepted' ? 'success' : q.status === 'rejected' ? 'removed' : q.status === 'sent' ? 'inprogress' : 'default'}>{q.status}</Lozenge>
                    </td>
                    <td className="num">{`₹${q.total.toLocaleString('en-IN')}`}</td>
                    <td>{q.sentAt ? formatDate(q.sentAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </RecordCard>
      )}
      {tab === 'tasks' && (
        <RecordCard title={labels.tasks.title}>
          <RecordTasks leadId={lead.id} />
        </RecordCard>
      )}
      {tab === 'activity' && (
        <div className="lgrid lgrid-1">
          <LogActivity key={`${lead.id}-${lead.nextFollowUpAt}-a`} lead={lead} options={options} onSaved={refresh} />
          <ActivityTimeline lead={lead} activities={activities} visits={visits} photos={photos} quotes={quotations} options={options} />
        </div>
      )}
      {tab === 'documents' && (
        <RecordCard title={labels.leadRecord.files}>
          <RecordDocuments leadId={lead.id} clientName={lead.name} />
        </RecordCard>
      )}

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
