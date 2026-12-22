import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { TextField } from '../../components/fields';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';

const b = labels.bookVisit;

export interface ClientWork {
  leadId?: string;
  dealId?: string;
  projectId?: string;
  name: string;
  address?: string | null;
  /** Finished work: it can be chosen, but a new visit is not about it unless you say so. */
  done?: boolean;
}

/** One person (or one record with no person on it), with their running work, as /api/site-visits/clients lists them. */
export interface ClientChoice {
  /** A person in Contacts, who may have several jobs: `works` lets you say which one it is for. */
  contactId?: string;
  works?: ClientWork[];
  leadId?: string;
  dealId?: string;
  projectId?: string;
  name: string;
  ref?: string;
  phone?: string | null;
  area?: string;
  configuration?: string | null;
}

const keyOf = (c: ClientChoice) => c.contactId ?? c.works?.[0]?.projectId ?? c.works?.[0]?.dealId ?? c.works?.[0]?.leadId ?? c.name;
const lineOf = (c: ClientChoice) => [formatPhone(c.phone ?? null), c.works?.map((w) => w.name).slice(0, 2).join(', ') || c.area].filter(Boolean).join(' · ');

/**
 * The Client field, the same on a site visit and a meeting: search people and their work, or add someone new.
 * `optional` (a meeting need not have a client) lists nothing until something is typed; `to` opens their record.
 */
export function ClientSearch({ chosen, onPick, onNew, error, optional, to }: { chosen?: ClientChoice; onPick: (c: ClientChoice | undefined) => void; onNew?: (typed: string) => void; error?: string; optional?: boolean; to?: string }) {
  const [term, setTerm] = useState('');
  const q = term.trim();
  const found = useQuery({
    queryKey: ['visit-client', 'search', q],
    queryFn: () => api<{ clients: ClientChoice[] }>(`/api/site-visits/clients?q=${encodeURIComponent(q)}`),
    enabled: !chosen && (!optional || q.length > 0),
    placeholderData: (old) => old,
  });
  if (chosen)
    return (
      <div className="field">
        <span className="field-label">{b.client}</span>
        <span className="client-chosen">
          {to ? <Link to={to}><strong>{chosen.name}</strong></Link> : <strong>{chosen.name}</strong>}
          <span className="t-detail">{[chosen.ref, formatPhone(chosen.phone ?? null)].filter(Boolean).join(' · ')}</span>
          <Button appearance="subtle" spacing="compact" onClick={() => onPick(undefined)}>{b.changeClient}</Button>
        </span>
      </div>
    );
  const list = optional && !q ? [] : (found.data?.clients ?? []);
  return (
    // Enter picks the first match; without this it would save the form around the box.
    <div className="client-search" onKeyDown={(e) => { if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return; e.preventDefault(); if (q && list[0]) onPick(list[0]); }}>
      <TextField id="client-search" label={b.client} required={!optional} autoFocus={!optional} autoComplete="off" placeholder={b.clientSearch} value={term} onChange={setTerm} error={error} />
      <ul className="client-results">
        {list.slice(0, q ? 8 : optional ? 0 : 4).map((c) => (
          <li key={keyOf(c)}>
            <button type="button" className="client-result" onClick={() => onPick(c)}>
              <span className="item-title">{c.name}</span>
              <span className="t-detail">{lineOf(c)}</span>
            </button>
          </li>
        ))}
      </ul>
      {q && !found.isFetching && !list.length && <p className="t-detail">{b.noneFound}</p>}
      {onNew && <div><Button appearance="subtle" spacing="compact" onClick={() => onNew(q)}>{b.newClient(q)}</Button></div>}
    </div>
  );
}
