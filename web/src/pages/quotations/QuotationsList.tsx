import { ListSearch, NoSearchMatch } from '../../components/ListSearch';
import Button, { LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import { ViewPicker } from '../../components/ViewPicker';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api, openUnsaved } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { displayStatus, inrFull, quoteNumber, statusAppearance, useNewQuote } from '../../lib/quotations';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { LinkedTo, linkedName } from '../../components/LinkedTo';
import { useSession } from '../../session/SessionProvider';

const t = labels.quotes;

interface Row {
  id: string;
  number: number;
  version: number;
  title: string;
  clientName: string;
  status: string;
  quoteDate: string;
  validUntil: string | null;
  total: number;
  viewedAt: string | null;
  invoicedAt?: string | null;
  attachments?: number;
  referenceNumber: string | null;
  area: number | null;
  workType: string | null;
  tier: string | null;
  salesperson: string | null;
  projectId: string | null;
  projectName: string | null;
  dealId: string | null;
  dealName: string | null;
  leadId: string | null;
  leadName: string | null;
}

/** A draft starts as 'Client' and 'Quotation' until it is filled in: neither is worth a line. */
const clientOf = (x: Row) => (x.clientName === 'Client' ? '' : x.clientName);
const titleOf = (x: Row) => (x.title === t.printTitle || x.title === x.clientName ? '' : x.title);
const statusLabel = (s: string) => t.status[s] ?? t.status2[s] ?? s;
/** Zoho's status views across the top of the list. */
const tabKeys = ['all', 'pending_approval', 'approved', 'draft', 'sent', 'viewed', 'accepted', 'invoiced', 'rejected', 'expired', 'superseded'] as const;

export function QuotationsList() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = (tabKeys as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as (typeof tabKeys)[number]) : 'all';
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const newQuote = useNewQuote();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const create = async () => {
    if (creating) return;
    setCreating(true);
    try {
      await newQuote();
    } catch (e) {
      setError(e as Error);
      setCreating(false);
    }
  };
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (tab === 'superseded') query.set('status', 'superseded');
  const list = useQuery({ queryKey: ['quotations', query.toString()], queryFn: () => api<{ quotations: Row[] }>(`/api/quotations?${query}`), placeholderData: keepPreviousData });
  const all = (list.data?.quotations ?? []).map((x) => ({ ...x, shown: displayStatus(x) }));
  const counts = Object.fromEntries(tabKeys.map((k) => [k, k === 'all' || k === 'superseded' ? all.length : all.filter((x) => x.shown === k || (k === 'sent' && (x.shown === 'viewed' || x.shown === 'expired'))).length]));
  const rows = tab === 'all' || tab === 'superseded' ? all : all.filter((x) => x.shown === tab || (tab === 'sent' && (x.shown === 'viewed' || x.shown === 'expired')));
  const isMobile = useIsMobile();
  const statuses = ['draft', 'pending_approval', 'approved', 'sent', 'viewed', 'expired', 'accepted', 'invoiced', 'rejected', 'superseded'].map((x) => ({ value: statusLabel(x), label: statusLabel(x) }));
  // Zoho's view picker, the same control as every money list.
  const tabs = (
    <ViewPicker
      label={t.title}
      views={tabKeys.map((k) => ({ key: k, label: t.tabs[k] ?? k, count: k !== 'superseded' && tab !== 'superseded' ? counts[k] || undefined : undefined }))}
      active={tab}
      onChange={(k) =>
        setParams((p) => {
          const next = new URLSearchParams(p);
          if (k === 'all') next.delete('view');
          else next.set('view', k);
          return next;
        })
      }
    />
  );
  const search_ = (
    <ListSearch aria-label={labels.top.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
  );
  const empty = q ? <NoSearchMatch q={q} onClear={() => { setSearch(''); setQ(''); }} /> : <EmptyState header={q || tab !== 'all' ? t.noneFound : t.empty} primaryAction={!q && tab === 'all' && can('quotations.create') ? <Button appearance="primary" onClick={() => void create()} isLoading={creating}>{t.newQuote}</Button> : undefined} />;
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.sections.sales }]}
        title={t.title}
        actions={
          <span className="quick-actions">
            <LinkButton href="/app/quotations/catalogue">{t.catalogue}</LinkButton>
            {can('quotations.create') && (
              <Button appearance="primary" onClick={() => void create()} isLoading={creating}>
                {t.newQuote}
              </Button>
            )}
          </span>
        }
      />
      <ErrorNotice error={error ?? list.error} />
      <div className="list-panel">
        {list.isPending && !list.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar is-line">{tabs}{search_}</div>
            {rows.length === 0 ? (
              empty
            ) : (
              <ul className="card-list">
                {rows.map((x) => (
                  <li key={x.id}>
                    <Link to={`/app/quotations/${x.id}`} className="lead-card">
                      <span className="lead-card-top">
                        <span className="lead-card-name">{clientOf(x) || t.noClient}</span>
                        <Lozenge appearance={statusAppearance[x.shown] ?? 'default'}>{statusLabel(x.shown)}</Lozenge>
                      </span>
                      <span className="lead-card-meta">
                        <span>{quoteNumber(x.number, x.version)}</span>
                        <span>{formatDate(x.quoteDate)}</span>
                        {x.total > 0 && <span className="strong num">{inrFull(x.total)}</span>}
                      </span>
                      {titleOf(x) && <span className="lead-card-sub">{titleOf(x)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <DataTable
            id="quotations"
            noun={t.count}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => `/app/quotations/${x.id}`}
            exportName="quotations"
            empty={empty}
            ownViews
            toolbar={<>{tabs}{search_}</>}
            columns={[
              { key: 'number', label: t.colNumber, fixed: true, value: (x) => quoteNumber(x.number, x.version), render: (x) => (
                  <span className="cell-two">
                    <Link to={`/app/quotations/${x.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{quoteNumber(x.number, x.version)}</Link>
                    <span className="t-detail">{formatDate(x.quoteDate)}</span>
                  </span>
                ) },
              { key: 'client', label: t.colClient, value: (x) => clientOf(x), render: (x) => (
                  <span className="cell-two">
                    <span className={clientOf(x) ? 'strong' : 'muted'}>{clientOf(x) || t.noClient}</span>
                    {titleOf(x) && <span className="t-detail">{titleOf(x)}</span>}
                  </span>
                ) },
              { key: 'status', label: labels.leads.status, value: (x) => statusLabel(x.shown), filter: statuses, render: (x) => <Lozenge appearance={statusAppearance[x.shown] ?? 'default'}>{statusLabel(x.shown)}</Lozenge> },
              { key: 'valid', label: t.validUntil, value: (x) => x.validUntil, filter: 'date', render: (x) => (x.validUntil && ['draft', 'approved', 'pending_approval', 'sent', 'viewed', 'expired'].includes(x.shown) ? formatDate(x.validUntil) : '') },
              { key: 'amount', label: t.colAmount, align: 'end', value: (x) => x.total, filter: 'number', render: (x) => (x.total ? <span className="num strong">{inrFull(x.total)}</span> : '') },
              { key: 'date', label: t.colDate, hidden: true, value: (x) => x.quoteDate, filter: 'date', render: (x) => formatDate(x.quoteDate) },
              { key: 'title', label: t.colTitle, hidden: true, value: (x) => x.title, render: (x) => titleOf(x) },
              { key: 'reference', label: t.colReference, value: (x) => x.referenceNumber, hidden: true, render: (x) => x.referenceNumber ?? '' },
              { hidden: true, key: 'linked', label: labels.linked.col, value: (x) => linkedName(x), filter: [...new Set(rows.map((x) => linkedName(x)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (x) => (linkedName(x) ? <LinkedTo record={x} /> : '') },
              { hidden: true, key: 'work', label: t.colWork, value: (x) => x.workType, filter: 'text', render: (x) => x.workType ?? '' },
              { hidden: true, key: 'tier', label: t.colTier, value: (x) => x.tier, filter: 'text', render: (x) => x.tier ?? '' },
              { key: 'salesperson', label: t.colSalesperson, value: (x) => x.salesperson, hidden: true, render: (x) => x.salesperson ?? '' },
            ]}
            bulk={
              [
                ...(can('quotations.edit')
                  ? [
                      {
                        label: t.markSentBulk,
                        confirm: t.markSentBulkTitle,
                        safe: true,
                        applies: (r: Row & { shown: string }) => r.status === 'draft' || r.status === 'approved',
                        run: async (list: Array<Row & { shown: string }>) => {
                          let n = 0;
                          for (const x of list.filter((r) => r.status === 'draft' || r.status === 'approved')) await api(`/api/quotations/${x.id}/status`, { method: 'POST', json: { status: 'sent' }, quiet: true }).then(() => n++).catch(() => undefined);
                          await queryClient.invalidateQueries({ queryKey: ['quotations'] });
                          return labels.table.bulkUpdated(n === 1 ? '1 quotation' : `${n} quotations`);
                        },
                      },
                    ]
                  : []),
                ...(can('quotations.delete')
                ? [
                    {
                      label: t.deleteDrafts,
                      confirm: t.deleteDraftsTitle,
                      applies: (r: Row & { shown: string }) => r.status === 'draft',
                      run: async (list: Array<Row & { shown: string }>) => {
                        const drafts = list.filter((r) => r.status === 'draft');
                        for (const x of drafts) await api(`/api/quotations/${x.id}`, { method: 'DELETE' });
                        await queryClient.invalidateQueries({ queryKey: ['quotations'] });
                        return labels.table.bulkDeleted(drafts.length === 1 ? '1 draft' : `${drafts.length} drafts`);
                      },
                    },
                  ]
                : []),
              ]
            }
          />
        )}
      </div>
    </>
  );
}

/** /app/quotations/new (the Create menu): opens a blank one; nothing is stored until something is typed. */
export function NewQuotation() {
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    openUnsaved('quotations', '/api/quotations', {})
      .then((id) => navigate(`/app/quotations/${id}`, { replace: true }))
      .catch((e: Error) => setError(e));
  }, [navigate]);
  return error ? <ErrorNotice error={error} /> : <Loading />;
}
