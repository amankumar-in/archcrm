// A deal waiting to enter a stage that needs approval: who asked, who can answer, and the answer.
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextAreaField } from '../../components/fields';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.approvals;

export function DealApproval({ dealId, approval }: { dealId: string; approval: { stageName: string; byName: string | null; at: string; canDecide: boolean; mine: boolean; approvers: string[] } }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const answer = async (decision: 'approve' | 'reject' | 'withdraw') => {
    setBusy(decision);
    setError(null);
    try {
      await api(`/api/deals/${dealId}/approval`, { method: 'POST', json: { decision, note: note.trim() || null } });
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(e as Error);
      setBusy(null);
    }
  };
  return (
    <SectionMessage appearance="warning" title={t.waiting(approval.stageName)}>
      <div className="stack-sm">
        <p>{[approval.byName ? t.askedBy(approval.byName, formatDateTime(approval.at)) : null, approval.canDecide ? null : t.waitingOn(approval.approvers.join(', '))].filter(Boolean).join(' ')}</p>
        <ErrorNotice error={error} />
        {approval.canDecide && <TextAreaField id="ap-note" label={t.note} rows={2} value={note} onChange={setNote} />}
        <span className="quick-actions">
          {approval.canDecide && (
            <>
              <Button appearance="primary" isLoading={busy === 'approve'} isDisabled={busy !== null} onClick={() => void answer('approve')}>{t.approve}</Button>
              <Button isLoading={busy === 'reject'} isDisabled={busy !== null} onClick={() => void answer('reject')}>{t.reject}</Button>
            </>
          )}
          {approval.mine && <Button appearance="subtle" isLoading={busy === 'withdraw'} isDisabled={busy !== null} onClick={() => void answer('withdraw')}>{t.withdraw}</Button>}
        </span>
      </div>
    </SectionMessage>
  );
}
