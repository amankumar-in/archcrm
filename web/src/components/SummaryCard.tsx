import { AddIcon } from '../ui/icons';
// Summary on a lead, deal or project (docs/research/ai-notes-and-quotes.md, AIS-01 to AIS-08): what its calls, notes,
// visits and site reports say, and suggested next steps. A step becomes a task only when a person adds it.
import Button from '../ui/Button';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { labels } from '../labels';
import { api } from '../lib/api';
import { formatDate, formatDateTime } from '../lib/leads';
import { taskKey } from '../lib/taskboard';
import { useSession } from '../session/SessionProvider';
import { ErrorNotice, Panel } from './common';
import Lozenge from './Lozenge';
import { toast } from './Toast';

const t = labels.summary;

interface Step {
  id: string;
  title: string;
  why: string;
  dueOn: string | null;
  added: boolean;
  task: { id: string; number: number | null; status: string } | null;
}
interface Answer {
  enabled: boolean;
  enough: boolean;
  notes: number;
  summary: { id: string; summary: string; steps: Step[]; byName: string | null; createdAt: string; newNotes: number; changed: boolean; outdated: boolean } | null;
}

/** `version` changes when the record's notes do, so the card can say the summary is behind them. */
export function SummaryCard({ record, version, start = true }: { /** False where the button that writes it is elsewhere on the page (SummariseButton). */ start?: boolean; record: { leadId: string } | { dealId: string } | { projectId: string }; version?: string | number }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [kind, id] = Object.entries(record)[0]!;
  const key = ['ai-summary', kind, id];
  const query = useQuery({ queryKey: [...key, version ?? 0], queryFn: () => api<Answer>(`/api/ai/summary?${kind}=${id}`), placeholderData: keepPreviousData });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [showOld, setShowOld] = useState(false);
  const data = query.data;
  if (!data || (!data.enabled && !data.summary)) return null;
  const s = data.summary;
  // With nothing written and too little to write from there is no card: no empty box with a sentence in it.
  if (!s && (!start || !data.enough)) return null;

  const run = async (what: string, send: () => Promise<Answer>) => {
    setBusy(what);
    setError(null);
    try {
      queryClient.setQueryData([...key, version ?? 0], await send());
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    } finally {
      setBusy(null);
    }
  };
  const write = () => run('write', () => api<Answer>('/api/ai/summary', { method: 'POST', json: record }));
  const settle = async (step: Step, action: 'add' | 'skip') => {
    const done = await run(step.id + action, () => api<Answer>(`/api/ai/summary/${s!.id}/steps/${step.id}`, { method: 'POST', json: { action } }));
    if (!done || action === 'skip') return;
    toast(t.added);
    await Promise.all([['tasks'], ['dashboard'], [kind === 'leadId' ? 'lead' : kind === 'dealId' ? 'deal' : 'project', id]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
  const behind = s && (s.newNotes > 0 || s.changed || s.outdated);
  const hidden = Boolean(s?.outdated) && !showOld;

  return (
    <Panel
      title={t.title}
      className="summary-card"
      actions={
        s && data.enabled && data.enough ? (
          <Button spacing="compact" appearance={behind ? 'default' : 'subtle'} isLoading={busy === 'write'} onClick={() => void write()}>
            {behind ? t.update : t.again}
          </Button>
        ) : !s ? (
          <Button spacing="compact" isLoading={busy === 'write'} onClick={() => void write()}>
            {t.write}
          </Button>
        ) : undefined
      }
    >
      <ErrorNotice error={error} />
      {s && hidden && (
        <p className="summary-behind">
          {t.outdated(formatDate(s.createdAt))} <Button appearance="subtle" spacing="compact" onClick={() => setShowOld(true)}>{t.showOld}</Button>
        </p>
      )}
      {s && !hidden && (
        <>
          {behind && <p className="summary-behind">{s.outdated ? t.outdated(formatDate(s.createdAt)) : s.newNotes > 0 ? t.newNotes(s.newNotes) : t.notesChanged}</p>}
          <p className="summary-text">{s.summary}</p>
          {s.steps.length > 0 && (
            <div>
              <h3 className="summary-steps-title">{t.steps}</h3>
              <ul className="tool-list">
                {s.steps.map((step) => (
                  <li key={step.id} className="tool-row">
                    <span className="tool-main">
                      <span className="summary-step">{step.title}</span>
                      <span className="muted">{[step.why, step.dueOn && t.by(formatDate(step.dueOn))].filter(Boolean).join(' ')}</span>
                    </span>
                    {step.added ? (
                      <span className="summary-added">
                        <Lozenge appearance="success">{step.task?.status === 'done' ? t.done : t.added}</Lozenge>
                        {step.task && can('tasks.view') && <Link to={`/app/tasks?task=${step.task.id}`}>{taskKey(step.task.number)}</Link>}
                      </span>
                    ) : (
                      <span className="quick-actions">
                        {can('tasks.create') && (
                          <Button iconBefore={AddIcon} spacing="compact" isLoading={busy === `${step.id}add`} isDisabled={busy !== null} onClick={() => void settle(step, 'add')}>
                            {labels.tasks.add}
                          </Button>
                        )}
                        <Button spacing="compact" appearance="subtle" isLoading={busy === `${step.id}skip`} isDisabled={busy !== null} onClick={() => void settle(step, 'skip')}>
                          {t.skip}
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="summary-by">{t.madeBy(s.byName, formatDateTime(s.createdAt))}</p>
        </>
      )}
    </Panel>
  );
}

/** Writes the first summary; from then on the summary card itself has the button. */
export function SummariseButton({ record, version }: { record: { leadId: string } | { dealId: string }; version?: string | number }) {
  const queryClient = useQueryClient();
  const [kind, id] = Object.entries(record)[0]!;
  const key = ['ai-summary', kind, id, version ?? 0];
  const query = useQuery({ queryKey: key, queryFn: () => api<Answer>(`/api/ai/summary?${kind}=${id}`), placeholderData: keepPreviousData });
  const [busy, setBusy] = useState(false);
  if (!query.data?.enabled || !query.data.enough || query.data.summary) return null;
  return (
    <div>
    <Button
      spacing="compact"
      isLoading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          queryClient.setQueryData(key, await api<Answer>('/api/ai/summary', { method: 'POST', json: record }));
        } catch (e) {
          toast((e as Error).message, { kind: 'error' });
        } finally {
          setBusy(false);
        }
      }}
    >
      {t.write}
    </Button>
    </div>
  );
}
