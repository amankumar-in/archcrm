import { AddIcon } from '../../ui/icons';
// The one snag list: found before handover (snags) and reported after it (complaints), with the same form for both.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { FilePick } from '../../components/FilePick';
import Lozenge from '../../components/Lozenge';
import { mediaSrc } from '../../components/media/Gallery';
import { PersonField } from '../../components/People';
import { toast } from '../../components/Toast';
import { WhenField } from '../../components/WhenField';
import { Photo } from '../../components/Photo';
import { labels } from '../../labels';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatDateTime, formatFullDate, whatsappUrl } from '../../lib/leads';
import { photoUrl, type ProjectDetail } from '../../lib/projects';
import { useSession } from '../../session/SessionProvider';
import Button, { LinkButton } from '../../ui/Button';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import { VendorSelect } from '../purchase/pickers';
import type { Punch, Tools } from './ProjectTools';
import { CloseModal, type Claim, type WarrantyData } from './ProjectWarranty';

const t = labels.ptools;
const w = labels.warranty;

/** A snag or a complaint, in one shape. */
interface SnagItem {
  id: string;
  after: boolean;
  number: number;
  key: string;
  title: string;
  location: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'ready_for_review' | 'closed';
  vendorId: string | null;
  vendorName: string | null;
  who: string | null;
  dueDate: string | null;
  punch?: Punch;
  claim?: Claim;
}

const fromPunch = (x: Punch): SnagItem => ({ id: x.id, after: false, number: x.number, key: `#${x.number}`, title: x.title, location: x.location, priority: x.priority, status: x.status, vendorId: x.vendorId, vendorName: x.vendorName, who: x.vendorName ?? x.assigneeName, dueDate: x.dueDate, punch: x });
const fromClaim = (c: Claim): SnagItem => ({ id: c.id, after: true, number: c.number, key: `W-${c.number}`, title: c.title, location: c.location, priority: c.priority, status: c.status === 'closed' ? 'closed' : c.fixedAt ? 'ready_for_review' : 'open', vendorId: c.vendorId, vendorName: c.vendorName, who: c.vendorName ?? c.assigneeName, dueDate: c.dueDate, claim: c });

const appearance: Record<string, 'default' | 'inprogress' | 'success'> = { open: 'default', ready_for_review: 'inprogress', closed: 'success' };
const order = { ready_for_review: 0, open: 1, closed: 2 };

/** The snags and complaints of one project; the count on the tab and the overview come from here too. */
export function useSnags(projectId: string, punch: Punch[] | undefined) {
  const q = useQuery({ queryKey: ['project-warranty', projectId], queryFn: () => api<WarrantyData>(`/api/projects/${projectId}/warranty`) });
  const items = [...(punch ?? []).map(fromPunch), ...(q.data?.claims ?? []).map(fromClaim)].sort((a, b) => order[a.status] - order[b.status] || b.number - a.number);
  return { items, covers: q.data?.covers ?? [], error: q.error };
}

const tradeOptions = ['Carpenter', 'Electrician', 'Plumber', 'Painter', 'Mason', 'Tile layer', 'False ceiling', 'Fabricator', 'Polish', 'Civil'].map((x) => ({ key: x, label: x }));

const useRefresh = (projectId: string) => {
  const queryClient = useQueryClient();
  return () => Promise.all(['project-warranty', 'project-tools', 'project', 'task-board'].map((key) => queryClient.invalidateQueries({ queryKey: key === 'task-board' ? [key] : [key, projectId] })));
};
const fieldErrors = (e: unknown) => (e instanceof ApiError && e.fields.length ? Object.fromEntries(e.fields.map((f) => [f.path, f.message])) : {});

export function PunchList({ data, tools }: { data: ProjectDetail; tools: Tools }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const base = `/api/projects/${data.project.id}`;
  const refresh = useRefresh(data.project.id);
  const { items, covers, error: loadError } = useSnags(data.project.id, tools.punch);
  const [editing, setEditing] = useState<SnagItem | 'new' | null>(null);
  const [closing, setClosing] = useState<Claim | null>(null);
  const [filter, setFilter] = useState<'all' | SnagItem['status']>('all');
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const edit = can('projects.edit');
  const count = (s: SnagItem['status']) => items.filter((x) => x.status === s).length;
  const setStatus = async (x: SnagItem, status: SnagItem['status']) => {
    try {
      await api(`${base}/${x.after ? 'claims' : 'punch'}/${x.id}`, { method: 'PATCH', json: { status } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const rows = items.filter((x) => filter === 'all' || x.status === filter);
  return (
    <Panel
      title={t.tabs.punch}
      actions={
        edit && (
          <span className="quick-actions">
            {items.some((x) => x.vendorId && x.status !== 'closed') && <Button onClick={() => setSharing(true)}>{t.snagShare}</Button>}
            <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.newSnag}</Button>
          </span>
        )
      }
    >
      <ErrorNotice error={error ?? loadError} />
      {sharing && <SnagShareModal data={data} punch={items} onClose={() => setSharing(false)} />}
      {items.length === 0 ? (
        <p className="muted">{t.emptyPunch}</p>
      ) : (
        <div className="stack">
          <Tabs label={t.tabs.punch} value={filter} onChange={setFilter} tabs={(['all', 'open', 'ready_for_review', 'closed'] as const).map((key) => ({ key, label: key === 'all' ? labels.quotes.tabs.all : t.punchStatus[key], count: key === 'all' ? items.length : count(key) }))} />
          <ul className="tool-list">
            {rows.map((x) => {
              const c = x.claim;
              return (
                <li key={x.id} className={`tool-row${x.status === 'closed' ? ' is-closed' : ''}`}>
                  <span className="tool-key">{x.key}</span>
                  <span className="tool-main">
                    <span className="title-with-tag">
                      <button type="button" className="link-button strong" disabled={!edit} onClick={() => setEditing(x)}>
                        {x.title}
                      </button>
                      {x.priority !== 'medium' && <span className={`priority-tag priority-${x.priority}`}>{t.priorities[x.priority]}</span>}
                      <Lozenge appearance={appearance[x.status] ?? 'default'}>{t.punchStatus[x.status]}</Lozenge>
                    </span>
                    <span className="muted">{[x.after ? t.afterHandover : null, x.location, x.who, c?.reportedBy ? w.byClient(c.reportedBy) : null, x.dueDate ? `${t.dueDate} ${formatDate(x.dueDate)}` : null].filter(Boolean).join(' · ')}</span>
                    {c?.visitId && c.visitAt && <Link className="lk" to={`/app/site-visits/${c.visitId}`}>{w.visit(`SV-${String(c.visitNumber).padStart(4, '0')}`, formatDateTime(c.visitAt))}</Link>}
                    {c?.resolution && <span className="tool-note">{[w.resolutions[c.resolution], c.resolutionNote].filter(Boolean).join(': ')}</span>}
                  </span>
                  {edit && (
                    <span className="tool-actions">
                      {c && c.status === 'open' && can('site_visits.create') && <LinkButton spacing="compact" href={`/app/site-visits/new?projectId=${data.project.id}&claimId=${c.id}&purpose=warranty&note=${encodeURIComponent(`W-${c.number} ${c.title}`)}`}>{w.schedule}</LinkButton>}
                      {c && x.status !== 'closed' && <Button spacing="compact" appearance={x.status === 'ready_for_review' ? 'primary' : 'default'} onClick={() => setClosing(c)}>{t.close}</Button>}
                      {!c && x.status === 'open' && <Button spacing="compact" onClick={() => void setStatus(x, 'ready_for_review')}>{t.markReady}</Button>}
                      {!c && x.status === 'ready_for_review' && <Button spacing="compact" appearance="primary" onClick={() => void setStatus(x, 'closed')}>{t.close}</Button>}
                      {x.status === 'closed' && <Button spacing="compact" onClick={() => void setStatus(x, 'open')}>{t.reopen}</Button>}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {editing && <SnagModal data={data} covers={covers} item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {closing && <CloseModal base={base} claim={closing} onClose={() => setClosing(null)} onSaved={() => queryClient.invalidateQueries({ queryKey: ['project-warranty', data.project.id] })} />}
    </Panel>
  );
}

/** Links for each contractor with open snags here: copy, or send on WhatsApp. */
function SnagShareModal({ data, punch, onClose }: { data: ProjectDetail; punch: SnagItem[]; onClose: () => void }) {
  const { workspace } = useSession();
  const [links, setLinks] = useState<Record<string, { url: string; phone: string | null }>>({});
  const [error, setError] = useState<Error | null>(null);
  const open = punch.filter((x) => x.vendorId && x.status !== 'closed');
  const vendors = [...new Map(open.map((x) => [x.vendorId!, x.vendorName ?? ''])).entries()];
  const getLink = async (vendorId: string) => {
    if (links[vendorId]) return links[vendorId];
    const res = await api<{ link: string; phone: string | null }>(`/api/projects/${data.project.id}/punch/share`, { method: 'POST', json: { vendorId } });
    const entry = { url: `${window.location.origin}${res.link}`, phone: res.phone };
    setLinks((cur) => ({ ...cur, [vendorId]: entry }));
    return entry;
  };
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.snagShareTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack-sm">
          <ErrorNotice error={error} />
          <p className="muted">{t.snagShareHint}</p>
          {vendors.length === 0 ? (
            <p className="muted">{t.snagShareNone}</p>
          ) : (
            <ul className="tool-list">
              {vendors.map(([id, name]) => (
                <li key={id} className="tool-row">
                  <span className="tool-main">
                    <span className="strong">{name}</span>
                    <span className="muted">{t.snagShareCount(open.filter((x) => x.vendorId === id).length)}</span>
                  </span>
                  <span className="quick-actions">
                    <Button
                      onClick={async () => {
                        try {
                          const l = await getLink(id);
                          await navigator.clipboard?.writeText(l.url).catch(() => undefined);
                          toast(t.snagLinkCopied);
                        } catch (e) {
                          setError(e as Error);
                        }
                      }}
                    >
                      {t.snagCopyLink}
                    </Button>
                    <Button
                      appearance="primary"
                      onClick={async () => {
                        try {
                          const l = await getLink(id);
                          const text = encodeURIComponent(t.snagWhatsAppText(workspace?.name ?? '', data.project.name, l.url));
                          window.open(l.phone ? `${whatsappUrl(l.phone)}?text=${text}` : `https://wa.me/?text=${text}`, '_blank', 'noopener');
                        } catch (e) {
                          setError(e as Error);
                        }
                      }}
                    >
                      {t.snagWhatsApp}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.close}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}


function SnagModal({ data, covers, item, onClose }: { data: ProjectDetail; covers: WarrantyData['covers']; item: SnagItem | null; onClose: () => void }) {
  const refresh = useRefresh(data.project.id);
  const base = `/api/projects/${data.project.id}`;
  const p = item?.punch;
  const c = item?.claim;
  const [after, setAfter] = useState(item ? item.after : data.project.status === 'completed');
  const [v, setV] = useState({ title: item?.title ?? '', description: p?.description ?? c?.description ?? '', location: item?.location ?? '', trade: p?.trade ?? '', priority: item?.priority ?? 'medium', assigneeId: p?.assigneeId ?? c?.assigneeId ?? '', dueDate: item?.dueDate ?? '', warrantyId: c?.warrantyId ?? '' });
  const [vendor, setVendor] = useState<{ id: string; label: string } | null>(item?.vendorId ? { id: item.vendorId, label: item.vendorName ?? '' } : null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const rooms = [...new Set([...labels.visits.roomSuggestions, ...(v.location ? [v.location] : [])])].map((x) => ({ key: x, label: x }));
  const fixed = p ?? c;
  const oldPhoto = p?.photoId ? photoUrl(data.project.id, p.photoId) : c?.photoId ? mediaSrc(`${base}/claims/${c.id}/photo`) : null;
  const save = async () => {
    setBusy(true);
    setErrors({});
    try {
      let photoId = p?.photoId ?? c?.photoId ?? null;
      if (photo) {
        const form = new FormData();
        form.append('caption', `Snag: ${v.title}`.slice(0, 300));
        if (v.location) form.append('room', v.location);
        form.append('phase', after ? 'after' : 'before');
        form.append('file', photo);
        photoId = (await api<{ photo: { id: string } }>(`${base}/photos`, { method: 'POST', body: form })).photo.id;
      }
      const common = { title: v.title, description: v.description || null, location: v.location || null, priority: v.priority, assigneeId: v.assigneeId || null, dueDate: v.dueDate || null, vendorId: vendor?.id ?? null, photoId };
      const json = after ? { ...common, warrantyId: v.warrantyId || null } : { ...common, trade: v.trade || null };
      const kind = after ? 'claims' : 'punch';
      await api(item ? `${base}/${kind}/${item.id}` : `${base}/${kind}`, { method: item ? 'PATCH' : 'POST', json });
      await refresh();
      onClose();
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{item ? `${t.editSnag} ${item.key}` : t.newSnag}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {!item && <Picks label={t.reportedWhen} value={after ? 'after' : 'before'} onChange={(x) => setAfter(x === 'after')} options={[{ key: 'before', label: t.beforeHandover }, { key: 'after', label: t.afterHandover }]} />}
          <TextField id="pn-title" label={t.snagTitle} required autoFocus={!item} value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <div className="field">
            <span className="field-legend">{t.snagPhoto}</span>
            {oldPhoto && !photo && <Photo className="snag-thumb" src={oldPhoto} alt={t.snagPhoto} />}
            <FilePick id="pn-photo" accept="image/*" files={photo ? [photo] : []} onFiles={(f) => setPhoto(f[0] ?? null)} />
          </div>
          <div className="form-grid form-grid-pair">
            <SelectField id="pn-loc" label={t.location} clearable options={rooms} value={v.location || null} onChange={(location) => setV({ ...v, location: location ?? '' })} />
            <VendorSelect id="pn-vendor" label={t.snagContractor} value={vendor} onChange={(x) => setVendor(x ? { id: x.id, label: x.label } : null)} />
            <PersonField id="pn-who" label={t.assignee} clearable value={v.assigneeId || null} onChange={(assigneeId) => setV({ ...v, assigneeId: assigneeId ?? '' })} />
            <WhenField id="pn-due" label={t.dueDate} timeOptional value={v.dueDate} onChange={(dueDate) => setV({ ...v, dueDate })} />
            <SelectField id="pn-pri" label={t.priority} options={Object.entries(t.priorities).map(([key, label]) => ({ key, label }))} value={v.priority} onChange={(priority) => setV({ ...v, priority: (priority as Punch['priority']) ?? 'medium' })} />
            {after ? (
              covers.length > 0 && <SelectField id="pn-cover" label={w.under} clearable options={covers.map((x) => ({ key: x.id, label: `${x.item} · ${w.until(formatFullDate(x.endsOn))}` }))} value={v.warrantyId || null} onChange={(warrantyId) => setV({ ...v, warrantyId: warrantyId ?? '' })} />
            ) : (
              <SelectField id="pn-trade" label={t.trade} clearable options={tradeOptions} value={v.trade || null} onChange={(trade) => setV({ ...v, trade: trade ?? '' })} />
            )}
          </div>
          <TextAreaField id="pn-desc" label={w.details} value={v.description} onChange={(description) => setV({ ...v, description })} />
          {fixed?.fixPhotoId && (
            <div className="field">
              <span className="field-legend">{t.snagFixedPhoto}</span>
              <Photo className="snag-thumb" src={photoUrl(data.project.id, fixed.fixPhotoId)} alt={t.snagFixedPhoto} />
              {fixed.fixedAt && <span className="muted">{[t.snagFixedBy(item?.vendorName ?? '', formatDateTime(fixed.fixedAt)), fixed.fixedNote].filter(Boolean).join(' · ')}</span>}
            </div>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
