import Button from '@atlaskit/button/new';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import Lozenge from '@atlaskit/lozenge';
import Textfield from '@atlaskit/textfield';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Panel } from '../../components/common';
import { toast } from '../../components/Toast';
import { authClient } from '../../lib/auth-client';
import { labels } from '../../labels';

const t = labels.twoFactor;

/** Settings > Your profile > Two-step sign-in (plan section 5: 2FA): turn on with an authenticator app, or off. */
export function TwoFactorSetup() {
  const session = authClient.useSession();
  const enabled = Boolean((session.data?.user as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled);
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState<{ uri: string; backupCodes: string[] } | null>(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!setup) return;
    let live = true;
    void QRCode.toDataURL(setup.uri, { margin: 2, width: 220 }).then((u) => live && setQr(u));
    return () => {
      live = false;
    };
  }, [setup]);
  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (res.error || !res.data || !('totpURI' in res.data)) return setError(res.error?.status === 400 || res.error?.status === 401 ? t.wrongPassword : t.failed);
    setSetup({ uri: res.data.totpURI, backupCodes: res.data.backupCodes });
    setPassword('');
  };
  const confirm = async () => {
    setBusy(true);
    setError(null);
    const res = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, '') });
    setBusy(false);
    if (res.error) return setError(t.wrong);
    setSetup(null);
    setCode('');
    await session.refetch();
    toast(t.onToast, { kind: 'success' });
  };
  const turnOff = async () => {
    setBusy(true);
    setError(null);
    const res = await authClient.twoFactor.disable({ password });
    setBusy(false);
    if (res.error) return setError(t.wrongPassword);
    setPassword('');
    await session.refetch();
    toast(t.offToast, { kind: 'success' });
  };
  return (
    <Panel title={t.settingsTitle} actions={enabled ? <Lozenge appearance="success">{t.on}</Lozenge> : <Lozenge>{t.off}</Lozenge>}>
      <div className="stack">
        <p className="muted">{t.settingsIntro}</p>
        {setup ? (
          <>
            <div className="fb-qr">
              {qr && <img src={qr} alt={t.qrAlt} className="fb-qr-img" />}
              <div className="stack-sm">
                <span>{t.scan}</span>
                <span className="muted">{t.backupTitle}</span>
                <code className="tf-codes">{setup.backupCodes.join('  ')}</code>
              </div>
            </div>
            <div className="field">
              <Label htmlFor="tf-confirm">{t.code}</Label>
              <Textfield id="tf-confirm" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.currentTarget.value)} />
            </div>
            <div>
              <Button appearance="primary" isLoading={busy} onClick={() => void confirm()}>{t.confirm}</Button>
            </div>
          </>
        ) : (
          <>
            <div className="field">
              <Label htmlFor="tf-password">{t.password}</Label>
              <Textfield id="tf-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
              <HelperMessage>{enabled ? t.passwordOff : t.passwordOn}</HelperMessage>
            </div>
            <div>
              {enabled ? (
                <Button isLoading={busy} isDisabled={!password} onClick={() => void turnOff()}>{t.turnOff}</Button>
              ) : (
                <Button appearance="primary" isLoading={busy} isDisabled={!password} onClick={() => void start()}>{t.turnOn}</Button>
              )}
            </div>
          </>
        )}
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </div>
    </Panel>
  );
}
