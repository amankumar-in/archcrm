import SectionMessage from '@atlaskit/section-message';
import { Link, useNavigate } from 'react-router';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { leadNumber } from '../../lib/leads';
import { projectNumber } from '../../lib/projects';
import Button from '../../ui/Button';

const t = labels.leadPath;

/** Who already has the phone number or e-mail being typed (GET /api/leads/known). */
export interface Known {
  person: { name: string | null; contactId: string | null } | null;
  leads: Array<{ id: string; number: number; ownerName: string | null; canOpen: boolean; kind: 'open' | 'won' | 'lost' | 'not_now'; status: string; stage: string | null }>;
  projects: Array<{ id: string; number: number; name: string; status: string }>;
}

/**
 * Said while a new lead is typed: this client is already here, and where their work stands. Their next flat is a new lead
 * for the same person, one press away; an enquiry still open can take what was just said instead.
 */
export function KnownClient({ known, note, saving, onNew }: { known: Known; note: string; saving: boolean; onNew: () => void }) {
  const navigate = useNavigate();
  const open = known.leads.find((x) => x.canOpen && x.kind === 'open');
  const addTo = async (id: string) => {
    if (note.trim()) await api(`/api/leads/${id}/activities`, { method: 'POST', quiet: true, json: { type: 'note', body: note.trim() } });
    navigate(`/app/leads/${id}`);
  };
  return (
    <div id="known-client" className="dup-inline">
      <SectionMessage appearance="information" title={t.knownTitle(known.person?.name ?? null)}>
        <ul className="plain-list">
          {known.projects.map((x) => (
            <li key={x.id}><Link to={`/app/projects/${x.id}`}>{`${projectNumber(x.number)} ${x.name}`}</Link>{` · ${labels.contactRecord.projectStatus[x.status] ?? x.status}`}</li>
          ))}
          {known.leads.filter((x) => x.kind !== 'won' || !known.projects.length).map((x) => (
            <li key={x.id}>{x.canOpen ? <><Link to={`/app/leads/${x.id}`}>{`${labels.leadTop.leadWord} ${leadNumber(x.number)}`}</Link>{` · ${x.stage}`}</> : t.knownWith(x.ownerName)}</li>
          ))}
        </ul>
        <span className="quick-actions">
          <Button isLoading={saving} onClick={onNew}>{t.newLeadFor(known.person?.name ?? null)}</Button>
          {open && <Button onClick={() => void addTo(open.id)}>{t.addToOpen(leadNumber(open.number))}</Button>}
        </span>
      </SectionMessage>
    </div>
  );
}
