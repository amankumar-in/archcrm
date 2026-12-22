import { formatPhone } from '../../lib/leads';
import Button, { IconButton } from '../../ui/Button';
import { Label } from '@atlaskit/form';
import { CrossIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { SelectField } from '../../components/fields';
import { HsAdd, HsCard } from '../../components/HsRecord';
import Lozenge from '../../components/Lozenge';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.relations;
const menu = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select' };

interface Relation {
  id: string;
  label: string;
  labelText: string;
  contact: { id: string; name: string; company: string | null; type: string; phone: string | null };
}

/** People linked to this contact and how (HubSpot's association labels): spouse, architect for, referred by. */
export function ContactRelationsCard({ contactId, canEdit, adding, onAdding: setAdding }: { contactId: string; canEdit: boolean; /** Opened from the page's ⋯ too, so an empty list needs no card. */ adding: boolean; onAdding: (on: boolean) => void }) {
  const q = useQuery({ queryKey: ['contact-relations', contactId], queryFn: () => api<{ relations: Relation[]; labels: Array<{ key: string; label: string }> }>(`/api/contacts/${contactId}/relations`) });
  const [error, setError] = useState<Error | null>(null);
  const list = q.data?.relations ?? [];
  return (
    <>
      {list.length > 0 && <HsCard title={t.title} count={list.length} empty={t.none} action={canEdit ? <HsAdd label={t.add} onClick={() => setAdding(true)} /> : undefined}>
        <ErrorNotice error={q.error ?? error} />
        <ul className="hs-assoc-list">
          {list.map((r) => (
            <li key={r.id}>
              <Lozenge>{r.labelText}</Lozenge>
              <Link to={`/app/contacts/${r.contact.id}`}>{r.contact.company ? `${r.contact.name}, ${r.contact.company}` : r.contact.name}</Link>
              {canEdit && (
                <IconButton
                  appearance="subtle"
                  spacing="compact"
                  icon={CrossIcon}
                  label={t.remove(r.contact.name)}
                  onClick={async () => {
                    setError(null);
                    try {
                      await api(`/api/contacts/${contactId}/relations/${r.id}`, { method: 'DELETE' });
                      await q.refetch();
                    } catch (e) {
                      setError(e as Error);
                    }
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      </HsCard>}
      {adding && <LinkModal contactId={contactId} options={q.data?.labels ?? []} onClose={() => setAdding(false)} onDone={() => q.refetch()} />}
    </>
  );
}

function LinkModal({ contactId, options, onClose, onDone }: { contactId: string; options: Array<{ key: string; label: string }>; onClose: () => void; onDone: () => unknown }) {
  const [other, setOther] = useState<{ value: string; label: string } | null>(null);
  const [label, setLabel] = useState<string | null>(options[0]?.key ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.addTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="rel-label" label={t.how} options={options} value={label} onChange={setLabel} />
          <div className="field">
            <Label htmlFor="rel-contact">{t.contact}</Label>
            <AsyncSelect className="is-search"
              inputId="rel-contact"
              cacheOptions
              defaultOptions
              placeholder={t.search}
              value={other}
              onChange={(o) => setOther(o as { value: string; label: string } | null)}
              loadOptions={async (s: string) => {
                const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`);
                return res.contacts.filter((c) => c.id !== contactId).map((c) => ({ value: c.id, label: [c.name, c.company, formatPhone(c.phone)].filter(Boolean).join(' · ') }));
              }}
              {...menu}
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!other || !label}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/contacts/${contactId}/relations`, { method: 'POST', json: { contactId: other!.value, label } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
