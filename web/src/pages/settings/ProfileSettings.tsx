import Button from '@atlaskit/button/new';
import Field from '@atlaskit/form/field';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import { RadioGroup } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { TwoFactorSetup } from './TwoFactorSetup';
import { authClient } from '../../lib/auth-client';
import { labels, language, setLanguage, type Language } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useColorModePreference, type ColorModePreference } from '../../theme/color-mode';
import { BackToSettings } from './SettingsHome';

const s = labels.settings;

export function ProfileSettings() {
  const { user, refresh, support } = useSession();
  const { preference, setPreference } = useColorModePreference();
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);

  if (!user) return null;

  return (
    <>
      <BackToSettings />
      <PageHeader title={s.profile} description={user.email} />
      <div className="stack">
        <ErrorNotice error={error} />
        {support ? <SectionMessage><p>{labels.support.profile}</p></SectionMessage> : (
          <>
        <Panel title={labels.auth.fullName}>
          {nameMsg && <SectionMessage appearance="success"><p>{nameMsg}</p></SectionMessage>}
          <Form<{ name: string }>
            noValidate
            onSubmit={async ({ name }) => {
              setError(null);
              setNameMsg(null);
              const res = await authClient.updateUser({ name: name.trim() });
              if (res.error) return setError(new Error(res.error.message ?? labels.common.errorGeneric));
              await refresh();
              setNameMsg(labels.common.saved);
            }}
          >
            {({ formProps, submitting }) => (
              <form {...formProps} className="form">
                <Field name="name" label={labels.auth.fullName} defaultValue={user.name} isRequired
                  validate={(v) => (v?.trim() ? undefined : 'Enter your name.')}
                  component={({ fieldProps }) => <Textfield {...fieldProps} autoComplete="name" />} />
                <FormFooter align="start">
                  <Button type="submit" appearance="primary" isLoading={submitting}>{labels.common.save}</Button>
                </FormFooter>
              </form>
            )}
          </Form>
        </Panel>

        <Panel title="Change password">
          {pwMsg && <SectionMessage appearance="success"><p>{pwMsg}</p></SectionMessage>}
          <Form<{ currentPassword: string; newPassword: string }>
            noValidate
            onSubmit={async (values, form) => {
              setPwMsg(null);
              if (values.newPassword.length < 8) return { newPassword: 'Use at least 8 characters.' };
              const res = await authClient.changePassword({ ...values, revokeOtherSessions: true });
              if (res.error) return { currentPassword: 'Current password is wrong.' };
              form.reset();
              setPwMsg('Password changed. You have been logged out on other devices.');
            }}
          >
            {({ formProps, submitting }) => (
              <form {...formProps} className="form">
                <Field name="currentPassword" label="Current password" defaultValue="" isRequired
                  component={({ fieldProps }) => <Textfield {...fieldProps} type="password" autoComplete="current-password" />} />
                <Field name="newPassword" label="New password" defaultValue="" isRequired helperMessage={labels.auth.passwordHint}
                  component={({ fieldProps }) => <Textfield {...fieldProps} type="password" autoComplete="new-password" />} />
                <FormFooter align="start">
                  <Button type="submit" appearance="primary" isLoading={submitting}>Change password</Button>
                </FormFooter>
              </form>
            )}
          </Form>
        </Panel>

        <TwoFactorSetup />
          </>
        )}

        <Panel title={s.appearance}>
          <RadioGroup
            name="theme"
            value={preference}
            onChange={(e) => setPreference(e.currentTarget.value as ColorModePreference)}
            options={[
              { name: 'theme', value: 'light', label: s.themeLight },
              { name: 'theme', value: 'dark', label: s.themeDark },
              { name: 'theme', value: 'auto', label: s.themeAuto },
            ]}
          />
        </Panel>

        <Panel title={labels.language.label}>
          <RadioGroup
            name="language"
            value={language}
            onChange={(e) => setLanguage(e.currentTarget.value as Language)}
            options={[
              { name: 'language', value: 'en', label: labels.language.english },
              { name: 'language', value: 'hi', label: labels.language.hindi },
            ]}
          />
          <p className="muted">{labels.language.note}</p>
        </Panel>
      </div>
    </>
  );
}
