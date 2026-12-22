import { CheckMarkIcon } from './icons';

/**
 * One (or several) of a few answers, all in view: words, with a tick on what is chosen. For more than about five
 * answers use TextSelect, for a person PersonSelect, for a date WhenField.
 */
export function Picks<K extends string>({ label, labelledBy, options, value, onChange, disabled }: { /** Read out; not shown. */ label?: string; labelledBy?: string; options: Array<{ key: K; label: string }>; /** The chosen answer, or all of them when several can be. */ value: K | null | undefined | readonly K[]; /** Called with the answer pressed, chosen or not. */ onChange: (key: K) => void; disabled?: boolean }) {
  const on = (k: K) => (Array.isArray(value) ? value.includes(k) : value === k);
  return (
    <span className="line-picks" role="group" aria-label={label} aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button key={o.key} type="button" disabled={disabled} aria-pressed={on(o.key)} className={on(o.key) ? 'pick is-on' : 'pick'} onClick={() => onChange(o.key)}>
          {on(o.key) && <CheckMarkIcon label="" size="small" />}
          {o.label}
        </button>
      ))}
    </span>
  );
}
