import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { Checkbox } from '@atlaskit/checkbox';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { api } from '../../lib/api';
import { fileUrl } from '../../lib/documents';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';

const t = labels.documents.markup;

interface Reply { id: string; body: string; authorName: string | null; createdAt: string; createdBy: string | null }
export interface Pin extends Reply { revision: number; page: number; x: number; y: number; number: number; resolvedAt: string | null; replies: Reply[] }

/** Every revision's pins, to notice comments left open on an earlier one. */
export const useAllMarkups = (docId: string) => useQuery({ queryKey: ['markups', docId, 'all'], queryFn: () => api<{ pins: Pin[] }>(`/api/documents/${docId}/markups`) });
export const useMarkups = (docId: string, revision: number) =>
  useQuery({ queryKey: ['markups', docId, revision], queryFn: () => api<{ pins: Pin[]; open: number }>(`/api/documents/${docId}/markups?revision=${revision}`) });

/** Places an element at a share of its parent's width and height, through CSS variables (no inline styles). */
const at = (x: number, y: number) => (el: HTMLElement | null) => {
  el?.style.setProperty('--mx', String(x));
  el?.style.setProperty('--my', String(y));
};

/** One page of a PDF, drawn to fit the width it is given (pdf.js). */
function PdfPage({ url, page, onPages }: { url: string; page: number; onPages: (n: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const pdf = await pdfjs.getDocument({ url, withCredentials: true }).promise;
        if (cancelled) return;
        onPages(pdf.numPages);
        const p = await pdf.getPage(Math.min(page, pdf.numPages));
        const el = canvas.current;
        if (!el || cancelled) return;
        const width = el.parentElement?.clientWidth || 800;
        const base = p.getViewport({ scale: 1 });
        const ratio = window.devicePixelRatio || 1;
        const viewport = p.getViewport({ scale: (width / base.width) * ratio });
        el.width = Math.floor(viewport.width);
        el.height = Math.floor(viewport.height);
        const r = p.render({ canvas: el, viewport });
        task = r;
        await r.promise;
      } catch (e) {
        if (!cancelled && (e as Error).name !== 'RenderingCancelledException') setError(e as Error);
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [url, page, onPages]);
  return (
    <>
      <ErrorNotice error={error} />
      <canvas ref={canvas} className="markup-page" aria-label={t.onPage(page)} />
    </>
  );
}

/** Mark up a drawing (Procore, Bluebeam): numbered pins on the page with a comment thread each. */
export function MarkupViewer({ docId, title, revision, revLabel, mime, onClose }: { docId: string; title: string; revision: number; revLabel: string; mime: string | null; onClose: () => void }) {
  const isMobile = useIsMobile();
  const { user, role } = useSession();
  const queryClient = useQueryClient();
  const q = useMarkups(docId, revision);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [draft, setDraft] = useState<{ x: number; y: number; body: string } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const isPdf = mime === 'application/pdf';
  const isImage = Boolean(mime?.startsWith('image/'));
  const url = fileUrl(docId, revision);
  const pins = (q.data?.pins ?? []).filter((p) => showResolved || !p.resolvedAt);
  const onPage = pins.filter((p) => p.page === page);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await queryClient.invalidateQueries({ queryKey: ['markups', docId] });
    } catch (e) {
      setError(e as Error);
    }
  };
  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.markup-pin, .markup-draft')) return;
    const box = e.currentTarget.getBoundingClientRect();
    setActive(null);
    setDraft({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height, body: '' });
  };
  const open = pins.find((p) => p.id === active) ?? null;

  return (
    <ModalDialog onClose={onClose} width="x-large" shouldScrollInViewport={false}>
      <ModalHeader>
        <ModalTitle>{t.title(title, revLabel)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        {!isPdf && !isImage ? (
          <p className="muted">{t.cannot}</p>
        ) : (
          <div className="markup">
            <div className="markup-stage">
              <p className="muted markup-hint">{isMobile ? t.hintPhone : t.hint}</p>
              {isPdf && pages > 1 && (
                <div className="markup-pager">
                  <Button spacing="compact" isDisabled={page <= 1} onClick={() => setPage(page - 1)}>{t.prev}</Button>
                  <span>{t.page(page, pages)}</span>
                  <Button spacing="compact" isDisabled={page >= pages} onClick={() => setPage(page + 1)}>{t.next}</Button>
                </div>
              )}
              {/* The pins sit on a layer the size of the page, so a click's position is a share of the page. */}
              <div className="markup-sheet" role="presentation" onClick={place}>
                {isPdf ? <PdfPage url={url} page={page} onPages={setPages} /> : <img className="markup-page" src={url} alt={title} />}
                {onPage.map((p) => (
                  <button key={p.id} ref={at(p.x, p.y)} type="button" className={`markup-pin${p.resolvedAt ? ' is-resolved' : ''}${active === p.id ? ' is-active' : ''}`} aria-label={t.pin(p.number)} onClick={() => { setDraft(null); setActive(p.id); }}>
                    {p.number}
                  </button>
                ))}
                {draft && (
                  <div ref={at(draft.x, draft.y)} className="markup-draft">
                    <span className="markup-pin is-new" aria-hidden="true">+</span>
                    <form
                      className="markup-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run(async () => {
                          await api(`/api/documents/${docId}/markups`, { method: 'POST', json: { revision, page, x: draft.x, y: draft.y, body: draft.body } });
                          setDraft(null);
                        });
                      }}
                    >
                      <Textfield autoFocus isCompact aria-label={t.what} placeholder={t.what} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.currentTarget.value })} />
                      <span className="quick-actions">
                        <Button spacing="compact" appearance="subtle" onClick={() => setDraft(null)}>{t.cancel}</Button>
                        <Button type="submit" spacing="compact" appearance="primary" isDisabled={!draft.body.trim()}>{t.save}</Button>
                      </span>
                    </form>
                  </div>
                )}
              </div>
            </div>
            <aside className="markup-side" aria-label={t.pins}>
              <div className="markup-side-head">
                <h3>{t.pins}</h3>
                <Checkbox label={t.showResolved} isChecked={showResolved} onChange={() => setShowResolved(!showResolved)} />
              </div>
              {pins.length === 0 ? (
                <p className="muted">{t.none}</p>
              ) : (
                <ol className="markup-list">
                  {pins.map((p) => (
                    <li key={p.id} className={`markup-item${active === p.id ? ' is-active' : ''}`}>
                      <button type="button" className="markup-item-main" onClick={() => { setActive(p.id); setPage(p.page); setDraft(null); }}>
                        <span className={`markup-num${p.resolvedAt ? ' is-resolved' : ''}`}>{p.number}</span>
                        <span className="markup-body">{p.body}</span>
                        <span className="markup-meta">{[p.authorName, formatDateTime(p.createdAt), pages > 1 ? t.onPage(p.page) : null, p.resolvedAt ? t.resolved : null].filter(Boolean).join(' · ')}</span>
                      </button>
                      {open?.id === p.id && (
                        <div className="markup-thread">
                          {p.replies.map((r) => (
                            <p key={r.id} className="markup-reply">
                              <span>{r.body}</span>
                              <span className="markup-meta">{[r.authorName, formatDateTime(r.createdAt)].filter(Boolean).join(' · ')}</span>
                            </p>
                          ))}
                          <form
                            className="markup-reply-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!replyText.trim()) return;
                              void run(async () => {
                                await api(`/api/documents/${docId}/markups/${p.id}/replies`, { method: 'POST', json: { body: replyText } });
                                setReplyText('');
                              });
                            }}
                          >
                            <Textfield isCompact aria-label={t.replyHint} placeholder={t.replyHint} value={replyText} onChange={(e) => setReplyText(e.currentTarget.value)} />
                            <Button type="submit" spacing="compact" isDisabled={!replyText.trim()}>{t.reply}</Button>
                          </form>
                          <span className="quick-actions">
                            <Button spacing="compact" onClick={() => void run(() => api(`/api/documents/${docId}/markups/${p.id}`, { method: 'PATCH', json: { resolved: !p.resolvedAt } }))}>{p.resolvedAt ? t.reopen : t.resolve}</Button>
                            {(p.createdBy === user?.id || role?.key === 'owner') && (
                              <Button spacing="compact" appearance="subtle" onClick={() => void run(async () => { await api(`/api/documents/${docId}/markups/${p.id}`, { method: 'DELETE' }); setActive(null); })}>{t.remove}</Button>
                            )}
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </aside>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button appearance="primary" onClick={onClose}>{t.close}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
