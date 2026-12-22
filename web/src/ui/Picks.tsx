/**
 * One (or several) of a few answers, all in view, each with its mark: a circle where one can be chosen, a square where
 * several can. For more than about five answers use TextSelect, for a person PersonSelect, for a date WhenField.
 */
export function Picks<K extends string>({ label, labelledBy, options, value, onChange, disabled }: { /** Read out; not shown. */ label?: string; labelledBy?: string; options: ReadonlyArray<{ key: K; label: string }>; /** The chosen answer, or all of them when several can be. */ value: K | null | undefined | readonly K[]; /** Called with the answer pressed, chosen or not. */ onChange: (key: K) => void; disabled?: boolean }) {
  const many = Array.isArray(value);
  const on = (k: K) => (many ? (value as readonly K[]).includes(k) : value === k);
  return (
    <span className="line-picks" role={many ? 'group' : 'radiogroup'} aria-label={label} aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button key={o.key} type="button" role={many ? 'checkbox' : 'radio'} disabled={disabled} aria-checked={on(o.key)} className={many ? 'choice is-many' : 'choice'} onClick={() => onChange(o.key)}>
          <span className="choice-mark" aria-hidden="true" />
          {o.label}
        </button>
      ))}
    </span>
  );
}
