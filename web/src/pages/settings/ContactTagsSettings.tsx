import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { labels } from '../../labels';
import { Card } from '../../ui/Card';
import { NameList, type Named } from './NameList';
import { BackToSettings } from './SettingsHome';

const r = labels.contactRecord;
const COLORS = ['blue', 'green', 'teal', 'orange', 'red', 'yellow', 'magenta', 'lime', 'gray'];

/** The firm's relationship tags for Contacts: add, rename, recolour or remove (HubSpot's custom properties). */
export function ContactTagsSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['contact-tags'], queryFn: () => api<{ tags: Array<{ id: string; name: string; color: string }> }>('/api/contact-tags') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contact-tags'] });
  if (q.isPending) return <Loading />;
  const save = async (d: Named) => {
    if (d.id) await api(`/api/contact-tags/${d.id}`, { method: 'PATCH', quiet: true, json: { name: d.name, color: d.color } });
    else {
      const made = await api<{ tag?: { id: string } }>('/api/contact-tags', { method: 'POST', quiet: true, json: { name: d.name } });
      if (made.tag && d.color) await api(`/api/contact-tags/${made.tag.id}`, { method: 'PATCH', json: { color: d.color } });
    }
    await refresh();
  };
  return (
    <>
      <BackToSettings />
      <PageHeader title={r.tagSettings} />
      <Card title={r.tags}>
        <NameList
          items={q.data?.tags ?? []}
          label={r.tagName}
          addLabel={r.addTag}
          show={(t) => <span className={`tlabel tlabel-${t.color}`}>{t.name}</span>}
          extra={(d, set) => (
            <div className="ctag-colors" role="group" aria-label={r.tagColour}>
              {COLORS.map((col) => (
                <button key={col} type="button" className={`tlabel-swatch tlabel-${col}${d.color === col ? ' is-on' : ''}`} aria-label={col} aria-pressed={d.color === col} onClick={() => set({ color: col })} />
              ))}
            </div>
          )}
          onSave={save}
          onDelete={async (d) => {
            await api(`/api/contact-tags/${d.id}`, { method: 'DELETE' });
            await refresh();
          }}
        />
      </Card>
    </>
  );
}
