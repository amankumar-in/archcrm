import Button from '@atlaskit/button/new';
import { ErrorMessage, Label } from '@atlaskit/form';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.privacy;

/** A person's data request: everything the firm holds about them, as a file to send them. */
export async function downloadPersonal(contactId: string) {
  const res = await fetch(`${API_URL}/api/privacy/contacts/${contactId}/export`, { credentials: 'include', headers: { 'x-workspace-id': activeWorkspace.get() ?? '' } });
  if (!res.ok) return toast(t.downloadFailed, { kind: 'error' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'personal-data.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

/** An erasure request, confirmed by typing the name (owner only; GitHub's delete-repository pattern). */
export function ErasePersonDialog({ contactId, name, onClose, onDone }: { contactId: string; name: string; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const erase = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/privacy/contacts/${contactId}/erase`, { method: 'POST', json: { confirmName: typed } });
      toast(t.erased, { kind: 'success' });
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle appearance="danger">{t.eraseTitle(name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <p>{t.eraseBody}</p>
          <p className="muted">{t.eraseKeep}</p>
          <div className="field">
            <Label htmlFor="erase-name">{t.typeName(name)}</Label>
            <Textfield id="erase-name" autoFocus value={typed} onChange={(e) => setTyped(e.currentTarget.value)} />
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="danger" isLoading={busy} isDisabled={typed.trim().toLowerCase() !== name.trim().toLowerCase()} onClick={() => void erase()}>{t.eraseButton}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
