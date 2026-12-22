// Pieces both the client's and the vendor's pages use: the firm's header in its colour, documents, quotations, photos.
import { useState } from 'react';
import Lozenge from '../../components/Lozenge';
import { BeforeAfter, Lightbox, Thumb, type MediaItem } from '../../components/media/Gallery';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { inr0 } from '../../lib/quotations';
import { labels } from '../../labels';
import type { ReactNode } from 'react';

const t = labels.portal;

export interface Brand {
  hasLogo: boolean;
  accent: string;
  welcome: string | null;
}
export interface PortalQuote {
  number: string;
  version: number;
  title: string;
  status: string;
  quoteDate: string;
  validUntil: string | null;
  total: number;
  token: string;
}
export interface PortalDocument {
  title: string;
  category: string;
  sentAt: string | null;
  revision: number;
  status: string;
  token: string;
}
export interface PortalPhoto {
  id: string;
  kind: 'photo' | 'render' | 'pano' | 'model';
  caption: string | null;
  room: string | null;
  stage: string | null;
  phase: 'before' | 'after' | null;
  takenAt: string;
}

const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** The firm's name and logo, whose page this is, and the welcome line. */
export function PortalHead({ firm, logo, brand, title, sub }: { firm: string; logo: string; brand: Brand; title: string; sub?: string }) {
  return (
    <header className="portal-head">
      {brand.hasLogo && <img className="portal-logo" src={`${API_URL}${logo}`} alt="" />}
      <div className="portal-head-text">
        <span className="portal-firm">{firm}</span>
        <h1 className="portal-title">{title}</h1>
        {sub && <p className="muted">{sub}</p>}
        {brand.welcome && <p className="portal-welcome">{brand.welcome}</p>}
      </div>
    </header>
  );
}

export function PortalCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="portal-card" aria-labelledby={id}>
      <h2 id={id} className="portal-h2">{title}</h2>
      {children}
    </section>
  );
}

export function QuotesCard({ quotes }: { quotes: PortalQuote[] }) {
  if (!quotes.length) return null;
  const today = todayIst();
  return (
    <PortalCard id="pc-quotes" title={t.quotes}>
      <ul className="tool-list">
        {quotes.map((q) => {
          const state = q.status === 'sent' && q.validUntil && q.validUntil < today ? 'expired' : q.status;
          return (
            <li key={q.token} className="tool-row">
              <span className="tool-main">
                <a href={`/q/${q.token}`} className="strong">{q.title}</a>
                <span className="muted">{[q.number, formatDate(q.quoteDate), state === 'sent' && q.validUntil ? t.validTo(formatDate(q.validUntil)) : null].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="tool-amount strong">{inr0(q.total)}</span>
              <Lozenge appearance={state === 'accepted' ? 'success' : state === 'sent' ? 'inprogress' : 'default'}>{t.quoteStatus[state]}</Lozenge>
            </li>
          );
        })}
      </ul>
    </PortalCard>
  );
}

export function DocumentsCard({ documents }: { documents: PortalDocument[] }) {
  if (!documents.length) return null;
  return (
    <PortalCard id="pc-docs" title={t.documents}>
      <ul className="tool-list">
        {documents.map((d) => (
          <li key={d.token} className="tool-row">
            <span className="tool-main">
              <a href={`/d/${d.token}`} className="strong">{d.title}</a>
              <span className="muted">{[labels.documents.categories[d.category] ?? d.category, d.sentAt ? t.sentOn(formatDate(d.sentAt)) : null].filter(Boolean).join(' · ')}</span>
            </span>
            <Lozenge appearance={d.status === 'approved' ? 'success' : d.status === 'changes_requested' ? 'moved' : 'inprogress'}>{t.documentStatus[d.status]}</Lozenge>
          </li>
        ))}
      </ul>
    </PortalCard>
  );
}

/** The photos the firm chose to share: by room, before and after side by side, and full screen on tap. */
export function PhotosCard({ photos, src }: { photos: PortalPhoto[]; src: (id: string) => string }) {
  const [room, setRoom] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;
  const items: MediaItem[] = photos.map((p) => ({ id: p.id, photoId: null, url: src(p.id), kind: p.kind, source: 'upload', room: p.room, stage: p.stage, stageId: null, phase: p.phase, caption: p.caption, fileName: p.caption ?? p.room ?? t.photos, takenAt: p.takenAt, byName: null, editable: false, shared: true }));
  const rooms = [...new Set(items.map((i) => i.room).filter((r): r is string => Boolean(r)))];
  const shown = room ? items.filter((i) => i.room === room) : items;
  const pairs = rooms
    .filter((r) => !room || r === room)
    .map((r) => ({ r, before: items.find((i) => i.room === r && i.phase === 'before' && i.kind === 'photo'), after: items.find((i) => i.room === r && i.phase === 'after' && (i.kind === 'photo' || i.kind === 'render')) }))
    .filter((p): p is { r: string; before: MediaItem; after: MediaItem } => Boolean(p.before && p.after));
  return (
    <PortalCard id="pc-photos" title={t.photos}>
      {rooms.length > 1 && (
        <div className="stage-tabs" role="tablist" aria-label={t.photos}>
          {[null, ...rooms].map((r) => (
            <button key={r ?? 'all'} type="button" role="tab" aria-selected={room === r} className={`stage-tab${room === r ? ' is-active' : ''}`} onClick={() => setRoom(r)}>
              {r ?? t.allPhotos}
              <span className="stage-tab-count">{r ? items.filter((i) => i.room === r).length : items.length}</span>
            </button>
          ))}
        </div>
      )}
      {pairs.length > 0 && (
        <div className="ba-grid">
          {pairs.map((p) => (
            <BeforeAfter key={p.r} room={p.r} before={p.before} after={p.after} />
          ))}
        </div>
      )}
      <ul className="gallery-grid">
        {shown.map((i, n) => (
          <li key={i.id} className="gallery-cell">
            <button type="button" className="gallery-thumb" onClick={() => setOpen(n)} aria-label={i.caption ?? i.room ?? t.photos}>
              <Thumb item={i} />
            </button>
            <span className="gallery-meta">
              <span className="gallery-caption">{i.caption ?? i.room ?? formatDate(i.takenAt)}</span>
              {(i.caption ?? i.room) && <span className="muted">{formatDate(i.takenAt)}</span>}
            </span>
          </li>
        ))}
      </ul>
      {open !== null && shown[open] && <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} projectId="" canEdit={false} stages={[]} rooms={[]} coverId={null} onChanged={async () => undefined} />}
    </PortalCard>
  );
}
