import Button from '@atlaskit/button/new';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextAreaField } from '../../components/fields';
import { SendMark } from '../../components/WaitingList';
import { formatDateTime } from '../../lib/leads';
import { removeAtVisit, saveAtVisit, type Mark, type VisitNote, type VisitRef } from '../../lib/visit-changes';
import { labels } from '../../labels';

const n = labels.visits.notes;
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 60)}…` : s);

/** Notes written at the site. They also show on the lead's timeline. */
export function VisitNotes({ visit, notes, canEdit }: { visit: VisitRef; notes: Array<VisitNote & { mark?: Mark }>; canEdit: boolean }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [editing, setEditing] = useState<{ note: VisitNote; body: string } | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async () => {
    const body = text.trim();
    const id = crypto.randomUUID();
    if (await run(() => saveAtVisit(visit, { kind: 'note.add', method: 'POST', path: '/notes', json: { id, body }, about: short(body), key: `note:${id}`, creates: `note:${id}` }))) setText('');
  };
  const save = async () => {
    if (!editing) return;
    const { note } = editing;
    const body = editing.body.trim();
    if (await run(() => saveAtVisit(visit, { kind: 'note.edit', method: 'PATCH', path: `/notes/${note.id}`, json: { body, base: { body: note.body } }, about: short(body), key: `note:${note.id}` }))) setEditing(null);
  };
  return (
    <div className="stack">
      <ErrorNotice error={error} />
      {canEdit && (
        <div className="stack-sm">
          <TextAreaField id="visit-note" label={n.label} value={text} onChange={setText} hint={n.placeholder} />
          <div className="form-actions">
            <Button appearance="primary" isDisabled={!text.trim()} isLoading={busy && !editing} onClick={() => void add()}>{n.add}</Button>
          </div>
        </div>
      )}
      {notes.length === 0 && <p className="muted">{n.none}</p>}
      {notes.length > 0 && (
        <ul className="visit-notes">
          {notes.map((x) =>
            editing?.note.id === x.id ? (
              <li key={x.id} className="visit-note">
                <TextAreaField id={`visit-note-${x.id}`} label={n.label} value={editing.body} onChange={(body) => setEditing({ ...editing, body })} />
                <div className="form-actions">
                  <Button appearance="primary" isDisabled={!editing.body.trim()} isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
                  <Button appearance="subtle" onClick={() => setEditing(null)}>{labels.common.cancel}</Button>
                </div>
              </li>
            ) : (
              <li key={x.id} className="visit-note">
                <p className="visit-note-body">{x.body}</p>
                <div className="visit-note-foot">
                  <span>{[x.authorName, formatDateTime(x.createdAt)].filter(Boolean).join(' · ')}</span>
                  <SendMark mark={x.mark} />
                  {canEdit && (
                    <>
                      <Button spacing="compact" appearance="subtle" onClick={() => setEditing({ note: x, body: x.body })}>{labels.common.edit}</Button>
                      <Button spacing="compact" appearance="subtle" onClick={() => void run(() => removeAtVisit(visit, { kind: 'note.delete', method: 'DELETE', path: `/notes/${x.id}`, json: { base: { body: x.body } }, about: short(x.body), key: `note:${x.id}` }))}>{labels.common.delete}</Button>
                    </>
                  )}
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
