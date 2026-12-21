import { AnnouncementsPage } from './pages/AnnouncementsPage';
import Button from '@atlaskit/button/new';
import Spinner from '@atlaskit/spinner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createBrowserRouter, NavLink, Outlet, RouterProvider } from 'react-router';
import { api } from './api';
import { Logo } from './Logo';
import { AdminsPage } from './pages/AdminsPage';
import { EnquiriesPage } from './pages/EnquiriesPage';
import { FirmDetailPage, FirmsPage } from './pages/FirmsPage';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { UsersPage } from './pages/UsersPage';

interface Admin {
  id: string;
  name: string;
  email: string;
}

export function useAdmin() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<{ admin: Admin }>('/api/platform/me') });
}

function Layout() {
  const me = useAdmin();
  const queryClient = useQueryClient();
  if (me.isPending) return <div className="center"><Spinner size="large" label="Loading" /></div>;
  if (!me.data) return <LoginPage />;
  return (
    <div className="admin">
      <header className="admin-header">
        <div className="admin-header-row">
          <span className="admin-brand">
            <Logo />
            <span className="admin-badge">Platform admin</span>
          </span>
          <span className="admin-user">{me.data.admin.email}</span>
          <Button
            appearance="subtle"
            onClick={async () => {
              await api('/api/platform/logout', { method: 'POST' });
              queryClient.clear();
              await me.refetch();
            }}
          >
            Log out
          </Button>
        </div>
        <nav className="admin-nav" aria-label="Sections">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/firms">Firms</NavLink>
          <NavLink to="/users">Users</NavLink>
          <NavLink to="/enquiries">Demo requests</NavLink>
          <NavLink to="/announcements">Announcements</NavLink>
          <NavLink to="/admins">Admins</NavLink>
        </nav>
      </header>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <OverviewPage /> },
      { path: '/firms', element: <FirmsPage /> },
      { path: '/firms/:id', element: <FirmDetailPage /> },
      { path: '/users', element: <UsersPage /> },
      { path: '/enquiries', element: <EnquiriesPage /> },
      { path: '/admins', element: <AdminsPage /> },
      { path: '/announcements', element: <AnnouncementsPage /> },
      { path: '*', element: <p>Page not found.</p> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
