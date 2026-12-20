import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import type { ReactNode } from 'react';

/** One choice in a radio group, drawn as a card (Zoho's template picker, Buildertrend's estimate start). */
export function ChoiceCard({ selected, onSelect, title, meta, children, disabled }: { selected: boolean; onSelect: () => void; title: ReactNode; meta?: ReactNode; children?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className={`choice-card${selected ? ' is-selected' : ''}`} onClick={onSelect} disabled={disabled}>
      <span className="choice-card-head">
        <span className="choice-card-title">{title}</span>
        {selected && (
          <span className="choice-card-tick">
            <CheckCircleIcon label="" color="currentColor" />
          </span>
        )}
      </span>
      {meta && <span className="choice-card-meta">{meta}</span>}
      {children && <span className="choice-card-body">{children}</span>}
    </button>
  );
}
