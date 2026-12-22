import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { useSession } from '../session/SessionProvider';

/** What someone's role must allow for a page to open. */
const NEEDS: Array<[string, string]> = [
  ['/app/leads/', 'leads.view'],
  ['/app/pipeline/', 'leads.view'],
  ['/app/projects/', 'projects.view'],
  ['/app/contacts/', 'contacts.view'],
  ['/app/quotations/', 'quotations.view'],
  ['/app/invoices/', 'invoices.view'],
  ['/app/purchase/', 'purchase.view'],
];

/** The name of another record: a link for those who can open it, plain words for those who cannot. Never a link that refuses. */
export function RecordLink({ to, children, ...rest }: Omit<ComponentProps<typeof Link>, 'to'> & { to: string }) {
  const { can } = useSession();
  const need = NEEDS.find(([start]) => to.startsWith(start))?.[1];
  return !need || can(need) ? <Link {...rest} to={to}>{children}</Link> : <span>{children}</span>;
}
