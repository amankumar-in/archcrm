import { Link } from 'react-router';
import { ChevronLeftIcon } from './icons';

/** The way back to the page this one belongs to: "‹ Projects", above its title. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link className="lk rec-back-link" to={to}>
      <ChevronLeftIcon label="" size="small" color="currentColor" />
      {children}
    </Link>
  );
}
