import NotificationIcon from '@atlaskit/icon/core/notification';
import CrossIcon from '@atlaskit/icon/core/cross';
import Button, { IconButton } from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { API_URL } from '../../config';
import { api } from '../../lib/api';
import { addDays, dayKey, formatShortDay, formatTime, startOfWeek, type CalendarItem } from '../../lib/calendar';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.calendar;

export { CalendarPage } from './CalendarScreen';

export function FeedModal({ onClose }: { onClose: () => void }) {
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

export function RecordSchedule({ leadId, dealId, contactId, title }: { leadId?: string; dealId?: string; contactId?: string; title?: string }) {
  const navigate = useNavigate();
  const { can } = useSession();
  const from = startOfWeek(new Date());
  const to = addDays(from, 60);
  // A contact's schedule covers meetings where they are a guest and those on their leads and deals.
  const key = leadId ? `leadId=${leadId}` : dealId ? `dealId=${dealId}` : `contactId=${contactId}`;
  const query = useQuery({
    queryKey: ['calendar', 'record', key],
    queryFn: async () => {
      const res = await api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&${key}&kinds=${contactId ? 'event,visit' : 'event'}`);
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
export function NotifyBanner() {
  const supported = typeof Notification !== 'undefined';
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  const [hidden, setHidden] = useState(() => localStorage.getItem('archcrm.notify.hidden') === permission);
  if (!supported || hidden || permission === 'granted') return null;
  const hide = () => {
    localStorage.setItem('archcrm.notify.hidden', permission);
    setHidden(true);
  };
  // A one-line notice with its action and ×, as Google shows its "Enable desktop notifications" bar.
  return (
    <div className="notify-banner" role="status" title={permission === 'denied' ? t.notifyBlocked : t.notifyBody}>
      <NotificationIcon label="" size="small" color="currentColor" />
      <span className="notify-banner-text">{permission === 'denied' ? t.notifyBlockedShort : t.notifyTitle}</span>
      {permission === 'default' && (
        <button type="button" className="notify-banner-action" onClick={async () => setPermission(await Notification.requestPermission())}>
          {t.notifyAllowShort}
        </button>
      )}
      <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.dismiss} onClick={hide} />
    </div>
  );
}
