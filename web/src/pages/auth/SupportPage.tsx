import Button, { LinkButton } from '@atlaskit/button/new';
import { useEffect, useState } from 'react';
import { Loading } from '../../components/common';
import { labels } from '../../labels';
import { endSupport, startSupport } from '../../lib/support';
import { AuthLayout } from './AuthLayout';

const t = labels.support;

// Read once as the page loads and taken out of the address, so it is not left in the browser's history.
let token = window.location.pathname === '/app/support' ? window.location.hash.slice(1) : '';
if (token) window.history.replaceState(null, '', window.location.pathname);

/** Where "Log in as" in the platform admin app lands, and what is shown when a support session is over. */
export function SupportPage() {
  const [state, setState] = useState<{ kind: 'busy' } | { kind: 'failed'; why: string } | { kind: 'over'; adminUrl: string | null }>({ kind: 'busy' });
  useEffect(() => {
    const link = token;
    token = '';
    if (link) startSupport(link).catch((e: Error) => setState({ kind: 'failed', why: e.message || labels.common.errorGeneric }));
    else void endSupport().then((adminUrl) => setState({ kind: 'over', adminUrl }));
  }, []);
  if (state.kind === 'busy') return <Loading />;
  if (state.kind === 'failed') return <AuthLayout title={t.failedTitle} intro={state.why}><p>{t.failedNext}</p></AuthLayout>;
  return (
    <AuthLayout title={t.overTitle} intro={t.overBody}>
      <div className="support-next">
        {state.adminUrl && <LinkButton appearance="primary" href={state.adminUrl}>{t.backToAdmin}</LinkButton>}
        <Button onClick={() => window.location.assign('/app')}>{t.ownAccount}</Button>
      </div>
    </AuthLayout>
  );
}
