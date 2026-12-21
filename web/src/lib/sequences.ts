import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface SequenceStep {
  day: number;
  kind: 'email' | 'whatsapp' | 'call' | 'task';
  templateId?: string | null;
  subject?: string | null;
  body?: string | null;
}
export interface Sequence {
  id: string;
  name: string;
  steps: SequenceStep[];
  active: number;
  enrolled: number;
}
export interface Enrollment {
  id: string;
  sequenceId: string;
  name: string;
  status: 'active' | 'finished' | 'stopped';
  stopReason: string | null;
  nextStep: number;
  nextAt: string | null;
  steps: SequenceStep[];
}

export const useSequences = () => useQuery({ queryKey: ['sequences'], queryFn: () => api<{ sequences: Sequence[] }>('/api/sequences') });
