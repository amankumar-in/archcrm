import { setQuotePrefix } from '../lib/quotations';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { activeWorkspace, api, ApiError } from '../lib/api';
import { authClient } from '../lib/auth-client';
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
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const auth = authClient.useSession();
  const signedIn = Boolean(auth.data?.user);

  const me = useQuery({
    queryKey: ['me', auth.data?.user.id],
    queryFn: () => api<{ user: User; workspaces: WorkspaceSummary[] }>('/api/me'),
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

  const permissions = useMemo(() => new Set(current.data?.permissions ?? []), [current.data]);

  let status: Status = 'loading';
  if (!auth.isPending && !signedIn) status = 'signed-out';
  else if (current.error instanceof ApiError && current.error.code === 'suspended') status = 'suspended';
  else if (me.error || current.error) status = me.error instanceof ApiError && me.error.status === 401 ? 'signed-out' : 'error';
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
    await authClient.signOut();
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
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
