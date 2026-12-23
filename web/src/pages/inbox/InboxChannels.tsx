import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { ChatChannel } from '../../lib/inbox';
import { IconButton, LinkIconButton } from '../../ui/Button';
import { InstagramIcon, MessengerIcon, WhatsappIcon } from '../../ui/icons';

const t = labels.inbox;
interface Channels { mayConnect: boolean; channels: Array<{ key: ChatChannel; connected: boolean; name: string | null }> }

/** Each app by its own mark, wherever a chat is named. */
export const appIcons = { whatsapp: WhatsappIcon, instagram: InstagramIcon, messenger: MessengerIcon };

/** At the foot of the list, on one line: the apps whose messages do not arrive here yet. Pressing one connects it. */
export function InboxChannels() {
  const [params] = useSearchParams();
  const result = params.get('meta');
  const [busy, setBusy] = useState<ChatChannel | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['inbox-channels'], queryFn: () => api<Channels>('/api/inbox/channels') });
  const connect = async (app: ChatChannel) => {
    setBusy(app);
    setError(null);
    try {
      const { url } = await api<{ url: string }>('/api/inbox/connect', { method: 'POST', quiet: true, json: { app } });
      window.location.assign(url);
    } catch (e) {
      setError(e as Error);
      setBusy(null);
    }
  };
  if (!q.data) return null;
  const left = q.data.channels.filter((c) => !c.connected);
  if (!result && !(left.length && q.data.mayConnect)) return null;
  return (
    <div className="inbox-channels">
      <ErrorNotice error={error} />
      {result && t.connectResult[result] && <p role="status">{t.connectResult[result]}</p>}
      {left.length > 0 && q.data.mayConnect && (
        <div className="inbox-connect" role="group" aria-label={t.connectWhy}>
          <span className="muted">{t.connectWhy}</span>
          {left.map((c) =>
            c.key === 'whatsapp' ? (
              <LinkIconButton key={c.key} icon={appIcons.whatsapp} label={t.connectApp(t.channels.whatsapp!)} href="/app/settings/whatsapp" />
            ) : (
              <IconButton key={c.key} icon={appIcons[c.key]} label={t.connectApp(t.channels[c.key]!)} isLoading={busy === c.key} onClick={() => void connect(c.key)} />
            ),
          )}
        </div>
      )}
    </div>
  );
}
