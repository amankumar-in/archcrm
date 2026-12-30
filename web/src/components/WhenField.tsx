import { labels } from '../labels';
import { IconButton } from '../ui/Button';
import { CrossIcon } from '../ui/icons';
import { dayKey, DayPick, TimePick } from './DayPick';

const t = labels.when;
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

/**
 * One way to say "when" across the app: a date field, and beside it while empty the days most people mean, one press
 * each. Once set, the date and its time stand side by side; press either to change it. `value` is "YYYY-MM-DDTHH:MM", or ''. With
 * `timeOptional` a date can stand alone, as "YYYY-MM-DD".
 */
export function WhenField({ id, label, value, onChange, timeOptional = false, hideLabel = false, disabled = false, clearable = true }: { id: string; label: string; value: string; onChange: (v: string) => void; timeOptional?: boolean; hideLabel?: boolean; disabled?: boolean; /** False where removing the date has its own button, in words. */ clearable?: boolean }) {
  const [day = '', time = ''] = value.split('T');
  const set = (d: string, at: string) => onChange(d && (at || !timeOptional) ? `${d}T${at || '11:00'}` : d);
  const monday = inDays((8 - new Date().getDay()) % 7 || 7);
  const quick: Array<[string, string, string]> = timeOptional
    ? [[t.today, inDays(0), ''], [t.tomorrow, inDays(1), ''], [t.nextMonday, monday, '']]
    : [...(new Date().getHours() < 17 ? ([[t.today5, inDays(0), '17:00']] as Array<[string, string, string]>) : []), [t.tomorrow11, inDays(1), '11:00'], [t.nextMonday, monday, '11:00']];
  return (
    <div className="when" role="group" aria-labelledby={`${id}-label`}>
      <span className={hideLabel ? 'visually-hidden' : 'field-label'} id={`${id}-label`}>{label}</span>
      <span className="when-row">
        <DayPick id={id} label={label} value={day} empty={t.pick} disabled={disabled} onChange={(d) => set(d, time)} />
        {day && !disabled && <TimePick label={t.time} value={time.slice(0, 5)} none={timeOptional ? t.addTime : undefined} onChange={(at) => set(day, at)} />}
        {day && !disabled && clearable && <IconButton spacing="compact" appearance="subtle" icon={CrossIcon} label={t.clear} onClick={() => onChange('')} />}
        {!day && !disabled && quick.map(([text, d, at]) => <button key={text} type="button" className="pick" onClick={() => set(d, at)}>{text}</button>)}
      </span>
    </div>
  );
}
