import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api';
import { Page, State } from './common';

interface Overview {
  firms: number;
  users: number;
  leads: number;
  newDemoRequests: number;
  firmsThisWeek: number;
  usersThisWeek: number;
}

export function OverviewPage() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/api/platform/overview') });
  const d = q.data;
  return (
    <Page title="Overview">
      <State isPending={q.isPending} error={q.error} />
      {d && (
        <div className="stats">
          <Link to="/firms" className="stat"><span className="stat-label">Firms</span><span className="stat-value">{d.firms}</span><span className="stat-sub">{`${d.firmsThisWeek} new this week`}</span></Link>
          <Link to="/users" className="stat"><span className="stat-label">Users</span><span className="stat-value">{d.users}</span><span className="stat-sub">{`${d.usersThisWeek} new this week`}</span></Link>
          <div className="stat"><span className="stat-label">Leads in all firms</span><span className="stat-value">{d.leads}</span></div>
          <Link to="/enquiries" className="stat"><span className="stat-label">New demo requests</span><span className="stat-value">{d.newDemoRequests}</span><span className="stat-sub">Waiting for a call</span></Link>
        </div>
      )}
    </Page>
  );
}
