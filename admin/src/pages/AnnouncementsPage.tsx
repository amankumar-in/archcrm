import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, formatDateTime } from '../api';
import { Page, State } from './common';

interface Announcement {
  id: string;
  title: string;
  body: string | null;
  tone: string;
  workspaceIds: string[];
  startsAt: string;
  endsAt: string | null;
}

/** Notices to firms (maintenance, new features), shown as a banner in the app until they end. */
export function AnnouncementsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['announcements'], queryFn: () => api<{ announcements: Announcement[] }>('/api/platform/announcements') });
  const firms = useQuery({ queryKey: ['firms', ''], queryFn: () => api<{ firms: Array<{ id: string; name: string }> }>('/api/platform/firms') });
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tone, setTone] = useState('info');
  const [to, setTo] = useState<string[]>([]);
  const [endsAt, setEndsAt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const firmOptions = (firms.data?.firms ?? []).map((f) => ({ value: f.id, label: f.name }));
  const now = new Date().toISOString();
  return (
    <Page title="Announcements">
      <form
        className="stack panel"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            await api('/api/platform/announcements', { method: 'POST', json: { title, body: body || null, tone, workspaceIds: to, endsAt: endsAt ? new Date(`${endsAt}T23:59:59+05:30`).toISOString() : null } });
            setTitle('');
            setBody('');
            setTo([]);
            setEndsAt('');
            await queryClient.invalidateQueries({ queryKey: ['announcements'] });
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Could not send.');
          }
        }}
      >
        <h2 className="section-title">New announcement</h2>
        <Textfield aria-label="Title" placeholder="Title, for example “Maintenance tonight 11 pm to 11:30 pm”" value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
        <TextArea aria-label="Details" placeholder="Details (optional)" value={body} onChange={(e) => setBody(e.currentTarget.value)} />
        <Select aria-label="Tone" options={[{ value: 'info', label: 'Information' }, { value: 'warning', label: 'Warning' }, { value: 'success', label: 'Good news' }]} value={{ value: tone, label: tone === 'warning' ? 'Warning' : tone === 'success' ? 'Good news' : 'Information' }} onChange={(o) => o && setTone(o.value)} />
        <Select aria-label="Firms" isMulti placeholder="Every firm" options={firmOptions} value={firmOptions.filter((o) => to.includes(o.value))} onChange={(l) => setTo(l.map((o) => o.value))} />
        <Textfield aria-label="Ends on" type="date" value={endsAt} onChange={(e) => setEndsAt(e.currentTarget.value)} />
        {error && <p className="error-text">{error}</p>}
        <div>
          <Button type="submit" appearance="primary" isDisabled={title.trim().length < 3}>Publish</Button>
        </div>
      </form>
      <State isPending={q.isPending} error={q.error} />
      {q.data && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Title</th><th>Firms</th><th>From</th><th>Until</th><th /></tr></thead>
            <tbody>
              {q.data.announcements.map((a) => {
                const live = a.startsAt <= now && (!a.endsAt || a.endsAt > now);
                return (
                  <tr key={a.id}>
                    <td>{a.title} {live && <Lozenge appearance="success">Live</Lozenge>}</td>
                    <td>{a.workspaceIds.length ? `${a.workspaceIds.length} firm${a.workspaceIds.length === 1 ? '' : 's'}` : 'Every firm'}</td>
                    <td className="nowrap">{formatDateTime(a.startsAt)}</td>
                    <td className="nowrap">{a.endsAt ? formatDateTime(a.endsAt) : '—'}</td>
                    <td>{live && <Button spacing="compact" onClick={async () => { await api(`/api/platform/announcements/${a.id}/end`, { method: 'POST' }); await queryClient.invalidateQueries({ queryKey: ['announcements'] }); }}>End now</Button>}</td>
                  </tr>
                );
              })}
              {q.data.announcements.length === 0 && <tr><td colSpan={5} className="muted">No announcements yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
