import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';
import { IconButton } from './Button';
import { CrossIcon } from './icons';

type Width = 'small' | 'medium' | 'large' | 'x-large' | number | string;
const sizes: Record<string, string> = { small: 'is-small', medium: '', large: 'is-large', 'x-large': 'is-xlarge' };

const WindowContext = createContext<{ onClose?: () => void; titleId: string }>({ titleId: '' });

/**
 * The one window: every form, question and preview that opens over a page. It keeps the keyboard inside it, closes with
 * Esc or its ×, and sits at the bottom of the screen on a phone. Its parts are ModalHeader, ModalBody and ModalFooter,
 * with Cancel and then the main button at the bottom right.
 */
export default function Window({ onClose, width = 'medium', label, shouldCloseOnEscapePress = true, shouldCloseOnOverlayClick = true, children }: { onClose?: () => void; width?: Width; label?: string; /** Kept for call sites; the window's middle always scrolls. */ shouldScrollInViewport?: boolean; height?: Width; shouldCloseOnEscapePress?: boolean; shouldCloseOnOverlayClick?: boolean; children: ReactNode }) {
  const titleId = useId();
  const box = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  // A window that guards its form against Esc still closes with it while nothing has been typed or picked.
  const typed = useRef(false);
  useEffect(() => {
    close.current = onClose;
  });
  // The menu that opened a window hands the keyboard back to its own button as it closes, so typing went to the page
  // behind and its shortcuts. While a window is open the keyboard stays in it, and goes back where it was afterwards.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const enter = () => {
      const input = globalThis.innerWidth < 768 ? null : box.current?.querySelector<HTMLElement>('.create-body :is(input:not([type=hidden], [type=file], [type=checkbox], .visually-hidden), textarea)');
      (input ?? box.current)?.focus({ preventScroll: true });
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof HTMLElement && document.getElementById('root')?.contains(e.target)) enter();
    };
    if (!box.current?.contains(document.activeElement)) enter();
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('focusin', onFocus);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    // With one window over another, Esc closes the one on top.
    // Heard before the field is: with a list or calendar open, Esc closes that and leaves the window.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !wrap.current?.querySelector('[aria-expanded="true"]') && (shouldCloseOnEscapePress || !typed.current) && [...document.querySelectorAll('.create-wrap')].at(-1) === wrap.current && close.current?.();
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [shouldCloseOnEscapePress]);
  return createPortal(
    <div ref={wrap} className="create-wrap" role="presentation" onMouseDown={(e) => shouldCloseOnOverlayClick && (shouldCloseOnEscapePress || !typed.current) && e.target === e.currentTarget && onClose?.()}>
      <section ref={box} tabIndex={-1} className={`card create-dialog ${typeof width === 'string' && width in sizes ? sizes[width] : 'is-large'}`} role="dialog" aria-modal="true" aria-label={label} aria-labelledby={label ? undefined : titleId} onInput={() => { typed.current = true; }}>
        <WindowContext.Provider value={{ onClose, titleId }}>{children}</WindowContext.Provider>
      </section>
    </div>,
    document.body,
  );
}

export function ModalHeader({ children }: { /** Kept for call sites; a window always has its ×. */ hasCloseButton?: boolean; children: ReactNode }) {
  const { onClose } = useContext(WindowContext);
  return (
    <header className="create-head">
      <div className="fill">{children}</div>
      {onClose && <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} isTooltipDisabled onClick={onClose} />}
    </header>
  );
}

export function ModalTitle({ children }: { /** Kept for call sites; the button says what is dangerous. */ appearance?: string; isMultiline?: boolean; children: ReactNode }) {
  return <h2 id={useContext(WindowContext).titleId} className="create-title">{children}</h2>;
}

export const ModalBody = ({ children }: { children: ReactNode }) => <div className="create-body">{children}</div>;
export const ModalFooter = ({ children }: { children?: ReactNode }) => <footer className="create-foot window-foot">{children}</footer>;
/** Windows appear and go at once; this only keeps the places that wrap one. */
export const ModalTransition = ({ children }: { children?: ReactNode }) => <>{children}</>;
