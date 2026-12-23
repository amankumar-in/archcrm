import { placeText } from '../../lib/map';
import { RecordLink } from '../../components/RecordLink';
import { MapPicture, placeHref, SetPlace } from '../../components/MapPlace';
import { AddressField } from '../../components/AddressField';
import { usePlace } from '../../lib/map';
import { HsRecord } from '../../components/HsRecord';
import { PersonSelect } from '../../components/People';
import { DayPick, TimePick } from '../../components/DayPick';
import { toast } from '../../components/Toast';
import { ArrowRightIcon, LocationIcon, PhoneIcon, WhatsappIcon } from '../../ui/icons';
import { VisitChecklists } from './VisitChecklists';
import { CustomFieldsCard } from '../../components/CustomFields';
import Button, { LinkButton } from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { api, ApiError } from '../../lib/api';
import { formatDateTime, fromLocalInput, leadNumber, toLocalInput, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { statusAppearance, useVisitOptions, visitNumber } from '../../lib/visits';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { useFirmTypes } from '../auth/fields';
import { AiDraftDialog } from '../quotations/AiDraft';
import { MoreActions } from '../../components/Record';
import { VisitMedia } from './VisitMedia';
import { Rooms } from './Rooms';
import { SendMark } from '../../components/WaitingList';
import { roomsText } from './Measurements';
import { VisitNotes } from './VisitNotes';
import { canFinish, CompleteFields, emptyFinish, isOverdue, RescheduleForm } from './VisitActions';
import { CreatePanel } from '../../components/CreatePanel';
import { useOnline } from '../../lib/offline';
import { useVisitChanges } from '../../lib/outbox';
import { saveAtVisit, visitRef, withPhoneChanges, type VisitResponse } from '../../lib/visit-changes';
import EmptyState from '@atlaskit/empty-state';
import { useSession } from '../../session/SessionProvider';
import { oneLineAddress } from '../../lib/quotations';

const v = labels.visits;
const whenFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** True from 30 minutes before the visit time. */
function startsSoon(when: string) {
  return new Date(when).getTime() <= Date.now() + 30 * 60 * 1000;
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
  const [finish, setFinish] = useState(emptyFinish);
  const [askConfirm, confirmDialog] = useConfirm();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moving, setMoving] = useState(false);

  const place = usePlace('visit', id);
  // Once this job has a quotation, the way on is that one, not a second.
  const quoted = useQuery({ queryKey: ['journey', 'visit', id], queryFn: () => api<{ steps: Array<{ key: string; ref: string | null; to: string | null }> }>(`/api/journey?visit=${id}`) }).data?.steps.find((x) => x.key === 'quotation' && x.to);
  // Only what was really taken counts as recorded.
  const media = useQuery({ queryKey: ['visit-media', id], queryFn: () => api<{ media: Array<{ id: string }> }>(`/api/site-visits/${id}/media`) });
  const [address, setAddress] = useState<{ address: string; mapsUrl: string } | null>(null);
  const [pinning, setPinning] = useState(false);
  const query = useQuery({ queryKey: ['visit', id], queryFn: () => api<VisitResponse>(`/api/site-visits/${id}`) });
  if (!query.data && (query.fetchStatus === 'paused' || (query.error && !(query.error instanceof ApiError)))) {
    return <EmptyState header={labels.offline.visitNotHere} description={labels.offline.visitNotHereBody} primaryAction={<Button onClick={() => navigate('/app/site-visits')}>{v.title}</Button>} />;
  }
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  // What ArchCRM has, with the work still on this phone on top.
  const { visit, rooms, lead, deal, notes } = withPhoneChanges(query.data, changes, user);
  const ref = visitRef(visit);
  const canEdit = can('site_visits.edit');
  const open = visit.status === 'scheduled' || visit.status === 'checked_in';
  // Same rule as the server: complete once checked in, or from 30 minutes before the visit time.
  const canComplete = visit.status === 'checked_in' || startsSoon(visit.scheduledAt);
  const position = place.data?.position ?? null;
  const dir = placeHref(position, visit);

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
  const late = isOverdue(visit);
  // Who goes and when are changed where they are read.
  const change = (json: Record<string, unknown>, base: Record<string, unknown>) => run(() => saveAtVisit(ref, { kind: 'visit', method: 'PATCH', path: `/api/site-visits/${visit.id}`, json: { ...json, base }, key: `visit:${visit.id}` }));
  const [day = '', time = ''] = toLocalInput(visit.scheduledAt).split('T');
  const saveAddress = async () => {
    if (!address) return;
    const next = { address: address.address.trim() || null, mapsUrl: address.mapsUrl || null };
    if (!(await change(next, { address: visit.address, mapsUrl: visit.mapsUrl }))) return;
    setAddress(null);
    await queryClient.invalidateQueries({ queryKey: ['map'] });
  };
  const move = async (d: string, at: string) => {
    const scheduledAt = fromLocalInput(`${d}T${at}`)!;
    if (await change({ scheduledAt }, { scheduledAt: visit.scheduledAt })) toast(v.rescheduledTo(formatDateTime(scheduledAt)), { actions: [{ label: labels.home.t.undo, run: () => void run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', quiet: true, json: { scheduledAt: visit.scheduledAt } })) }] });
  };
  // Calling a visit off asks first, and the confirmation offers Undo: one click used to change it with no way back.
  const callOff = async (status: 'no_show' | 'cancelled') => {
    if (!(await askConfirm({ title: status === 'no_show' ? v.askNoShow : v.askCancel, body: v.askBody, action: status === 'no_show' ? v.noShow : v.cancelVisit }))) return;
    if (await run(() => setStatus(status))) {
      toast(status === 'no_show' ? v.markedNoShow : v.markedCancelled, { actions: [{ label: labels.home.t.undo, run: () => void run(() => api(`/api/site-visits/${visit.id}`, { method: 'PATCH', quiet: true, json: { status: 'scheduled' } })) }] });
    }
  };
  const completeVisit = async () => {
    const ok = await run(async () => {
      const at = Date.now();
      // Check-out records where it happened too (optional, like check-in).
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
      });
      await saveAtVisit(ref, {
        kind: 'complete',
        method: 'POST',
        path: '/complete',
        key: `visit:${visit.id}`,
        json: { ...(pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : {}), result: finish.result, outcome: finish.outcome || null, nextStep: finish.nextStep || null, nextFor: finish.nextFor },
      }, at);
    });
    if (ok) {
      await queryClient.invalidateQueries({ queryKey: ['journey'] });
      toast(v.completed);
      window.scrollTo({ top: 0 });
      document.getElementById('main-content')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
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
              {late ? <Lozenge appearance="removed">{v.overdue}</Lozenge> : <Lozenge appearance={statusAppearance[visit.status] ?? 'default'}>{v.status[visit.status]}</Lozenge>}
              <SendMark mark={visit.mark} />
            </span>
            <span className="hs-sub visit-head">
              {canEdit && open ? (
                <>
                  <DayPick label={v.when} value={day} onChange={(d) => void move(d, time)} />
                  <TimePick label={labels.when.time} value={time} onChange={(at) => void move(day, at)} />
                  <span>{v.lengthOf(visit.durationMinutes)}</span>
                </>
              ) : (
                <span>{`${whenFmt.format(new Date(visit.scheduledAt))} · ${v.lengthOf(visit.durationMinutes)}`}</span>
              )}
              {canEdit && open ? (
                <span className="visit-head-person">
                  <PersonSelect inline clearable label={v.assignedTo} placeholder={labels.leads.unassigned} value={visit.assignedTo} onChange={(assignedTo) => void change({ assignedTo }, { assignedTo: visit.assignedTo })} />
                </span>
              ) : (
                <span>{visit.assignedName ?? labels.leads.unassigned}</span>
              )}
            </span>
          </>
        }
        buttons={[
          ...(visit.contactPhone ? [{ key: 'call', label: v.call, icon: PhoneIcon, href: `tel:${visit.contactPhone}` }, { key: 'wa', label: labels.leads.whatsapp, icon: WhatsappIcon, href: whatsappUrl(visit.contactPhone), external: true }] : []),
          ...(dir ? [{ key: 'dir', label: v.directions, icon: LocationIcon, href: dir, external: true }] : []),
        ]}
        more={
            <MoreActions
              label={labels.invoices.more}
              items={[
                rooms.length > 0 && { label: v.copyRooms, onClick: () => void navigator.clipboard.writeText(roomsText(visit.contactName, rooms)).then(() => toast(v.copiedRooms, { kind: 'success' })) },
                Boolean(visit.contactPhone) && open && {
                  label: v.sendInvite,
                  onClick: () => window.open(`${whatsappUrl(visit.contactPhone!)}?text=${encodeURIComponent(v.inviteText(visit.contactName, formatDateTime(visit.scheduledAt), oneLineAddress(visit.address) ?? '', visit.landmark, dir, workspace?.name ?? ''))}`, '_blank', 'noopener'),
                },
                canEdit && open && { label: v.reschedule, onClick: () => setMoving(true) },
                canEdit && open && { label: v.noShow, onClick: () => void callOff('no_show') },
                canEdit && open && { label: v.cancelVisit, onClick: () => void callOff('cancelled') },
                can('site_visits.delete') && { label: v.deleteVisit, onClick: () => setConfirmDelete(true) },
              ]}
            />
        }
        primary={
          // The next step while there is one in the header; completing and what follows have their own cards below.
          canEdit && visit.status === 'scheduled' && !late ? (
            <Button appearance="primary" onClick={checkIn} isLoading={busy}>{v.checkIn}</Button>
          ) : null
        }
        strip={
          <>
            {/* The three steps of a visit, visible before it starts. */}
            {visit.status !== 'cancelled' && visit.status !== 'no_show' && (
              <ol className="jsteps onsite" aria-label={v.onSite}>
                <li className={visit.checkInAt ? 'jstep is-done' : visit.status === 'scheduled' ? 'jstep is-now' : 'jstep'}>{v.steps.checkIn}</li>
                <li className={rooms.length || media.data?.media.length ? 'jstep is-done' : visit.status === 'checked_in' ? 'jstep is-now' : 'jstep'}>{v.steps.record}<span className="jstep-sub">{v.recorded(rooms.length)}</span></li>
                <li className={done ? 'jstep is-done' : 'jstep'}>{v.steps.complete}</li>
              </ol>
            )}
          </>
        }
        lead={
          <>
            <ErrorNotice error={error} />
            {done && (
              <section className="card whats-next">
                <span className="ic" aria-hidden="true"><ArrowRightIcon label="" /></span>
                <span className="item-main">
                  <span className="item-title">{v.completed}</span>
                </span>
                <span className="item-acts">
                  {(lead || deal) && can('leads.view') && <LinkButton href={lead ? `/app/leads/${lead.id}` : `/app/pipeline/${deal!.id}`}>{v.openLead}</LinkButton>}
                  {quoted ? (
                    <LinkButton appearance="primary" href={quoted.to!}>{v.openQuote(quoted.ref!.split(' ')[0]!)}</LinkButton>
                  ) : (
                    <>
                  {can('quotations.create') && online && <Button appearance="primary" onClick={() => void newQuote({ visitId: visit.id }).catch((e: Error) => setError(e))}>{labels.quotes.fromVisit}</Button>}
                  {can('quotations.create') && aiEnabled && online && rooms.some((r) => r.lengthFt && r.widthFt) && <Button onClick={() => setAiDraft(true)}>{labels.aiQuote.open}</Button>}
                    </>
                  )}
                </span>
              </section>
            )}
          </>
        }
        about={
          <>
          <Panel title={v.details}>
            {position && dir && <MapPicture key={`${position.lat},${position.lng}`} at={position} href={dir} />}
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
              {visit.superBuiltUpSqft != null && (
                <>
                  <dt>{v.superBuiltUp}</dt>
                  <dd>{v.sqft(visit.superBuiltUpSqft)}</dd>
                </>
              )}
              <dt>{v.colNumber}</dt>
              <dd>{visitNumber(visit.number)}</dd>
              <dt>{v.purpose}</dt>
              <dd>{purposes.find((p) => p.key === visit.purpose)?.label ?? visit.purpose}</dd>
              <dt>{v.address}</dt>
              <dd>
                {address ? (
                  <form
                    className="stack-sm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveAddress();
                    }}
                  >
                    <AddressField id="visit-address" label={v.address} hideLabel autoFocus value={address.address} mapsUrl={address.mapsUrl} onChange={setAddress} />
                    <span className="form-actions">
                      <Button spacing="compact" appearance="subtle" onClick={() => setAddress(null)}>{labels.common.cancel}</Button>
                      <Button type="submit" spacing="compact" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
                    </span>
                  </form>
                ) : (
                  <>
                    {placeText(visit.address) && <div className="prewrap-inline">{visit.address}</div>}
                    <span className="hstack">
                    {canEdit && <button type="button" className="lk" onClick={() => setAddress({ address: visit.address ?? '', mapsUrl: visit.mapsUrl ?? '' })}>{visit.address ? labels.common.edit : v.addAddress}</button>}
                    {canEdit && !position && <button type="button" className="lk" onClick={() => setPinning(true)}>{labels.map.set}</button>}
                    </span>
                  </>
                )}
              </dd>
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
                  <dt>{labels.leadTop.leadWord}</dt>
                  <dd><RecordLink to={`/app/leads/${lead.id}`}>{`${lead.name} (${leadNumber(lead.number)})`}</RecordLink></dd>
                </>
              )}
              {deal && !lead && (
                <>
                  <dt>{labels.leadTop.leadWord}</dt>
                  <dd><Link to={`/app/pipeline/${deal.id}`}>{deal.name}</Link></dd>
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
          </>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack-sm">

        <VisitMedia visit={ref} canEdit={canEdit && visit.status !== 'cancelled'} />
        <VisitNotes visit={ref} notes={notes ?? []} canEdit={canEdit} />
        <Rooms visit={ref} rooms={rooms} canEdit={canEdit} onSite={visit.status === 'checked_in'} />
        {canEdit && open && canComplete && (
          <section className="card visit-complete">
            <h2 className="card-title">{v.complete}</h2>
            <CompleteFields value={finish} onChange={setFinish} />
            <div className="create-foot">
              <Button appearance={visit.status === 'checked_in' || late ? 'primary' : 'default'} isLoading={busy} isDisabled={!canFinish(finish)} onClick={() => void completeVisit()}>{v.complete}</Button>
            </div>
          </section>
        )}
          </div>
        }
        right={null}
      />

      {moving && (
        <CreatePanel title={v.reschedule} intro={`${visit.contactName} · ${visitNumber(visit.number)} · ${formatDateTime(visit.scheduledAt)}`} onClose={() => setMoving(false)}>
          {() => (
            <RescheduleForm
              visit={visit}
              onDone={(saved) => {
                setMoving(false);
                if (saved) void refresh().then(() => queryClient.invalidateQueries({ queryKey: ['calendar'] }));
              }}
            />
          )}
        </CreatePanel>
      )}

      <ModalTransition>
        {pinning && <SetPlace kind="visit" id={visit.id} name={visit.contactName} address={visit.address} position={position} onClose={() => setPinning(false)} />}
        {aiDraft && <AiDraftDialog visitId={visit.id} onClose={() => setAiDraft(false)} />}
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
