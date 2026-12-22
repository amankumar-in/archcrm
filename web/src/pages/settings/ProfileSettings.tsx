import Button from '../../ui/Button';
import Field from '@atlaskit/form/field';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { PageHeader } from '../../components/common';
import { toast } from '../../components/Toast';
import { TwoFactorSetup } from './TwoFactorSetup';
import { authClient } from '../../lib/auth-client';
import { labels, language, setLanguage, type Language } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useColorModePreference, type ColorModePreference } from '../../theme/color-mode';
import { Card } from '../../ui/Card';
import { Picks } from '../../ui/Picks';
import { BackToSettings } from './SettingsHome';
import { Part } from './Part';

const s = labels.settings;

export function ProfileSettings() {
  const { user, refresh, support } = useSession();
  const { preference, setPreference } = useColorModePreference();
  const [open, setOpen] = useState<'name' | 'password' | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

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
                setName(user.name);
                setError(null);
                setOpen('name');
              }}
              onClose={close}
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

            <Card title={labels.auth.password} actions={open !== 'password' && <Button spacing="compact" onClick={() => setOpen('password')}>{s.changePassword}</Button>}>
              {open === 'password' && (
                <Form<{ currentPassword: string; newPassword: string }>
                  noValidate
                  onSubmit={async (values) => {
                    if (values.newPassword.length < 8) return { newPassword: labels.auth.passwordHint };
                    const res = await authClient.changePassword({ ...values, revokeOtherSessions: true });
                    if (res.error) return { currentPassword: s.wrongPassword };
                    close();
                    toast(s.passwordChanged, { kind: 'success' });
                  }}
                >
                  {({ formProps, submitting }) => (
                    <form {...formProps} className="form">
                      <Field name="currentPassword" label={s.currentPassword} defaultValue="" isRequired
                        component={({ fieldProps }) => <Textfield {...fieldProps} autoFocus type="password" autoComplete="current-password" />} />
                      <Field name="newPassword" label={s.newPassword} defaultValue="" isRequired helperMessage={labels.auth.passwordHint}
                        component={({ fieldProps }) => <Textfield {...fieldProps} type="password" autoComplete="new-password" />} />
                      <FormFooter align="start">
                        <Button type="submit" appearance="primary" isLoading={submitting}>{s.changePassword}</Button>
                        <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
                      </FormFooter>
                    </form>
                  )}
                </Form>
              )}
            </Card>

            <TwoFactorSetup />
          </>
        )}

        <Card title={s.display}>
          <dl className="lines firm-lines">
            <dt>{s.theme}</dt>
            <dd>
              <Picks
                label={s.theme}
                options={[{ key: 'light', label: s.themeLight }, { key: 'dark', label: s.themeDark }, { key: 'auto', label: s.themeAuto }]}
                value={preference}
                onChange={(k) => setPreference(k as ColorModePreference)}
              />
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
