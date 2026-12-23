import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { ChatChannel } from '../../lib/inbox';

const t = labels.inbox;
interface Channels { mayConnect: boolean; channels: Array<{ key: ChatChannel; connected: boolean; name: string | null; ready: boolean; to: string }> }

/** At the foot of the list: which apps' messages arrive here, and how to add the ones that do not. Gone once all do. */
export function InboxChannels() {
  const q = useQuery({ queryKey: ['inbox-channels'], queryFn: () => api<Channels>('/api/inbox/channels') });
  if (!q.data || q.data.channels.every((c) => c.connected)) return null;
  return (
    <ul className="inbox-channels" aria-label={t.connections}>
      {q.data.channels.map((c) => (
        <li key={c.key}>
          <span>{t.channels[c.key]}</span>
          {c.connected ? (
            <span className="text-success">{c.name ?? t.connected}</span>
          ) : !c.ready ? (
            <span className="muted">{t.notYet}</span>
          ) : q.data.mayConnect ? (
            <Link className="lk" to={c.to}>{t.connectOne}</Link>
          ) : (
            <span className="muted">{t.notConnectedOne}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
