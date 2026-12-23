import { labels } from '../labels';
import { useColorModePreference, type ColorModePreference } from '../theme/color-mode';

const s = labels.settings;
const options: Array<[ColorModePreference, string]> = [['light', s.themeLight], ['dark', s.themeDark], ['auto', s.themeAuto]];

/** Light, Dark or Auto (the device's own setting), side by side: the same in the menu under your initials, on More and in your profile. */
export function ThemePick() {
  const { preference, setPreference } = useColorModePreference();
  return (
    <span className="seg theme-pick" role="group" aria-label={s.theme}>
      {options.map(([mode, label]) => (
        <button key={mode} type="button" className="seg-option" aria-pressed={preference === mode} onClick={() => setPreference(mode)}>{label}</button>
      ))}
    </span>
  );
}

/** With its name, on one line. */
export const ThemeLine = () => (
  <div className="theme-line">
    <span>{s.theme}</span>
    <ThemePick />
  </div>
);
