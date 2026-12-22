// Previous and next record from the list the person came from (Salesforce and Zoho step through a list view from
// the record). The list's order is kept for this browser tab only.
const KEY = 'archcrm.list-nav';

export function rememberList(paths: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(paths.slice(0, 2000)));
  } catch {
    /* storage full or blocked: no stepping */
  }
}

/** Where this record sits in the remembered list, and the records either side. */
export function listPosition(path: string): { index: number; total: number; prev: string | null; next: string | null } | null {
  try {
    const paths = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as string[];
    const i = paths.indexOf(path);
    if (i < 0) return null;
    return { index: i, total: paths.length, prev: paths[i - 1] ?? null, next: paths[i + 1] ?? null };
  } catch {
    return null;
  }
}
