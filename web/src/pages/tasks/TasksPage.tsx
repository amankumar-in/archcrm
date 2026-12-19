import Select from '@atlaskit/select';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { api } from '../../lib/api';
import type { Task } from '../../lib/tasks';
import { labels } from '../../labels';
import { QuickAddTask, TaskList } from './TaskParts';

const t = labels.tasks;

export function TasksPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'open';
  const assigned = params.get('assigned') ?? 'me';
  const query = useQuery({
    queryKey: ['tasks', view, assigned],
    queryFn: () => api<{ tasks: Task[]; counts: { overdue: number; today: number } }>(`/api/tasks?view=${view}&assigned=${assigned}`),
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const counts = query.data?.counts;
  const views = ['open', 'overdue', 'today', 'upcoming', 'no_date', 'done'];
  const assignedOptions = [
    { label: t.mine, value: 'me' },
    { label: t.createdByMe, value: 'created_by_me' },
    { label: t.everyone, value: 'all' },
  ];

  return (
    <>
      <PageHeader title={t.title} />
      <Panel>
        <QuickAddTask />
      </Panel>
      <div className="visit-filters task-filters">
        <div className="stage-tabs" role="tablist" aria-label={t.title}>
          {views.map((key) => {
            const n = key === 'overdue' ? counts?.overdue : key === 'today' ? counts?.today : undefined;
            return (
              <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? 'stage-tab is-active' : 'stage-tab'} onClick={() => set('view', key)}>
                <span>{t.views[key]}</span>
                {n ? <span className={key === 'overdue' ? 'stage-tab-count text-danger' : 'stage-tab-count'}>{n}</span> : null}
              </button>
            );
          })}
        </div>
        <div className="filter visit-assigned">
          <Select aria-label={t.assignedTo} spacing="compact" options={assignedOptions} value={assignedOptions.find((o) => o.value === assigned)} onChange={(o) => set('assigned', o?.value ?? 'me')} />
        </div>
      </div>
      <ErrorNotice error={query.error} />
      {query.isPending ? (
        <Loading />
      ) : (
        <Panel>
          <TaskList tasks={query.data?.tasks ?? []} emptyText={t.emptyByView[view] ?? t.emptyBody} />
        </Panel>
      )}
    </>
  );
}
