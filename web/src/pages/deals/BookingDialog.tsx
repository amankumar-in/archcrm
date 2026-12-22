// Booking a job (HubSpot "Closed won" + Buildertrend "Convert to job"), the one dialog for every place it can start: a
// lead's Booked stage, a card dropped on Booked, an accepted quotation, and Start project on a booked lead. It records the
// advance, moves the lead to Booked and starts the project with the accepted quotation. It bills nothing.
import Button from '../../ui/Button';
import { Picks } from '../../ui/Picks';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { contractFromLead, leadValueOf } from '../../lib/lead-value';
import { projectNumber } from '../../lib/projects';
import { paymentSteps } from '../../lib/quote-math';
import { inrFull, quoteNumber, type Quotation, type QuoteDetail } from '../../lib/quotations';
import { SameReference } from '../invoices/SameReference';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.quotes;
const b = labels.jobBooking;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** The advance a quotation's payment schedule asks for first ("50% advance"). */
const firstPayment = (q: Quotation | null | undefined) => {
  return q ? (paymentSteps(q.paymentTerms, q.total)[0]?.amount ?? 0) : 0;
};

interface DealBrief {
  id: string;
  value: number | null;
  advanceAmount: number | null;
}

/** `leadId` is a lead that is not in the pipeline yet: it goes there when the button is pressed, never before. */
export function BookingDialog({ deal, leadId, name, quote, accept = false, startOnly = false, onClose }: { deal?: DealBrief; leadId?: string; name?: string; quote?: Quotation; accept?: boolean; startOnly?: boolean; onClose: () => void }) {
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dealId = deal?.id ?? quote?.dealId ?? null;
  const fromLead = leadId ?? quote?.leadId ?? null;
  // On a project already running it is only the client's yes: the job is booked, and this work is billed on its own.
  const running = Boolean(quote?.projectId && accept);
  const onLead = Boolean(dealId || fromLead) && !running;
  // Opened from the lead: its accepted quotation, if it has one, sets the price, stages, payment schedule, budget and tasks.
  const accepted = useQuery({
    queryKey: ['quotations', 'accepted', dealId],
    enabled: Boolean(!quote && dealId && can('quotations.view')),
    queryFn: async () => {
      const list = await api<{ quotations: Array<{ id: string }> }>(`/api/quotations?dealId=${dealId}&status=accepted`);
      return list.quotations[0] ? (await api<QuoteDetail>(`/api/quotations/${list.quotations[0].id}`)).quotation : null;
    },
  });
  const existing = useQuery({
    queryKey: ['projects', 'deal', dealId ?? fromLead],
    enabled: Boolean(onLead && can('projects.view')),
    queryFn: () => api<{ projects: Array<{ id: string; number: number; name: string }> }>(`/api/projects?${dealId ? `dealId=${dealId}` : `leadId=${fromLead}`}`),
  });
  const q = quote ?? accepted.data ?? null;
  const has = existing.data?.projects[0] ?? null;
  const [v, setV] = useState({ value: deal?.value ? String(deal.value) : '', advance: '', got: null as 'yes' | 'other' | 'no' | null, receivedOn: today(), mode: 'upi', reference: '', ask: !running, book: onLead, project: can('projects.create'), startDate: today(), jobType: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  // What the client agreed: the quotation's total, else the lead's value with GST added when values are kept before GST.
  const leadValue = q ? leadValueOf(workspace, q) : num(v.value);
  const contract = q ? Math.round(q.total) : contractFromLead(workspace, leadValue);
  // The advance the payment schedule asks for. It is offered, never assumed: money is recorded only when the person says it came in.
  const expected = deal?.advanceAmount || firstPayment(q);
  const advance = v.got === 'yes' ? expected : v.got === 'other' ? Math.round(num(v.advance)) : 0;
  const tooMuch = advance > contract && contract > 0;
  // Accepting a quotation that asks for an advance can send the client an advance invoice. Said here, and up to the person.
  const asks = Boolean(quote && accept && (running || v.got === 'no') && Number(quote.retainerPercent) > 0);
  // Money received is kept on the project, so a job with an advance always starts one.
  const starts = can('projects.create') && (v.project || advance > 0) && !has && !running && (startOnly || !onLead || v.book);
  const start = { startDate: v.startDate, mode: v.mode, reference: v.reference || null, ...(v.jobType ? { jobType: v.jobType, withStages: v.jobType !== 'custom' } : {}) };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      let projectId = has?.id ?? null;
      let held: string | null = null;
      if (startOnly) {
        projectId = (await api<{ project: { id: string } }>('/api/projects', { method: 'POST', json: { dealId, setUp: true, ...start } })).project.id;
      } else {
        let id = dealId;
        if (!id && fromLead && v.book) {
          id = quote
            ? (await api<{ dealId: string }>(`/api/quotations/${quote.id}/link-deal`, { method: 'POST' })).dealId
            : (await api<{ deal: { id: string } }>(`/api/leads/${fromLead}/convert`, { method: 'POST', json: { value: leadValue } })).deal.id;
        }
        if (quote && accept) await api(`/api/quotations/${quote.id}/status`, { method: 'POST', json: { status: 'accepted', updateDealValue: true, advanceReceived: !(asks && v.ask) } });
        if (id && v.book) {
          const d = await api<{ pipeline: { stages: Array<{ id: string; kind: string }> } }>(`/api/deals/${id}`);
          const won = d.pipeline.stages.find((s) => s.kind === 'won');
          const res = await api<{ held?: string | null; project?: { id: string } | null; projectError?: string | null }>(`/api/deals/${id}`, {
            method: 'PATCH',
            json: { stageId: won?.id, value: leadValue, advanceAmount: advance, bookedOn: v.receivedOn, ...(starts ? { startProject: start } : {}) },
          });
          held = res.held ?? null;
          projectId = held ? null : (res.project?.id ?? projectId);
          if (res.projectError) toast(b.notStarted, { description: res.projectError, kind: 'warning', persist: true });
        } else if (starts && quote) {
          const title = /^(quotation|interior work)$/i.test(quote.title.trim()) ? [quote.clientName, quote.siteAddress?.split(',')[0]].filter(Boolean).join(' – ') : quote.title;
          const res = await api<{ project: { id: string } }>('/api/projects', {
            method: 'POST',
            json: { setUp: true, quotationId: quote.id, name: title, clientName: quote.clientName, clientPhone: quote.clientPhone ?? undefined, siteAddress: quote.siteAddress || quote.clientAddress || undefined, contractValue: contract, advance: advance || null, receivedOn: v.receivedOn, ...start },
          });
          projectId = res.project.id;
        }
      }
      await queryClient.invalidateQueries();
      onClose();
      if (held) toast(held);
      else if (!startOnly) toast(quote && accept ? b.doneAccepted(quoteNumber(quote.number, quote.version)) : b.doneBooked, { description: advance > 0 ? b.doneAdvance(inrFull(advance)) : undefined });
      if (projectId && (starts || startOnly)) navigate(`/app/projects/${projectId}`);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  // The window is called what the button that opened it said.
  const heading = startOnly || (quote && !accept) ? labels.projects.start : quote ? t.bookOnly : b.title;
  const [key, basis] = workspace?.dealValueIncludesGst ? [b.valueWithGst, b.withGst] : [b.valueBeforeGst, b.beforeGst];
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{name && heading === b.title ? b.titleFor(name) : heading}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {!q && !startOnly && <MoneyField id="b-value" label={key} required value={v.value} onChange={(value) => setV({ ...v, value })} />}
          {contract > 0 && (
            <dl className="details">
              {q && (
                <>
                  <dt>{b.quotation}</dt>
                  <dd>{quoteNumber(q.number, q.version)}</dd>
                </>
              )}
              {startOnly && !q && (
                <>
                  <dt>{b.leadValue(basis)}</dt>
                  <dd>{inrFull(leadValue)}</dd>
                </>
              )}
              <dt>{running ? t.total : b.contract}</dt>
              <dd className="strong">{inrFull(contract)}</dd>
            </dl>
          )}
          {!startOnly && !running && (
            <div className="field">
              <span className="field-label" id="bk-got">{b.advanceAsk}</span>
              <Picks labelledBy="bk-got" value={v.got} onChange={(got) => setV({ ...v, got })} options={[...(expected > 0 ? [{ key: 'yes' as const, label: b.gotYes(inrFull(expected)) }] : []), { key: 'other' as const, label: expected > 0 ? b.gotOther : b.gotSome }, { key: 'no' as const, label: b.gotNo }]} />
            </div>
          )}
          {(v.got === 'yes' || v.got === 'other') && (
            <div className="form-grid form-grid-pair">
              {v.got === 'other' && <MoneyField id="bk-adv" label={t.advance} required value={v.advance} onChange={(x) => setV({ ...v, advance: x })} error={tooMuch ? b.tooMuch : undefined} />}
              <TextField id="bk-on" label={t.receivedOn} type="date" required value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
              <SelectField id="bk-mode" label={t.mode} options={Object.entries(t.modes).filter(([k]) => k !== 'online').map(([k, label]) => ({ key: k, label }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
              <TextField id="bk-ref" label={t.paymentRef} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
            </div>
          )}
          {(v.got === 'yes' || v.got === 'other') && <SameReference reference={v.reference} />}
          {asks && <Checkbox label={b.raiseAdvance(inrFull(firstPayment(quote)))} isChecked={v.ask} onChange={(e) => setV({ ...v, ask: e.currentTarget.checked })} />}
          {quote && onLead && <Checkbox label={t.moveBooked} isChecked={v.book} onChange={(e) => setV({ ...v, book: e.currentTarget.checked })} />}
          {running ? null : has ? (
            <p>
              {b.already} <Link className="lk" to={`/app/projects/${has.id}`}>{`${projectNumber(has.number)} ${has.name}`}</Link>
            </p>
          ) : (
            can('projects.create') &&
            (v.book || !onLead || startOnly) && (
              <>
                {!startOnly && advance === 0 && <Checkbox label={t.startProject} isChecked={v.project} onChange={(e) => setV({ ...v, project: e.currentTarget.checked })} />}
                {starts && (
                  <div className="form-grid form-grid-pair">
                    <TextField id="bk-start" label={t.projectStart} type="date" required value={v.startDate} onChange={(startDate) => setV({ ...v, startDate })} />
                    <SelectField id="bk-type" label={labels.projects.jobType} options={[{ key: '', label: labels.projects.jobTypeAuto }, ...Object.entries(labels.projects.jobTypes).map(([k, label]) => ({ key: k, label }))]} value={v.jobType} onChange={(x) => setV({ ...v, jobType: x ?? '' })} />
                  </div>
                )}
              </>
            )
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={existing.isLoading || accepted.isLoading || (!startOnly && !running && (v.got === null || tooMuch || (v.got === 'other' && !advance) || (onLead && v.book && !leadValue)))} onClick={() => void run()}>
          {heading}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
