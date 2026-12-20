import { initials } from '../shell/TopBar';

const TONES = 6;

/** A steady colour per person, so the same owner always looks the same (Jira and HubSpot avatars). */
function toneOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % TONES) + 1;
}

export function Initials({ name, small = false, title = true, image }: { name: string | null | undefined; small?: boolean; title?: boolean; image?: string | null }) {
  const n = name ?? '';
  // A profile photo when the person has one (Jira and Trello show faces); initials otherwise.
  if (image) return <img className={`avatar-initials avatar-photo${small ? ' avatar-sm' : ''}`} src={image} alt={title ? n : ''} title={title ? n || undefined : undefined} />;
  return (
    <span className={`avatar-initials av-${toneOf(n)}${small ? ' avatar-sm' : ''}`} title={title ? n || undefined : undefined} aria-hidden={title ? undefined : true}>
      {initials(n)}
    </span>
  );
}
