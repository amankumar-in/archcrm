import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Thread } from '../../lib/inbox';
import { FindPerson, type Person } from './FindPerson';

const t = labels.inbox;

/** "This is someone else": the person writing on Instagram or Messenger is already a lead or contact here. */
export function MoveChatDialog({ chat, current, onClose, onMoved }: { chat: Thread['chats'][number]; current: string; onClose: () => void; onMoved: (target: string) => void }) {
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const move = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ archived: boolean }>(`/api/inbox/chats/${chat.id}/move`, { method: 'POST', quiet: true, json: { kind: picked.kind, id: picked.id } });
      toast(r.archived ? t.movedArchived(picked.name) : t.moved(picked.name));
      onMoved(`${picked.kind}:${picked.id}`);
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['inbox'] });
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
      await queryClient.invalidateQueries({ queryKey: ['contacts'] });
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader hasCloseButton>
        <ModalTitle>{t.moveTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <p>{t.moveBody(t.channels[chat.channel]!)}</p>
          <ErrorNotice error={error} />
          <FindPerson
            without={current}
            onSearch={() => setPicked(null)}
            row={(p, about) => (
              <label className="inbox-person">
                <input type="radio" name="person" checked={picked?.id === p.id} onChange={() => setPicked(p)} />
                {about}
              </label>
            )}
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!picked} isLoading={busy} onClick={() => void move()}>{t.moveAction}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
