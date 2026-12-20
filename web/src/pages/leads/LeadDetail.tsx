import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import { RadioGroup } from '@atlaskit/radio';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import TextArea from '@atlaskit/textarea';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  fromLocalInput,
  isOverdue,
  labelOf,
  leadNumber,
  priorityAppearance,
  statusAppearance,
  toLocalInput,
  useLeadOptions,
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
import { PathBar, RecordLayout, RecordTabs } from '../../components/Record';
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

function ActivityForm({ leadId, followUp, outcomes }: { leadId: string; followUp: string | null; outcomes: { key: string; label: string }[] }) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<'note' | 'call'>('call');
  const [body, setBody] = useState('');
  const [outcome, setOutcome] = useState<string | null>(null);
  const initialFollowUp = toLocalInput(followUp);
  const [next, setNext] = useState(initialFollowUp);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const ready = type === 'call' ? Boolean(outcome) : Boolean(body.trim());
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready) return;
        setSaving(true);
        setError(null);
        try {
          await api(`/api/leads/${leadId}/activities`, {
            method: 'POST',
            json: {
              type,
              body,
              ...(type === 'call' ? { outcome } : {}),
              ...(next !== initialFollowUp ? { nextFollowUpAt: fromLocalInput(next) } : {}),
            },
          });
          setBody('');
          setOutcome(null);
          await queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
          await queryClient.invalidateQueries({ queryKey: ['leads'] });
          await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        } catch (err) {
          setError(err as Error);
        } finally {
          setSaving(false);
        }
      }}
    >
      <ErrorNotice error={error} />
      <RadioGroup
        name="activity-type"
        value={type}
        onChange={(e) => setType(e.currentTarget.value as 'note' | 'call')}
        options={[
          { name: 'activity-type', value: 'call', label: l.logCall },
          { name: 'activity-type', value: 'note', label: l.addNote },
        ]}
      />
      {type === 'call' && (
        <SelectField id="call-outcome" label={l.callOutcome} required options={outcomes} value={outcome} onChange={setOutcome} />
      )}
      <TextArea aria-label={l.notePlaceholder} placeholder={l.notePlaceholder} value={body} minimumRows={2} resize="vertical" onChange={(e) => setBody(e.currentTarget.value)} />
      <TextField id="activity-next" label={l.nextFollowUp} type="datetime-local" value={next} onChange={setNext} />
      <div>
        <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!ready}>
          {labels.common.save}
        </Button>
      </div>
    </form>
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

function Timeline({ items }: { items: LeadActivity[] }) {
  return (
    <ol className="timeline">
      {items.map((a) => (
        <li key={a.id} className={`timeline-item timeline-${a.type}`}>
          <span className="timeline-meta">
            {[a.type === 'call' ? 'Call' : a.type === 'note' ? 'Note' : a.type === 'enquiry' ? l.repeatEnquiry : null, a.authorName, formatDateTime(a.createdAt)].filter(Boolean).join(' · ')}
          </span>
          <span className="timeline-body">{a.body}</span>
        </li>
      ))}
    </ol>
  );
}

export function LeadDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const options = useLeadOptions().data;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusError, setStatusError] = useState<Error | null>(null);
  const [reasonFor, setReasonFor] = useState(false);
  const [converting, setConverting] = useState(false);
  const [tab, setTab] = useState<'overview' | 'tasks' | 'activity' | 'documents'>('overview');

  const query = useQuery({
    queryKey: ['lead', id],
    queryFn: () =>
      api<{ lead: Lead & { ownerName: string | null }; activities: LeadActivity[]; duplicates: Duplicate[]; deal: { id: string; number: number } | null; referredBy: { id: string; name: string } | null; client: { id: string; name: string; number: number } | null }>(
        `/api/leads/${id}`,
      ),
  });

  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { lead, activities, duplicates, deal, referredBy, client } = query.data;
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

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.leadsList.crumbs }, { label: l.title, to: '/app/leads' }]}
        title={
          <span className="title-with-tag">
            {lead.name}
            <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
            {lead.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
          </span>
        }
        description={[leadNumber(lead.number), labelOf(options?.services, lead.service), place, labelOf(options?.sources, lead.source)].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
            <LinkButton href={`tel:${lead.phone}`}>{`${l.call} ${formatPhone(lead.phone)}`}</LinkButton>
            <LinkButton href={whatsappUrl(lead.phone)} target="_blank">
              {l.whatsapp}
            </LinkButton>
            {can('site_visits.create') && <LinkButton href={`/app/site-visits/new?leadId=${lead.id}`}>{labels.visits.schedule}</LinkButton>}
            {deal ? (
              <LinkButton appearance="primary" href={`/app/pipeline/${deal.id}`}>
                {labels.deals.openDeal(dealNumber(deal.number))}
              </LinkButton>
            ) : (
              can('deals.create') &&
              canEdit &&
              lead.status !== 'unqualified' && (
                <Button appearance="primary" onClick={() => setConverting(true)}>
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
                  {canEdit && lead.status !== 'unqualified' && lead.status !== 'converted' && <DropdownItem onClick={() => setReasonFor(true)}>{l.markUnqualified}</DropdownItem>}
                  {can('leads.delete') && <DropdownItem onClick={() => setConfirmDelete(true)}>{labels.common.delete}</DropdownItem>}
                </DropdownItemGroup>
              </DropdownMenu>
            )}
          </span>
        }
      />

      {options && lead.status !== 'unqualified' && (
        <PathBar
          label={l.status}
          steps={options.statuses.filter((s) => s.key !== 'unqualified')}
          current={lead.status}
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
          ...(can('tasks.view') ? [{ key: 'tasks' as const, label: labels.tasks.title }] : []),
          { key: 'activity', label: l.activity, count: activities.length },
          ...(can('documents.view') ? [{ key: 'documents' as const, label: labels.documents.title }] : []),
        ]}
      />
      <RecordLayout
        main={
          <>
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
              <>
                <Panel title={l.sectionProperty}>
                  <dl className="details">
                    <Detail label={l.service}>{labelOf(options?.services, lead.service)}</Detail>
                    <Detail label={l.propertyType}>{labelOf(options?.propertyTypes, lead.propertyType)}</Detail>
                    <Detail label={l.configuration}>{labelOf(options?.configurations, lead.configuration)}</Detail>
                    <Detail label={l.propertyStatus}>{labelOf(options?.propertyStatuses, lead.propertyStatus)}</Detail>
                    <Detail label={l.carpetArea}>{lead.carpetArea ? lead.carpetArea.toLocaleString('en-IN') : null}</Detail>
                    <Detail label={l.budget}>{labelOf(options?.budgets, lead.budget)}</Detail>
                    <Detail label={l.possessionDate}>{lead.possessionDate && formatDate(lead.possessionDate)}</Detail>
                  </dl>
                  {lead.requirements && <p className="prewrap">{lead.requirements}</p>}
                </Panel>
                <Panel title={l.sectionContact}>
                  <dl className="details">
                    <Detail label={l.phone}>{formatPhone(lead.phone)}</Detail>
                    <Detail label={l.altPhone}>{lead.altPhone && <a href={`tel:${lead.altPhone}`}>{formatPhone(lead.altPhone)}</a>}</Detail>
                    <Detail label={l.email}>{lead.email && <a href={`mailto:${lead.email}`}>{lead.email}</a>}</Detail>
                    <Detail label={l.locality}>{place}</Detail>
                  </dl>
                </Panel>
                <SourceDetails lead={lead} />
              </>
            )}
            {tab === 'tasks' && (
              <Panel title={labels.tasks.title}>
                <RecordTasks leadId={lead.id} />
              </Panel>
            )}
            {tab === 'activity' && (
              <Panel title={l.activity}>
                <div className="stack">
                  <ActivityForm key={`${lead.id}-${lead.nextFollowUpAt}`} leadId={lead.id} followUp={lead.nextFollowUpAt} outcomes={options?.callOutcomes ?? []} />
                  <Timeline items={activities} />
                </div>
              </Panel>
            )}
            {tab === 'documents' && (
              <Panel title={labels.documents.title}>
                <RecordDocuments leadId={lead.id} clientName={lead.name} />
              </Panel>
            )}
          </>
        }
        side={
          <>
            <Panel title={l.sectionLead}>
              <dl className="details">
                <Detail label={l.owner}>{lead.ownerName ?? l.unassigned}</Detail>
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
                <Detail label={l.nextFollowUp}>
                  {lead.nextFollowUpAt && <span className={isOverdue(lead.nextFollowUpAt) ? 'text-danger' : undefined}>{formatDateTime(lead.nextFollowUpAt)}</span>}
                </Detail>
                <Detail label={l.source}>{[labelOf(options?.sources, lead.source), lead.sourceDetail].filter(Boolean).join(': ')}</Detail>
                {lead.status === 'unqualified' && <Detail label={l.unqualifiedReason}>{labelOf(options?.unqualifiedReasons, lead.unqualifiedReason)}</Detail>}
                <Detail label={l.createdOn}>{formatDate(lead.createdAt)}</Detail>
                {referredBy && (
                  <Detail label={labels.contacts.referredBy}>
                    <Link to={`/app/contacts/${referredBy.id}`}>{referredBy.name}</Link>
                  </Detail>
                )}
                {client && (
                  <Detail label={labels.contacts.client}>
                    <Link to={`/app/contacts/${client.id}`}>{client.name}</Link>
                  </Detail>
                )}
              </dl>
            </Panel>
            {can('calendar.view') && (
              <Panel title={labels.calendar.upcoming}>
                <RecordSchedule leadId={lead.id} title={lead.name} />
              </Panel>
            )}
            <Panel title={l.recentActivity}>
              <Timeline items={activities.slice(0, 5)} />
            </Panel>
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
                {labels.common.delete}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {converting && options && <ConvertModal lead={lead} options={options} onClose={() => setConverting(false)} />}
        {reasonFor && options && (
          <ReasonModal
            options={options.unqualifiedReasons}
            onClose={() => setReasonFor(false)}
            onSave={async (reason) => {
              setReasonFor(false);
              await update({ status: 'unqualified', unqualifiedReason: reason });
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

function ReasonModal({ options, onClose, onSave }: { options: { key: string; label: string }[]; onClose: () => void; onSave: (r: string) => void }) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>Mark as unqualified</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <SelectField id="reason" label={l.unqualifiedReason} required options={options} value={reason} onChange={setReason} inModal />
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!reason} onClick={() => reason && onSave(reason)}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
