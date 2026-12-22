import { IconButton } from '../ui/Button';
import { CrossIcon } from '../ui/icons';
import { labels } from '../labels';
import { StatusErrorIcon } from '../ui/icons';
import { StatusInformationIcon } from '../ui/icons';
import { StatusSuccessIcon } from '../ui/icons';
import { StatusWarningIcon } from '../ui/icons';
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
  // One confirmation at a time: a new one takes the place of the last (two used to pile up for one action).
  // A message that must stay (a new version is ready) is kept beside it.
  toasts = [{ id, title, description: opts.description, kind: opts.kind ?? 'success', actions: opts.actions ?? [], persist: Boolean(opts.persist) }, ...toasts.filter((x) => x.persist && x.title !== title)];
  emit();
  // It goes away by itself: sooner when there is nothing to press.
  if (!opts.persist) window.setTimeout(() => dismiss(id), opts.actions?.length ? 8000 : opts.kind === 'error' ? 7000 : 4500);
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
  success: <StatusSuccessIcon label="" />,
  error: <StatusErrorIcon label="" />,
  warning: <StatusWarningIcon label="" />,
  info: <StatusInformationIcon label="" />,
};

/** Confirmations sit top-centre, one at a time, and go away by themselves. */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  if (!list.length) return null;
  return (
    <div className="toasts" role="region" aria-label={labels.common.notices}>
      {list.map((x) => (
        <div key={x.id} className={`toast toast-${x.kind}`} role={x.kind === 'error' ? 'alert' : 'status'}>
          <span className="toast-ic">{icons[x.kind]}</span>
          <span className="toast-text">
            <span className="toast-title">{x.title}</span>
            {x.description && <span className="t-detail">{x.description}</span>}
          </span>
          {x.actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className="lk"
              onClick={() => {
                a.run();
                dismiss(x.id);
              }}
            >
              {a.label}
            </button>
          ))}
          <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={labels.common.close} isTooltipDisabled onClick={() => dismiss(x.id)} />
        </div>
      ))}
    </div>
  );
}
