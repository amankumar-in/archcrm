import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import { useNavigate } from 'react-router';

export function NotFound() {
  const navigate = useNavigate();
  return (
    <EmptyState
      header="Page not found"
      description="The link may be wrong, or the page may have moved."
      primaryAction={<Button appearance="primary" onClick={() => navigate('/')}>Go to Home</Button>}
    />
  );
}
