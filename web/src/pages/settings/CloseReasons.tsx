import Button, { IconButton } from '@atlaskit/button/new';
import DeleteIcon from '@atlaskit/icon/core/delete';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.lost;
type Reason = { id: string; key: string; label: string };

function ReasonList({ kind, title }: { kind: 'unqualified' | 'lost'; title: string }) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState('');
  const q = useQuery({ queryKey: ['close-reasons', kind], queryFn: () => api<{ reasons: Reason[] }>(`/api/close-reasons?kind=${kind}`) });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['close-reasons', kind] });
    await queryClient.invalidateQueries({ queryKey: kind === 'lost' ? ['pipelines'] : ['lead-options'] });
  };
  if (q.isPending) return <Loading />;
  return (
    <section className="rcard nset">
      <h2 className="rcard-title">{title}</h2>
      <ul className="nset-list">
        {(q.data?.reasons ?? []).map((r) => (
          <li key={r.id}>
            <Textfield
              isCompact
              aria-label={title}
              defaultValue={r.label}
              onBlur={async (e) => {
                const v = e.currentTarget.value.trim();
                if (v && v !== r.label) {
                  await api(`/api/close-reasons/${r.id}`, { method: 'PATCH', json: { label: v } });
                  await refresh();
                }
              }}
            />
            <IconButton
              appearance="subtle"
              spacing="compact"
              icon={DeleteIcon}
              label={`${labels.common.delete} ${r.label}`}
              onClick={async () => {
                await api(`/api/close-reasons/${r.id}`, { method: 'DELETE' });
                await refresh();
              }}
            />
          </li>
        ))}
      </ul>
      <form
        className="ctag-new"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!label.trim()) return;
          await api('/api/close-reasons', { method: 'POST', json: { kind, label: label.trim() } });
          setLabel('');
          await refresh();
        }}
      >
        <Textfield isCompact aria-label={t.newReason} placeholder={t.newReason} value={label} onChange={(e) => setLabel(e.currentTarget.value)} />
        <Button type="submit" appearance="primary">{t.addReason}</Button>
      </form>
    </section>
  );
}

/** Reasons for unqualified leads and lost deals, each firm's own (spec step 7). */
export function CloseReasons() {
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.reasonsTitle} description={t.reasonsIntro} />
      <div className="lgrid lgrid-2">
        <ReasonList kind="unqualified" title={t.unqualifiedList} />
        <ReasonList kind="lost" title={t.lostList} />
      </div>
    </>
  );
}
