import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import { useLocation, useNavigate } from 'react-router';

export function NotFound() {
  const navigate = useNavigate();
  const inApp = useLocation().pathname.startsWith('/app');
  return (
    <EmptyState
      header="Page not found"
      description="The link may be wrong, or the page may have moved."
      primaryAction={<Button appearance="primary" onClick={() => navigate(inApp ? '/app' : '/')}>Go to Home</Button>}
    />
  );
}
