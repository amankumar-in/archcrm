import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { TextField } from '../../components/fields';
import { authClient } from '../../lib/auth-client';
import { labels } from '../../labels';
import { AuthLayout } from './AuthLayout';
import { useFirmTypes } from './fields';

const a = labels.auth;

export function ForgotPassword() {
  const emailEnabled = useFirmTypes().data?.emailEnabled;
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <AuthLayout title={a.forgotTitle} footer={<p><Link to="/login">{a.backToLogin}</Link></p>}>
      {emailEnabled === false ? (
        <SectionMessage appearance="information">
          <p>{a.forgotNoEmail}</p>
        </SectionMessage>
      ) : sent ? (
        <SectionMessage appearance="success" title={a.forgotSentTitle}>
          <p>{a.forgotSent(email)}</p>
        </SectionMessage>
      ) : (
        <form
          className="form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/.+@.+\..+/.test(email)) return setError(new Error('Enter a valid email address.'));
            setBusy(true);
            setError(null);
            const res = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: `${window.location.origin}/reset-password` });
            setBusy(false);
            if (res.error) setError(new Error(res.error.message ?? labels.common.errorGeneric));
            else setSent(true);
          }}
        >
          <p className="auth-intro">{a.forgotIntro}</p>
          <ErrorNotice error={error} />
          <TextField id="fp-email" label={a.email} required type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} />
          <Button type="submit" appearance="primary" isLoading={busy} shouldFitContainer>{a.sendResetLink}</Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const invalid = !token || params.get('error');
  return (
    <AuthLayout title={a.resetTitle} footer={<p><Link to="/login">{a.backToLogin}</Link></p>}>
      {invalid ? (
        <SectionMessage appearance="warning">
          <p>
            {a.resetInvalid} <Link to="/forgot-password">{a.sendResetLink}</Link>
          </p>
        </SectionMessage>
      ) : (
        <form
          className="form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (password.length < 8) return setError(new Error('Use at least 8 characters.'));
            setBusy(true);
            setError(null);
            const res = await authClient.resetPassword({ newPassword: password, token: token! });
            setBusy(false);
            if (res.error) setError(new Error(res.error.code === 'INVALID_TOKEN' ? a.resetInvalid : res.error.message ?? labels.common.errorGeneric));
            else navigate('/login?reset=1', { replace: true });
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="rp-password" label={a.newPassword} required type="password" autoComplete="new-password" value={password} onChange={setPassword} hint={a.passwordHint} />
          <Button type="submit" appearance="primary" isLoading={busy} shouldFitContainer>{a.resetButton}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
