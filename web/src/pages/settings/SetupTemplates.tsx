import Button from '../../ui/Button';
import Lozenge from '@atlaskit/lozenge';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorNotice, PageHeader, Panel, useConfirm } from '../../components/common';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.setup;
type Counts = { pipelines: number; fields: number; checklists: number; messages: number; sequences: number };

/** Settings > Setup templates (HubSpot's industry templates and Salesforce change sets, kept simple). */
export function SetupTemplates() {
  const q = useQuery({ queryKey: ['setup-templates'], queryFn: () => api<{ firmType: string; templates: Array<{ key: string; name: string; about: string; counts: Counts }> }>('/api/setup/templates') });
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const importInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const done = async (added: Counts) => {
    toast(t.added(added), { kind: 'success' });
    await queryClient.invalidateQueries();
  };
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} />
      <ErrorNotice error={error ?? q.error} />
      <div className="stack">
        <Panel title={t.templates}>
          <ul className="site-list">
            {(q.data?.templates ?? []).map((x) => (
              <li key={x.key} className="site-list-item">
                <span className="site-list-head">
                  <strong>{x.name}</strong>
                  {q.data?.firmType === x.key && <Lozenge appearance="success">{t.yourType}</Lozenge>}
                </span>
                <span>{x.about}</span>
                <span className="muted">{t.counts(x.counts)}</span>
                <span>
                  <Button
                    isLoading={busy === x.key}
                    onClick={async () => {
                      if (!(await confirm({ title: t.addTitle(x.name), body: t.addBody, action: t.add }))) return;
                      setBusy(x.key);
                      setError(null);
                      try {
                        await done((await api<{ added: Counts }>(`/api/setup/templates/${x.key}/apply`, { method: 'POST', json: {} })).added);
                      } catch (e) {
                        setError(e as Error);
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    {t.add}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={t.yours}>
          <div className="form">
            <p className="muted">{t.exportHelp}</p>
            <span>
              <a className="btn-link" href={`${API_URL}/api/setup/export?ws=${activeWorkspace.get() ?? ''}`}>
                {t.export}
              </a>
            </span>
            <div className="stack-sm">
              <span>
                <Button onClick={() => importInput.current?.click()}>{t.import}</Button>
              </span>
              <input
                ref={importInput}
                className="visually-hidden"
                tabIndex={-1}
                aria-label={t.import}
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (!file) return;
                  setError(null);
                  try {
                    const setup = JSON.parse(await file.text()) as unknown;
                    await done((await api<{ added: Counts }>('/api/setup/import', { method: 'POST', json: { setup } })).added);
                  } catch (err) {
                    setError(err instanceof SyntaxError ? new Error(labels.common.errorGeneric) : (err as Error));
                  }
                }}
              />
              <span className="cell-sub">{t.importHelp}</span>
            </div>
          </div>
        </Panel>
      </div>
      {confirmUi}
    </>
  );
}
