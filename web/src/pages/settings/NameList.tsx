import { useUnsaved } from '../../components/Unsaved';
import Textfield from '@atlaskit/textfield';
import { useState, type ReactNode } from 'react';
import { ErrorNotice } from '../../components/common';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';

export interface Named {
  id: string;
  name: string;
  color?: string;
  icon?: string | null;
}

/**
 * A short list of the firm's own words (close reasons, contact tags), read as words. Pressing one opens that line
 * to rename or delete it; Add opens an empty one. Boxes appear only while someone is typing.
 */
export function NameList({
  items,
  label,
  addLabel,
  show,
  extra,
  onSave,
  onDelete,
}: {
  items: Named[];
  /** What one of them is called, for the box's accessible name. */
  label: string;
  addLabel: string;
  show?: (item: Named) => ReactNode;
  /** A second choice on the open line, such as a colour. */
  extra?: (draft: Named, set: (patch: Partial<Named>) => void) => ReactNode;
  /** A new one has no id yet. */
  onSave: (draft: Named) => Promise<unknown>;
  onDelete: (item: Named) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<Named | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const was = draft && (draft.id ? items.find((x) => x.id === draft.id) : { name: '', color: 'blue' });
  const changed = Boolean(draft && was && (draft.name !== was.name || (draft.color ?? '') !== (was.color ?? '') || (draft.icon ?? '') !== ((was as Named).icon ?? '')));
  const unsaved = useUnsaved(changed && !busy);
  const open = (next: Named | null) =>
    void unsaved.leave(() => {
      setError(null);
      setDraft(next);
    });
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      setDraft(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const form = (d: Named, item?: Named) => (
    <form
      className="name-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (d.name.trim()) void run(() => onSave({ ...d, name: d.name.trim() }));
      }}
      onKeyDown={(e) => e.key === 'Escape' && open(null)}
    >
      <ErrorNotice error={error} />
      <Textfield isCompact autoFocus aria-label={label} value={d.name} onChange={(e) => setDraft({ ...d, name: e.currentTarget.value })} />
      {extra?.(d, (patch) => setDraft({ ...d, ...patch }))}
      <div className="form-actions">
        <Button appearance="subtle" spacing="compact" onClick={() => open(null)}>{labels.common.cancel}</Button>
        <Button type="submit" appearance="primary" spacing="compact" isLoading={busy} isDisabled={!d.name.trim()}>{labels.common.save}</Button>
        {item && <Button appearance="subtle" spacing="compact" onClick={() => void run(() => onDelete(item))}>{labels.common.delete}</Button>}
      </div>
    </form>
  );
  return (
    <>
      <ul className="name-list">
        {items.map((x) => (
          <li key={x.id}>
            {draft?.id === x.id ? (
              form(draft, x)
            ) : (
              <button type="button" className="name-line" aria-label={`${labels.common.edit}: ${x.name}`} onClick={() => open({ ...x })}>
                {show ? show(x) : <span className="name-word">{x.name}</span>}
              </button>
            )}
          </li>
        ))}
      </ul>
      {draft && !draft.id ? form(draft) : <div><Button spacing="compact" iconBefore={AddIcon} onClick={() => open({ id: '', name: '', color: 'blue' })}>{addLabel}</Button></div>}
    </>
  );
}
