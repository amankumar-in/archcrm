import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { sendOutbox } from '../lib/api';
import { useOnline, usePending } from '../lib/offline';
import { labels } from '../labels';

/** Says when the phone has no signal and how many changes are waiting; sends them when the signal returns. */
export function OfflineBar() {
  const online = useOnline();
  const pending = usePending();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (online && pending > 0) void sendOutbox(() => void queryClient.invalidateQueries());
  }, [online, pending, queryClient]);
  if (online && pending === 0) return null;
  return (
    <div className={online ? 'offline-bar is-sending' : 'offline-bar'} role="status">
      {online ? labels.offline.sending(pending) : pending ? labels.offline.offlineWaiting(pending) : labels.offline.offline}
    </div>
  );
}
