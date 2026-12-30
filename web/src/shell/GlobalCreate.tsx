import Button from '../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { toast } from '../components/Toast';
import { api } from '../lib/api';
import type { LeadPath } from '../lib/leadPath';
import { recentItems } from '../lib/recent';
import type { BoardData } from '../lib/taskboard';
import { labels } from '../labels';
import { UploadModal } from '../pages/documents/DocumentsPages';
import { NewTask } from '../pages/tasks/TaskPanel';
import { LeadCreatePanel } from '../pages/leads/LeadForm';
import { ContactCreatePanel } from '../pages/contacts/ContactsPages';
import { BookVisit } from '../pages/visits/BookVisit';
import { useSession } from '../session/SessionProvider';

export type CreateKind = 'task' | 'visit' | 'invoice' | 'po' | 'document' | 'lead' | 'contact';
interface Owner {
  type: 'lead' | 'deal' | 'project' | 'contact';
  id: string;
  name: string;
  /** Said after the name in the list only: a lead's stage, or a project's client. */
  note?: string;
}

let current: CreateKind | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const g = labels.globalCreate;

/** Opens a create form over the page you are on, as Jira's Create does, instead of leaving it. */
export function openCreate(kind: CreateKind) {
  current = kind;
  emit();
}
const close = () => {
  current = null;
  emit();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** On a lead or project page, Create fills in that record (spec step 4). */
function ownerFromPath(pathname: string): Pick<Owner, 'type' | 'id'> | null {
  const m = /^\/app\/(leads|pipeline|projects|contacts)\/([0-9a-f-]{36})/.exec(pathname);
  if (!m) return null;
  return { type: m[1] === 'leads' ? 'lead' : m[1] === 'pipeline' ? 'deal' : m[1] === 'contacts' ? 'contact' : 'project', id: m[2]! };
}

export function GlobalCreate() {
  const kind = useSyncExternalStore(subscribe, () => current);
  const { pathname, search } = useLocation();
  const [owner, setOwner] = useState<Owner | null>(null);
  if (!kind) return null;
  // Leads and contacts open the shared create panel over the page you are on (HubSpot's quick create).
  if (kind === 'lead') return <LeadCreatePanel onClose={close} />;
  if (kind === 'contact') return <ContactCreatePanel onClose={close} />;
  // The one booking window: it takes the client from the page you are on, or lets you search or add one.
  if (kind === 'visit') {
    const on = /^\/app\/(leads|pipeline|projects|contacts)\/([0-9a-f-]{36})/.exec(pathname);
    const key = on && ({ leads: 'leadId', pipeline: 'dealId', projects: 'projectId', contacts: 'contactId' } as const)[on[1] as 'leads'];
    // On the calendar, the day you are looking at is the day offered.
    const day = pathname === '/app/calendar' ? (new URLSearchParams(search).get('date') ?? undefined) : undefined;
    return <BookVisit preset={{ ...(key ? { [key]: on![2] } : {}), day }} onClose={close} />;
  }
  const fromPage = ownerFromPath(pathname);
  const chosen = owner ?? (fromPage ? { ...fromPage, name: '' } : null);
  const finish = () => {
    setOwner(null);
    close();
  };
  // A task is typed at once: what it is about is one optional line in the form, filled in from the page.
  if (kind === 'task') return <Proceed kind="task" owner={chosen ?? { type: 'project', id: '', name: '' }} onDone={finish} />;
  // Invoices and purchase orders belong to a project; visits and files to any of the three.
  const allowed: Owner['type'][] = kind === 'invoice' || kind === 'po' ? ['project'] : ['lead', 'deal', 'project'];
  if (!chosen || !allowed.includes(chosen.type)) {
    return <PickOwner kind={kind} allowed={allowed} onPick={setOwner} onSkip={kind === 'document' ? () => setOwner({ type: 'project', id: '', name: '' }) : undefined} onClose={finish} />;
  }
  return <Proceed kind={kind} owner={chosen} onDone={finish} />;
}

function Proceed({ kind, owner, onDone }: { kind: CreateKind; owner: Owner; onDone: () => void }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const ids = { leadId: owner.type === 'lead' && owner.id ? owner.id : null, dealId: owner.type === 'deal' && owner.id ? owner.id : null, projectId: owner.type === 'project' && owner.id ? owner.id : null, contactId: owner.type === 'contact' && owner.id ? owner.id : null };
  const board = useQuery({ queryKey: ['task-board', 'create-defaults'], queryFn: () => api<BoardData>('/api/task-board?scope=mine'), enabled: kind === 'task' });
  if (kind === 'task') {
    if (!board.data) return null;
    return (
      <NewTask
        board={board.data}
        defaults={{ assignedTo: user?.id ?? null, ...ids }}
        onClose={onDone}
        onCreated={(id) => {
          onDone();
          toast(labels.tasks.board.created, { actions: [{ label: labels.tasks.board.openTask, run: () => navigate(`/app/tasks?scope=all&task=${id}`) }] });
        }}
      />
    );
  }
  if (kind === 'document') return <UploadModal leadId={ids.leadId ?? undefined} dealId={ids.dealId ?? undefined} projectId={ids.projectId ?? undefined} clientName={owner.name || undefined} onClose={onDone} />;
  return <Go kind={kind} ids={ids} onDone={onDone} />;
}

/** Leaving for another page waits for the first effect: the router ignores a move made while drawing, so nothing opened. */
function Go({ kind, ids, onDone }: { kind: CreateKind; ids: Record<string, string | null>; onDone: () => void }) {
  const navigate = useNavigate();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const q = new URLSearchParams(Object.entries(ids).filter(([, v]) => v) as Array<[string, string]>).toString();
    if (kind === 'invoice') navigate(`/app/invoices?new=tax&${q}`);
    if (kind === 'po') navigate(`/app/purchase/new${ids.projectId ? `?projectId=${ids.projectId}` : ''}`);
    onDone();
  });
  return null;
}

/** "For which lead or project?" with search and recent items (spec step 4), so nothing is created orphaned. */
function PickOwner({ kind, allowed, onPick, onSkip, onClose }: { kind: CreateKind; allowed: Owner['type'][]; onPick: (o: Owner) => void; onSkip?: () => void; onClose: () => void }) {
  const [term, setTerm] = useState('');
  const t = term.trim().length >= 2 ? term.trim() : '';
  const { can } = useSession();
  const recent = recentItems()
    .map((r) => {
      const m = /^\/app\/(leads|pipeline|projects)\/([0-9a-f-]{36})$/.exec(r.to);
      return m ? { type: (m[1] === 'leads' ? 'lead' : m[1] === 'pipeline' ? 'deal' : 'project') as Owner['type'], id: m[2]!, name: r.title } : null;
    })
    .filter((x): x is Owner => Boolean(x) && allowed.includes(x!.type));
  // Opens on something to pick: what was looked at lately, or failing that the newest projects and leads.
  const found = useQuery({
    queryKey: ['create-owner', t, allowed.join()],
    enabled: t !== '' || recent.length === 0,
    queryFn: async () => {
      const e = encodeURIComponent(t);
      const safe = <T,>(p: Promise<T>) => p.catch(() => null);
      const [leads, projects] = await Promise.all([
        allowed.includes('lead') && can('leads.view') ? safe(api<LeadPath>(`/api/lead-path?q=${e}`)) : null,
        safe(api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${e}`)),
      ]);
      return [
        ...(projects?.projects ?? []).slice(0, 5).map((p) => ({ type: 'project' as const, id: p.id, name: p.name, note: p.name.trim().toLowerCase() === p.clientName.trim().toLowerCase() ? undefined : p.clientName })),
        // In the pipeline, what is made goes on its deal; before it, on the lead. It reads as a lead either way.
        ...(leads?.leads ?? []).slice(0, 6).map((l) => ({ type: l.dealId ? ('deal' as const) : ('lead' as const), id: l.dealId ?? l.id, name: l.name, note: l.stageName })),
      ];
    },
  });
  const list: Owner[] = t === '' && recent.length > 0 ? recent : (found.data ?? []);
  // The kind is said only when it tells rows apart: a list of projects under "for which project?" needs no "Project".
  const kindOf = (o: Owner) => labels.tasks.board.linkKinds[o.type];
  const mixed = new Set(list.map(kindOf)).size > 1;
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{g.title(g.kinds[kind] ?? kind, allowed.length === 1)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack-sm">
          <Textfield autoFocus aria-label={g.search} placeholder={allowed.length === 1 ? g.searchProject : g.search} value={term} onChange={(e) => setTerm(e.currentTarget.value)} />
          {t === '' && recent.length > 0 && <h3 className="search-group-title">{labels.top.recent}</h3>}
          <ul className="merge-list">
            {list.map((o) => (
              <li key={`${o.type}${o.id}`}>
                <button type="button" className="merge-pick" onClick={() => onPick(o)}>
                  {mixed && <span className={`mw-kind k-${o.type}`}>{kindOf(o)}</span>}
                  <span>{o.note ? `${o.name} · ${o.note}` : o.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {found.data?.length === 0 && (t !== '' || recent.length === 0) && <p className="muted">{g.none}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        {onSkip && <Button onClick={onSkip}>{g.skip}</Button>}
      </ModalFooter>
    </ModalDialog>
  );
}
