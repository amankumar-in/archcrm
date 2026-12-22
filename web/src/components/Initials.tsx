import { initials } from '../shell/TopBar';

/** Initials in one calm blue for everybody: colour is kept for meaning, and a red or orange circle read as an error. */
export function Initials({ name, small = false, title = true, image }: { name: string | null | undefined; small?: boolean; title?: boolean; image?: string | null }) {
  const n = name ?? '';
  // A profile photo when the person has one (Jira and Trello show faces); initials otherwise.
  if (image) return <img className={`avatar-initials avatar-photo${small ? ' avatar-sm' : ''}`} src={image} alt={title ? n : ''} title={title ? n || undefined : undefined} />;
  return (
    <span className={`avatar-initials${small ? ' avatar-sm' : ''}`} title={title ? n || undefined : undefined} aria-hidden={title ? undefined : true}>
      {initials(n)}
    </span>
  );
}
