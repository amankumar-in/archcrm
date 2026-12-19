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
import { useFirmTypes } from './fields';
import SectionMessage from '@atlaskit/section-message';

const a = labels.auth;

export function SignIn() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useSession();
  const [error, setError] = useState<Error | null>(null);
  const next = params.get('next') ?? '/app';
  const emailEnabled = useFirmTypes().data?.emailEnabled;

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
      <Form<{ email: string; password: string }>
        noValidate
        onSubmit={async (values) => {
          setError(null);
          const result = await authClient.signIn.email({ email: values.email.trim(), password: values.password });
          if (result.error) {
            setError(new Error(result.error.status === 401 ? 'Email or password is wrong.' : result.error.message ?? labels.common.errorGeneric));
            return;
          }
          await refresh();
          navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/app', { replace: true });
        }}
      >
        {({ formProps, submitting }) => (
          <form {...formProps} className="form">
            <Field name="email" label={a.email} isRequired defaultValue="" component={({ fieldProps }) => (
              <Textfield {...fieldProps} type="email" autoComplete="email" inputMode="email" />
            )} />
            <Field name="password" label={a.password} isRequired defaultValue="" component={({ fieldProps }) => (
              <Textfield {...fieldProps} type="password" autoComplete="current-password" />
            )} />
            <FormFooter align="start">
              <Button type="submit" appearance="primary" isLoading={submitting} shouldFitContainer>
                {a.signIn}
              </Button>
            </FormFooter>
          </form>
        )}
      </Form>
    </AuthLayout>
  );
}
