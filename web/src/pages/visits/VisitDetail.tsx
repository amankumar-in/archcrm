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
import { directionsUrl, statusAppearance, useVisitOptions, visitNumber, type Room, type Visit } from '../../lib/visits';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { MoreActions } from '../../components/Record';
import { VisitMedia } from './VisitMedia';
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

interface VisitResponse {
  visit: Visit;
  rooms: Room[];
  areas?: { carpetSqft: number; floorSqft: number };
  lead: { id: string; number: number; name: string } | null;
  deal: { id: string; number: number; name: string } | null;
}

const fmt = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 1 });
const area = (r: Room) => (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : null);

/** Each dimension that was recorded, in feet and inches. */
function RoomForm({ visitId, room, onDone }: { visitId: string; room?: Room; onDone: () => void }) {
  const queryClient = useQueryClient();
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
          await api(room ? `/api/site-visits/${visitId}/rooms/${room.id}` : `/api/site-visits/${visitId}/rooms`, { method: room ? 'PATCH' : 'POST', json: body });
          await queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
          onDone();
        } catch (err) {
          if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path, x.message])));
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
  const { can, workspace } = useSession();
  const leadOptions = useLeadOptions();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const newQuote = useNewQuote();
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingRoom, setEditingRoom] = useState<string | null>(null);
  const [completing, setCompleting] = useState<{ outcome: string; nextStep: string; result: string; rescheduleAt: string } | null>(null);
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const query = useQuery({ queryKey: ['visit', id], queryFn: () => api<VisitResponse>(`/api/site-visits/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { visit, rooms, lead, deal, areas } = query.data;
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

  const checkIn = () =>
    run(async () => {
      // Location is optional: a refused or slow GPS still checks in.
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
      });
      await api(`/api/site-visits/${visit.id}/check-in`, {
        method: 'POST',
        json: pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {},
      });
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
            {can('quotations.create') && visit.status === 'completed' && (
              <Button appearance="primary" onClick={() => void newQuote({ visitId: visit.id }).catch((e: Error) => setError(e))}>
                {labels.quotes.fromVisit}
              </Button>
            )}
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
          <VisitChecklists visitId={visit.id} purpose={visit.purpose} saved={(visit as { checklists?: Record<string, Record<string, unknown>> }).checklists ?? {}} canEdit={canEdit} />
          <CustomFieldsCard object="site_visit" custom={visit.custom} endpoint={`/api/site-visits/${visit.id}`} canEdit={canEdit} queryKey={['visit', id]} />
          {canEdit && open && (
            <div className="form-actions">
              <Button onClick={() => setRescheduling(toLocalInput(visit.scheduledAt))}>{v.reschedule}</Button>
              <Button appearance="subtle" onClick={() => run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', json: { status: 'no_show' } }))}>{v.noShow}</Button>
              <Button appearance="subtle" onClick={() => run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', json: { status: 'cancelled' } }))}>{v.cancelVisit}</Button>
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
          <VisitMedia visitId={visit.id} canEdit={canEdit && visit.status !== 'cancelled'} />
        </Panel>
        <Panel title={v.rooms} actions={canEdit && !adding && <Button onClick={() => setAdding(true)}>{v.addRoom}</Button>}>
          <div className="stack">
            {adding && <RoomForm visitId={visit.id} onDone={() => setAdding(false)} />}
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
                            <RoomForm visitId={visit.id} room={r} onDone={() => setEditingRoom(null)} />
                          </td>
                        </tr>
                      ) : (
                        <tr key={r.id}>
                          <td className="strong">{r.name}</td>
                          <td className="num">{r.lengthFt != null ? formatFeetInches(r.lengthFt) : '—'}</td>
                          <td className="num">{r.widthFt != null ? formatFeetInches(r.widthFt) : '—'}</td>
                          <td className="num">{r.heightFt != null ? formatFeetInches(r.heightFt) : '—'}</td>
                          <td className="num">{area(r) ? `${fmt(area(r)!)} sq ft` : '—'}</td>
                          <td className="cell-wrap">{r.notes ?? ''}</td>
                          {canEdit && (
                            <td className="r nowrap">
                              <Button spacing="compact" appearance="subtle" onClick={() => setEditingRoom(r.id)}>{labels.common.edit}</Button>
                              <Button spacing="compact" appearance="subtle" onClick={() => run(() => api(`/api/site-visits/${visit.id}/rooms/${r.id}`, { method: 'DELETE' }))}>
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
                        : [row, <tr key={`${r.id}-f`} className="room-features-row"><td colSpan={canEdit ? 7 : 6}><RoomFeatures visitId={visit.id} room={r} canEdit={canEdit} /></td></tr>];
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
                    // Check-out records where it happened too (optional, like check-in).
                    const pos = await new Promise<GeolocationPosition | null>((resolve) => {
                      if (!navigator.geolocation) return resolve(null);
                      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
                    });
                    const res = await api<{ next: { id: string } | null }>(`/api/site-visits/${visit.id}/complete`, {
                      method: 'POST',
                      json: { ...(pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}), result: completing.result, outcome: completing.outcome || null, nextStep: completing.nextStep || null, rescheduleAt: completing.result === 'rescheduled' ? fromLocalInput(completing.rescheduleAt) : null },
                    });
                    next = res.next;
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
                  const ok = await run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', json: { scheduledAt: fromLocalInput(rescheduling) } }));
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
