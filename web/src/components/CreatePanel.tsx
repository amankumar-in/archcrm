import { IconButton } from '@atlaskit/button/new';
import CrossIcon from '@atlaskit/icon/core/cross';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';

/**
 * The one create panel (HubSpot's "Create [object]"): a single-column drawer on the right, about 600 px, closed with ×
 * or Esc. Every quick create uses it (lead, contact), so creating anything looks and behaves the same.
 * children gets a key that changes on "Create and add another", which gives the form a fresh start.
 */
export function CreatePanel({ title, onClose, children }: { title: string; onClose: () => void; children: (round: number, another: () => void) => ReactNode }) {
  const [round, setRound] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="side-panel create-panel" role="dialog" aria-modal="true" aria-label={title}>
        <header className="side-panel-head">
          <h2>{title}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="side-panel-body">{children(round, () => setRound((r) => r + 1))}</div>
      </section>
    </div>,
    document.body,
  );
}
