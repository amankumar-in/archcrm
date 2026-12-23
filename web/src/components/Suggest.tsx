import { useRef, useState, type ReactNode } from 'react';
import { Float } from '../ui/Float';

/** Offers names while one is typed; anything else can still be typed. */
export function Suggest({ value, options, onChange, children }: { value: string; options: readonly string[]; onChange: (v: string) => void; children: ReactNode }) {
  const holder = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const text = value.trim().toLowerCase();
  // A name already filled in offers every name again; half a name only those that fit.
  const exact = options.some((o) => o.toLowerCase() === text);
  const list = !text || exact ? options : options.filter((o) => o.toLowerCase().includes(text));
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  return (
    <span
      ref={holder}
      role="presentation"
      className="suggest"
      onClick={() => setOpen(true)}
      onInput={() => {
        setAt(-1);
        setOpen(true);
      }}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        const on = open && list.length > 0;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setOpen(true);
          setAt(Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))));
        } else if (e.key === 'Enter' && on && list[at]) {
          e.preventDefault();
          pick(list[at]);
        } else if (e.key === 'Escape' && on) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      {children}
      {open && list.length > 0 && (
        <Float anchor={holder} onClose={() => setOpen(false)} className="choices">
          <ul role="listbox">
            {list.map((o, i) => (
              <li key={o} role="option" aria-selected={false} className={i === at ? 'choice-row is-at' : 'choice-row'} onPointerMove={() => i !== at && setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                {o}
              </li>
            ))}
          </ul>
        </Float>
      )}
    </span>
  );
}
