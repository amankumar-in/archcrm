import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

const t = labels.documents;

/** Several design files on one link: chosen, sent on WhatsApp, then marked as sent. */
export function SendDesigns({ files, client, onClose }: { files: Array<{ id: string; title: string }>; client: string; onClose: () => void }) {
  const { workspace } = useSession();
  const [chosen, setChosen] = useState(files.map((f) => f.id));
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const send = async (by: 'whatsapp' | 'copy') => {
    setError(null);
    // Open the tab first: phones block pop-ups opened after a wait.
    const win = by === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      const set = await api<{ id: string; token: string; phone: string }>('/api/design-sets', { method: 'POST', json: { documentIds: chosen } });
      const link = `${window.location.origin}/ds/${set.token}`;
      if (win) win.location.href = `https://wa.me/${set.phone.replace(/\D/g, '')}?text=${encodeURIComponent(t.setText(client, workspace?.legalName || workspace?.name || '', chosen.length, link))}`;
      else {
        await navigator.clipboard.writeText(link);
        toast(t.linkCopied);
      }
      setSent(set.id);
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  return (
    <Window onClose={onClose} width="small">
      <ModalHeader><ModalTitle>{sent ? t.didYouSend : t.setTitle}</ModalTitle></ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        {sent ? (
          <p>{t.setSentBody}</p>
        ) : (
          <div className="stack-sm">
            <p>{t.setIntro}</p>
            {files.map((f) => <Checkbox key={f.id} label={f.title} isChecked={chosen.includes(f.id)} onChange={(e) => setChosen(e.currentTarget.checked ? [...chosen, f.id] : chosen.filter((x) => x !== f.id))} />)}
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        {sent ? (
          <>
            <Button onClick={onClose}>{t.notYet}</Button>
            <Button appearance="primary" onClick={() => void api(`/api/design-sets/${sent}/mark-sent`, { method: 'POST' }).then(onClose, setError)}>{t.markSent}</Button>
          </>
        ) : (
          <>
            <Button appearance="subtle" isDisabled={!chosen.length} onClick={() => void send('copy')}>{t.copyLink}</Button>
            <Button appearance="primary" isDisabled={!chosen.length} onClick={() => void send('whatsapp')}>{t.setWhatsApp}</Button>
          </>
        )}
      </ModalFooter>
    </Window>
  );
}
