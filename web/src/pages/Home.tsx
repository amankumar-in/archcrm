import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import { Link } from 'react-router';
import { PageHeader, Panel } from '../components/common';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const h = labels.home;

export function Home() {
  const { user, role, workspace, can } = useSession();

  const setup: Array<{ to: string; title: string; body: string; show: boolean }> = [
    { to: '/app/settings/users', title: h.setupInvite, body: h.setupInviteBody, show: can('settings.users') },
    { to: '/app/settings/roles', title: h.setupRoles, body: h.setupRolesBody, show: can('settings.roles') },
    { to: '/app/settings/firm', title: h.setupFirm, body: h.setupFirmBody, show: can('settings.workspace') },
  ].filter((item) => item.show);

  return (
    <>
      <PageHeader
        title={user ? h.greeting(user.name) : h.title}
        description={role && workspace ? `${role.name}, ${workspace.name}` : undefined}
      />
      {setup.length > 0 && (
        <Panel title={h.setupTitle}>
          <ul className="link-list">
            {setup.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="link-list-item">
                  <span className="link-list-text">
                    <span className="link-list-title">{item.title}</span>
                    <span className="link-list-body">{item.body}</span>
                  </span>
                  <ArrowRightIcon label="" color="currentColor" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
