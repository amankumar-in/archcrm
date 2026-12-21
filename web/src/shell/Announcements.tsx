import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { labels } from '../labels';

interface Announcement {
  id: string;
  title: string;
  body: string | null;
  tone: 'info' | 'warning' | 'success';
}
const KEY = 'archcrm.announcements.dismissed';

/** Notices from ArchCRM (maintenance, new features) at the top of the app; each can be dismissed once. */
export function AnnouncementBanner() {
  const q = useQuery({ queryKey: ['announcements'], queryFn: () => api<{ announcements: Announcement[] }>('/api/announcements'), staleTime: 5 * 60_000 });
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const shown = (q.data?.announcements ?? []).filter((a) => !dismissed.includes(a.id));
  if (!shown.length) return null;
  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    localStorage.setItem(KEY, JSON.stringify(next));
    setDismissed(next);
  };
  return (
    <div className="announcements">
      {shown.map((a) => (
        <SectionMessage key={a.id} appearance={a.tone === 'warning' ? 'warning' : a.tone === 'success' ? 'success' : 'information'} title={a.title} actions={[<SectionMessageAction key="x" onClick={() => dismiss(a.id)}>{labels.platform.dismiss}</SectionMessageAction>]}>
          {a.body && <p>{a.body}</p>}
        </SectionMessage>
      ))}
    </div>
  );
}
