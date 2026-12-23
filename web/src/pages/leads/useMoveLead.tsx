import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { usePipelines, type Pipeline, type Stage } from '../../lib/deals';
import { isEarly, refreshLeads, type Early, type PathLead } from '../../lib/leadPath';
import { formatDate, labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { DayPick } from '../../components/DayPick';
import { Picks } from '../../ui/Picks';
import { BookingDialog } from '../deals/BookingDialog';
import { StageFieldsDialog, missingFields } from '../deals/StageFieldsDialog';

const t = labels.leadPath;

/** Where a lead can be put: a stage before the pipeline, one of the pipeline's, or one of the ways it ends. */
export type MoveTo = Early | 'lost' | 'not_now' | Stage;

export const plusDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

type Window = { kind: 'lost' | 'not_now' | 'book'; lead: PathLead } | { kind: 'fields'; lead: PathLead; stage: Stage };

/**
 * Moving a lead along its path, the same from the stage bar, the board and the list. Before the pipeline a move changes
 * the lead's status; past it, its deal's stage; across the line the server makes the deal, or sets it aside. A stage
 * that needs something asks for it, Lost and Not now ask why and until when, Booked opens the booking window, and every
 * move that can be taken back offers Undo.
 */
export function useMoveLead(pipelines: Pipeline[]) {
  const { can } = useSession();
  const client = useQueryClient();
  const options = useLeadOptions().data;
  const [window, setWindow] = useState<Window | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [ask, confirmWindow] = useConfirm();
  const stageOf = (id: string) => pipelines.flatMap((p) => p.stages).find((s) => s.id === id);
  const nameOf = (stage: string) => stageOf(stage)?.name ?? labelOf(options?.statuses, stage);

  /** Whether this person may put it there, so a stage they cannot use is not offered. */
  const mayMove = (x: PathLead, to: MoveTo): boolean => {
    const target = typeof to === 'string' ? to : to.kind;
    if (x.dealId) {
      if (target === 'open' || target === 'won' || target === 'lost') return can('deals.edit');
      // Back before the pipeline: only one with a lead behind it, and never a booked one.
      return Boolean(x.leadId) && x.kind !== 'won' && can('deals.edit') && can('leads.edit');
    }
    if (target === 'open' || target === 'won') return can('leads.edit') && can('deals.create') && (target === 'open' || can('deals.edit'));
    return can('leads.edit');
  };

  /** Puts it back where it was, if that can be said honestly. */
  const undo = (x: PathLead) => async () => {
    try {
      const old = stageOf(x.stage);
      if (!x.dealId && isEarly(x.stage)) await api(`/api/leads/${x.leadId}`, { method: 'PATCH', quiet: true, json: { status: x.stage } });
      else if (old && !x.dealId) return;
      else if (old) {
        // One that went back before the pipeline has no live deal any more; it returns through its lead.
        const now = x.leadId ? await api<{ deal: { id: string } | null }>(`/api/leads/${x.leadId}`).catch(() => null) : null;
        if (now && !now.deal) await api(`/api/leads/${x.leadId}/convert`, { method: 'POST', quiet: true, json: { stageId: old.id } });
        else await api(`/api/deals/${x.dealId}`, { method: 'PATCH', quiet: true, json: { stageId: old.id } });
      }
    } catch (e) {
      toast((e as Error).message, { kind: 'error' });
    }
    await refreshLeads(client);
  };
  const said = (x: PathLead, where: string) =>
    toast(t.movedTo(x.name, where), { actions: x.kind === 'open' && !(stageOf(x.stage)?.approverIds ?? []).length ? [{ label: labels.home.t.undo, run: () => void undo(x)() }] : [] });

  const toEarly = async (x: PathLead, to: Early) => {
    await api(`/api/leads/${x.leadId}`, { method: 'PATCH', quiet: true, json: { status: to } });
    // On hold from the pipeline, it goes back to the stage it left, so the answer is read rather than assumed.
    await refreshLeads(client);
    if (x.kind === 'not_now' || x.kind === 'lost') toast(t.reopened(x.name));
    else said(x, nameOf(to));
  };
  const toStage = async (x: PathLead, to: Stage, more: Record<string, unknown> = {}) => {
    const res = x.dealId
      ? await api<{ held?: string | null }>(`/api/deals/${x.dealId}`, { method: 'PATCH', quiet: true, json: { stageId: to.id, ...(x.kind === 'won' ? { reopen: true } : {}), ...more } })
      : await api<{ held?: string | null }>(`/api/leads/${x.leadId}/convert`, { method: 'POST', quiet: true, json: { stageId: to.id, ...more } });
    await refreshLeads(client);
    if (res.held) toast(res.held, { kind: 'info' });
    else said(x, to.name);
  };

  /** Resolves when the move is saved, or its window is open. */
  const move = async (x: PathLead, to: MoveTo) => {
    setError(null);
    if ((typeof to === 'string' ? to : to.id) === x.stage) return;
    try {
      if (to === 'lost' || to === 'not_now') return setWindow({ kind: to, lead: x });
      if (typeof to === 'string') return await toEarly(x, to);
      if (to.kind === 'lost') return setWindow({ kind: 'lost', lead: x });
      if (to.kind === 'won') return setWindow({ kind: 'book', lead: x });
      if (x.kind === 'won' && !(await ask({ title: t.reopenTitle, body: t.reopenBody, action: labels.lost.reopen }))) return;
      if (missingFields(to, x).length) return setWindow({ kind: 'fields', lead: x, stage: to });
      await toStage(x, to);
    } catch (e) {
      setError(e as Error);
    }
  };

  /** Many at once: those that need an answer first (a missing field, a booking, someone else's stage) are left and named. */
  const moveMany = async (list: PathLead[], to: MoveTo) => {
    const left: string[] = [];
    let done = 0;
    for (const x of list) {
      const target = typeof to === 'string' ? to : to.id;
      if (target === x.stage) continue;
      if (!mayMove(x, to) || x.kind === 'won' || (typeof to !== 'string' && missingFields(to, x).length)) {
        left.push(x.name);
        continue;
      }
      try {
        if (typeof to === 'string') await api(`/api/leads/${x.leadId}`, { method: 'PATCH', quiet: true, json: { status: to } });
        else if (x.dealId) await api(`/api/deals/${x.dealId}`, { method: 'PATCH', quiet: true, json: { stageId: to.id } });
        else await api(`/api/leads/${x.leadId}/convert`, { method: 'POST', quiet: true, json: { stageId: to.id } });
        done += 1;
      } catch {
        left.push(x.name);
      }
    }
    await refreshLeads(client);
    return { done, left };
  };

  /** Back into play from Lost, Not now or Booked: the stage it was last in, else Contacted. */
  const reopen = async (x: PathLead, last?: string | null) => {
    setError(null);
    if (!x.dealId) return move(x, 'contacted');
    const open = (pipelines.find((p) => p.id === x.pipelineId)?.stages ?? []).filter((s) => s.kind === 'open');
    const to = open.find((s) => s.name === last) ?? open[0];
    if (!to) return;
    if (x.kind === 'won' && !(await ask({ title: t.reopenTitle, body: t.reopenBody, action: labels.lost.reopen }))) return;
    await toStage(x, to).catch((e: Error) => setError(e));
  };

  const close = () => setWindow(null);
  const windows: ReactNode = (
    <>
      <>
        {window?.kind === 'lost' && <LostWindow lead={window.lead} stage={pipelines.find((p) => p.id === window.lead.pipelineId)?.stages.find((s) => s.kind === 'lost')} onClose={close} onSaved={() => { close(); void refreshLeads(client).then(() => said(window.lead, t.lost)); }} />}
        {window?.kind === 'not_now' && <NotNowWindow lead={window.lead} onClose={close} onSaved={(on) => { close(); void refreshLeads(client); toast(t.onHoldUntil(window.lead.name, formatDate(on))); }} />}
        {window?.kind === 'fields' && <StageFieldsDialog lead={window.lead} stage={window.stage} onClose={close} onSave={async (more) => { await toStage(window.lead, window.stage, more); close(); }} />}
        {window?.kind === 'book' && <BookLead lead={window.lead} onClose={close} />}
      </>
      {confirmWindow}
    </>
  );
  return { move, moveMany, reopen, mayMove, windows, error };
}

/** The booking window, for one in the pipeline or one that books straight from the first calls. */
function BookLead({ lead, onClose }: { lead: PathLead; onClose: () => void }) {
  return lead.dealId ? <BookingDialog deal={{ id: lead.dealId, value: lead.value, advanceAmount: null }} onClose={onClose} /> : <BookingDialog leadId={lead.leadId!} onClose={onClose} />;
}

/** Why it was lost: one window for the whole path. In the pipeline it also asks who they chose and when to try again. */
function LostWindow({ lead, stage, onClose, onSaved }: { lead: PathLead; stage?: Stage; onClose: () => void; onSaved: () => void }) {
  const options = useLeadOptions().data;
  const lostReasons = usePipelines().data?.lostReasons ?? [];
  const inPipeline = Boolean(lead.dealId && stage);
  const [reason, setReason] = useState<string | null>(null);
  const [lostTo, setLostTo] = useState('');
  const [note, setNote] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (inPipeline) await api(`/api/deals/${lead.dealId}`, { method: 'PATCH', quiet: true, json: { stageId: stage!.id, lostReason: reason, lostTo: lostTo.trim() || null, revisitOn: again || null, lostComment: note.trim() || undefined } });
      else await api(`/api/leads/${lead.leadId}`, { method: 'PATCH', quiet: true, json: { status: 'unqualified', unqualifiedReason: reason, closeNote: note.trim() || null } });
      onSaved();
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  return (
    <Window onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.lostTitle(lead.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="lost-reason" label={t.reason} required options={inPipeline ? lostReasons : (options?.unqualifiedReasons ?? [])} value={reason} onChange={setReason} inModal />
          {inPipeline && <TextField id="lost-to" label={t.wentWith} value={lostTo} onChange={setLostTo} />}
          <TextAreaField id="lost-note" label={labels.lost.note} value={note} onChange={setNote} rows={2} />
          {inPipeline && <TextField id="lost-again" label={t.contactAgain} type="date" value={again} onChange={setAgain} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="danger" isDisabled={!reason} isLoading={busy} onClick={() => void save()}>{t.markLost}</Button>
      </ModalFooter>
    </Window>
  );
}

/** Not now: the client is real but not ready. The lead comes back by itself on the day chosen, with a Call back task. */
function NotNowWindow({ lead, onClose, onSaved }: { lead: PathLead; onClose: () => void; onSaved: (on: string) => void }) {
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [why, setWhy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Window onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.notNowTitle(lead.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="field" role="group" aria-labelledby="reengage-label">
            <span className="field-label" id="reengage-label">{labels.lost.reengageOn}<span className="required-mark" aria-hidden="true">{' *'}</span></span>
            <span className="line-picks">
              {!date && labels.lost.quickDates.map(([days, label]) => <button key={days} type="button" className="pick" onClick={() => setDate(plusDays(days))}>{label}</button>)}
              <DayPick id="reengage" label={labels.lost.reengageOn} value={date} empty={labels.when.pick} onChange={setDate} />
            </span>
          </div>
          <div className="field">
            <span className="field-label" id="nn-why">{labels.lost.why}</span>
            <Picks labelledBy="nn-why" value={why} onChange={(r) => setWhy(why === r ? null : r)} options={labels.lost.notNowReasons.map((r) => ({ key: r as string, label: r }))} />
          </div>
          <TextAreaField id="notnow-note" label={labels.lost.note} value={note} onChange={setNote} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isDisabled={!date}
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/leads/${lead.leadId}`, { method: 'PATCH', quiet: true, json: { status: 'not_now', reengageOn: date, closeNote: [why, note.trim()].filter(Boolean).join(': ') || null } });
              onSaved(date);
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </Window>
  );
}
