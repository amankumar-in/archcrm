import { fieldColumns, useFields } from '../../lib/fields';
import { PeopleChoices, mineOrNone, usePeopleText } from '../../components/People';
import { BottomSheet, ChipRow, Fab, PhoneSearchBar, SheetChoices } from '../../components/Phone';
import Button, { IconButton, LinkIconButton } from '@atlaskit/button/new';
import { LeadsBoard } from './LeadsBoard';
import { LeadCreatePanel } from './LeadForm';
import BoardIcon from '@atlaskit/icon/core/board';
import ListBulletedIcon from '@atlaskit/icon/core/list-bulleted';
import ShowMoreVerticalIcon from '@atlaskit/icon/core/show-more-vertical';
import { Initials } from '../../components/Initials';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import AddIcon from '@atlaskit/icon/core/add';
import CommentIcon from '@atlaskit/icon/core/comment';
import EditIcon from '@atlaskit/icon/core/edit';
import TaskIcon from '@atlaskit/icon/core/task';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { ImportWizard } from '../../components/ImportWizard';
import { SwipeRow } from '../../components/SwipeRow';
import { RestoreRecordsPanel } from '../../components/RecordHistory';
import { DataTable, decode, type SavedView } from '../../components/DataTable';
import PhoneIcon from '@atlaskit/icon/core/phone';
import EmailIcon from '@atlaskit/icon/core/email';
import Lozenge from '../../components/Lozenge';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  isOverdue,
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


/** Leads: HubSpot's index layout on desktop (shared table), cards on a phone. */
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
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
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
  const openStatuses = (options?.statuses ?? []).filter((x) => x.key !== 'converted' && x.key !== 'unqualified').map((x) => x.label);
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
            {can('leads.create') && can('data.import') && <Button onClick={() => setImporting(true)}>{t.importLeads}</Button>}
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
              { key: 'mine', label: t.viewMine, state: { filters: [{ col: 'owner', op: 'in', value: user?.name ?? '' }] } },
              { key: 'new', label: t.viewNew, state: { filters: [{ col: 'status', op: 'in', value: labelOf(options?.statuses, 'new') }] } },
              { key: 'overdue', label: t.viewOverdue, state: { filters: [{ col: 'followUp', op: 'before', value: today }] } },
              { key: 'hot', label: t.viewHot, state: { filters: [{ col: 'priority', op: 'in', value: labelOf(options?.priorities, 'hot') }] } },
            ]}
            quick={['owner', 'created', 'status', 'source', 'priority']}
            columns={[
              { key: 'name', label: t.col.name!, fixed: true, value: (x) => x.name, render: (x) => <LeadCell col="name" lead={x} options={options} /> },
              { key: 'phone', label: t.col.phone!, value: (x) => x.phone, hidden: true, render: (x) => <LeadCell col="phone" lead={x} options={options} /> },
              { key: 'source', label: t.col.source!, value: (x) => labelOf(options?.sources, x.source), filter: opts(options?.sources), render: (x) => <LeadCell col="source" lead={x} options={options} /> },
              { key: 'requirement', label: t.col.requirement!, value: (x) => labelOf(options?.services, x.service), filter: opts(options?.services), render: (x) => <LeadCell col="requirement" lead={x} options={options} /> },
              { key: 'city', label: t.col.city!, value: (x) => [x.locality, x.city].filter(Boolean).join(', '), render: (x) => <LeadCell col="city" lead={x} options={options} /> },
              { key: 'budget', label: t.col.budget!, value: (x) => labelOf(options?.budgets, x.budget), sortBy: (x) => (x.budget ? (options?.budgets ?? []).findIndex((o) => o.key === x.budget) : null), filter: opts(options?.budgets), render: (x) => <LeadCell col="budget" lead={x} options={options} /> },
              { key: 'status', label: t.col.status!, value: (x) => labelOf(options?.statuses, x.status), sortBy: (x) => (options?.statuses ?? []).findIndex((o) => o.key === x.status), filter: opts(options?.statuses), render: (x) => <LeadCell col="status" lead={x} options={options} /> },
              { key: 'priority', label: t.col.priority!, value: (x) => labelOf(options?.priorities, x.priority), filter: opts(options?.priorities), render: (x) => <LeadCell col="priority" lead={x} options={options} /> },
              { key: 'owner', label: t.col.owner!, value: (x) => x.ownerName, filter: 'people', render: (x) => <LeadCell col="owner" lead={x} options={options} /> },
              { key: 'followUp', label: t.col.followUp!, value: (x) => x.nextFollowUpAt, filter: 'date', render: (x) => <LeadCell col="followUp" lead={x} options={options} /> },
              { key: 'created', label: t.col.created!, value: (x) => x.createdAt, filter: 'date', render: (x) => <LeadCell col="created" lead={x} options={options} /> },
              // The firm's own fields as optional columns (Settings > Fields).
              ...fieldColumns(customFields, members),
            ]}
            rowActions={(x) => (
              <span className="quick-actions">
                {!x.phone && x.email && <LinkIconButton spacing="compact" href={`mailto:${x.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${x.name}`} appearance="subtle" />}
                {x.phone && <LinkIconButton spacing="compact" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${l.call} ${x.name}`} appearance="subtle" />}
                {x.phone && <LinkIconButton spacing="compact" href={whatsappUrl(x.phone)} target="_blank" icon={CommentIcon} label={`${l.whatsapp} ${x.name}`} appearance="subtle" />}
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
  const { can } = useSession();
  const navigate = useNavigate();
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
  apiQuery.set('pageSize', String(pageSize));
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
  const activeChips = chips
    .filter(([k]) => k !== 'status' || status !== 'open')
    .filter(([k]) => params.get(k))
    .map(([k, opts, lbl]) => ({ key: k, label: `${lbl}: ${opts.find((o) => o.value === params.get(k))?.label ?? (k === 'owner' ? ownerText(params.get(k)!) : params.get(k))}`, onRemove: () => set({ [k]: null }) }));
  return (
    <div className="ph-page">
      <div className="ph-titlebar">
        <h1 className="ph-title">{l.title}</h1>
        <span className="muted">{total ? t.countShort(total) : ''}</span>
      </div>
      <div className="ph-chips ph-scopes" role="tablist" aria-label={t.views}>
        {allViews.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={activeView?.id === v.id}
            className={activeView?.id === v.id ? 'ph-choice is-on' : 'ph-choice'}
            onClick={() => {
              setSearch('');
              setParams(new URLSearchParams(v.query), { replace: true });
            }}
          >
            {v.name}
          </button>
        ))}
      </div>
      <PhoneSearchBar value={search} onChange={setSearch} placeholder={t.search} filterCount={activeChips.length} onFilter={() => setSheet(true)} />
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
          {/* HubSpot app: the result count and the sort, then cards grouped under date headings. */}
          <button type="button" className="ph-sortline" onClick={() => setSheet(true)}>
            {`${t.countShort(total)} · ${labels.phone.sortedBy(({ newest: l.sortNewest, oldest: l.sortOldest, follow_up: l.sortFollowUp, updated: l.sortUpdated } as Record<string, string>)[sort] ?? l.sortNewest)}`}
          </button>
          {groupByDay(rows).map(([day, list]) => (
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
      {can('leads.create') && <Fab label={l.add} onClick={() => navigate('/app/leads/new')} />}
    </div>
  );
}

function LeadCell({ col, lead, options }: { col: Col; lead: LeadSummary; options?: LeadOptions }) {
  switch (col) {
    case 'name':
      return (
        <span className="grow">
          <Link to={`/app/leads/${lead.id}`} className="cell-main" onClick={(e) => e.stopPropagation()}>
            {lead.name}
          </Link>
          <span className="cell-sub">{[leadNumber(lead.number), formatPhone(lead.phone) || lead.email].filter(Boolean).join(' · ')}</span>
        </span>
      );
    case 'phone':
      return <>{formatPhone(lead.phone) || '—'}</>;
    case 'source':
      return <>{labelOf(options?.sources, lead.source)}</>;
    case 'requirement':
      return <>{[labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ') || '—'}</>;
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
      return lead.ownerName ? (
        <span className="owner-cell">
          <Initials name={lead.ownerName} small title={false} />
          {lead.ownerName}
        </span>
      ) : (
        <span className="muted">—</span>
      );
    case 'followUp':
      return lead.nextFollowUpAt ? <span className={isOverdue(lead.nextFollowUpAt) ? 'text-danger' : undefined}>{formatDateTime(lead.nextFollowUpAt)}</span> : <span className="muted">—</span>;
    case 'created':
      return <>{formatDate(lead.createdAt)}</>;
  }
}

function LeadCard({ lead, options }: { lead: LeadSummary; options?: LeadOptions }) {
  const navigate = useNavigate();
  const place = [lead.locality, lead.city].filter(Boolean).join(', ');
  return (
    <SwipeRow
      className="lead-card-item"
      actions={[
        ...(lead.phone
          ? [
              { key: 'call', label: l.call, icon: PhoneIcon, href: `tel:${lead.phone}`, tone: 'success' as const },
              { key: 'wa', label: l.whatsapp, icon: CommentIcon, href: whatsappUrl(lead.phone), external: true, tone: 'success' as const },
            ]
          : [{ key: 'email', label: labels.leadRecord.email, icon: EmailIcon, href: `mailto:${lead.email}`, tone: 'success' as const }]),
        { key: 'log', label: labels.swipe.logCall, icon: EditIcon, onClick: () => navigate(`/app/leads/${lead.id}?log=call`), tone: 'brand' },
        { key: 'task', label: labels.swipe.task, icon: TaskIcon, onClick: () => navigate(`/app/leads/${lead.id}?log=task`), tone: 'neutral' },
      ]}
    >
      <Link to={`/app/leads/${lead.id}`} className="lead-card">
        <span className="lead-card-top">
          <span className="lead-card-name">{lead.name}</span>
          <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
        </span>
        <span className="lead-card-sub">{[formatPhone(lead.phone) || lead.email, place].filter(Boolean).join(' · ')}</span>
        <span className="lead-card-meta">
          <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
          <span>{labelOf(options?.sources, lead.source)}</span>
          {lead.nextFollowUpAt && <span className={isOverdue(lead.nextFollowUpAt) ? 'text-danger' : undefined}>{formatDateTime(lead.nextFollowUpAt)}</span>}
        </span>
      </Link>
      <span className="lead-card-actions">
        {lead.phone ? (
          <>
            <LinkIconButton href={`tel:${lead.phone}`} icon={PhoneIcon} label={`${l.call} ${lead.name}`} appearance="subtle" />
            <LinkIconButton href={whatsappUrl(lead.phone)} target="_blank" icon={CommentIcon} label={`${l.whatsapp} ${lead.name}`} appearance="subtle" />
          </>
        ) : (
          <LinkIconButton href={`mailto:${lead.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${lead.name}`} appearance="subtle" />
        )}
      </span>
    </SwipeRow>
  );
}


