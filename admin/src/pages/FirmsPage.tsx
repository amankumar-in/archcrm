import Textfield from '@atlaskit/textfield';
import Lozenge from '@atlaskit/lozenge';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, formatDate } from '../api';
import { Page, State } from './common';
import { LoginAs } from './LoginAs';
import { FirmAccount, type FirmAccountData } from './FirmAccount';

const firmTypes: Record<string, string> = {
  interior_design: 'Interior design studio',
  architecture: 'Architecture practice',
  design_build: 'Design and build',
  modular: 'Modular kitchens and wardrobes',
  other: 'Other',
};

interface FirmRow {
  id: string;
  name: string;
  firmType: string;
  city: string | null;
  createdAt: string;
  users: number;
  leads: number;
  owner: string | null;
}

export function FirmsPage() {
  const [q, setQ] = useState('');
  const query = useQuery({
    queryKey: ['firms', q],
    queryFn: () => api<{ firms: FirmRow[] }>(`/api/platform/firms${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  });
  return (
    <Page title="Firms">
      <div className="toolbar">
        <Textfield aria-label="Search firms" placeholder="Search by firm name or city" value={q} onChange={(e) => setQ(e.currentTarget.value)} isCompact />
      </div>
      <State isPending={query.isPending} error={query.error} />
      {query.data && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Firm</th><th>Type</th><th>City</th><th>Owner</th><th className="num">Users</th><th className="num">Leads</th><th>Signed up</th></tr></thead>
            <tbody>
              {query.data.firms.map((f) => (
                <tr key={f.id}>
                  <td>
                    <Link to={`/firms/${f.id}`}>{f.name}</Link>{' '}
                    {f.name.startsWith('TEST DATA') && <Lozenge>Test</Lozenge>}
                  </td>
                  <td>{firmTypes[f.firmType] ?? f.firmType}</td>
                  <td>{f.city ?? '—'}</td>
                  <td>{f.owner ?? '—'}</td>
                  <td className="num">{f.users}</td>
                  <td className="num">{f.leads}</td>
                  <td className="nowrap">{formatDate(f.createdAt)}</td>
                </tr>
              ))}
              {query.data.firms.length === 0 && <tr><td colSpan={7} className="muted">No firms found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}

export function FirmDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['firm', id],
    queryFn: () =>
      api<{
        firm: FirmAccountData['firm'] & { name: string; firmType: string; city: string | null; createdAt: string };
        features: Record<string, boolean>;
        members: Array<{ userId: string; name: string; email: string; role: string; status: string; joinedAt: string }>;
        leads: number;
      }>(`/api/platform/firms/${id}`),
  });
  const d = query.data;
  return (
    <Page title={d?.firm.name ?? 'Firm'}>
      <Link to="/firms" className="back">‹ Firms</Link>
      <State isPending={query.isPending} error={query.error} />
      {d && (
        <>
          <dl className="details">
            <dt>Type</dt><dd>{firmTypes[d.firm.firmType] ?? d.firm.firmType}</dd>
            <dt>City</dt><dd>{d.firm.city ?? '—'}</dd>
            <dt>Signed up</dt><dd>{formatDate(d.firm.createdAt)}</dd>
            <dt>Leads</dt><dd>{d.leads}</dd>
          </dl>
          <h2 className="section-title">Users</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th aria-label="Support login" /></tr></thead>
              <tbody>
                {d.members.map((m) => (
                  <tr key={m.email}>
                    <td>{m.name}</td><td>{m.email}</td><td>{m.role}</td>
                    <td><Lozenge appearance={m.status === 'active' ? 'success' : 'removed'}>{m.status === 'active' ? 'Active' : 'Deactivated'}</Lozenge></td>
                    <td className="nowrap">{formatDate(m.joinedAt)}</td>
                    <td className="nowrap">{m.status === 'active' && !d.firm.suspendedAt && <LoginAs firmId={id} firmName={d.firm.name} member={m} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {d.firm.suspendedAt && <p className="muted">Restore the firm’s access to log in as one of its users.</p>}
          <FirmAccount data={{ firm: d.firm, features: d.features }} />
        </>
      )}
    </Page>
  );
}
