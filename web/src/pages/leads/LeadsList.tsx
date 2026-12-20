import Button, { LinkIconButton } from '@atlaskit/button/new';
import { Initials } from '../../components/Initials';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItemCheckbox, DropdownItemCheckboxGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import AddIcon from '@atlaskit/icon/core/add';
import CommentIcon from '@atlaskit/icon/core/comment';
import { DataTable } from '../../components/DataTable';
import PhoneIcon from '@atlaskit/icon/core/phone';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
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
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };
const ALL_COLUMNS = ['name', 'phone', 'source', 'requirement', 'city', 'budget', 'status', 'priority', 'owner', 'followUp', 'created'] as const;
type Col = (typeof ALL_COLUMNS)[number];
const DEFAULT_COLUMNS: Col[] = ['name', 'source', 'requirement', 'city', 'budget', 'status', 'priority', 'owner', 'followUp', 'created'];
const COLUMNS_KEY = 'archcrm.leads.columns.v2';
const FILTER_KEYS = ['q', 'status', 'source', 'owner', 'city', 'priority', 'followUp', 'created', 'service'] as const;

function readColumns(): Col[] {
  try {
    const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? 'null') as Col[] | null;
    if (saved?.length) return saved.filter((c) => (ALL_COLUMNS as readonly string[]).includes(c));
  } catch {
    /* use the default */
  }
  return DEFAULT_COLUMNS;
}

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
        actions={
          <span className="quick-actions">
            {can('leads.create') && can('data.import') && <Button onClick={() => setImporting(true)}>{t.importLeads}</Button>}
            {can('leads.create') && (
              <Button appearance="primary" iconBefore={AddIcon} onClick={() => navigate('/app/leads/new')}>
                {l.add}
              </Button>
            )}
          </span>
        }
      />
      <div className="list-panel">
        <ErrorNotice error={leads.error} />
        {leads.isPending && !leads.data ? (
          <Loading />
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
              ...(can('leads.delete') ? [{ label: labels.common.archive, confirm: labels.leads.deleteTitle, run: (list: LeadSummary[]) => bulk(list, 'delete', null) }] : []),
            ]}
          />
        )}
      </div>
      {importing && <ImportModal options={options} onClose={() => setImporting(false)} />}
    </>
  );
}

function LeadsMobile() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const options = useLeadOptions().data;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [city, setCity] = useState(params.get('city') ?? '');
  const [columns, setColumns] = useState<Col[]>(readColumns);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savingView, setSavingView] = useState(false);
  const [importing, setImporting] = useState(false);
  const [moreFilters, setMoreFilters] = useState(['followUp', 'service', 'created', 'city'].some((k) => params.get(k)));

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
    setSelected(new Set());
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
  const filterQuery = apiQuery.toString();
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
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);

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
  const viewOptions = [
    ...builtIn.map((v) => ({ value: v.id, label: v.name })),
    ...(views.data?.views ?? []).map((v) => ({ value: v.id, label: v.shared ? `${v.name} (shared)` : v.name })),
  ];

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

  const bulk = async (action: string, value: string | null) => {
    setError(null);
    try {
      const res = await api<{ updated: number }>('/api/leads/bulk', { method: 'POST', json: { ids: [...selected], action, value } });
      setNotice(t.bulkDone(res.updated));
      setSelected(new Set());
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  const exportUrl = `${API_URL}/api/leads/export?${filterQuery}${filterQuery ? '&' : ''}ws=${activeWorkspace.get() ?? ''}`;
  const toggleColumn = (c: Col) => {
    const next = columns.includes(c) ? columns.filter((x) => x !== c) : ALL_COLUMNS.filter((x) => x === c || columns.includes(x));
    if (!next.includes('name')) next.unshift('name');
    setColumns(next);
    localStorage.setItem(COLUMNS_KEY, JSON.stringify(next));
  };
  // Every column sorts, ascending then descending then back to newest first (HubSpot index pages).
  const sortKeyOf: Record<Col, string> = { name: 'name', phone: 'phone', source: 'source', requirement: 'service', city: 'city', budget: 'budget', status: 'status', priority: 'priority', owner: 'owner', followUp: 'follow_up', created: 'created' };
  const sortDir = (c: Col): 'asc' | 'desc' | null => {
    if (c === 'name') return sort === 'name' ? 'asc' : sort === 'name_desc' ? 'desc' : null;
    if (c === 'created') return sort === 'oldest' ? 'asc' : sort === 'newest' ? 'desc' : null;
    const m = /^(.+)_(asc|desc)$/.exec(sort);
    return m && m[1] === sortKeyOf[c] ? (m[2] as 'asc' | 'desc') : c === 'followUp' && sort === 'follow_up' ? 'asc' : null;
  };
  const sortBy = (c: Col) => {
    const dir = sortDir(c);
    if (c === 'name') return set({ sort: dir === null ? 'name' : dir === 'asc' ? 'name_desc' : null }, true);
    if (c === 'created') return set({ sort: dir === 'desc' ? 'oldest' : null }, true);
    set({ sort: dir === null ? `${sortKeyOf[c]}_asc` : dir === 'asc' ? `${sortKeyOf[c]}_desc` : null }, true);
  };
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <>
      <PageHeader
        crumbs={[{ label: t.crumbs }]}
        title={l.title}
        actions={
          <span className="quick-actions">
            {can('leads.create') && can('data.import') && <Button onClick={() => setImporting(true)}>{t.importLeads}</Button>}
            {can('leads.create') && (
              <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>
                {l.add}
              </Button>
            )}
          </span>
        }
      />
      <div className="surface stack-sm">
        <div className="toolbar">
          <div className="toolbar-select toolbar-view">
            <Select
              aria-label={t.views}
              options={viewOptions}
              value={activeView ? viewOptions.find((o) => o.value === activeView.id) : null}
              placeholder={t.views}
              onChange={(o) => {
                const v = allViews.find((x) => x.id === o?.value);
                if (!v) return;
                const q = new URLSearchParams(v.query);
                setSearch(q.get('q') ?? '');
                setCity(q.get('city') ?? '');
                setParams(q, { replace: true });
                setSelected(new Set());
              }}
              {...sel}
            />
          </div>
          <div className="toolbar-search">
            <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          {!isMobile &&
            chips.slice(0, moreFilters ? chips.length : 3).map(([key, opts, label]) => {
              const value = key === 'status' ? status : (params.get(key) ?? '');
              const on = key === 'status' ? status !== 'open' : Boolean(value);
              return (
                <div key={key} className={`toolbar-select${on ? ' is-on' : ''}`}>
                  <Select aria-label={label} options={opts} value={opts.find((o) => o.value === value) ?? opts[0]} onChange={(o) => set({ [key]: o?.value === 'open' && key === 'status' ? null : (o?.value ?? null) })} isSearchable={opts.length > 8} {...sel} />
                </div>
              );
            })}
          {!isMobile && !moreFilters && (
            <Button onClick={() => setMoreFilters(true)}>
              {t.moreFilters}
            </Button>
          )}
          {!isMobile && moreFilters && (
            <div className={`toolbar-search toolbar-city${params.get('city') ? ' is-on' : ''}`}>
              <Textfield isCompact aria-label={t.city} placeholder={t.city} value={city} onChange={(e) => setCity(e.currentTarget.value)} />
            </div>
          )}
          {anyFilter && (
            <Button
              appearance="subtle"
              onClick={() => {
                setSearch('');
                setCity('');
                setParams(new URLSearchParams(), { replace: true });
              }}
            >
              {t.clear}
            </Button>
          )}
          <span className="spacer" />
          {!(activeView && 'mine' in activeView) && <Button onClick={() => setSavingView(true)}>{t.saveView}</Button>}
          {activeView && 'mine' in activeView && (activeView as SavedView).mine && (
            <Button
              appearance="subtle"
              onClick={async () => {
                await api(`/api/views/${activeView.id}`, { method: 'DELETE' });
                await queryClient.invalidateQueries({ queryKey: ['views', 'leads'] });
              }}
            >
              {t.deleteView}
            </Button>
          )}
          {!isMobile && (
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <Button {...props} ref={triggerRef}>
                  {t.columns}
                </Button>
              )}
            >
              <DropdownItemCheckboxGroup id="lead-columns">
                {ALL_COLUMNS.filter((c) => c !== 'name').map((c) => (
                  <DropdownItemCheckbox key={c} id={c} isSelected={columns.includes(c)} onClick={() => toggleColumn(c)}>
                    {t.col[c]}
                  </DropdownItemCheckbox>
                ))}
              </DropdownItemCheckboxGroup>
            </DropdownMenu>
          )}
          {can('data.export') && !isMobile && (
            <a className="btn-link" href={exportUrl}>
              {t.exportLeads}
            </a>
          )}
        </div>
        {selected.size > 0 && (
          <div className="bulkbar" role="region" aria-label={t.selected(selected.size)}>
            <strong>{t.selected(selected.size)}</strong>
            {can('leads.edit') && (
              <>
                <div className="toolbar-select">
                  <Select aria-label={t.bulkOwner} placeholder={t.bulkOwner} options={[{ value: '', label: t.unassign }, ...members.map((m) => ({ value: m.userId, label: m.name }))]} value={null} onChange={(o) => o && void bulk('owner', o.value || null)} {...sel} />
                </div>
                <div className="toolbar-select">
                  <Select
                    aria-label={t.bulkStatus}
                    placeholder={t.bulkStatus}
                    options={(options?.statuses ?? []).filter((s) => s.key !== 'unqualified' && s.key !== 'converted').map((s) => ({ value: s.key, label: s.label }))}
                    value={null}
                    onChange={(o) => o && void bulk('status', o.value)}
                    {...sel}
                  />
                </div>
                <div className="toolbar-select">
                  <Select aria-label={t.bulkPriority} placeholder={t.bulkPriority} options={(options?.priorities ?? []).map((s) => ({ value: s.key, label: s.label }))} value={null} onChange={(o) => o && void bulk('priority', o.value)} {...sel} />
                </div>
              </>
            )}
            {can('leads.delete') && (
              <Button appearance="subtle" onClick={() => setConfirmDelete(true)}>
                {t.bulkDelete}
              </Button>
            )}
            <span className="spacer" />
            <Button appearance="subtle" onClick={() => setSelected(new Set())}>{labels.common.cancel}</Button>
          </div>
        )}
        {notice && (
          <SectionMessage appearance="success">
            <p>{notice}</p>
          </SectionMessage>
        )}
        <ErrorNotice error={error ?? leads.error} />
        {leads.isPending ? (
          <Loading />
        ) : rows.length === 0 ? (
          anyFilter ? (
            <EmptyState header={l.noMatch} description={l.noMatchBody} />
          ) : (
            <EmptyState header={l.empty} description={l.emptyBody} primaryAction={can('leads.create') && <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>{l.add}</Button>} />
          )
        ) : isMobile ? (
          <ul className="card-list">
            {rows.map((lead) => (
              <LeadCard key={lead.id} lead={lead} options={options} />
            ))}
          </ul>
        ) : (
          <div className="table-wrap">
            <table className="dtable">
              <thead>
                <tr>
                  <th className="col-check">
                    <Checkbox
                      aria-label={t.selectAll}
                      isChecked={allOnPage}
                      isIndeterminate={!allOnPage && rows.some((r) => selected.has(r.id))}
                      onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.id)))}
                    />
                  </th>
                  {columns.map((c) => (
                    <th key={c} className={c === 'budget' ? 'r' : undefined}>
                      <button type="button" className="th-sort" onClick={() => sortBy(c)}>
                        {t.col[c]}
                        {sortDir(c) === 'asc' ? ' ↑' : sortDir(c) === 'desc' ? ' ↓' : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((lead) => (
                  <tr key={lead.id} className={`is-clickable${selected.has(lead.id) ? ' is-selected' : ''}`} onClick={() => navigate(`/app/leads/${lead.id}`)}>
                    <td className="col-check" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={t.selectRow(lead.name)}
                        isChecked={selected.has(lead.id)}
                        onChange={() =>
                          setSelected((s) => {
                            const next = new Set(s);
                            if (next.has(lead.id)) next.delete(lead.id);
                            else next.add(lead.id);
                            return next;
                          })
                        }
                      />
                    </td>
                    {columns.map((c) => (
                      <td key={c} className={c === 'budget' ? 'r' : undefined}>
                        <LeadCell col={c} lead={lead} options={options} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > 0 && (
          <div className="table-foot">
            <span>{t.pageInfo(from, to, total)}</span>
            <span className="quick-actions">
              <div className="toolbar-select toolbar-size">
                <Select
                  aria-label={t.perPage(pageSize)}
                  options={[25, 50, 100].map((n) => ({ value: String(n), label: t.perPage(n) }))}
                  value={{ value: String(pageSize), label: t.perPage(pageSize) }}
                  onChange={(o) => set({ size: o?.value === '25' ? null : (o?.value ?? null) })}
                  {...sel}
                />
              </div>
              <Button isDisabled={page <= 1} onClick={() => set({ page: page - 1 <= 1 ? null : String(page - 1) }, true)} aria-label={t.previous}>
                ‹
              </Button>
              <Button isDisabled={to >= total} onClick={() => set({ page: String(page + 1) }, true)} aria-label={t.next}>
                ›
              </Button>
            </span>
          </div>
        )}
      </div>
      {confirmDelete && (
        <ModalDialog onClose={() => setConfirmDelete(false)} width="small">
          <ModalHeader>
            <ModalTitle>{t.bulkDelete}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.bulkDeleteConfirm(selected.size)}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
            <Button
              appearance="danger"
              onClick={async () => {
                setConfirmDelete(false);
                await bulk('delete', null);
              }}
            >
              {t.bulkDelete}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {savingView && <SaveViewModal query={currentFilter} canShare={can('settings.workspace')} onClose={() => setSavingView(false)} />}
      {importing && <ImportModal options={options} onClose={() => setImporting(false)} />}
    </>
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

function SaveViewModal({ query, canShare, onClose }: { query: string; canShare: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.saveViewTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="view-name" label={t.viewName} required value={name} onChange={setName} />
          {canShare && <Checkbox label={t.shareView} isChecked={shared} onChange={(e) => setShared(e.currentTarget.checked)} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isDisabled={!name.trim()}
          onClick={async () => {
            try {
              await api('/api/views', { method: 'POST', json: { module: 'leads', name: name.trim(), query, shared } });
              await queryClient.invalidateQueries({ queryKey: ['views', 'leads'] });
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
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
