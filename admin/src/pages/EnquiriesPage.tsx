import Select from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, formatDateTime } from '../api';
import { Page, State } from './common';

interface Enquiry {
  id: string;
  type: 'demo' | 'newsletter';
  name: string | null;
  firm: string | null;
  email: string;
  phone: string | null;
  city: string | null;
  teamSize: string | null;
  firmType: string | null;
  message: string | null;
  utm: string | null;
  status: 'new' | 'contacted' | 'closed';
  createdAt: string;
}

const statusOptions = [
  { label: 'New', value: 'new' },
  { label: 'Contacted', value: 'contacted' },
  { label: 'Closed', value: 'closed' },
];
const typeOptions = [
  { label: 'Demo requests', value: 'demo' },
  { label: 'Newsletter sign-ups', value: 'newsletter' },
];

export function EnquiriesPage() {
  const queryClient = useQueryClient();
  const [type, setType] = useState<'demo' | 'newsletter'>('demo');
  const query = useQuery({
    queryKey: ['enquiries', type],
    queryFn: () => api<{ enquiries: Enquiry[] }>(`/api/platform/enquiries?type=${type}`),
  });
  return (
    <Page title="Website enquiries">
      <div className="toolbar">
        <Select aria-label="Type" options={typeOptions} value={typeOptions.find((o) => o.value === type)} onChange={(o) => o && setType(o.value as 'demo' | 'newsletter')} spacing="compact" />
      </div>
      <State isPending={query.isPending} error={query.error} />
      {query.data && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              {type === 'demo' ? (
                <tr><th>Received</th><th>Name and firm</th><th>Contact</th><th>City</th><th>Team</th><th>Message</th><th>Status</th></tr>
              ) : (
                <tr><th>Received</th><th>Email</th></tr>
              )}
            </thead>
            <tbody>
              {query.data.enquiries.map((e) =>
                type === 'demo' ? (
                  <tr key={e.id}>
                    <td className="nowrap">{formatDateTime(e.createdAt)}</td>
                    <td><strong>{e.name}</strong><span className="sub">{e.firm}</span></td>
                    <td><a href={`tel:${e.phone}`}>{e.phone}</a><span className="sub"><a href={`mailto:${e.email}`}>{e.email}</a></span></td>
                    <td>{e.city ?? '—'}</td>
                    <td>{e.teamSize ?? '—'}</td>
                    <td className="message">{e.message ?? '—'}{e.utm && <span className="sub">{e.utm}</span>}</td>
                    <td className="status-cell">
                      <Select
                        aria-label={`Status for ${e.name}`}
                        options={statusOptions}
                        value={statusOptions.find((o) => o.value === e.status)}
                        spacing="compact"
                        onChange={async (o) => {
                          if (!o) return;
                          await api(`/api/platform/enquiries/${e.id}`, { method: 'PATCH', json: { status: o.value } });
                          await queryClient.invalidateQueries({ queryKey: ['enquiries'] });
                          await queryClient.invalidateQueries({ queryKey: ['overview'] });
                        }}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={e.id}><td className="nowrap">{formatDateTime(e.createdAt)}</td><td>{e.email}</td></tr>
                ),
              )}
              {query.data.enquiries.length === 0 && <tr><td colSpan={7} className="muted">Nothing yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
