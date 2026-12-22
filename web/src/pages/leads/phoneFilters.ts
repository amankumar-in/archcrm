import type { ViewState } from '../../components/DataTable';
import type { LeadOptions } from '../../lib/leads';
import { labels } from '../../labels';

const p = labels.leadPath;
const t = labels.leadsList;

/** A list's filters as the phone list's address. `whole` is false when some of them could not be said there. */
export function phoneFilters({ filters = [], match }: Partial<ViewState>, options: LeadOptions, members: Array<{ userId: string; name: string }>): { query: URLSearchParams; whole: boolean } {
  const query = new URLSearchParams();
  let whole = !(match === 'any' && filters.length > 1) && new Set(filters.map((f) => f.group ?? 0)).size <= 1;
  const keys = (list: Array<{ key: string; label: string }>, value: string) => value.split('|').flatMap((label) => list.find((o) => o.label === label)?.key ?? []).join('|');
  const pairs = (list: Record<string, string>) => Object.entries(list).map(([key, label]) => ({ key, label }));
  // Without a filter on it, a list is about every lead.
  if (!filters.some((f) => f.col === 'state')) query.set('status', 'all');
  for (const f of filters) {
    const listed = f.op === 'in' || f.op === 'is';
    const said: [string, string] | null =
      f.col === 'state' && listed && !f.value.includes('|') ? ['status', keys(pairs(p.states), f.value)]
      : f.col === 'status' && listed ? ['stage', f.value]
      : f.col === 'source' && listed ? ['source', keys(options.sources, f.value)]
      : f.col === 'priority' && listed ? ['priority', keys(options.priorities, f.value)]
      : f.col === 'followState' && listed ? ['followUp', keys(pairs(t.follow), f.value)]
      : f.col === 'owner' && listed && !f.value.includes('|') ? ['owner', f.value === 'me' || /^(team|under|branch):/.test(f.value) ? f.value : (members.find((m) => m.name === f.value)?.userId ?? '')]
      : f.col === 'created' && f.op === 'after' ? ['from', f.value]
      : f.col === 'created' && f.op === 'before' ? ['to', f.value]
      : f.col === 'created' && f.op === 'lastDays' ? ['days', f.value]
      : null;
    if (said?.[1] && !(query.has(said[0]) && said[0] !== 'status')) query.set(...said);
    else whole = false;
  }
  return { query, whole };
}
