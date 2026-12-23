import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, PageHeader } from '../../components/common';
import { DayPick } from '../../components/DayPick';
import { Card } from '../../ui/Card';
import { Part } from './Part';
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
  const cur = v ?? { datasetId: '', token: '', enabled: true };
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
      <BackToSettings />
      <PageHeader title={t.title} />
      <ErrorNotice error={q.error ?? error} />
      <div className="stack">
        <Part
          title={t.metaTitle}
          open={v !== null}
          dirty={v !== null && (v.datasetId !== (meta?.datasetId ?? '') || v.token !== '' || v.enabled !== (meta?.enabled ?? true))}
          edit={meta ? labels.common.edit : t.connect}
          onOpen={() => setV({ datasetId: meta?.datasetId ?? '', token: '', enabled: meta?.enabled ?? true })}
          onClose={() => setV(null)}
          onSave={() =>
            void run(async () => {
              await api('/api/ad-conversions/meta', { method: 'PUT', quiet: true, json: { datasetId: cur.datasetId.trim(), token: cur.token.trim() || undefined, enabled: cur.enabled } });
              setV(null);
              toast(t.saved, { kind: 'success' });
            })
          }
          saving={busy}
          error={error}
          rows={meta ? [[t.datasetId, meta.datasetId], [t.enabled, meta.enabled ? labels.developer.on : labels.developer.off], [t.lastSent, t.status(meta.sentCount, meta.lastSentAt ? formatDateTime(meta.lastSentAt) : null)]] : []}
          top={
            meta ? (
              <>
                {meta.lastError && <ErrorNotice error={new Error(meta.lastError)} />}
                <span className="quick-actions">
                  <Button
                    spacing="compact"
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
                  <Button spacing="compact" appearance="subtle" isDisabled={busy} onClick={() => run(async () => void (await api('/api/ad-conversions/meta', { method: 'DELETE' })))}>
                    {t.disconnect}
                  </Button>
                </span>
              </>
            ) : undefined
          }
        >
          <p className="muted">{t.metaBody}</p>
          <TextField id="ac-dataset" label={t.datasetId} inputMode="numeric" value={cur.datasetId} onChange={(datasetId) => setV({ ...cur, datasetId })} />
          <TextField id="ac-token" label={t.token} type="password" value={cur.token} hint={meta?.tokenSet ? t.tokenSaved : undefined} onChange={(token) => setV({ ...cur, token })} />
          <Checkbox id="ac-enabled" isChecked={cur.enabled} onChange={(e) => setV({ ...cur, enabled: e.currentTarget.checked })} label={t.enabled} />
        </Part>
        <Card title={t.googleTitle}>
          <p className="muted">{t.googleBody}</p>
          <div className="hstack">
            <span>{t.from}</span>
            <DayPick label={t.from} value={range.from} onChange={(from) => setRange({ ...range, from })} />
            <span>{t.to}</span>
            <DayPick label={t.to} value={range.to} onChange={(to) => setRange({ ...range, to })} />
          </div>
          <div>
            <a className="btn-link btn-link-primary" href={`${API_URL}/api/ad-conversions/google.csv?from=${range.from}&to=${range.to}&ws=${activeWorkspace.get() ?? ''}`}>
              {t.download}
            </a>
          </div>
        </Card>
      </div>
    </>
  );
}
