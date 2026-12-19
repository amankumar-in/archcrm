import type { RouterLinkComponentProps } from '@atlaskit/app-provider';
import { forwardRef } from 'react';
import { Link } from 'react-router';

/** Lets Atlassian components (menu items, links, buttons with href) navigate with React Router. */
export const RouterLink = forwardRef<HTMLAnchorElement, RouterLinkComponentProps<never>>(function RouterLink(
  { href, children, ...rest },
  ref,
) {
  return (
    <Link ref={ref} to={typeof href === 'string' ? href : '/'} {...rest}>
      {children}
    </Link>
  );
});
