import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.adConversions;

interface MetaState {
  datasetId: string;
  enabled: boolean;
  tokenSet: boolean;
  sentCount: number;
  lastSentAt: string | null;
  lastError: string | null;
}

/** Settings > Ad conversions (HubSpot's ad conversion events, Meta's Conversions API for CRM, Google offline conversions). */
export function AdConversions() {
  const q = useQuery({ queryKey: ['ad-conversions'], queryFn: () => api<{ meta: MetaState | null }>('/api/ad-conversions') });
  const meta = q.data?.meta ?? null;
  const [v, setV] = useState<{ datasetId: string; token: string; enabled: boolean } | null>(null);
  const cur = v ?? { datasetId: meta?.datasetId ?? '', token: '', enabled: meta?.enabled ?? true };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [range, setRange] = useState(() => {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    return { from: `${today.slice(0, 7)}-01`, to: today };
  });
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await q.refetch();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} />
      <ErrorNotice error={q.error ?? error} />
      <div className="stack">
        <Panel title={t.metaTitle}>
          <div className="form">
            <p className="muted">{t.metaBody}</p>
            <TextField id="ac-dataset" label={t.datasetId} inputMode="numeric" value={cur.datasetId} onChange={(datasetId) => setV({ ...cur, datasetId })} />
            <TextField id="ac-token" label={t.token} type="password" value={cur.token} hint={meta?.tokenSet ? t.tokenSaved : undefined} onChange={(token) => setV({ ...cur, token })} />
            <Checkbox id="ac-enabled" isChecked={cur.enabled} onChange={(e) => setV({ ...cur, enabled: e.currentTarget.checked })} label={t.enabled} />
            {meta && <p className="muted">{t.status(meta.sentCount, meta.lastSentAt ? formatDateTime(meta.lastSentAt) : null)}</p>}
            {meta?.lastError && <ErrorNotice error={new Error(meta.lastError)} />}
            <span className="quick-actions">
              <Button
                appearance="primary"
                isLoading={busy}
                isDisabled={!cur.datasetId.trim() || (!meta && !cur.token.trim())}
                onClick={() =>
                  run(async () => {
                    await api('/api/ad-conversions/meta', { method: 'PUT', json: { datasetId: cur.datasetId.trim(), token: cur.token.trim() || undefined, enabled: cur.enabled } });
                    setV(null);
                    toast(t.saved, { kind: 'success' });
                  })
                }
              >
                {t.save}
              </Button>
              {meta && (
                <Button
                  isDisabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ sent: number; lastError: string | null }>('/api/ad-conversions/meta/send', { method: 'POST', json: {} });
                      if (!r.lastError) toast(t.sentNow(r.sent), { kind: 'success' });
                    })
                  }
                >
                  {t.sendNow}
                </Button>
              )}
              {meta && (
                <Button appearance="subtle" isDisabled={busy} onClick={() => run(async () => void (await api('/api/ad-conversions/meta', { method: 'DELETE' })))}>
                  {t.disconnect}
                </Button>
              )}
            </span>
          </div>
        </Panel>
        <Panel title={t.googleTitle}>
          <div className="form">
            <p className="muted">{t.googleBody}</p>
            <div className="form-grid">
              <TextField id="ac-from" label={t.from} type="date" value={range.from} onChange={(from) => setRange({ ...range, from })} />
              <TextField id="ac-to" label={t.to} type="date" value={range.to} onChange={(to) => setRange({ ...range, to })} />
            </div>
            <span>
              <a className="btn-link btn-link-primary" href={`${API_URL}/api/ad-conversions/google.csv?from=${range.from}&to=${range.to}&ws=${activeWorkspace.get() ?? ''}`}>
                {t.download}
              </a>
            </span>
          </div>
        </Panel>
      </div>
    </>
  );
}
