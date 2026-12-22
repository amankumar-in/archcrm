import { BackToSettings } from './SettingsHome';
import { Card } from '../../ui/Card';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { NameList } from './NameList';
import { Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.lost;
type Reason = { id: string; key: string; label: string };

function ReasonList({ kind, title }: { kind: 'unqualified' | 'lost'; title: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['close-reasons', kind], queryFn: () => api<{ reasons: Reason[] }>(`/api/close-reasons?kind=${kind}`) });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['close-reasons', kind] });
    await queryClient.invalidateQueries({ queryKey: kind === 'lost' ? ['pipelines'] : ['lead-options'] });
  };
  if (q.isPending) return <Loading />;
  return (
    <Card title={title}>
      <NameList
        items={(q.data?.reasons ?? []).map((r) => ({ id: r.id, name: r.label }))}
        label={title}
        addLabel={t.addReason}
        onSave={async (d) => {
          if (d.id) await api(`/api/close-reasons/${d.id}`, { method: 'PATCH', quiet: true, json: { label: d.name } });
          else await api('/api/close-reasons', { method: 'POST', quiet: true, json: { kind, label: d.name } });
          await refresh();
        }}
        onDelete={async (d) => {
          await api(`/api/close-reasons/${d.id}`, { method: 'DELETE' });
          await refresh();
        }}
      />
    </Card>
  );
}

/** Reasons for unqualified leads and lost deals, each firm's own (spec step 7). */
export function CloseReasons() {
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.reasonsTitle} />
      <div className="lgrid lgrid-2">
        <ReasonList kind="unqualified" title={t.unqualifiedList} />
        <ReasonList kind="lost" title={t.lostList} />
      </div>
    </>
  );
}
