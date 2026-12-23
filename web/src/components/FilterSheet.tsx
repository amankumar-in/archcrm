import { labels } from '../labels';
import { BottomSheet, SheetChoices } from './Phone';

export interface FilterGroup {
  key: string;
  title: string;
  /** Only what the list holds, so nothing chosen comes back empty. */
  options: Array<{ value: string; label: string }>;
  value: string[];
  onChange: (v: string[]) => void;
  /** One answer, such as how many days back. */
  single?: boolean;
}

/** A group with one answer narrows nothing; one already chosen stays, to be taken off. */
export const narrowing = (groups: FilterGroup[]) => groups.filter((g) => g.value.length > 0 || g.options.length > (g.single ? 0 : 1));

/** The values of one kind among the rows, in the order of the choices given. */
export function held<R>(rows: R[], of: (row: R) => string | null | undefined, choices: Array<{ value: string; label: string }>, chosen: string[]) {
  const there = new Set(rows.map(of));
  return choices.filter((c) => there.has(c.value) || chosen.includes(c.value));
}

/** The phone's one filter, on every list: a sheet of choices and a button saying what you get. */
export function FilterSheet({ open, groups, show, onClear, onClose }: { open: boolean; groups: FilterGroup[]; /** "Show 20 quotations". */ show: string; onClear: () => void; onClose: () => void }) {
  return (
    <BottomSheet open={open} title={labels.phone.filters} onClose={onClose} onClear={groups.some((g) => g.value.length) ? onClear : undefined} doneLabel={show}>
      {groups.map((g) => (
        <SheetChoices key={g.key} title={g.title} options={g.options} value={g.value} onChange={g.onChange} multi={!g.single} />
      ))}
    </BottomSheet>
  );
}
