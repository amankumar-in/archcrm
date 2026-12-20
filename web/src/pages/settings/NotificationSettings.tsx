import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const n = labels.notifySettings;
type Settings = Record<string, boolean>;

/** Which notifications you get, by kind (Jira's and HubSpot's notification settings). */
export function NotificationSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['notification-settings'], queryFn: () => api<{ settings: Settings }>('/api/notifications/settings') });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const settings = q.data.settings;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={n.title} description={n.intro} />
      <section className="rcard nset">
        <ul className="nset-list">
          {Object.keys(n.kinds).map((key) => (
            <li key={key}>
              <span className="nset-text">
                <span className="nset-name">{n.kinds[key]!.name}</span>
                <span className="muted">{n.kinds[key]!.about}</span>
              </span>
              <Toggle
                label={n.kinds[key]!.name}
                isChecked={settings[key] !== false}
                onChange={async () => {
                  const res = await api<{ settings: Settings }>('/api/notifications/settings', { method: 'PUT', json: { [key]: settings[key] === false } });
                  queryClient.setQueryData(['notification-settings'], res);
                  toast(n.saved);
                }}
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
