import Button from '@atlaskit/button/new';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import { dayKey, formatTime } from '../lib/calendar';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const t = labels.calendar;
const SEEN_KEY = 'archcrm.reminders.seen';

interface Reminder {
  id: string;
  title: string;
  start: string;
  location: string | null;
  allDay: boolean;
}

const readSeen = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

/** Meeting reminders while the app is open: a banner in the app and, if allowed, a phone or desktop notification. */
export function Reminders() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<string[]>(readSeen);
  const query = useQuery({
    queryKey: ['calendar-reminders'],
    queryFn: () => api<{ reminders: Reminder[] }>('/api/calendar/reminders'),
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    enabled: can('calendar.view'),
  });
  const due = (query.data?.reminders ?? []).filter((r) => !dismissed.includes(`${r.id}@${r.start}`));

  useEffect(() => {
    const notified = new Set(readSeen().concat(JSON.parse(sessionStorage.getItem(`${SEEN_KEY}.os`) ?? '[]') as string[]));
    const fresh = due.filter((r) => !notified.has(`${r.id}@${r.start}`));
    if (!fresh.length || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    for (const r of fresh) new Notification(t.reminderTitle, { body: t.reminderAt(r.title, formatTime(r.start)), tag: `${r.id}@${r.start}` });
    sessionStorage.setItem(`${SEEN_KEY}.os`, JSON.stringify([...notified, ...fresh.map((r) => `${r.id}@${r.start}`)]));
  }, [due]);

  if (!due.length) return null;
  const dismiss = (key: string) => {
    const next = [...dismissed, key];
    setDismissed(next);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(next));
  };
  return (
    <div className="reminders" role="status">
      {due.map((r) => {
        const key = `${r.id}@${r.start}`;
        const day = dayKey(new Date(r.start));
        return (
          <div key={key} className="reminder">
            <div className="reminder-text">
              <strong>{t.reminderTitle}</strong>
              <span>{[t.reminderAt(r.title, r.allDay ? t.allDayShort : formatTime(r.start)), r.location].filter(Boolean).join(' · ')}</span>
            </div>
            <div className="reminder-actions">
              <Button
                spacing="compact"
                onClick={() => {
                  dismiss(key);
                  navigate(`/app/calendar?date=${day}&day=${day}&event=${r.id}`);
                }}
              >
                {t.open}
              </Button>
              <Button spacing="compact" appearance="subtle" onClick={() => dismiss(key)}>
                {t.dismiss}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
