import { fieldColumns, useFields } from '../../lib/fields';
import { PeopleChoices, mineOrNone, usePeopleText } from '../../components/People';
import { BottomSheet, ChipRow, PhoneSearch, SheetChoices } from '../../components/Phone';
import Button, { IconButton, LinkIconButton } from '../../ui/Button';
import { LeadsBoard } from './LeadsBoard';
import { LeadCreatePanel } from './LeadForm';
import { BoardIcon } from '../../ui/icons';
import { ListBulletedIcon } from '../../ui/icons';
import { ShowMoreHorizontalIcon as ShowMoreVerticalIcon } from '../../ui/icons';
import { Initials } from '../../components/Initials';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import { AddIcon, ChevronDownIcon, ShowMoreHorizontalIcon } from '../../ui/icons';
import { WhatsappIcon } from '../../ui/icons';
import { EditIcon } from '../../ui/icons';
import { TaskIcon } from '../../ui/icons';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { ImportWizard } from '../../components/ImportWizard';
import { RestoreRecordsPanel } from '../../components/RecordHistory';
import { DataTable, decode, type SavedView } from '../../components/DataTable';
import { PhoneIcon } from '../../ui/icons';
import { EmailIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  labelOf,
  leadNumber,
  priorityAppearance,
  statusAppearance,
  useLeadOptions,
  useMembers,
  whatsappUrl,
  type LeadOptions,
  type LeadSummary,
} from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { usePeople } from '../../lib/people';
import { useIsMobile } from '../../shell/use-is-mobile';

const l = labels.leads;
const t = labels.leadsList;
type Col = 'name' | 'phone' | 'source' | 'requirement' | 'city' | 'budget' | 'status' | 'priority' | 'owner' | 'followUp' | 'created';
const FILTER_KEYS = ['q', 'status', 'source', 'owner', 'city', 'priority', 'followUp', 'created', 'service'] as const;


const CLOSED = ['converted', 'unqualified', 'not_now'];
/** Where a lead's next follow-up stands. An open lead with none set is the one the list exists to catch. */
function followState(lead: LeadSummary, now = Date.now()): 'none' | 'overdue' | 'today' | 'later' | 'closed' {
  if (CLOSED.includes(lead.status)) return 'closed';
  if (!lead.nextFollowUpAt) return 'none';
  const at = new Date(lead.nextFollowUpAt).getTime();
  if (at < now) return 'overdue';
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return at <= end.getTime() ? 'today' : 'later';
}
const waited = (iso: string) => {
  const h = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000));
  return h < 48 ? t.waitingH(h) : t.waitingD(Math.round(h / 24));
};

/** Leads: the shared list on desktop, cards on a phone. */
export function LeadsList() {
  const isMobile = useIsMobile();
  return isMobile ? <LeadsMobile /> : <LeadsTable />;
}

function LeadsTable() {
  const { can, user } = useSession();
  const [params, setParams] = useSearchParams();
  const boardView = params.get('view') === 'board';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const options = useLeadOptions().data;
  const customFields = useFields('lead');
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [importing, setImporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const leads = useQuery({
    queryKey: ['leads', 'table', q],
    queryFn: () => api<{ leads: LeadSummary[]; total: number }>(`/api/leads?pageSize=2000${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    placeholderData: keepPreviousData,
  });
  const rows = leads.data?.leads ?? [];
  const opts = (list?: Array<{ key: string; label: string }>) => (list ?? []).map((o) => ({ value: o.label, label: o.label }));
  // Open means the same here as on the server and the phone list: not converted, not unqualified, not parked ("Not now").
  const openStatuses = (options?.statuses ?? []).filter((x) => !CLOSED.includes(x.key)).map((x) => x.label);
  const bulk = async (list: LeadSummary[], action: string, value: string | null) => {
    await api('/api/leads/bulk', { method: 'POST', json: { ids: list.map((x) => x.id), action, value } });
    await queryClient.invalidateQueries({ queryKey: ['leads'] });
  };
  return (
    <>
      <PageHeader
        crumbs={[{ label: t.crumbs }]}
        title={l.title}
        actions={
          <span className="quick-actions">
            {/* HubSpot's table / board switch (LDC-009). */}
            <span className="seg" role="group" aria-label={labels.leadBoard.board}>
              <button type="button" className={boardView ? undefined : 'is-on'} aria-pressed={!boardView} onClick={() => setParams((p) => { p.delete('view'); return p; }, { replace: true })}>
                <ListBulletedIcon label="" size="small" color="currentColor" />
                {labels.leadBoard.list}
              </button>
              <button type="button" className={boardView ? 'is-on' : undefined} aria-pressed={boardView} onClick={() => setParams((p) => { p.set('view', 'board'); return p; }, { replace: true })}>
                <BoardIcon label="" size="small" color="currentColor" />
                {labels.leadBoard.board}
              </button>
            </span>
            {can('leads.create') && (
              <Button appearance="primary" iconBefore={AddIcon} onClick={() => setParams((p) => { p.set('create', '1'); return p; }, { replace: true })}>
                {l.add}
              </Button>
            )}
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreVerticalIcon} label={labels.invoices.more} />}
            >
              <DropdownItemGroup>
                {can('leads.create') && can('data.import') && <DropdownItem onClick={() => setImporting(true)}>{labels.leadBoard.importLeads}</DropdownItem>}
                <DropdownItem onClick={() => navigate('/app/contacts/duplicates')}>{labels.leadBoard.duplicates}</DropdownItem>
                {can('leads.delete') && <DropdownItem onClick={() => setRestoring(true)}>{labels.recordHistory.restoreDeleted}</DropdownItem>}
              </DropdownItemGroup>
            </DropdownMenu>
          </span>
        }
      />
      <div className="list-panel">
        <ErrorNotice error={leads.error} />
        {leads.isPending && !leads.data ? (
          <Loading />
        ) : boardView ? (
          <>
            <div className="toolbar-search lb-search">
              <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
            </div>
            <LeadsBoard rows={rows} options={options} />
          </>
        ) : (
          <DataTable
            id="leads"
            noun={(n) => (n === 1 ? '1 lead' : `${n} leads`)}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => `/app/leads/${x.id}`}
            exportName="leads"
            search={{ value: search, onChange: setSearch, placeholder: t.search }}
            empty={q ? <p className="muted">{l.noMatch}</p> : <EmptyState header={l.empty} description={l.emptyBody} primaryAction={can('leads.create') ? <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>{l.add}</Button> : undefined} secondaryAction={can('settings.workspace') ? <Button onClick={() => navigate('/app/settings/lead-sources')}>{labels.emptyFlow.connectSource}</Button> : undefined} />}
            defaultView="open"
            views={[
              { key: 'open', label: t.viewOpen, state: { filters: [{ col: 'status', op: 'in', value: openStatuses.join('|') }] } },
              { key: 'mine', label: t.viewMine, state: { filters: [{ col: 'status', op: 'in', value: openStatuses.join('|') }, { col: 'owner', op: 'in', value: user?.name ?? '' }] } },
              { key: 'new', label: t.viewNew, state: { filters: [{ col: 'status', op: 'in', value: labelOf(options?.statuses, 'new') }] } },
              { key: 'overdue', label: t.viewOverdue, state: { filters: [{ col: 'followState', op: 'in', value: t.follow.overdue! }] } },
              { key: 'hot', label: t.viewHot, state: { filters: [{ col: 'priority', op: 'in', value: labelOf(options?.priorities, 'hot') }] } },
            ]}
            quick={['owner', 'created', 'status', 'followState', 'source', 'priority']}
            defaultSort={{ key: 'followUp', dir: 1 }}
            columns={[
              { key: 'name', label: t.col.name!, fixed: true, value: (x) => x.name, render: (x) => <LeadCell col="name" lead={x} options={options} /> },
              { key: 'requirement', label: t.col.requirement!, value: (x) => labelOf(options?.services, x.service), filter: opts(options?.services), render: (x) => <LeadCell col="requirement" lead={x} options={options} /> },
              { key: 'status', label: t.col.status!, value: (x) => labelOf(options?.statuses, x.status), sortBy: (x) => (options?.statuses ?? []).findIndex((o) => o.key === x.status), filter: opts(options?.statuses), render: (x) => <LeadCell col="status" lead={x} options={options} /> },
              // Sorted so that open leads with nothing planned come first, then the most overdue, then the soonest.
              { key: 'followUp', label: t.col.followUp!, value: (x) => x.nextFollowUpAt, sortBy: (x) => { const st = followState(x); return st === 'closed' ? Number.MAX_SAFE_INTEGER : st === 'none' ? 0 : new Date(x.nextFollowUpAt!).getTime(); }, filter: 'date', render: (x) => <LeadCell col="followUp" lead={x} options={options} /> },
              { key: 'owner', label: t.col.owner!, value: (x) => x.ownerName, filter: 'people', render: (x) => <LeadCell col="owner" lead={x} options={options} /> },
              { key: 'source', label: t.col.source!, value: (x) => labelOf(options?.sources, x.source), filter: opts(options?.sources), render: (x) => <LeadCell col="source" lead={x} options={options} /> },
              { key: 'created', label: t.col.created!, value: (x) => x.createdAt, filter: 'date', render: (x) => <LeadCell col="created" lead={x} options={options} /> },
              // Folded into other columns by default; still there to add, sort and filter by.
              { key: 'phone', label: t.col.phone!, value: (x) => x.phone, hidden: true, render: (x) => <LeadCell col="phone" lead={x} options={options} /> },
              { key: 'city', label: t.col.city!, hidden: true, value: (x) => [x.locality, x.city].filter(Boolean).join(', '), render: (x) => <LeadCell col="city" lead={x} options={options} /> },
              { key: 'budget', label: t.col.budget!, hidden: true, value: (x) => labelOf(options?.budgets, x.budget), sortBy: (x) => (x.budget ? (options?.budgets ?? []).findIndex((o) => o.key === x.budget) : null), filter: opts(options?.budgets), render: (x) => <LeadCell col="budget" lead={x} options={options} /> },
              { key: 'priority', label: t.col.priority!, hidden: true, value: (x) => labelOf(options?.priorities, x.priority), filter: opts(options?.priorities), render: (x) => <LeadCell col="priority" lead={x} options={options} /> },
              { key: 'followState', label: t.follow.label!, hidden: true, value: (x) => t.follow[followState(x)]!, filter: (['none', 'overdue', 'today', 'later'] as const).map((k) => ({ value: t.follow[k]!, label: t.follow[k]! })), render: (x) => <>{t.follow[followState(x)]}</> },
              // The firm's own fields as optional columns (Settings > Fields).
              ...fieldColumns(customFields, members),
            ]}
            rowActions={(x) => (
              <span className="quick-actions">
                {!x.phone && x.email && <LinkIconButton spacing="compact" href={`mailto:${x.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${x.name}`} />}
                {x.phone && <LinkIconButton spacing="compact" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${l.call} ${x.name}`} />}
                {x.phone && <LinkIconButton spacing="compact" href={whatsappUrl(x.phone)} target="_blank" icon={WhatsappIcon} label={`${l.whatsapp} ${x.name}`} />}
              </span>
            )}
            bulk={[
              ...(can('leads.edit')
                ? [
                    { label: t.bulkOwner, people: true, run: (list: LeadSummary[], v?: string) => bulk(list, 'owner', v ?? null) },
                    { label: t.bulkStatus, choices: (options?.statuses ?? []).filter((x) => x.key !== 'converted' && x.key !== 'unqualified').map((x) => ({ value: x.key, label: x.label })), run: (list: LeadSummary[], v?: string) => bulk(list, 'status', v ?? null) },
                    { label: t.bulkPriority, choices: (options?.priorities ?? []).map((x) => ({ value: x.key, label: x.label })), run: (list: LeadSummary[], v?: string) => bulk(list, 'priority', v ?? null) },
                  ]
                : []),
              ...(can('tasks.create') ? [{ label: labels.bulkTasks.action, run: () => undefined, dialog: (list: LeadSummary[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => ({ leadId: x.id }))} noun={labels.bulkTasks.leads} onClose={done} /> }] : []),
              ...(can('campaigns.create') ? [{ label: labels.campaigns.bulk, run: (list: LeadSummary[]) => void navigate('/app/campaigns/new', { state: { audience: { who: 'leads', leadIds: list.map((x) => x.id) } } }) }] : []),
              ...(can('leads.delete') ? [{ label: labels.common.archive, confirm: labels.leads.deleteTitle, run: (list: LeadSummary[]) => bulk(list, 'delete', null) }] : []),
            ]}
          />
        )}
      </div>
      {restoring && <RestoreRecordsPanel object="leads" onClose={() => setRestoring(false)} />}
      {importing && <ImportWizard object="leads" options={{ sources: options?.sources ?? [] }} onClose={() => setImporting(false)} />}
      {params.get('create') === '1' && <LeadCreatePanel onClose={() => setParams((p) => { p.delete('create'); return p; }, { replace: true })} />}
    </>
  );
}

/** Group leads under "Today", "Yesterday" or the date they came in. */
function groupByDay(rows: LeadSummary[]) {
  const key = (iso: string) => new Date(iso).toDateString();
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const name = (iso: string) => (key(iso) === today.toDateString() ? labels.phone.today : key(iso) === yesterday.toDateString() ? labels.phone.yesterday : formatDate(iso));
  const groups: Array<[string, LeadSummary[]]> = [];
  for (const r of rows) {
    const n = name(r.createdAt);
    const g = groups.find(([k]) => k === n);
    if (g) g[1].push(r);
    else groups.push([n, [r]]);
  }
  return groups;
}

/** A saved view as the phone list's address, or null when it filters in a way the phone list can't. */
function phoneQuery(view: SavedView, options: LeadOptions | undefined, members: Array<{ userId: string; name: string }>): string | null {
  const { filters, match } = decode(view.query);
  if (match === 'any' && filters.length > 1) return null;
  const lists: Record<string, Array<{ key: string; label: string }> | undefined> = { status: options?.statuses, source: options?.sources, priority: options?.priorities, requirement: options?.services };
  const q = new URLSearchParams();
  // The table shows every status until a view picks one; the phone list starts on open leads.
  if (!filters.some((f) => f.col === 'status')) q.set('status', 'all');
  for (const f of filters) {
    const param = f.col === 'requirement' ? 'service' : f.col;
    if (q.has(param)) return null;
    if (f.col === 'created' && f.op === 'lastDays') {
      const span = ({ 1: 'today', 7: '7d', 30: '30d', 90: '90d' } as Record<string, string>)[f.value];
      if (!span) return null;
      q.set(param, span);
      continue;
    }
    if (f.op !== 'in' && f.op !== 'is') return null;
    const value = f.col === 'owner' ? (f.value === 'me' || /^(team|under|branch):[^|]+$/.test(f.value) ? f.value : members.find((m) => m.name === f.value)?.userId) : lists[f.col]?.find((o) => o.label === f.value)?.key;
    if (!value) return null;
    q.set(param, value);
  }
  return q.toString();
}

function LeadsMobile() {
  const [params, setParams] = useSearchParams();
  const board = params.get('view') === 'board';
  const options = useLeadOptions().data;
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [city] = useState(params.get('city') ?? '');

  const page = Number(params.get('page') ?? 1) || 1;
  const pageSize = Number(params.get('size') ?? 25) || 25;
  const sort = params.get('sort') ?? 'newest';
  const status = params.get('status') ?? 'open';

  const set = (patch: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (!keepPage) next.delete('page');
    setParams(next, { replace: true });
  };

  // Search and city filter as you type, after a short pause.
  useEffect(() => {
    const id = setTimeout(() => {
      if (search.trim() !== (params.get('q') ?? '')) set({ q: search.trim() });
      if (city.trim() !== (params.get('city') ?? '')) set({ city: city.trim() });
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, city]);

  const apiQuery = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (k === 'status') {
      if (status !== 'all') apiQuery.set('status', status);
    } else if (v) apiQuery.set(k, v);
  }
  apiQuery.set('sort', sort);
  apiQuery.set('page', String(page));
  apiQuery.set('pageSize', String(board ? 500 : pageSize));
  const leads = useQuery({
    queryKey: ['leads', apiQuery.toString()],
    queryFn: () => api<{ leads: LeadSummary[]; total: number }>(`/api/leads?${apiQuery}`),
    placeholderData: keepPreviousData,
  });
  const views = useQuery({ queryKey: ['views', 'leads'], queryFn: () => api<{ views: SavedView[] }>('/api/views?module=leads') });

  const rows = leads.data?.leads ?? [];
  const total = leads.data?.total ?? 0;

  // Views: built-in ones plus saved ones. The current filters pick the matching view.
  const builtIn: Array<{ id: string; name: string; query: string }> = [
    { id: 'open', name: t.viewOpen, query: '' },
    { id: 'mine', name: t.viewMine, query: 'owner=me' },
    { id: 'new', name: t.viewNew, query: 'status=new' },
    { id: 'overdue', name: t.viewOverdue, query: 'followUp=overdue' },
    { id: 'hot', name: t.viewHot, query: 'priority=hot' },
    { id: 'all', name: t.viewAll, query: 'status=all' },
  ];
  const currentFilter = (() => {
    const q = new URLSearchParams();
    for (const k of FILTER_KEYS) if (params.get(k)) q.set(k, params.get(k) as string);
    return q.toString();
  })();
  // Saved and shared views, as far as the phone's filters can say the same thing.
  const members = usePeople().members;
  const allViews = [...builtIn, ...(views.data?.views ?? []).flatMap((v) => {
    const query = phoneQuery(v, options, members);
    return query === null ? [] : [{ id: v.id, name: v.name, query }];
  })];
  const activeView = allViews.find((v) => new URLSearchParams(v.query).toString() === currentFilter);

  const opt = (list: Array<{ key: string; label: string }> | undefined, what: string) => [{ value: '', label: t.any(what) }, ...(list ?? []).map((o) => ({ value: o.key, label: o.label }))];
  const statusOptions = [
    { value: 'open', label: l.openLeads },
    { value: 'all', label: l.allLeads },
    ...(options?.statuses ?? []).map((s) => ({ value: s.key, label: s.label })),
  ];
  const ownerText = usePeopleText();
  const ownerOptions = [{ value: '', label: t.any(t.owner) }, { value: 'me', label: l.me }, { value: 'unassigned', label: l.unassigned }];
  const followOptions = [{ value: '', label: t.any(t.followUp) }, { value: 'overdue', label: l.overdue }, { value: 'today', label: l.dueToday }, { value: 'none', label: l.noFollowUp }];
  const createdOptions = [{ value: '', label: t.any(t.created) }, ...Object.entries(t.createdOptions).map(([value, label]) => ({ value, label }))];
  const chips: Array<[string, Array<{ value: string; label: string }>, string]> = [
    ['status', statusOptions, t.status],
    ['source', opt(options?.sources, t.source), t.source],
    ['owner', ownerOptions, t.owner],
    ['priority', opt(options?.priorities, t.priority), t.priority],
    ['followUp', followOptions, t.followUp],
    ['service', opt(options?.services, t.requirement), t.requirement],
    ['created', createdOptions, t.created],
  ];
  const anyFilter = FILTER_KEYS.some((k) => params.get(k));


  const [sheet, setSheet] = useState(false);
  const [sortSheet, setSortSheet] = useState(false);
  const [viewSheet, setViewSheet] = useState(false);
  const [laneSheet, setLaneSheet] = useState(false);
  // The board on a phone shows one status at a time, picked from a list.
  const [lane, setLane] = useState('new');
  const sortLabels: Record<string, string> = { newest: l.sortNewest, oldest: l.sortOldest, follow_up: l.sortFollowUp, updated: l.sortUpdated };
  // Each view's count, fetched when the picker opens.
  const viewCounts = useQueries({
    queries: allViews.map((v) => {
      const q = new URLSearchParams(v.query);
      if (!q.get('status')) q.set('status', 'open');
      if (q.get('status') === 'all') q.delete('status');
      q.set('pageSize', '1');
      return { queryKey: ['leads', 'count', q.toString()], queryFn: () => api<{ total: number }>(`/api/leads?${q}`), enabled: viewSheet, staleTime: 30_000 };
    }),
  });
  const activeChips = chips
    .filter(([k]) => k !== 'status' || status !== 'open')
    .filter(([k]) => params.get(k))
    .map(([k, opts, lbl]) => ({ key: k, label: `${lbl}: ${opts.find((o) => o.value === params.get(k))?.label ?? (k === 'owner' ? ownerText(params.get(k)!) : params.get(k))}`, onRemove: () => set({ [k]: null }) }));
  return (
    <div className="ph-page">
      <div className="hstack">
        <h1 className="page-title">{l.title}</h1>
        <span className="fill" />
        <span className="seg ph-seg" role="group" aria-label={labels.leadBoard.board}>
          <button type="button" className={board ? undefined : 'is-on'} aria-pressed={!board} onClick={() => set({ view: null }, true)}>{t.listView}</button>
          <button type="button" className={board ? 'is-on' : undefined} aria-pressed={board} onClick={() => set({ view: 'board' }, true)}>{labels.leadBoard.board}</button>
        </span>
      </div>
      {/* One picker for the saved views: the six tabs ran off the right edge with no hint. */}
      <PhoneSearch value={search} onChange={setSearch} placeholder={t.search} filterCount={activeChips.length} onFilter={() => setSheet(true)}>
      {(icons) => (
      <div className="hstack ph-pickers">
        <button type="button" className="ph-picker" aria-haspopup="dialog" aria-label={`${t.view}: ${activeView?.name ?? t.customView}`} onClick={() => setViewSheet(true)}>
          <span className="t-title">{`${activeView?.name ?? t.customView} · ${total}`}</span>
          <ChevronDownIcon label="" size="small" color="currentColor" />
        </button>
        <button type="button" className="ph-picker" aria-haspopup="dialog" aria-label={`${labels.table.sort}: ${sortLabels[sort] ?? l.sortNewest}`} onClick={() => setSortSheet(true)}>
          {sortLabels[sort] ?? l.sortNewest}
          <ChevronDownIcon label="" size="small" color="currentColor" />
        </button>
        <span className="fill" />
        {icons}
      </div>
      )}
      </PhoneSearch>
      <ChipRow chips={activeChips} onClearAll={() => setParams(new URLSearchParams(), { replace: true })} />
      <ErrorNotice error={leads.error} />
      {leads.isPending && !leads.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        anyFilter ? (
          <EmptyState header={l.noMatch} description={l.noMatchBody} />
        ) : (
          <EmptyState header={l.empty} description={l.emptyBody} />
        )
      ) : (
        <>
          {board && (
            <button type="button" className="ph-picker" aria-haspopup="dialog" onClick={() => setLaneSheet(true)}>
              <span className="t-detail">{t.col.status}</span>
              <span className="fill t-title">{`${labelOf(options?.statuses, lane)} · ${rows.filter((x) => x.status === lane).length}`}</span>
              <ChevronDownIcon label="" size="small" color="currentColor" />
            </button>
          )}
          {board && (
            <ul className="card-list">
              {rows.filter((x) => x.status === lane).map((lead) => (
                <LeadCard key={lead.id} lead={lead} options={options} />
              ))}
              {rows.filter((x) => x.status === lane).length === 0 && <li className="t-detail ph-none">{labels.table.noneIn(labelOf(options?.statuses, lane))}</li>}
            </ul>
          )}
          {!board &&
            groupByDay(rows).map(([day, list]) => (
            <section key={day} className="ph-daygroup">
              <h2 className="ph-dayhead">{day}</h2>
              <ul className="card-list">
                {list.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} options={options} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      {rows.length < total && (
        <button type="button" className="ph-more" onClick={() => set({ size: String(pageSize + 25) }, true)}>
          {l.loadMore}
        </button>
      )}
      <BottomSheet open={sheet} title={labels.phone.filters} onClose={() => setSheet(false)} onClear={() => setParams(new URLSearchParams(), { replace: true })}>
        {chips.map(([k, opts, lbl]) =>
          k === 'owner' ? (
            <PeopleChoices key={k} title={lbl} teams extra={mineOrNone} value={params.get(k)} onChange={(v) => set({ [k]: v })} />
          ) : (
            <SheetChoices key={k} title={lbl} options={opts.filter((o) => o.value !== '')} value={params.get(k) ? [params.get(k)!] : []} onChange={(v) => set({ [k]: v[0] ?? null })} />
          ),
        )}
        <SheetChoices
          title={labels.phone.sort}
          options={[
            { value: 'newest', label: l.sortNewest },
            { value: 'oldest', label: l.sortOldest },
            { value: 'follow_up', label: l.sortFollowUp },
            { value: 'updated', label: l.sortUpdated },
          ]}
          value={[sort]}
          onChange={(v) => set({ sort: v[0] && v[0] !== 'newest' ? v[0] : null }, true)}
        />
      </BottomSheet>
      <BottomSheet open={sortSheet} title={labels.table.sort} footer="none" onClose={() => setSortSheet(false)}>
        <SheetChoices title={labels.phone.sort} options={Object.entries(sortLabels).map(([value, label]) => ({ value, label }))} value={[sort]} onChange={(v) => { set({ sort: v[0] && v[0] !== 'newest' ? v[0] : null }, true); setSortSheet(false); }} />
      </BottomSheet>
      <BottomSheet open={viewSheet} title={t.views} footer="none" onClose={() => setViewSheet(false)}>
        <ul className="home-list">
          {allViews.map((v, i) => (
            <li key={v.id}>
              <button
                type="button"
                className={activeView?.id === v.id ? 'ph-row is-on' : 'ph-row'}
                onClick={() => {
                  setSearch('');
                  const next = new URLSearchParams(v.query);
                  if (board) next.set('view', 'board');
                  setParams(next, { replace: true });
                  setViewSheet(false);
                }}
              >
                <span className="fill">{v.name}</span>
                <span className={viewCounts[i]?.data?.total ? 'tab-n' : 'tab-n is-zero'}>{viewCounts[i]?.data?.total ?? ''}</span>
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
      <BottomSheet open={laneSheet} title={t.col.status!} footer="none" onClose={() => setLaneSheet(false)}>
        <ul className="home-list">
          {(options?.statuses ?? []).map((st) => (
            <li key={st.key}>
              <button type="button" className={lane === st.key ? 'ph-row is-on' : 'ph-row'} onClick={() => { setLane(st.key); setLaneSheet(false); }}>
                <span className="fill">{st.label}</span>
                <span className="tab-n is-zero">{rows.filter((x) => x.status === st.key).length}</span>
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </div>
  );
}

function LeadCell({ col, lead, options }: { col: Col; lead: LeadSummary; options?: LeadOptions }) {
  switch (col) {
    case 'name':
      return (
        <span className="lead-name">
          <span className="lead-name-row">
            <Link to={`/app/leads/${lead.id}`} className="cell-main" onClick={(e) => e.stopPropagation()}>
              {lead.name}
            </Link>
            {lead.priority === 'hot' && <span className="pill pill-late pill-sm">{labelOf(options?.priorities, 'hot')}</span>}
          </span>
          <span className="cell-sub">{[leadNumber(lead.number), formatPhone(lead.phone) || lead.email].filter(Boolean).join(' · ')}</span>
        </span>
      );
    case 'phone':
      return <>{formatPhone(lead.phone) || '—'}</>;
    case 'source':
      return <>{labelOf(options?.sources, lead.source)}</>;
    case 'requirement': {
      // What the client asked for, where, and the budget, in one place (they were three columns that ran off the screen).
      const what = [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ');
      const where = lead.locality ?? lead.city;
      const budget = labelOf(options?.budgets, lead.budget);
      return what ? (
        <span className="lead-want">
          <span>{[what, where].filter(Boolean).join(', ')}</span>
          {budget && <span className="cell-sub">{budget}</span>}
        </span>
      ) : (
        <span className="cell-sub">{[t.notFilled, where, budget].filter(Boolean).join(' · ')}</span>
      );
    }
    case 'city':
      return <>{[lead.locality, lead.city].filter(Boolean).join(', ') || '—'}</>;
    case 'budget':
      return <>{labelOf(options?.budgets, lead.budget) || '—'}</>;
    case 'status':
      return (
        <span className="lozenge-row">
          <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
          {lead.responseLate && <Lozenge appearance="removed">{labels.leads.late}</Lozenge>}
        </span>
      );
    case 'priority':
      return <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>;
    case 'owner':
      return lead.ownerName ? <Initials name={lead.ownerName} small /> : <span className="cell-sub">{labels.leads.unassigned}</span>;
    case 'followUp': {
      const st = followState(lead);
      if (st === 'closed') return <span className="cell-sub">{lead.status === 'not_now' ? t.follow.paused : '—'}</span>;
      if (st === 'none') return <span className="pill pill-late">{`${t.follow.none} · ${waited(lead.createdAt)}`}</span>;
      return <span className={st === 'overdue' ? 'pill pill-late' : st === 'today' ? 'pill pill-due' : 'pill'}>{formatDateTime(lead.nextFollowUpAt!)}</span>;
    }
    case 'created':
      return <span className="cell-sub">{formatDate(lead.createdAt)}</span>;
  }
}

function LeadCard({ lead, options }: { lead: LeadSummary; options?: LeadOptions }) {
  const navigate = useNavigate();
  const place = [lead.locality, lead.city].filter(Boolean).join(', ');
  const st = followState(lead);
  const [menu, setMenu] = useState(false);
  return (
    <li className="card lead-card2">
      <div className="hstack">
        <Link to={`/app/leads/${lead.id}`} className="lk lead-card2-name">{lead.name}</Link>
        <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
        {lead.priority === 'hot' && <span className="pill pill-late">{labelOf(options?.priorities, 'hot')}</span>}
      </div>
      <p className="item-detail">{[formatPhone(lead.phone) || lead.email, place, labelOf(options?.sources, lead.source)].filter(Boolean).join(' · ')}</p>
      {st !== 'closed' && (
        <p className="item-detail lead-card2-follow">
          {`${t.col.followUp}: `}
          <span className={st === 'none' || st === 'overdue' ? 't-late' : st === 'today' ? 't-due' : 't-title lead-card2-when'}>{st === 'none' ? t.follow.none : formatDateTime(lead.nextFollowUpAt!)}</span>
        </p>
      )}
      <div className="lead-card2-acts">
        {lead.phone ? (
          <>
            <LinkIconButton appearance="subtle" href={`tel:${lead.phone}`} icon={PhoneIcon} label={`${l.call} ${lead.name}`} isTooltipDisabled />
            <LinkIconButton appearance="subtle" href={whatsappUrl(lead.phone)} target="_blank" icon={WhatsappIcon} label={`${l.whatsapp} ${lead.name}`} isTooltipDisabled />
          </>
        ) : (
          <LinkIconButton appearance="subtle" href={`mailto:${lead.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${lead.name}`} isTooltipDisabled />
        )}
        <IconButton appearance="subtle" icon={ShowMoreHorizontalIcon} label={labels.invoices.more} isTooltipDisabled onClick={() => setMenu(true)} />
      </div>
      {/* What used to hide behind a swipe nobody found. */}
      <BottomSheet open={menu} title={lead.name} footer="none" onClose={() => setMenu(false)}>
        <ul className="home-list">
          <li><button type="button" className="ph-row" onClick={() => navigate(`/app/leads/${lead.id}?log=note`)}><EditIcon label="" />{labels.swipe.logCall}</button></li>
          <li><button type="button" className="ph-row" onClick={() => navigate(`/app/leads/${lead.id}?log=task`)}><TaskIcon label="" />{labels.swipe.task}</button></li>
          <li><button type="button" className="ph-row" onClick={() => navigate(`/app/leads/${lead.id}`)}>{labels.home.t.open}</button></li>
        </ul>
      </BottomSheet>
    </li>
  );
}


