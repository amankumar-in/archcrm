import { Link } from 'react-router';
import { labels } from '../labels';

export interface Linked {
  projectId?: string | null;
  projectName?: string | null;
  dealId?: string | null;
  dealName?: string | null;
  leadId?: string | null;
  leadName?: string | null;
  contactId?: string | null;
  contactName?: string | null;
}

/** The project, deal or lead a record belongs to, most advanced first (spec: every list shows its owner record). */
export function linkedOf(x: Linked): { kind: 'project' | 'deal' | 'lead' | 'contact'; name: string; to: string } | null {
  if (x.projectId) return { kind: 'project', name: x.projectName ?? '', to: `/app/projects/${x.projectId}` };
  if (x.dealId) return { kind: 'deal', name: x.dealName ?? '', to: `/app/pipeline/${x.dealId}` };
  if (x.leadId) return { kind: 'lead', name: x.leadName ?? '', to: `/app/leads/${x.leadId}` };
  if (x.contactId && x.contactName) return { kind: 'contact', name: x.contactName, to: `/app/contacts/${x.contactId}` };
  return null;
}

export const linkedName = (x: Linked) => linkedOf(x)?.name ?? '';

export function LinkedTo({ record }: { record: Linked }) {
  const l = linkedOf(record);
  if (!l) return null;
  return (
    <span className="cell-person">
      {/* A client's own name needs no tag beside it. */}
      {l.kind !== 'contact' && <span className={`mw-kind k-${l.kind}`}>{labels.tasks.board.groupKinds[l.kind]}</span>}
      <Link to={l.to} onClick={(e) => e.stopPropagation()}>
        {l.name}
      </Link>
    </span>
  );
}
