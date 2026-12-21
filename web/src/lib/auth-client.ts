import { magicLinkClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { API_URL } from '../config';

export const authClient = createAuthClient({
  baseURL: `${API_URL || window.location.origin}/api/auth`,
  fetchOptions: { credentials: 'include' },
  // The sign-in page sends people to /login/2fa itself when two-step sign-in is on.
  plugins: [magicLinkClient(), twoFactorClient()],
});
