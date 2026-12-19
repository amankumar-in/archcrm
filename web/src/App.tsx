import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import { Loading } from './components/common';
import { AcceptInvite } from './pages/auth/AcceptInvite';
import { CreateWorkspace } from './pages/auth/CreateWorkspace';
import { SignIn } from './pages/auth/SignIn';
import { SignUp } from './pages/auth/SignUp';
import { Home } from './pages/Home';
import { LeadDetail } from './pages/leads/LeadDetail';
import { LeadFormPage } from './pages/leads/LeadForm';
import { LeadsList } from './pages/leads/LeadsList';
import { ModulePage } from './pages/ModulePage';
import { NotFound } from './pages/NotFound';
import { FirmSettings } from './pages/settings/FirmSettings';
import { ProfileSettings } from './pages/settings/ProfileSettings';
import { RoleEditor } from './pages/settings/RoleEditor';
import { RolesSettings } from './pages/settings/RolesSettings';
import { SettingsHome } from './pages/settings/SettingsHome';
import { UsersSettings } from './pages/settings/UsersSettings';
import { useSession } from './session/SessionProvider';
import { AppShell } from './shell/AppShell';
import { allNavItems } from './shell/nav';
import { ErrorNotice } from './components/common';

/** Only for signed-in members of a firm. */
const builtModules = new Set(['leads']);

function RequireMember() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'signed-out') {
    const next = location.pathname === '/' ? '' : `?next=${encodeURIComponent(location.pathname)}`;
    return <Navigate to={`/login${next}`} replace />;
  }
  if (status === 'no-workspace') return <Navigate to="/setup" replace />;
  if (status === 'error') return <ErrorNotice error={new Error('Could not load your account. Refresh the page to try again.')} />;
  return <Outlet />;
}

/** Only for signed-out visitors (log in, sign up). */
function RequireGuest() {
  const { status } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'ready') return <Navigate to="/" replace />;
  if (status === 'no-workspace') return <Navigate to="/setup" replace />;
  return <Outlet />;
}

function RequireNoWorkspace() {
  const { status } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'signed-out') return <Navigate to="/login" replace />;
  if (status === 'ready') return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequirePermission({ permission, children }: { permission?: string; children: React.ReactNode }) {
  const { can } = useSession();
  if (permission && !can(permission)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [
      { path: '/login', element: <SignIn /> },
      { path: '/signup', element: <SignUp /> },
    ],
  },
  { element: <RequireNoWorkspace />, children: [{ path: '/setup', element: <CreateWorkspace /> }] },
  { path: '/invite/:token', element: <AcceptInvite /> },
  {
    element: <RequireMember />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Home /> },
          { path: '/leads', element: <RequirePermission permission="leads.view"><LeadsList /></RequirePermission> },
          { path: '/leads/new', element: <RequirePermission permission="leads.create"><LeadFormPage /></RequirePermission> },
          { path: '/leads/:id', element: <RequirePermission permission="leads.view"><LeadDetail /></RequirePermission> },
          { path: '/leads/:id/edit', element: <RequirePermission permission="leads.edit"><LeadFormPage /></RequirePermission> },
          ...allNavItems
            .filter((item) => item.path !== '/' && !builtModules.has(item.key))
            .map((item) => ({
              path: item.path,
              element: (
                <RequirePermission permission={item.permission}>
                  <ModulePage item={item} />
                </RequirePermission>
              ),
            })),
          { path: '/settings', element: <SettingsHome /> },
          { path: '/settings/firm', element: <FirmSettings /> },
          { path: '/settings/users', element: <UsersSettings /> },
          { path: '/settings/roles', element: <RolesSettings /> },
          { path: '/settings/roles/:id', element: <RoleEditor /> },
          { path: '/settings/profile', element: <ProfileSettings /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
