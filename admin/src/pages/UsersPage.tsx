import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, formatDate, formatDateTime } from '../api';
import { Page, State } from './common';

export function UsersPage() {
  const [q, setQ] = useState('');
  const query = useQuery({
    queryKey: ['users', q],
    queryFn: () =>
      api<{ users: Array<{ id: string; name: string; email: string; createdAt: string; firms: string | null; lastActiveAt: string | null }> }>(
        `/api/platform/users${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      ),
  });
  return (
    <Page title="Users">
      <div className="toolbar">
        <Textfield aria-label="Search users" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.currentTarget.value)} isCompact />
      </div>
      <State isPending={query.isPending} error={query.error} />
      {query.data && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Firms</th><th>Last active</th><th>Signed up</th></tr></thead>
            <tbody>
              {query.data.users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td><td>{u.email}</td><td>{u.firms ?? <span className="muted">No firm yet</span>}</td>
                  <td className="nowrap">{formatDateTime(u.lastActiveAt)}</td><td className="nowrap">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
              {query.data.users.length === 0 && <tr><td colSpan={5} className="muted">No users found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
