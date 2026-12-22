import { formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ErrorNotice, Loading } from '../../components/common';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Thread } from '../../lib/inbox';

const t = labels.inbox;
type Person = { kind: 'lead' | 'contact'; id: string; name: string; phone: string | null; city: string | null };

/** "This is someone else": the person writing on Instagram or Messenger is already a lead or contact here. */
export function MoveChatDialog({ chat, current, onClose, onMoved }: { chat: Thread['chats'][number]; current: string; onClose: () => void; onMoved: (target: string) => void }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const people = useQuery({ queryKey: ['inbox-people', q], queryFn: () => api<{ people: Person[] }>(`/api/inbox/people?q=${encodeURIComponent(q)}`), enabled: q.length >= 2 });
  const rows = (people.data?.people ?? []).filter((p) => `${p.kind}:${p.id}` !== current);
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
          <ErrorNotice error={error ?? people.error} />
          <Textfield autoFocus aria-label={t.moveSearch} placeholder={t.moveSearch} value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPicked(null); }} />
          {people.isFetching && !people.data && <Loading />}
          {people.data && rows.length === 0 && <p className="muted">{t.moveNone}</p>}
          {rows.length > 0 && (
            <ul className="inbox-people">
              {rows.map((p) => (
                <li key={`${p.kind}:${p.id}`}>
                  <label className="inbox-person">
                    <input type="radio" name="person" checked={picked?.id === p.id} onChange={() => setPicked(p)} />
                    <span className="inbox-person-main">
                      <span>{p.name}</span>
                      <span className="inbox-row-meta">{[t.kinds[p.kind], formatPhone(p.phone), p.city].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!picked} isLoading={busy} onClick={() => void move()}>{t.moveAction}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
