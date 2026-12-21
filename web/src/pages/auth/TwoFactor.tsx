import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorMessage, Label } from '@atlaskit/form';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { authClient } from '../../lib/auth-client';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { AuthLayout } from './AuthLayout';

const t = labels.twoFactor;

/** Second step of sign-in: the 6-digit code from the authenticator app, or a backup code. */
export function TwoFactorSignIn() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useSession();
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState(false);
  const [trust, setTrust] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = params.get('next') ?? '/app';
  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = backup ? await authClient.twoFactor.verifyBackupCode({ code: code.trim(), trustDevice: trust }) : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, ''), trustDevice: trust });
    setBusy(false);
    if (res.error) return setError(t.wrong);
    await refresh();
    navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/app', { replace: true });
  };
  return (
    <AuthLayout title={t.title}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="muted">{backup ? t.backupIntro : t.intro}</p>
        <div className="field">
          <Label htmlFor="tf-code">{backup ? t.backupCode : t.code}</Label>
          <Textfield id="tf-code" autoFocus autoComplete="one-time-code" inputMode={backup ? 'text' : 'numeric'} value={code} onChange={(e) => setCode(e.currentTarget.value)} isInvalid={Boolean(error)} />
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
        <Checkbox isChecked={trust} onChange={(e) => setTrust(e.currentTarget.checked)} label={t.trust} />
        <Button type="submit" appearance="primary" isLoading={busy} shouldFitContainer>{t.verify}</Button>
        <Button appearance="subtle" shouldFitContainer onClick={() => { setBackup(!backup); setCode(''); setError(null); }}>{backup ? t.useApp : t.useBackup}</Button>
      </form>
    </AuthLayout>
  );
}
