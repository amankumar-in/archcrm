import { useEffect, useId, useRef, useState } from 'react';
import { labels } from '../labels';
import { Float } from '../ui/Float';
import { AddIcon, CheckMarkIcon, ChevronDownIcon, EditIcon } from '../ui/icons';

/**
 * A choice that changes what you are looking at (a period, an order, a type): words and an arrow, no box.
 * A choice that is part of a form uses SelectField. The list is the app's own, the same on every computer and phone;
 * arrows, Enter, Esc and typing the first letters work in it. An option with `adds` makes something new instead.
 */
export function TextSelect<K extends string>({ label, options, value, onChange, disabled, startOpen, onDone, className, search }: { /** For a long list of names: a box at its top that narrows it. */ search?: string; /** Read out; not shown. */ label: string; options: Array<{ key: K; label: string; adds?: boolean; icon?: 'edit' }>; value: K; onChange: (v: K) => void; disabled?: boolean; /** Opens at once, for a cell that was just pressed. */ startOpen?: boolean; /** The list has closed, with or without a choice. */ onDone?: () => void; className?: string }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(Boolean(startOpen));
  const chosen = options.findIndex((o) => o.key === value);
  const [at, setAt] = useState(chosen);
  const [words, setWords] = useState('');
  const find = words.trim().toLowerCase();
  const list = find ? options.filter((o) => o.label.toLowerCase().includes(find)) : options;
  const typed = useRef({ text: '', when: 0 });
  useEffect(() => {
    if (startOpen) button.current?.focus();
  }, [startOpen]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, at, id]);
  const show = () => {
    setWords('');
    setAt(Math.max(0, chosen));
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    onDone?.();
  };
  const choose = (i: number) => {
    const o = list[i];
    if (!o) return;
    hide();
    button.current?.focus();
    if (o.key !== value) onChange(o.key);
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      hide();
    } else if (e.key === 'Tab') {
      if (open) hide();
    } else if (e.key === 'Enter' || (e.key === ' ' && !(search && open))) {
      e.preventDefault();
      if (open) choose(at);
      else show();
    } else if (['ArrowDown', 'ArrowUp', ...(search && open ? [] : ['Home', 'End'])].includes(e.key)) {
      e.preventDefault();
      if (!open) return show();
      setAt(e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (!search && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const text = (e.timeStamp - typed.current.when < 800 ? typed.current.text : '') + e.key.toLowerCase();
      typed.current = { text, when: e.timeStamp };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
      if (i < 0) return;
      setAt(i);
      setOpen(true);
    }
  };
  return (
    <span className={`text-select ${className ?? ''}`}>
      <button ref={button} type="button" role="combobox" className="text-select-btn" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-activedescendant={open ? `${id}-${at}` : undefined} disabled={disabled} onClick={() => (open ? hide() : show())} onKeyDown={keys}>
        <span className="text-select-now">{(options[chosen] ?? options[0])?.label}</span>
        <ChevronDownIcon label="" size="small" />
      </button>
      {open && (
        <Float anchor={button} onClose={hide} className="choices">
          {search && (
            <input
              className="choices-search"
              autoFocus
              aria-label={search}
              placeholder={search}
              aria-controls={id}
              aria-activedescendant={`${id}-${at}`}
              value={words}
              onChange={(e) => {
                setWords(e.currentTarget.value);
                setAt(0);
              }}
              onKeyDown={keys}
            />
          )}
          <ul id={id} role="listbox" aria-label={label}>
            {list.map((o, i) => (
              // The keyboard stays on the button; these are moved through from there.
              <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={o.key === value} className={`choice-row${i === at ? ' is-at' : ''}${o.adds ? (list[i - 1]?.adds ? ' is-add is-next' : ' is-add') : ''}`} onPointerMove={() => i !== at && setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>
                {o.adds && (o.icon === 'edit' ? <EditIcon label="" size="small" /> : <AddIcon label="" size="small" />)}
                <span className="fill">{o.label}</span>
                {o.key === value && <CheckMarkIcon label="" size="small" />}
              </li>
            ))}
          </ul>
          {!list.length && <p className="choices-none">{labels.common.noneMatch}</p>}
        </Float>
      )}
    </span>
  );
}
