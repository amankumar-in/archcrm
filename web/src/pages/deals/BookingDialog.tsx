// Booking a job (HubSpot "Closed won" + Buildertrend "Convert to job"), the one dialog for every place it can start: the
// deal's Won button and stage bar, a card dropped on Booked, an accepted quotation, and Start project on a booked deal.
// It records the booking advance, moves the deal to Booked and starts the project with the accepted quotation.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { projectNumber } from '../../lib/projects';
import { inr2, quoteNumber, type Quotation, type QuoteDetail } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.quotes;
const b = labels.jobBooking;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** The advance a quotation's payment plan asks for first ("50% booking advance"). */
const firstPayment = (q: Quotation | null | undefined) => {
  const m = /^\s*(\d+(?:\.\d+)?)\s*%/m.exec(q?.paymentTerms ?? '');
  return q && m ? String(Math.round((q.total * Number(m[1])) / 100)) : '';
};

interface DealBrief {
  id: string;
  value: number | null;
  advanceAmount: number | null;
}

export function BookingDialog({ deal, quote, accept = false, startOnly = false, onClose }: { deal?: DealBrief; quote?: Quotation; accept?: boolean; startOnly?: boolean; onClose: () => void }) {
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dealId = deal?.id ?? quote?.dealId ?? null;
  const onDeal = Boolean(dealId || quote?.leadId);
  // Opened from the deal: its accepted quotation, if it has one, sets the stages, payment plan, budget and tasks.
  const accepted = useQuery({
    queryKey: ['quotations', 'accepted', dealId],
    enabled: Boolean(!quote && dealId && can('quotations.view')),
    queryFn: async () => {
      const list = await api<{ quotations: Array<{ id: string }> }>(`/api/quotations?dealId=${dealId}&status=accepted`);
      return list.quotations[0] ? (await api<QuoteDetail>(`/api/quotations/${list.quotations[0].id}`)).quotation : null;
    },
  });
  const existing = useQuery({
    queryKey: ['projects', 'deal', dealId],
    enabled: Boolean(dealId && can('projects.view')),
    queryFn: () => api<{ projects: Array<{ id: string; number: number; name: string }> }>(`/api/projects?dealId=${dealId}`),
  });
  const q = quote ?? accepted.data ?? null;
  const has = existing.data?.projects[0] ?? null;
  const [v, setV] = useState({ value: deal?.value ? String(deal.value) : '', advance: null as string | null, receivedOn: today(), mode: 'upi', reference: '', book: onDeal, project: can('projects.create'), startDate: today(), jobType: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const advance = v.advance ?? (deal?.advanceAmount ? String(deal.advanceAmount) : firstPayment(q));
  // A deal that is not being booked has no project to start.
  const starts = can('projects.create') && v.project && !has && (startOnly || !onDeal || v.book);
  const start = { startDate: v.startDate, mode: v.mode, reference: v.reference || null, ...(v.jobType ? { jobType: v.jobType, withStages: v.jobType !== 'custom' } : {}) };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      let projectId = has?.id ?? null;
      if (startOnly) {
        projectId = (await api<{ project: { id: string } }>('/api/projects', { method: 'POST', json: { dealId, setUp: true, ...start } })).project.id;
      } else {
        // A quotation made on a lead: the lead becomes a deal first, so the booking shows on the board, the contact and the dashboard.
        let id = dealId;
        if (!id && quote?.leadId && v.book) id = (await api<{ dealId: string }>(`/api/quotations/${quote.id}/link-deal`, { method: 'POST' })).dealId;
        if (quote && accept) await api(`/api/quotations/${quote.id}/status`, { method: 'POST', json: { status: 'accepted', updateDealValue: true } });
        const amount = Math.round(num(advance));
        if (id && v.book) {
          const d = await api<{ deal: { value: number | null }; pipeline: { stages: Array<{ id: string; kind: string }> } }>(`/api/deals/${id}`);
          const won = d.pipeline.stages.find((s) => s.kind === 'won');
          const value = deal ? num(v.value) : d.deal.value || (quote ? Math.round(workspace?.dealValueIncludesGst ? quote.total : quote.taxable) : 0);
          const res = await api<{ held?: string | null; project?: { id: string } | null; projectError?: string | null }>(`/api/deals/${id}`, {
            method: 'PATCH',
            json: { stageId: won?.id, value, advanceAmount: amount, bookedOn: v.receivedOn, ...(starts ? { startProject: start } : {}) },
          });
          if (res.held) projectId = null;
          else projectId = res.project?.id ?? projectId;
          if (res.projectError) toast(b.notStarted, { description: res.projectError, kind: 'warning', persist: true });
        } else if (starts && quote) {
          const name = /^(quotation|interior work)$/i.test(quote.title.trim()) ? [quote.clientName, quote.siteAddress?.split(',')[0]].filter(Boolean).join(' – ') : quote.title;
          const res = await api<{ project: { id: string } }>('/api/projects', {
            method: 'POST',
            json: { setUp: true, quotationId: quote.id, name, clientName: quote.clientName, clientPhone: quote.clientPhone ?? undefined, siteAddress: quote.clientAddress ?? undefined, contractValue: Math.round(quote.total), advance: amount || null, receivedOn: v.receivedOn, ...start },
          });
          projectId = res.project.id;
        }
      }
      await queryClient.invalidateQueries();
      onClose();
      if (projectId && (starts || startOnly)) navigate(`/app/projects/${projectId}`);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const money = (
    <div className="form-grid form-grid-pair">
      {deal && <MoneyField id="b-value" label={labels.deals.value} required value={v.value} onChange={(value) => setV({ ...v, value })} />}
      <MoneyField id="bk-adv" label={t.advance} required={Boolean(deal)} value={advance} onChange={(x) => setV({ ...v, advance: x })} />
      <TextField id="bk-on" label={t.receivedOn} type="date" value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
      <SelectField id="bk-mode" label={t.mode} options={Object.entries(t.modes).filter(([k]) => k !== 'online').map(([key, label]) => ({ key, label }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
      <TextField id="bk-ref" label={t.paymentRef} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
    </div>
  );
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{startOnly ? labels.projects.startTitle : deal ? labels.deals.bookTitle : t.bookTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          {quote && <p>{t.bookBody(inr2(quote.total))}</p>}
          <ErrorNotice error={error} />
          {!startOnly && money}
          {quote && onDeal && <Checkbox label={t.moveBooked} isChecked={v.book} onChange={(e) => setV({ ...v, book: e.currentTarget.checked })} />}
          {has ? (
            <p>
              {b.already} <Link to={`/app/projects/${has.id}`}>{`${projectNumber(has.number)} ${has.name}`}</Link>
            </p>
          ) : (
            can('projects.create') &&
            (v.book || !onDeal || startOnly) && (
              <>
                {!startOnly && <Checkbox label={t.startProject} isChecked={v.project} onChange={(e) => setV({ ...v, project: e.currentTarget.checked })} />}
                {starts && (
                  <>
                    <div className="form-grid form-grid-pair">
                      <TextField id="bk-start" label={t.projectStart} type="date" value={v.startDate} onChange={(startDate) => setV({ ...v, startDate })} />
                      <SelectField id="bk-type" label={labels.projects.jobType} options={[{ key: '', label: labels.projects.jobTypeAuto }, ...Object.entries(labels.projects.jobTypes).map(([key, label]) => ({ key, label }))]} value={v.jobType} onChange={(x) => setV({ ...v, jobType: x ?? '' })} />
                    </div>
                    <p className="muted">{q ? b.fromQuote(quoteNumber(q.number, q.version)) : b.noQuote}</p>
                    {/* It is a numbered tax document, so the person knows before pressing the button. */}
                    {(num(advance) > 0 || (startOnly && Boolean(deal?.advanceAmount))) && workspace?.gstin && can('invoices.create') && can('invoices.edit') && <p className="muted">{b.advanceInvoice}</p>}
                  </>
                )}
              </>
            )
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={existing.isLoading || accepted.isLoading || (Boolean(deal) && !startOnly && (!num(v.value) || advance === ''))} onClick={() => void run()}>
          {startOnly ? labels.projects.start : starts ? t.book : deal ? labels.deals.markBooked : t.bookOnly}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
