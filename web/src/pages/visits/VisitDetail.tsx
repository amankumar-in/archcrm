import { MapPlace } from '../../components/MapPlace';
import { Initials } from '../../components/Initials';
import { HsRecord } from '../../components/HsRecord';
import { VisitChecklists } from './VisitChecklists';
import { CustomFieldsCard } from '../../components/CustomFields';
import { Checkbox } from '@atlaskit/checkbox';
import Button, { LinkButton } from '@atlaskit/button/new';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { TextAreaField, TextField, SelectField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { dealNumber } from '../../lib/deals';
import { MenuButton } from '../../components/MenuButton';
import { formatDateTime, formatPhone, fromLocalInput, leadNumber, toLocalInput, useLeadOptions, whatsappUrl } from '../../lib/leads';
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
  const [completing, setCompleting] = useState<{ outcome: string; nextStep: string; result: string; rescheduleAt: string } | null>(null);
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

  return (
    <>
      {/* The same record shell as leads, deals and projects: details on the left, rooms and photos in the middle. */}
      <HsRecord
        back={{ to: '/app/site-visits', label: v.title }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={visit.contactName} title={false} />
            </span>
            <h1 className="hs-name"><span className="title-with-tag">
            {visit.contactName}
            <Lozenge appearance={statusAppearance[visit.status] ?? 'default'}>{v.status[visit.status]}</Lozenge>
            <SendMark mark={visit.mark} />
          </span></h1>
            <span className="hs-line">{[visitNumber(visit.number), formatDateTime(visit.scheduledAt), oneLineAddress(visit.address)].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={// One primary for the next step (check in, complete, quote), Send ▾ and Directions, the rest in More.
          <span className="quick-actions">
            {(visit.contactPhone || dir) && (
              <MenuButton
                label={v.contact}
                items={[
                  visit.contactPhone && open && {
                    label: v.sendInvite,
                    onClick: () =>
                      window.open(
                        `${whatsappUrl(visit.contactPhone!)}?text=${encodeURIComponent(v.inviteText(visit.contactName, formatDateTime(visit.scheduledAt), oneLineAddress(visit.address) ?? '', visit.landmark, dir, workspace?.name ?? ''))}`,
                        '_blank',
                        'noopener',
                      ),
                  },
                  visit.contactPhone && { label: labels.leads.whatsapp, onClick: () => window.open(whatsappUrl(visit.contactPhone!), '_blank', 'noopener') },
                  visit.contactPhone && { label: `${v.call} ${formatPhone(visit.contactPhone)}`, onClick: () => window.location.assign(`tel:${visit.contactPhone}`) },
                ]}
              />
            )}
            {dir && (
              <LinkButton href={dir} target="_blank">
                {v.directions}
              </LinkButton>
            )}
            {canEdit && visit.status === 'scheduled' && (
              <Button appearance="primary" onClick={checkIn} isLoading={busy}>
                {v.checkIn}
              </Button>
            )}
            {canEdit && open && canComplete && (
              <Button appearance={visit.status === 'checked_in' ? 'primary' : 'default'} onClick={() => setCompleting({ outcome: visit.outcome ?? '', nextStep: visit.nextStep ?? '', result: 'measured', rescheduleAt: '' })}>
                {v.complete}
              </Button>
            )}
            {can('quotations.create') && query.data.visit.status === 'completed' && online && (
              <Button appearance="primary" onClick={() => void newQuote({ visitId: visit.id }).catch((e: Error) => setError(e))}>
                {labels.quotes.fromVisit}
              </Button>
            )}
            {can('quotations.create') && aiEnabled && query.data.visit.status === 'completed' && online && rooms.some((r) => r.lengthFt && r.widthFt) && <Button onClick={() => setAiDraft(true)}>{labels.aiQuote.open}</Button>}
            <MoreActions label={labels.invoices.more} items={[can('site_visits.delete') && { label: v.deleteVisit, onClick: () => setConfirmDelete(true) }]} />
          </span>}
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
            <div className="form-actions">
              <Button onClick={() => setRescheduling(toLocalInput(visit.scheduledAt))}>{v.reschedule}</Button>
              <Button appearance="subtle" onClick={() => run(() => setStatus('no_show'))}>{v.noShow}</Button>
              <Button appearance="subtle" onClick={() => run(() => setStatus('cancelled'))}>{v.cancelVisit}</Button>
            </div>
          )}
          </>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack-sm">
      <ErrorNotice error={error} />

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
        
          </div>
        }
        right={null}
      />

      <ModalTransition>
        {completing && (
          <ModalDialog onClose={() => setCompleting(null)}>
            <ModalHeader>
              <ModalTitle>{v.complete}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="form">
                <SelectField id="c-result" label={v.result} required options={Object.entries(v.results).map(([key, label]) => ({ key, label }))} value={completing.result} onChange={(result) => setCompleting({ ...completing, result: result ?? 'measured' })} />
                {completing.result === 'rescheduled' && <TextField id="c-new" label={v.newTime} type="datetime-local" required value={completing.rescheduleAt} onChange={(rescheduleAt) => setCompleting({ ...completing, rescheduleAt })} />}
                <TextAreaField id="c-outcome" label={v.outcome} required value={completing.outcome} onChange={(outcome) => setCompleting({ ...completing, outcome })} />
                <TextField id="c-next" label={v.nextStep} value={completing.nextStep} onChange={(nextStep) => setCompleting({ ...completing, nextStep })} />
              </div>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setCompleting(null)}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
                isLoading={busy}
                isDisabled={!completing.outcome.trim() || (completing.result === 'rescheduled' && !completing.rescheduleAt)}
                onClick={async () => {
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
                      json: { ...(pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}), result: completing.result, outcome: completing.outcome || null, nextStep: completing.nextStep || null, rescheduleAt: completing.result === 'rescheduled' ? fromLocalInput(completing.rescheduleAt) : null },
                    }, at);
                    next = res.result?.next ?? null;
                  });
                  if (ok) setCompleting(null);
                  if (next) navigate(`/app/site-visits/${(next as { id: string }).id}`);
                }}
              >
                {v.complete}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {aiDraft && <AiDraftDialog visitId={visit.id} onClose={() => setAiDraft(false)} />}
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
