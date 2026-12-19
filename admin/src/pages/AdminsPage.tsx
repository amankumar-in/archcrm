import { useQuery } from '@tanstack/react-query';
import { api, formatDate, formatDateTime } from '../api';
import { Page, State } from './common';

export function AdminsPage() {
  const query = useQuery({
    queryKey: ['admins'],
    queryFn: () => api<{ admins: Array<{ id: string; name: string; email: string; lastLoginAt: string | null; createdAt: string }> }>('/api/platform/admins'),
  });
  return (
    <Page title="Platform admins">
      <p className="muted">New admins and password resets are done on the server with the create-platform-admin script.</p>
      <State isPending={query.isPending} error={query.error} />
      {query.data && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Last login</th><th>Added</th></tr></thead>
            <tbody>
              {query.data.admins.map((a) => (
                <tr key={a.id}><td>{a.name}</td><td>{a.email}</td><td className="nowrap">{formatDateTime(a.lastLoginAt)}</td><td className="nowrap">{formatDate(a.createdAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
