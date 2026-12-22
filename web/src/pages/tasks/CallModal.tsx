import { useQueryClient } from '@tanstack/react-query';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import TextArea from '@atlaskit/textarea';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { toast } from '../../components/Toast';
import { WhenField } from '../../components/WhenField';
import { api } from '../../lib/api';
import { fromLocalInput, useLeadOptions } from '../../lib/leads';
import type { BoardTask } from '../../lib/taskboard';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import { Picks } from '../../ui/Picks';

const r = labels.leadRecord;

/** A call that was promised: a lead's next follow-up, or the follow-up task of one in the pipeline. */
export const isCall = (x: Pick<BoardTask, 'kind' | 'dealId' | 'title'>) => x.kind === 'followup' || (Boolean(x.dealId) && /^follow up with /i.test(x.title));

/**
 * Ticking a call asks how it went, then when to ring next. The answer is logged on the lead, and the line in Tasks
 * moves to the new day, or goes if there is none.
 */
export function CallModal({ task, onClose }: { task: Pick<BoardTask, 'id' | 'kind' | 'title' | 'leadId' | 'dealId'>; onClose: () => void }) {
  const queryClient = useQueryClient();
  const options = useLeadOptions().data;
  const [outcome, setOutcome] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const json = { type: 'call', outcome, body: body.trim(), nextFollowUpAt: fromLocalInput(next) };
      if (task.kind === 'followup') await api(`/api/leads/${task.leadId}/activities`, { method: 'POST', quiet: true, json });
      else {
        // Done first, so the next follow-up is a new task and the one just made keeps its date.
        await api(`/api/tasks/${task.id}`, { method: 'PATCH', quiet: true, json: { status: 'done' } });
        await api(`/api/deals/${task.dealId}/activities`, { method: 'POST', quiet: true, json });
      }
      toast(r.logged.call!);
      await Promise.all(['task-board', 'menu-counts', 'dashboard', 'calendar', 'lead', 'leads', 'deal'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      onClose();
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader hasCloseButton>
        <ModalTitle>{task.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="call-form">
          <div className="field" role="group" aria-label={r.howCall}>
            <span className="field-label">{r.howCall}</span>
            <Picks label={r.howCall} value={outcome} onChange={(k) => setOutcome(outcome === k ? null : k)} options={options?.callOutcomes ?? []} />
          </div>
          <TextArea aria-label={r.placeholders.call} placeholder={r.placeholders.call} value={body} minimumRows={2} resize="vertical" onChange={(e) => setBody(e.currentTarget.value)} />
          <WhenField id="call-next" label={labels.leads.nextFollowUp} value={next} onChange={setNext} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!outcome} isLoading={busy} onClick={() => void save()}>{r.logSave.call}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
