import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { TextAreaField, TextField } from '../../components/fields';
import { PersonSelect } from '../../components/People';
import { MoreActions } from '../../components/Record';
import { toast } from '../../components/Toast';
import { WhenField } from '../../components/WhenField';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDateTime, fromLocalInput } from '../../lib/leads';
import { visitNumber, type VisitSummary } from '../../lib/visits';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { Picks } from '../../ui/Picks';

const v = labels.visits;

/** The server's rule, for a visit opened on its own: its time has passed and it was never closed. */
export const isOverdue = (x: { status: string; scheduledAt: string; durationMinutes: number }) =>
  (x.status === 'scheduled' && new Date(x.scheduledAt).getTime() + x.durationMinutes * 60_000 < Date.now()) || (x.status === 'checked_in' && new Date(x.scheduledAt).getTime() < new Date().setHours(0, 0, 0, 0));

export interface Finish {
  outcome: string;
  nextStep: string;
  result: string;
  /** Who does the next step; it becomes their task. */
  nextFor: string | null;
  /** A datetime-local value, when the result is "Rescheduled". */
  rescheduleAt: string;
}
export const emptyFinish: Finish = { outcome: '', nextStep: '', nextFor: null, result: 'measured', rescheduleAt: '' };
/** A measured visit speaks for itself; anything else needs its reason. */
export const canFinish = (f: Finish) => (f.result === 'measured' || Boolean(f.outcome.trim())) && (f.result !== 'rescheduled' || Boolean(f.rescheduleAt));

/** What completing a visit asks, the same on the visit's page and in the window opened from the list. */
export function CompleteFields({ value, onChange }: { value: Finish; onChange: (f: Finish) => void }) {
  const { user } = useSession();
  return (
    <>
      <div className="field">
        <span className="field-label" id="c-result">{v.result}</span>
        <Picks labelledBy="c-result" options={Object.entries(v.results).map(([key, label]) => ({ key, label }))} value={value.result} onChange={(result) => onChange({ ...value, result })} />
      </div>
      {value.result === 'rescheduled' && <WhenField id="c-new" label={v.newTime} value={value.rescheduleAt} onChange={(rescheduleAt) => onChange({ ...value, rescheduleAt })} />}
      <TextAreaField id="c-outcome" label={value.result === 'measured' ? v.outcomeNote : v.outcome} required={value.result !== 'measured'} rows={1} value={value.outcome} onChange={(outcome) => onChange({ ...value, outcome })} />
      <TextField id="c-next" label={v.nextStep} value={value.nextStep} onChange={(nextStep) => onChange({ ...value, nextStep })} />
      {value.nextStep.trim() && (
        <dl className="lines">
          <dt>{v.assignedTo}</dt>
          <dd><PersonSelect inline label={v.assignedTo} placeholder={labels.leads.unassigned} value={value.nextFor ?? user?.id ?? null} onChange={(nextFor) => onChange({ ...value, nextFor })} /></dd>
        </dl>
      )}
    </>
  );
}

function CompleteForm({ visit, onDone }: { visit: VisitSummary; onDone: (saved: boolean) => void }) {
  const markDirty = useMarkDirty();
  const [f, setF] = useState(emptyFinish);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <form
      className="create-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
          await api(`/api/site-visits/${visit.id}/complete`, { method: 'POST', quiet: true, json: { result: f.result, outcome: f.outcome || null, nextStep: f.nextStep || null, nextFor: f.nextFor, rescheduleAt: f.result === 'rescheduled' ? fromLocalInput(f.rescheduleAt) : null } });
          toast(v.completed);
          onDone(true);
        } catch (err) {
          setSaving(false);
          setError(err as Error);
        }
      }}
    >
      <ErrorNotice error={error} />
      <CompleteFields value={f} onChange={(next) => { markDirty(true); setF(next); }} />
      <div className="create-foot">
        <span className="fill" />
        <Button appearance="subtle" onClick={() => onDone(false)}>{labels.common.cancel}</Button>
        <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!canFinish(f)}>{v.complete}</Button>
      </div>
    </form>
  );
}

function RescheduleForm({ visit, onDone }: { visit: VisitSummary; onDone: (saved: boolean) => void }) {
  const markDirty = useMarkDirty();
  const [when, setWhen] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <form
      className="create-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
          const scheduledAt = fromLocalInput(when)!;
          await api(`/api/site-visits/${visit.id}`, { method: 'PATCH', quiet: true, json: { scheduledAt } });
          toast(v.rescheduledTo(formatDateTime(scheduledAt)));
          onDone(true);
        } catch (err) {
          setSaving(false);
          setError(err as Error);
        }
      }}
    >
      <ErrorNotice error={error} />
      <WhenField id="r-new" label={v.newTime} value={when} onChange={(x) => { markDirty(true); setWhen(x); }} />
      <div className="create-foot">
        <span className="fill" />
        <Button appearance="subtle" onClick={() => onDone(false)}>{labels.common.cancel}</Button>
        <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!when}>{v.reschedule}</Button>
      </div>
    </form>
  );
}

/**
 * Complete, reschedule or cancel a visit where it is listed, without opening it: words under an overdue card on a phone,
 * or, with `menu`, everything in the row's ⋯ on a laptop.
 */
export function VisitRowActions({ visit, menu }: { visit: VisitSummary & { late?: boolean }; menu?: Array<{ label: string; onClick: () => void }> }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<'complete' | 'reschedule' | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const edit = can('site_visits.edit');
  if (!edit && !menu?.length) return null;
  const openVisit = edit && (visit.status === 'scheduled' || visit.status === 'checked_in');
  const refresh = () => Promise.all(['visits', 'calendar', 'journey', 'leads', 'lead', 'map'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  const done = (saved: boolean) => {
    setOpen(null);
    if (saved) void refresh();
  };
  const cancel = async () => {
    if (!(await askConfirm({ title: v.askCancel, body: v.askBody, action: v.cancelVisit }))) return;
    await api(`/api/site-visits/${visit.id}`, { method: 'PATCH', json: { status: 'cancelled' } });
    await refresh();
    toast(v.markedCancelled, { actions: [{ label: labels.home.t.undo, run: () => void api(`/api/site-visits/${visit.id}`, { method: 'PATCH', json: { status: visit.status } }).then(refresh) }] });
  };
  const title = `${visit.contactName} · ${visitNumber(visit.number)}`;
  return (
    // Presses here act on the visit; they must not also open the row underneath.
    <span className="visit-acts" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
      {confirmDialog}
      {menu ? (
        <MoreActions
          label={labels.invoices.more}
          items={[
            openVisit && (visit.late || visit.status === 'checked_in') && { label: v.complete, onClick: () => setOpen('complete') },
            openVisit && { label: v.reschedule, onClick: () => setOpen('reschedule') },
            openVisit && { label: v.cancelVisit, onClick: () => void cancel() },
            ...menu,
          ]}
        />
      ) : openVisit ? (
        <>
          <Button spacing="compact" appearance="subtle" onClick={() => setOpen('complete')}>{v.complete}</Button>
          <Button spacing="compact" appearance="subtle" onClick={() => setOpen('reschedule')}>{v.reschedule}</Button>
          <MoreActions label={labels.invoices.more} items={[{ label: v.cancelVisit, onClick: () => void cancel() }]} />
        </>
      ) : null}
      {open && (
        <CreatePanel title={open === 'complete' ? v.complete : v.reschedule} intro={`${title} · ${formatDateTime(visit.scheduledAt)}`} onClose={() => setOpen(null)}>
          {() => (open === 'complete' ? <CompleteForm visit={visit} onDone={done} /> : <RescheduleForm visit={visit} onDone={done} />)}
        </CreatePanel>
      )}
    </span>
  );
}
