import { useUnsaved } from '../../components/Unsaved';
import Button from '../../ui/Button';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import Textfield from '@atlaskit/textfield';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Card } from '../../ui/Card';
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
  // Closed until someone asks to turn it on or off: the password box is not left standing open.
  const [open, setOpen] = useState(false);
  const unsaved = useUnsaved(!busy && (password !== '' || code !== ''));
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
    setOpen(false);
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
    setOpen(false);
    await session.refetch();
    toast(t.offToast, { kind: 'success' });
  };
  return (
    <Card title={t.settingsTitle} actions={!open && !setup && <Button spacing="compact" onClick={() => setOpen(true)}>{enabled ? t.turnOff : t.turnOn}</Button>}>
      <div className="stack-sm">
        <p className="muted">{enabled ? t.on : t.settingsIntro}</p>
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
        ) : open && (
          <>
            <div className="field">
              <Label htmlFor="tf-password">{t.password}</Label>
              <Textfield id="tf-password" type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
              <HelperMessage>{enabled ? t.passwordOff : t.passwordOn}</HelperMessage>
            </div>
            <div className="form-actions">
              <Button appearance="subtle" onClick={() => void unsaved.leave(() => { setOpen(false); setPassword(''); setError(null); })}>{labels.common.cancel}</Button>
              <Button appearance="primary" isLoading={busy} isDisabled={!password} onClick={() => void (enabled ? turnOff() : start())}>{enabled ? t.turnOff : t.turnOn}</Button>
            </div>
          </>
        )}
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </div>
    </Card>
  );
}
