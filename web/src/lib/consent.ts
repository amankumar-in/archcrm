import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type ConsentPurpose = 'contact' | 'offers';
export interface ConsentLine {
  id: string;
  purpose: ConsentPurpose;
  agreed: boolean;
  way: string;
  /** The form or booking page. */
  place: string | null;
  told: string | null;
  note: string | null;
  givenAt: string;
  by: string | null;
}
type State = 'agreed' | 'stopped' | 'none';
export interface Consent {
  contact: State;
  offers: State;
  /** Whether campaigns may write to them. Null without a mobile number. */
  offersOn: boolean | null;
  lines: ConsentLine[];
}

export const consentKey = (kind: 'lead' | 'contact', id: string) => ['consent', kind, id];
export const useConsent = (kind: 'lead' | 'contact', id: string) => useQuery({ queryKey: consentKey(kind, id), queryFn: () => api<Consent>(`/api/consents/${kind}/${id}`) });

/** What a public form sends: the exact words shown, and the offers box only when it was ticked. */
export const consentAnswers = (w: { consent: string | null; offers: string | null }, ticked: boolean): Record<string, string> => ({
  ...(w.consent ? { consent_text: w.consent } : {}),
  ...(w.offers && ticked ? { offers_consent: 'yes', offers_text: w.offers } : {}),
});
