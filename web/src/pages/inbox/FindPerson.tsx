import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { ErrorNotice, Loading } from '../../components/common';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

const t = labels.inbox;
export type Person = { kind: 'lead' | 'contact'; id: string; name: string; phone: string | null; city: string | null };

/** A lead or contact, found by name, phone or email. `row` draws each one found. */
export function FindPerson({ onSearch, without, row }: { onSearch?: () => void; without?: string; row: (p: Person, about: ReactNode) => ReactNode }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  // One letter narrows nothing: until there are two, the people worked on last.
  const asked = q.length >= 2 ? q : '';
  const people = useQuery({ queryKey: ['inbox-people', asked], queryFn: () => api<{ people: Person[] }>(`/api/inbox/people?q=${encodeURIComponent(asked)}`) });
  const rows = (people.data?.people ?? []).filter((p) => `${p.kind}:${p.id}` !== without);
  return (
    <>
      <ErrorNotice error={people.error} />
      <Textfield autoFocus aria-label={t.moveSearch} placeholder={t.moveSearch} value={search} onChange={(e) => { setSearch(e.currentTarget.value); onSearch?.(); }} />
      {people.isFetching && !people.data && <Loading />}
      {people.data && rows.length === 0 && <p className="muted">{t.moveNone}</p>}
      {rows.length > 0 && (
        <ul className="inbox-people">
          {rows.map((p) => (
            <li key={`${p.kind}:${p.id}`}>
              {row(
                p,
                <span className="inbox-person-main">
                  <span>{p.name}</span>
                  <span className="inbox-row-meta">{[t.kinds[p.kind], formatPhone(p.phone) || t.noPhone, p.city].filter(Boolean).join(' · ')}</span>
                </span>,
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Who to write to: pressing someone opens the chat with them, new or old. */
export function NewMessage({ onClose, onPick }: { onClose: () => void; onPick: (target: string) => void }) {
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.newMessage}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <FindPerson
            row={(p, about) => (
              <button type="button" className="inbox-person" disabled={!p.phone} onClick={() => { onPick(`${p.kind}:${p.id}`); onClose(); }}>
                {about}
              </button>
            )}
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
