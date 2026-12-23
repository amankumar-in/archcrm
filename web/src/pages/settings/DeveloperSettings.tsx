import { useUnsaved } from '../../components/Unsaved';
import { AddIcon } from '../../ui/icons';
import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, PageHeader, useConfirm } from '../../components/common';
import { Card } from '../../ui/Card';
import { MultiSelectField, SelectField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.developer;

interface Key {
  id: string;
  name: string;
  prefix: string;
  access: 'read' | 'write';
  lastUsedAt: string | null;
  byName: string | null;
}
interface Hook {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
  lastStatus: number | null;
  lastAt: string | null;
}

/** Shows a secret once, with Copy (Pipedrive and Stripe show keys this way). */
function SecretModal({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <Textfield isReadOnly aria-label={title} value={value} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
          }}
        >
          {copied ? t.copied : t.copy}
        </Button>
        <Button appearance="primary" onClick={onClose}>
          {t.done}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Settings > API and webhooks. */
export function DeveloperSettings() {
  const keys = useQuery({ queryKey: ['api-keys'], queryFn: () => api<{ keys: Key[] }>('/api/api-keys') });
  const hooks = useQuery({ queryKey: ['webhooks'], queryFn: () => api<{ webhooks: Hook[]; events: string[] }>('/api/webhooks') });
  const [confirm, confirmUi] = useConfirm();
  const [secret, setSecret] = useState<{ title: string; value: string } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  // The forms for a new key and a new webhook open only when asked for.
  const [adding, setAdding] = useState<'key' | 'hook' | null>(null);
  const [k, setK] = useState({ name: '', access: 'read' });
  const [h, setH] = useState<{ url: string; events: string[] }>({ url: '', events: ['lead.created'] });
  const keyForm = useUnsaved(Boolean(k.name) || k.access !== 'read');
  const hookForm = useUnsaved(Boolean(h.url) || h.events.join() !== 'lead.created');
  const cancelKey = () => void keyForm.leave(() => { setK({ name: '', access: 'read' }); setAdding(null); });
  const cancelHook = () => void hookForm.leave(() => { setH({ url: '', events: ['lead.created'] }); setAdding(null); });
  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e as Error);
    }
  };
  const base = API_URL || window.location.origin;
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      <ErrorNotice error={error ?? keys.error ?? hooks.error} />
      <div className="stack">
        <Card title={t.keys} actions={adding !== 'key' && <Button iconBefore={AddIcon} spacing="compact" onClick={() => setAdding('key')}>{t.newKey}</Button>}>
          <div className="form">
                        {(keys.data?.keys ?? []).length === 0 ? (
              <p className="muted">{t.noKeys}</p>
            ) : (
              <ul className="site-list">
                {keys.data!.keys.map((x) => (
                  <li key={x.id} className="site-list-item">
                    <span className="site-list-head">
                      <strong>{x.name}</strong>
                      <code>{`${x.prefix}…`}</code>
                      <Lozenge appearance={x.access === 'write' ? 'moved' : 'default'}>{t.accessOptions[x.access]}</Lozenge>
                    </span>
                    <span className="muted">{[x.byName, `${t.colUsed}: ${x.lastUsedAt ? formatDateTime(x.lastUsedAt) : t.never}`].filter(Boolean).join(' · ')}</span>
                    <span>
                      <Button
                        spacing="compact"
                        onClick={async () => {
                          if (!(await confirm({ title: t.revokeTitle(x.name), body: t.revokeBody, action: t.revoke, danger: true }))) return;
                          await run(async () => {
                            await api(`/api/api-keys/${x.id}`, { method: 'DELETE' });
                            await keys.refetch();
                          });
                        }}
                      >
                        {t.revoke}
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {adding === 'key' && <fieldset className="fieldset">
              <legend>{t.newKey}</legend>
              <p className="muted">{t.keysHelp(base)}</p>
              <TextField id="key-name" label={t.keyName} hint={t.keyNameHint} value={k.name} onChange={(name) => setK({ ...k, name })} />
              <SelectField id="key-access" label={t.access} options={Object.entries(t.accessOptions).map(([key, label]) => ({ key, label }))} value={k.access} onChange={(access) => setK({ ...k, access: access ?? 'read' })} />
              <span>
                <Button appearance="subtle" onClick={cancelKey}>{labels.common.cancel}</Button>
                <Button
                  appearance="primary"
                  isDisabled={!k.name.trim()}
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ token: string }>('/api/api-keys', { method: 'POST', json: { name: k.name.trim(), access: k.access } });
                      setSecret({ title: t.tokenOnce, value: r.token });
                      setK({ name: '', access: 'read' });
                      setAdding(null);
                      await keys.refetch();
                    })
                  }
                >
                  {t.create}
                </Button>
              </span>
            </fieldset>}
          </div>
        </Card>
        <Card title={t.webhooks} actions={adding !== 'hook' && <Button iconBefore={AddIcon} spacing="compact" onClick={() => setAdding('hook')}>{t.newWebhook}</Button>}>
          <div className="form">
                        {(hooks.data?.webhooks ?? []).length === 0 ? (
              <p className="muted">{t.noWebhooks}</p>
            ) : (
              <ul className="site-list">
                {hooks.data!.webhooks.map((x) => (
                  <li key={x.id} className="site-list-item">
                    <span className="site-list-head">
                      <strong className="break-anywhere">{x.url}</strong>
                      <Lozenge appearance={x.enabled ? 'success' : 'default'}>{x.enabled ? t.on : t.off}</Lozenge>
                    </span>
                    <span className="muted">{x.events.map((e) => t.eventNames[e] ?? e).join(', ')}</span>
                    {x.lastAt && <span className="muted">{`${t.colStatus}: ${x.lastStatus || '—'}, ${formatDateTime(x.lastAt)}`}</span>}
                    <span className="quick-actions">
                      <Button
                        spacing="compact"
                        onClick={() =>
                          run(async () => {
                            await api(`/api/webhooks/${x.id}`, { method: 'PATCH', json: { enabled: !x.enabled } });
                            await hooks.refetch();
                          })
                        }
                      >
                        {x.enabled ? t.turnOff : t.turnOn}
                      </Button>
                      <Button
                        spacing="compact"
                        appearance="subtle"
                        onClick={() =>
                          run(async () => {
                            await api(`/api/webhooks/${x.id}`, { method: 'DELETE' });
                            await hooks.refetch();
                          })
                        }
                      >
                        {t.remove}
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {adding === 'hook' && <fieldset className="fieldset">
              <legend>{t.newWebhook}</legend>
              <p className="muted">{t.webhooksHelp}</p>
              <TextField id="hook-url" label={t.url} type="url" inputMode="text" value={h.url} onChange={(url) => setH({ ...h, url })} />
              <MultiSelectField id="hook-events" label={t.events} options={(hooks.data?.events ?? []).map((e) => ({ key: e, label: t.eventNames[e] ?? e }))} value={h.events} onChange={(events) => setH({ ...h, events })} />
              <span>
                <Button appearance="subtle" onClick={cancelHook}>{labels.common.cancel}</Button>
                <Button
                  appearance="primary"
                  isDisabled={!h.url.trim() || !h.events.length}
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ secret: string }>('/api/webhooks', { method: 'POST', json: { url: h.url.trim(), events: h.events } });
                      setSecret({ title: t.secretOnce, value: r.secret });
                      setH({ url: '', events: ['lead.created'] });
                      setAdding(null);
                      await hooks.refetch();
                    })
                  }
                >
                  {t.add}
                </Button>
              </span>
            </fieldset>}
          </div>
        </Card>
      </div>
      {confirmUi}
      {secret && <SecretModal title={secret.title} value={secret.value} onClose={() => setSecret(null)} />}
    </>
  );
}
