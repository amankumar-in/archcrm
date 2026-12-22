import Button, { IconButton } from '../ui/Button';
import { CrossIcon } from '../ui/icons';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';

/** A form inside the create window tells it when something has been typed, so closing asks before throwing it away. */
const DirtyContext = createContext<(dirty: boolean) => void>(() => undefined);
export const useMarkDirty = () => useContext(DirtyContext);

/**
 * The one create window: a short form in the middle of the screen, about 600 px wide, used by every quick create
 * (lead, contact), so creating anything looks and behaves the same. Closing a form you have started asks first; Esc
 * on an open dropdown closes only the dropdown (see main.tsx).
 * children gets a key that changes on "Create and add another", which gives the form a fresh start.
 */
export function CreatePanel({ title, intro, onClose, children }: { title: string; intro?: string; onClose: () => void; children: (round: number, another: () => void) => ReactNode }) {
  const [round, setRound] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const tryClose = useCallback(() => (dirty ? setAsking(true) : onClose()), [dirty, onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && tryClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tryClose]);
  // The menu that opened this hands the keyboard back to its own button as it closes, so typing went to the page
  // behind and its shortcuts. While this window is open, the keyboard stays in it.
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    const first = () => dialog.current?.querySelector<HTMLElement>('.create-body input:not([type=hidden]), .create-body textarea')?.focus();
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement && document.getElementById('root')?.contains(e.target)) first();
    };
    if (document.activeElement && !dialog.current?.contains(document.activeElement)) first();
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);
  const another = useCallback(() => { setDirty(false); setRound((r) => r + 1); }, []);
  return createPortal(
    <div className="create-wrap" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <section ref={dialog} className="card create-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <header className="create-head">
          <div className="fill">
            <h2 className="create-title">{title}</h2>
            {intro && <p className="t-detail create-intro">{intro}</p>}
          </div>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={tryClose} />
        </header>
        <div className="create-body">
          <DirtyContext.Provider value={setDirty}>{children(round, another)}</DirtyContext.Provider>
        </div>
        {asking && (
          <div className="create-ask" role="alertdialog" aria-label={labels.createPanel.discardTitle}>
            <div className="card create-ask-card">
              <h3 className="card-title">{labels.createPanel.discardTitle}</h3>
              <p className="t-detail">{labels.createPanel.discardBody}</p>
              <div className="create-foot">
                <Button autoFocus onClick={() => setAsking(false)}>{labels.createPanel.keep}</Button>
                <Button appearance="danger" onClick={onClose}>{labels.createPanel.discard}</Button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}
