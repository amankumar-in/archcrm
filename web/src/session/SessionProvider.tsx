import { setQuotePrefix } from '../lib/quotations';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { activeWorkspace, api, ApiError } from '../lib/api';
import { authClient } from '../lib/auth-client';
import { stopOutbox } from '../lib/outbox';
import { endSupport, supportOver } from '../lib/support';
import { inSupport, SUPPORT_KEY } from '../lib/support-flag';
import type { MyRole, User, Workspace, WorkspaceSummary } from '../lib/types';

type Status = 'loading' | 'signed-out' | 'no-workspace' | 'ready' | 'error' | 'suspended';

interface SessionValue {
  status: Status;
  user: User | null;
  workspaces: WorkspaceSummary[];
  workspace: Workspace | null;
  role: MyRole | null;
  can: (permission: string) => boolean;
  /** What the firm's plan and ArchCRM's switches include (Settings menus hide the rest). */
  has: (feature: string) => boolean;
  switchWorkspace: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** ArchCRM support is signed in as this person, until this moment (by this device's clock). */
  support: { endsAt: number } | null;
}

/** Who was last signed in on this phone, for opening the app at a site with no signal. */
const LAST_USER = 'archcrm.lastUser';

/** True once something has been loading for five seconds. */
function useSlow(pending: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setSlow(true), 5000);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [pending]);
  return slow;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const auth = authClient.useSession();
  // Reopened with no signal: the server cannot be asked, so the person last signed in on this phone still is. A real
  // answer of "signed out" always wins.
  const noAnswer = Boolean(auth.error && auth.error.status !== 401 && auth.error.status !== 403) || (auth.isPending && !navigator.onLine);
  const slow = useSlow(auth.isPending);
  const userId = auth.data?.user.id ?? (noAnswer || slow ? localStorage.getItem(LAST_USER) : null);
  const signedIn = Boolean(userId);
  useEffect(() => {
    if (auth.data?.user.id) localStorage.setItem(LAST_USER, auth.data.user.id);
    else if (!auth.isPending && !auth.error) localStorage.removeItem(LAST_USER);
  }, [auth.data?.user.id, auth.isPending, auth.error]);

  const me = useQuery({
    queryKey: ['me', userId],
    queryFn: () => api<{ user: User; workspaces: WorkspaceSummary[]; support?: { secondsLeft: number } | null }>('/api/me'),
    enabled: signedIn,
  });

  // Keep the stored workspace valid: fall back to the first one the user belongs to.
  const workspaces = me.data?.workspaces ?? [];
  const storedId = activeWorkspace.get();
  if (me.data && workspaces.length && !workspaces.some((w) => w.id === storedId)) {
    activeWorkspace.set(workspaces[0]!.id);
  }
  const workspaceId = workspaces.length ? activeWorkspace.get() : null;

  const current = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: async () => {
      const r = await api<{ workspace: Workspace; role: MyRole; permissions: string[]; features?: Record<string, boolean> }>('/api/workspace');
      // Quote numbers use the firm's own prefix (Settings > Quotations).
      setQuotePrefix(r.workspace.quotePrefix);
      return r;
    },
    enabled: signedIn && Boolean(workspaceId),
  });

  const secondsLeft = me.data?.support?.secondsLeft;
  const support = useMemo(() => (secondsLeft === undefined ? null : { endsAt: me.dataUpdatedAt + secondsLeft * 1000 }), [secondsLeft, me.dataUpdatedAt]);
  // It ran out while no page was open: whoever this browser belongs to is back, after a word about it.
  const over = !auth.isPending && !auth.error && (auth.data ? me.isFetchedAfterMount && Boolean(me.data) && !support : true);
  useEffect(() => {
    if (over && inSupport()) supportOver();
  }, [over]);
  // Another tab started or ended one: this tab is now someone else's.
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (e.key === SUPPORT_KEY) window.location.reload();
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  const permissions = useMemo(() => new Set(current.data?.permissions ?? []), [current.data]);

  let status: Status = 'loading';
  // What was saved on the phone is enough to work with when a refresh gets no answer.
  const failed = [me, current].find((q) => q.error && !(q.data && !(q.error instanceof ApiError)))?.error;
  if (!auth.isPending && !signedIn) status = 'signed-out';
  else if (current.error instanceof ApiError && current.error.code === 'suspended') status = 'suspended';
  else if (failed) status = me.error instanceof ApiError && me.error.status === 401 ? 'signed-out' : 'error';
  else if (me.data && workspaces.length === 0) status = 'no-workspace';
  else if (me.data && current.data) status = 'ready';

  const refresh = useCallback(async () => {
    await auth.refetch();
    await queryClient.invalidateQueries();
  }, [auth, queryClient]);

  const switchWorkspace = useCallback(
    (id: string) => {
      activeWorkspace.set(id);
      queryClient.clear();
      void auth.refetch();
    },
    [auth, queryClient],
  );

  const signOut = useCallback(async () => {
    // Logging out as someone else must never touch their own sign-in.
    if (inSupport()) {
      window.location.assign((await endSupport()) ?? '/app');
      return;
    }
    await authClient.signOut();
    localStorage.removeItem(LAST_USER);
    stopOutbox();
    activeWorkspace.clear();
    queryClient.clear();
  }, [queryClient]);

  const value: SessionValue = {
    status,
    user: me.data?.user ?? null,
    workspaces,
    workspace: current.data?.workspace ?? null,
    role: current.data?.role ?? null,
    can: (permission) => permissions.has(permission),
    has: (feature) => current.data?.features?.[feature] !== false,
    switchWorkspace,
    refresh,
    signOut,
    support,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
