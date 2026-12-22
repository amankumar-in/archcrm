import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inrFull } from '../../lib/quotations';

interface Found { number: string | null; receivedOn: string; amount: number; clientName: string | null }

/** The same UTR or cheque number typed twice is usually one payment recorded twice. It warns; it does not stop anyone. */
export function SameReference({ reference, own }: { reference: string; /** The payment being edited. */ own?: string | null | undefined }) {
  const [typed, setTyped] = useState(reference.trim());
  useEffect(() => {
    const id = setTimeout(() => setTyped(reference.trim()), 400);
    return () => clearTimeout(id);
  }, [reference]);
  const found = useQuery({ queryKey: ['same-reference', typed], enabled: typed.length >= 4, queryFn: () => api<{ payments: Found[] }>(`/api/receipts/same-reference?reference=${encodeURIComponent(typed)}`) });
  const others = typed === reference.trim() ? (found.data?.payments ?? []).filter((p) => !own || p.number !== own) : [];
  if (!others.length) return null;
  const [one, ...more] = others;
  return (
    <p className="text-warning" role="status">
      {labels.invoices.sameReference([one!.number, one!.clientName, inrFull(one!.amount), formatDate(one!.receivedOn)].filter(Boolean).join(', '), more.length)}
    </p>
  );
}
