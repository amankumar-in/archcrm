import { ChevronDownIcon } from '../ui/icons';

/**
 * A choice that changes what you are looking at (a period, an order, a type): words and an arrow, no box.
 * A choice that is part of a form uses SelectField. The menu is the device's own, so it works on a phone.
 */
export function TextSelect<K extends string>({ label, options, value, onChange }: { /** Read out; not shown. */ label: string; options: Array<{ key: K; label: string }>; value: K; onChange: (v: K) => void }) {
  return (
    <span className="text-select">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.currentTarget.value as K)}>
        {options.map((o) => (
          <option key={o.key} value={o.key}>{o.label}</option>
        ))}
      </select>
      <ChevronDownIcon label="" size="small" />
    </span>
  );
}
