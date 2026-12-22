import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { toast } from '../components/Toast';
import { openWaitingList, WaitingList } from '../components/WaitingList';
import { labels } from '../labels';
import { useOnline } from '../lib/offline';
import { hasWaiting, ownItems, startOutbox, useOutbox, waitingCount } from '../lib/outbox';
import { keepVisitsOnPhone } from '../lib/visit-changes';
import { useSession } from '../session/SessionProvider';

const o = labels.offline;

/** Says when there is no signal and what is waiting to be sent, on every page, and starts the sending. */
export function OfflineBar() {
  const online = useOnline();
  const items = ownItems(useOutbox());
  const queryClient = useQueryClient();
  const { user, workspace, can } = useSession();
  const userId = user?.id;
  const visits = can('site_visits.view');

  useEffect(() => {
    if (!userId) return;
    let waited = 0;
    void startOutbox(userId, async (sent) => {
      // Work that had waited gets a word; what was sent straight away already shows on the page.
      waited += sent.filter((i) => Date.now() - i.at > 10_000).length;
      // Once, when the last one is through.
      if (waited && !hasWaiting()) {
        toast(o.sent(waited));
        waited = 0;
      }
      if (sent.some((i) => i.kind === 'other')) return queryClient.invalidateQueries();
      const ids = [...new Set(sent.map((i) => i.visitId))];
      await Promise.all([...ids.flatMap((id) => [['visit', id], ['visit-media', id]]), ['visits'], ['lead'], ['deal'], ['project']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    })
      .then((n) => n && toast(o.recovered(n), { kind: 'info', persist: true }))
      // No storage on this browser (some private windows): everything else still works with a signal.
      .catch(() => undefined);
  }, [userId, queryClient]);

  const workspaceId = workspace?.id;
  useEffect(() => {
    if (!online || !visits || !workspaceId) return;
    const get = () => void keepVisitsOnPhone(queryClient).catch(() => undefined);
    // After the page itself has loaded.
    const first = setTimeout(get, 4000);
    const again = setInterval(get, 30 * 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [online, visits, workspaceId, queryClient]);

  const stuck = items.filter((i) => i.state !== 'waiting').length;
  const waiting = items.length - stuck;
  const sending = items.some((i) => i.sending);
  const signedOut = items.some((i) => i.state === 'waiting' && i.error);
  // A quick save on a good signal is over before this could be read, so the bar waits a moment.
  const lasting = useLasting(items.length > 0);
  const text = !online
    ? items.length ? o.offlineWaiting(items.length) : o.offline
    : stuck ? o.attention(stuck) : signedOut ? o.signedOut(waiting) : sending ? o.sending(waiting) : o.waiting(waiting);
  return (
    <>
      {(!online || stuck > 0 || (items.length > 0 && lasting)) && (
        <div className={!online || stuck || signedOut ? 'offline-bar' : 'offline-bar is-sending'} role="status">
          <span>{text}</span>
          {items.length > 0 && <Button spacing="compact" appearance="subtle" onClick={openWaitingList}>{o.view}</Button>}
        </div>
      )}
      <WaitingList />
      <SignOutWarning />
    </>
  );
}

/** True once something has been so for a second and a half. */
function useLasting(on: boolean) {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setLasting(true), 1500);
    return () => {
      clearTimeout(id);
      setLasting(false);
    };
  }, [on]);
  return lasting;
}

// ---------- Logging out with work still on the phone ----------
let asking: ((go: boolean) => void) | null = null;
const listeners = new Set<() => void>();
const setAsking = (fn: typeof asking) => {
  asking = fn;
  listeners.forEach((l) => l());
};
/** True when it is all right to log out: nothing is waiting, or the person was told and chose to. */
export const askBeforeSignOut = () => (waitingCount() ? new Promise<boolean>((resolve) => setAsking(resolve)) : Promise.resolve(true));

export function SignOutWarning() {
  const isAsking = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => Boolean(asking),
  );
  const reply = (go: boolean) => {
    asking?.(go);
    setAsking(null);
  };
  return (
    <ModalTransition>
      {isAsking && (
        <ModalDialog onClose={() => reply(false)} width="small">
          <ModalHeader>
            <ModalTitle appearance="warning">{o.signOut.title}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{o.signOut.body(waitingCount())}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => reply(true)}>{o.signOut.confirm}</Button>
            <Button appearance="primary" onClick={() => reply(false)}>{labels.common.cancel}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </ModalTransition>
  );
}
