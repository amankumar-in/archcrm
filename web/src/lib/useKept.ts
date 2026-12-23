import { useState } from 'react';

/**
 * What a list of open things has shown since the page was opened. One that is finished here stays where it was, ticked,
 * instead of vanishing under the pointer; it is gone the next time the page opens.
 */
export function useKept(openIds: string[]) {
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set(openIds));
  if (openIds.some((id) => !kept.has(id))) setKept(new Set([...kept, ...openIds]));
  return kept;
}
