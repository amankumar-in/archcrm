import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';
import { TeamWhatsApp } from './TeamWhatsApp';
import { ClientReminders } from './ClientReminders';
import { launchEmbeddedSignup, loadSdk, WHATSAPP_MANAGER, type WaStatus, type WaTemplate } from '../../lib/whatsapp';

const t = labels.whatsapp;

/** Settings > WhatsApp: the organization connects its own WhatsApp Business number (Meta Embedded Signup). */
export function WhatsAppSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['whatsapp'], queryFn: () => api<WaStatus>('/api/whatsapp') });
  const templates = useQuery({ queryKey: ['whatsapp', 'templates'], queryFn: () => api<{ templates: WaTemplate[] }>('/api/whatsapp/templates'), enabled: Boolean(q.data?.account) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const signup = q.data?.signup;
  useEffect(() => {
    if (signup && !q.data?.account) loadSdk(signup.appId, signup.graphVersion).catch(setError);
  }, [signup, q.data?.account]);
  if (q.isPending) return <Loading />;
  const data = q.data;
  const acc = data?.account ?? null;

  const connect = async () => {
    if (!data?.signup) return;
    setBusy(true);
    setError(null);
    try {
      const result = await launchEmbeddedSignup(data.signup);
      if (!result) {
        toast(t.cancelled, { kind: 'warning' });
        return;
      }
      await api('/api/whatsapp/connect', { method: 'POST', json: result });
      await queryClient.invalidateQueries({ queryKey: ['whatsapp'] });
      toast(t.done);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const disconnect = async () => {
    setBusy(true);
    try {
      await api('/api/whatsapp', { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['whatsapp'] });
      toast(t.disconnected);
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
      <ErrorNotice error={error ?? q.error} />
      <div className="stack">
        <Panel title={t.number}>
          {acc ? (
            <div className="stack">
              <p>{t.connected(acc.displayPhone ?? acc.phoneNumberId, acc.verifiedName ?? '')}</p>
              <p className="muted">{t.connectedOn(formatDateTime(acc.createdAt))}</p>
              <p className="muted">
                {t.payment}{' '}
                <a href={WHATSAPP_MANAGER} target="_blank" rel="noopener noreferrer">{t.paymentLink}</a>
              </p>
              <div className="quick-actions">
                <Button appearance="subtle" isLoading={busy} onClick={() => void disconnect()}>{t.disconnect}</Button>
              </div>
            </div>
          ) : data?.signup ? (
            <div className="stack">
              <p className="muted">{t.steps}</p>
              <div className="quick-actions">
                <Button appearance="primary" isLoading={busy} onClick={() => void connect()}>{t.connect}</Button>
              </div>
            </div>
          ) : (
            <p className="muted">{t.notSetUp}</p>
          )}
        </Panel>
        {acc && (
          <Panel title={t.templatesTitle}>
            <p className="muted">{t.templatesBody}</p>
            {templates.isPending ? (
              <Loading />
            ) : templates.error ? (
              <ErrorNotice error={templates.error} />
            ) : templates.data.templates.length ? (
              <ul className="followups">
                {templates.data.templates.map((x) => (
                  <li key={`${x.name}-${x.language}`} className="followup">
                    <div className="followup-main">
                      <span className="followup-name">{`${x.name} · ${x.language}`}</span>
                      <span className="followup-when prewrap-inline">{x.body}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                {t.noTemplates}{' '}
                <a className="lk" href={WHATSAPP_MANAGER} target="_blank" rel="noopener noreferrer">{t.createTemplate}</a>
              </p>
            )}
          </Panel>
        )}
        {acc && <TeamWhatsApp />}
        <ClientReminders templates={templates.data?.templates ?? []} loaded={templates.isSuccess} />
      </div>
    </>
  );
}
