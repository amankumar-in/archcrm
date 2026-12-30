import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface DesignLine {
  id: string;
  room: string;
  item: string;
  material: string;
  brand: string;
  product: string;
  finish: string;
  heightFt: number | null;
  widthFt: number | null;
  count: number;
  quantity: number | null;
  unit: string;
  catalogItemId: string | null;
  /** The site-visit item this line started from, kept however it is renamed. */
  visitItemId: string | null;
}
export interface Missing {
  id: string;
  room: string;
  item: string;
  what: Array<'item' | 'material' | 'size'>;
}
export interface DesignList {
  lines: DesignLine[];
  version: number;
  handedOverAt: string | null;
  missing: Missing[];
  /** The measured items the lines started from: id to the name measured on site. */
  visit: Record<string, string>;
  /** Catalogue rates by line, sent only to those who make quotations. */
  rates?: Record<string, { rate: number; gstRate: number; hsnSac: string | null }>;
}
export interface DesignCatalogueItem {
  id: string;
  category: string;
  material: string | null;
  brand: string | null;
  description: string;
  unit: string;
}

export const designTarget = (leadId?: string | null, dealId?: string | null) => (dealId ? `dealId=${dealId}` : `leadId=${leadId}`);

export const useDesignList = (on: string, enabled = true) => useQuery({ queryKey: ['design-list', on], queryFn: () => api<DesignList>(`/api/design-list?${on}`), enabled });

export const useDesignCatalogue = (enabled: boolean) => useQuery({ queryKey: ['design-catalogue'], queryFn: () => api<{ items: DesignCatalogueItem[] }>('/api/design-list/catalogue'), enabled, staleTime: 5 * 60_000 });

/** The quantity a line stands for: its own, or height by width for each piece. */
export const lineQuantity = (l: DesignLine) => (l.heightFt && l.widthFt ? Math.round(l.heightFt * l.widthFt * l.count * 100) / 100 : (l.quantity ?? l.count));

const same = (a: DesignLine, b: DesignLine) => (['room', 'item', 'material', 'brand', 'product', 'finish', 'heightFt', 'widthFt', 'count', 'quantity', 'unit'] as const).every((k) => a[k] === b[k]);

/** What the designer has changed since the list was brought into a quotation. */
export function designChanges(was: DesignLine[], now: DesignLine[]) {
  const before = new Map(was.map((l) => [l.id, l]));
  const after = new Set(now.map((l) => l.id));
  return {
    added: now.filter((l) => !before.has(l.id)),
    changed: now.filter((l) => before.has(l.id) && !same(before.get(l.id)!, l)),
    removed: was.filter((l) => !after.has(l.id)),
  };
}
