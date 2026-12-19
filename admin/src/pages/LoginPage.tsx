import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import { Label } from '@atlaskit/form';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api';
import { Logo } from '../Logo';

export function LoginPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="login">
      <form
        className="login-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api('/api/platform/login', { method: 'POST', json: { email, password } });
            await queryClient.invalidateQueries({ queryKey: ['me'] });
          } catch (err) {
            setError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <Logo />
        <Heading size="medium" as="h1">Platform admin</Heading>
        <p className="muted">For ArchCRM staff only. Firms log in at archcrm.valy.in.</p>
        {error && <SectionMessage appearance="error"><p>{error}</p></SectionMessage>}
        <div className="field">
          <Label htmlFor="email">Email</Label>
          <Textfield id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
        </div>
        <div className="field">
          <Label htmlFor="password">Password</Label>
          <Textfield id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
        </div>
        <Button type="submit" appearance="primary" isLoading={busy} shouldFitContainer>Log in</Button>
      </form>
    </div>
  );
}
