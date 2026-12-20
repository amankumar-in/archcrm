import { useEffect } from 'react';

export interface RecentItem {
  to: string;
  title: string;
  sub?: string;
  path: string;
}
const KEY = 'archcrm.recent';

export function recentItems(): RecentItem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as RecentItem[];
  } catch {
    return [];
  }
}

export function pushRecent(item: RecentItem) {
  const list = [item, ...recentItems().filter((x) => x.to !== item.to)].slice(0, 8);
  localStorage.setItem(KEY, JSON.stringify(list));
}

/** Remembers a record page as recently viewed, for the search panel (Jira's Recently viewed). */
export function useRecent(item: RecentItem | null) {
  const to = item?.to;
  const title = item?.title;
  useEffect(() => {
    if (item && to && title) pushRecent(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, title]);
}
