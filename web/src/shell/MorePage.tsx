import { Link, useNavigate } from 'react-router';
import { ThemeLine } from '../components/ThemePick';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { ChevronRightIcon, LogOutIcon, PersonIcon, QuestionCircleIcon, SettingsIcon, UploadIcon } from '../ui/icons';
import { useNavSections } from './AppShell';
import { mobileTabsFor, type NavItem } from './nav';
import { askBeforeSignOut } from './OfflineBar';
import { OrgMenu } from './OrgMenu';

const t = labels.more;

function Row({ to, icon: Icon, name, about }: { to: string; icon: NavItem['icon']; name: string; about?: string }) {
  const body = (
    <>
      <span className="ic" aria-hidden="true">
        <Icon label="" />
      </span>
      <span className="item-main">
        <span className="item-title">{name}</span>
        {about && <span className="item-sub">{about}</span>}
      </span>
      <ChevronRightIcon label="" size="small" color="currentColor" />
    </>
  );
  return <Link className="more-row" to={to}>{body}</Link>;
}

/**
 * "More" on a phone: a screen of its own with every place that is not in the bottom bar, each with a line saying what
 * is there, then settings, help and signing out. Nothing behind it can be pressed by mistake.
 */
export function MorePage() {
  const { role, can, signOut } = useSession();
  const navigate = useNavigate();
  const inBar = mobileTabsFor(role?.key);
  const sections = useNavSections()
    .map((s) => ({ ...s, items: s.items.filter((i) => !inBar.includes(i.key)) }))
    .filter((s) => s.items.length > 0);
  return (
    <div className="more-page">
      <h1 className="visually-hidden">{labels.nav.more}</h1>
      <div className="card more-org">
        <OrgMenu />
      </div>
      {sections.map((s, i) => (
        <section key={s.title ?? i} className="card more-group" aria-label={s.title ?? t.everyDay}>
          <h2 className="more-title">{s.title ?? t.everyDay}</h2>
          {s.items.map((item) => (
            <Row key={item.key} to={item.path} icon={item.icon} name={item.label} about={t.about[item.key]} />
          ))}
        </section>
      ))}
      <section className="card more-group" aria-label={t.setup}>
        <h2 className="more-title">{t.setup}</h2>
        <ThemeLine />
        <Row to="/app/settings" icon={SettingsIcon} name={labels.nav.settings} about={t.about.settings} />
        <Row to="/app/settings/profile" icon={PersonIcon} name={labels.settings.profile} about={t.about.profile} />
        {can('leads.create') && can('data.import') && <Row to="/app/leads?import=1" icon={UploadIcon} name={labels.home.first.import} />}
        {can('contacts.create') && can('data.import') && <Row to="/app/contacts?import=1" icon={UploadIcon} name={labels.home.first.importContacts} />}
        <Row to="/help" icon={QuestionCircleIcon} name={labels.top.help} about={t.about.help} />
        <button
          type="button"
          className="more-row"
          onClick={async () => {
            if (!(await askBeforeSignOut())) return;
            await signOut();
            navigate('/login');
          }}
        >
          <span className="ic" aria-hidden="true">
            <LogOutIcon label="" />
          </span>
          <span className="item-main">
            <span className="item-title">{labels.auth.signOut}</span>
          </span>
        </button>
      </section>
    </div>
  );
}
