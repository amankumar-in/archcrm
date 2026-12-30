import type { ReactNode } from 'react';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

export function Modal({ title, children, confirm, onConfirm, onClose }: { title: string; children: ReactNode; confirm?: string; onConfirm?: () => void; onClose: () => void }) {
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">{children}</div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        {confirm && <Button appearance="primary" onClick={onConfirm}>{confirm}</Button>}
      </ModalFooter>
    </ModalDialog>
  );
}
