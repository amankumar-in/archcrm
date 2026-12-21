import Flag, { AutoDismissFlag, FlagGroup } from '@atlaskit/flag';
import StatusErrorIcon from '@atlaskit/icon/core/status-error';
import StatusInformationIcon from '@atlaskit/icon/core/status-information';
import StatusSuccessIcon from '@atlaskit/icon/core/status-success';
import StatusWarningIcon from '@atlaskit/icon/core/status-warning';
import { token } from '@atlaskit/tokens';
import { useSyncExternalStore } from 'react';

type Kind = 'success' | 'error' | 'warning' | 'info';
interface ToastAction {
  label: string;
  run: () => void;
}
interface Toast {
  id: number;
  title: string;
  description?: string;
  kind: Kind;
  actions: ToastAction[];
  persist: boolean;
}
let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Jira's flags (ADS Flag): a title, an optional line under it and actions such as Undo, bottom left, dismissed
 * after eight seconds or with the close button. A toast with no text is never shown.
 */
export function toast(title: string | undefined | null, opts: { description?: string; kind?: Kind; actions?: ToastAction[]; persist?: boolean } = {}) {
  if (!title || !title.trim()) return;
  const id = ++seq;
  // The same message again (an autosave every few seconds) replaces the old one instead of stacking up.
  const others = toasts.filter((x) => x.title !== title || x.description !== opts.description);
  toasts = [{ id, title, description: opts.description, kind: opts.kind ?? 'success', actions: opts.actions ?? [], persist: Boolean(opts.persist) }, ...others.slice(0, 2)];
  emit();
}

function dismiss(id: number | string) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const icons = {
  success: <StatusSuccessIcon label="" color={token('color.icon.success')} />,
  error: <StatusErrorIcon label="" color={token('color.icon.danger')} />,
  warning: <StatusWarningIcon label="" color={token('color.icon.warning')} />,
  info: <StatusInformationIcon label="" color={token('color.icon.information')} />,
};

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  return (
    <FlagGroup onDismissed={dismiss}>
      {list.map((x) => {
        const FlagKind = x.persist ? Flag : AutoDismissFlag;
        return (
        <FlagKind
          key={x.id}
          id={x.id}
          icon={icons[x.kind]}
          title={x.title}
          description={x.description}
          actions={x.actions.map((a) => ({
            content: a.label,
            onClick: () => {
              a.run();
              dismiss(x.id);
            },
          }))}
        />
        );
      })}
    </FlagGroup>
  );
}
