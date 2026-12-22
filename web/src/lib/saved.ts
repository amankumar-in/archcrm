const listeners = new Set<() => void>();
/** Runs after anything is saved, for what must notice the first record of a kind. Returns how to stop. */
export function onSaved(run: () => void) {
  listeners.add(run);
  return () => void listeners.delete(run);
}
export const saved = () => listeners.forEach((run) => run());
