import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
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
import { CalendarIcon, LocationIcon } from '../ui/icons';

const t = labels.upcoming;

/**
 * What is planned with this client: site visits, meetings and open tasks, in one card, on a lead, deal or contact.
 * Meetings and tasks are added from here, over the page; the site visit button is in the page's header.
 */
export function Upcoming({ leadId, dealId, contactId, name, adding, onAdding }: { leadId?: string; dealId?: string; contactId?: string; name: string; adding: boolean; onAdding: (on: boolean) => void }) {
  const { can } = useSession();
  const [meeting, setMeeting] = useState<'new' | string | null>(null);
  const purposes = useVisitOptions().data?.purposes ?? [];
  const from = addDays(new Date(), 0);
  const key = leadId ? `leadId=${leadId}` : dealId ? `dealId=${dealId}` : `contactId=${contactId}`;
  const plan = useQuery({
    queryKey: ['calendar', 'upcoming', key],
    enabled: can('calendar.view'),
    queryFn: async () => {
      const res = await api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(addDays(from, 90).toISOString())}&${key}&kinds=event,visit`);
      const now = Date.now();
      // A repeating meeting shows once, on its next date.
      const seen = new Set<string>();
      return res.items.filter((i) => !(i.kind === 'visit' && ['completed', 'no_show'].includes(i.status ?? '')) && new Date(i.end).getTime() >= now && !seen.has(i.id) && (seen.add(i.id), true));
    },
  });
  const tasks = useQuery({ queryKey: ['tasks', key], enabled: can('tasks.view'), queryFn: () => api<{ tasks: Task[] }>(`/api/tasks?${key}`) });
  const open = (tasks.data?.tasks ?? []).filter((x) => x.status === 'open').sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'));
  const items = plan.data ?? [];
  return (
    <section className="card next-card">
      <div className="hstack">
        <h2 className="card-title fill">{t.title}</h2>
        {can('calendar.create') && <Button spacing="compact" onClick={() => setMeeting('new')}>{t.meeting}</Button>}
        {can('tasks.create') && !adding && <Button spacing="compact" onClick={() => onAdding(true)}>{labels.tasks.add}</Button>}
      </div>
      {adding && <QuickAddTask leadId={leadId} dealId={dealId} contactId={contactId} onDone={() => onAdding(false)} onCancel={() => onAdding(false)} />}
      {items.length > 0 && (
        <ul className="go-list">
          {items.map((i) => {
            const when = `${formatShortDay(new Date(i.start))}, ${i.allDay ? labels.calendar.allDay : formatTime(i.start)}`;
            const title = i.kind === 'visit' ? t.visit(purposes.find((p) => p.key === i.type)?.label ?? '') : i.title;
            const body = (
              <>
                <span className="go-icon" aria-hidden="true">{i.kind === 'visit' ? <LocationIcon label="" size="small" /> : <CalendarIcon label="" size="small" />}</span>
                <span className="item-main">
                  <span className="item-title">{title}</span>
                  <span className="item-detail">{[when, i.repeats ? labels.calendar.repeatsLabel : null, i.location].filter(Boolean).join(' · ')}</span>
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
      {open.length > 0 && <TaskList tasks={open} showLinks={Boolean(contactId)} />}
      {!plan.isPending && !tasks.isPending && !items.length && !open.length && !adding && <p className="muted">{t.none}</p>}
      {meeting && (
        <EventModal
          eventId={meeting === 'new' ? undefined : meeting}
          defaults={meeting === 'new' ? { leadId, dealId, leadLabel: leadId ? name : undefined, title: t.meetingWith(name), guests: contactId ? [{ id: contactId, name }] : undefined } : undefined}
          onClose={() => {
            setMeeting(null);
            void plan.refetch();
          }}
        />
      )}
    </section>
  );
}
