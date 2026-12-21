import { magicLinkClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { API_URL } from '../config';

export const authClient = createAuthClient({
  baseURL: `${API_URL || window.location.origin}/api/auth`,
  fetchOptions: { credentials: 'include' },
  plugins: [magicLinkClient()],
});
