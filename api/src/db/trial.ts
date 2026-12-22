import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Work that is done only to be looked at (lib/unsaved.ts): everything written inside goes through one transaction that is
 * always undone. `newId` is the id the next quotation, invoice or order gets, so the paper keeps it when it is stored.
 */
interface Trial { tx?: unknown; over?: boolean; newId?: string | undefined }
export const trial = new AsyncLocalStorage<Trial>();
export const previewing = () => Boolean(trial.getStore()?.tx);

/** The id chosen by the screen for the record this request makes, used once; otherwise a fresh one. */
export function idFromScreen(): string {
  const store = trial.getStore();
  const id = store?.newId;
  if (store && id) store.newId = undefined;
  return id ?? crypto.randomUUID();
}
