import { IconButton } from '@atlaskit/button/new';
import AddIcon from '@atlaskit/icon/core/add';
import CrossIcon from '@atlaskit/icon/core/cross';
import FilterIcon from '@atlaskit/icon/core/filter';
import SearchIcon from '@atlaskit/icon/core/search';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';

const p = labels.phone;

/**
 * Phone patterns from Jira, Trello and HubSpot mobile: one search with a single Filter button, active filters as a
 * scrolling chip row, a bottom sheet for the filters themselves, and a floating add button.
 */
export function PhoneSearchBar({ value, onChange, placeholder, filterCount, onFilter }: { value: string; onChange: (v: string) => void; placeholder: string; filterCount: number; onFilter: () => void }) {
  return (
    <div className="ph-search">
      <label className="ph-search-field">
        <SearchIcon label="" color="currentColor" />
        <input type="search" inputMode="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.currentTarget.value)} />
      </label>
      <button type="button" className={filterCount ? 'ph-filter-btn is-on' : 'ph-filter-btn'} onClick={onFilter} aria-label={filterCount ? p.filtersN(filterCount) : p.filters}>
        <FilterIcon label="" color="currentColor" />
        {filterCount > 0 && <span className="ph-filter-count">{filterCount}</span>}
      </button>
    </div>
  );
}

export function ChipRow({ chips, onClearAll }: { chips: Array<{ key: string; label: string; onRemove: () => void }>; onClearAll?: () => void }) {
  if (!chips.length) return null;
  return (
    <div className="ph-chips" role="list">
      {chips.map((c) => (
        <span key={c.key} className="ph-chip" role="listitem">
          {c.label}
          <button type="button" aria-label={p.remove(c.label)} onClick={c.onRemove}>
            <CrossIcon label="" size="small" color="currentColor" />
          </button>
        </span>
      ))}
      {onClearAll && chips.length > 1 && (
        <button type="button" className="ph-chip-clear" onClick={onClearAll}>
          {p.clearAll}
        </button>
      )}
    </div>
  );
}

/** A sheet that slides up from the bottom (filters, sort, choices), as on Jira and HubSpot mobile. */
/** footer: 'results' for filters (Show results), 'done' for settings applied as you tap, 'none' for a menu of actions. */
export function BottomSheet({ open, title, onClose, onClear, footer = 'results', children }: { open: boolean; title: string; onClose: () => void; onClear?: () => void; footer?: 'results' | 'done' | 'none'; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('ph-sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('ph-sheet-open');
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="ph-sheet-wrap" role="presentation" onClick={onClose}>
      <section className="ph-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="ph-sheet-handle" aria-hidden="true" />
        <header className="ph-sheet-head">
          <h2>{title}</h2>
          {onClear && (
            <button type="button" className="link-button" onClick={onClear}>
              {p.clearAll}
            </button>
          )}
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="ph-sheet-body">{children}</div>
        {footer !== 'none' && (
          <footer className="ph-sheet-foot">
            <button type="button" className="ph-sheet-done" onClick={onClose}>
              {footer === 'done' ? p.doneShort : p.done}
            </button>
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}

/** A group of choices inside a sheet: big tap targets, one tap to pick (or several with multi). */
export function SheetChoices({ title, options, value, onChange, multi = false }: { title: string; options: Array<{ value: string; label: string }>; value: string[]; onChange: (v: string[]) => void; multi?: boolean }) {
  return (
    <fieldset className="ph-choices">
      <legend>{title}</legend>
      <div className="ph-choice-list">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              className={on ? 'ph-choice is-on' : 'ph-choice'}
              onClick={() => onChange(multi ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : on ? [] : [o.value])}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The floating add button, bottom right above the tab bar (Trello, Jira and HubSpot mobile). */
export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return createPortal(
    <button type="button" className="ph-fab" aria-label={label} onClick={onClick}>
      <AddIcon label="" color="currentColor" />
    </button>,
    document.body,
  );
}
