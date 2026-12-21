import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { SelectField } from '../../components/fields';
import { HsAdd, HsCard } from '../../components/HsRecord';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { useSequences, type Enrollment } from '../../lib/sequences';
import { labels } from '../../labels';

const t = labels.sequences;

/** The lead's follow-up sequence: where it is, what runs next, and Stop (HubSpot's sequence card on a contact). */
export function LeadSequenceCard({ leadId, canEdit }: { leadId: string; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const key = ['lead-sequences', leadId];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ enrollments: Enrollment[] }>(`/api/leads/${leadId}/sequences`) });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const list = q.data?.enrollments ?? [];
  const current = list.find((e) => e.status === 'active') ?? list[list.length - 1];
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: key });
    await queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
  };
  return (
    <>
    <HsCard title={t.card} count={list.filter((e) => e.status === 'active').length} empty={current ? undefined : t.none} action={canEdit && current?.status !== 'active' ? <HsAdd label={t.add} onClick={() => setAdding(true)} /> : undefined}>
      <ErrorNotice error={q.error ?? error} />
      {current && (
        <div className="stack">
          <span>
            <strong>{current.name}</strong> <Lozenge appearance={current.status === 'active' ? 'inprogress' : current.status === 'finished' ? 'success' : 'default'}>{t.status[current.status]}</Lozenge>
          </span>
          {current.status === 'active' ? (
            <span className="muted">
              {t.progress(Math.min(current.nextStep + 1, current.steps.length), current.steps.length)}
              {current.nextAt && current.steps[current.nextStep] ? `. ${t.next(t.kinds[current.steps[current.nextStep]!.kind] ?? '', formatDateTime(current.nextAt))}` : ''}
            </span>
          ) : (
            current.stopReason && <span className="muted">{current.stopReason}</span>
          )}
          {canEdit && current.status === 'active' && (
            <span>
              <Button
                spacing="compact"
                onClick={async () => {
                  setError(null);
                  try {
                    await api(`/api/leads/${leadId}/sequences/${current.id}`, { method: 'DELETE' });
                    toast(t.stopped);
                    await refresh();
                  } catch (e) {
                    setError(e as Error);
                  }
                }}
              >
                {t.stop}
              </Button>
            </span>
          )}
        </div>
      )}
    </HsCard>
    {/* Outside the card: an empty card shows only its empty line, not its children. */}
    {adding && <EnrolModal leadId={leadId} onClose={() => setAdding(false)} onDone={refresh} />}
    </>
  );
}

function EnrolModal({ leadId, onClose, onDone }: { leadId: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const sequences = useSequences().data?.sequences ?? [];
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const chosen = sequences.find((s) => s.id === pick);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.add}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {sequences.length ? <SelectField id="seq-pick" label={t.pick} options={sequences.map((s) => ({ key: s.id, label: s.name }))} value={pick ?? ''} onChange={(v) => setPick(v || null)} /> : <p className="muted">{t.noSequences}</p>}
          {chosen && (
            <ol className="stack">
              {chosen.steps.map((s, i) => (
                <li key={i} className="muted">{`${t.day} ${s.day}: ${t.kinds[s.kind]}`}</li>
              ))}
            </ol>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isDisabled={!chosen}
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/leads/${leadId}/sequences`, { method: 'POST', json: { sequenceId: pick } });
              toast(t.enrolled(chosen!.name), { kind: 'success' });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.enrol}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
