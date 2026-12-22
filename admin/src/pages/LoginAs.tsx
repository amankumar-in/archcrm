import Button from '@atlaskit/button/new';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api';

/** Opens the CRM in a new tab, signed in as this member for 30 minutes (docs/research/support-login.md). */
export function LoginAs({ firmId, firmName, member }: { firmId: string; firmName: string; member: { userId: string; name: string; role: string } }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    // Opened on the click itself, or the browser would block it as a pop-up. It must not be able to reach this page.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const { url } = await api<{ url: string }>(`/api/platform/firms/${firmId}/login-as`, { method: 'POST', json: { userId: member.userId, reason } });
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
      setOpen(false);
      setReason('');
      // The change log shows it once the link has been used.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['audit', firmId] }), 4000);
    } catch (e) {
      tab?.close();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button spacing="compact" onClick={() => setOpen(true)} aria-label={`Log in as ${member.name}`}>Log in as</Button>
      <ModalTransition>
        {open && (
          <Modal onClose={() => setOpen(false)} width="small">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void go();
              }}
            >
              <ModalHeader hasCloseButton>
                <ModalTitle>Log in as {member.name}</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <div className="stack">
                  <p>Opens {firmName} in a new tab with their role ({member.role}) for 30 minutes. They stay signed in, and their password is not needed.</p>
                  <label htmlFor="login-as-reason">Why do you need to log in as them?</label>
                  <Textfield id="login-as-reason" value={reason} maxLength={300} autoFocus onChange={(e) => setReason(e.currentTarget.value)} />
                  <p className="muted">The firm sees this reason, and everything you change, in its audit log.</p>
                  {error && <p className="error-text" role="alert">{error}</p>}
                </div>
              </ModalBody>
              <ModalFooter>
                <Button appearance="subtle" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" appearance="primary" isLoading={busy} isDisabled={reason.trim().length < 3}>Log in as {member.name}</Button>
              </ModalFooter>
            </form>
          </Modal>
        )}
      </ModalTransition>
    </>
  );
}
