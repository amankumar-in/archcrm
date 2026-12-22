import { MapPlace } from '../../components/MapPlace';
import { HsRecord } from '../../components/HsRecord';
import { Journey } from '../../components/Journey';
import { WhenChips } from '../../components/WhenChips';
import { ConvertDeal } from '../deals/ConvertDeal';
import { toast } from '../../components/Toast';
import { ArrowRightIcon, LocationIcon, PhoneIcon } from '../../ui/icons';
import { VisitChecklists } from './VisitChecklists';
import { CustomFieldsCard } from '../../components/CustomFields';
import { Checkbox } from '@atlaskit/checkbox';
import Button, { LinkButton } from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { dealNumber } from '../../lib/deals';
import { MenuButton } from '../../components/MenuButton';
import { formatDateTime, fromLocalInput, leadNumber, toLocalInput, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { directionsUrl, statusAppearance, useVisitOptions, visitNumber, type Room } from '../../lib/visits';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { useFirmTypes } from '../auth/fields';
import { AiDraftDialog } from '../quotations/AiDraft';
import { MoreActions } from '../../components/Record';
import { VisitMedia } from './VisitMedia';
import { VisitNotes } from './VisitNotes';
import { SendMark } from '../../components/WaitingList';
import { useOnline } from '../../lib/offline';
import { RefusedError, useVisitChanges } from '../../lib/outbox';
import { removeAtVisit, roomFields, saveAtVisit, seen, visitRef, withPhoneChanges, type VisitRef, type VisitResponse } from '../../lib/visit-changes';
import EmptyState from '@atlaskit/empty-state';
import { RoomFeatures } from './RoomFeatures';
import { useSession } from '../../session/SessionProvider';
import { oneLineAddress } from '../../lib/quotations';

const v = labels.visits;
const whenFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** True from 30 minutes before the visit time. */
function startsSoon(when: string) {
  return new Date(when).getTime() <= Date.now() + 30 * 60 * 1000;
}

/** Live read-back under a length field: shows how we understood it. */
function lengthHint(value: string) {
  const n = parseLength(value);
  // Feet and inches for the site team, millimetres for drawings and vendors (research §9).
  return n != null && !Number.isNaN(n) ? `= ${formatFeetInches(n)} (${Math.round(n * 304.8).toLocaleString('en-IN')} mm)` : undefined;
}
// Rooms that do not count in carpet area (RERA): balconies, terraces, utility and dry balcony.
const outsideCarpet = /balcony|terrace|utility/i;

const fmt = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 1 });
const area = (r: Room) => (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : null);

/** Each dimension that was recorded, in feet and inches. */
function RoomForm({ visit, room, onDone }: { visit: VisitRef; room?: Room; onDone: () => void }) {
  // What the person saw when they opened the form, so a change by someone else in the meantime is noticed.
  const [base] = useState(() => room && seen(room, roomFields));
  const [r, setR] = useState({
    name: room?.name ?? '',
    lengthFt: feetInchesInput(room?.lengthFt),
    widthFt: feetInchesInput(room?.widthFt),
    heightFt: feetInchesInput(room?.heightFt),
    notes: room?.notes ?? '',
    inCarpet: room?.inCarpet ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: 'name' | 'lengthFt' | 'widthFt' | 'heightFt' | 'notes') => (value: string) => setR((s) => ({ ...s, [k]: value, ...(k === 'name' && !room ? { inCarpet: !outsideCarpet.test(value) } : {}) }));
  return (
    <form
      className="room-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        // Never drop a measurement silently: anything we cannot read is an error on that field.
        const parsed = { lengthFt: parseLength(r.lengthFt), widthFt: parseLength(r.widthFt), heightFt: parseLength(r.heightFt) };
        const bad: Record<string, string> = Object.fromEntries(Object.entries(parsed).filter(([, n]) => Number.isNaN(n)).map(([k]) => [k, v.badLength]));
        if (!r.name.trim()) bad.name = 'Enter the room name.';
        if (Object.keys(bad).length) return setErrors(bad);
        setSaving(true);
        setErrors({});
        const body = { name: r.name, ...parsed, notes: r.notes || null, inCarpet: r.inCarpet };
        try {
          const id = room?.id ?? crypto.randomUUID();
          await saveAtVisit(visit, room ? { kind: 'room.edit', method: 'PATCH', path: `/rooms/${id}`, json: { ...body, base }, about: body.name, key: `room:${id}` } : { kind: 'room.add', method: 'POST', path: '/rooms', json: { id, ...body }, about: body.name, key: `room:${id}`, creates: `room:${id}` });
          onDone();
        } catch (err) {
          if (err instanceof RefusedError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path, x.message])));
          else setErrors({ name: (err as Error).message });
        } finally {
          setSaving(false);
        }
      }}
    >
      <TextField id={`room-name-${room?.id ?? 'new'}`} label={v.roomName} required value={r.name} onChange={set('name')} error={errors.name} />
      {!room && (
        <div className="room-suggestions">
          {v.roomSuggestions.map((s) => (
            <button key={s} type="button" className="stage-tab" onClick={() => set('name')(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="room-dims">
        <TextField id={`room-l-${room?.id ?? 'new'}`} label={v.length} value={r.lengthFt} onChange={set('lengthFt')} error={errors.lengthFt} hint={lengthHint(r.lengthFt)} autoComplete="off" inputMode="text" />
        <TextField id={`room-w-${room?.id ?? 'new'}`} label={v.width} value={r.widthFt} onChange={set('widthFt')} error={errors.widthFt} hint={lengthHint(r.widthFt)} autoComplete="off" inputMode="text" />
        <TextField id={`room-h-${room?.id ?? 'new'}`} label={v.height} value={r.heightFt} onChange={set('heightFt')} error={errors.heightFt} hint={lengthHint(r.heightFt)} autoComplete="off" inputMode="text" />
      </div>
      <p className="muted room-help">{v.lengthHelp}</p>
      <TextField id={`room-notes-${room?.id ?? 'new'}`} label={v.roomNotes} value={r.notes} onChange={set('notes')} />
      <Checkbox label={v.inCarpet} isChecked={r.inCarpet} onChange={(e) => setR((x) => ({ ...x, inCarpet: e.currentTarget.checked }))} />
      <div className="form-actions">
        <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
        <Button appearance="subtle" onClick={onDone}>{labels.common.cancel}</Button>
      </div>
    </form>
  );
}

export function VisitDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, workspace, user } = useSession();
  const changes = useVisitChanges(id);
  const online = useOnline();
  const leadOptions = useLeadOptions();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const newQuote = useNewQuote();
  const aiEnabled = useFirmTypes().data?.aiEnabled;
  const [aiDraft, setAiDraft] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingRoom, setEditingRoom] = useState<string | null>(null);
  const [finish, setFinish] = useState({ outcome: '', nextStep: '', result: 'measured', rescheduleAt: '' });
  const [converting, setConverting] = useState(false);
  const [askConfirm, confirmDialog] = useConfirm();
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const query = useQuery({ queryKey: ['visit', id], queryFn: () => api<VisitResponse>(`/api/site-visits/${id}`) });
  if (!query.data && (query.fetchStatus === 'paused' || (query.error && !(query.error instanceof ApiError)))) {
    return <EmptyState header={labels.offline.visitNotHere} description={labels.offline.visitNotHereBody} primaryAction={<Button onClick={() => navigate('/app/site-visits')}>{v.title}</Button>} />;
  }
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  // What ArchCRM has, with the work still on this phone on top.
  const { visit, rooms, lead, deal, areas, notes } = withPhoneChanges(query.data, changes, user);
  const ref = visitRef(visit);
  const canEdit = can('site_visits.edit');
  const open = visit.status === 'scheduled' || visit.status === 'checked_in';
  // Same rule as the server: complete once checked in, or from 30 minutes before the visit time.
  const canComplete = visit.status === 'checked_in' || startsSoon(visit.scheduledAt);
  const dir = directionsUrl(visit);
  const total = rooms.reduce((s, r) => s + (area(r) ?? 0), 0);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['visit', id] });
    await queryClient.invalidateQueries({ queryKey: ['visits'] });
    if (visit.leadId) await queryClient.invalidateQueries({ queryKey: ['lead', visit.leadId] });
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status: 'no_show' | 'cancelled') => saveAtVisit(ref, { kind: 'visit', method: 'PATCH', path: `/api/site-visits/${visit.id}`, json: { status, base: { status: visit.status } }, key: `visit:${visit.id}` });

  const checkIn = () =>
    run(async () => {
      // The time is when the button was pressed, not when the phone found its place or a signal.
      const at = Date.now();
      // Location is optional: a refused or slow GPS still checks in.
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
      });
      await saveAtVisit(ref, { kind: 'checkin', method: 'POST', path: '/check-in', json: pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}, key: `visit:${visit.id}` }, at);
    });

  const done = query.data.visit.status === 'completed';
  // Calling a visit off asks first, and the confirmation offers Undo: one click used to change it with no way back.
  const callOff = async (status: 'no_show' | 'cancelled') => {
    if (!(await askConfirm({ title: status === 'no_show' ? v.askNoShow : v.askCancel, body: v.askBody, action: status === 'no_show' ? v.noShow : v.cancelVisit }))) return;
    if (await run(() => setStatus(status))) {
      toast(status === 'no_show' ? v.markedNoShow : v.markedCancelled, { actions: [{ label: labels.home.t.undo, run: () => void run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', quiet: true, json: { status: 'scheduled' } })) }] });
    }
  };
  const completeVisit = async () => {
    let next: { id: string } | null = null;
    const ok = await run(async () => {
      const at = Date.now();
      // Check-out records where it happened too (optional, like check-in).
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
      });
      const res = await saveAtVisit<{ next: { id: string } | null }>(ref, {
        kind: 'complete',
        method: 'POST',
        path: '/complete',
        key: `visit:${visit.id}`,
        json: { ...(pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}), result: finish.result, outcome: finish.outcome || null, nextStep: finish.nextStep || null, rescheduleAt: finish.result === 'rescheduled' ? fromLocalInput(finish.rescheduleAt) : null },
      }, at);
      next = res.result?.next ?? null;
    });
    if (ok) {
      await queryClient.invalidateQueries({ queryKey: ['journey'] });
      toast(v.completed);
      window.scrollTo({ top: 0 });
      document.getElementById('main-content')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (next) navigate(`/app/site-visits/${(next as { id: string }).id}`);
  };

  return (
    <>
      {confirmDialog}
      {/* The same record shell as leads, deals and projects: details on the left, rooms and photos in the middle. */}
      <HsRecord
        back={{ to: '/app/site-visits', label: v.title }}
        highlight={
          <>
            <span className="hs-avatar">
              <span className="ic"><LocationIcon label="" /></span>
            </span>
            <h1 className="hs-name">{v.titleFor(visit.contactName)}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[visit.status] ?? 'default'}>{v.status[visit.status]}</Lozenge>
              <SendMark mark={visit.mark} />
            </span>
            <span className="hs-sub">{[visitNumber(visit.number), whenFmt.format(new Date(visit.scheduledAt)), v.lengthOf(visit.durationMinutes), oneLineAddress(visit.address)].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[
          ...(visit.contactPhone ? [{ key: 'call', label: v.call, icon: PhoneIcon, href: `tel:${visit.contactPhone}` }] : []),
          ...(dir ? [{ key: 'dir', label: v.directions, icon: LocationIcon, href: dir, external: true }] : []),
        ]}
        more={
          <>
            {visit.contactPhone && (
              <MenuButton
                label={labels.leads.whatsapp}
                items={[
                  open && {
                    label: v.sendInvite,
                    onClick: () => window.open(`${whatsappUrl(visit.contactPhone!)}?text=${encodeURIComponent(v.inviteText(visit.contactName, formatDateTime(visit.scheduledAt), oneLineAddress(visit.address) ?? '', visit.landmark, dir, workspace?.name ?? ''))}`, '_blank', 'noopener'),
                  },
                  { label: v.openChat, onClick: () => window.open(whatsappUrl(visit.contactPhone!), '_blank', 'noopener') },
                ]}
              />
            )}
            <MoreActions label={labels.invoices.more} items={[can('site_visits.delete') && { label: v.deleteVisit, onClick: () => setConfirmDelete(true) }]} />
          </>
        }
        primary={
          // One blue button: the next step. Check in, then Complete visit, then on to the deal or the quotation.
          canEdit && visit.status === 'scheduled' ? (
            <Button appearance="primary" onClick={checkIn} isLoading={busy}>{v.checkIn}</Button>
          ) : canEdit && visit.status === 'checked_in' ? (
            <Button appearance="primary" onClick={() => document.getElementById('visit-complete')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{v.complete}</Button>
          ) : done && lead && !deal && can('deals.create') ? (
            <Button appearance="primary" iconAfter={ArrowRightIcon} onClick={() => setConverting(true)}>{labels.deals.convert}</Button>
          ) : done && can('quotations.create') && online ? (
            <Button appearance="primary" onClick={() => void newQuote({ visitId: visit.id }).catch((e: Error) => setError(e))}>{labels.quotes.fromVisit}</Button>
          ) : null
        }
        strip={
          <>
            <Journey from="visit" id={visit.id} here="visit" />
            {/* The three steps of a visit, visible before it starts. */}
            {visit.status !== 'cancelled' && visit.status !== 'no_show' && (
              <ol className="card jsteps onsite" aria-label={v.onSite}>
                <li className={visit.checkInAt ? 'jstep is-done' : visit.status === 'scheduled' ? 'jstep is-now' : 'jstep'}>{v.steps.checkIn}</li>
                <li className={done ? 'jstep is-done' : visit.status === 'checked_in' ? 'jstep is-now' : 'jstep'}>{v.steps.record}<span className="jstep-sub">{v.recorded(rooms.length)}</span></li>
                <li className={done ? 'jstep is-done' : 'jstep'}>{v.steps.complete}</li>
              </ol>
            )}
          </>
        }
        lead={
          <>
            <ErrorNotice error={error} />
            {done && (
              <section className="card card-next whats-next">
                <span className="ic" aria-hidden="true"><ArrowRightIcon label="" /></span>
                <span className="item-main">
                  <span className="item-title">{labels.next.title}</span>
                  <span className="item-detail">{deal ? v.nextQuote : lead ? v.nextDeal : v.nextQuote}</span>
                </span>
                <span className="item-acts">
                  {lead && !deal && can('deals.create') && <Button appearance="primary" onClick={() => setConverting(true)}>{labels.deals.convert}</Button>}
                  {deal && <LinkButton href={`/app/pipeline/${deal.id}`}>{labels.deals.openDeal(dealNumber(deal.number))}</LinkButton>}
                  {can('quotations.create') && online && <Button appearance={deal || !lead ? 'primary' : 'default'} onClick={() => void newQuote({ visitId: visit.id }).catch((e: Error) => setError(e))}>{labels.quotes.fromVisit}</Button>}
                  {can('quotations.create') && aiEnabled && online && rooms.some((r) => r.lengthFt && r.widthFt) && <Button onClick={() => setAiDraft(true)}>{labels.aiQuote.open}</Button>}
                </span>
              </section>
            )}
          </>
        }
        about={
          <>
          <Panel title={v.details}>
            <dl className="details">
              {visit.result && (
                <>
                  <dt>{v.result}</dt>
                  <dd>{v.results[visit.result] ?? visit.result}</dd>
                </>
              )}
              {visit.landmark && (
                <>
                  <dt>{v.landmark}</dt>
                  <dd>{visit.landmark}</dd>
                </>
              )}
              {visit.gateNote && (
                <>
                  <dt>{v.gateNote}</dt>
                  <dd>{visit.gateNote}</dd>
                </>
              )}
              {visit.bhk && (
                <>
                  <dt>{v.bhk}</dt>
                  <dd>{leadOptions.data?.configurations.find((c) => c.key === visit.bhk)?.label ?? visit.bhk}</dd>
                </>
              )}
              {areas && areas.floorSqft > 0 && (
                <>
                  <dt>{v.carpetArea}</dt>
                  <dd className="strong">{v.sqft(areas.carpetSqft)}</dd>
                  <dt>{v.floorArea}</dt>
                  <dd>{v.sqft(areas.floorSqft)}</dd>
                </>
              )}
              {visit.superBuiltUpSqft != null && (
                <>
                  <dt>{v.superBuiltUp}</dt>
                  <dd>{v.sqft(visit.superBuiltUpSqft)}</dd>
                </>
              )}
              <dt>{v.purpose}</dt>
              <dd>{purposes.find((p) => p.key === visit.purpose)?.label ?? visit.purpose}</dd>
              <dt>{v.when}</dt>
              <dd>{`${formatDateTime(visit.scheduledAt)}, ${visit.durationMinutes} min`}</dd>
              <dt>{v.assignedTo}</dt>
              <dd>{visit.assignedName ?? labels.leads.unassigned}</dd>
              <dt>{v.address}</dt>
              <dd className="prewrap-inline">{visit.address ?? '—'}</dd>
              <dt>{labels.map.title}</dt>
              <dd><MapPlace kind="visit" id={visit.id} address={visit.address} /></dd>
              {visit.checkInAt && (
                <>
                  <dt>{v.checkIn}</dt>
                  <dd>{`${formatDateTime(visit.checkInAt)}${visit.checkInLat != null ? ` · ${v.gps}` : ''}`}</dd>
                </>
              )}
              {visit.checkOutAt && (
                <>
                  <dt>{v.checkOut}</dt>
                  <dd>
                    {`${formatDateTime(visit.checkOutAt)}${visit.checkOutLat != null ? ` · ${v.gps}` : ''}`}
                    {visit.checkMovedM != null && (
                      <span className={visit.checkMovedM > 300 ? 'cell-sub text-warning' : 'cell-sub'}>
                        {visit.checkMovedM > 300 ? v.movedFar(visit.checkMovedM >= 1000 ? `${(visit.checkMovedM / 1000).toFixed(1)} km` : `${visit.checkMovedM} m`) : v.movedNear}
                      </span>
                    )}
                  </dd>
                </>
              )}
              {lead && (
                <>
                  <dt>{labels.deals.fromLead}</dt>
                  <dd><Link to={`/app/leads/${lead.id}`}>{`${lead.name} (${leadNumber(lead.number)})`}</Link></dd>
                </>
              )}
              {deal && (
                <>
                  <dt>{labels.deals.title}</dt>
                  <dd><Link to={`/app/pipeline/${deal.id}`}>{`${deal.name} (${dealNumber(deal.number)})`}</Link></dd>
                </>
              )}
              {visit.instructions && (
                <>
                  <dt>{v.instructions}</dt>
                  <dd className="prewrap-inline">{visit.instructions}</dd>
                </>
              )}
              {visit.outcome && (
                <>
                  <dt>{v.outcome}</dt>
                  <dd className="prewrap-inline">{visit.outcome}</dd>
                </>
              )}
              {visit.nextStep && (
                <>
                  <dt>{v.nextStep}</dt>
                  <dd>{visit.nextStep}</dd>
                </>
              )}
            </dl>
          </Panel>
          <VisitChecklists visit={ref} purpose={visit.purpose} saved={visit.checklists ?? {}} canEdit={canEdit} />
          <CustomFieldsCard object="site_visit" custom={visit.custom} endpoint={`/api/site-visits/${visit.id}`} canEdit={canEdit} queryKey={['visit', id]} />
          {canEdit && open && (
            <section className="card">
              <h2 className="card-title">{v.notGoing}</h2>
              <div className="chips visit-off">
                <Button spacing="compact" onClick={() => setRescheduling(toLocalInput(visit.scheduledAt))}>{v.reschedule}</Button>
                <Button spacing="compact" onClick={() => void callOff('no_show')}>{v.noShow}</Button>
                <Button spacing="compact" onClick={() => void callOff('cancelled')}>{v.cancelVisit}</Button>
              </div>
            </section>
          )}
          </>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack-sm">

        <Panel title={v.media}>
          <VisitMedia visit={ref} canEdit={canEdit && visit.status !== 'cancelled'} />
        </Panel>
        <Panel title={v.notes.title}>
          <VisitNotes visit={ref} notes={notes ?? []} canEdit={canEdit} />
        </Panel>
        <Panel title={v.rooms} actions={canEdit && !adding && <Button onClick={() => setAdding(true)}>{v.addRoom}</Button>}>
          <div className="stack">
            {adding && <RoomForm visit={ref} onDone={() => setAdding(false)} />}
            {rooms.length === 0 && !adding && <p className="muted">{v.noRooms}</p>}
            {rooms.length > 0 && (
              <div className="table-wrap">
                <table className="dtable">
                  <thead>
                    <tr>
                      <th>{v.colRoom}</th>
                      <th className="r">{v.colLength}</th>
                      <th className="r">{v.colWidth}</th>
                      <th className="r">{v.colHeight}</th>
                      <th className="r">{v.colArea}</th>
                      <th>{v.colNotes}</th>
                      {canEdit && <th aria-label={labels.common.edit} />}
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.map((r) =>
                      editingRoom === r.id ? (
                        <tr key={r.id}>
                          <td colSpan={canEdit ? 7 : 6}>
                            <RoomForm visit={ref} room={r} onDone={() => setEditingRoom(null)} />
                          </td>
                        </tr>
                      ) : (
                        <tr key={r.id}>
                          <td className="strong">{r.name}<SendMark mark={r.mark} /></td>
                          <td className="num">{r.lengthFt != null ? formatFeetInches(r.lengthFt) : '—'}</td>
                          <td className="num">{r.widthFt != null ? formatFeetInches(r.widthFt) : '—'}</td>
                          <td className="num">{r.heightFt != null ? formatFeetInches(r.heightFt) : '—'}</td>
                          <td className="num">{area(r) ? `${fmt(area(r)!)} sq ft` : '—'}</td>
                          <td className="cell-wrap">{r.notes ?? ''}</td>
                          {canEdit && (
                            <td className="r nowrap">
                              <Button spacing="compact" appearance="subtle" onClick={() => setEditingRoom(r.id)}>{labels.common.edit}</Button>
                              <Button spacing="compact" appearance="subtle" onClick={() => run(() => removeAtVisit(ref, { kind: 'room.delete', method: 'DELETE', path: `/rooms/${r.id}`, json: { base: seen(r, roomFields) }, about: r.name, key: `room:${r.id}` }))}>
                                {labels.common.delete}
                              </Button>
                            </td>
                          )}
                        </tr>
                      ),
                    ).flatMap((row, i) => {
                      const r = rooms[i]!;
                      // Each room's doors, windows, beams and points sit under it.
                      return editingRoom === r.id || (!canEdit && !(r.features ?? []).length)
                        ? [row]
                        : [row, <tr key={`${r.id}-f`} className="room-features-row"><td colSpan={canEdit ? 7 : 6}><RoomFeatures visit={ref} room={r} canEdit={canEdit} /></td></tr>];
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {total > 0 && <p className="muted">{v.totalArea(fmt(total))}</p>}
          </div>
        </Panel>
        {canEdit && open && (
          <section className="card visit-complete" id="visit-complete" aria-disabled={!canComplete || undefined}>
            <h2 className="card-title">{v.complete}</h2>
            {!canComplete && <p className="t-detail">{v.completeLater}</p>}
            <div className="field" role="group" aria-labelledby="c-result">
              <span className="field-label" id="c-result">{v.result} <span className="required" aria-hidden="true">*</span></span>
              <span className="chips">
                {Object.entries(v.results).map(([key, label]) => (
                  <button key={key} type="button" className="chip" disabled={!canComplete} aria-pressed={finish.result === key} onClick={() => setFinish({ ...finish, result: key })}>{label}</button>
                ))}
              </span>
            </div>
            {finish.result === 'rescheduled' && <WhenChips id="c-new" label={v.newTime} value={finish.rescheduleAt} onChange={(rescheduleAt) => setFinish({ ...finish, rescheduleAt })} />}
            <TextAreaField id="c-outcome" label={v.outcome} required rows={2} value={finish.outcome} onChange={(outcome) => setFinish({ ...finish, outcome })} />
            <TextField id="c-next" label={v.nextStep} value={finish.nextStep} onChange={(nextStep) => setFinish({ ...finish, nextStep })} />
            <div className="create-foot">
              <Button appearance={visit.status === 'checked_in' ? 'primary' : 'default'} isLoading={busy} isDisabled={!canComplete || !finish.outcome.trim() || (finish.result === 'rescheduled' && !finish.rescheduleAt)} onClick={() => void completeVisit()}>{v.complete}</Button>
            </div>
          </section>
        )}
          </div>
        }
        right={null}
      />

      <ModalTransition>
        {aiDraft && <AiDraftDialog visitId={visit.id} onClose={() => setAiDraft(false)} />}
        {converting && lead && <ConvertDeal leadId={lead.id} onClose={() => setConverting(false)} />}
        {rescheduling !== null && (
          <ModalDialog onClose={() => setRescheduling(null)} width="small">
            <ModalHeader>
              <ModalTitle>{v.reschedule}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <TextField id="r-when" label={v.when} type="datetime-local" value={rescheduling} onChange={setRescheduling} />
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setRescheduling(null)}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
                isDisabled={!rescheduling}
                onClick={async () => {
                  const ok = await run(() => saveAtVisit(ref, { kind: 'visit', method: 'PATCH', path: `/api/site-visits/${visit.id}`, json: { scheduledAt: fromLocalInput(rescheduling), base: { scheduledAt: visit.scheduledAt } }, key: `visit:${visit.id}` }));
                  if (ok) setRescheduling(null);
                }}
              >
                {labels.common.save}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {confirmDelete && (
          <ModalDialog onClose={() => setConfirmDelete(false)} width="small">
            <ModalHeader>
              <ModalTitle appearance="danger">{v.deleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{v.deleteBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                onClick={async () => {
                  await api(`/api/site-visits/${visit.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['visits'] });
                  navigate('/app/site-visits', { replace: true });
                }}
              >
                {labels.common.delete}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
    </>
  );
}
