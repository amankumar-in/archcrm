import { askBeforeSignOut } from './OfflineBar';
import Avatar from '@atlaskit/avatar';
import { Initials } from '../components/Initials';
import { DropdownItem, DropdownItemGroup, DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import LogOutIcon from '@atlaskit/icon/core/log-out';
import PersonIcon from '@atlaskit/icon/core/person';
import SettingsIcon from '@atlaskit/icon/core/settings';
import { useNavigate } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { useColorModePreference, type ColorModePreference } from '../theme/color-mode';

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
          {user?.image ? <Avatar name={user.name} src={user.image} size="small" /> : <Initials name={user?.name} />}
        </button>
      )}
    >
      <DropdownItemGroup>
        <div className="profile-summary">
          {user?.image ? <Avatar name={user.name} src={user.image} size="large" /> : <span className="profile-avatar"><Initials name={user?.name} title={false} /></span>}
          <span className="profile-text">
            <span className="profile-name">{user?.name}</span>
            <span className="profile-meta">{user?.email}</span>
            {role && workspace && (
              <span className="profile-chips">
                <span className="tlabel tlabel-blue">{role.name}</span>
                <span className="profile-meta">{workspace.name}</span>
              </span>
            )}
          </span>
        </div>
      </DropdownItemGroup>
      {workspaces.length > 1 && (
        <DropdownItemRadioGroup id="workspace" title={labels.org.switchTitle} hasSeparator>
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
        <DropdownItem elemBefore={<PersonIcon label="" />} onClick={() => navigate('/app/settings/profile')}>{s.profile}</DropdownItem>
        <DropdownItem elemBefore={<SettingsIcon label="" />} onClick={() => navigate('/app/settings')}>{labels.nav.settings}</DropdownItem>
      </DropdownItemGroup>
      <DropdownItemGroup hasSeparator>
        <DropdownItem
          elemBefore={<LogOutIcon label="" />}
          onClick={async () => {
            if (!(await askBeforeSignOut())) return;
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
