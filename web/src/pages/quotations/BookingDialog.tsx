// Step 3 of the sales flow (HubSpot "Closed won" + Buildertrend "Convert to job"): one dialog records the
// client's acceptance and the booking advance, moves the deal to Booked and starts the project.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { inr2, type Quotation } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.quotes;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

export function BookingDialog({ q, accept, onClose }: { q: Quotation; accept: boolean; onClose: () => void }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [v, setV] = useState({ advance: '', receivedOn: today(), mode: 'upi', reference: '', book: Boolean(q.dealId), project: can('projects.create'), startDate: today() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      if (accept) await api(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status: 'accepted', updateDealValue: true } });
      const advance = Math.round(num(v.advance));
      if (q.dealId && v.book) {
        const d = await api<{ deal: { value: number | null }; pipeline: { stages: Array<{ id: string; kind: string }> } }>(`/api/deals/${q.dealId}`);
        const won = d.pipeline.stages.find((s) => s.kind === 'won');
        if (won) await api(`/api/deals/${q.dealId}`, { method: 'PATCH', json: { stageId: won.id, advanceAmount: advance, bookedOn: v.receivedOn } });
      }
      let projectId: string | null = null;
      if (v.project) {
        const res = await api<{ project: { id: string } }>('/api/projects', {
          method: 'POST',
          json: q.dealId ? { dealId: q.dealId, startDate: v.startDate } : { name: q.title, clientName: q.clientName, clientPhone: q.clientPhone ?? undefined, siteAddress: q.clientAddress ?? undefined, contractValue: Math.round(q.total), startDate: v.startDate, jobType: 'custom' },
        });
        projectId = res.project.id;
        // Without a deal the advance has nowhere else to go: record it on the project.
        if (!(q.dealId && v.book) && advance > 0) {
          await api(`/api/projects/${projectId}/payments`, { method: 'POST', json: { amount: advance, receivedOn: v.receivedOn, mode: v.mode, reference: v.reference || null, note: `Booking advance, ${q.title}` } });
        }
      }
      await queryClient.invalidateQueries();
      onClose();
      if (projectId) navigate(`/app/projects/${projectId}`);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.bookTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p>{t.bookBody(inr2(q.total))}</p>
          <ErrorNotice error={error} />
          <div className="form-grid form-grid-pair">
            <TextField id="bk-adv" label={t.advance} inputMode="decimal" value={v.advance} onChange={(advance) => setV({ ...v, advance })} />
            <TextField id="bk-on" label={t.receivedOn} type="date" value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
            <SelectField id="bk-mode" label={t.mode} options={Object.entries(t.modes).map(([key, label]) => ({ key, label }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
            <TextField id="bk-ref" label={t.paymentRef} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          </div>
          {q.dealId && <Checkbox label={t.moveBooked} isChecked={v.book} onChange={(e) => setV({ ...v, book: e.currentTarget.checked })} />}
          {can('projects.create') && <Checkbox label={t.startProject} isChecked={v.project} onChange={(e) => setV({ ...v, project: e.currentTarget.checked })} />}
          {v.project && <TextField id="bk-start" label={t.projectStart} type="date" value={v.startDate} onChange={(startDate) => setV({ ...v, startDate })} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void run()}>
          {v.project ? t.book : t.bookOnly}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
