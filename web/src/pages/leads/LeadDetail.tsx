import Button, { LinkButton } from '@atlaskit/button/new';
import { RadioGroup } from '@atlaskit/radio';
import Lozenge from '@atlaskit/lozenge';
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
import { RecordActions } from '../../components/RecordActions';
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
      <Link to="/app/leads" className="back-link">
        {l.title}
      </Link>
      <PageHeader
        title={lead.name}
        description={
          <span className="lead-head-meta">
            <span>{leadNumber(lead.number)}</span>
            <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
            <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
            {lead.isTest && <Lozenge appearance="moved">{l.testLead}</Lozenge>}
          </span>
        }
        actions={
          <>
            {canEdit && <Button onClick={() => navigate(`/app/leads/${lead.id}/edit`)}>{labels.common.edit}</Button>}
            {can('leads.delete') && (
              <Button onClick={() => setConfirmDelete(true)}>
                {labels.common.delete}
              </Button>
            )}
          </>
        }
      />

      <div className="record-bar">
        <RecordActions
          actions={[
            { kind: 'call', href: `tel:${lead.phone}` },
            { kind: 'whatsapp', href: whatsappUrl(lead.phone), external: true },
            ...(lead.email ? [{ kind: 'email' as const, href: `mailto:${lead.email}` }] : []),
            ...(can('site_visits.create') ? [{ kind: 'visit' as const, href: `/app/site-visits/new?leadId=${lead.id}` }] : []),
            ...(can('calendar.create') ? [{ kind: 'meeting' as const, href: `/app/calendar?new=1&leadId=${lead.id}&client=${encodeURIComponent(lead.name)}` }] : []),
          ]}
        />
        <span className="spacer" />
        {deal ? (
          <LinkButton href={`/app/pipeline/${deal.id}`}>{labels.deals.openDeal(dealNumber(deal.number))}</LinkButton>
        ) : (
          can('deals.create') &&
          canEdit &&
          lead.status !== 'unqualified' && (
            <Button appearance="primary" onClick={() => setConverting(true)}>
              {labels.deals.convert}
            </Button>
          )
        )}
      </div>

      <div className="detail-layout">
        <div className="stack">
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
          <ErrorNotice error={statusError} />

          {canEdit && options && (
            <Panel className="order-primary">
              <div className="form-grid form-grid-pair">
                <SelectField
                  id="quick-status"
                  label={l.status}
                  options={options.statuses.filter((s) => s.key !== 'converted' || lead.status === 'converted')}
                  value={lead.status}
                  onChange={(v) => {
                    if (!v || v === lead.status) return;
                    if (v === 'unqualified') setReasonFor(true);
                    else void update({ status: v });
                  }}
                />
                <SelectField
                  id="quick-priority"
                  label={l.priority}
                  options={options.priorities}
                  value={lead.priority}
                  onChange={(v) => v && v !== lead.priority && void update({ priority: v })}
                />
              </div>
            </Panel>
          )}

          <Panel title={l.sectionLead}>
            <dl className="details">
              <Detail label={l.nextFollowUp}>
                {lead.nextFollowUpAt && <span className={isOverdue(lead.nextFollowUpAt) ? 'text-danger' : undefined}>{formatDateTime(lead.nextFollowUpAt)}</span>}
              </Detail>
              <Detail label={l.owner}>{lead.ownerName ?? l.unassigned}</Detail>
              <Detail label={l.source}>{[labelOf(options?.sources, lead.source), lead.sourceDetail].filter(Boolean).join(': ')}</Detail>
              {lead.status === 'unqualified' && <Detail label={l.unqualifiedReason}>{labelOf(options?.unqualifiedReasons, lead.unqualifiedReason)}</Detail>}
              <Detail label={l.createdOn}>{formatDate(lead.createdAt)}</Detail>
              {referredBy && <Detail label={labels.contacts.referredBy}><Link to={`/app/contacts/${referredBy.id}`}>{referredBy.name}</Link></Detail>}
              {client && <Detail label={labels.contacts.client}><Link to={`/app/contacts/${client.id}`}>{client.name}</Link></Detail>}
            </dl>
          </Panel>

          <SourceDetails lead={lead} />

          <Panel title={l.sectionContact}>
            <dl className="details">
              <Detail label={l.phone}>{formatPhone(lead.phone)}</Detail>
              <Detail label={l.altPhone}>{lead.altPhone && <a href={`tel:${lead.altPhone}`}>{formatPhone(lead.altPhone)}</a>}</Detail>
              <Detail label={l.email}>{lead.email && <a href={`mailto:${lead.email}`}>{lead.email}</a>}</Detail>
              <Detail label={l.locality}>{place}</Detail>
            </dl>
          </Panel>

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
        </div>

        <div className="stack">
        {can('tasks.view') && (
          <Panel title={labels.tasks.title} className="order-tasks">
            <RecordTasks leadId={lead.id} />
          </Panel>
        )}
        {can('documents.view') && (
          <Panel title={labels.documents.title} className="order-tasks">
            <RecordDocuments leadId={lead.id} clientName={lead.name} />
          </Panel>
        )}
        {can('calendar.view') && (
          <Panel title={labels.calendar.upcoming} className="order-tasks">
            <RecordSchedule leadId={lead.id} title={lead.name} />
          </Panel>
        )}
        <Panel title={l.activity} className="order-activity">
          <div className="stack">
            <ActivityForm key={`${lead.id}-${lead.nextFollowUpAt}`} leadId={lead.id} followUp={lead.nextFollowUpAt} outcomes={options?.callOutcomes ?? []} />
            <Timeline items={activities} />
          </div>
        </Panel>
        </div>
      </div>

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
