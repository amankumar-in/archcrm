import { plusDays } from '../leads/LeadDetail';
import { useRecent } from '../../lib/recent';
import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import TextArea from '@atlaskit/textarea';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { daysInStage, dealNumber, inrShort, usePipelines, type Deal, type Pipeline } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions, useMembers, whatsappUrl } from '../../lib/leads';
import { ErrorMessage, Label } from '@atlaskit/form';
import { RadioGroup } from '@atlaskit/radio';
import { AsyncSelect } from '@atlaskit/select';
import { useNewQuote } from '../../lib/quotations';
import { labels } from '../../labels';
import { RecordLayout, RecordTabs } from '../../components/Record';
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
import { DealProject } from '../projects/ProjectsPages';

const d = labels.deals;

interface DealResponse {
  deal: Deal & { ownerName: string | null; advanceAmount: number | null; bookedOn: string | null };
  lead: {
    id: string;
    number: number;
    name: string;
    phone: string;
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
  } | null;
  activities: Array<{ asLead?: boolean; id: string; type: string; body: string; createdAt: string; authorName: string | null }>;
  pipeline: Pipeline;
}

/** New deal, or editing the basic fields of an existing one. */
export function DealForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const { user } = useSession();
  const pipelines = usePipelines().data?.pipelines ?? [];
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const pipeline = pipelines.find((p) => p.id === params.get('pipeline')) ?? pipelines[0];
  const [v, setV] = useState({ name: '', value: '', expectedCloseDate: '', stageId: params.get('stage') ?? '', ownerId: user?.id ?? '', notes: '' });
  const [clientMode, setClientMode] = useState<'lead' | 'new'>('lead');
  const [clientLead, setClientLead] = useState<{ label: string; value: string } | null>(null);
  const [client, setClient] = useState({ name: '', phone: '', source: '' });
  const leadOptions = useLeadOptions().data;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  if (!pipeline) return <Loading />;
  const stageId = v.stageId || pipeline.stages[0]!.id;
  const set = (k: keyof typeof v) => (value: string | null) => setV((s) => ({ ...s, [k]: value ?? '' }));

  return (
    <>
      <PageHeader
        crumbs={[{ label: d.title, to: '/app/pipeline' }]} title={d.newTitle} />
      <form
        className="stack"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const local: Record<string, string> = {};
          if (!v.name.trim()) local.name = 'Enter a deal name.';
          if (clientMode === 'lead' && !clientLead) local.clientLead = d.clientRequired;
          if (clientMode === 'new') {
            if (!client.name.trim()) local.clientName = 'Enter the client’s name.';
            if (!client.phone.trim()) local.clientPhone = 'Enter the client’s phone number.';
            if (!client.source) local.clientSource = labels.leads.sourceRequired;
          }
          setErrors(local);
          if (Object.keys(local).length) return;
          setSaving(true);
          setError(null);
          try {
            const res = await api<{ deal: Deal }>('/api/deals', {
              method: 'POST',
              json: {
                name: v.name,
                stageId,
                value: v.value ? Number(v.value.replace(/[^\d]/g, '')) : null,
                expectedCloseDate: v.expectedCloseDate || null,
                ownerId: v.ownerId || null,
                notes: v.notes || null,
                ...(clientMode === 'lead' ? { leadId: clientLead!.value } : { contact: client }),
              },
            });
            await queryClient.invalidateQueries({ queryKey: ['deals'] });
            navigate(`/app/pipeline/${res.deal.id}`, { replace: true });
          } catch (err) {
            setSaving(false);
            if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.path, f.message])));
            else setError(err as Error);
          }
        }}
      >
        <ErrorNotice error={error} />
        <Panel title={d.client}>
          <RadioGroup
            name="client-mode"
            value={clientMode}
            onChange={(e) => setClientMode(e.currentTarget.value as 'lead' | 'new')}
            options={[
              { name: 'client-mode', value: 'lead', label: d.existingLead },
              { name: 'client-mode', value: 'new', label: d.newClient },
            ]}
          />
          {clientMode === 'lead' ? (
            <div className="field">
              <Label htmlFor="deal-lead">{d.existingLead}</Label>
              <AsyncSelect
                inputId="deal-lead"
                cacheOptions
                defaultOptions
                loadOptions={async (input: string) => {
                  const res = await api<{ leads: Array<{ id: string; name: string; phone: string; number: number }> }>(`/api/leads?status=all&pageSize=20&q=${encodeURIComponent(input)}`);
                  return res.leads.map((x) => ({ value: x.id, label: `${x.name} · ${formatPhone(x.phone)} · ${leadNumber(x.number)}` }));
                }}
                value={clientLead}
                onChange={(o) => setClientLead(o as { label: string; value: string } | null)}
                placeholder={labels.leads.searchPlaceholder}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
              {errors.clientLead && <ErrorMessage>{errors.clientLead}</ErrorMessage>}
            </div>
          ) : (
            <div className="form-grid">
              <TextField id="client-name" label={labels.leads.name} required value={client.name} onChange={(name) => setClient({ ...client, name })} error={errors.clientName} />
              <TextField id="client-phone" label={labels.leads.phone} required type="tel" inputMode="tel" value={client.phone} onChange={(phone) => setClient({ ...client, phone })} error={errors.clientPhone} />
              <SelectField id="client-source" label={labels.leads.source} required options={leadOptions?.sources ?? []} value={client.source || null} onChange={(source) => setClient({ ...client, source: source ?? '' })} error={errors.clientSource} />
            </div>
          )}
        </Panel>
        <Panel title={d.details}>
          <div className="form-grid">
            <TextField id="deal-name" label={d.name} required value={v.name} onChange={set('name')} error={errors.name} />
            <TextField id="deal-value" label={d.value} inputMode="numeric" value={v.value} onChange={set('value')} error={errors.value} />
            <SelectField id="deal-stage" label={d.stage} required options={pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, label: s.name }))} value={stageId} onChange={set('stageId')} />
            <SelectField id="deal-owner" label={d.owner} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={v.ownerId || null} onChange={set('ownerId')} clearable />
            <TextField id="deal-close" label={d.expectedClose} type="date" value={v.expectedCloseDate} onChange={set('expectedCloseDate')} error={errors.expectedCloseDate} />
          </div>
        </Panel>
        <div className="form-actions form-actions-sticky">
          <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
          <Button appearance="subtle" onClick={() => navigate('/app/pipeline')}>{labels.common.cancel}</Button>
        </div>
      </form>
    </>
  );
}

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

export function DealDetail() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const lostReasons = usePipelines().data?.lostReasons ?? [];
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [error, setError] = useState<Error | null>(null);
  const [note, setNote] = useState('');
  const [composer, setComposer] = useState<'note' | 'activity'>('note');
  const [historyTab, setHistoryTab] = useState<'all' | 'notes' | 'changes'>('all');
  const [askConfirm, confirmDialog] = useConfirm();
  const [tab, setTab] = useState<'overview' | 'site' | 'design' | 'quotations' | 'tasks' | 'activity' | 'documents'>('overview');
  const [lostReason, setLostReason] = useState<string | null>(null);
  const [lostTo, setLostTo] = useState('');
  const [revisitOn, setRevisitOn] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [edit, setEdit] = useState<{ value: string; expectedCloseDate: string; advance: string } | null>(null);
  const [booking, setBooking] = useState<{ value: string; advance: string; bookedOn: string } | null>(null);
  const leadOptions = useLeadOptions().data;

  const query = useQuery({ queryKey: ['deal', id], queryFn: () => api<DealResponse>(`/api/deals/${id}`) });
  // Opens a new draft with the deal's client filled in (Zoho Books' New Quote).
  const newQuote = useNewQuote();
  const createQuote = () => newQuote({ dealId: id }).catch((e: Error) => setError(e));
  useRecent(query.data ? { to: `/app/pipeline/${id}`, title: query.data.deal.name, sub: dealNumber(query.data.deal.number), path: '/app/pipeline' } : null);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { deal, lead, activities, pipeline } = query.data;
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
    setBooking({ value: deal.value ? String(deal.value) : '', advance: deal.advanceAmount ? String(deal.advanceAmount) : '', bookedOn: new Date().toISOString().slice(0, 10) });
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
    const next = new URLSearchParams(params);
    next.delete('lose');
    setParams(next, { replace: true });
    setLostReason(null);
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.leadsList.crumbs }, { label: d.title, to: `/app/pipeline?pipeline=${pipeline.id}` }]}
        title={
          <span className="title-with-tag">
            {deal.name}
            {stage?.kind === 'won' && <Lozenge appearance="success">{d.wonPill}</Lozenge>}
            {stage?.kind === 'lost' && <Lozenge appearance="removed">{d.lostPill}</Lozenge>}
          </span>
        }
        description={[dealNumber(deal.number), deal.value != null ? inrShort(deal.value) : null, lead ? [lead.locality, lead.city].filter(Boolean).join(', ') : null].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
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
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={labels.invoices.more} />}
            >
              <DropdownItemGroup>
                {lead && <DropdownItem href={`tel:${lead.phone}`}>{`${labels.leads.call} ${formatPhone(lead.phone)}`}</DropdownItem>}
                {lead && <DropdownItem href={whatsappUrl(lead.phone)} target="_blank">{labels.leads.whatsapp}</DropdownItem>}
                {can('site_visits.create') && <DropdownItem onClick={() => navigate(`/app/site-visits/new?dealId=${deal.id}`)}>{labels.visits.schedule}</DropdownItem>}
                {can('deals.delete') && <DropdownItem onClick={() => setConfirmDelete(true)}>{d.deleteDeal}</DropdownItem>}
              </DropdownItemGroup>
            </DropdownMenu>
          </span>
        }
      />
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
      {!edit && !booking && <ErrorNotice error={error} />}
      <RecordTabs
        label={deal.name}
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: labels.leads.tabOverview },
          ...(can('site_visits.view') ? [{ key: 'site' as const, label: d.tabSite }] : []),
          ...(can('documents.view') ? [{ key: 'design' as const, label: d.tabDesign }] : []),
          ...(can('quotations.view') ? [{ key: 'quotations' as const, label: labels.quotes.title }] : []),
          ...(can('tasks.view') ? [{ key: 'tasks' as const, label: labels.tasks.title }] : []),
          { key: 'activity', label: d.activity, count: activities.length },
          ...(can('documents.view') ? [{ key: 'documents' as const, label: labels.documents.title }] : []),
        ]}
      />
      <RecordLayout
        main={
          <>
            {tab === 'overview' && (
              <>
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
                      .filter((x) => historyTab === 'all' || (historyTab === 'notes' ? x.type === 'note' : x.type !== 'note'))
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
                              <span className="timeline-body">{x.body}</span>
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
        side={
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
                      <dt>{d.value}</dt>
                      <dd>{deal.value != null ? `₹${deal.value.toLocaleString('en-IN')}` : '—'}</dd>
                      {!deal.bookedOn && (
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
                      {deal.advanceAmount != null && (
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
                            <dd>{value}</dd>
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
                      <SelectField id="deal-owner" label={d.owner} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={deal.ownerId} onChange={(v) => v !== deal.ownerId && void update({ ownerId: v })} clearable />
                    </span>
                  ) : (
                    (deal.ownerName ?? labels.leads.unassigned)
                  )}
                </dd>
                <dt>{d.stage}</dt>
                <dd>{stage?.name ?? '—'}</dd>
                <dt>{d.inStage}</dt>
                <dd>{d.daysInStage(daysInStage(deal.stageChangedAt))}</dd>
              </dl>
            </Panel>
            {can('projects.view') && (
              <Panel title={labels.projects.title}>
                <DealProject dealId={deal.id} />
              </Panel>
            )}
          </>
        }
      />

      <ModalTransition>
        {losing && lostStage && (
          <ModalDialog onClose={closeLose} width="small">
            <ModalHeader>
              <ModalTitle>{`${d.moveTo} ${lostStage.name}`}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <ErrorNotice error={error} />
              <div className="form">
                <SelectField id="lost-reason" label={d.lostReason} required options={lostReasons} value={lostReason} onChange={setLostReason} inModal />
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
              <Button appearance="subtle" onClick={closeLose}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
                isDisabled={!lostReason}
                onClick={async () => {
                  const ok = await update({ stageId: lostStage.id, lostReason, lostTo: lostTo.trim() || null, revisitOn: revisitOn || null });
                  if (ok) closeLose();
                }}
              >
                {labels.common.save}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {booking && wonStage && (
          <ModalDialog onClose={() => setBooking(null)} width="small">
            <ModalHeader>
              <ModalTitle>{d.bookTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="form">
                <ErrorNotice error={error} />
                <TextField id="b-value" label={d.value} required inputMode="numeric" value={booking.value} onChange={(value) => setBooking({ ...booking, value })} />
                <TextField id="b-advance" label={d.advance} required inputMode="numeric" value={booking.advance} onChange={(advance) => setBooking({ ...booking, advance })} />
                <TextField id="b-date" label={d.bookedOn} type="date" value={booking.bookedOn} onChange={(bookedOn) => setBooking({ ...booking, bookedOn })} />
              </div>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setBooking(null)}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
                isDisabled={!booking.value || !booking.advance}
                onClick={async () => {
                  const n = (x: string) => Number(x.replace(/[^\d]/g, '')) || 0;
                  const ok = await update({ stageId: wonStage.id, value: n(booking.value), advanceAmount: n(booking.advance), bookedOn: booking.bookedOn || null });
                  if (ok) setBooking(null);
                }}
              >
                {d.markBooked}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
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
