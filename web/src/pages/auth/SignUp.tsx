import Button from '@atlaskit/button/new';
import Field from '@atlaskit/form/field';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import { HelperMessage } from '@atlaskit/form/helper-message';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { api, activeWorkspace } from '../../lib/api';
import { authClient } from '../../lib/auth-client';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { AuthLayout } from './AuthLayout';
import { FirmFields, PasswordInput, toWorkspaceBody, type FirmValues, GoogleButton } from './fields';

const a = labels.auth;

interface InvitePreview {
  email: string;
  workspaceName: string;
  roleName: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
}

export function useInvite(token: string | null) {
  return useQuery({
    queryKey: ['invite', token],
    queryFn: () => api<InvitePreview>(`/api/invitations/by-token/${encodeURIComponent(token!)}`),
    enabled: Boolean(token),
    retry: false,
  });
}

export function SignUp() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('invite');
  const invite = useInvite(token);
  const { refresh } = useSession();
  const [error, setError] = useState<Error | null>(null);

  if (token && invite.isPending) return <Loading />;
  const pendingInvite = invite.data?.status === 'pending' ? invite.data : null;

  return (
    <AuthLayout
      title={pendingInvite ? a.inviteTitle(pendingInvite.workspaceName) : a.signUpTitle}
      intro={pendingInvite ? a.inviteIntro(pendingInvite.roleName, pendingInvite.email) : undefined}
      footer={
        <p>
          {a.haveAccount} <Link to={token ? `/login?next=${encodeURIComponent(`/invite/${token}`)}` : '/login'}>{a.signIn}</Link>
        </p>
      }
    >
      {token && !pendingInvite && <ErrorNotice error={new Error(a.inviteInvalid)} />}
      {!pendingInvite && <p className="auth-trial">{a.trialNote}</p>}
      <ErrorNotice error={error} />
      {!token && <GoogleButton next="/setup" />}
      <Form<{ name: string; email: string; password: string; phone?: string } & FirmValues>
        noValidate
        onSubmit={async (values) => {
          setError(null);
          const email = pendingInvite ? pendingInvite.email : values.email.trim();
          if (values.password.length < 8) return { password: 'Use at least 8 characters.' };
          const result = await authClient.signUp.email({ name: values.name.trim(), email, password: values.password });
          if (result.error) {
            if (result.error.code === 'USER_ALREADY_EXISTS' || result.error.status === 422) {
              return { email: 'An account with this email already exists. Log in instead.' };
            }
            setError(new Error(result.error.message ?? labels.common.errorGeneric));
            return;
          }
          try {
            if (pendingInvite && token) {
              const accepted = await api<{ workspaceId: string }>(`/api/invitations/by-token/${encodeURIComponent(token)}/accept`, { method: 'POST' });
              activeWorkspace.set(accepted.workspaceId);
            } else {
              const created = await api<{ workspace: { id: string } }>('/api/workspaces', { method: 'POST', json: { ...toWorkspaceBody(values), phone: values.phone?.trim() || null } });
              activeWorkspace.set(created.workspace.id);
            }
          } catch (e) {
            // The account exists; the next screen lets them finish setting up the firm.
            setError(e as Error);
          }
          await refresh();
          navigate('/app', { replace: true });
        }}
      >
        {({ formProps, submitting }) => (
          <form {...formProps} className="form">
            <Field name="name" label={a.fullName} isRequired defaultValue="" validate={(v) => (v?.trim() ? undefined : 'Enter your name.')}
              component={({ fieldProps }) => <Textfield {...fieldProps} autoComplete="name" />} />
            {!pendingInvite && (
              <Field name="email" label={a.email} isRequired defaultValue="" validate={(v) => (v && /.+@.+\..+/.test(v) ? undefined : 'Enter a valid email address.')}
                component={({ fieldProps }) => <Textfield {...fieldProps} type="email" autoComplete="email" inputMode="email" />} />
            )}
            <Field name="password" label={a.password} isRequired defaultValue="">
              {({ fieldProps }) => (
                <>
                  <PasswordInput {...fieldProps} autoComplete="new-password" />
                  <HelperMessage>{a.passwordHint}</HelperMessage>
                </>
              )}
            </Field>
            {!pendingInvite && <FirmFields />}
            {!pendingInvite && (
              <Field name="phone" label={`${a.mobile} (${labels.common.optional})`} defaultValue=""
                component={({ fieldProps }) => <Textfield {...fieldProps} type="tel" inputMode="tel" autoComplete="tel" />} />
            )}
            <p className="auth-fine">
              {a.termsConsent} <Link to="/terms">{a.terms}</Link> {a.and} <Link to="/privacy">{a.privacy}</Link>.
            </p>
            <FormFooter align="start">
              <Button type="submit" appearance="primary" isLoading={submitting} shouldFitContainer isDisabled={Boolean(token && !pendingInvite)}>
                {pendingInvite ? a.acceptInvite : a.signUp}
              </Button>
            </FormFooter>
          </form>
        )}
      </Form>
    </AuthLayout>
  );
}
