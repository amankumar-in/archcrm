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

export function BookingDialog({ q, accept, includesGst, onClose }: { q: Quotation; accept: boolean; includesGst: boolean; onClose: () => void }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // The advance the quotation's payment plan asks for first ("50% booking advance").
  const first = /^\s*(\d+(?:\.\d+)?)\s*%/m.exec(q.paymentTerms ?? '');
  const suggested = first ? String(Math.round((q.total * Number(first[1])) / 100)) : '';
  const [v, setV] = useState({ advance: suggested, receivedOn: today(), mode: 'upi', reference: '', book: Boolean(q.dealId || q.leadId), project: can('projects.create'), startDate: today() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      // A quotation made on a lead: the lead becomes a deal first, so the booking shows on the board, the contact and the dashboard.
      let dealId = q.dealId;
      if (!dealId && q.leadId && v.book) dealId = (await api<{ dealId: string }>(`/api/quotations/${q.id}/link-deal`, { method: 'POST' })).dealId;
      if (accept) await api(`/api/quotations/${q.id}/status`, { method: 'POST', json: { status: 'accepted', updateDealValue: true } });
      const advance = Math.round(num(v.advance));
      if (dealId && v.book) {
        const d = await api<{ deal: { value: number | null }; pipeline: { stages: Array<{ id: string; kind: string }> } }>(`/api/deals/${dealId}`);
        const won = d.pipeline.stages.find((s) => s.kind === 'won');
        if (won) await api(`/api/deals/${dealId}`, { method: 'PATCH', json: { stageId: won.id, advanceAmount: advance, bookedOn: v.receivedOn, ...(d.deal.value ? {} : { value: Math.round(includesGst ? q.total : q.taxable) }) } });
      }
      let projectId: string | null = null;
      if (v.project) {
        const res = await api<{ project: { id: string } }>('/api/projects', {
          method: 'POST',
          json: dealId ? { dealId, startDate: v.startDate } : { name: /^(quotation|interior work)$/i.test(q.title.trim()) ? [q.clientName, q.siteAddress?.split(',')[0]].filter(Boolean).join(' – ') : q.title, clientName: q.clientName, clientPhone: q.clientPhone ?? undefined, siteAddress: q.clientAddress ?? undefined, contractValue: Math.round(q.total), startDate: v.startDate },
        });
        projectId = res.project.id;
        // Every way into a project runs the same set-up: the job's stages, the payment plan from the quotation's terms, then
        // the accepted quotation becomes the budget and the tasks per trade (best effort; each can be redone on the project).
        await api(`/api/projects/${projectId}/setup-from-quote`, { method: 'POST', json: { quotationId: q.id } });
        await api(`/api/projects/${projectId}/budget/from-quote`, { method: 'POST' }).catch(() => undefined);
        await api(`/api/projects/${projectId}/tasks/from-quote`, { method: 'POST' }).catch(() => undefined);
        // Without a deal the advance has nowhere else to go: record it on the project.
        if (!(dealId && v.book) && advance > 0) {
          await api(`/api/projects/${projectId}/payments`, { method: 'POST', json: { amount: advance, receivedOn: v.receivedOn, mode: v.mode, reference: v.reference || null, note: `Booking advance, ${q.title}` } });
        }
        // The advance gets its GST paper the same day: a tax invoice for the booking instalment, settled by the advance
        // (a receipt for the client, and it shows in Invoices). Best effort; it can be raised from the project too.
        if (advance > 0) {
          try {
            const pd = await api<{ milestones: Array<{ id: string }> }>(`/api/projects/${projectId}`);
            const first = pd.milestones[0];
            if (first) {
              const inv = await api<{ invoice: { id: string } }>('/api/invoices', { method: 'POST', json: { kind: 'tax', projectId, milestoneId: first.id } });
              await api(`/api/invoices/${inv.invoice.id}/issue`, { method: 'POST' });
              await api(`/api/invoices/${inv.invoice.id}/apply-payments`, { method: 'POST' });
            }
          } catch {
            // Left for the team to raise from the project's Money tab.
          }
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
          {(q.dealId || q.leadId) && <Checkbox label={t.moveBooked} isChecked={v.book} onChange={(e) => setV({ ...v, book: e.currentTarget.checked })} />}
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
