import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import type { BoardLabel, TaskIcon } from '../../lib/taskboard';
import { labels } from '../../labels';
import { Card } from '../../ui/Card';
import { kindIcons, TaskTag } from '../tasks/TaskTag';
import { NameList } from './NameList';
import { BackToSettings } from './SettingsHome';
import { COLORS } from './tag-colors';

const t = labels.tasks.tags;

/** Tags for tasks: add, rename, recolour, give a picture, or delete. */
export function TaskTagsSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['task-labels'], queryFn: () => api<{ labels: Array<BoardLabel & { used: number }> }>('/api/task-labels') });
  const refresh = () => Promise.all(['task-labels', 'task-board', 'task'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  if (q.isPending) return <Loading />;
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      <ErrorNotice error={q.error} />
      <Card title={labels.tasks.board.labels}>
        <NameList
          items={q.data?.labels ?? []}
          label={t.name}
          addLabel={t.add}
          show={(x) => (
            <span className="tag-line">
              <TaskTag tag={x as BoardLabel} />
              {(x as unknown as { used: number }).used > 0 && <span className="muted">{t.used((x as unknown as { used: number }).used)}</span>}
            </span>
          )}
          extra={(d, set) => (
            <>
              <div className="ctag-colors" role="group" aria-label={t.colour}>
                {COLORS.map((c) => <button key={c} type="button" className={`tlabel-swatch tlabel-${c}${d.color === c ? ' is-on' : ''}`} aria-label={t.colours[c]} aria-pressed={d.color === c} onClick={() => set({ color: c })} />)}
              </div>
              <div className="tag-icons" role="group" aria-label={t.icon}>
                {(Object.keys(kindIcons) as TaskIcon[]).map((k) => {
                  const Icon = kindIcons[k];
                  return <button key={k} type="button" className="tag-icon" title={t.icons[k]} aria-label={t.icons[k]} aria-pressed={d.icon === k} onClick={() => set({ icon: d.icon === k ? null : k })}><Icon label="" /></button>;
                })}
              </div>
            </>
          )}
          onSave={async (d) => {
            const json = { name: d.name, color: d.color ?? 'blue', icon: d.icon ?? null };
            await api(d.id ? `/api/task-labels/${d.id}` : '/api/task-labels', { method: d.id ? 'PATCH' : 'POST', quiet: true, json });
            await refresh();
          }}
          onDelete={async (d) => {
            await api(`/api/task-labels/${d.id}`, { method: 'DELETE' });
            await refresh();
          }}
        />
      </Card>
    </>
  );
}
