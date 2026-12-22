import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { CustomField } from './fields';
import { labels } from '../labels';

export const layoutObjects = ['lead', 'contact', 'deal', 'project'] as const;
export type LayoutObject = (typeof layoutObjects)[number];

/** A card on a record page: its title (null keeps the page's own) and its fields in order. */
export interface LayoutSection {
  id: string;
  title: string | null;
  fields: string[];
}
export interface Layout {
  /** "*" is everyone without a layout of their own. */
  roleKey: string;
  /** Deals only: the one pipeline it is for. */
  pipelineId: string | null;
  sections: LayoutSection[] | null;
  hidden: string[];
}

/** The firm's own fields are named apart from the page's standard ones. */
export const customKey = (f: Pick<CustomField, 'key'>) => `custom.${f.key}`;
const groupId = (f: CustomField) => `group:${f.groupName}`;
const standardOf = (object: LayoutObject) => Object.keys(labels.layouts.fields[object] ?? {});

/** What a card is called on the page. */
export const sectionTitle = (s: LayoutSection, object: LayoutObject) => s.title || (s.id === 'about' ? labels.layouts.about[object] : labels.fields.cardTitle);

/**
 * The page as cards of fields: the layout's own order, or the standard page (its details card, then a card for each
 * field group). A field added after the layout was saved joins its usual card, so it never goes missing.
 */
export function arrange(object: LayoutObject, layout: Pick<Layout, 'sections' | 'hidden'> | undefined, fields: CustomField[]): { sections: LayoutSection[]; off: string[] } {
  const known = new Map<string, CustomField | null>([...standardOf(object).map((k) => [k, null] as const), ...fields.map((f) => [customKey(f), f] as const)]);
  const sections = (layout?.sections ?? [{ id: 'about', title: null, fields: [] }]).map((s) => ({ ...s, fields: s.fields.filter((k) => known.has(k)) }));
  const placed = new Set([...sections.flatMap((s) => s.fields), ...(layout?.hidden ?? [])]);
  for (const [key, f] of known) {
    if (placed.has(key)) continue;
    const id = f ? groupId(f) : 'about';
    let home = sections.find((s) => s.id === id);
    if (!home) sections.push((home = { id, title: f && f.groupName !== 'Details' ? f.groupName : null, fields: [] }));
    home.fields.push(key);
  }
  return { sections, off: (layout?.hidden ?? []).filter((k) => known.has(k)) };
}

/** The signed-in person's layout for a record: one for its pipeline first, then the one for all of them. */
export function useLayout(object: LayoutObject, pipelineId?: string | null): { layout: Layout | undefined; waiting: boolean } {
  const q = useQuery({ queryKey: ['layouts-mine'], queryFn: () => api<{ layouts: Array<Layout & { object: LayoutObject }> }>('/api/layouts/mine') });
  const own = (q.data?.layouts ?? []).filter((l) => l.object === object);
  return {
    layout: (pipelineId && own.find((l) => l.pipelineId === pipelineId)) || own.find((l) => !l.pipelineId),
    // Asking the server for the first time. Offline it is never answered, and the standard page has to do.
    waiting: q.isPending && q.fetchStatus === 'fetching',
  };
}
