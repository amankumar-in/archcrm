import { useAskUnsaved, useUnsaved } from '../../components/Unsaved';
import Button from '../../ui/Button';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { ErrorNotice, PageHeader } from '../../components/common';
import { TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { TwoFactorSetup } from './TwoFactorSetup';
import { authClient } from '../../lib/auth-client';
import { labels, language, setLanguage, type Language } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { ThemePick } from '../../components/ThemePick';
import { Card } from '../../ui/Card';
import { Picks } from '../../ui/Picks';
import { BackToSettings } from './SettingsHome';
import { Part } from './Part';

const s = labels.settings;

export function ProfileSettings() {
  const { user, refresh, support } = useSession();
  const [open, setOpen] = useState<'name' | 'password' | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwErrors, setPwErrors] = useState<{ currentPassword?: string; newPassword?: string }>({});
  const [passwordError, setPasswordError] = useState<Error | null>(null);
  const [changing, setChanging] = useState(false);
  const password = useUnsaved(open === 'password' && !changing && (pw.currentPassword !== '' || pw.newPassword !== ''));
  const ask = useAskUnsaved();
  const openCard = async (card: 'name' | 'password') => {
    if (!(await ask())) return false;
    setPw({ currentPassword: '', newPassword: '' });
    setPwErrors({});
    setPasswordError(null);
    setError(null);
    setOpen(card);
    return true;
  };

  if (!user) return null;
  const close = () => {
    setOpen(null);
    setError(null);
  };
  const saveName = async () => {
    if (!name.trim()) return setError(new Error(s.enterName));
    setBusy(true);
    const res = await authClient.updateUser({ name: name.trim() });
    setBusy(false);
    if (res.error) return setError(new Error(res.error.message ?? labels.common.errorGeneric));
    await refresh();
    close();
    toast(labels.common.saved, { kind: 'success' });
  };

  const savePassword = async () => {
    setPwErrors({});
    setPasswordError(null);
    if (pw.newPassword.length < 8) return setPwErrors({ newPassword: labels.auth.passwordHint });
    setChanging(true);
    const res = await authClient.changePassword({ ...pw, revokeOtherSessions: true });
    setChanging(false);
    if (res.error) return setPwErrors({ currentPassword: s.wrongPassword });
    close();
    toast(s.passwordChanged, { kind: 'success' });
  };

  return (
    <>
      <BackToSettings />
      <PageHeader title={s.profile} />
      <div className="stack">
        {support ? <SectionMessage><p>{labels.support.profile}</p></SectionMessage> : (
          <>
            <Part
              title={s.you}
              open={open === 'name'}
              onOpen={() => {
                void openCard('name').then((ok) => ok && setName(user.name));
              }}
              onClose={close}
              dirty={name !== user.name}
              onSave={() => void saveName()}
              saving={busy}
              error={error}
              rows={[[labels.auth.fullName, user.name], [labels.auth.email, user.email]]}
            >
              <label className="pe-field">
                <span>{labels.auth.fullName}</span>
                <Textfield autoFocus autoComplete="name" value={name} onChange={(e) => setName(e.currentTarget.value)} />
              </label>
            </Part>

            <Card title={labels.auth.password} actions={open !== 'password' && <Button spacing="compact" onClick={() => void openCard('password')}>{s.changePassword}</Button>}>
              {open === 'password' && (
                <form
                  className="form"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void savePassword();
                  }}
                >
                  <ErrorNotice error={passwordError} />
                  <TextField id="pw-current" label={s.currentPassword} type="password" autoComplete="current-password" autoFocus required value={pw.currentPassword} onChange={(currentPassword) => setPw((x) => ({ ...x, currentPassword }))} error={pwErrors.currentPassword} />
                  <TextField id="pw-new" label={s.newPassword} type="password" autoComplete="new-password" required value={pw.newPassword} onChange={(newPassword) => setPw((x) => ({ ...x, newPassword }))} hint={labels.auth.passwordHint} error={pwErrors.newPassword} />
                  <div className="form-actions">
                    <Button appearance="subtle" onClick={() => void password.leave(close)}>{labels.common.cancel}</Button>
                    <Button type="submit" appearance="primary" isLoading={changing}>{s.changePassword}</Button>
                  </div>
                </form>
              )}
            </Card>

            <TwoFactorSetup />
          </>
        )}

        <Card title={s.display}>
          <dl className="lines firm-lines">
            <dt>{s.theme}</dt>
            <dd>
              <ThemePick />
            </dd>
            <dt>{labels.language.label}</dt>
            <dd>
              <Picks
                label={labels.language.label}
                options={[{ key: 'en', label: labels.language.english }, { key: 'hi', label: labels.language.hindi }]}
                value={language}
                onChange={(k) => setLanguage(k as Language)}
              />
            </dd>
          </dl>
          {language === 'hi' && <p className="muted">{labels.language.note}</p>}
        </Card>
      </div>
    </>
  );
}
