import Avatar from '@atlaskit/avatar';
import { DropdownItem, DropdownItemGroup, DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { useNavigate } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { useColorModePreference, type ColorModePreference } from '../theme/color-mode';
import { initials } from './TopBar';

export function ProfileMenu() {
  const { user, role, workspace, workspaces, switchWorkspace, signOut } = useSession();
  const { preference, setPreference } = useColorModePreference();
  const navigate = useNavigate();
  const s = labels.settings;

  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _isSelected, testId: _testId, ...props }) => (
        <button {...props} ref={triggerRef} type="button" className="profile-trigger" aria-label={labels.top.profile}>
          {user?.image ? <Avatar name={user.name} src={user.image} size="small" /> : <span className="avatar-initials">{initials(user?.name)}</span>}
        </button>
      )}
    >
      <DropdownItemGroup>
        <div className="profile-summary">
          <span className="profile-name">{user?.name}</span>
          <span className="profile-meta">{user?.email}</span>
          {role && workspace && <span className="profile-meta">{`${role.name}, ${workspace.name}`}</span>}
        </div>
      </DropdownItemGroup>
      {workspaces.length > 1 && (
        <DropdownItemRadioGroup id="workspace" title="Firm" hasSeparator>
          {workspaces.map((w) => (
            <DropdownItemRadio
              key={w.id}
              id={w.id}
              isSelected={w.id === workspace?.id}
              onClick={() => switchWorkspace(w.id)}
            >
              {w.name}
            </DropdownItemRadio>
          ))}
        </DropdownItemRadioGroup>
      )}
      <DropdownItemRadioGroup id="theme" title={s.theme} hasSeparator>
        {(
          [
            ['light', s.themeLight],
            ['dark', s.themeDark],
            ['auto', s.themeAuto],
          ] as Array<[ColorModePreference, string]>
        ).map(([mode, label]) => (
          <DropdownItemRadio key={mode} id={mode} isSelected={preference === mode} onClick={() => setPreference(mode)}>
            {label}
          </DropdownItemRadio>
        ))}
      </DropdownItemRadioGroup>
      <DropdownItemGroup hasSeparator>
        <DropdownItem onClick={() => navigate('/app/settings/profile')}>{s.profile}</DropdownItem>
        <DropdownItem onClick={() => navigate('/app/settings')}>{labels.nav.settings}</DropdownItem>
        <DropdownItem
          onClick={async () => {
            await signOut();
            navigate('/login');
          }}
        >
          {labels.auth.signOut}
        </DropdownItem>
      </DropdownItemGroup>
    </DropdownMenu>
  );
}
