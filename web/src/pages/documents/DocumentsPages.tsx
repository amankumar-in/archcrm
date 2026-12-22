import { DxfPreview } from '../../components/DxfPreview';
import { SignButton, SignPanel } from './SignPanel';
import { LinkedTo, linkedName } from '../../components/LinkedTo';
import type { ReactNode } from 'react';
import Button, { IconButton } from '@atlaskit/button/new';
import StarFilledIcon from '@atlaskit/icon/core/star-starred';
import StarUnstarredIcon from '@atlaskit/icon/core/star-unstarred';
import { ViewPicker } from '../../components/ViewPicker';
import { mediaSrc } from '../../components/media/Gallery';
import { toast } from '../../components/Toast';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Select, { AsyncSelect } from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import {
  acceptTypes,
  documentCategories,
  guessCategory,
  MAX_UPLOAD,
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
import { useIsMobile } from '../../shell/use-is-mobile';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';

const t = labels.documents;
const categoryOptions = documentCategories.map((key) => ({ key, label: t.categories[key] ?? key }));

export function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [uploading, setUploading] = useState(params.get('upload') === '1');
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  // Drive's left-hand places as views: documents, starred, every file in the firm, storage, and the bin.
  const view = params.get('view') ?? 'all';
  const docView = view === 'starred' || view === 'bin' ? view : 'all';
  const query = useQuery({
    queryKey: ['documents', 'list', category, status, params.get('q') ?? '', docView],
    queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?${new URLSearchParams(Object.fromEntries(Object.entries({ category, status, q: params.get('q') ?? '', view: docView }).filter(([, v]) => v))).toString()}`),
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
  const isMobile = useIsMobile();
  const statusOptions = [{ label: t.allStatuses, value: '' }, ...Object.entries(t.status).map(([value, label]) => ({ label, value }))];
  const picker = <ViewPicker label={t.title} views={Object.entries(t.views).map(([key, label]) => ({ key, label }))} active={view} onChange={(k) => set('view', k === 'all' ? '' : k)} />;

  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.files }]} title={t.title} actions={can('documents.create') && <Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button>} />
      <div className="list-panel">
        {isMobile && (
        <form
          className="toolbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            set('q', search.trim());
          }}
        >
          <div className="toolbar-search">
            <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} />
          </div>
          <div className="toolbar-select">
            <Select spacing="compact" aria-label={t.category} options={typeOptions} value={typeOptions.find((o) => o.value === category)} onChange={(o) => set('category', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
          </div>
          <div className="toolbar-select">
            <Select spacing="compact" aria-label={t.allStatuses} options={statusOptions} value={statusOptions.find((o) => o.value === status)} onChange={(o) => set('status', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
          </div>
        </form>
        )}
        <ErrorNotice error={query.error} />
        {query.isPending && !query.data ? (
          <Loading />
        ) : isMobile && docs.length === 0 ? (
          <EmptyState header={t.empty} description={t.emptyBody} primaryAction={can('documents.create') ? <Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button> : undefined} />
        ) : isMobile ? (
          <DocumentList docs={docs} showClient />
        ) : view === 'files' || view === 'storage' ? (
          <AllFiles view={view} q={params.get('q') ?? ''} picker={picker} />
        ) : (
          <DocumentTable docs={docs} bin={view === 'bin'} empty={<EmptyState header={view === 'bin' ? t.binEmpty : t.empty} description={view === 'bin' ? t.binEmptyBody : t.emptyBody} />} toolbar={<>
          {picker}
          <div className="toolbar-search">
            <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} />
          </div>
          <div className="toolbar-select">
            <Select spacing="compact" aria-label={t.category} options={typeOptions} value={typeOptions.find((o) => o.value === category)} onChange={(o) => set('category', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
          </div>
          <div className="toolbar-select">
            <Select spacing="compact" aria-label={t.allStatuses} options={statusOptions} value={statusOptions.find((o) => o.value === status)} onChange={(o) => set('status', o?.value ?? '')} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
          </div>
          </>} />
        )}
      </div>
      {uploading && <UploadModal onClose={() => setUploading(false)} />}
    </>
  );
}

function DocumentTable({ docs, empty, toolbar, bin }: { docs: DocumentRow[]; empty: ReactNode; toolbar: ReactNode; bin?: boolean }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const cats = Object.values(t.categories).map((v) => ({ value: v, label: v }));
  const stats = Object.values(t.status).map((v) => ({ value: v, label: v }));
  return (
    <DataTable
      id="documents"
      noun={t.count}
      rows={docs}
      rowKey={(d) => d.id}
      rowHref={(d) => `/app/documents/${d.id}`}
      exportName="documents"
      empty={empty}
      toolbar={toolbar}
      columns={[
        {
          key: 'name',
          label: t.colName,
          fixed: true,
          value: (d) => d.title,
          render: (d) => (
            <span className="cell-person">
              {!bin && (
                <IconButton
                  appearance="subtle"
                  spacing="compact"
                  icon={d.starred ? StarFilledIcon : StarUnstarredIcon}
                  label={d.starred ? t.unstar : t.star}
                  isSelected={Boolean(d.starred)}
                  onClick={async (e) => {
                    e.stopPropagation();
                    await api(`/api/documents/${d.id}`, { method: 'PATCH', json: { starred: !d.starred } });
                    await queryClient.invalidateQueries({ queryKey: ['documents'] });
                  }}
                />
              )}
              <span className="doc-badge doc-badge-sm" aria-hidden="true">{(d.fileName?.split('.').pop() ?? '').slice(0, 4).toUpperCase()}</span>
              <Link to={`/app/documents/${d.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{d.title}</Link>
            </span>
          ),
        },
        { key: 'type', label: t.category, value: (d) => t.categories[d.category] ?? d.category, filter: cats, render: (d) => t.categories[d.category] },
        { key: 'version', label: t.colVersion, value: (d) => d.currentRevision, render: (d) => d.revisionLabel ?? (d.sharedRevision !== null && d.currentRevision > d.sharedRevision ? `${revLabel(d.sharedRevision)} · ${t.draftAfter(revLabel(d.currentRevision))}` : revLabel(d.currentRevision)) },
        { key: 'client', label: labels.linked.col, value: (d) => linkedName(d), filter: [...new Set(docs.map((r) => linkedName(r)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (d) => <LinkedTo record={d} /> },
        { key: 'size', label: t.colSize, align: 'end', value: (d) => d.sizeBytes, filter: 'number', render: (d) => formatSize(d.sizeBytes) },
        { key: 'updated', label: t.colUpdated, value: (d) => d.updatedAt, filter: 'date', render: (d) => formatDate(d.updatedAt) },
        { key: 'status', label: labels.leads.status, value: (d) => t.status[d.status] ?? d.status, filter: stats, render: (d) => <Lozenge appearance={statusAppearance[d.status] ?? 'default'}>{t.status[d.status]}</Lozenge> },
      ]}
      rowActions={
        bin && can('documents.delete')
          ? (d) => (
              <span className="quick-actions">
                <Button
                  spacing="compact"
                  onClick={async () => {
                    await api(`/api/documents/${d.id}/restore`, { method: 'POST' });
                    toast(t.restored);
                    await queryClient.invalidateQueries({ queryKey: ['documents'] });
                  }}
                >
                  {t.restore}
                </Button>
                <Button
                  spacing="compact"
                  appearance="subtle"
                  onClick={async () => {
                    await api(`/api/documents/${d.id}`, { method: 'DELETE' });
                    toast(t.deletedForever);
                    await queryClient.invalidateQueries({ queryKey: ['documents'] });
                  }}
                >
                  {t.deleteForever}
                </Button>
              </span>
            )
          : undefined
      }
      bulk={
        can('documents.delete')
          ? [
              {
                label: labels.common.delete,
                confirm: t.bulkDeleteTitle,
                run: async (list: DocumentRow[]) => {
                  for (const d of list) await api(`/api/documents/${d.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['documents'] });
                },
              },
            ]
          : []
      }
    />
  );
}

interface FileItem {
  id: string;
  source: 'document' | 'quote' | 'bill' | 'expense' | 'visit' | 'photo';
  name: string;
  mime: string | null;
  size: number | null;
  at: string;
  recordLabel: string | null;
  link: string;
  url: string;
}

/** Every file in the firm (documents, quote files, vendor bills, receipts, site and project photos) with the record
 *  it belongs to, or the storage view with the largest files first. */
function AllFiles({ view, q, picker }: { view: 'files' | 'storage'; q: string; picker: ReactNode }) {
  const files = useQuery({ queryKey: ['files', q], enabled: view === 'files', queryFn: () => api<{ files: FileItem[] }>(`/api/files${q ? `?q=${encodeURIComponent(q)}` : ''}`) });
  const storage = useQuery({ queryKey: ['files-storage'], enabled: view === 'storage', queryFn: () => api<{ totalBytes: number; bySource: Array<{ source: string; bytes: number }>; largest: FileItem[] }>('/api/files/storage') });
  const rows = view === 'files' ? (files.data?.files ?? []) : (storage.data?.largest ?? []);
  const kinds = Object.values(t.sources).map((label) => ({ value: label, label }));
  return (
    <>
      {view === 'storage' && storage.data && (
        <p className="muted">{t.storageUsed(formatSize(storage.data.totalBytes), storage.data.bySource.map((x) => `${t.sources[x.source] ?? x.source} ${formatSize(x.bytes)}`).join(' · '))}</p>
      )}
      <ErrorNotice error={files.error ?? storage.error} />
      <DataTable
        id={view === 'files' ? 'all-files' : 'storage'}
        noun={t.fileCount}
        rows={rows}
        rowKey={(f) => f.id}
        rowHref={(f) => f.link}
        exportName={view === 'files' ? 'files' : 'storage'}
        toolbar={picker}
        empty={<EmptyState header={t.noFiles} />}
        columns={[
          {
            key: 'name',
            label: t.colName,
            fixed: true,
            value: (f) => f.name,
            render: (f) => (
              <a href={mediaSrc(f.url)} target="_blank" rel="noopener noreferrer" className="strong" onClick={(e) => e.stopPropagation()}>
                {f.name}
              </a>
            ),
          },
          { key: 'source', label: t.colSource, value: (f) => t.sources[f.source], filter: kinds, render: (f) => t.sources[f.source] },
          { key: 'record', label: t.colRecord, value: (f) => f.recordLabel, render: (f) => (f.recordLabel ? <Link to={f.link} onClick={(e) => e.stopPropagation()}>{f.recordLabel}</Link> : '—') },
          { key: 'size', label: t.colSize, align: 'end', value: (f) => f.size, filter: 'number', render: (f) => formatSize(f.size) },
          { key: 'at', label: t.colUpdated, value: (f) => f.at, filter: 'date', render: (f) => formatDate(f.at) },
        ]}
      />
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
                {[t.categories[d.category], d.sharedRevision !== null && d.currentRevision > d.sharedRevision ? `${revLabel(d.sharedRevision)} · ${t.draftAfter(revLabel(d.currentRevision))}` : revLabel(d.currentRevision), showClient ? (d.dealName ?? d.leadName) : null, formatSize(d.sizeBytes), formatDate(d.updatedAt)].filter(Boolean).join(' · ')}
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
export function RecordDocuments({ leadId, dealId, projectId, clientName }: { leadId?: string; dealId?: string; projectId?: string; clientName?: string }) {
  const { can } = useSession();
  const [uploading, setUploading] = useState(false);
  const key = projectId ? `projectId=${projectId}` : leadId ? `leadId=${leadId}` : `dealId=${dealId}`;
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
      {uploading && <UploadModal leadId={leadId} dealId={dealId} projectId={projectId} clientName={clientName} onClose={() => setUploading(false)} />}
    </div>
  );
}

export function UploadModal({ leadId, dealId, projectId, clientName, category, onClose }: { leadId?: string; dealId?: string; projectId?: string; clientName?: string; category?: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [v, setV] = useState({ title: '', category: category ?? 'drawing', notes: '', leadId: leadId ?? null, leadLabel: clientName ?? null, titleTouched: false });
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    if (!file) {
      setErrors({ file: t.fileHint });
      return;
    }
    if (file.size > MAX_UPLOAD) {
      setErrors({ file: t.tooLarge(formatSize(file.size)) });
      return;
    }
    setError(null);
    setProgress(0);
    try {
      const res = await uploadForm<{ document: { id: string } }>(
        '/api/documents',
        { title: v.title.trim() || file.name.replace(/\.[^.]+$/, ''), category: v.category, notes: v.notes, leadId: v.leadId, dealId, projectId },
        file,
        setProgress,
      );
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      onClose();
      if (!leadId && !dealId && !projectId) navigate(`/app/documents/${res.document.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
      setProgress(null);
    }
  };

  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false}>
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
              accept={acceptTypes}
              onChange={(e) => {
                const f = e.currentTarget.files?.[0] ?? null;
                setFile(f);
                setError(null);
                setErrors(f && f.size > MAX_UPLOAD ? { file: t.tooLarge(formatSize(f.size)) } : {});
                if (f) setV((x) => ({ ...x, title: x.title || f.name.replace(/\.[^.]+$/, ''), category: x.titleTouched ? x.category : guessCategory(f.name) }));
              }}
            />
            <div className="doc-pick">
              <Button onClick={() => input.current?.click()}>{t.chooseFile}</Button>
              <span className="muted">{file ? `${file.name} · ${formatSize(file.size)}` : t.fileHint}</span>
            </div>
            {errors.file && <p className="field-error">{errors.file}</p>}
          </div>
          <TextField id="doc-title" label={t.docTitle} value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <SelectField id="doc-cat" label={t.category} options={categoryOptions} value={v.category} onChange={(category) => setV({ ...v, category: category ?? 'other', titleTouched: true })} />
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
  const [askSent, setAskSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const rev = data.revisions.find((r) => r.revision === shown) ?? data.revisions[0];
  const kind = previewKind(rev?.mimeType ?? null, rev?.fileName);
  const url = rev ? fileUrl(doc.id, rev.revision) : '';
  const current = revLabel(doc.currentRevision);
  const latest = data.responses[0];
  // A newer revision can be sent even while an older one is waiting for the client.
  const awaitingSend = doc.sharedRevision === null || doc.sharedRevision !== doc.currentRevision;
  const locked = doc.locked;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['documents'] });
  const shareLink = async () => {
    const { token } = await api<{ token: string }>(`/api/documents/${doc.id}/request-approval`, { method: 'POST' });
    return `${window.location.origin}/d/${token}`;
  };
  const sendOnWhatsApp = async () => {
    setError(null);
    if (!data.clientPhone) {
      setError(new Error(t.needsClient));
      return;
    }
    // Open the tab first (phones block pop-ups opened after a wait), always in a new tab so the app stays open.
    const win = window.open('', '_blank');
    try {
      const link = await shareLink();
      const text = t.approvalText(workspace?.legalName || workspace?.name || '', doc.title, current, link);
      const target = `https://wa.me/${data.clientPhone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
      setAskSent(true);
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const copyLink = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(await shareLink());
      setCopied(true);
      if (awaitingSend) setAskSent(true);
    } catch (e) {
      setError(e as Error);
    }
  };
  const markSent = async () => {
    try {
      await api(`/api/documents/${doc.id}/mark-sent`, { method: 'POST' });
      await refresh();
      setAskSent(false);
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <>
      <PageHeader
        crumbs={[
          { label: t.title, to: '/app/documents' },
          ...(data.dealName || data.leadName ? [{ label: (data.dealName ?? data.leadName)!, to: doc.dealId ? `/app/pipeline/${doc.dealId}` : `/app/leads/${doc.leadId}` }] : []),
        ]}
        title={doc.title}
        description={
          <span className="lead-head-meta">
            <span>{`${t.categories[doc.category]} · ${doc.sharedRevision !== null && doc.currentRevision > doc.sharedRevision ? t.draftAfter(current) : current}`}</span>
            <Lozenge appearance={statusAppearance[doc.status] ?? 'default'}>
              {doc.sharedRevision !== null ? `${revLabel(doc.sharedRevision)} · ${t.status[doc.status]}` : t.status[doc.status]}
            </Lozenge>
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
        {can('documents.edit') && awaitingSend && <Button appearance="primary" onClick={() => void sendOnWhatsApp()}>{t.requestApproval}</Button>}
        {can('documents.edit') && doc.status === 'for_approval' && data.clientPhone && (
          <Button
            onClick={async () => {
              const win = window.open('', '_blank');
              try {
                const link = await shareLink();
                const target = `https://wa.me/${(data.clientPhone ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(t.remindText(doc.title, revLabel(doc.sharedRevision ?? doc.currentRevision), link))}`;
                if (win) win.location.href = target;
                else window.open(target, '_blank', 'noopener');
              } catch (e) {
                win?.close();
                setError(e as Error);
              }
            }}
          >
            {t.remind}
          </Button>
        )}
        {can('documents.edit') && (doc.shared || awaitingSend) && data.clientPhone && (
          <Button appearance="subtle" onClick={() => void copyLink()}>{copied ? t.linkCopied : t.copyLink}</Button>
        )}
        {can('documents.edit') && <SignButton docId={doc.id} isPdf={data.revisions.find((r) => r.revision === doc.currentRevision)?.mimeType === 'application/pdf'} />}
        {can('documents.edit') && <Button onClick={() => setRevising(true)}>{t.newRevision}</Button>}
      </div>
      <ErrorNotice error={error} />
      {locked && (
        <SectionMessage
          appearance="error"
          title={t.lockedTitle}
          actions={can('documents.edit') ? [<SectionMessageAction key="unlock" onClick={async () => { await api(`/api/documents/${doc.id}/unlock`, { method: 'POST' }); await refresh(); }}>{t.unlock}</SectionMessageAction>] : []}
        >
          <p>{t.lockedBody(formatDateTime(doc.lockedUntil as string))}</p>
        </SectionMessage>
      )}
      {shown !== doc.currentRevision && (
        <SectionMessage appearance="information">
          <p>{t.oldRevision(revLabel(shown), current)}</p>
        </SectionMessage>
      )}
      {doc.status === 'for_approval' && doc.sharedRevision !== null && (
        <SectionMessage appearance="information">
          <p>{t.sentNotice(revLabel(doc.sharedRevision))}</p>
        </SectionMessage>
      )}
      {doc.status === 'draft' && doc.sharedRevision !== null && (
        <SectionMessage appearance="information">
          <p>{t.draftNotice(current, revLabel(doc.sharedRevision))}</p>
        </SectionMessage>
      )}
      {/* Only the answer on the revision now with the client shows as a banner; older answers live in History (PandaDoc, Procore). */}
      {latest && latest.revision === (doc.sharedRevision ?? doc.currentRevision) && (
        <SectionMessage appearance={latest.decision === 'approved' ? 'success' : 'warning'}>
          <p>
            {latest.decision === 'approved'
              ? t.revApproved(revLabel(latest.revision), latest.name, formatDateTime(latest.createdAt))
              : t.revChanges(revLabel(latest.revision), latest.name, formatDateTime(latest.createdAt))}
          </p>
          {latest.note && <p className="prewrap-inline">{latest.note}</p>}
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
          {kind === 'dxf' && <DxfPreview key={url} url={url} />}
          {kind === 'dwg' && <p className="muted">{t.dwgNoPreview}</p>}
          {!kind && <p className="muted">{t.noPreview}</p>}
        </Panel>
        <div className="stack">
          <Panel title={t.revisions}>
            <ul className="followups">
              {data.revisions.map((r) => (
                <li key={r.id} className="followup">
                  <button type="button" className={`followup-main library-row${r.revision === shown ? ' is-current' : ''}`} onClick={() => setShown(r.revision)}>
                    <span className="followup-name">{`${r.label ?? revLabel(r.revision)}${r.revision === doc.currentRevision ? ` · ${t.current}` : ''}`}</span>
                    <span className="followup-when">{[formatDateTime(r.createdAt), r.uploadedByName ? t.uploadedBy(r.uploadedByName) : null, formatSize(r.sizeBytes)].filter(Boolean).join(' · ')}</span>
                    {r.note && <span className="followup-when">{r.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          <SignPanel docId={doc.id} />
          {data.responses.length > 0 && (
            <Panel title={t.history}>
              <ul className="followups">
                {data.responses.map((r) => (
                  <li key={r.id} className="followup">
                    <div className="followup-main">
                      <span className="followup-name">{`${revLabel(r.revision)} · ${r.decision === 'approved' ? t.status.approved : t.status.changes_requested}`}</span>
                      <span className="followup-when">{`${r.name} · ${formatDateTime(r.createdAt)}`}</span>
                      {r.note && <span className="followup-when prewrap-inline">{r.note}</span>}
                      {r.verifiedBy === 'phone_digits' && <span className="followup-when">{t.verifiedDigits}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {doc.notes && (
            <Panel title={t.notes}>
              <p className="prewrap-inline">{doc.notes}</p>
            </Panel>
          )}
          <div className="danger-row event-extra-actions">
            {can('documents.edit') && <Button appearance="subtle" onClick={() => setEditing(true)}>{t.edit}</Button>}
            {can('documents.delete') && !confirmDelete && <Button appearance="subtle" onClick={() => setConfirmDelete(true)}>{labels.common.delete}</Button>}
          </div>
          {confirmDelete && (
            <SectionMessage appearance="error" title={t.deleteConfirm}>
              <div className="quick-actions">
                <Button
                  appearance="danger"
                  onClick={async () => {
                    await api(`/api/documents/${doc.id}`, { method: 'DELETE' });
                    await refresh();
                    navigate('/app/documents', { replace: true });
                  }}
                >
                  {t.deleteYes}
                </Button>
                <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
              </div>
            </SectionMessage>
          )}
        </div>
      </div>
      {revising && <RevisionModal docId={doc.id} onClose={() => setRevising(false)} onDone={(n) => setShown(n)} />}
      {editing && <EditModal data={data} onClose={() => setEditing(false)} />}
      {askSent && (
        <ModalDialog onClose={() => setAskSent(false)} width="small">
          <ModalHeader>
            <ModalTitle>{t.didYouSend}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.didYouSendBody(current)}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setAskSent(false)}>{t.notYet}</Button>
            <Button appearance="primary" onClick={() => void markSent()}>{t.markSent}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

function RevisionModal({ docId, onClose, onDone }: { docId: string; onClose: () => void; onDone: (rev: number) => void }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [label, setLabel] = useState('');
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
          <input ref={input} type="file" accept={acceptTypes} className="visually-hidden" onChange={(e) => { setError(null); setFile(e.currentTarget.files?.[0] ?? null); }} />
          <div className="doc-pick">
            <Button onClick={() => input.current?.click()}>{t.chooseFile}</Button>
            <span className="muted">{file ? `${file.name} · ${formatSize(file.size)}` : t.fileHint}</span>
          </div>
          <TextField id="rev-label" label={t.revisionLabel} value={label} onChange={setLabel} hint={t.revisionLabelHint} />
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
            if (file.size > MAX_UPLOAD) {
              setError(new Error(t.tooLarge(formatSize(file.size))));
              return;
            }
            setProgress(0);
            try {
              const res = await uploadForm<{ revision: number }>(`/api/documents/${docId}/revisions`, label.trim() ? { label: label.trim(), note } : { note }, file, setProgress);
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
  const [v, setV] = useState({ title: doc.title, category: doc.category, notes: doc.notes ?? '', leadId: doc.leadId, leadLabel: data.leadName });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{t.edit}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="de-title" label={t.docTitle} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <SelectField id="de-cat" label={t.category} options={categoryOptions} value={v.category} onChange={(category) => setV({ ...v, category: category ?? 'other' })} />
          {!doc.dealId && (
            <div className="field">
              <label htmlFor="de-client" className="field-legend">{t.client}</label>
              <AsyncSelect
                inputId="de-client"
                cacheOptions
                defaultOptions
                isClearable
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
          <TextAreaField id="de-notes" label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          onClick={async () => {
            try {
              await api(`/api/documents/${doc.id}`, { method: 'PATCH', json: { title: v.title, category: v.category, notes: v.notes, leadId: v.leadId, dealId: doc.dealId } });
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
