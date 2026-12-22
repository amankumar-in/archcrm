import { useQuery } from '@tanstack/react-query';
import type { Column, FilterKind } from '../components/DataTable';
import { createElement } from 'react';
import { FieldValue } from '../components/FieldValues';
import { api } from './api';
import { formatDate } from './leads';

/** A firm's own field on a kind of record (HubSpot's custom properties). */
export type FieldObject = 'lead' | 'contact' | 'deal' | 'project' | 'task' | 'site_visit' | `x_${string}`;
export type FieldType = 'text' | 'long_text' | 'number' | 'currency' | 'date' | 'select' | 'multi_select' | 'checkbox' | 'phone' | 'email' | 'url' | 'user' | 'formula' | 'link' | 'file' | 'location';
/** A link field's value: the record and its name. */
export type FieldLink = { id: string; label: string };
export type FieldFile = { id: string; name: string; type: string; size: number };
export type FieldPlace = { address?: string; lat?: number; lng?: number; mapsUrl?: string };
export interface CustomField {
  id: string;
  object: FieldObject;
  key: string;
  label: string;
  type: FieldType;
  options: Array<{ key: string; label: string }>;
  groupName: string;
  description: string | null;
  required: boolean;
  showOnCreate: boolean;
  position: number;
  archivedAt: string | null;
  /** This select's choices that fit each choice of another select field. */
  dependsOn?: { field: string; map: Record<string, string[]> } | null;
  /** What a link field points to: lead, contact, deal, project or the firm's own object. */
  linkObject?: string | null;
  formula?: string | null;
  formulaFormat?: 'number' | 'currency' | null;
  /** Roles (by key) that don't see this field. */
  hiddenFromRoles?: string[];
}
export const fieldObjects: FieldObject[] = ['lead', 'contact', 'deal', 'project', 'task', 'site_visit'];
export const isCustomObject = (o: string): o is `x_${string}` => o.startsWith('x_');
export const fieldTypes: FieldType[] = ['text', 'long_text', 'number', 'currency', 'date', 'select', 'multi_select', 'checkbox', 'phone', 'email', 'url', 'user', 'link', 'file', 'location', 'formula'];

/** Every live custom field of the firm, cached once for the whole app. */
export function useAllFields() {
  return useQuery({ queryKey: ['custom-fields'], queryFn: () => api<{ fields: CustomField[] }>('/api/custom-fields'), staleTime: 60_000 });
}
export function useFields(object: FieldObject) {
  const q = useAllFields();
  return (q.data?.fields ?? []).filter((f) => f.object === object);
}

export const filesOf = (v: unknown) => (Array.isArray(v) ? (v as FieldFile[]) : []);
export const placeOf = (v: unknown) => (v && typeof v === 'object' ? (v as FieldPlace) : null);

const empty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** A value as people read it: option labels, ₹ amounts, dates, Yes/No, names. */
export function showValue(f: CustomField, v: unknown, people: Array<{ userId: string; name: string }> = []): string {
  if (empty(v)) return '';
  switch (f.type) {
    case 'select':
      return f.options.find((o) => o.key === v)?.label ?? String(v);
    case 'multi_select':
      return (v as string[]).map((k) => f.options.find((o) => o.key === k)?.label ?? k).join(', ');
    case 'currency':
      return `₹${Number(v).toLocaleString('en-IN')}`;
    case 'formula':
      return f.formulaFormat === 'currency' ? `₹${Number(v).toLocaleString('en-IN')}` : Number(v).toLocaleString('en-IN');
    case 'number':
      return Number(v).toLocaleString('en-IN');
    case 'date':
      return formatDate(String(v));
    case 'checkbox':
      return v ? 'Yes' : 'No';
    case 'user':
      return people.find((p) => p.userId === v)?.name ?? '';
    case 'link':
      return (v as FieldLink).label ?? '';
    case 'file':
      return filesOf(v).map((x) => x.name).join(', ');
    case 'location': {
      const p = placeOf(v);
      return p?.address ?? (p?.lat != null ? `${p.lat}, ${p.lng}` : (p?.mapsUrl ?? ''));
    }
    default:
      return String(v);
  }
}

/** The firm's fields as list columns, off until added from Edit columns, filterable and sortable like built-in ones. */
export function fieldColumns<R extends { custom?: Record<string, unknown> | null }>(fields: CustomField[], people: Array<{ userId: string; name: string }> = []): Array<Column<R>> {
  return fields.map((f) => {
    const filter: FilterKind | undefined =
      f.type === 'select' || f.type === 'multi_select' ? f.options.map((o) => ({ value: o.label, label: o.label })) : f.type === 'checkbox' ? [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }] : f.type === 'number' || f.type === 'currency' ? 'number' : f.type === 'date' ? 'date' : 'text';
    return {
      key: `cf.${f.key}`,
      label: f.label,
      hidden: true,
      align: f.type === 'number' || f.type === 'currency' ? ('end' as const) : undefined,
      render: (r: R) => (empty(r.custom?.[f.key]) ? '—' : createElement(FieldValue, { field: f, value: r.custom?.[f.key], people })),
      value: (r: R) => {
        const v = r.custom?.[f.key];
        if (empty(v)) return null;
        return f.type === 'number' || f.type === 'currency' ? Number(v) : f.type === 'date' ? String(v) : showValue(f, v, people);
      },
      filter,
    };
  });
}
