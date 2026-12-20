import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CrossIcon from '@atlaskit/icon/core/cross';
import { IconButton } from '@atlaskit/button/new';
import { useSyncExternalStore } from 'react';
import { labels } from '../labels';

type Toast = { id: number; text: string };
let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Shows a short confirmation in the bottom corner for four seconds (Jira flags, HubSpot toasts). */
export function toast(text: string) {
  const id = ++seq;
  toasts = [...toasts.slice(-2), { id, text }];
  emit();
  setTimeout(() => dismiss(id), 4000);
}

function dismiss(id: number) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} className="toast">
          <span className="toast-icon">
            <CheckCircleIcon label="" color="currentColor" />
          </span>
          <span className="toast-text">{x.text}</span>
          <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={labels.saved.dismiss} onClick={() => dismiss(x.id)} />
        </div>
      ))}
    </div>
  );
}
