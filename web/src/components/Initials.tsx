import { initials } from '../shell/TopBar';

const TONES = 8;
/** The same person always gets the same colour, as in Jira and HubSpot avatars. */
export function avatarTone(name: string | null | undefined) {
  let h = 0;
  for (const ch of name ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `avatar-tone-${h % TONES}`;
}

export function Initials({ name, small = false, title = true }: { name: string | null | undefined; small?: boolean; title?: boolean }) {
  return (
    <span className={`avatar-initials ${small ? 'avatar-sm ' : ''}${avatarTone(name)}`} title={title ? (name ?? undefined) : undefined} aria-hidden={title ? undefined : true}>
      {initials(name ?? '')}
    </span>
  );
}
