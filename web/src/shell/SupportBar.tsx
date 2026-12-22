import Button from '@atlaskit/button/new';
import { Banner } from '@atlaskit/navigation-system/layout/banner';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { labels } from '../labels';
import { supportOver } from '../lib/support';
import { useSession } from '../session/SessionProvider';
import { askBeforeSignOut, SignOutWarning } from './OfflineBar';

const t = labels.support;

/** Whose account this is, that it is a support session, the time left and Exit. Always there; it can't be dismissed. */
function SupportBar() {
  const { support, user, workspace, signOut } = useSession();
  const [now, setNow] = useState(() => Date.now());
  const [leaving, setLeaving] = useState(false);
  const endsAt = support?.endsAt ?? 0;
  useEffect(() => {
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= endsAt) supportOver();
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);
  const left = Math.max(0, endsAt - now);
  return (
    <div className="support-bar" role="region" aria-label={t.region}>
      <span className="support-bar-text">
        <strong>{t.as(user?.name ?? '')}</strong> <span>{t.at(workspace?.name)}</span>
      </span>
      <span className={left < 5 * 60_000 ? 'support-bar-time is-short' : 'support-bar-time'}>{t.left(Math.ceil(left / 60_000))}</span>
      <Button
        spacing="compact"
        isLoading={leaving}
        onClick={async () => {
          if (!(await askBeforeSignOut())) return;
          setLeaving(true);
          await signOut();
        }}
      >
        {t.exit}
      </Button>
    </div>
  );
}

/** In the app: the space above the top bar, so it stays in view on every page and size. */
export function SupportBanner() {
  const { support } = useSession();
  return support ? <Banner height={48}><SupportBar /></Banner> : null;
}

/** On pages without the app's menu (print pages, a paused firm). */
export function SupportStrip() {
  const { support } = useSession();
  return support ? <div className="support-strip"><SupportBar /><SignOutWarning /></div> : null;
}

export function WithSupportStrip() {
  return (
    <>
      <SupportStrip />
      <Outlet />
    </>
  );
}
