import { IconButton } from '../ui/Button';
import { AddIcon } from '../ui/icons';
import { CrossIcon } from '../ui/icons';
import { FilterIcon } from '../ui/icons';
import { SearchIcon } from '../ui/icons';
import { useEffect, type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';

const p = labels.phone;

/**
 * Phone patterns from Jira, Trello and HubSpot mobile: one search with a single Filter button, active filters as a
 * scrolling chip row, a bottom sheet for the filters themselves, and a floating add button.
 */
/**
 * The one line under a phone list's title: what list this is on the left, search and Filter on the right. A list with
 * nothing to choose from shows the search box itself in that room.
 */
export function PhoneListBar({ picker, search, filterCount = 0, onFilter, action }: { picker?: ReactNode; search?: { value: string; onChange: (v: string) => void; placeholder: string }; filterCount?: number; /** Without it there is nothing to filter by, so no button. */ onFilter?: () => void; /** The add button, where the title has no line of its own. */ action?: ReactNode }) {
  const [open, setOpen] = useState(Boolean(search?.value));
  // The word, not just the icon: testers did not recognise the icon alone.
  const filter = onFilter && (
    <button type="button" className={filterCount ? 'btn ph-filter-word is-selected' : 'btn ph-filter-word'} onClick={onFilter}>
      <FilterIcon label="" color="currentColor" />
      {p.filter}
      {filterCount > 0 && <span className="cnt">{filterCount}</span>}
    </button>
  );
  const box = search && (
    <label className="ph-search-field">
      <SearchIcon label="" color="currentColor" />
      <input autoFocus={Boolean(picker || action)} type="search" inputMode="search" value={search.value} placeholder={search.placeholder} aria-label={search.placeholder} onChange={(e) => search.onChange(e.currentTarget.value)} />
    </label>
  );
  if (!picker && !action) return search || onFilter ? <div className="ph-search">{box || <span className="fill" />}{filter}</div> : null;
  return (
    <>
      <div className="ph-listbar">
        {picker}
        <span className="fill" />
        {search && <IconButton appearance="subtle" icon={open ? CrossIcon : SearchIcon} label={open ? labels.common.close : search.placeholder} isTooltipDisabled onClick={() => { if (open) search.onChange(''); setOpen(!open); }} />}
        {filter}
        {action}
      </div>
      {open && box}
    </>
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
/** footer: 'done' for choices applied as you tap (doneLabel says what you get), 'none' for a menu of actions. */
export function BottomSheet({ open, title, onClose, onClear, footer = 'done', doneLabel, children }: { open: boolean; title: string; onClose: () => void; onClear?: () => void; footer?: 'done' | 'none'; doneLabel?: string; children: ReactNode }) {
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
              {doneLabel ?? p.doneShort}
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
  // A long list, such as every client, shows its first few; the rest open in place.
  const [every, setEvery] = useState(false);
  const shown = every || options.length <= 10 ? options : options.filter((o, i) => i < 8 || value.includes(o.value));
  return (
    <fieldset className="ph-choices">
      <legend>{title}</legend>
      <div className="ph-choice-list">
        {shown.map((o) => {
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
        {shown.length < options.length && <button type="button" className="lk ph-choices-more" onClick={() => setEvery(true)}>{p.showAll(options.length)}</button>}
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
