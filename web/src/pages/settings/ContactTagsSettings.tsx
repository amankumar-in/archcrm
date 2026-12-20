import Button, { IconButton } from '@atlaskit/button/new';
import DeleteIcon from '@atlaskit/icon/core/delete';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const r = labels.contactRecord;
const COLORS = ['blue', 'green', 'teal', 'orange', 'red', 'yellow', 'magenta', 'lime', 'gray'];

/** The firm's relationship tags for Contacts: add, rename, recolour or remove (HubSpot's custom properties). */
export function ContactTagsSettings() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['contact-tags'], queryFn: () => api<{ tags: Array<{ id: string; name: string; color: string }> }>('/api/contact-tags') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contact-tags'] });
  if (q.isPending) return <Loading />;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={r.tagSettings} description={r.tagSettingsIntro} />
      <section className="rcard nset">
        <ErrorNotice error={error} />
        <ul className="nset-list">
          {(q.data?.tags ?? []).map((t) => (
            <li key={t.id}>
              <span className="ctag-edit">
                <span className={`tlabel tlabel-${t.color}`}>{t.name}</span>
                <Textfield
                  isCompact
                  aria-label={r.tagName}
                  defaultValue={t.name}
                  onBlur={async (e) => {
                    const v = e.currentTarget.value.trim();
                    if (v && v !== t.name) {
                      await api(`/api/contact-tags/${t.id}`, { method: 'PATCH', json: { name: v } });
                      toast(labels.notifySettings.saved.replace('Notification settings', r.tags));
                      await refresh();
                    }
                  }}
                />
              </span>
              <span className="ctag-colors" role="group" aria-label={r.tagColour}>
                {COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={`tlabel-swatch tlabel-${col}${t.color === col ? ' is-on' : ''}`}
                    aria-label={col}
                    aria-pressed={t.color === col}
                    onClick={async () => {
                      await api(`/api/contact-tags/${t.id}`, { method: 'PATCH', json: { color: col } });
                      await refresh();
                    }}
                  />
                ))}
                <IconButton
                  appearance="subtle"
                  spacing="compact"
                  icon={DeleteIcon}
                  label={`${labels.common.delete} ${t.name}`}
                  onClick={async () => {
                    await api(`/api/contact-tags/${t.id}`, { method: 'DELETE' });
                    await refresh();
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
        <form
          className="ctag-new"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            try {
              await api('/api/contact-tags', { method: 'POST', json: { name: name.trim() } });
              setName('');
              await refresh();
            } catch (err) {
              setError(err as Error);
            }
          }}
        >
          <Textfield isCompact aria-label={r.tagName} placeholder={r.newTag} value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <Button type="submit" appearance="primary">{r.addTag}</Button>
        </form>
      </section>
    </>
  );
}
