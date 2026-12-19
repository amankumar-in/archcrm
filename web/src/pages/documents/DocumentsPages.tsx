import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '@atlaskit/lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Select, { AsyncSelect } from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import {
  documentCategories,
  fileUrl,
  formatSize,
  previewKind,
  revLabel,
  statusAppearance,
  uploadForm,
  type DocumentDetail as Detail,
  type DocumentRow,
} from '../../lib/documents';
import { formatDate, formatDateTime, formatPhone } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.documents;
const categoryOptions = documentCategories.map((key) => ({ key, label: t.categories[key] ?? key }));

export function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [uploading, setUploading] = useState(false);
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  const query = useQuery({
    queryKey: ['documents', 'list', category, status, params.get('q') ?? ''],
    queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?${new URLSearchParams(Object.fromEntries(Object.entries({ category, status, q: params.get('q') ?? '' }).filter(([, v]) => v))).toString()}`),
    placeholderData: keepPreviousData,
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const docs = query.data?.documents ?? [];
  const typeOptions = [{ label: t.allTypes, value: '' }, ...categoryOptions.map((c) => ({ label: c.label, value: c.key }))];
  const statusOptions = [{ label: t.allStatuses, value: '' }, ...Object.entries(t.status).map(([value, label]) => ({ label, value }))];

  return (
    <>
      <PageHeader title={t.title} description={t.intro} actions={can('documents.create') && <Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button>} />
      <form
        className="filters"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set('q', search.trim());
        }}
      >
        <div className="filter-search">
          <Textfield aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} />
        </div>
        <div className="filter-select">
          <Select aria-label={t.category} options={typeOptions} value={typeOptions.find((o) => o.value === category)} onChange={(o) => set('category', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
        </div>
        <div className="filter-select">
          <Select aria-label={t.allStatuses} options={statusOptions} value={statusOptions.find((o) => o.value === status)} onChange={(o) => set('status', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
        </div>
      </form>
      <ErrorNotice error={query.error} />
      {query.isPending ? (
        <Loading />
      ) : docs.length === 0 ? (
        <EmptyState header={t.empty} description={t.emptyBody} primaryAction={can('documents.create') ? <Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button> : undefined} />
      ) : (
        <DocumentList docs={docs} showClient />
      )}
      {uploading && <UploadModal onClose={() => setUploading(false)} />}
    </>
  );
}

function DocumentList({ docs, showClient }: { docs: DocumentRow[]; showClient?: boolean }) {
  return (
    <ul className="doc-list">
      {docs.map((d) => (
        <li key={d.id}>
          <Link to={`/app/documents/${d.id}`} className="doc-row">
            <span className="doc-badge" aria-hidden="true">{(d.fileName?.split('.').pop() ?? '').slice(0, 4).toUpperCase()}</span>
            <span className="doc-main">
              <span className="doc-title">{d.title}</span>
              <span className="doc-meta">
                {[t.categories[d.category], revLabel(d.currentRevision), showClient ? (d.dealName ?? d.leadName) : null, formatSize(d.sizeBytes), formatDate(d.updatedAt)].filter(Boolean).join(' · ')}
              </span>
            </span>
            <Lozenge appearance={statusAppearance[d.status] ?? 'default'}>{t.status[d.status]}</Lozenge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Documents panel for a lead or deal page. */
export function RecordDocuments({ leadId, dealId, clientName }: { leadId?: string; dealId?: string; clientName?: string }) {
  const { can } = useSession();
  const [uploading, setUploading] = useState(false);
  const key = leadId ? `leadId=${leadId}` : `dealId=${dealId}`;
  const query = useQuery({ queryKey: ['documents', 'record', key], queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?${key}`) });
  const docs = query.data?.documents ?? [];
  return (
    <div className="stack-sm">
      {docs.length ? <DocumentList docs={docs} /> : <p className="muted">{t.emptyRecord}</p>}
      {can('documents.create') && (
        <div>
          <Button onClick={() => setUploading(true)}>{t.upload}</Button>
        </div>
      )}
      {uploading && <UploadModal leadId={leadId} dealId={dealId} clientName={clientName} onClose={() => setUploading(false)} />}
    </div>
  );
}

function UploadModal({ leadId, dealId, clientName, onClose }: { leadId?: string; dealId?: string; clientName?: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [v, setV] = useState({ title: '', category: 'drawing', notes: '', leadId: leadId ?? null, leadLabel: clientName ?? null });
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    if (!file) {
      setErrors({ file: t.fileHint });
      return;
    }
    setError(null);
    setProgress(0);
    try {
      const res = await uploadForm<{ document: { id: string } }>(
        '/api/documents',
        { title: v.title.trim() || file.name.replace(/\.[^.]+$/, ''), category: v.category, notes: v.notes, leadId: v.leadId, dealId },
        file,
        setProgress,
      );
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      onClose();
      if (!leadId && !dealId) navigate(`/app/documents/${res.document.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
      setProgress(null);
    }
  };

  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.uploadTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="upload-form"
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <ErrorNotice error={error} />
          <div className="field">
            <span className="field-legend">{t.file}</span>
            <input
              ref={input}
              type="file"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0] ?? null;
                setFile(f);
                if (f && !v.title) setV((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, '') }));
              }}
            />
            <div className="doc-pick">
              <Button onClick={() => input.current?.click()}>{t.chooseFile}</Button>
              <span className="muted">{file ? `${file.name} · ${formatSize(file.size)}` : t.fileHint}</span>
            </div>
            {errors.file && <p className="field-error">{errors.file}</p>}
          </div>
          <TextField id="doc-title" label={t.docTitle} value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <SelectField id="doc-cat" label={t.category} options={categoryOptions} value={v.category} onChange={(category) => setV({ ...v, category: category ?? 'other' })} />
          {!dealId && (
            <div className="field">
              <label htmlFor="doc-client" className="field-legend">{t.client}</label>
              <AsyncSelect
                inputId="doc-client"
                cacheOptions
                defaultOptions
                isClearable
                isDisabled={Boolean(leadId)}
                placeholder={labels.calendar.clientPlaceholder}
                loadOptions={async (q: string) => {
                  const res = await api<{ leads: Array<{ id: string; name: string; phone: string }> }>(`/api/leads?pageSize=20&q=${encodeURIComponent(q)}`);
                  return res.leads.map((x) => ({ value: x.id, label: `${x.name} · ${formatPhone(x.phone)}` }));
                }}
                value={v.leadId ? { value: v.leadId, label: v.leadLabel ?? '…' } : null}
                onChange={(o) => {
                  const opt = o as { value: string; label: string } | null;
                  setV({ ...v, leadId: opt?.value ?? null, leadLabel: opt?.label ?? null });
                }}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
            </div>
          )}
          <TextAreaField id="doc-notes" label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
          {progress !== null && <p className="muted" role="status">{t.uploading(progress)}</p>}
        </form>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" form="upload-form" appearance="primary" isLoading={progress !== null}>{t.upload}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['documents', 'detail', id], queryFn: () => api<Detail>(`/api/documents/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <DocumentView data={query.data} />;
}

function DocumentView({ data }: { data: Detail }) {
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const doc = data.document;
  const [shown, setShown] = useState(doc.currentRevision);
  const [revising, setRevising] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const rev = data.revisions.find((r) => r.revision === shown) ?? data.revisions[0];
  const kind = previewKind(rev?.mimeType ?? null);
  const url = rev ? fileUrl(doc.id, rev.revision) : '';

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['documents'] });
  const shareLink = async () => {
    const { token } = await api<{ token: string }>(`/api/documents/${doc.id}/request-approval`, { method: 'POST' });
    await refresh();
    return `${window.location.origin}/d/${token}`;
  };
  const sendForApproval = async () => {
    const win = window.open('', '_blank');
    try {
      const link = await shareLink();
      const text = t.approvalText(workspace?.legalName || workspace?.name || '', doc.title, revLabel(doc.currentRevision), link);
      const target = `https://wa.me/${data.clientPhone ? data.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
      if (win) win.location.href = target;
      else window.location.href = target;
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };

  return (
    <>
      <Link to={doc.dealId ? `/app/pipeline/${doc.dealId}` : doc.leadId ? `/app/leads/${doc.leadId}` : '/app/documents'} className="back-link">
        {data.dealName ?? data.leadName ?? t.title}
      </Link>
      <PageHeader
        title={doc.title}
        description={
          <span className="lead-head-meta">
            <span>{`${t.categories[doc.category]} · ${revLabel(doc.currentRevision)}`}</span>
            <Lozenge appearance={statusAppearance[doc.status] ?? 'default'}>{t.status[doc.status]}</Lozenge>
          </span>
        }
      />
      <div className="quick-actions">
        {rev && (
          <>
            <a className="doc-action" href={url} target="_blank" rel="noopener noreferrer">{t.open}</a>
            <a className="doc-action" href={fileUrl(doc.id, rev.revision, true)}>{t.download}</a>
          </>
        )}
        {can('documents.edit') && doc.status !== 'approved' && <Button appearance="primary" onClick={() => void sendForApproval()}>{t.requestApproval}</Button>}
        {can('documents.edit') && doc.shared && (
          <Button
            appearance="subtle"
            onClick={async () => {
              await navigator.clipboard.writeText(await shareLink());
              setCopied(true);
            }}
          >
            {copied ? t.linkCopied : t.copyLink}
          </Button>
        )}
        {can('documents.edit') && <Button onClick={() => setRevising(true)}>{t.newRevision}</Button>}
      </div>
      <ErrorNotice error={error} />
      {doc.clientResponseAt && (
        <SectionMessage appearance={doc.status === 'approved' ? 'success' : 'warning'} title={doc.status === 'approved' ? t.approvedBy : t.changesBy}>
          <p>{t.clientResponse(doc.clientResponseBy ?? '', formatDateTime(doc.clientResponseAt))}</p>
          {doc.clientResponseNote && <p className="prewrap-inline">{doc.clientResponseNote}</p>}
        </SectionMessage>
      )}
      <div className="doc-layout">
        <Panel className="doc-preview-panel">
          {kind === 'pdf' && (
          <>
            <iframe className="doc-preview" src={url} title={doc.title} />
            <p className="doc-preview-phone muted">{t.pdfOnPhone}</p>
          </>
        )}
          {kind === 'image' && <img className="doc-preview-image" src={url} alt={doc.title} />}
          {kind === 'video' && <video className="doc-preview-image" src={url} controls playsInline />}
          {!kind && <p className="muted">{t.noPreview}</p>}
        </Panel>
        <div className="stack">
          <Panel title={t.revisions}>
            <ul className="followups">
              {data.revisions.map((r) => (
                <li key={r.id} className="followup">
                  <button type="button" className={`followup-main library-row${r.revision === shown ? ' is-current' : ''}`} onClick={() => setShown(r.revision)}>
                    <span className="followup-name">{`${revLabel(r.revision)}${r.revision === doc.currentRevision ? ` · ${t.current}` : ''}`}</span>
                    <span className="followup-when">{[formatDateTime(r.createdAt), r.uploadedByName ? t.uploadedBy(r.uploadedByName) : null, formatSize(r.sizeBytes)].filter(Boolean).join(' · ')}</span>
                    {r.note && <span className="followup-when">{r.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          {doc.notes && (
            <Panel title={t.notes}>
              <p className="prewrap-inline">{doc.notes}</p>
            </Panel>
          )}
          <div className="danger-row">
            {can('documents.edit') && <Button appearance="subtle" onClick={() => setEditing(true)}>{t.edit}</Button>}
            {can('documents.delete') && (
              <Button
                appearance={confirmDelete ? 'danger' : 'subtle'}
                onClick={async () => {
                  if (!confirmDelete) return setConfirmDelete(true);
                  await api(`/api/documents/${doc.id}`, { method: 'DELETE' });
                  await refresh();
                  navigate('/app/documents', { replace: true });
                }}
              >
                {confirmDelete ? t.deleteConfirm : labels.common.delete}
              </Button>
            )}
          </div>
        </div>
      </div>
      {revising && <RevisionModal docId={doc.id} onClose={() => setRevising(false)} onDone={(n) => setShown(n)} />}
      {editing && <EditModal data={data} onClose={() => setEditing(false)} />}
    </>
  );
}

function RevisionModal({ docId, onClose, onDone }: { docId: string; onClose: () => void; onDone: (rev: number) => void }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.newRevision}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <input ref={input} type="file" className="visually-hidden" onChange={(e) => setFile(e.currentTarget.files?.[0] ?? null)} />
          <div className="doc-pick">
            <Button onClick={() => input.current?.click()}>{t.chooseFile}</Button>
            <span className="muted">{file ? `${file.name} · ${formatSize(file.size)}` : t.fileHint}</span>
          </div>
          <TextAreaField id="rev-note" label={t.revisionNote} value={note} onChange={setNote} hint={t.revisionNoteHint} />
          {progress !== null && <p className="muted" role="status">{t.uploading(progress)}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isDisabled={!file}
          isLoading={progress !== null}
          onClick={async () => {
            if (!file) return;
            setProgress(0);
            try {
              const res = await uploadForm<{ revision: number }>(`/api/documents/${docId}/revisions`, { note }, file, setProgress);
              await queryClient.invalidateQueries({ queryKey: ['documents'] });
              onDone(res.revision);
              onClose();
            } catch (e) {
              setError(e as Error);
              setProgress(null);
            }
          }}
        >
          {t.upload}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function EditModal({ data, onClose }: { data: Detail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const doc = data.document;
  const [v, setV] = useState({ title: doc.title, category: doc.category, notes: doc.notes ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.edit}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="de-title" label={t.docTitle} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <SelectField id="de-cat" label={t.category} options={categoryOptions} value={v.category} onChange={(category) => setV({ ...v, category: category ?? 'other' })} />
          <TextAreaField id="de-notes" label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          onClick={async () => {
            try {
              await api(`/api/documents/${doc.id}`, { method: 'PATCH', json: { ...v, leadId: doc.leadId, dealId: doc.dealId } });
              await queryClient.invalidateQueries({ queryKey: ['documents'] });
              onClose();
            } catch (e) {
              if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
              setError(e as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
