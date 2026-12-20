import Button from '@atlaskit/button/new';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import Lozenge from '../../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { api } from '../../lib/api';
import type { PermissionCatalog, Role } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { BackToSettings } from './SettingsHome';

const s = labels.settings;

export function useRoles() {
  return useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: Role[]; catalog: PermissionCatalog }>('/api/roles') });
}

export function RolesSettings() {
  const { can } = useSession();
  const navigate = useNavigate();
  const roles = useRoles();

  return (
    <>
      <BackToSettings />
      <PageHeader
        title={s.roles}
        description="Each user has one role. A role sets which modules they can use and which records they can see."
        actions={can('settings.roles') && <Button appearance="primary" onClick={() => navigate('/app/settings/roles/new')}>{s.newRole}</Button>}
      />
      <ErrorNotice error={roles.error} />
      <Panel>
        {roles.isPending ? (
          <Loading />
        ) : (
          <ul className="link-list">
            {roles.data?.roles.map((r) => (
              <li key={r.id}>
                <Link to={`/app/settings/roles/${r.id}`} className="link-list-item">
                  <span className="link-list-text">
                    <span className="link-list-title">
                      {r.name} <Lozenge>{r.isSystem ? s.defaultRole : s.customRole}</Lozenge>
                    </span>
                    <span className="link-list-body">{r.description}</span>
                    <span className="link-list-body">{s.usersOnRole(r.memberCount)}</span>
                  </span>
                  <ArrowRightIcon label="" color="currentColor" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
