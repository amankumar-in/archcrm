import Button, { LinkButton } from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import TextArea from '@atlaskit/textarea';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { dealNumber, inrShort, usePipelines, type Deal, type Pipeline } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, leadNumber, useMembers, whatsappUrl } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { RecordTasks } from '../tasks/TaskParts';

const d = labels.deals;

interface DealResponse {
  deal: Deal & { ownerName: string | null };
  lead: { id: string; number: number; name: string; phone: string; email: string | null } | null;
  activities: Array<{ id: string; type: string; body: string; createdAt: string; authorName: string | null }>;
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
  const [v, setV] = useState({ name: '', value: '', expectedCloseDate: '', stageId: '', ownerId: user?.id ?? '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  if (!pipeline) return <Loading />;
  const stageId = v.stageId || pipeline.stages[0]!.id;
  const set = (k: keyof typeof v) => (value: string | null) => setV((s) => ({ ...s, [k]: value ?? '' }));

  return (
    <>
      <Link to="/app/pipeline" className="back-link">{d.title}</Link>
      <PageHeader title={d.newTitle} />
      <form
        className="stack"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (!v.name.trim()) return setErrors({ name: 'Enter a deal name.' });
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
        <Panel>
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
  const [lostReason, setLostReason] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [edit, setEdit] = useState<{ value: string; expectedCloseDate: string } | null>(null);

  const query = useQuery({ queryKey: ['deal', id], queryFn: () => api<DealResponse>(`/api/deals/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { deal, lead, activities, pipeline } = query.data;
  const stage = pipeline.stages.find((s) => s.id === deal.stageId);
  const lostStage = pipeline.stages.find((s) => s.kind === 'lost');
  const canEdit = can('deals.edit');
  const losing = params.get('lose') === '1';

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['deal', id] });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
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
  const closeLose = () => {
    const next = new URLSearchParams(params);
    next.delete('lose');
    setParams(next, { replace: true });
    setLostReason(null);
  };

  return (
    <>
      <Link to={`/app/pipeline?pipeline=${pipeline.id}`} className="back-link">{d.title}</Link>
      <PageHeader
        title={deal.name}
        description={
          <span className="lead-head-meta">
            <span>{dealNumber(deal.number)}</span>
            {stage && <Lozenge appearance={stage.kind === 'won' ? 'success' : stage.kind === 'lost' ? 'removed' : 'inprogress'}>{stage.name}</Lozenge>}
            <span>{inrShort(deal.value)}</span>
          </span>
        }
        actions={can('deals.delete') && <Button appearance="subtle" onClick={() => setConfirmDelete(true)}>{labels.common.delete}</Button>}
      />
      {lead && (
        <div className="quick-actions">
          <LinkButton href={`tel:${lead.phone}`} appearance="primary">{`${labels.leads.call} ${formatPhone(lead.phone)}`}</LinkButton>
          <LinkButton href={whatsappUrl(lead.phone)} target="_blank">{labels.leads.whatsapp}</LinkButton>
          {can('site_visits.create') && (
            <LinkButton href={`/app/site-visits/new?dealId=${deal.id}&name=${encodeURIComponent(deal.name)}`}>{labels.visits.schedule}</LinkButton>
          )}
        </div>
      )}
      <ErrorNotice error={error} />
      <div className="detail-layout">
        <div className="stack">
          {canEdit && (
            <Panel>
              <div className="form-grid">
                <SelectField
                  id="deal-stage"
                  label={d.stage}
                  options={pipeline.stages.map((s) => ({ key: s.id, label: s.name }))}
                  value={deal.stageId}
                  onChange={(v) => {
                    if (!v || v === deal.stageId) return;
                    if (v === lostStage?.id) setParams({ lose: '1' }, { replace: true });
                    else void update({ stageId: v });
                  }}
                />
                <SelectField
                  id="deal-owner"
                  label={d.owner}
                  options={members.map((m) => ({ key: m.userId, label: m.name }))}
                  value={deal.ownerId}
                  onChange={(v) => v !== deal.ownerId && void update({ ownerId: v })}
                  clearable
                />
              </div>
            </Panel>
          )}
          <Panel title={labels.deals.details} actions={canEdit && !edit && <Button onClick={() => setEdit({ value: deal.value ? String(deal.value) : '', expectedCloseDate: deal.expectedCloseDate ?? '' })}>{labels.common.edit}</Button>}>
            {edit ? (
              <form
                className="form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await update({ value: edit.value ? Number(edit.value.replace(/[^\d]/g, '')) : null, expectedCloseDate: edit.expectedCloseDate || null });
                  if (ok) setEdit(null);
                }}
              >
                <div className="form-grid">
                  <TextField id="edit-value" label={d.value} inputMode="numeric" value={edit.value} onChange={(value) => setEdit({ ...edit, value })} />
                  <TextField id="edit-close" label={d.expectedClose} type="date" value={edit.expectedCloseDate} onChange={(expectedCloseDate) => setEdit({ ...edit, expectedCloseDate })} />
                </div>
                <div className="form-actions">
                  <Button type="submit" appearance="primary">{labels.common.save}</Button>
                  <Button appearance="subtle" onClick={() => setEdit(null)}>{labels.common.cancel}</Button>
                </div>
              </form>
            ) : (
              <dl className="details">
                <dt>{d.value}</dt>
                <dd>{deal.value != null ? `₹${deal.value.toLocaleString('en-IN')}` : '—'}</dd>
                <dt>{d.expectedClose}</dt>
                <dd>{deal.expectedCloseDate ? formatDate(deal.expectedCloseDate) : '—'}</dd>
                <dt>{d.owner}</dt>
                <dd>{deal.ownerName ?? labels.leads.unassigned}</dd>
                <dt>{d.pipeline}</dt>
                <dd>{pipeline.name}</dd>
                {deal.lostReason && (
                  <>
                    <dt>{d.lostReason}</dt>
                    <dd>{lostReasons.find((r) => r.key === deal.lostReason)?.label ?? deal.lostReason}</dd>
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
        </div>
        <div className="stack">
        {can('tasks.view') && (
          <Panel title={labels.tasks.title}>
            <RecordTasks dealId={deal.id} />
          </Panel>
        )}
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
                  <span className="timeline-meta">{[a.authorName, formatDateTime(a.createdAt)].filter(Boolean).join(' · ')}</span>
                  <span className="timeline-body">{a.body}</span>
                </li>
              ))}
            </ol>
          </div>
        </Panel>
        </div>
      </div>

      <ModalTransition>
        {losing && lostStage && (
          <ModalDialog onClose={closeLose} width="small">
            <ModalHeader>
              <ModalTitle>{`${d.moveTo} ${lostStage.name}`}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <SelectField id="lost-reason" label={d.lostReason} required options={lostReasons} value={lostReason} onChange={setLostReason} inModal />
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={closeLose}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
                isDisabled={!lostReason}
                onClick={async () => {
                  const ok = await update({ stageId: lostStage.id, lostReason });
                  if (ok) closeLose();
                }}
              >
                {labels.common.save}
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
    </>
  );
}
