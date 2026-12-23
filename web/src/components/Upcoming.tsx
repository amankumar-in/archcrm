import { useKept } from '../lib/useKept';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { labels } from '../labels';
import { api } from '../lib/api';
import { addDays, formatShortDay, formatTime, type CalendarItem } from '../lib/calendar';
import { useVisitOptions } from '../lib/visits';
import { EventModal } from '../pages/calendar/EventModal';
import type { Task } from '../lib/tasks';
import { QuickAddTask, TaskList } from '../pages/tasks/TaskParts';
import { useSession } from '../session/SessionProvider';
import Button from '../ui/Button';
import { AddIcon, CalendarIcon, LocationIcon, TaskIcon } from '../ui/icons';
import { MenuButton } from './MenuButton';

const t = labels.upcoming;
const FEW = 5;
/** A visit whose time has passed and was never closed still needs someone, so it stays at the top. */
const isLate = (i: CalendarItem, now: number) => i.kind === 'visit' && i.status === 'scheduled' && new Date(i.end).getTime() < now;

/**
 * What is planned with this client: site visits, meetings and open tasks, in one card, on a lead, deal, contact or project.
 * Meetings and tasks are added from here, over the page, and site visits from the booking window.
 */
export function Upcoming({ leadId, dealId, projectId, contactId, name, adding, onAdding, onVisit, planned, without, first }: { /** A row above what is planned: the next follow-up. */ first?: ReactNode; /** A task shown elsewhere on the page (the next follow-up). */ without?: string; /** Something else on this page is planned (a follow-up), so "nothing scheduled" would be untrue. */ planned?: boolean; /** Opens the booking window; without it, visits are not booked from here. */ onVisit?: () => void; leadId?: string; dealId?: string; /** A project's card; `contactId` is then only the client to invite. */ projectId?: string; contactId?: string; name: string; adding: boolean; onAdding: (on: boolean) => void }) {
  const { can } = useSession();
  const [meeting, setMeeting] = useState<'new' | string | null>(null);
  const [all, setAll] = useState(false);
  const purposes = useVisitOptions().data?.purposes ?? [];
  const from = addDays(new Date(), 0);
  const key = projectId ? `projectId=${projectId}` : leadId ? `leadId=${leadId}` : dealId ? `dealId=${dealId}` : `contactId=${contactId}`;
  const plan = useQuery({
    queryKey: ['calendar', 'upcoming', key],
    enabled: can('calendar.view'),
    queryFn: async () => {
      const res = await api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(addDays(from, -60).toISOString())}&to=${encodeURIComponent(addDays(from, 90).toISOString())}&${key}&kinds=event,visit`);
      const now = Date.now();
      // A repeating meeting shows once, on its next date.
      const seen = new Set<string>();
      return res.items.map((i) => ({ ...i, late: isLate(i, now) })).filter((i) => !(i.kind === 'visit' && ['completed', 'no_show'].includes(i.status ?? '')) && (new Date(i.end).getTime() >= now || i.late) && !seen.has(i.id) && (seen.add(i.id), true));
    },
  });
  const tasks = useQuery({ queryKey: ['tasks', key], enabled: can('tasks.view'), queryFn: () => api<{ tasks: Task[] }>(`/api/tasks?${key}`) });
  const every = tasks.data?.tasks ?? [];
  const kept = useKept(every.filter((x) => x.status === 'open').map((x) => x.id));
  const open = every.filter((x) => (x.status === 'open' || kept.has(x.id)) && x.id !== without).sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'));
  const items = plan.data ?? [];
  return (
    <section className="card next-card">
      <div className="hstack up-head">
        <h2 className="card-title fill">{t.title}</h2>
        <MenuButton
          label={t.add}
          spacing="compact"
          iconBefore={AddIcon}
          items={[
            onVisit && can('site_visits.create') && { label: t.siteVisit, icon: LocationIcon, onClick: onVisit },
            can('calendar.create') && { label: t.meeting, icon: CalendarIcon, onClick: () => setMeeting('new') },
            can('tasks.create') && !adding && { label: t.task, icon: TaskIcon, onClick: () => onAdding(true) },
          ]}
        />
      </div>
      {first}
      {adding && <QuickAddTask leadId={leadId} dealId={dealId} projectId={projectId} contactId={projectId ? undefined : contactId} onDone={() => onAdding(false)} onCancel={() => onAdding(false)} />}
      {items.length > 0 && (
        <ul className="go-list">
          {(all ? items : items.slice(0, FEW)).map((i) => {
            const when = `${formatShortDay(new Date(i.start))}, ${i.allDay ? labels.calendar.allDay : formatTime(i.start)}`;
            const title = i.kind === 'visit' ? t.visit(purposes.find((p) => p.key === i.type)?.label ?? '') : i.title === t.meetingWith(name) ? t.meeting : i.title;
            const body = (
              <>
                <span className="go-icon" aria-hidden="true">{i.kind === 'visit' ? <LocationIcon label="" size="small" /> : <CalendarIcon label="" size="small" />}</span>
                <span className="item-main">
                  <span className="item-title">{title}</span>
                  <span className="item-detail">{i.late && <span className="text-danger">{t.overdue} · </span>}{[when, i.repeats ? labels.calendar.repeatsLabel : null, i.location].filter(Boolean).join(' · ')}</span>
                </span>
              </>
            );
            return (
              <li key={i.id}>
                {i.kind === 'visit' ? <Link className="go-row" to={`/app/site-visits/${i.id}`}>{body}</Link> : <button type="button" className="go-row" onClick={() => setMeeting(i.id)}>{body}</button>}
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 0 && <TaskList tasks={all ? open : open.slice(0, Math.max(2, FEW - items.length))} showLinks={Boolean(contactId) && !projectId} />}
      {!all && items.length + open.length > FEW + 1 && <div><Button spacing="compact" onClick={() => setAll(true)}>{labels.contactRecord.showAll(items.length + open.length)}</Button></div>}
      {!plan.isPending && !tasks.isPending && !items.length && !open.length && !adding && !planned && <p className="muted">{t.none}</p>}
      {meeting && (
        <EventModal
          eventId={meeting === 'new' ? undefined : meeting}
          defaults={meeting === 'new' ? { leadId, dealId, projectId, clientLabel: leadId || dealId || projectId ? name : undefined, title: t.meetingWith(name), guests: contactId ? [{ id: contactId, name }] : undefined } : undefined}
          onClose={() => {
            setMeeting(null);
            void plan.refetch();
          }}
        />
      )}
    </section>
  );
}
