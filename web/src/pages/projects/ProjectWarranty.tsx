import { AddIcon } from '../../ui/icons';
// A project's Warranty tab (Buildertrend): what is covered and until when. Problems reported after handover are snags.
import { TextSelect } from '../../components/TextSelect';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { api, ApiError } from '../../lib/api';
import type { DocumentRow } from '../../lib/documents';
import { formatFullDate } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { VendorSelect } from '../purchase/pickers';

const t = labels.warranty;

export interface Cover { id: string; item: string; months: number; startsOn: string; endsOn: string; terms: string | null; vendorId: string | null; vendorName: string | null; documentId: string | null; documentTitle: string | null }
export interface Claim {
  id: string; number: number; title: string; description: string | null; location: string | null; priority: 'low' | 'medium' | 'high'; status: 'open' | 'scheduled' | 'closed';
  resolution: string | null; resolutionNote: string | null; warrantyId: string | null; item: string | null; endsOn: string | null; assigneeId: string | null; assigneeName: string | null; dueDate: string | null;
  vendorId: string | null; vendorName: string | null; fixPhotoId: string | null; fixedNote: string | null; fixedAt: string | null;
  visitId: string | null; visitNumber: number | null; visitAt: string | null; visitStatus: string | null; photoId: string | null; reportedBy: string | null; createdAt: string;
}
export interface WarrantyData { today: string; covers: Cover[]; claims: Claim[] }

const fieldErrors = (e: unknown) => (e instanceof ApiError ? Object.fromEntries(e.fields.map((x) => [x.path.replace(/^\d+\./, ''), x.message])) : {});
const daysTo = (today: string, day: string) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);

export function ProjectWarranty({ projectId, completedOn }: { projectId: string; completedOn: string | null }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const base = `/api/projects/${projectId}`;
  const q = useQuery({ queryKey: ['project-warranty', projectId], queryFn: () => api<WarrantyData>(`${base}/warranty`) });
  const [cover, setCover] = useState<Cover | 'new' | null>(null);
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
      {claims.length > 0 && <p><Link className="lk" to={`/app/projects/${projectId}/punch`}>{t.complaintsInSnags(claims.length)}</Link></p>}
      <Panel title={t.covers} actions={edit && <Button iconBefore={AddIcon} onClick={() => setCover('new')}>{t.newCover}</Button>}>
        {covers.length === 0 ? (
          <p className="muted">{t.noCovers}</p>
        ) : (
          <ul className="tool-list">
            {covers.map((w) => {
              const left = daysTo(today, w.endsOn);
              return (
                <li key={w.id} className="tool-row">
                  <span className="tool-main">
                    <span className="title-with-tag">
                      <button type="button" className="link-button strong" disabled={!edit} onClick={() => setCover(w)}>{w.item}</button>
                      <Lozenge appearance={left < 0 ? 'default' : left <= 30 ? 'moved' : 'success'}>{left < 0 ? t.ended : left <= 30 ? t.endsIn(left) : t.active}</Lozenge>
                    </span>
                    <span className="muted">{[t.span(formatFullDate(w.startsOn), formatFullDate(w.endsOn)), w.vendorName ? t.backedBy(w.vendorName) : null].filter(Boolean).join(' · ')}</span>
                    {w.terms && <span className="tool-note">{w.terms}</span>}
                    {w.documentId && w.documentTitle && <Link to={`/app/documents/${w.documentId}`}>{w.documentTitle}</Link>}
                  </span>
                  {can('projects.delete') && <Button spacing="compact" appearance="subtle" onClick={() => void run(() => api(`${base}/warranties/${w.id}`, { method: 'DELETE' }))}>{labels.common.delete}</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {cover && <CoverModal base={base} projectId={projectId} item={cover === 'new' ? null : cover} from={completedOn ?? today} onClose={() => setCover(null)} onSaved={refresh} />}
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

export function CloseModal({ base, claim, onClose, onSaved }: { base: string; claim: { id: string; number: number }; onClose: () => void; onSaved: () => Promise<unknown> }) {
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
