/**
 * Papers that are open but not stored yet: a new quotation, invoice, credit note or order. Opening one must leave nothing
 * behind, so the server only shows it (POST /api/unsaved). The first change sent for it, whatever it is, stores it first,
 * under the same id. Kept for this tab, so reloading the page does not lose it.
 */
interface Unsaved { url: string; json?: unknown }
const KEY = 'archcrm.unsaved';
const read = (): Record<string, Unsaved> => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, Unsaved>;
  } catch {
    return {};
  }
};
const write = (all: Record<string, Unsaved>) => sessionStorage.setItem(KEY, JSON.stringify(all));

export const keepUnsaved = (id: string, made: Unsaved) => write({ ...read(), [id]: made });
export function forgetUnsaved(id: string) {
  const { [id]: _gone, ...rest } = read();
  write(rest);
}
/** The open, unstored paper an address is about, if any. */
export function unsavedIn(path: string): { id: string; made: Unsaved } | null {
  const all = read();
  const id = Object.keys(all).find((x) => path.includes(x));
  return id ? { id, made: all[id]! } : null;
}
export const isUnsaved = (id: string) => id in read();

const listeners = new Set<(id: string) => void>();
/** Runs when one is stored, so lists and counts take it in. */
export const onStored = (run: (id: string) => void) => void listeners.add(run);
export const stored = (id: string) => listeners.forEach((run) => run(id));
