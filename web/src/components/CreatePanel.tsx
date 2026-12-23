import Button from '../ui/Button';
import Window, { ModalBody, ModalHeader, ModalTitle } from '../ui/Window';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { labels } from '../labels';
import { useUnsaved } from './Unsaved';

/** A form inside the create window tells it when something has been typed, so closing asks before throwing it away. */
const DirtyContext = createContext<(dirty: boolean) => void>(() => undefined);
export const useMarkDirty = () => useContext(DirtyContext);

/**
 * The one create window: a short form in the middle of the screen, about 600 px wide, used by every quick create
 * (lead, contact), so creating anything looks and behaves the same. Closing a form you have started asks first; Esc
 * on an open dropdown closes only the dropdown (see main.tsx).
 * children gets a key that changes on "Create and add another", which gives the form a fresh start.
 */
export function CreatePanel({ title, intro, onClose, dirty: changed = false, children }: { title: string; intro?: string; onClose: () => void; /** What is in the form differs from how it opened: leaving the page asks too. */ dirty?: boolean; children: (round: number, another: () => void, close: () => void) => ReactNode }) {
  const [round, setRound] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  useUnsaved(changed);
  const tryClose = useCallback(() => (dirty || changed ? setAsking(true) : onClose()), [dirty, changed, onClose]);
  const another = useCallback(() => { setDirty(false); setRound((r) => r + 1); }, []);
  return (
    <Window onClose={tryClose}>
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
        {intro && <p className="t-detail create-intro">{intro}</p>}
      </ModalHeader>
      <ModalBody>
        <DirtyContext.Provider value={setDirty}>{children(round, another, tryClose)}</DirtyContext.Provider>
      </ModalBody>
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
    </Window>
  );
}
