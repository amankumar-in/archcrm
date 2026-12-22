// Settings > Client and vendor pages: their colour, the welcome line, and what clients can see.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { BackToSettings } from './SettingsHome';

const t = labels.portal;

export function PortalSettings() {
  const { workspace, refresh } = useSession();
  const [accent, setAccent] = useState<string | null>(workspace?.portal?.accent ?? null);
  const [welcome, setWelcome] = useState(workspace?.portal?.welcome ?? '');
  const [hide, setHide] = useState<string[]>(workspace?.portal?.hide ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const colour = accent ?? workspace?.quoteAccent ?? 'blue';
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.settingsTitle} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api('/api/portal-settings', { method: 'PUT', json: { accent, welcome, hide }, quiet: true });
            await refresh();
            toast(t.saved);
          } catch (err) {
            setError(err as Error);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">{t.settingsIntro}</p>
        <ErrorNotice error={error} />
        <Panel title={t.look}>
          <div className="form">
            <p className="muted">
              <Link to="/app/settings/firm">{t.logoFrom}</Link>
            </p>
            <SelectField id="ps-accent" label={t.accent} clearable placeholder={t.accentAsQuotes} options={Object.entries(labels.quoteX.accents).map(([key, label]) => ({ key, label }))} value={accent} onChange={setAccent} />
            <TextAreaField id="ps-welcome" label={t.welcome} hint={t.welcomeHint} rows={3} value={welcome} onChange={setWelcome} />
            <div className={`portal-sample portal-accent-${colour}`}>
              <span className="portal-firm">{workspace?.legalName || workspace?.name}</span>
              {welcome.trim() && <p className="portal-welcome">{welcome}</p>}
            </div>
          </div>
        </Panel>
        <Panel title={t.clientSees}>
          <div className="stack-sm">
            {Object.entries(t.parts).map(([key, label]) => (
              <Checkbox key={key} label={label} isChecked={!hide.includes(key)} onChange={(e) => setHide(e.currentTarget.checked ? hide.filter((h) => h !== key) : [...hide, key])} />
            ))}
          </div>
        </Panel>
        <span>
          <Button type="submit" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
        </span>
      </form>
    </>
  );
}
