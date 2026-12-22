// "Draft with AI" on a site visit, and what the team should check on the draft it makes
// (docs/research/ai-notes-and-quotes.md, AIQ-01 to AIQ-06). Rates only ever come from the firm's own catalogue.
import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextAreaField } from '../../components/fields';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { useNewQuote, useQuoteCatalogue } from '../../lib/quotations';
import { useSession } from '../../session/SessionProvider';

const t = labels.aiQuote;

export function AiDraftDialog({ visitId, onClose }: { visitId: string; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const newQuote = useNewQuote();
  const tiers = (useQuoteCatalogue().data?.tiers ?? []).filter((x) => x.active);
  const [tierId, setTierId] = useState<string | null>(null);
  const [wants, setWants] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async (make: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await make();
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  const draft = () =>
    run(async () => {
      const res = await api<{ quotation: { id: string } }>('/api/ai/quotation', { method: 'POST', json: { visitId, tierId, wants } });
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      navigate(`/app/quotations/${res.quotation.id}`);
    });
  return (
    <ModalDialog onClose={() => !busy && onClose()} width="medium">
      <ModalHeader>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{t.intro}</p>
          {tiers.length > 0 && <SelectField id="ai-quote-tier" label={t.tier} options={tiers.map((x) => ({ key: x.id, label: x.name }))} value={tierId} onChange={setTierId} clearable placeholder={t.anyTier} />}
          <TextAreaField id="ai-quote-wants" label={t.wants} hint={t.wantsHint} value={wants} onChange={setWants} rows={3} />
          {busy && <p className="muted" role="status">{t.working}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" isDisabled={busy} onClick={onClose}>{labels.common.cancel}</Button>
        {error && <Button isDisabled={busy} onClick={() => void run(() => newQuote({ visitId }))}>{t.ordinary}</Button>}
        <Button appearance="primary" isLoading={busy} onClick={() => void draft()}>{t.make}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Shown above a draft the AI made, to the team only, until someone has checked it. */
export function AiDraftNote({ quotationId }: { quotationId: string }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const key = ['quotation-ai-note', quotationId];
  const query = useQuery({ queryKey: key, queryFn: () => api<{ note: { notPriced: Array<{ room: string | null; what: string }>; toCheck: string[] } | null }>(`/api/ai/quotation/${quotationId}`) });
  const [error, setError] = useState<Error | null>(null);
  const note = query.data?.note;
  if (!note) return null;
  const done = async () => {
    try {
      await api(`/api/ai/quotation/${quotationId}`, { method: 'DELETE' });
      queryClient.setQueryData(key, { note: null });
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <>
      <ErrorNotice error={error} />
      <SectionMessage appearance="information" title={t.noteTitle} actions={can('quotations.edit') ? [<SectionMessageAction key="done" onClick={() => void done()}>{t.checked}</SectionMessageAction>] : []}>
        <p>{t.noteBody}</p>
        {note.notPriced.length > 0 && (
          <>
            <p>{t.notPriced}</p>
            <ul className="plain-list">
              {note.notPriced.map((x, i) => (
                <li key={i}>{x.room ? `${x.what} (${x.room})` : x.what}</li>
              ))}
            </ul>
          </>
        )}
        {note.toCheck.length > 0 && (
          <>
            <p>{t.toCheck}</p>
            <ul className="plain-list">
              {note.toCheck.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        )}
      </SectionMessage>
    </>
  );
}
