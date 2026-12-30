import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { RecordField, type FoundRecord } from '../../components/RecordSearch';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

const t = labels.mergeLeads;
export interface Duplicate { id: string; number: number; name: string; phone: string | null; email: string | null }

/** Two records for one person become one: the lead being looked at stays, the other's calls, visits, files and tasks move onto it. */
export function MergeLeads({ leadId, name, duplicates, onClose }: { leadId: string; name: string; duplicates: Duplicate[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(duplicates[0] ?? null);
  const [other, setOther] = useState<FoundRecord | null>(null);
  const chosen = other ? { id: other.leadId ?? other.id, name: other.name } : picked;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const merge = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/leads/${leadId}/merge`, { method: 'POST', quiet: true, json: { otherId: chosen.id } });
      await queryClient.invalidateQueries();
      toast(t.done);
      onClose();
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  return (
    <Window onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.title(name)}</ModalTitle>
        <p className="t-detail create-intro">{t.about}</p>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {duplicates.length > 0 && (
            <ul className="merge-list">
              {duplicates.map((d) => (
                <li key={d.id}>
                  <button type="button" aria-pressed={!other && picked?.id === d.id} className={!other && picked?.id === d.id ? 'merge-pick is-on' : 'merge-pick'} onClick={() => { setOther(null); setPicked(d); }}>
                    {[d.name, `L-${String(d.number).padStart(4, '0')}`, formatPhone(d.phone) || d.email].filter(Boolean).join(' · ')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <RecordField id="merge-other" label={duplicates.length ? t.another : t.which} types={['leads']} value={other} onChange={setOther} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={!chosen || chosen.id === leadId} onClick={() => void merge()}>{t.merge}</Button>
      </ModalFooter>
    </Window>
  );
}
