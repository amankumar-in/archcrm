import { labels } from '../labels';
import { IconButton } from './Button';
import { AddIcon, MinusIcon } from './icons';

/** A number set by pressing − and +, or typed when it is large. The buttons are wide enough for a thumb on site. */
export function Counter({ label, value, onChange, min = 0, max = 500, unit }: { /** What is counted, read out. */ label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; /** Said after the number ("sq ft"). */ unit?: string }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <span className="counter" role="group" aria-label={label}>
      <IconButton appearance="default" isTooltipDisabled icon={MinusIcon} label={labels.counter.less(label)} isDisabled={value <= min} onClick={() => set(value - 1)} />
      <input
        className="counter-n"
        inputMode="numeric"
        aria-label={label}
        value={String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => set(Number(e.currentTarget.value.replace(/\D/g, '')) || min)}
      />
      {unit && <span className="counter-unit">{unit}</span>}
      <IconButton appearance="default" isTooltipDisabled icon={AddIcon} label={labels.counter.more(label)} isDisabled={value >= max} onClick={() => set(value + 1)} />
    </span>
  );
}
