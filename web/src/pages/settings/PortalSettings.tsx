// Settings > Client and vendor pages: their colour, the welcome line, and what clients can see.
import { Checkbox } from '@atlaskit/checkbox';
import { useState } from 'react';
import { ErrorNotice, PageHeader } from '../../components/common';
import { TextAreaField } from '../../components/fields';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { Card } from '../../ui/Card';
import { BackToSettings } from './SettingsHome';
import { Part } from './Part';

const t = labels.portal;

export function PortalSettings() {
  const { workspace, refresh } = useSession();
  const accent = workspace?.portal?.accent ?? null;
  const welcome = workspace?.portal?.welcome ?? '';
  const hide = workspace?.portal?.hide ?? [];
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const colour = accent ?? workspace?.quoteAccent ?? 'blue';
  const save = async (patch: { accent?: string | null; welcome?: string; hide?: string[] }) => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/portal-settings', { method: 'PUT', json: { accent, welcome, hide, ...patch }, quiet: true });
      await refresh();
      if (patch.welcome !== undefined) setDraft(null);
      toast(t.saved);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.settingsTitle} />
      <div className="stack">
        {draft === null && <ErrorNotice error={error} />}
        <Part
          title={t.look}
          open={draft !== null}
          dirty={draft !== null && draft !== welcome}
          onOpen={() => setDraft(welcome)}
          onClose={() => setDraft(null)}
          onSave={() => void save({ welcome: draft ?? '' })}
          saving={busy}
          error={error}
          rows={[[t.welcome, welcome]]}
          top={
            <dl className="lines firm-lines">
              <dt>{t.accent}</dt>
              <dd>
                <TextSelect
                  label={t.accent}
                  options={[{ key: '', label: t.accentAsQuotes }, ...Object.entries(labels.quoteX.accents).map(([key, label]) => ({ key, label }))]}
                  value={accent ?? ''}
                  onChange={(v) => void save({ accent: v || null })}
                />
                <span className={`portal-sample portal-accent-${colour}`}>
                  <span className="portal-firm">{workspace?.legalName || workspace?.name}</span>
                </span>
              </dd>
            </dl>
          }
        >
          <TextAreaField id="ps-welcome" label={t.welcome} hint={t.welcomeHint} rows={3} value={draft ?? ''} onChange={setDraft} />
        </Part>
        <Card title={t.clientSees}>
          <div className="stack-sm">
            {Object.entries(t.parts).map(([key, label]) => (
              <Checkbox key={key} label={label} isChecked={!hide.includes(key)} isDisabled={busy} onChange={(e) => void save({ hide: e.currentTarget.checked ? hide.filter((h) => h !== key) : [...hide, key] })} />
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
