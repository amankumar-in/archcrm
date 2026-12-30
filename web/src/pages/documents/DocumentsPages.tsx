import { MoreActions } from '../../components/Record';
import { AskCheck, ReviewNotice, heldBack } from './ReviewPanel';
import { ListSearch } from '../../components/ListSearch';
import { FilePick } from '../../components/FilePick';
import { AddIcon, ShowMoreHorizontalIcon } from '../../ui/icons';
import { DayPick } from '../../components/DayPick';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { DxfPreview } from '../../components/DxfPreview';
import { SignButton, SignPanel } from './SignPanel';
import { MarkupViewer, useAllMarkups, useMarkups } from './Markup';
import { ContractEditModal, ContractModal } from './Contracts';
import { clientIds, searchClients, type ClientOption } from './client-search';
import { LinkedTo, linkedName } from '../../components/LinkedTo';
import type { ReactNode } from 'react';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import { StarStarredIcon as StarFilledIcon } from '../../ui/icons';
import { StarUnstarredIcon } from '../../ui/icons';
import { FolderClosedIcon } from '../../ui/icons';
import { AddIcon as FolderAddIcon } from '../../ui/icons';
import { ViewPicker } from '../../components/ViewPicker';
import { mediaSrc } from '../../components/media/Gallery';
import { toast } from '../../components/Toast';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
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
import { formatDate, formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import { DataTable } from '../../components/DataTable';
import { TextSelect } from '../../components/TextSelect';
import { useSession } from '../../session/SessionProvider';

const t = labels.documents;
const indiaToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const categoryOptions = documentCategories.map((key) => ({ key, label: t.categories[key] ?? key }));

export function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [uploading, setUploading] = useState(params.get('upload') === '1');
  const [contracting, setContracting] = useState(false);
  const category = params.get('category') ?? '';
  const status = params.get('status') ?? '';
  // Drive's left-hand places as views: documents, starred, every file in the firm, storage, and the bin.
  const view = params.get('view') ?? 'all';
  const docView = view === 'starred' || view === 'bin' ? view : 'all';
  // Folders apply to the documents view (Drive's My Drive); starred and the bin list across folders.
  const folderId = docView === 'all' ? (params.get('folder') ?? '') : '';
  const folderParam = docView === 'all' ? folderId || 'root' : '';
  const query = useQuery({
    queryKey: ['documents', 'list', category, status, params.get('q') ?? '', docView, folderParam],
    queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?${new URLSearchParams(Object.fromEntries(Object.entries({ category, status, q: params.get('q') ?? '', view: docView, folder: folderParam }).filter(([, v]) => v))).toString()}`),
    placeholderData: keepPreviousData,
  });
  const [moving, setMoving] = useState<DocumentRow[] | null>(null);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  // The list narrows as you type: someone looking for a drawing does not think to press Enter.
  useEffect(() => {
    if (search.trim() === (params.get('q') ?? '')) return undefined;
    const timer = setTimeout(() => set('q', search.trim()), 250);
    return () => clearTimeout(timer);
  });
  const docs = query.data?.documents ?? [];
  const typeOptions = [{ label: t.allTypes, key: '' }, ...categoryOptions.map((c) => ({ label: c.label, key: c.key as string }))];
  const isMobile = useIsMobile();
  const statusOptions = [{ label: t.allStatuses, key: '' }, ...Object.entries(t.status).map(([key, label]) => ({ label, key }))];
  const picker = <ViewPicker label={t.title} views={Object.entries(t.views).map(([key, label]) => ({ key, label }))} active={view} onChange={(k) => set('view', k === 'all' ? '' : k)} />;

  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.files }]} title={t.title} actions={can('documents.create') && <span className="quick-actions">{isMobile ? <MoreActions label={labels.invoices.more} items={[{ label: labels.contracts.create, onClick: () => setContracting(true) }]} /> : <Button onClick={() => setContracting(true)}>{labels.contracts.create}</Button>}<Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button></span>} />
      {docView === 'all' && view !== 'files' && view !== 'storage' && !params.get('q') && <FolderBar folderId={folderId} onOpen={(id) => set('folder', id)} />}
      <div className="list-panel">
        <ErrorNotice error={query.error} />
        {query.isPending && !query.data ? (
          <Loading />
        ) : !isMobile && (view === 'files' || view === 'storage') ? (
          <AllFiles view={view} q={params.get('q') ?? ''} picker={picker} />
        ) : (
          <DocumentTable docs={docs} bin={view === 'bin'} onMove={setMoving} empty={<EmptyState header={view === 'bin' ? t.binEmpty : t.empty} description={view === 'bin' ? t.binEmptyBody : t.emptyBody} primaryAction={view !== 'bin' && can('documents.create') ? <Button appearance="primary" onClick={() => setUploading(true)}>{t.upload}</Button> : undefined} />} phone={{
            search: { value: search, onChange: (v) => { setSearch(v); set('q', v.trim()); }, placeholder: t.search },
            chips: [
              ...(category ? [{ key: 'category', label: `${t.category}: ${typeOptions.find((o) => o.key === category)?.label ?? category}`, onRemove: () => set('category', '') }] : []),
              ...(status ? [{ key: 'state', label: `${labels.leads.status}: ${t.status[status] ?? status}`, onRemove: () => set('status', '') }] : []),
            ],
            list: (shown) => <DocumentList docs={shown} showClient />,
          }} toolbar={<>
          {picker}
          <ListSearch aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          <TextSelect label={t.category} options={typeOptions} value={category} onChange={(v) => set('category', v)} />
          <TextSelect label={t.allStatuses} options={statusOptions} value={status} onChange={(v) => set('status', v)} />
          </>} />
        )}
      </div>
      {contracting && <ContractModal onClose={() => setContracting(false)} />}
      {uploading && <UploadModal folderId={folderId || undefined} onClose={() => setUploading(false)} />}
      {moving && <MoveModal docs={moving} onClose={() => setMoving(null)} />}
    </>
  );
}

interface Folder { id: string; name: string; parentId: string | null; files: number }
const useFolders = () => useQuery({ queryKey: ['document-folders'], queryFn: () => api<{ folders: Folder[] }>('/api/document-folders') });
/** "Drawings / Kitchen" for each folder, for pickers. */
const folderPaths = (folders: Folder[]) => {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path = (f: Folder): string => (f.parentId && byId.get(f.parentId) ? `${path(byId.get(f.parentId)!)} / ${f.name}` : f.name);
  return folders.map((f) => ({ key: f.id, label: path(f) })).sort((a, b) => a.label.localeCompare(b.label));
};

/** Where you are (All documents / Drawings / Kitchen), the folders here, and New folder (Google Drive). */
function FolderBar({ folderId, onOpen }: { folderId: string; onOpen: (id: string) => void }) {
  const f = t.folders;
  const { can } = useSession();
  const queryClient = useQueryClient();
  const folders = useFolders().data?.folders ?? [];
  const here = folders.find((x) => x.id === folderId) ?? null;
  const trail: Folder[] = [];
  for (let x = here; x; x = folders.find((y) => y.id === x!.parentId) ?? null) trail.unshift(x);
  const children = folders.filter((x) => (x.parentId ?? '') === folderId);
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['document-folders'] }), queryClient.invalidateQueries({ queryKey: ['documents'] })]);
  const run = async (fn: () => Promise<unknown>, done: () => void) => {
    setError(null);
    try {
      await fn();
      await refresh();
      done();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <div className="folder-bar">
      {trail.length > 0 && (
        <div className="folder-trail">
          <nav aria-label={f.folder} className="folder-crumbs">
            <button type="button" className="folder-crumb" onClick={() => onOpen('')}>{f.all}</button>
            {trail.map((x, i) => (
              <span key={x.id} className="folder-crumb-wrap">
                <span className="folder-sep" aria-hidden="true">›</span>
                <button type="button" className={i === trail.length - 1 ? 'folder-crumb is-here' : 'folder-crumb'} aria-current={i === trail.length - 1 ? 'page' : undefined} onClick={() => onOpen(x.id)}>{x.name}</button>
              </span>
            ))}
          </nav>
          <span className="quick-actions">
            {here && can('documents.edit') && <Button spacing="compact" onClick={() => { setName(here.name); setNaming('rename'); }}>{f.rename}</Button>}
            {here && can('documents.delete') && <Button spacing="compact" appearance="subtle" onClick={() => setRemoving(true)}>{f.remove}</Button>}
          </span>
        </div>
      )}
      {(children.length > 0 || can('documents.create')) && (
        <ul className="folder-tiles">
          {children.map((x) => (
            <li key={x.id}>
              <button type="button" className="folder-tile" onClick={() => onOpen(x.id)}>
                <FolderClosedIcon label="" color="currentColor" />
                <span className="folder-tile-name">{x.name}</span>
                <span className="folder-tile-count">{f.files(x.files)}</span>
              </button>
            </li>
          ))}
          {can('documents.create') && <li className="folder-new"><Button spacing="compact" iconBefore={FolderAddIcon} onClick={() => { setName(''); setNaming('new'); }}>{f.newFolder}</Button></li>}
        </ul>
      )}
      {naming && (
        <ModalDialog onClose={() => setNaming(null)} width="small">
          <ModalHeader>
            <ModalTitle>{naming === 'new' ? f.newFolder : f.renameTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <ErrorNotice error={error} />
            <form id="folder-form" onSubmit={(e) => { e.preventDefault(); void run(() => (naming === 'new' ? api('/api/document-folders', { method: 'POST', json: { name, parentId: folderId || null } }) : api(`/api/document-folders/${folderId}`, { method: 'PATCH', json: { name } })), () => { if (naming === 'new') toast(f.created); setNaming(null); }); }}>
              <TextField id="folder-name" required label={f.name} value={name} onChange={setName} />
            </form>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setNaming(null)}>{labels.common.cancel}</Button>
            <Button type="submit" form="folder-form" appearance="primary" isDisabled={!name.trim()}>{naming === 'new' ? f.create : f.save}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {removing && here && (
        <ModalDialog onClose={() => setRemoving(false)} width="small">
          <ModalHeader>
            <ModalTitle>{f.removeTitle(here.name)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <ErrorNotice error={error} />
            <p>{f.removeBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setRemoving(false)}>{labels.common.cancel}</Button>
            <Button appearance="danger" onClick={() => void run(() => api(`/api/document-folders/${here.id}`, { method: 'DELETE' }), () => { setRemoving(false); onOpen(here.parentId ?? ''); })}>{f.remove}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </div>
  );
}

/** Move documents to a folder (Drive's Move to). */
function MoveModal({ docs, onClose }: { docs: DocumentRow[]; onClose: () => void }) {
  const f = t.folders;
  const queryClient = useQueryClient();
  const options = [{ key: '', label: f.top }, ...folderPaths(useFolders().data?.folders ?? [])];
  const [target, setTarget] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{f.moveTitle(docs.length)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <SelectField id="move-folder" label={f.folder} options={options} value={target} onChange={(v) => setTarget(v ?? '')} />
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          onClick={async () => {
            setError(null);
            try {
              const r = await api<{ moved: number }>('/api/documents/move', { method: 'POST', json: { ids: docs.map((d) => d.id), folderId: target || null } });
              toast(f.moved(r.moved));
              await Promise.all([...['documents', 'contact', 'lead', 'deal', 'project'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })), queryClient.invalidateQueries({ queryKey: ['document-folders'] })]);
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {f.move}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function DocumentTable({ docs, empty, toolbar, bin, onMove, phone }: { docs: DocumentRow[]; empty: ReactNode; toolbar: ReactNode; bin?: boolean; onMove?: (list: DocumentRow[]) => void; phone?: Parameters<typeof DataTable<DocumentRow>>[0]['phone'] }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  // On a computer the two lists beside the search box choose type and status; on a phone Filter does.
  const isMobile = useIsMobile();
  const cats = Object.values(t.categories).map((v) => ({ value: v, label: v }));
  const stats = Object.values(t.status).map((v) => ({ value: v, label: v }));
  return (
    <DataTable
      id="documents"
      ownViews
      noun={t.count}
      rows={docs}
      rowKey={(d) => d.id}
      rowHref={(d) => `/app/documents/${d.id}`}
      exportName="documents"
      phone={phone}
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
              {/\.(png|jpe?g|webp|gif)$/i.test(d.fileName ?? '') ? (
                <img className="doc-thumb" src={mediaSrc(`/api/documents/${d.id}/revisions/${d.currentRevision}/file`)} alt="" loading="lazy" />
              ) : (
                <span className="doc-badge doc-badge-sm" aria-hidden="true">{(d.fileName?.split('.').pop() ?? '').slice(0, 4).toUpperCase()}</span>
              )}
              <Link to={`/app/documents/${d.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{d.title}</Link>
            </span>
          ),
        },
        { key: 'type', label: t.category, value: (d) => t.categories[d.category] ?? d.category, filter: isMobile ? cats : undefined, render: (d) => t.categories[d.category] },
        { key: 'version', label: t.colVersion, value: (d) => d.currentRevision, render: (d) => ((d.revisionLabel && !/^R\d+$/.test(d.revisionLabel) ? d.revisionLabel : null) ?? (d.sharedRevision !== null && d.currentRevision > d.sharedRevision ? `${revLabel(d.sharedRevision)} · ${t.draftAfter(revLabel(d.currentRevision))}` : revLabel(d.currentRevision))) },
        { key: 'client', label: labels.linked.col, value: (d) => linkedName(d), filter: [...new Set(docs.map((r) => linkedName(r)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (d) => <LinkedTo record={d} /> },
        { key: 'size', label: t.colSize, align: 'end', hidden: true, value: (d) => d.sizeBytes, filter: 'number', render: (d) => formatSize(d.sizeBytes) },
        { key: 'updated', label: t.colUpdated, value: (d) => d.updatedAt, filter: 'date', render: (d) => formatDate(d.updatedAt) },
        { key: 'status', label: labels.leads.status, value: (d) => t.status[d.status] ?? d.status, filter: isMobile ? stats : undefined, render: (d) => <Lozenge appearance={statusAppearance[d.status] ?? 'default'}>{t.status[d.status]}</Lozenge> },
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
      bulk={[
        ...(!bin && onMove && can('documents.edit') ? [{ label: t.folders.move, run: async (list: DocumentRow[]) => onMove(list) }] : []),
        ...(can('documents.delete')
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
          : []),
      ]}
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
  const storage = useQuery({ queryKey: ['files-storage'], enabled: view === 'storage', queryFn: () => api<{ usedBytes: number; limitBytes: number; totalBytes: number; bySource: Array<{ source: string; bytes: number }>; largest: FileItem[] }>('/api/files/storage') });
  const rows = view === 'files' ? (files.data?.files ?? []) : (storage.data?.largest ?? []);
  const kinds = Object.values(t.sources).map((label) => ({ value: label, label }));
  return (
    <>
      {view === 'storage' && storage.data && (
        <div className="storage-meter">
          <span className="strong">{t.storageOf(formatSize(storage.data.usedBytes) || '0 KB', formatSize(storage.data.limitBytes))}</span>
          <progress className="bar-meter" max={storage.data.limitBytes} value={storage.data.usedBytes} aria-label={t.storageOf(formatSize(storage.data.usedBytes) || '0 KB', formatSize(storage.data.limitBytes))} />
          {storage.data.usedBytes > storage.data.limitBytes * 0.9 && <p className="text-warning">{t.storageNearly}</p>}
          <p className="muted">{t.storageUsed(storage.data.bySource.map((x) => `${t.sources[x.source] ?? x.source} ${formatSize(x.bytes)}`).join(' · '))}</p>
        </div>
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
                {[t.categories[d.category], d.sharedRevision !== null && d.currentRevision > d.sharedRevision ? `${revLabel(d.sharedRevision)} · ${t.draftAfter(revLabel(d.currentRevision))}` : revLabel(d.currentRevision), showClient ? linkedName(d) : null, formatDate(d.updatedAt)].filter(Boolean).join(' · ')}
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
export function RecordDocuments({ leadId, dealId, projectId, contactId, clientName }: { leadId?: string; dealId?: string; projectId?: string; contactId?: string; clientName?: string }) {
  const { can } = useSession();
  const [uploading, setUploading] = useState(false);
  const [contracting, setContracting] = useState(false);
  const key = projectId ? `projectId=${projectId}` : leadId ? `leadId=${leadId}` : contactId ? `contactId=${contactId}` : `dealId=${dealId}`;
  const query = useQuery({ queryKey: ['documents', 'record', key], queryFn: () => api<{ documents: DocumentRow[] }>(`/api/documents?${key}`) });
  const docs = query.data?.documents ?? [];
  return (
    <section className="card next-card">
      <div className="hstack doc-card-head">
        <h2 className="card-title fill">{labels.contactRecord.documents}</h2>
        {can('documents.create') && (
          // Wrapped as one, so on a phone the two stay side by side under the heading.
          <span className="quick-actions">
            <Button spacing="compact" iconBefore={AddIcon} onClick={() => setContracting(true)}>{labels.contracts.create}</Button>
            <Button spacing="compact" iconBefore={AddIcon} onClick={() => setUploading(true)}>{t.upload}</Button>
          </span>
        )}
      </div>
      {docs.length ? <DocumentList docs={docs} /> : <p className="muted">{t.emptyRecord}</p>}
      {contracting && <ContractModal leadId={leadId} dealId={dealId} projectId={projectId} contactId={contactId} onClose={() => setContracting(false)} />}
      {uploading && <UploadModal leadId={leadId} dealId={dealId} projectId={projectId} contactId={contactId} clientName={clientName} existing={docs} onClose={() => setUploading(false)} />}
    </section>
  );
}

export function UploadModal({ leadId, dealId, projectId, contactId, clientName, category, folderId, existing = [], onClose }: { /** What is already on this record, to notice the same drawing twice. */ existing?: DocumentRow[]; leadId?: string; dealId?: string; projectId?: string; contactId?: string; clientName?: string; category?: string; folderId?: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Several files at once (Drive's upload): each keeps its own name and a type guessed from it, unless one is chosen.
  const [files, setFiles] = useState<File[]>([]);
  const file = files[0] ?? null;
  const many = files.length > 1;
  const twin = existing.find((d) => files.some((f) => f.name.replace(/\.[^.]+$/, '').toLowerCase() === d.title.toLowerCase()));
  const folders = useFolders();
  const folderOptions = [{ key: '', label: t.folders.top }, ...folderPaths(folders.data?.folders ?? [])];
  const [folder, setFolder] = useState(folderId ?? '');
  const [v, setV] = useState({ title: '', category: category ?? 'drawing', notes: '', client: (leadId ? { value: `lead:${leadId}`, label: clientName ?? '…' } : null) as ClientOption | null, titleTouched: false });
  const [progress, setProgress] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [noting, setNoting] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    if (!file) {
      setErrors({ file: t.fileHint });
      return;
    }
    const big = files.find((f) => f.size > MAX_UPLOAD);
    if (big) {
      setErrors({ file: t.tooLarge(formatSize(big.size)) });
      return;
    }
    setError(null);
    setProgress(0);
    try {
      let last = '';
      for (const [i, f] of files.entries()) {
        setStep(i + 1);
        const res = await uploadForm<{ document: { id: string } }>(
          '/api/documents',
          { title: many ? f.name.replace(/\.[^.]+$/, '') : v.title.trim() || f.name.replace(/\.[^.]+$/, ''), category: many && !v.titleTouched && !category ? guessCategory(f.name) : v.category, notes: v.notes, leadId: clientIds(v.client?.value ?? null).leadId, dealId, projectId, contactId: contactId ?? clientIds(v.client?.value ?? null).contactId, folderId: folder || undefined },
          f,
          setProgress,
        );
        last = res.document.id;
      }
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['documents'] }), queryClient.invalidateQueries({ queryKey: ['document-folders'] })]);
      onClose();
      if (many) toast(t.uploadedMany(files.length));
      else if (!leadId && !dealId && !projectId && !contactId) navigate(`/app/documents/${last}`);
      // Added from the Create menu, the screen behind may be any other: the way to the file is offered here.
      // A drawing's next step is the client's approval, said here rather than left to be found.
      else toast(t.uploadedOne, { description: ['drawing', '3d_view', 'render', 'concept', 'moodboard'].includes(v.category) ? t.nextApproval : undefined, actions: [{ label: t.openIt, run: () => navigate(`/app/documents/${last}`) }] });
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
          <FilePick
            id="doc-file"
            files={files}
            multiple
            accept={acceptTypes}
            hint={t.fileHint}
            error={errors.file}
            onFiles={(list) => {
              const f = list[0];
              setFiles(list);
              setError(null);
              const big = list.find((x) => x.size > MAX_UPLOAD);
              setErrors(big ? { file: t.tooLarge(formatSize(big.size)) } : {});
              if (f && list.length === 1) setV((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, ''), category: x.titleTouched || category ? x.category : guessCategory(f.name) }));
            }}
          />
          {twin && <p className="text-warning" role="status">{t.already(twin.title)} <Link to={`/app/documents/${twin.id}`}>{t.openIt}</Link></p>}
          {file && (
            <>
              {!many && <TextField id="doc-title" label={t.docTitle} value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />}
              <div className="g2 create-row">
                <SelectField id="doc-cat" label={t.category} options={categoryOptions} value={v.category} onChange={(category) => setV({ ...v, category: category ?? 'other', titleTouched: true })} />
                {(folders.data?.folders ?? []).length > 0 && <SelectField id="doc-folder" label={t.folders.folder} options={folderOptions} value={folder} onChange={(x) => setFolder(x ?? '')} />}
              </div>
          {!dealId && !contactId && !projectId && (
            <div className="field">
              <label htmlFor="doc-client" className="field-legend">{t.client}</label>
              <AsyncSelect className="is-search"
                inputId="doc-client"
                cacheOptions
                defaultOptions
                isClearable
                isDisabled={Boolean(leadId)}
                placeholder={labels.bookVisit.clientSearch}
                loadOptions={searchClients}
                value={v.client}
                onChange={(o) => setV({ ...v, client: o as ClientOption | null })}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
            </div>
          )}
              {noting ? <TextAreaField id="doc-notes" label={t.notes} rows={2} value={v.notes} onChange={(notes) => setV({ ...v, notes })} /> : <div><button type="button" className="lk" onClick={() => setNoting(true)}>{t.addNotes}</button></div>}
            </>
          )}
          {progress !== null && <p className="muted" role="status">{many ? t.uploadingMany(step, files.length, progress) : t.uploading(progress)}</p>}
        </form>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" form="upload-form" appearance="primary" isDisabled={!file} isLoading={progress !== null}>{t.upload}</Button>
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
  // ?markup=<revision> (from a notification) opens the mark-up on that revision.
  const [searchParams] = useSearchParams();
  const asked = Number(searchParams.get('markup') ?? NaN);
  const [shown, setShown] = useState(Number.isInteger(asked) && data.revisions.some((r) => r.revision === asked) ? asked : doc.currentRevision);
  const [revising, setRevising] = useState(false);
  const [wording, setWording] = useState(false);
  const [marking, setMarking] = useState(searchParams.get('markup') !== null);
  const [editing, setEditing] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [askSent, setAskSent] = useState(false);
  const [askingCheck, setAskingCheck] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const rev = data.revisions.find((r) => r.revision === shown) ?? data.revisions[0];
  const kind = previewKind(rev?.mimeType ?? null, rev?.fileName);
  const url = rev ? fileUrl(doc.id, rev.revision) : '';
  const markups = useMarkups(doc.id, rev?.revision ?? 0);
  // Comments still open on revisions before the one on screen: newest of those first.
  const earlier = (useAllMarkups(doc.id).data?.pins ?? []).filter((x) => !x.resolvedAt && x.revision < (rev?.revision ?? 0));
  const earlierRev = earlier.length ? Math.max(...earlier.map((x) => x.revision)) : null;
  const current = revLabel(doc.currentRevision);
  const latest = data.responses[0];
  // A newer revision can be sent even while an older one is waiting for the client.
  const awaitingSend = doc.sharedRevision === null || doc.sharedRevision !== doc.currentRevision;
  const locked = doc.locked;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['documents'] });
  // Back to where this document belongs, which also says whose it is.
  const home = doc.projectId && data.projectName ? { label: data.projectName, to: `/app/projects/${doc.projectId}?tab=documents` }
    : doc.dealId && data.dealName ? { label: data.dealName, to: `/app/pipeline/${doc.dealId}` }
    : doc.contactId && data.contactName ? { label: data.contactName, to: `/app/contacts/${doc.contactId}?tab=documents` }
    : doc.leadId && data.leadName ? { label: data.leadName, to: `/app/leads/${doc.leadId}` }
    : { label: t.title, to: '/app/documents' };
  const remove = async () => {
    if (!(await confirm({ title: t.deleteConfirm, action: t.deleteYes, danger: true }))) return;
    await api(`/api/documents/${doc.id}`, { method: 'DELETE' });
    await refresh();
    navigate(home.to, { replace: true });
  };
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
      const text = t.approvalText(data.clientName ?? '', workspace?.legalName || workspace?.name || '', doc.title, current, link);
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
      toast(t.linkCopied);
      if (awaitingSend) setAskSent(true);
    } catch (e) {
      setError(e as Error);
    }
  };
  const setExpiry = async (shareExpiresOn: string | null) => {
    try {
      await api(`/api/documents/${doc.id}`, { method: 'PATCH', json: { shareExpiresOn } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const missing = Boolean(rev?.missing);
  const main = missing ? (can('documents.edit') ? 'upload' : null) : can('documents.edit') && awaitingSend && !heldBack(doc) ? (data.clientPhone ? 'send' : 'link') : can('documents.edit') && doc.status === 'for_approval' && data.clientPhone ? 'remind' : 'download';
  const remind = async () => {
    const win = window.open('', '_blank');
    try {
      const link = await shareLink();
      const target = `https://wa.me/${(data.clientPhone ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(t.remindText(data.clientName ?? '', doc.title, revLabel(doc.sharedRevision ?? doc.currentRevision), link))}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
    } catch (e) {
      win?.close();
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
        crumbs={[home]}
        title={doc.title}
        description={
          <span className="lead-head-meta">
            <span>{`${t.categories[doc.category]} · ${doc.sharedRevision !== null && doc.currentRevision > doc.sharedRevision ? t.draftAfter(current) : current}`}</span>
            <Lozenge appearance={statusAppearance[doc.status] ?? 'default'}>
              {doc.sharedRevision !== null ? `${revLabel(doc.sharedRevision)} · ${t.status[doc.status]}` : t.status[doc.status]}
            </Lozenge>
          </span>
        }
        actions={
          <span className="quick-actions">
            <DropdownMenu<HTMLButtonElement> placement="bottom-end" shouldRenderToParent trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={labels.invoices.more} />}>
              <DropdownItemGroup>
                {rev && !missing && main !== 'download' && <DropdownItem href={fileUrl(doc.id, rev.revision, true)}>{t.download}</DropdownItem>}
                {rev && !missing && <DropdownItem href={url} target="_blank">{t.openNew}</DropdownItem>}
                {can('documents.edit') && doc.sourceText && <DropdownItem onClick={() => setWording(true)}>{labels.contracts.edit}</DropdownItem>}
                {can('documents.edit') && (doc.shared || awaitingSend) && data.clientPhone && <DropdownItem onClick={() => void copyLink()}>{t.copyLink}</DropdownItem>}
                {can('documents.edit') && !missing && awaitingSend && !heldBack(doc) && <DropdownItem onClick={() => setAskingCheck(true)}>{t.askCheck}</DropdownItem>}
                {can('documents.edit') && <DropdownItem onClick={() => setEditing(true)}>{t.edit}</DropdownItem>}
                {can('documents.delete') && <DropdownItem onClick={() => void remove()}>{labels.common.delete}</DropdownItem>}
              </DropdownItemGroup>
            </DropdownMenu>
            {rev && !missing && (kind === 'pdf' || kind === 'image') && (
              <Button onClick={() => setMarking(true)}>{(markups.data?.open ?? 0) > 0 ? t.markup.openCount(markups.data!.open) : t.markup.open}</Button>
            )}
            {can('documents.edit') && !missing && <SignButton docId={doc.id} isPdf={data.revisions.find((r) => r.revision === doc.currentRevision)?.mimeType === 'application/pdf'} />}
            {/* One main action, by where the document stands: send it, chase the answer, or take the file. */}
            {main === 'upload' && <Button appearance="primary" onClick={() => setRevising(true)}>{t.uploadAgain}</Button>}
            {main === 'link' && <Button appearance="primary" onClick={() => setEditing(true)}>{t.linkClient}</Button>}
            {main === 'send' && <Button appearance="primary" onClick={() => void sendOnWhatsApp()}>{t.requestApproval}</Button>}
            {main === 'remind' && <Button appearance="primary" onClick={() => void remind()}>{t.remind}</Button>}
            {main === 'download' && rev && <LinkButton appearance="primary" href={fileUrl(doc.id, rev.revision, true)}>{t.download}</LinkButton>}
          </span>
        }
      />
      {confirmDialog}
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
      <ReviewNotice doc={doc} reviewer={(data as { reviewerName?: string | null }).reviewerName ?? null} onDone={() => void refresh()} />
      {askingCheck && <AskCheck id={doc.id} onClose={(asked) => { setAskingCheck(false); if (asked) void refresh(); }} />}
      {shown !== doc.currentRevision && (
        <SectionMessage appearance="information">
          <p>{t.oldRevision(revLabel(shown), current)}</p>
        </SectionMessage>
      )}
      {earlierRev !== null && (
        <SectionMessage appearance="warning" actions={[<SectionMessageAction key="open" onClick={() => { setShown(earlierRev); setMarking(true); }}>{t.markup.openEarlier(revLabel(earlierRev))}</SectionMessageAction>]}>
          <p>{t.markup.stillOpen(earlier.filter((x) => x.revision === earlierRev).length, revLabel(earlierRev))}</p>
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
          {missing ? <EmptyState header={t.fileMissing} description={rev!.fileName} /> : <>
          {kind === 'pdf' && (
            <>
              <iframe className="doc-preview" src={url} title={doc.title} />
              <p className="doc-preview-phone"><LinkButton href={url} target="_blank" rel="noopener">{t.openPdf}</LinkButton></p>
            </>
          )}
          {kind === 'image' && <img className="doc-preview-image" src={url} alt={doc.title} />}
          {kind === 'video' && <video className="doc-preview-image" src={url} controls playsInline />}
          {kind === 'dxf' && <DxfPreview key={url} url={url} />}
          {kind === 'dwg' && <DxfPreview key={url} url={`${url}&as=dxf`} />}
          {!kind && <p className="muted">{t.noPreview}</p>}
          </>}
        </Panel>
        <div className="stack">
          <Panel title={t.revisions} actions={can('documents.edit') && !missing && <Button spacing="compact" iconBefore={AddIcon} onClick={() => setRevising(true)}>{t.newRevision}</Button>}>
            <ul className="followups">
              {data.revisions.map((r) => (
                <li key={r.id} className="followup">
                  <button type="button" className={`followup-main library-row${r.revision === shown ? ' is-current' : ''}`} onClick={() => setShown(r.revision)}>
                    <span className="followup-name">{`${revLabel(r.revision, r.label)}${r.revision === doc.currentRevision ? ` · ${t.current}` : ''}`}</span>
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
                      <Link className="lk" to={`/app/documents/${doc.id}/certificate/${r.id}`}>{t.certificate.link}</Link>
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
          {can('documents.edit') && doc.shared && doc.sharedRevision !== null && (
            <Panel>
              <span className="field-label">{t.linkEnds}</span>
              <DayPick
                id="doc-expiry"
                label={t.linkEnds}
                empty={t.linkEndsNever}
                min={indiaToday()}
                value={doc.shareExpiresOn ?? ''}
                onChange={(v) => void setExpiry(v || null)}
              />
              {doc.shareExpiresOn && <Button spacing="compact" appearance="subtle" onClick={() => void setExpiry(null)}>{t.linkEndsClear}</Button>}
              {doc.shareExpiresOn && doc.shareExpiresOn < indiaToday() && <p className="text-warning">{t.linkEnded}</p>}
            </Panel>
          )}
        </div>
      </div>
      {revising && <RevisionModal docId={doc.id} onClose={() => setRevising(false)} onDone={(n) => setShown(n)} />}
      {marking && rev && <MarkupViewer docId={doc.id} title={doc.title} revision={rev.revision} revLabel={revLabel(rev.revision, rev.label)} mime={rev.mimeType} onClose={() => setMarking(false)} />}
      {wording && doc.sourceText && <ContractEditModal docId={doc.id} text={doc.sourceText} onClose={() => setWording(false)} onSaved={async (r) => { await refresh(); setShown(r); }} />}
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
            <Button onClick={() => setAskSent(false)}>{t.notYet}</Button>
            <Button appearance="primary" onClick={() => void markSent()}>{t.markSent}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

function RevisionModal({ docId, onClose, onDone }: { docId: string; onClose: () => void; onDone: (rev: number) => void }) {
  const queryClient = useQueryClient();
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
          <FilePick id="rev-file" files={file ? [file] : []} accept={acceptTypes} hint={t.fileHint} onFiles={(list) => { setError(null); setFile(list[0] ?? null); }} />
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
          {t.newRevision}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function EditModal({ data, onClose }: { data: Detail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const doc = data.document;
  const [v, setV] = useState({ title: doc.title, category: doc.category, notes: doc.notes ?? '', client: (doc.leadId ? { value: `lead:${doc.leadId}`, label: data.leadName ?? '…' } : doc.contactId ? { value: `contact:${doc.contactId}`, label: data.contactName ?? '…' } : null) as ClientOption | null });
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
              <AsyncSelect className="is-search"
                inputId="de-client"
                cacheOptions
                defaultOptions
                isClearable
                placeholder={labels.bookVisit.clientSearch}
                loadOptions={searchClients}
                value={v.client}
                onChange={(o) => setV({ ...v, client: o as ClientOption | null })}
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
              await api(`/api/documents/${doc.id}`, { method: 'PATCH', json: { title: v.title, category: v.category, notes: v.notes, ...clientIds(v.client?.value ?? null), dealId: doc.dealId } });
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
