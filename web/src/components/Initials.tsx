import { initials } from '../shell/TopBar';

/** Initials on the brand's subtle blue, as in the approved design. */

export function Initials({ name, small = false, title = true }: { name: string | null | undefined; small?: boolean; title?: boolean }) {
  return (
    <span className={small ? 'avatar-initials avatar-sm' : 'avatar-initials'} title={title ? (name ?? undefined) : undefined} aria-hidden={title ? undefined : true}>
      {initials(name ?? '')}
    </span>
  );
}
