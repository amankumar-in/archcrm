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
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { DataTable } from '../../components/DataTable';
import PhoneIcon from '@atlaskit/icon/core/phone';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { SelectField } from '../../components/fields';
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
import { useIsMobile } from '../../shell/use-is-mobile';

const l = labels.leads;
const t = labels.leadsList;
type Col = 'name' | 'phone' | 'source' | 'requirement' | 'city' | 'budget' | 'status' | 'priority' | 'owner' | 'followUp' | 'created';
const FILTER_KEYS = ['q', 'status', 'source', 'owner', 'city', 'priority', 'followUp', 'created', 'service'] as const;


interface SavedView {
  id: string;
  name: string;
  query: string;
  shared: boolean;
  mine: boolean;
}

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
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [importing, setImporting] = useState(false);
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
        description={leads.data ? labels.leadBoard.count(leads.data.total ?? rows.length) : undefined}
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
              { key: 'budget', label: t.col.budget!, value: (x) => labelOf(options?.budgets, x.budget), filter: opts(options?.budgets), render: (x) => <LeadCell col="budget" lead={x} options={options} /> },
              { key: 'status', label: t.col.status!, value: (x) => labelOf(options?.statuses, x.status), filter: opts(options?.statuses), render: (x) => <LeadCell col="status" lead={x} options={options} /> },
              { key: 'priority', label: t.col.priority!, value: (x) => labelOf(options?.priorities, x.priority), filter: opts(options?.priorities), render: (x) => <LeadCell col="priority" lead={x} options={options} /> },
              { key: 'owner', label: t.col.owner!, value: (x) => x.ownerName, filter: members.map((m) => ({ value: m.name, label: m.name })), render: (x) => <LeadCell col="owner" lead={x} options={options} /> },
              { key: 'followUp', label: t.col.followUp!, value: (x) => x.nextFollowUpAt, filter: 'date', render: (x) => <LeadCell col="followUp" lead={x} options={options} /> },
              { key: 'created', label: t.col.created!, value: (x) => x.createdAt, filter: 'date', render: (x) => <LeadCell col="created" lead={x} options={options} /> },
            ]}
            rowActions={(x) => (
              <span className="quick-actions">
                <LinkIconButton spacing="compact" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${l.call} ${x.name}`} appearance="subtle" />
                <LinkIconButton spacing="compact" href={whatsappUrl(x.phone)} target="_blank" icon={CommentIcon} label={`${l.whatsapp} ${x.name}`} appearance="subtle" />
              </span>
            )}
            bulk={[
              ...(can('leads.edit')
                ? [
                    { label: t.bulkOwner, choices: members.map((m) => ({ value: m.userId, label: m.name })), run: (list: LeadSummary[], v?: string) => bulk(list, 'owner', v ?? null) },
                    { label: t.bulkStatus, choices: (options?.statuses ?? []).filter((x) => x.key !== 'converted' && x.key !== 'unqualified').map((x) => ({ value: x.key, label: x.label })), run: (list: LeadSummary[], v?: string) => bulk(list, 'status', v ?? null) },
                    { label: t.bulkPriority, choices: (options?.priorities ?? []).map((x) => ({ value: x.key, label: x.label })), run: (list: LeadSummary[], v?: string) => bulk(list, 'priority', v ?? null) },
                  ]
                : []),
              ...(can('tasks.create') ? [{ label: labels.bulkTasks.action, run: () => undefined, dialog: (list: LeadSummary[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => ({ leadId: x.id }))} noun={labels.bulkTasks.leads} onClose={done} /> }] : []),
              ...(can('leads.delete') ? [{ label: labels.common.archive, confirm: labels.leads.deleteTitle, run: (list: LeadSummary[]) => bulk(list, 'delete', null) }] : []),
            ]}
          />
        )}
      </div>
      {importing && <ImportModal options={options} onClose={() => setImporting(false)} />}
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

function LeadsMobile() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const options = useLeadOptions().data;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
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
  const allViews = [...builtIn, ...(views.data?.views ?? [])];
  const activeView = allViews.find((v) => new URLSearchParams(v.query).toString() === currentFilter);

  const opt = (list: Array<{ key: string; label: string }> | undefined, what: string) => [{ value: '', label: t.any(what) }, ...(list ?? []).map((o) => ({ value: o.key, label: o.label }))];
  const statusOptions = [
    { value: 'open', label: l.openLeads },
    { value: 'all', label: l.allLeads },
    ...(options?.statuses ?? []).map((s) => ({ value: s.key, label: s.label })),
  ];
  const ownerOptions = [{ value: '', label: t.any(t.owner) }, { value: 'me', label: l.me }, { value: 'unassigned', label: l.unassigned }, ...members.map((m) => ({ value: m.userId, label: m.name }))];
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
    .map(([k, opts, lbl]) => ({ key: k, label: `${lbl}: ${opts.find((o) => o.value === params.get(k))?.label ?? params.get(k)}`, onRemove: () => set({ [k]: null }) }));
  return (
    <div className="ph-page">
      <div className="ph-titlebar">
        <h1 className="ph-title">{l.title}</h1>
        <span className="muted">{total ? t.countShort(total) : ''}</span>
      </div>
      <div className="ph-chips ph-scopes" role="tablist" aria-label={t.views}>
        {builtIn.map((v) => (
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
        {chips.map(([k, opts, lbl]) => (
          <SheetChoices key={k} title={lbl} options={opts.filter((o) => o.value !== '')} value={params.get(k) ? [params.get(k)!] : []} onChange={(v) => set({ [k]: v[0] ?? null })} />
        ))}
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
          <span className="cell-sub">{[leadNumber(lead.number), formatPhone(lead.phone)].join(' · ')}</span>
        </span>
      );
    case 'phone':
      return <>{formatPhone(lead.phone)}</>;
    case 'source':
      return <>{labelOf(options?.sources, lead.source)}</>;
    case 'requirement':
      return <>{[labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ') || '—'}</>;
    case 'city':
      return <>{[lead.locality, lead.city].filter(Boolean).join(', ') || '—'}</>;
    case 'budget':
      return <>{labelOf(options?.budgets, lead.budget) || '—'}</>;
    case 'status':
      return <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>;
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
  const place = [lead.locality, lead.city].filter(Boolean).join(', ');
  return (
    <li className="lead-card-item">
      <Link to={`/app/leads/${lead.id}`} className="lead-card">
        <span className="lead-card-top">
          <span className="lead-card-name">{lead.name}</span>
          <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
        </span>
        <span className="lead-card-sub">{[formatPhone(lead.phone), place].filter(Boolean).join(' · ')}</span>
        <span className="lead-card-meta">
          <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
          <span>{labelOf(options?.sources, lead.source)}</span>
          {lead.nextFollowUpAt && <span className={isOverdue(lead.nextFollowUpAt) ? 'text-danger' : undefined}>{formatDateTime(lead.nextFollowUpAt)}</span>}
        </span>
      </Link>
      <span className="lead-card-actions">
        <LinkIconButton href={`tel:${lead.phone}`} icon={PhoneIcon} label={`${l.call} ${lead.name}`} appearance="subtle" />
        <LinkIconButton href={whatsappUrl(lead.phone)} target="_blank" icon={CommentIcon} label={`${l.whatsapp} ${lead.name}`} appearance="subtle" />
      </span>
    </li>
  );
}


/** Parse CSV text (quotes, commas and new lines inside quotes). */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim())) out.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) out.push(row);
  return out;
}

const FIELD_GUESS: Record<string, RegExp> = {
  name: /^(full\s*)?name|client|customer|contact\s*name/i,
  phone: /phone|mobile|contact\s*(no|number)|whatsapp/i,
  email: /e-?mail/i,
  city: /^city|town/i,
  locality: /area|locality|location|address/i,
  source: /source|channel|platform/i,
  service: /requirement|service|scope|project\s*type|interest/i,
  budget: /budget/i,
  requirements: /note|remark|comment|message|description/i,
};

function ImportModal({ options, onClose }: { options?: LeadOptions; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const input = useRef<HTMLInputElement>(null);
  const [table, setTable] = useState<string[][] | null>(null);
  const [map, setMap] = useState<Record<number, string>>({});
  const [source, setSource] = useState('other');
  const [owner, setOwner] = useState<string | null>(user?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; duplicates: number; errors: Array<{ row: number; message: string }> } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const head = table?.[0] ?? [];
  const body = table?.slice(1) ?? [];
  const fieldOptions = [{ key: '', label: t.importIgnore }, ...Object.entries(t.fields).map(([key, label]) => ({ key, label }))];
  const mapped = Object.values(map);
  const ready = mapped.includes('name') && mapped.includes('phone');
  return (
    <ModalDialog onClose={onClose} width="large" shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{t.importTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {result ? (
            <>
              <SectionMessage appearance="success">
                <p>{t.importResult(result.created, result.duplicates)}</p>
              </SectionMessage>
              {result.errors.length > 0 && (
                <SectionMessage appearance="warning" title={t.importErrors}>
                  <ul className="plain-list">
                    {result.errors.slice(0, 20).map((e) => (
                      <li key={e.row}>{t.importRow(e.row, e.message)}</li>
                    ))}
                  </ul>
                </SectionMessage>
              )}
            </>
          ) : !table ? (
            <>
              <p>{t.importStep1}</p>
              <input
                ref={input}
                type="file"
                accept=".csv,text/csv"
                className="visually-hidden"
                onChange={async (e) => {
                  const f = e.currentTarget.files?.[0];
                  if (!f) return;
                  const rows = parseCsv(await f.text());
                  setTable(rows);
                  const guess: Record<number, string> = {};
                  const used = new Set<string>();
                  (rows[0] ?? []).forEach((h, i) => {
                    const hit = Object.entries(FIELD_GUESS).find(([field, re]) => !used.has(field) && re.test(h.trim()));
                    if (hit) {
                      guess[i] = hit[0];
                      used.add(hit[0]);
                    }
                  });
                  setMap(guess);
                }}
              />
              <div>
                <Button onClick={() => input.current?.click()}>{t.chooseFile}</Button>
              </div>
            </>
          ) : (
            <>
              <h3 className="panel-title">{t.importMap}</h3>
              <div className="import-map">
                {head.map((h, i) => (
                  <SelectField key={`${h}-${i}`} id={`map-${i}`} label={h || `#${i + 1}`} options={fieldOptions} value={map[i] ?? ''} onChange={(v) => setMap((m) => ({ ...m, [i]: v ?? '' }))} />
                ))}
              </div>
              <p className="muted">{t.importPreview(body.length)}</p>
              <div className="table-wrap">
                <table className="dtable">
                  <thead>
                    <tr>
                      {head.map((h, i) => (
                        <th key={i}>{map[i] ? t.fields[map[i]!] : h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {body.slice(0, 5).map((r, ri) => (
                      <tr key={ri}>
                        {head.map((_, i) => (
                          <td key={i}>{r[i] ?? ''}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="form-grid">
                <SelectField id="imp-source" label={t.importDefaultSource} options={options?.sources ?? []} value={source} onChange={(v) => setSource(v ?? 'other')} />
                <SelectField id="imp-owner" label={t.importOwner} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={owner} onChange={setOwner} />
              </div>
              {!ready && <p className="text-danger">{t.importNeed}</p>}
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{result ? labels.common.close : labels.common.cancel}</Button>
        {table && !result && (
          <Button
            appearance="primary"
            isDisabled={!ready}
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const rows = body.map((r) => Object.fromEntries(Object.entries(map).filter(([, f]) => f).map(([i, f]) => [f, r[Number(i)] ?? ''])));
                const res = await api<{ created: number; duplicates: number; errors: Array<{ row: number; message: string }> }>('/api/leads/import', { method: 'POST', json: { rows, source, ownerId: owner } });
                setResult(res);
                await queryClient.invalidateQueries({ queryKey: ['leads'] });
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.importRun(body.length)}
          </Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}
