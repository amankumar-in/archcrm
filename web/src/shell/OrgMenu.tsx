import { DropdownItem, DropdownItemGroup, DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ChevronDownIcon } from '../ui/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Initials } from '../components/Initials';
import { API_URL } from '../config';
import { activeWorkspace } from '../lib/api';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const t = labels.org;

/**
 * The organization you are in, at the top of the sidebar (Jira's space header, Zoho's organization menu): its logo
 * and name, and a menu to its profile, the plan, and the other organizations you belong to.
 */
export function OrgMenu() {
  const { workspace, workspaces, switchWorkspace, can } = useSession();
  const navigate = useNavigate();
  // If the logo file cannot be shown, the organization's initials stand in (never a broken picture).
  const [logoFailed, setLogoFailed] = useState(false);
  if (!workspace) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-start"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <button {...props} ref={triggerRef} type="button" className="org-trigger" aria-label={t.menu(workspace.name)}>
          <span className="org-logo">
            {workspace.logoKey && !logoFailed ? <img src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" onError={() => setLogoFailed(true)} /> : <Initials name={workspace.name} title={false} />}
          </span>
          <span className="org-name">{workspace.name}</span>
          <ChevronDownIcon label="" size="small" color="currentColor" />
        </button>
      )}
    >
      <DropdownItemGroup>
        {can('settings.workspace') && <DropdownItem onClick={() => navigate('/app/settings/firm')}>{t.profile}</DropdownItem>}
        {can('settings.workspace') && <DropdownItem onClick={() => navigate('/app/settings/billing')}>{t.plan}</DropdownItem>}
        <DropdownItem onClick={() => navigate('/app/settings/users')}>{t.people}</DropdownItem>
      </DropdownItemGroup>
      {workspaces.length > 1 && (
        <DropdownItemRadioGroup id="org-switch" title={t.switchTitle} hasSeparator>
          {workspaces.map((w) => (
            <DropdownItemRadio key={w.id} id={w.id} isSelected={w.id === workspace.id} onClick={() => switchWorkspace(w.id)}>
              {w.name}
            </DropdownItemRadio>
          ))}
        </DropdownItemRadioGroup>
      )}
    </DropdownMenu>
  );
}
