import Button, { LinkButton } from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.whatsapp.team;
interface Team {
  on: boolean;
  problem: string | null;
  problemAt: string | null;
  template: { state: 'none' | 'waiting' | 'approved' | 'refused' | 'paused'; reason: string | null; marketing: boolean } | null;
  templateError: string | null;
  people: number;
  team: number;
}
const key = ['team-whatsapp'];

/** Settings > WhatsApp: notifications to the firm's own people. One step at a time: approval, then the switch. */
export function TeamWhatsApp() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: key, queryFn: () => api<Team>('/api/team-whatsapp') });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!q.data) return q.error ? <ErrorNotice error={q.error} /> : null;
  const { template, on, problem, problemAt, templateError, people, team } = q.data;
  const run = async (fn: () => Promise<Team>, said?: string) => {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(key, await fn());
      if (said) toast(said, { kind: 'success' });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const ask = () => void run(() => api<Team>('/api/team-whatsapp/template', { method: 'POST' }), t.asked);
  const check = (
    <div>
      <Button isLoading={busy} onClick={() => void run(() => api<Team>('/api/team-whatsapp'))}>
        {t.check}
      </Button>
    </div>
  );
  const state = template?.state;
  return (
    <Panel title={t.title}>
      <div className="stack">
        <p>{t.body}</p>
        <p className="muted">{template?.marketing ? t.costMarketing : t.cost}</p>
        <ErrorNotice error={error ?? (templateError ? new Error(templateError) : null)} />
        {problem && (
          <SectionMessage appearance="warning" title={t.problem(problemAt ? formatDateTime(problemAt) : '')}>
            <p>{problem}</p>
          </SectionMessage>
        )}
        {state === 'none' && (
          <>
            <p>{t.step1}</p>
            <div>
              <Button appearance="primary" isLoading={busy} onClick={ask}>
                {t.ask}
              </Button>
            </div>
          </>
        )}
        {state === 'waiting' && (
          <>
            <p role="status">{t.waiting}</p>
            {check}
          </>
        )}
        {state === 'refused' && (
          <>
            <SectionMessage appearance="error" title={t.refused}>
              <p>{template!.reason}</p>
            </SectionMessage>
            <div>
              <Button isLoading={busy} onClick={ask}>
                {t.askAgain}
              </Button>
            </div>
          </>
        )}
        {state === 'paused' && (
          <>
            <p>{t.paused}</p>
            {check}
          </>
        )}
        {(state === 'approved' || on) && (
          <div className="cmp-choice">
            <label className="cmp-choice-text" htmlFor="team-wa">
              {t.on}
              <span className="muted">{t.people(people, team)}</span>
            </label>
            <Toggle id="team-wa" isChecked={on} isDisabled={busy} onChange={() => void run(() => api<Team>('/api/team-whatsapp', { method: 'PUT', json: { on: !on } }))} />
          </div>
        )}
        {on && (
          <div>
            <LinkButton href="/app/settings/notifications">{t.mine}</LinkButton>
          </div>
        )}
      </div>
    </Panel>
  );
}
