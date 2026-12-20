import type { Announcements } from '@dnd-kit/core';
import { labels } from '../labels';

const a = labels.drag;

/** Screen-reader messages for boards in plain words: the card's name and the column, never internal ids. */
export function dragAnnouncements(name: (id: string) => string, place: (id: string) => string): Announcements {
  return {
    onDragStart: ({ active }) => a.picked(name(String(active.id))),
    onDragOver: ({ active, over }) => (over ? a.over(name(String(active.id)), place(String(over.id))) : a.notOver(name(String(active.id)))),
    onDragEnd: ({ active, over }) => (over ? a.dropped(name(String(active.id)), place(String(over.id))) : a.cancelled(name(String(active.id)))),
    onDragCancel: ({ active }) => a.cancelled(name(String(active.id))),
  };
}
