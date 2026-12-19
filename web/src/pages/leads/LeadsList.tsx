import Button, { LinkIconButton } from '@atlaskit/button/new';
import CommentIcon from '@atlaskit/icon/core/comment';
import PhoneIcon from '@atlaskit/icon/core/phone';
import EmptyState from '@atlaskit/empty-state';
import SearchIcon from '@atlaskit/icon/core/search';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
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
import { useIsMobile } from '../../shell/use-is-mobile';

const l = labels.leads;
const PAGE_SIZE = 25;

type Opt = { label: string; value: string };

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: Opt[]; onChange: (v: string) => void }) {
  return (
    <div className="filter">
      <Select
        aria-label={label}
        spacing="compact"
        options={options}
        value={options.find((o) => o.value === value) ?? options[0]}
        onChange={(o) => onChange(o?.value ?? '')}
        isSearchable={options.length > 8}
        menuPlacement="auto"
      />
    </div>
  );
}

function FollowUp({ value }: { value: string | null }) {
  if (!value) return <span className="muted">{l.notSet}</span>;
  return <span className={isOverdue(value) ? 'text-danger' : undefined}>{formatDateTime(value)}</span>;
}

function LeadCard({ lead, options }: { lead: LeadSummary; options?: LeadOptions }) {
  const place = [lead.locality, lead.city].filter(Boolean).join(', ');
  const requirement = [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' · ');
  return (
    <li className="lead-card-item">
      <Link to={`/app/leads/${lead.id}`} className="lead-card">
        <span className="lead-card-top">
          <span className="lead-card-name">{lead.name}</span>
          <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
        </span>
        <span className="lead-card-sub">{[formatPhone(lead.phone), place].filter(Boolean).join(' · ')}</span>
        {requirement && <span className="lead-card-sub">{requirement}</span>}
        <span className="lead-card-meta">
          <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
          <span>{labelOf(options?.sources, lead.source)}</span>
          {lead.nextFollowUpAt && <FollowUp value={lead.nextFollowUpAt} />}
        </span>
      </Link>
      <span className="lead-card-actions">
        <LinkIconButton href={`tel:${lead.phone}`} icon={PhoneIcon} label={`${l.call} ${lead.name}`} appearance="subtle" />
        <LinkIconButton href={whatsappUrl(lead.phone)} target="_blank" icon={CommentIcon} label={`${l.whatsapp} ${lead.name}`} appearance="subtle" />
      </span>
    </li>
  );
}

function LeadTable({ leads, options }: { leads: LeadSummary[]; options?: LeadOptions }) {
  const navigate = useNavigate();
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{l.name}</th>
            <th>{l.phone}</th>
            <th>{l.status}</th>
            <th>{l.priority}</th>
            <th>{l.source}</th>
            <th>{l.configuration}</th>
            <th>{l.budget}</th>
            <th>{l.owner}</th>
            <th>{l.nextFollowUp}</th>
            <th>{l.createdOn}</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id} className="is-clickable" onClick={() => navigate(`/app/leads/${lead.id}`)}>
              <td>
                <Link to={`/app/leads/${lead.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
                  {lead.name}
                </Link>
                <span className="cell-sub">{[leadNumber(lead.number), lead.locality ?? lead.city].filter(Boolean).join(' · ')}</span>
              </td>
              <td className="nowrap">{formatPhone(lead.phone)}</td>
              <td>
                <Lozenge appearance={statusAppearance[lead.status] ?? 'default'}>{labelOf(options?.statuses, lead.status)}</Lozenge>
              </td>
              <td>
                <Lozenge appearance={priorityAppearance[lead.priority] ?? 'default'}>{labelOf(options?.priorities, lead.priority)}</Lozenge>
              </td>
              <td>{labelOf(options?.sources, lead.source)}</td>
              <td>{labelOf(options?.configurations, lead.configuration) || l.notSet}</td>
              <td className="nowrap">{labelOf(options?.budgets, lead.budget) || l.notSet}</td>
              <td>{lead.ownerName ?? <span className="muted">{l.unassigned}</span>}</td>
              <td className="nowrap">
                <FollowUp value={lead.nextFollowUpAt} />
              </td>
              <td className="nowrap">{formatDate(lead.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LeadsList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const options = useLeadOptions().data;
  const members = useMembers().data?.members ?? [];
  const [pages, setPages] = useState(1);

  const filters = {
    q: params.get('q') ?? '',
    status: params.get('status') ?? 'open',
    owner: params.get('owner') ?? '',
    followUp: params.get('followUp') ?? '',
    sort: params.get('sort') ?? 'newest',
  };
  const [search, setSearch] = useState(filters.q);

  const setFilter = (key: keyof typeof filters, value: string) => {
    const next = new URLSearchParams(params);
    const defaults: Record<string, string> = { status: 'open', sort: 'newest' };
    if (!value || value === defaults[key]) next.delete(key);
    else next.set(key, value);
    if (key === 'status' && value === 'open') next.delete('status');
    setParams(next, { replace: true });
    setPages(1);
  };

  // Search as you type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() !== filters.q) setFilter('q', search.trim());
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query = new URLSearchParams();
  if (filters.q) query.set('q', filters.q);
  if (filters.status !== 'all') query.set('status', filters.status);
  if (filters.owner) query.set('owner', filters.owner);
  if (filters.followUp) query.set('followUp', filters.followUp);
  query.set('sort', filters.sort);
  query.set('pageSize', String(PAGE_SIZE * pages));

  const leads = useQuery({
    queryKey: ['leads', query.toString()],
    queryFn: () => api<{ leads: LeadSummary[]; total: number }>(`/api/leads?${query}`),
    placeholderData: keepPreviousData,
  });

  const statusOptions: Opt[] = [
    { label: l.openLeads, value: 'open' },
    { label: l.allLeads, value: 'all' },
    ...(options?.statuses ?? []).map((s) => ({ label: s.label, value: s.key })),
  ];
  const ownerOptions: Opt[] = [
    { label: l.anyone, value: '' },
    { label: l.me, value: 'me' },
    { label: l.unassigned, value: 'unassigned' },
    ...members.filter((m) => m.status === 'active').map((m) => ({ label: m.name, value: m.userId })),
  ];
  const followUpOptions: Opt[] = [
    { label: l.anyFollowUp, value: '' },
    { label: l.overdue, value: 'overdue' },
    { label: l.dueToday, value: 'today' },
    { label: l.noFollowUp, value: 'none' },
  ];
  const sortOptions: Opt[] = [
    { label: l.sortNewest, value: 'newest' },
    { label: l.sortOldest, value: 'oldest' },
    { label: l.sortFollowUp, value: 'follow_up' },
    { label: l.sortUpdated, value: 'updated' },
  ];

  const filtered = Boolean(filters.q || filters.status !== 'open' || filters.owner || filters.followUp);
  const rows = leads.data?.leads ?? [];
  const total = leads.data?.total ?? 0;

  return (
    <>
      <PageHeader
        title={l.title}
        actions={can('leads.create') && <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>{l.add}</Button>}
      />
      <div className="filters">
        <div className="filter-search">
          <Textfield
            aria-label={labels.top.search}
            placeholder={l.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
            isCompact
          />
        </div>
        <FilterSelect label={l.filterStatus} value={filters.status} options={statusOptions} onChange={(v) => setFilter('status', v)} />
        <FilterSelect label={l.filterOwner} value={filters.owner} options={ownerOptions} onChange={(v) => setFilter('owner', v)} />
        <FilterSelect label={l.filterFollowUp} value={filters.followUp} options={followUpOptions} onChange={(v) => setFilter('followUp', v)} />
        <FilterSelect label={l.sort} value={filters.sort} options={sortOptions} onChange={(v) => setFilter('sort', v)} />
      </div>

      <ErrorNotice error={leads.error} />
      {leads.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        filtered ? (
          <EmptyState
            header={l.noMatch}
            description={l.noMatchBody}
            primaryAction={<Button onClick={() => { setSearch(''); setParams(new URLSearchParams(), { replace: true }); }}>{l.clearFilters}</Button>}
          />
        ) : (
          <EmptyState
            header={l.empty}
            description={l.emptyBody}
            primaryAction={can('leads.create') && <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>{l.add}</Button>}
          />
        )
      ) : (
        <>
          <p className="list-count">{l.count(rows.length, total)}</p>
          {isMobile ? (
            <ul className="card-list">
              {rows.map((lead) => (
                <LeadCard key={lead.id} lead={lead} options={options} />
              ))}
            </ul>
          ) : (
            <LeadTable leads={rows} options={options} />
          )}
          {rows.length < total && (
            <div className="list-more">
              <Button onClick={() => setPages((p) => p + 1)} isLoading={leads.isFetching}>
                {l.loadMore}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
