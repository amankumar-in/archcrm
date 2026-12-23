// What someone has typed is not thrown away without asking: leaving the page (menu, another settings page, Back, reload),
// opening another card and pressing Cancel or Esc all ask first, and only when something really changed.
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { labels } from '../labels';
import Button from '../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';

interface Guard {
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** Asks only if this one, or with no id anything at all, is unsaved. True: go ahead. */
  ask: (id?: string) => Promise<boolean>;
}

const none: Guard = { add: () => undefined, remove: () => undefined, clear: () => undefined, ask: () => Promise.resolve(true) };
const Context = createContext<Guard>(none);

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const unsaved = useRef(new Set<string>());
  const [asking, setAsking] = useState<((ok: boolean) => void) | null>(null);
  const guard = useMemo<Guard>(
    () => ({
      add: (id) => void unsaved.current.add(id),
      remove: (id) => void unsaved.current.delete(id),
      clear: () => unsaved.current.clear(),
      ask: (id) => (id ? unsaved.current.has(id) : unsaved.current.size > 0) ? new Promise<boolean>((resolve) => setAsking(() => resolve)) : Promise.resolve(true),
    }),
    [],
  );
  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }) => unsaved.current.size > 0 && currentLocation.pathname !== nextLocation.pathname, []));
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (unsaved.current.size) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);
  const answer = (ok: boolean) => {
    if (asking) {
      setAsking(null);
      asking(ok);
    } else if (ok) {
      unsaved.current.clear();
      blocker.proceed?.();
    } else blocker.reset?.();
  };
  return (
    <Context.Provider value={guard}>
      {children}
      {(asking || blocker.state === 'blocked') && (
        <ModalDialog onClose={() => answer(false)} width="small">
          <ModalHeader>
            <ModalTitle>{labels.common.unsavedTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{labels.common.unsavedBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => answer(true)}>{labels.common.discard}</Button>
            <Button appearance="primary" onClick={() => answer(false)}>{labels.common.keepEditing}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </Context.Provider>
  );
}

/** Say when this form holds something not saved. `leave` closes it, asking first if it does. */
export function useUnsaved(dirty: boolean) {
  const guard = useContext(Context);
  const id = useId();
  useLayoutEffect(() => {
    if (!dirty) return;
    guard.add(id);
    return () => guard.remove(id);
  }, [dirty, guard, id]);
  return {
    leave: async (then: () => void) => {
      if (dirty && !(await guard.ask(id))) return;
      then();
    },
    /** Just before going to another page because of what was saved or removed. */
    release: guard.clear,
  };
}

/** Before opening something that would drop what is being typed elsewhere on the page. */
export function useAskUnsaved() {
  return useContext(Context).ask;
}

/** Whether a form differs from how it was opened or last saved. */
export function useChanged(value: unknown) {
  const now = JSON.stringify(value);
  const [base, setBase] = useState<string | null>(now);
  if (base === null) setBase(now);
  return {
    changed: base !== null && base !== now,
    /** What is on screen now is what is saved. */
    saved: () => setBase(now),
    /** The form is about to be reset: take what it is reset to as the start. */
    restart: () => setBase(null),
  };
}
