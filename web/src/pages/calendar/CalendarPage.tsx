import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import Button, { IconButton } from '@atlaskit/button/new';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, PageHeader } from '../../components/common';
import { API_URL } from '../../config';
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
import { initials } from '../../shell/TopBar';
import { EventModal } from './EventModal';

const t = labels.calendar;
const views = ['day', 'week', 'month', 'agenda', 'team'] as const;
const MAX_CHIPS = 3;
/** Items that can be dragged to a new time: everything with a start, not a group chip. */
const movable = (i: CalendarItem) => !i.allDay && i.kind !== 'stage' && i.kind !== 'delivery' && (i.kind !== 'visit' || i.status === 'scheduled');
const itemKey = (i: CalendarItem) => `${i.kind}|${i.id}|${i.start}`;
const rowPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

interface Column {
  key: string;
  day: Date;
  head: ReactNode;
  isToday: boolean;
  items: CalendarItem[];
}

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, role, user } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const purposes = useVisitOptions().data?.purposes ?? [];
  const seeAll = role?.recordAccess === 'all';
  const allowed = views.filter((v) => v !== 'team' || seeAll);

  const view = (allowed as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as string) : 'month';
  const anchor = params.get('date') ? parseDay(params.get('date') as string) : new Date();
  const selected = params.get('day') ? parseDay(params.get('day') as string) : anchor;
  const who = view === 'team' ? 'all' : (params.get('who') ?? 'me');
  const hidden = new Set((params.get('hide') ?? '').split(',').filter(Boolean));
  const [moveError, setMoveError] = useState<Error | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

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
  const queryKey = ['calendar', from.toISOString(), to.toISOString(), who, shown.join(',')];
  const query = useQuery({
    queryKey,
    queryFn: () =>
      api<{ items: CalendarItem[] }>(
        `/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&who=${who}&kinds=${shown.join(',') || 'none'}`,
      ),
    placeholderData: (prev) => prev,
  });
  const [upFrom] = useState(() => new Date());
  const upcoming = useQuery({
    queryKey: ['calendar', 'upcoming', dayKey(upFrom), shown.join(',')],
    queryFn: () =>
      api<{ items: CalendarItem[] }>(
        `/api/calendar?from=${encodeURIComponent(upFrom.toISOString())}&to=${encodeURIComponent(addDays(upFrom, 14).toISOString())}&who=me&kinds=${shown.join(',') || 'none'}`,
      ),
  });
  const items = query.data?.items ?? [];
  const itemsOn = (day: Date) => items.filter((i) => onDay(i, day));

  const title = view === 'month' ? formatMonth(anchor) : view === 'day' || view === 'team' ? formatDay(days[0]!) : `${formatShortDay(days[0]!)} – ${formatShortDay(days[days.length - 1]!)}`;
  const whoOptions = [
    { label: t.mine, value: 'me' },
    ...(seeAll ? [{ label: t.everyone, value: 'all' }] : []),
    ...(seeAll ? members.filter((m) => m.userId !== user?.id).map((m) => ({ label: m.name, value: m.userId })) : []),
  ];

  const openItem = (item: CalendarItem) => {
    if (item.kind === 'event') update({ event: item.id, occ: item.repeats ? item.start : null });
    else if (item.kind === 'visit') navigate(`/app/site-visits/${item.id}`);
    else if (item.kind === 'follow_up') navigate(`/app/leads/${item.id}`);
    else if (item.kind === 'stage') navigate(`/app/projects/${item.id}`);
    else if (item.kind === 'delivery') navigate(`/app/purchase/${item.id}`);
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

  const newOn = (day: Date, time?: string) => update({ new: '1', newDay: dayKey(day), newTime: time ?? null });

  /** Save a drag: new start (and the same length), shown at once and undone if the server refuses. */
  const move = async (item: CalendarItem, start: Date) => {
    if (start.getTime() === new Date(item.start).getTime()) return;
    const length = new Date(item.end).getTime() - new Date(item.start).getTime();
    const end = new Date(start.getTime() + length);
    setMoveError(null);
    const previous = queryClient.getQueryData<{ items: CalendarItem[] }>(queryKey);
    queryClient.setQueryData<{ items: CalendarItem[] }>(queryKey, (old) => old && { items: old.items.map((i) => (itemKey(i) === itemKey(item) ? { ...i, start: start.toISOString(), end: end.toISOString() } : i)) });
    try {
      await api('/api/calendar/move', { method: 'POST', json: { kind: item.kind, id: item.id, start: start.toISOString(), occurrence: item.repeats ? item.start : undefined } });
    } catch (e) {
      queryClient.setQueryData(queryKey, previous);
      setMoveError(e as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveKey(null);
    const item = items.find((i) => itemKey(i) === String(e.active.id));
    const over = e.over ? String(e.over.id) : null;
    if (!item || !over) return;
    const [mode, dayStr] = over.split(':') as [string, string];
    const target = parseDay(dayStr);
    const old = new Date(item.start);
    if (mode === 'month') {
      // Month grid: same time on the new day.
      void move(item, new Date(target.getFullYear(), target.getMonth(), target.getDate(), old.getHours(), old.getMinutes()));
      return;
    }
    // Time grid: 15-minute steps from how far it was dragged, on the column it was dropped in.
    const steps = Math.round(e.delta.y / rowPx());
    const minutes = old.getHours() * 60 + old.getMinutes() + steps * 15;
    const clamped = Math.max(GRID_START_HOUR * 60, Math.min(23 * 60 + 45, minutes));
    void move(item, new Date(target.getFullYear(), target.getMonth(), target.getDate(), Math.floor(clamped / 60), clamped % 60));
  };
  const activeItem = items.find((i) => itemKey(i) === activeKey);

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
  const canMove = can('calendar.edit') || can('site_visits.edit') || can('tasks.edit');

  /** Hour grid for the day, week and team views. */
  const timeGrid = (columns: Column[]) => (
    <div className={`cal-timegrid cal-cols-${Math.min(columns.length, 12)}`} role="grid" aria-label={title}>
      <div className="cal-tg-corner" />
      {columns.map((c) => (
        <div key={`h-${c.key}`} className={`cal-tg-head${c.isToday ? ' is-today' : ''}`} role="columnheader">
          {c.head}
        </div>
      ))}
      <div className="cal-tg-allday-label">{t.allDayShort}</div>
      {columns.map((c) => (
        <div key={`a-${c.key}`} className="cal-tg-allday">
          {c.items
            .filter((i) => i.allDay)
            .map((item) => (
              <button key={itemKey(item)} type="button" className={`cal-chip ${kindClass(item)}`} onClick={() => openItem(item)}>
                {itemLabel(item)}
              </button>
            ))}
        </div>
      ))}
      <div className="cal-tg-hours" aria-hidden="true">
        {Array.from({ length: 18 }, (_, h) => (
          <div key={h} className="cal-tg-hour">
            {h === 0 ? '' : formatTime(new Date(2000, 0, 1, GRID_START_HOUR + h))}
          </div>
        ))}
      </div>
      {columns.map((c) => (
        <DropColumn key={`g-${c.key}`} id={`grid:${dayKey(c.day)}:${c.key}`} className={`cal-tg-day${c.isToday ? ' is-today' : ''}`} label={formatDay(c.day)} onEmptyClick={(y) => {
            if (!can('calendar.create')) return;
            // The half hour that was clicked becomes the start time, as in Google Calendar.
            const minutes = GRID_START_HOUR * 60 + Math.floor(y / rowPx() / 2) * 30;
            newOn(c.day, `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);
          }}>
          {c.isToday && nowRow(today) && <div className={`cal-now cal-at-${nowRow(today)}`} aria-hidden="true" />}
          {layoutDay(c.items, c.day).map(({ item, group, className }) =>
            group.length > 1 ? (
              <button
                key={`g-${item.id}-${item.start}`}
                type="button"
                className={`cal-tg-item ${className} cal-kind-${item.kind}`}
                title={group.map((g) => itemLabel(g)).join(', ')}
                onClick={() => update({ view: 'agenda', day: dayKey(c.day), date: dayKey(c.day) })}
              >
                <span className="cal-tg-item-title">{t.groupCount(group.length)}</span>
                <span className="cal-item-time">{formatTime(item.start)}</span>
              </button>
            ) : (
              <DragItem key={itemKey(item)} id={itemKey(item)} disabled={!canMove || !movable(item)} className={`cal-tg-item ${className} ${kindClass(item)}${activeKey === itemKey(item) ? ' is-dragging' : ''}`} title={`${itemTime(item)} ${itemLabel(item)}`} onOpen={() => openItem(item)}>
                <span className="cal-tg-item-title">{itemLabel(item)}</span>
                <span className="cal-item-time">{itemTime(item)}</span>
              </DragItem>
            ),
          )}
        </DropColumn>
      ))}
    </div>
  );

  const dayColumns: Column[] = days.map((d) => ({
    key: dayKey(d),
    day: d,
    isToday: sameDay(d, today),
    items: itemsOn(d),
    head: (
      <>
        <span className="cal-week-name">{formatWeekday(d)}</span>
        <span className="cal-week-date">{d.getDate()}</span>
      </>
    ),
  }));
  // Team view: one column per person; an item shows under everyone it involves.
  const teamColumns: Column[] = members.map((m) => ({
    key: m.userId,
    day: days[0]!,
    isToday: false,
    items: itemsOn(days[0]!).filter((i) => i.people.includes(m.userId)),
    head: (
      <span className="cal-team-head">
        <span className="avatar-initials avatar-sm" aria-hidden>
          {initials(m.name)}
        </span>
        <span className="cal-team-name">{m.name}</span>
      </span>
    ),
  }));

  const nextItems = (upcoming.data?.items ?? []).filter((i) => new Date(i.end) >= upFrom).slice(0, 6);

  return (
    <>
      <PageHeader
        crumbs={[{ label: t.title }]}
        title={title}
        actions={
          <span className="quick-actions">
            <Button onClick={() => update({ date: null, day: null })}>{t.today}</Button>
            <IconButton icon={ChevronLeftIcon} label={t.previous} onClick={() => update({ date: dayKey(shift(view, anchor, -1)), day: null })} />
            <IconButton icon={ChevronRightIcon} label={t.next} onClick={() => update({ date: dayKey(shift(view, anchor, 1)), day: null })} />
            <span className="seg" role="group" aria-label={t.show}>
              {allowed.map((v) => (
                <button key={v} type="button" className={v === view ? 'is-on' : undefined} aria-pressed={v === view} onClick={() => update({ view: v === 'month' ? null : v })}>
                  {t.views[v]}
                </button>
              ))}
            </span>
            {can('calendar.create') && (
              <Button appearance="primary" onClick={() => newOn(selected)}>
                {t.newEvent}
              </Button>
            )}
          </span>
        }
      />
      <ErrorNotice error={moveError ?? query.error} />
      <div className="cal-layout">
        <aside className="cal-side">
          <NotifyBanner />
          <section className="panel cal-side-panel">
            <h2 className="panel-title">{t.show}</h2>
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
            {whoOptions.length > 1 && view !== 'team' && (
              <div className="cal-who">
                <Select
                  aria-label={t.person}
                  options={whoOptions}
                  value={whoOptions.find((o) => o.value === who) ?? whoOptions[0]}
                  onChange={(o) => update({ who: o && o.value !== 'me' ? o.value : null })}
                  menuPosition="fixed"
                  menuPortalTarget={document.body}
                  classNamePrefix="modal-select"
                  spacing="compact"
                  isSearchable={whoOptions.length > 8}
                />
              </div>
            )}
            {canMove && <p className="muted cal-hint">{t.dragHint}</p>}
          </section>
          <section className="panel cal-side-panel">
            <h2 className="panel-title">{t.upcoming}</h2>
            {nextItems.length === 0 ? (
              <p className="muted">{t.upcomingNone}</p>
            ) : (
              <ul className="cal-upcoming">
                {nextItems.map((i) => {
                  const d = new Date(i.start);
                  return (
                    <li key={itemKey(i)}>
                      <button type="button" className="cal-upcoming-item" onClick={() => openItem(i)}>
                        <span className="cal-upcoming-time">{i.allDay ? t.allDayShort : formatTime(i.start)}</span>
                        <span className="cal-upcoming-main">
                          <span className="cal-upcoming-title">{itemLabel(i)}</span>
                          <span className="cal-upcoming-sub">{[sameDay(d, today) ? t.today : formatShortDay(d), i.location].filter(Boolean).join(' · ')}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <Button appearance="subtle" onClick={() => setFeedOpen(true)}>
            {t.subscribe}
          </Button>
        </aside>
        <div className="cal-main">
          <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setActiveKey(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveKey(null)}>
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
                    const cls = ['cal-day', d.getMonth() !== anchor.getMonth() ? 'is-outside' : '', sameDay(d, today) ? 'is-today' : '', sameDay(d, selected) ? 'is-selected' : ''].filter(Boolean).join(' ');
                    return (
                      <DropColumn key={dayKey(d)} id={`month:${dayKey(d)}`} className={cls} label={`${formatDay(d)}, ${list.length}`}>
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
                            <li key={itemKey(item)}>
                              <DragItem id={itemKey(item)} disabled={!canMove || !movable(item)} className={`cal-chip ${kindClass(item)}${activeKey === itemKey(item) ? ' is-dragging' : ''}`} title={`${itemTime(item)} ${itemLabel(item)}`} onOpen={() => openItem(item)}>
                                {item.allDay ? '' : `${formatTime(item.start)} `}
                                {itemLabel(item)}
                              </DragItem>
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
                      </DropColumn>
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

            {(view === 'week' || view === 'day') && timeGrid(dayColumns)}
            {view === 'team' && (teamColumns.length ? timeGrid(teamColumns) : <p className="muted">{t.teamEmpty}</p>)}

            {(view === 'week' || view === 'day' || view === 'team') && (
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
            <DragOverlay dropAnimation={null}>{activeItem ? <div className={`cal-chip cal-drag-ghost ${kindClass(activeItem)}`}>{itemLabel(activeItem)}</div> : null}</DragOverlay>
          </DndContext>
        </div>
      </div>

      {params.get('new') && (
        <EventModal
          defaults={{ day: params.get('newDay') ?? undefined, time: params.get('newTime') ?? undefined, leadId: params.get('leadId'), dealId: params.get('dealId'), leadLabel: params.get('client') ?? undefined }}
          onClose={() => update({ new: null, newDay: null, newTime: null, leadId: null, dealId: null, client: null })}
        />
      )}
      {params.get('event') && <EventModal eventId={params.get('event') as string} occurrence={params.get('occ')} onClose={() => update({ event: null, occ: null })} />}
      {feedOpen && <FeedModal onClose={() => setFeedOpen(false)} />}
    </>
  );
}

function DropColumn({ id, className, label, children, onEmptyClick }: { id: string; className: string; label: string; children: ReactNode; onEmptyClick?: (offsetY: number) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${className}${isOver ? ' is-drop' : ''}`}
      role="gridcell"
      aria-label={label}
      onClick={(e) => {
        if (e.target === e.currentTarget) onEmptyClick?.(e.clientY - e.currentTarget.getBoundingClientRect().top);
      }}
    >
      {children}
    </div>
  );
}

function DragItem({ id, disabled, className, title, onOpen, children }: { id: string; disabled: boolean; className: string; title: string; onOpen: () => void; children: ReactNode }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id, disabled });
  return (
    <button ref={setNodeRef} type="button" className={className} title={title} onClick={onOpen} {...listeners} {...attributes}>
      {children}
    </button>
  );
}

function FeedModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: () => api<{ token: string }>('/api/calendar/feed', { method: 'POST', json: {} }) });
  const [copied, setCopied] = useState(false);
  const url = feed.data ? `${API_URL || window.location.origin}/api/public/calendar/${feed.data.token}.ics` : '';
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.subscribeTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={feed.error} />
          <p>{t.subscribeBody}</p>
          <Textfield isReadOnly aria-label={t.subscribeTitle} value={url} isCompact />
          <SectionMessage appearance="warning">
            <p>{t.subscribeWarning}</p>
          </SectionMessage>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          appearance="subtle"
          onClick={async () => {
            const res = await api<{ token: string }>('/api/calendar/feed', { method: 'POST', json: { rotate: true } });
            queryClient.setQueryData(['calendar-feed'], res);
            setCopied(false);
          }}
        >
          {t.rotate}
        </Button>
        <a className="btn-link" href={`https://calendar.google.com/calendar/u/0/r/settings/addbyurl`} target="_blank" rel="noopener noreferrer">
          {t.openGoogle}
        </a>
        <Button
          appearance="primary"
          isDisabled={!url}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? t.copiedLink : t.copy}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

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
