// Pictures on the quotation (PandaDoc's images in a quote, the leader's research): the designer's renders, 360° views and
// 3D models, and site photos, from the quote's project, deal and lead. Shown on the editor, the sent quotation and the
// client's page in the same full-screen viewer as the project gallery; the team picks which ones the client sees.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { Lightbox, type MediaItem, Thumb } from '../../components/media/Gallery';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.quoteVisuals;
const m = labels.media;

interface Visual {
  id: string;
  kind: MediaItem['kind'];
  room: string | null;
  caption: string | null;
  fileName: string;
  source: 'upload' | 'visit' | 'document';
  takenAt: string;
  url: string;
}

const asItem = (v: Visual): MediaItem => ({ id: v.id, photoId: null, url: v.url, kind: v.kind, source: v.source, room: v.room, stage: null, stageId: null, phase: null, caption: v.caption, fileName: v.fileName, takenAt: v.takenAt, byName: null, editable: false, shared: false });

function Strip({ items, title, action, card }: { items: Visual[]; title: string; action?: React.ReactNode; card?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = items.map(asItem);
  const body = (
    <>
      <ul className="gallery-grid quote-visuals">
        {list.map((i, n) => (
          <li key={i.id} className="gallery-cell">
            <button type="button" className="gallery-thumb" onClick={() => setOpen(n)} aria-label={i.caption ?? i.fileName}>
              <Thumb item={i} />
              {i.kind !== 'photo' && (
                <span className="gallery-badges">
                  <span className="gallery-badge">{m.kinds[i.kind]}</span>
                </span>
              )}
            </button>
            {(i.caption || i.room) && <span className="gallery-caption">{i.caption ?? i.room}</span>}
          </li>
        ))}
      </ul>
      {open !== null && list[open] && <Lightbox items={list} index={open} onIndex={setOpen} onClose={() => setOpen(null)} projectId="" canEdit={false} stages={[]} rooms={[]} coverId={null} onChanged={async () => undefined} />}
    </>
  );
  // The client's page uses its own card style; the app uses a panel.
  return card ? (
    <section className="cq-card" aria-labelledby="cq-visuals">
      <h2 id="cq-visuals" className="cq-h2">{title}</h2>
      {body}
    </section>
  ) : (
    <Panel title={title} actions={action}>
      {body}
    </Panel>
  );
}

/** On the quotation editor and the sent quotation: what the client will see, and Choose pictures. */
export function QuoteVisuals({ quoteId, canEdit }: { quoteId: string; canEdit: boolean }) {
  const [picking, setPicking] = useState(false);
  const q = useQuery({ queryKey: ['quote-media', quoteId], queryFn: () => api<{ shown: Visual[]; pool: Visual[]; picked: boolean }>(`/api/quotations/${quoteId}/media`) });
  if (!q.data || (q.data.pool.length === 0 && !canEdit)) return null;
  const { shown, pool } = q.data;
  const choose = canEdit && pool.length > 0 ? <Button spacing="compact" onClick={() => setPicking(true)}>{t.choose}</Button> : undefined;
  return (
    <>
      {shown.length > 0 ? (
        <Strip items={shown} title={t.title} action={choose} />
      ) : (
        <Panel title={t.title} actions={choose}>
          <p className="muted">{pool.length ? t.noneShown : t.nonePool}</p>
        </Panel>
      )}
      {picking && <PickModal quoteId={quoteId} pool={pool} shown={shown} onClose={() => setPicking(false)} />}
    </>
  );
}

function PickModal({ quoteId, pool, shown, onClose }: { quoteId: string; pool: Visual[]; shown: Visual[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [ids, setIds] = useState<string[]>(shown.map((s) => s.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>{t.choose}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <p className="muted">{t.chooseHint}</p>
        <ul className="gallery-grid quote-visuals-pick">
          {pool.map((v) => {
            const on = ids.includes(v.id);
            return (
              <li key={v.id} className={`gallery-cell${on ? ' is-picked' : ''}`}>
                <span className="gallery-thumb">
                  <Thumb item={asItem(v)} />
                  {v.kind !== 'photo' && (
                    <span className="gallery-badges">
                      <span className="gallery-badge">{m.kinds[v.kind]}</span>
                    </span>
                  )}
                </span>
                <Checkbox label={v.caption ?? v.room ?? m.sources[v.source]} isChecked={on} onChange={(e) => setIds(e.currentTarget.checked ? [...ids, v.id] : ids.filter((x) => x !== v.id))} />
              </li>
            );
          })}
        </ul>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/quotations/${quoteId}/media`, { method: 'PUT', json: { ids } });
              await queryClient.invalidateQueries({ queryKey: ['quote-media', quoteId] });
              toast(t.saved(ids.length));
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** On the client's quotation page. */
export function ClientQuoteVisuals({ token }: { token: string }) {
  const q = useQuery({ queryKey: ['client-quote-media', token], queryFn: () => api<{ items: Visual[] }>(`/api/public/quotations/${token}/media`) });
  if (!q.data?.items.length) return null;
  return <Strip items={q.data.items} title={t.clientTitle} card />;
}
