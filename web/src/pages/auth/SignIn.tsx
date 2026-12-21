import Button from '@atlaskit/button/new';
import Field from '@atlaskit/form/field';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { authClient } from '../../lib/auth-client';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { AuthLayout } from './AuthLayout';
import { GoogleButton, PasswordInput, useFirmTypes } from './fields';
import SectionMessage from '@atlaskit/section-message';

const a = labels.auth;

export function SignIn() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useSession();
  const [error, setError] = useState<Error | null>(null);
  const next = params.get('next') ?? '/app';
  const emailEnabled = useFirmTypes().data?.emailEnabled;
  const [magicTo, setMagicTo] = useState<string | null>(null);

  return (
    <AuthLayout
      title={a.signInTitle}
      footer={
        <>
          <p>
            {a.noAccount} <Link to={`/signup${params.size ? `?${params}` : ''}`}>{a.signUp}</Link>
          </p>
          {emailEnabled ? <p><Link to="/forgot-password">{a.forgotLink}</Link></p> : <p className="muted">{a.forgotPassword}</p>}
        </>
      }
    >
      {params.get('reset') && (
        <SectionMessage appearance="success">
          <p>{a.resetDone}</p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />
      {params.get('error') === 'google' && <ErrorNotice error={new Error(labels.auth.googleFailed)} />}
      <GoogleButton next={next} />
      <Form<{ email: string; password: string }>
        noValidate
        onSubmit={async (values) => {
          setError(null);
          const result = await authClient.signIn.email({ email: values.email.trim(), password: values.password });
          if (result.error) {
            setError(new Error(result.error.status === 401 ? 'Email or password is wrong.' : result.error.message ?? labels.common.errorGeneric));
            return;
          }
          // Two-step sign-in on: ask for the authenticator code before opening the app.
          if ((result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
            navigate(`/login/2fa?next=${encodeURIComponent(next)}`, { replace: true });
            return;
          }
          await refresh();
          navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/app', { replace: true });
        }}
      >
        {({ formProps, submitting, getValues }) => (
          <form {...formProps} className="form">
            {magicTo && (
              <SectionMessage appearance="success" title={a.magicSentTitle}>
                <p>{a.magicSent(magicTo)}</p>
              </SectionMessage>
            )}
            <Field name="email" label={a.email} isRequired defaultValue="" component={({ fieldProps }) => (
              <Textfield {...fieldProps} type="email" autoComplete="email" inputMode="email" />
            )} />
            <Field name="password" label={a.password} isRequired defaultValue="" component={({ fieldProps }) => (
              <PasswordInput {...fieldProps} autoComplete="current-password" />
            )} />
            <FormFooter align="start">
              <Button type="submit" appearance="primary" isLoading={submitting} shouldFitContainer>
                {a.signIn}
              </Button>
            </FormFooter>
            {emailEnabled && (
              <Button
                appearance="subtle"
                shouldFitContainer
                onClick={async () => {
                  const email = String(getValues().email ?? '').trim();
                  if (!/.+@.+\..+/.test(email)) {
                    setError(new Error('Enter your email first, then ask for a log-in link.'));
                    return;
                  }
                  setError(null);
                  const res = await authClient.signIn.magicLink({ email, callbackURL: `${window.location.origin}${next.startsWith('/') && !next.startsWith('//') ? next : '/app'}` });
                  if (res.error) setError(new Error(res.error.message ?? labels.common.errorGeneric));
                  else setMagicTo(email);
                }}
              >
                {a.magicLink}
              </Button>
            )}
          </form>
        )}
      </Form>
    </AuthLayout>
  );
}
