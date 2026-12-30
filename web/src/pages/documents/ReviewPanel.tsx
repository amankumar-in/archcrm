import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextAreaField } from '../../components/fields';
import { PersonSelect } from '../../components/People';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

const t = labels.documents;

export interface Reviewed {
  id: string;
  currentRevision: number;
  reviewerId: string | null;
  reviewStatus: 'waiting' | 'ok' | 'changes' | null;
  reviewRevision: number | null;
  reviewNote: string | null;
}

/** Whether a colleague has this version, or has sent it back: it does not go to the client meanwhile. */
export const heldBack = (d: Reviewed) => d.reviewRevision === d.currentRevision && (d.reviewStatus === 'waiting' || d.reviewStatus === 'changes');

/** Where the colleague's check stands, and their two answers when the colleague is the person looking. */
export function ReviewNotice({ doc, reviewer, onDone }: { doc: Reviewed; reviewer: string | null; onDone: () => void }) {
  const { user } = useSession();
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (!doc.reviewStatus || doc.reviewRevision !== doc.currentRevision) return null;
  const mine = doc.reviewStatus === 'waiting' && doc.reviewerId === user?.id;
  const answer = (decision: 'ok' | 'changes') => void api(`/api/documents/${doc.id}/review`, { method: 'POST', json: { decision, note } }).then(onDone, setError);
  const name = reviewer ?? '';
  return (
    <SectionMessage appearance={doc.reviewStatus === 'ok' ? 'success' : doc.reviewStatus === 'changes' ? 'warning' : 'information'}>
      <p>{mine ? t.checkMine : doc.reviewStatus === 'waiting' ? t.checking(name) : doc.reviewStatus === 'ok' ? t.checked(name) : t.checkAsked(name)}</p>
      {doc.reviewNote && <p className="prewrap-inline">{doc.reviewNote}</p>}
      {mine && (
        <div className="stack-sm">
          <ErrorNotice error={error} />
          {note !== null && <TextAreaField id="review-note" label={t.checkWhat} value={note} onChange={setNote} />}
          <div className="quick-actions">
            {note === null && <Button appearance="primary" onClick={() => answer('ok')}>{t.checkOk}</Button>}
            <Button onClick={() => (note === null ? setNote('') : answer('changes'))}>{t.checkChanges}</Button>
          </div>
        </div>
      )}
    </SectionMessage>
  );
}

export function AskCheck({ id, onClose }: { id: string; onClose: (asked: boolean) => void }) {
  const [who, setWho] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Window onClose={() => onClose(false)} width="small">
      <ModalHeader><ModalTitle>{t.askCheck}</ModalTitle></ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <PersonSelect id="review-who" label={t.askCheckWho} value={who} onChange={setWho} placeholder={t.askCheckWho} />
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={() => onClose(false)}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!who} onClick={() => void api(`/api/documents/${id}/ask-review`, { method: 'POST', json: { reviewerId: who } }).then(() => onClose(true), setError)}>{t.askCheckSend}</Button>
      </ModalFooter>
    </Window>
  );
}
