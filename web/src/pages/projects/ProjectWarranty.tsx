// A project's Warranty tab (Buildertrend): what is covered and until when, claims, and the visit that fixes each.
import { TextSelect } from '../../components/TextSelect';
import { WhenField } from '../../components/WhenField';
import Button, { LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { mediaSrc } from '../../components/media/Gallery';
import { api, ApiError } from '../../lib/api';
import type { DocumentRow } from '../../lib/documents';
import { formatDate, formatDateTime, formatFullDate} from '../../lib/leads';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { VendorSelect } from '../purchase/pickers';

const t = labels.warranty;

interface Cover { id: string; item: string; months: number; startsOn: string; endsOn: string; terms: string | null; vendorId: string | null; vendorName: string | null; documentId: string | null; documentTitle: string | null }
interface Claim {
  id: string; number: number; title: string; description: string | null; location: string | null; priority: 'low' | 'medium' | 'high'; status: 'open' | 'scheduled' | 'closed';
  resolution: string | null; resolutionNote: string | null; warrantyId: string | null; item: string | null; endsOn: string | null; assigneeId: string | null; assigneeName: string | null; dueDate: string | null;
  visitId: string | null; visitNumber: number | null; visitAt: string | null; visitStatus: string | null; photoId: string | null; reportedBy: string | null; createdAt: string;
}
interface Data { today: string; covers: Cover[]; claims: Claim[] }

const fieldErrors = (e: unknown) => (e instanceof ApiError ? Object.fromEntries(e.fields.map((x) => [x.path.replace(/^\d+\./, ''), x.message])) : {});
const daysTo = (today: string, day: string) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);

export function ProjectWarranty({ projectId, completedOn, completed }: { projectId: string; completedOn: string | null; completed: boolean }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const base = `/api/projects/${projectId}`;
  const q = useQuery({ queryKey: ['project-warranty', projectId], queryFn: () => api<Data>(`${base}/warranty`) });
  const [cover, setCover] = useState<Cover | 'new' | null>(null);
  const [claim, setClaim] = useState<Claim | 'new' | null>(null);
  const [closing, setClosing] = useState<Claim | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['project-warranty', projectId] }), queryClient.invalidateQueries({ queryKey: ['task-board'] })]);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { covers, claims, today } = q.data;
  const edit = can('projects.edit');
  return (
    <div className="stack">
      <ErrorNotice error={error} />
      <Panel title={t.claims} actions={edit && <Button appearance="primary" onClick={() => setClaim('new')}>{t.newClaim}</Button>}>
        {claims.length === 0 ? (
          <EmptyState header={t.noClaims} description={t.noClaimsBody} />
        ) : (
          <ul className="tool-list">
            {claims.map((c) => (
              <li key={c.id} className={`tool-row${c.status === 'closed' ? ' is-closed' : ''}`}>
                <span className="tool-key">{`W-${c.number}`}</span>
                <span className="tool-main">
                  <button type="button" className="link-button strong" disabled={!edit} onClick={() => setClaim(c)}>{c.title}</button>
                  <span className="muted">{[c.location, c.item, c.assigneeName, c.reportedBy ? t.byClient(c.reportedBy) : null, formatDate(c.createdAt)].filter(Boolean).join(' · ')}</span>
                  {c.endsOn && c.endsOn < c.createdAt.slice(0, 10) && <span className="text-warning">{t.afterEnd(formatFullDate(c.endsOn))}</span>}
                  {c.visitId && c.visitAt && <Link to={`/app/site-visits/${c.visitId}`}>{t.visit(`SV-${String(c.visitNumber).padStart(4, '0')}`, formatDateTime(c.visitAt))}</Link>}
                  {c.resolution && <span className="tool-note">{[t.resolutions[c.resolution], c.resolutionNote].filter(Boolean).join(': ')}</span>}
                </span>
                <span className={`priority-tag priority-${c.priority}`}>{labels.ptools.priorities[c.priority]}</span>
                <Lozenge appearance={c.status === 'closed' ? 'success' : c.status === 'scheduled' ? 'inprogress' : 'moved'}>{t.status[c.status]}</Lozenge>
                {edit && (
                  <span className="tool-actions">
                    {c.status === 'open' && can('site_visits.create') && <LinkButton spacing="compact" href={`/app/site-visits/new?projectId=${projectId}&claimId=${c.id}&purpose=warranty&note=${encodeURIComponent(`W-${c.number} ${c.title}`)}`}>{t.schedule}</LinkButton>}
                    {c.status !== 'closed' && <Button spacing="compact" appearance={c.status === 'scheduled' ? 'primary' : 'default'} onClick={() => setClosing(c)}>{t.close}</Button>}
                    {c.status === 'closed' && <Button spacing="compact" appearance="subtle" onClick={() => void run(() => api(`${base}/claims/${c.id}`, { method: 'PATCH', json: { status: 'open' } }))}>{t.reopen}</Button>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={t.covers} actions={edit && <Button onClick={() => setCover('new')}>{t.newCover}</Button>}>
        {covers.length === 0 ? (
          <EmptyState header={t.noCovers} description={completed ? t.noCoversBody : t.noCoversYet} />
        ) : (
          <ul className="tool-list">
            {covers.map((w) => {
              const left = daysTo(today, w.endsOn);
              return (
                <li key={w.id} className="tool-row">
                  <span className="tool-main">
                    <button type="button" className="link-button strong" disabled={!edit} onClick={() => setCover(w)}>{w.item}</button>
                    <span className="muted">{[t.span(formatFullDate(w.startsOn), formatFullDate(w.endsOn)), w.vendorName ? t.backedBy(w.vendorName) : null].filter(Boolean).join(' · ')}</span>
                    {w.terms && <span className="tool-note">{w.terms}</span>}
                    {w.documentId && w.documentTitle && <Link to={`/app/documents/${w.documentId}`}>{w.documentTitle}</Link>}
                  </span>
                  <Lozenge appearance={left < 0 ? 'default' : left <= 30 ? 'moved' : 'success'}>{left < 0 ? t.ended : left <= 30 ? t.endsIn(left) : t.active}</Lozenge>
                  {can('projects.delete') && <Button spacing="compact" appearance="subtle" onClick={() => void run(() => api(`${base}/warranties/${w.id}`, { method: 'DELETE' }))}>{labels.common.delete}</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {cover && <CoverModal base={base} projectId={projectId} item={cover === 'new' ? null : cover} from={completedOn ?? today} onClose={() => setCover(null)} onSaved={refresh} />}
      {claim && <ClaimModal base={base} item={claim === 'new' ? null : claim} covers={covers} onClose={() => setClaim(null)} onSaved={refresh} />}
      {closing && <CloseModal base={base} claim={closing} onClose={() => setClosing(null)} onSaved={refresh} />}
    </div>
  );
}

/** Save with the busy, field-error and close handling the three dialogs share. */
function useSave(onSaved: () => Promise<unknown>, onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      await fn();
      await onSaved();
      onClose();
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, errors, save };
}

function CoverModal({ base, projectId, item, from, onClose, onSaved }: { base: string; projectId: string; item: Cover | null; from: string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [v, setV] = useState({ item: item?.item ?? '', months: String(item?.months ?? 12), startsOn: item?.startsOn ?? from, terms: item?.terms ?? '', documentId: item?.documentId ?? '' });
  const [vendor, setVendor] = useState<{ id: string; label: string } | null>(item?.vendorId ? { id: item.vendorId, label: item.vendorName ?? '' } : null);
  const docs = useQuery({ queryKey: ['documents', 'record', `projectId=${projectId}`], queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?projectId=${projectId}`) }).data?.documents ?? [];
  const { busy, error, errors, save } = useSave(onSaved, onClose);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{item ? t.editCover : t.newCover}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="wc-item" label={t.item} required value={v.item} onChange={(x) => setV({ ...v, item: x })} error={errors.item} />
          {!item && (
            <TextSelect label={t.common} value={t.suggestions.some((s) => s.item === v.item) ? v.item : ''} onChange={(item) => { const s = t.suggestions.find((x) => x.item === item); if (s) setV({ ...v, item: s.item, months: String(s.months) }); }} options={[{ key: '', label: t.common }, ...t.suggestions.map((s) => ({ key: s.item as string, label: s.item }))]} />
          )}
          <div className="form-grid form-grid-pair">
            <TextField id="wc-from" label={t.startsOn} type="date" required value={v.startsOn} onChange={(startsOn) => setV({ ...v, startsOn })} error={errors.startsOn} />
            <TextField id="wc-months" label={t.months} type="number" required value={v.months} onChange={(months) => setV({ ...v, months })} error={errors.months} />
          </div>
          <VendorSelect id="wc-vendor" label={t.vendor} value={vendor} onChange={(x) => setVendor(x ? { id: x.id, label: x.label } : null)} />
          {docs.length > 0 && <SelectField id="wc-doc" label={t.card} clearable options={docs.map((d) => ({ key: d.id, label: d.title }))} value={v.documentId || null} onChange={(documentId) => setV({ ...v, documentId: documentId ?? '' })} />}
          <TextAreaField id="wc-terms" label={t.terms} value={v.terms} onChange={(terms) => setV({ ...v, terms })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={() => void save(() => api(item ? `${base}/warranties/${item.id}` : `${base}/warranties`, { method: item ? 'PUT' : 'POST', json: { item: v.item, months: Number(v.months), startsOn: v.startsOn, vendorId: vendor?.id ?? null, documentId: v.documentId || null, terms: v.terms || null } }))}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function ClaimModal({ base, item, covers, onClose, onSaved }: { base: string; item: Claim | null; covers: Cover[]; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [v, setV] = useState({ title: item?.title ?? '', description: item?.description ?? '', location: item?.location ?? '', priority: item?.priority ?? 'medium', warrantyId: item?.warrantyId ?? '', assigneeId: item?.assigneeId ?? '', dueDate: item?.dueDate ?? '' });
  const { busy, error, errors, save } = useSave(onSaved, onClose);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{item ? `W-${item.number}` : t.newClaim}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="cl-title" label={t.problem} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <SelectField id="cl-cover" label={t.under} clearable options={covers.map((c) => ({ key: c.id, label: `${c.item} · ${t.until(formatFullDate(c.endsOn))}` }))} value={v.warrantyId || null} onChange={(warrantyId) => setV({ ...v, warrantyId: warrantyId ?? '' })} />
          <div className="form-grid form-grid-pair">
            <SelectField id="cl-loc" label={labels.ptools.location} clearable options={[...new Set([...labels.visits.roomSuggestions, ...(v.location ? [v.location] : [])])].map((x) => ({ key: x, label: x }))} value={v.location || null} onChange={(location) => setV({ ...v, location: location ?? '' })} />
            <SelectField id="cl-pri" label={labels.ptools.priority} options={Object.entries(labels.ptools.priorities).map(([key, label]) => ({ key, label }))} value={v.priority} onChange={(p) => setV({ ...v, priority: (p as Claim['priority']) ?? 'medium' })} />
            <PersonField id="cl-who" label={labels.ptools.assignee} clearable value={v.assigneeId || null} onChange={(assigneeId) => setV({ ...v, assigneeId: assigneeId ?? '' })} />
            <WhenField id="cl-due" label={labels.ptools.dueDate} timeOptional value={v.dueDate} onChange={(dueDate) => setV({ ...v, dueDate })} />
          </div>
          <TextAreaField id="cl-desc" label={t.details} value={v.description} onChange={(description) => setV({ ...v, description })} />
          {item?.photoId && <img className="snag-thumb" src={mediaSrc(`${base}/claims/${item.id}/photo`)} alt={t.photo} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={() => void save(() => api(item ? `${base}/claims/${item.id}` : `${base}/claims`, { method: item ? 'PATCH' : 'POST', json: { ...v, description: v.description || null, location: v.location || null, warrantyId: v.warrantyId || null, assigneeId: v.assigneeId || null, dueDate: v.dueDate || null } }))}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function CloseModal({ base, claim, onClose, onSaved }: { base: string; claim: Claim; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [resolution, setResolution] = useState('fixed');
  const [note, setNote] = useState('');
  const { busy, error, save } = useSave(onSaved, onClose);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.closeTitle(`W-${claim.number}`)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="cc-res" label={t.outcome} options={Object.entries(t.resolutions).map(([key, label]) => ({ key, label }))} value={resolution} onChange={(x) => setResolution(x ?? 'fixed')} />
          <TextAreaField id="cc-note" label={t.outcomeNote} value={note} onChange={setNote} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void save(() => api(`${base}/claims/${claim.id}`, { method: 'PATCH', json: { status: 'closed', resolution, resolutionNote: note || null } }))}>{t.close}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
