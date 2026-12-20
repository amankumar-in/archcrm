import { initials } from '../shell/TopBar';

const TONES = 6;

/** A steady colour per person, so the same owner always looks the same (Jira and HubSpot avatars). */
function toneOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % TONES) + 1;
}

export function Initials({ name, small = false, title = true }: { name: string | null | undefined; small?: boolean; title?: boolean }) {
  const n = name ?? '';
  return (
    <span className={`avatar-initials av-${toneOf(n)}${small ? ' avatar-sm' : ''}`} title={title ? n || undefined : undefined} aria-hidden={title ? undefined : true}>
      {initials(n)}
    </span>
  );
}
