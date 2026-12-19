import Button, { IconButton } from '@atlaskit/button/new';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Select from '@atlaskit/select';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import {
  dayKey,
  formatDay,
  formatMonth,
  formatRange,
  formatShortDay,
  formatTime,
  formatWeekday,
  kinds,
  onDay,
  parseDay,
  rangeFor,
  sameDay,
  shift,
  startOfWeek,
  addDays,
  GRID_START_HOUR,
  layoutDay,
  nowRow,
  type CalendarItem,
} from '../../lib/calendar';
import { useMembers } from '../../lib/leads';
import { useVisitOptions } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { EventModal } from './EventModal';

const t = labels.calendar;
const views = ['month', 'week', 'agenda'] as const;
const MAX_CHIPS = 3;

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { can, role, user } = useSession();
  const members = useMembers().data?.members ?? [];
  const purposes = useVisitOptions().data?.purposes ?? [];

  const view = (views as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as string) : 'month';
  const anchor = params.get('date') ? parseDay(params.get('date') as string) : new Date();
  const selected = params.get('day') ? parseDay(params.get('day') as string) : anchor;
  const who = params.get('who') ?? 'me';
  const hidden = new Set((params.get('hide') ?? '').split(',').filter(Boolean));
  const seeAll = role?.recordAccess === 'all';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  // The agenda starts from the day picked on the month grid.
  const { from, to, days } = rangeFor(view, view === 'agenda' && params.get('day') ? selected : anchor);
  const shown = kinds.filter((k) => !hidden.has(k));
  const query = useQuery({
    queryKey: ['calendar', from.toISOString(), to.toISOString(), who, shown.join(',')],
    queryFn: () =>
      api<{ items: CalendarItem[] }>(
        `/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&who=${who}&kinds=${shown.join(',') || 'none'}`,
      ),
    placeholderData: (prev) => prev,
  });
  const items = query.data?.items ?? [];
  const itemsOn = (day: Date) => items.filter((i) => onDay(i, day));

  const title = view === 'month' ? formatMonth(anchor) : `${formatShortDay(days[0]!)} – ${formatShortDay(days[days.length - 1]!)}`;
  const whoOptions = [
    { label: t.mine, value: 'me' },
    ...(seeAll ? [{ label: t.everyone, value: 'all' }] : []),
    ...(seeAll ? members.filter((m) => m.status === 'active' && m.userId !== user?.id).map((m) => ({ label: m.name, value: m.userId })) : []),
  ];

  const openItem = (item: CalendarItem) => {
    if (item.kind === 'event') update({ event: item.id, occ: item.repeats ? item.start : null });
    else if (item.kind === 'visit') navigate(`/app/site-visits/${item.id}`);
    else if (item.kind === 'follow_up') navigate(`/app/leads/${item.id}`);
    else if (item.dealId) navigate(`/app/pipeline/${item.dealId}`);
    else if (item.leadId) navigate(`/app/leads/${item.leadId}`);
    else navigate('/app/tasks');
  };

  const itemLabel = (item: CalendarItem) => {
    if (item.kind === 'visit') return `${purposes.find((p) => p.key === item.type)?.label ?? t.kindOne.visit}: ${item.title}`;
    if (item.kind === 'follow_up') return `${t.kindOne.follow_up}: ${item.title}`;
    return item.client ? `${item.title} · ${item.client}` : item.title;
  };
  const itemTime = (item: CalendarItem) => (item.allDay ? t.allDay : item.start === item.end ? formatTime(item.start) : formatRange(item.start, item.end));
  const itemClass = (item: CalendarItem) => `cal-item ${kindClass(item)}`;
  const kindClass = (item: CalendarItem) =>
    [`cal-kind-${item.kind}`, item.type === 'leave' ? 'cal-leave' : '', item.status === 'done' || item.status === 'completed' ? 'cal-done' : ''].filter(Boolean).join(' ');

  const newOn = (day: Date) => update({ new: '1', newDay: dayKey(day) });

  const agendaList = (list: CalendarItem[]) => (
    <ul className="cal-agenda-items">
      {list.map((item) => (
        <li key={`${item.kind}-${item.id}-${item.start}`}>
          <button type="button" className={itemClass(item)} onClick={() => openItem(item)}>
            <span className="cal-item-time">{itemTime(item)}</span>
            <span className="cal-item-main">
              <span className="cal-item-title">{itemLabel(item)}</span>
              <span className="cal-item-meta">
                {[item.kind === 'event' ? t.types[item.type] : t.kindOne[item.kind], item.location, item.status === 'done' || item.status === 'completed' ? t.done : null]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  const today = new Date();
  const selectedItems = itemsOn(selected);

  return (
    <>
      <PageHeader title={t.title} actions={can('calendar.create') && <Button appearance="primary" onClick={() => newOn(selected)}>{t.newEvent}</Button>} />
      <div className="cal-toolbar">
        <div className="cal-nav">
          <IconButton icon={ChevronLeftIcon} label={t.previous} onClick={() => update({ date: dayKey(shift(view, anchor, -1)), day: null })} />
          <Button onClick={() => update({ date: null, day: null })}>{t.today}</Button>
          <IconButton icon={ChevronRightIcon} label={t.next} onClick={() => update({ date: dayKey(shift(view, anchor, 1)), day: null })} />
          <h2 className="cal-title">{title}</h2>
        </div>
        <div className="cal-controls">
          <div className="stage-tabs" role="tablist" aria-label={t.show}>
            {views.map((v) => (
              <button key={v} type="button" role="tab" aria-selected={v === view} className={`stage-tab${v === view ? ' is-active' : ''}`} onClick={() => update({ view: v === 'month' ? null : v })}>
                {t.views[v]}
              </button>
            ))}
          </div>
          {whoOptions.length > 1 && (
            <div className="cal-who">
              <Select
                aria-label={t.show}
                options={whoOptions}
                value={whoOptions.find((o) => o.value === who) ?? whoOptions[0]}
                onChange={(o) => update({ who: o && o.value !== 'me' ? o.value : null })}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
                isSearchable={whoOptions.length > 8}
              />
            </div>
          )}
        </div>
      </div>
      <div className="cal-legend" role="group" aria-label={t.show}>
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={!hidden.has(k)}
            className={`cal-legend-item cal-kind-${k}${hidden.has(k) ? ' is-off' : ''}`}
            onClick={() => {
              const next = new Set(hidden);
              if (next.has(k)) next.delete(k);
              else next.add(k);
              update({ hide: [...next].join(',') || null });
            }}
          >
            <span className="cal-dot" aria-hidden="true" />
            {t.kinds[k]}
          </button>
        ))}
      </div>
      <NotifyBanner />
      <ErrorNotice error={query.error} />

      {view === 'month' && (
        <div className="cal-month-wrap">
          <div className="cal-month" role="grid" aria-label={title}>
            {days.slice(0, 7).map((d) => (
              <div key={`h-${dayKey(d)}`} className="cal-weekday" role="columnheader">
                {formatWeekday(d)}
              </div>
            ))}
            {days.map((d) => {
              const list = itemsOn(d);
              const cls = [
                'cal-day',
                d.getMonth() !== anchor.getMonth() ? 'is-outside' : '',
                sameDay(d, today) ? 'is-today' : '',
                sameDay(d, selected) ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div key={dayKey(d)} className={cls} role="gridcell">
                  <button type="button" className="cal-day-number" aria-label={`${formatDay(d)}, ${list.length}`} onClick={() => update({ day: dayKey(d) })}>
                    {d.getDate()}
                  </button>
                  <div className="cal-dots" aria-hidden="true">
                    {[...new Set(list.map((i) => i.kind))].map((k) => (
                      <span key={k} className={`cal-dot cal-kind-${k}`} />
                    ))}
                  </div>
                  <ul className="cal-chips">
                    {list.slice(0, MAX_CHIPS).map((item) => (
                      <li key={`${item.kind}-${item.id}-${item.start}`}>
                        <button type="button" className={`cal-chip ${kindClass(item)}`} onClick={() => openItem(item)} title={`${itemTime(item)} ${itemLabel(item)}`}>
                          {item.allDay ? '' : `${formatTime(item.start)} `}
                          {itemLabel(item)}
                        </button>
                      </li>
                    ))}
                    {list.length > MAX_CHIPS && (
                      <li>
                        <button type="button" className="cal-more" onClick={() => update({ day: dayKey(d) })}>
                          {t.more(list.length - MAX_CHIPS)}
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}
          </div>
          <section className="cal-selected panel" aria-live="polite">
            <div className="cal-selected-head">
              <h3>{formatDay(selected)}</h3>
              {can('calendar.create') && (
                <Button appearance="subtle" onClick={() => newOn(selected)}>
                  {t.newEvent}
                </Button>
              )}
            </div>
            {selectedItems.length ? agendaList(selectedItems) : <p className="muted">{t.nothing}</p>}
          </section>
        </div>
      )}

      {view === 'week' && (
        <div className="cal-timegrid" role="grid" aria-label={title}>
          <div className="cal-tg-corner" />
          {days.map((d) => (
            <div key={`h-${dayKey(d)}`} className={`cal-tg-head${sameDay(d, today) ? ' is-today' : ''}`} role="columnheader">
              <span className="cal-week-name">{formatWeekday(d)}</span>
              <span className="cal-week-date">{d.getDate()}</span>
            </div>
          ))}
          <div className="cal-tg-allday-label">{t.allDayShort}</div>
          {days.map((d) => (
            <div key={`a-${dayKey(d)}`} className="cal-tg-allday">
              {itemsOn(d)
                .filter((i) => i.allDay)
                .map((item) => (
                  <button key={`${item.kind}-${item.id}-${item.start}`} type="button" className={`cal-chip ${kindClass(item)}`} onClick={() => openItem(item)}>
                    {itemLabel(item)}
                  </button>
                ))}
            </div>
          ))}
          <div className="cal-tg-hours" aria-hidden="true">
            {Array.from({ length: 18 }, (_, h) => (
              <div key={h} className="cal-tg-hour">{h === 0 ? '' : formatTime(new Date(2000, 0, 1, GRID_START_HOUR + h))}</div>
            ))}
          </div>
          {days.map((d) => (
            <div
              key={`g-${dayKey(d)}`}
              className={`cal-tg-day${sameDay(d, today) ? ' is-today' : ''}`}
              role="gridcell"
              aria-label={formatDay(d)}
              onClick={(e) => {
                if (e.target === e.currentTarget && can('calendar.create')) newOn(d);
              }}
            >
              {sameDay(d, today) && nowRow(today) && <div className={`cal-now cal-at-${nowRow(today)}`} aria-hidden="true" />}
              {layoutDay(itemsOn(d), d).map(({ item, group, className }) =>
                group.length > 1 ? (
                  <button
                    key={`g-${item.id}-${item.start}`}
                    type="button"
                    className={`cal-tg-item ${className} cal-kind-${item.kind}`}
                    title={group.map((g) => itemLabel(g)).join(', ')}
                    onClick={() => update({ view: 'agenda', day: dayKey(d), date: dayKey(d) })}
                  >
                    <span className="cal-tg-item-title">{t.groupCount(group.length)}</span>
                    <span className="cal-item-time">{formatTime(item.start)}</span>
                  </button>
                ) : (
                <button
                  key={`${item.kind}-${item.id}-${item.start}`}
                  type="button"
                  className={`cal-tg-item ${className} ${kindClass(item)}`}
                  title={`${itemTime(item)} ${itemLabel(item)}`}
                  onClick={() => openItem(item)}
                >
                  <span className="cal-tg-item-title">{itemLabel(item)}</span>
                  <span className="cal-item-time">{itemTime(item)}</span>
                </button>
                ),
              )}
            </div>
          ))}
        </div>
      )}

      {view === 'week' && (
        <div className="cal-week">
          {days.map((d) => {
            const list = itemsOn(d);
            return (
              <section key={dayKey(d)} className={`cal-week-day${sameDay(d, today) ? ' is-today' : ''}`}>
                <header className="cal-week-head">
                  <span className="cal-week-name">{formatWeekday(d)}</span>
                  <span className="cal-week-date">{d.getDate()}</span>
                  {can('calendar.create') && (
                    <button type="button" className="cal-add" aria-label={`${t.newEvent}, ${formatDay(d)}`} onClick={() => newOn(d)}>
                      +
                    </button>
                  )}
                </header>
                {list.length ? agendaList(list) : <p className="muted cal-empty">{t.nothing}</p>}
              </section>
            );
          })}
        </div>
      )}

      {view === 'agenda' && (
        <div className="cal-agenda">
          {days.filter((d) => itemsOn(d).length).length === 0 && !query.isPending && <p className="muted">{t.nothingRange}</p>}
          {days
            .filter((d) => itemsOn(d).length)
            .map((d) => (
              <section key={dayKey(d)} className="cal-agenda-day panel">
                <h3 className={sameDay(d, today) ? 'cal-today-text' : undefined}>{sameDay(d, today) ? `${t.today} · ${formatDay(d)}` : formatDay(d)}</h3>
                {agendaList(itemsOn(d))}
              </section>
            ))}
        </div>
      )}

      {params.get('new') && (
        <EventModal
          defaults={{ day: params.get('newDay') ?? undefined, leadId: params.get('leadId'), dealId: params.get('dealId'), leadLabel: params.get('client') ?? undefined }}
          onClose={() => update({ new: null, newDay: null, leadId: null, dealId: null, client: null })}
        />
      )}
      {params.get('event') && <EventModal eventId={params.get('event') as string} occurrence={params.get('occ')} onClose={() => update({ event: null, occ: null })} />}
    </>
  );
}

/** Upcoming meetings, visits and follow-ups for one lead or deal, with a button to schedule a meeting. */
export function RecordSchedule({ leadId, dealId, title }: { leadId?: string; dealId?: string; title?: string }) {
  const navigate = useNavigate();
  const { can } = useSession();
  const from = startOfWeek(new Date());
  const to = addDays(from, 60);
  const key = leadId ? `leadId=${leadId}` : `dealId=${dealId}`;
  const query = useQuery({
    queryKey: ['calendar', 'record', key],
    queryFn: async () => {
      const res = await api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&${key}&kinds=event`);
      const now = Date.now();
      // A repeating meeting shows once: its next date, marked as repeating.
      const seen = new Set<string>();
      return res.items.filter((i) => new Date(i.end).getTime() >= now && !seen.has(i.id) && (seen.add(i.id), true));
    },
  });
  const upcoming = query.data ?? [];
  return (
    <div className="stack-sm">
      {upcoming.length ? (
        <ul className="cal-agenda-items">
          {upcoming.map((item) => (
            <li key={item.id}>
              <button type="button" className={`cal-item cal-kind-${item.kind}`} onClick={() => navigate(`/app/calendar?date=${dayKey(new Date(item.start))}&day=${dayKey(new Date(item.start))}&event=${item.id}${item.repeats ? `&occ=${encodeURIComponent(item.start)}` : ''}`)}>
                <span className="cal-item-time">{`${formatShortDay(new Date(item.start))}, ${item.allDay ? t.allDay : formatTime(item.start)}`}</span>
                <span className="cal-item-main">
                  <span className="cal-item-title">{item.title}</span>
                  <span className="cal-item-meta">{[t.types[item.type], item.repeats ? t.repeatsLabel : null, item.location].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t.nothing}</p>
      )}
      {can('calendar.create') && (
        <div>
          <Button
            onClick={() =>
              navigate(`/app/calendar?new=1&${key}${title ? `&client=${encodeURIComponent(title)}` : ''}`)
            }
          >
            {t.schedule}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Lets people turn on reminder notifications for this device, or tells them they are blocked. */
function NotifyBanner() {
  const supported = typeof Notification !== 'undefined';
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  const [hidden, setHidden] = useState(() => localStorage.getItem('archcrm.notify.hidden') === permission);
  if (!supported || hidden || permission === 'granted') return null;
  return (
    <div className="notify-banner">
      <SectionMessage
        appearance={permission === 'denied' ? 'warning' : 'information'}
        title={t.notifyTitle}
        actions={
          permission === 'default'
            ? [
                <SectionMessageAction key="allow" onClick={async () => setPermission(await Notification.requestPermission())}>
                  {t.notifyAllow}
                </SectionMessageAction>,
                <SectionMessageAction
                  key="hide"
                  onClick={() => {
                    localStorage.setItem('archcrm.notify.hidden', permission);
                    setHidden(true);
                  }}
                >
                  {t.dismiss}
                </SectionMessageAction>,
              ]
            : [
                <SectionMessageAction
                  key="hide"
                  onClick={() => {
                    localStorage.setItem('archcrm.notify.hidden', permission);
                    setHidden(true);
                  }}
                >
                  {t.dismiss}
                </SectionMessageAction>,
              ]
        }
      >
        <p>{permission === 'denied' ? t.notifyBlocked : t.notifyBody}</p>
      </SectionMessage>
    </div>
  );
}
