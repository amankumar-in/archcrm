import { IconButton, LinkButton } from '@atlaskit/button/new';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import EmptyState from '@atlaskit/empty-state';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { useMembers } from '../../lib/leads';
import { useVisitOptions, type VisitSummary } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.dayRoute;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };
const istDay = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
const shiftDay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const time = (iso: string | number) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const oneLine = (a: string | null) => (a ? a.replace(/\s*\n\s*/g, ', ').trim() : '');
const statusTone: Record<string, 'default' | 'inprogress' | 'success' | 'removed'> = { scheduled: 'default', checked_in: 'inprogress', completed: 'success', cancelled: 'removed', no_show: 'removed' };

/** A person's site visits for one day in order, with travel time between them and the whole route in Google Maps. */
export function DayRoute() {
  const { user, role } = useSession();
  const [params, setParams] = useSearchParams();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const statuses = labels.leadRecord.visitStatus;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const seeAll = role?.recordAccess === 'all';
  const [today] = useState(() => istDay(Date.now()));
  const day = params.get('day') ?? today;
  const person = (seeAll && params.get('person')) || user?.id || '';
  const set = (patch: Record<string, string>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) n.set(k, v);
    setParams(n, { replace: true });
  };
  const q = useQuery({
    queryKey: ['day-route', day, person],
    queryFn: () => api<{ visits: VisitSummary[] }>(`/api/site-visits?day=${day}&person=${encodeURIComponent(person)}`),
    enabled: Boolean(person),
  });
  const stops = (q.data?.visits ?? []).filter((v) => v.status !== 'cancelled');
  const routed = stops.filter((v) => oneLine(v.address));
  const routeUrl = routed.length
    ? `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(oneLine(routed[routed.length - 1]!.address))}${routed.length > 1 ? `&waypoints=${encodeURIComponent(routed.slice(0, -1).map((v) => oneLine(v.address)).join('|'))}` : ''}`
    : null;
  const endOf = (v: VisitSummary) => new Date(v.scheduledAt).getTime() + v.durationMinutes * 60_000;
  const people = members.map((m) => ({ value: m.userId, label: m.name }));
  return (
    <>
      <PageHeader crumbs={[{ label: labels.visits.title, to: '/app/site-visits' }]} title={t.title} />
      <div className="toolbar">
        {seeAll && (
          <div className="toolbar-select">
            <Select aria-label={t.person} options={people} value={people.find((o) => o.value === person) ?? null} onChange={(o) => o && set({ person: o.value })} {...sel} />
          </div>
        )}
        <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.prev} onClick={() => set({ day: shiftDay(day, -1) })} />
        <div className="toolbar-date">
          <Textfield isCompact type="date" aria-label={t.day} value={day} onChange={(e) => e.currentTarget.value && set({ day: e.currentTarget.value })} />
        </div>
        <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.next} onClick={() => set({ day: shiftDay(day, 1) })} />
      </div>
      <ErrorNotice error={q.error} />
      {q.isPending ? (
        <Loading />
      ) : !stops.length ? (
        <EmptyState header={t.none} />
      ) : (
        <div className="stack">
          <div className="route-summary">
            <strong>{t.summary(stops.length, time(stops[0]!.scheduledAt), time(endOf(stops[stops.length - 1]!)))}</strong>
            {routeUrl && (
              <span className="quick-actions">
                <LinkButton appearance="primary" href={routeUrl} target="_blank">
                  {t.openRoute}
                </LinkButton>
              </span>
            )}
            <p className="muted">{t.routeHint}</p>
            {routed.length < stops.length && <p className="muted">{t.noAddressCount(stops.length - routed.length)}</p>}
          </div>
          <ol className="route-list">
            {stops.map((v, i) => {
              const next = stops[i + 1];
              const gap = next ? Math.round((new Date(next.scheduledAt).getTime() - endOf(v)) / 60_000) : null;
              return (
                <li key={v.id} className="route-stop">
                  <span className="route-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div className="route-body">
                    <span className="site-list-head">
                      <strong>{`${time(v.scheduledAt)} to ${time(endOf(v))}`}</strong>
                      <Link to={`/app/site-visits/${v.id}`}>{v.contactName}</Link>
                      <Lozenge appearance={statusTone[v.status] ?? 'default'}>{statuses[v.status] ?? v.status}</Lozenge>
                    </span>
                    <span className="muted">{[purposes.find((p) => p.key === v.purpose)?.label ?? v.purpose, oneLine(v.address) || t.noAddress].join(' · ')}</span>
                    <span className="quick-actions">
                      {oneLine(v.address) && (
                        <LinkButton spacing="compact" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(oneLine(v.address))}`} target="_blank">
                          {t.directions}
                        </LinkButton>
                      )}
                      {v.contactPhone && (
                        <LinkButton spacing="compact" appearance="subtle" href={`tel:${v.contactPhone}`}>
                          {t.call}
                        </LinkButton>
                      )}
                    </span>
                    {gap != null && <span className={gap < 0 ? 'text-danger' : gap < 30 ? 'text-warning' : 'muted'}>{gap < 0 ? t.overlap : gap < 30 ? t.tight(gap) : t.gap(gap)}</span>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}

