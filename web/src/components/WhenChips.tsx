import { useState } from 'react';
import { labels } from '../labels';

const t = labels.when;
const pad = (n: number) => String(n).padStart(2, '0');
/** A date and time as a datetime-local input writes it, in the person's own time. */
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const at = (days: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return local(d);
};
const nextMonday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  d.setHours(11, 0, 0, 0);
  return local(d);
};
const fmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * One way to say "when" across the app: press Today 5 pm, Tomorrow 11 am or Next Monday, or pick a date and time.
 * "Call again tomorrow at 11" is one press instead of four clicks in a calendar. `value` is a datetime-local string
 * ('' for none).
 */
export function WhenChips({ id, label, value, onChange, small = false }: { id: string; label: string; value: string; onChange: (v: string) => void; small?: boolean }) {
  const quick: Array<[string, string]> = [...(new Date().getHours() < 17 ? ([[t.today5, at(0, 17)]] as Array<[string, string]>) : []), [t.tomorrow11, at(1, 11)], [t.nextMonday, nextMonday()]];
  const isQuick = quick.some(([, v]) => v === value);
  const [picking, setPicking] = useState(Boolean(value) && !isQuick);
  const chip = small ? 'chip chip-sm' : 'chip';
  return (
    <div className="when" role="group" aria-labelledby={`${id}-label`}>
      <span className="field-label" id={`${id}-label`}>{label}</span>
      <span className="chips">
        {quick.map(([text, v]) => (
          <button key={text} type="button" className={chip} aria-pressed={value === v && !picking} onClick={() => { setPicking(false); onChange(value === v ? '' : v); }}>
            {text}
          </button>
        ))}
        <button type="button" className={chip} aria-pressed={picking} onClick={() => setPicking(!picking)}>
          {t.pick}
        </button>
        {picking && <input id={id} className="when-input" type="datetime-local" aria-label={label} value={value} onChange={(e) => onChange(e.currentTarget.value)} />}
        {value && !picking && !isQuick && <span className="t-detail">{fmt.format(new Date(value))}</span>}
      </span>
    </div>
  );
}
