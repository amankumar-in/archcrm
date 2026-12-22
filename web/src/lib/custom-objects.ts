import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/** A firm's own kind of record (Salesforce and HubSpot custom objects). */
export interface CustomObject {
  id: string;
  key: `x_${string}`;
  label: string;
  labelPlural: string;
  description: string | null;
  links: Array<'project' | 'contact' | 'deal' | 'lead'>;
  count: number;
}

export interface CustomRecord {
  id: string;
  objectId: string;
  number: number;
  name: string;
  projectId: string | null;
  contactId: string | null;
  dealId: string | null;
  leadId: string | null;
  ownerId: string | null;
  custom: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  projectName: string | null;
  contactName: string | null;
  dealName: string | null;
  leadName: string | null;
  ownerName: string | null;
}

export function useCustomObjects() {
  return useQuery({ queryKey: ['custom-objects'], queryFn: () => api<{ objects: CustomObject[] }>('/api/custom-objects'), staleTime: 60_000 });
}

/** Where a record's link goes in the app. */
export const linkTargets = ['lead', 'contact', 'deal', 'project'] as const;
/** The page of any kind of record a link field can point to, ready for its id. */
export const recordPath = (object: string) => (object in linkPath ? linkPath[object as keyof typeof linkPath] : `/app/x/${object}/`);
export const linkPath = { project: '/app/projects/', contact: '/app/contacts/', deal: '/app/pipeline/', lead: '/app/leads/' } as const;
