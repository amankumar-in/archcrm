import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useState, useSyncExternalStore } from 'react';
import { labels } from '../labels';
import { formatDateTime } from '../lib/leads';
import { formatFeetInches } from '../lib/measure';
import { discard, keepMine, keepTheirs, othersCount, ownItems, phoneFile, tryAgain, useOutbox, withDependents, type Clash, type ShownItem } from '../lib/outbox';
import { markOf, type Mark } from '../lib/visit-changes';
import Lozenge from './Lozenge';

const o = labels.offline;

// Opened from the bar, or from the mark on any item that was not sent.
let open = false;
const listeners = new Set<() => void>();
const setOpen = (v: boolean) => {
  open = v;
  listeners.forEach((l) => l());
};
export const openWaitingList = () => setOpen(true);

const looks: Record<Mark, 'default' | 'inprogress' | 'removed' | 'moved'> = { waiting: 'default', sending: 'inprogress', failed: 'removed', conflict: 'moved' };

/** Beside anything that is not sent yet. Not sent and changed by someone else open the list to sort it out. */
export function SendMark({ mark }: { mark?: Mark }) {
  if (!mark) return null;
  const tag = <Lozenge appearance={looks[mark]}>{o.marks[mark]}</Lozenge>;
  return mark === 'failed' || mark === 'conflict' ? (
    <button type="button" className="send-mark" onClick={openWaitingList}>
      {tag}
    </button>
  ) : (
    <span className="send-mark">{tag}</span>
  );
}

function kindOf(i: ShownItem) {
  if (i.kind !== 'other') return o.kinds[i.kind]!;
  return o.kinds[/activities$/.test(i.path) ? 'activity' : /\/tasks/.test(i.path) ? 'task' : /reports$/.test(i.path) ? 'report' : 'other']!;
}

function shown(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return o.list.blank;
  if (typeof value === 'boolean') return value ? o.list.yes : o.list.no;
  if (typeof value === 'number' && field.endsWith('Ft')) return formatFeetInches(value);
  if (field === 'kind') return labels.visits.features.kinds[String(value)] ?? String(value);
  if (field === 'status') return labels.visits.status[String(value)] ?? String(value);
  if (field === 'result') return labels.visits.results[String(value)] ?? String(value);
  if (field.endsWith('At')) return formatDateTime(String(value));
  return Array.isArray(value) ? value.join(', ') : String(value);
}

/** Both values side by side, so the person can choose. */
function Differences({ item }: { item: ShownItem }) {
  const c = item.conflict!;
  const closed: Clash[] =
    c.kind === 'closed' && c.current
      ? item.kind === 'complete'
        ? [{ field: 'result', was: null, yours: item.json?.result, theirs: c.current.result }, { field: 'outcome', was: null, yours: item.json?.outcome, theirs: c.current.outcome }]
        : [{ field: 'status', was: null, yours: 'checked_in', theirs: c.current.status }, { field: 'checkInAt', was: null, yours: new Date(item.at).toISOString(), theirs: c.current.checkInAt }]
      : [];
  const rows = [...(c.clashes ?? []), ...closed];
  if (!rows.length) return null;
  const deleting = c.kind === 'edited';
  return (
    <table className="waiting-diff">
      <thead>
        <tr>
          <th scope="col">{o.list.field}</th>
          {!deleting && <th scope="col">{o.list.mine}</th>}
          <th scope="col">{o.list.theirs}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.field}>
            <th scope="row">{r.label ?? o.fields[r.field] ?? r.field}</th>
            {!deleting && <td>{shown(r.field, r.yours)}</td>}
            <td>{shown(r.field, r.theirs)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export async function saveFileToPhone(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Row({ item }: { item: ShownItem }) {
  const [removing, setRemoving] = useState(false);
  const mark = markOf(item)!;
  const more = withDependents(item.id).length - 1;
  return (
    <li className="waiting-item">
      <div className="waiting-head">
        <span className="waiting-name">{[kindOf(item), item.about].filter(Boolean).join(': ')}</span>
        <Lozenge appearance={looks[mark]}>{item.sending && item.percent != null ? `${o.marks.sending} ${item.percent}%` : o.marks[mark]}</Lozenge>
      </div>
      <span className="waiting-sub">{[item.visitName, o.list.savedAt(formatDateTime(new Date(item.at).toISOString()))].filter(Boolean).join(' · ')}</span>
      {item.error && <p className="waiting-error">{item.error}</p>}
      {item.conflict && <Differences item={item} />}
      {removing ? (
        <div className="waiting-actions">
          <p className="waiting-warn">{o.list.removeWarn(more)}</p>
          <Button spacing="compact" appearance="danger" onClick={() => void discard(item.id)}>{o.list.removeSure}</Button>
          <Button spacing="compact" appearance="subtle" onClick={() => setRemoving(false)}>{labels.common.cancel}</Button>
        </div>
      ) : (
        <div className="waiting-actions">
          {item.conflict?.canForce && <Button spacing="compact" appearance="primary" onClick={() => void keepMine(item.id)}>{o.list.keepMine}</Button>}
          {item.conflict && <Button spacing="compact" onClick={() => void keepTheirs(item.id)}>{o.list.keepTheirs}</Button>}
          {item.state === 'failed' && <Button spacing="compact" onClick={() => void tryAgain([item.id])}>{o.list.tryAgain}</Button>}
          {item.file && <Button spacing="compact" appearance="subtle" onClick={() => void phoneFile(item.id).then((f) => f && saveFileToPhone(f))}>{o.list.saveFile}</Button>}
          {!item.conflict && !item.sending && <Button spacing="compact" appearance="subtle" onClick={() => setRemoving(true)}>{o.list.remove}</Button>}
        </div>
      )}
    </li>
  );
}

/** Everything still on this phone, with its state and what can be done about it (CompanyCam's Upload Status). */
export function WaitingList() {
  const isOpen = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => open,
  );
  const all = useOutbox();
  const mine = ownItems(all);
  const others = othersCount(all);
  return (
    <ModalTransition>
      {isOpen && (
        <ModalDialog onClose={() => setOpen(false)} width="medium">
          <ModalHeader hasCloseButton>
            <ModalTitle>{o.list.title}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            {mine.length ? <p className="muted">{o.list.warning}</p> : <p>{o.list.empty}</p>}
            <ul className="waiting-list">
              {mine.map((i) => (
                <Row key={i.id} item={i} />
              ))}
            </ul>
            {others > 0 && <p className="muted">{o.list.others(others)}</p>}
          </ModalBody>
          <ModalFooter>
            {mine.some((i) => i.state !== 'conflict') && <Button onClick={() => void tryAgain(mine.map((i) => i.id))}>{o.list.tryAll}</Button>}
            <Button appearance="primary" onClick={() => setOpen(false)}>{labels.common.close}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </ModalTransition>
  );
}
