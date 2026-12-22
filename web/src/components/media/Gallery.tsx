// Project photos (Houzz Pro, Buildertrend and Procore photos): every picture of the job in one gallery, with albums
// by room, stage, kind and source; a full-screen viewer with swipe and arrow keys; before-and-after; 3D models and
// 360° panoramas; upload, sort into albums and set the cover.
import Button, { IconButton } from '@atlaskit/button/new';
import CrossIcon from '@atlaskit/icon/core/close';
import ChevronLeft from '@atlaskit/icon/core/chevron-left';
import ChevronRight from '@atlaskit/icon/core/chevron-right';
import AddIcon from '@atlaskit/icon/core/add';
import MinusIcon from '@atlaskit/icon/core/minus';
import LinkExternalIcon from '@atlaskit/icon/core/link-external';
import EmptyState from '@atlaskit/empty-state';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { ErrorNotice, Loading, Panel } from '../common';
import { SelectField } from '../fields';
import { toast } from '../Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { labels } from '../../labels';
import { ModelViewer, PanoViewer } from './Viewers';

const t = labels.media;

export interface MediaItem {
  id: string;
  photoId: string | null;
  url: string;
  kind: 'photo' | 'render' | 'pano' | 'model' | 'video' | 'audio';
  source: 'upload' | 'report' | 'delivery' | 'vendor' | 'visit' | 'document';
  room: string | null;
  stage: string | null;
  stageId: string | null;
  phase: 'before' | 'after' | null;
  caption: string | null;
  fileName: string;
  takenAt: string;
  byName: string | null;
  editable: boolean;
  /** On the client's project page. */
  shared: boolean;
}

/** An API file as a browser URL (images cannot send the workspace header, so it goes in ?ws=). */
export const mediaSrc = (url: string) => `${API_URL}${url}${url.includes('?') ? '&' : '?'}ws=${activeWorkspace.get() ?? ''}`;

type Album = { key: string; label: string; match: (i: MediaItem) => boolean };

export function ProjectGallery({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['project-media', projectId], queryFn: () => api<{ items: MediaItem[]; coverId: string | null; stages: Array<{ id: string; name: string }> }>(`/api/projects/${projectId}/media`) });
  const [album, setAlbum] = useState('all');
  const [open, setOpen] = useState<number | null>(null);
  const [view, setView] = useState<'grid' | 'compare'>('grid');
  const [uploadKind, setUploadKind] = useState<'photo' | 'render' | 'pano'>('photo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const items = q.data.items;
  const rooms = [...new Set(items.map((i) => i.room).filter((r): r is string => Boolean(r)))];
  const stagesUsed = [...new Set(items.map((i) => i.stage).filter((r): r is string => Boolean(r)))];
  const albums: Album[] = [
    { key: 'all', label: t.albums.all, match: () => true },
    { key: 'photos', label: t.albums.photos, match: (i) => i.kind === 'photo' },
    { key: 'renders', label: t.albums.renders, match: (i) => i.kind === 'render' },
    { key: '3d', label: t.albums.threeD, match: (i) => i.kind === 'model' || i.kind === 'pano' },
    { key: 'site', label: t.albums.site, match: (i) => i.source === 'visit' },
    { key: 'progress', label: t.albums.progress, match: (i) => i.source === 'report' || i.source === 'delivery' || i.source === 'vendor' },
    { key: 'shared', label: labels.portal.sharedAlbum, match: (i) => i.shared },
    ...rooms.map((r) => ({ key: `room:${r}`, label: r, match: (i: MediaItem) => i.room === r })),
    ...stagesUsed.map((s) => ({ key: `stage:${s}`, label: s, match: (i: MediaItem) => i.stage === s })),
  ];
  const current = albums.find((a) => a.key === album) ?? albums[0]!;
  const shown = items.filter(current.match);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['project-media', projectId] }).then(() => queryClient.invalidateQueries({ queryKey: ['project'] }));
  const upload = async (files: FileList) => {
    setBusy(true);
    setError(null);
    try {
      for (const f of Array.from(files)) {
        const form = new FormData();
        form.append('kind', uploadKind);
        if (album.startsWith('room:')) form.append('room', album.slice(5));
        form.append('file', f);
        await api(`/api/projects/${projectId}/photos`, { method: 'POST', body: form });
      }
      await refresh();
      toast(t.uploaded(files.length));
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  // Only the project's own pictures can go to the client; site-visit media and documents have their own sharing.
  const share = async (photoIds: string[], shared: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const { changed } = await api<{ changed: number }>(`/api/projects/${projectId}/photos/share`, { method: 'POST', json: { photoIds, shared }, quiet: true });
      await refresh();
      setPicked(null);
      toast((shared ? labels.portal.shareDone : labels.portal.unshareDone)(changed));
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const pairs = rooms
    .map((room) => ({ room, before: items.find((i) => i.room === room && i.phase === 'before' && i.kind === 'photo'), after: items.find((i) => i.room === room && i.phase === 'after' && (i.kind === 'photo' || i.kind === 'render')) }))
    .filter((p): p is { room: string; before: MediaItem; after: MediaItem } => Boolean(p.before && p.after));
  return (
    <Panel
      title={t.title}
      className="gallery-panel"
      actions={
        canEdit && (
          <span className="quick-actions">
            <span className="seg" role="radiogroup" aria-label={t.uploadAs}>
              {(['photo', 'render', 'pano'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={uploadKind === k} className={`seg-option${uploadKind === k ? ' is-selected' : ''}`} onClick={() => setUploadKind(k)}>
                  {t.kinds[k]}
                </button>
              ))}
            </span>
            <input ref={input} type="file" multiple accept="image/*,.glb,model/gltf-binary" className="visually-hidden" aria-label={t.upload} onChange={(e) => e.currentTarget.files?.length && void upload(e.currentTarget.files)} />
            {items.some((i) => i.photoId) && <Button isSelected={picked !== null} onClick={() => { setPicked(picked ? null : []); setView('grid'); }}>{labels.portal.pick}</Button>}
            <Button appearance="primary" isLoading={busy} onClick={() => input.current?.click()}>{t.upload}</Button>
          </span>
        )
      }
    >
      <ErrorNotice error={error} />
      <div className="gallery-bar">
        <div className="stage-tabs gallery-albums" role="tablist" aria-label={t.title}>
          {albums.map((a) => (
            <button key={a.key} type="button" role="tab" aria-selected={a.key === current.key} className={`stage-tab${a.key === current.key ? ' is-active' : ''}`} onClick={() => setAlbum(a.key)}>
              {a.label}
              <span className="stage-tab-count">{items.filter(a.match).length}</span>
            </button>
          ))}
        </div>
        {pairs.length > 0 && (
          <span className="seg" role="radiogroup" aria-label={t.title}>
            <button type="button" role="radio" aria-checked={view === 'grid'} className={`seg-option${view === 'grid' ? ' is-selected' : ''}`} onClick={() => setView('grid')}>{t.grid}</button>
            <button type="button" role="radio" aria-checked={view === 'compare'} className={`seg-option${view === 'compare' ? ' is-selected' : ''}`} onClick={() => setView('compare')}>{t.beforeAfter}</button>
          </span>
        )}
      </div>
      {picked && (
        <div className="gallery-pick" role="toolbar" aria-label={labels.portal.pick}>
          <span className="muted" role="status">{picked.length ? labels.portal.pickCount(picked.length) : labels.portal.pickHint}</span>
          <Button spacing="compact" onClick={() => setPicked(shown.map((i) => i.photoId).filter((x): x is string => Boolean(x)))}>{labels.portal.pickAll}</Button>
          <Button spacing="compact" appearance="primary" isDisabled={!picked.length || busy} onClick={() => void share(picked, true)}>{labels.portal.share}</Button>
          <Button spacing="compact" isDisabled={!picked.length || busy} onClick={() => void share(picked, false)}>{labels.portal.unshare}</Button>
          <Button spacing="compact" appearance="subtle" onClick={() => setPicked(null)}>{labels.portal.pickDone}</Button>
        </div>
      )}
      {view === 'compare' ? (
        <div className="ba-grid">
          {pairs.map((p) => (
            <BeforeAfter key={p.room} room={p.room} before={p.before} after={p.after} />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState header={t.empty} description={t.emptyBody} />
      ) : (
        <ul className="gallery-grid">
          {shown.map((i, n) => (
            <li key={i.id} className={`gallery-cell${picked && i.photoId && picked.includes(i.photoId) ? ' is-picked' : ''}`}>
              <button type="button" className="gallery-thumb" aria-pressed={picked ? Boolean(i.photoId && picked.includes(i.photoId)) : undefined} disabled={Boolean(picked && !i.photoId)} onClick={() => (picked ? i.photoId && setPicked(picked.includes(i.photoId) ? picked.filter((x) => x !== i.photoId) : [...picked, i.photoId]) : setOpen(n))} aria-label={i.caption ?? i.fileName}>
                <Thumb item={i} />
                <span className="gallery-badges">
                  {i.id === q.data.coverId && <span className="gallery-badge is-cover">{t.cover}</span>}
                  {i.shared && <span className="gallery-badge is-shared">{labels.portal.shared}</span>}
                  {i.kind !== 'photo' && <span className="gallery-badge">{t.kinds[i.kind]}</span>}
                  {i.phase && <span className="gallery-badge">{t.phases[i.phase]}</span>}
                </span>
              </button>
              <span className="gallery-meta">
                <span className="gallery-caption">{i.caption ?? i.room ?? t.sources[i.source]}</span>
                <span className="muted">{[formatDate(i.takenAt), t.sources[i.source]].join(' · ')}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {open !== null && shown[open] && (
        <Lightbox
          items={shown}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          projectId={projectId}
          canEdit={canEdit}
          stages={q.data.stages}
          rooms={rooms}
          coverId={q.data.coverId}
          onChanged={refresh}
        />
      )}
    </Panel>
  );
}

export function Thumb({ item }: { item: MediaItem }) {
  if (item.kind === 'model') return <span className="gallery-model">{t.model3d}</span>;
  // A voice note from a site visit: a tile naming it and its room, played in the viewer.
  if (item.kind === 'audio') return <span className="gallery-model">{[t.voiceNote, item.room].filter(Boolean).join(' · ')}</span>;
  if (item.kind === 'video') return <video className="gallery-img" src={mediaSrc(item.url)} muted preload="metadata" />;
  return <img className="gallery-img" src={mediaSrc(item.url)} alt="" loading="lazy" />;
}

/** Full-screen viewer: swipe or arrow keys between pictures, 3D and 360° open in their viewers. */
export function Lightbox({
  items,
  index,
  onIndex,
  onClose,
  projectId,
  canEdit,
  stages,
  rooms,
  coverId,
  onChanged,
}: {
  items: MediaItem[];
  index: number;
  onIndex: (n: number) => void;
  onClose: () => void;
  projectId: string;
  canEdit: boolean;
  stages: Array<{ id: string; name: string }>;
  rooms: string[];
  coverId: string | null;
  onChanged: () => Promise<unknown>;
}) {
  const item = items[index]!;
  const startX = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  // Zoom like Google Photos: + / − buttons, double-click or double-tap, and drag to move around a zoomed picture.
  const [zoom, setZoom] = useState({ id: item.id, scale: 1, x: 0, y: 0 });
  const z = zoom.id === item.id ? zoom : { id: item.id, scale: 1, x: 0, y: 0 };
  const pan = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const zoomable = item.kind === 'photo' || item.kind === 'render';
  const imgRef = useRef<HTMLImageElement | null>(null);
  // The zoom and pan go to the picture as CSS variables (the stylesheet holds the transform).
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    el.style.setProperty('--lb-x', `${z.x}px`);
    el.style.setProperty('--lb-y', `${z.y}px`);
    el.style.setProperty('--lb-scale', String(z.scale));
  }, [z.x, z.y, z.scale, item.id]);
  const setScale = (scale: number) => setZoom({ id: item.id, scale: Math.max(1, Math.min(4, scale)), x: scale <= 1 ? 0 : z.x, y: scale <= 1 ? 0 : z.y });
  const go = (d: number) => onIndex((index + d + items.length) % items.length);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // Keys typed in a field or an open dropdown belong to it: Escape closes the menu, not the whole viewer.
      const el = e.target instanceof Element ? e.target : null;
      if (e.defaultPrevented || document.querySelector('.modal-select__menu') || el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndex((index + 1) % items.length);
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length);
      else if (e.key === '+' || e.key === '=') setZoom((cur) => ({ ...cur, id: items[index]!.id, scale: Math.min(4, (cur.id === items[index]!.id ? cur.scale : 1) + 0.5) }));
      else if (e.key === '-') setZoom((cur) => ({ id: items[index]!.id, scale: Math.max(1, (cur.id === items[index]!.id ? cur.scale : 1) - 0.5), x: 0, y: 0 }));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [index, items, onClose, onIndex]);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [index]);
  const pointerDown = (e: RPointerEvent) => {
    if (item.kind === 'model' || item.kind === 'pano') return;
    if (z.scale > 1) {
      pan.current = { x: e.clientX, y: e.clientY, ox: z.x, oy: z.y };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } else startX.current = e.clientX;
  };
  const pointerMove = (e: RPointerEvent) => {
    if (!pan.current) return;
    setZoom({ ...z, x: pan.current.ox + e.clientX - pan.current.x, y: pan.current.oy + e.clientY - pan.current.y });
  };
  const pointerUp = (e: RPointerEvent) => {
    pan.current = null;
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };
  const patch = async (body: Record<string, unknown>) => {
    if (!item.photoId) return;
    await api(`/api/projects/${projectId}/photos/${item.photoId}`, { method: 'PATCH', json: { room: item.room, stageId: item.stageId, phase: item.phase, caption: item.caption, ...body } });
    await onChanged();
  };
  // Rendered on the page body, above the app's top bar and side navigation.
  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={item.caption ?? item.fileName}>
      <div className="lightbox-top">
        <span className="lightbox-title">
          <span className="lightbox-count">{`${index + 1} / ${items.length}`}</span>
          <span className="lightbox-caption">{item.caption ?? item.fileName}</span>
        </span>
        <span className="lightbox-actions">
          {zoomable && (
            <>
              <IconButton appearance="subtle" icon={MinusIcon} label={t.zoomOut} isDisabled={z.scale <= 1} onClick={() => setScale(z.scale - 0.5)} />
              <span className="lightbox-zoom" aria-live="polite">{`${Math.round(z.scale * 100)}%`}</span>
              <IconButton appearance="subtle" icon={AddIcon} label={t.zoomIn} isDisabled={z.scale >= 4} onClick={() => setScale(z.scale + 0.5)} />
            </>
          )}
          <a className="lightbox-link" href={mediaSrc(item.url)} target="_blank" rel="noopener noreferrer" aria-label={t.openOriginal} title={t.openOriginal}>
            <LinkExternalIcon label="" />
          </a>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </span>
      </div>
      <div className={`lightbox-stage${z.scale > 1 ? ' is-zoomed' : ''}`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
        <div className="lightbox-media">
          {item.kind === 'model' ? (
            <ModelViewer src={mediaSrc(item.url)} alt={item.caption ?? item.fileName} />
          ) : item.kind === 'pano' ? (
            <PanoViewer src={mediaSrc(item.url)} alt={item.caption ?? item.fileName} />
          ) : item.kind === 'video' ? (
            <video className="lightbox-img" src={mediaSrc(item.url)} controls />
          ) : item.kind === 'audio' ? (
            <div className="lightbox-audio">
              <p>{[t.voiceNote, item.room, item.caption].filter(Boolean).join(' · ')}</p>
              <audio src={mediaSrc(item.url)} controls autoPlay />
            </div>
          ) : (
            <img
              className="lightbox-img"
              src={mediaSrc(item.url)}
              alt={item.caption ?? ''}
              draggable={false}
              onDoubleClick={() => setScale(z.scale > 1 ? 1 : 2)}
              ref={imgRef}
            />
          )}
        </div>
        {items.length > 1 && (
          <>
            <button type="button" className="lightbox-nav is-prev" aria-label={t.previous} onPointerDown={(e) => e.stopPropagation()} onClick={() => go(-1)}>
              <ChevronLeft label="" />
            </button>
            <button type="button" className="lightbox-nav is-next" aria-label={t.next} onPointerDown={(e) => e.stopPropagation()} onClick={() => go(1)}>
              <ChevronRight label="" />
            </button>
          </>
        )}
      </div>
      {items.length > 1 && (
        <div className="lightbox-strip" ref={strip} role="listbox" aria-label={t.title}>
          {items.map((x, i) => (
            <button key={x.id} type="button" role="option" aria-selected={i === index} aria-current={i === index ? 'true' : undefined} className={`lightbox-thumb${i === index ? ' is-current' : ''}`} onClick={() => onIndex(i)} aria-label={`${i + 1}: ${x.caption ?? x.fileName}`}>
              {x.kind === 'model' ? <span className="lightbox-thumb-label">3D</span> : x.kind === 'pano' ? <span className="lightbox-thumb-label">360°</span> : x.kind === 'video' ? <span className="lightbox-thumb-label">▶</span> : x.kind === 'audio' ? <span className="lightbox-thumb-label">{t.voiceShort}</span> : <img src={mediaSrc(x.url)} alt="" loading="lazy" />}
            </button>
          ))}
        </div>
      )}
      <div className="lightbox-foot">
        <span className="muted">{[formatDate(item.takenAt), t.sources[item.source], item.room, item.stage, item.byName].filter(Boolean).join(' · ')}</span>
        {canEdit && item.editable && (
          <span className="lightbox-edit">
            <SelectField id="lb-room" label={t.room} options={[...new Set([...rooms, ...labels.visits.roomSuggestions])].map((r) => ({ key: r, label: r }))} value={item.room} onChange={(room) => void patch({ room })} />
            <SelectField id="lb-stage" label={t.stage} options={stages.map((s) => ({ key: s.id, label: s.name }))} value={item.stageId} onChange={(stageId) => void patch({ stageId })} />
            <SelectField id="lb-phase" label={t.phase} options={[{ key: 'before', label: t.phases.before }, { key: 'after', label: t.phases.after }]} value={item.phase} onChange={(phase) => void patch({ phase })} />
            <Button
              isSelected={item.shared}
              onClick={async () => {
                await api(`/api/projects/${projectId}/photos/share`, { method: 'POST', json: { photoIds: [item.photoId], shared: !item.shared }, quiet: true });
                await onChanged();
                toast((item.shared ? labels.portal.unshareDone : labels.portal.shareDone)(1));
              }}
            >
              {item.shared ? labels.portal.unshare : labels.portal.share}
            </Button>
            {item.kind !== 'model' && item.id !== coverId && (
              <Button
                onClick={async () => {
                  await api(`/api/projects/${projectId}/cover`, { method: 'PUT', json: { photoId: item.photoId } });
                  await onChanged();
                  toast(t.coverSet);
                }}
              >
                {t.makeCover}
              </Button>
            )}
          </span>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Before and after of one room with a slider (Houzz's before-and-after). */
export function BeforeAfter({ room, before, after }: { room: string; before: MediaItem; after: MediaItem }) {
  const [pos, setPos] = useState(50);
  return (
    <figure className="ba">
      <svg className="ba-svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${room}: ${t.phases.before} / ${t.phases.after}`}>
        <defs>
          <clipPath id={`ba-${before.id}`}>
            <rect x={0} y={0} width={(400 * pos) / 100} height={300} />
          </clipPath>
        </defs>
        <image href={mediaSrc(after.url)} x={0} y={0} width={400} height={300} preserveAspectRatio="xMidYMid slice" />
        <image href={mediaSrc(before.url)} x={0} y={0} width={400} height={300} preserveAspectRatio="xMidYMid slice" clipPath={`url(#ba-${before.id})`} />
        <line className="ba-line" x1={(400 * pos) / 100} x2={(400 * pos) / 100} y1={0} y2={300} />
      </svg>
      <input type="range" className="ba-range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.currentTarget.value))} aria-label={t.slider} />
      <figcaption className="ba-caption">
        <span>{t.phases.before}</span>
        <span className="strong">{room}</span>
        <span>{t.phases.after}</span>
      </figcaption>
    </figure>
  );
}
