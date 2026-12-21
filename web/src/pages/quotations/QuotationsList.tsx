import Button, { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import SearchIcon from '@atlaskit/icon/core/search';
import Lozenge from '../../components/Lozenge';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import EyeIcon from '@atlaskit/icon/core/eye-open';
import AttachmentIcon from '@atlaskit/icon/core/attachment';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { displayStatus, inr2, quoteNumber, statusAppearance, useNewQuote } from '../../lib/quotations';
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

const statusLabel = (s: string) => t.status[s] ?? t.status2[s] ?? s;
/** Zoho's status views across the top of the list. */
const tabKeys = ['all', 'pending_approval', 'approved', 'draft', 'sent', 'viewed', 'accepted', 'invoiced', 'rejected', 'expired', 'superseded'] as const;

export function QuotationsList() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
  const clone = async (id: string) => {
    try {
      const res = await api<{ quotation: { id: string } }>(`/api/quotations/${id}/clone`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      navigate(`/app/quotations/${res.quotation.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const tabs = (
    <div className="stage-tabs quote-tabs" role="tablist" aria-label={t.title}>
      {tabKeys.map((k) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={tab === k}
          className={`stage-tab${tab === k ? ' is-active' : ''}`}
          onClick={() => setParams((p) => {
            const next = new URLSearchParams(p);
            if (k === 'all') next.delete('view');
            else next.set('view', k);
            return next;
          })}
        >
          {t.tabs[k]}
          {k !== 'superseded' && tab !== 'superseded' && <span className="stage-tab-count">{counts[k]}</span>}
        </button>
      ))}
    </div>
  );
  const search_ = (
    <div className="toolbar-search">
      <Textfield aria-label={labels.top.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>} isCompact />
    </div>
  );
  const empty = <EmptyState header={t.empty} description={t.emptyBody} primaryAction={can('quotations.create') ? <Button appearance="primary" onClick={() => void create()} isLoading={creating}>{t.newQuote}</Button> : undefined} />;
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
      {tabs}
      <div className="list-panel">
        {list.isPending && !list.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar">{search_}</div>
            {rows.length === 0 ? (
              empty
            ) : (
              <ul className="card-list">
                {rows.map((x) => (
                  <li key={x.id}>
                    <Link to={`/app/quotations/${x.id}`} className="lead-card">
                      <span className="lead-card-top">
                        <span className="lead-card-name">{x.title}</span>
                        <Lozenge appearance={statusAppearance[x.shown] ?? 'default'}>{statusLabel(x.shown)}</Lozenge>
                      </span>
                      <span className="lead-card-sub">{`${x.clientName} · ${inr2(x.total)}`}</span>
                      <span className="lead-card-meta">
                        <span>{quoteNumber(x.number, x.version)}</span>
                        {x.tier && <span>{[x.workType, x.tier].filter(Boolean).join(' · ')}</span>}
                        <span>{formatDate(x.quoteDate)}</span>
                      </span>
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
            toolbar={search_}
            columns={[
              { key: 'date', label: t.colDate, value: (x) => x.quoteDate, filter: 'date', render: (x) => formatDate(x.quoteDate) },
              { key: 'number', label: t.colNumber, fixed: true, value: (x) => quoteNumber(x.number, x.version), render: (x) => (
                  <span className="quote-number-cell">
                    <Link to={`/app/quotations/${x.id}`} onClick={(e) => e.stopPropagation()}>{quoteNumber(x.number, x.version)}</Link>
                    {x.viewedAt && (
                      <span className="quote-mark" title={t.viewedTip(formatDate(x.viewedAt.slice(0, 10)))} aria-label={t.viewedTip(formatDate(x.viewedAt.slice(0, 10)))}>
                        <EyeIcon label="" size="small" />
                      </span>
                    )}
                    {Boolean(x.attachments) && (
                      <span className="quote-mark" title={t.hasFiles(x.attachments!)} aria-label={t.hasFiles(x.attachments!)}>
                        <AttachmentIcon label="" size="small" />
                      </span>
                    )}
                  </span>
                ) },
              { key: 'reference', label: t.colReference, value: (x) => x.referenceNumber, hidden: true, render: (x) => x.referenceNumber ?? '—' },
              { key: 'client', label: t.colClient, value: (x) => x.clientName, render: (x) => <span className="strong">{x.clientName}</span> },
              { key: 'title', label: t.colTitle, value: (x) => x.title, render: (x) => x.title },
              { key: 'linked', label: labels.linked.col, value: (x) => linkedName(x), filter: [...new Set(rows.map((x) => linkedName(x)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (x) => <LinkedTo record={x} /> },
              { key: 'work', label: t.colWork, value: (x) => x.workType, filter: 'text', render: (x) => x.workType ?? '—' },
              { key: 'tier', label: t.colTier, value: (x) => x.tier, filter: 'text', render: (x) => (x.tier ? <span className="tier-tag">{x.tier}</span> : '—') },
              { key: 'salesperson', label: t.colSalesperson, value: (x) => x.salesperson, hidden: true, render: (x) => x.salesperson ?? '—' },
              { key: 'valid', label: t.validUntil, value: (x) => x.validUntil, filter: 'date', render: (x) => (x.validUntil ? formatDate(x.validUntil) : '—') },
              { key: 'status', label: labels.leads.status, value: (x) => statusLabel(x.shown), filter: statuses, render: (x) => <Lozenge appearance={statusAppearance[x.shown] ?? 'default'}>{statusLabel(x.shown)}</Lozenge> },
              { key: 'amount', label: t.colAmount, align: 'end', value: (x) => x.total, filter: 'number', render: (x) => <span className="num strong">{inr2(x.total)}</span> },
            ]}
            rowActions={(x) => (
              <>
                <LinkButton spacing="compact" appearance="subtle" href={`/app/quotations/${x.id}/print`}>{t.print}</LinkButton>
                {can('quotations.create') && <Button spacing="compact" appearance="subtle" onClick={() => void clone(x.id)}>{t.clone}</Button>}
              </>
            )}
            bulk={
              [
                ...(can('quotations.edit')
                  ? [
                      {
                        label: t.markSentBulk,
                        run: async (list: Array<Row & { shown: string }>) => {
                          for (const x of list.filter((r) => r.status === 'draft' || r.status === 'approved')) await api(`/api/quotations/${x.id}/status`, { method: 'POST', json: { status: 'sent' }, quiet: true }).catch(() => undefined);
                          await queryClient.invalidateQueries({ queryKey: ['quotations'] });
                        },
                      },
                    ]
                  : []),
                ...(can('quotations.delete')
                ? [
                    {
                      label: t.deleteDrafts,
                      confirm: t.deleteDraftsTitle,
                      run: async (list: Array<Row & { shown: string }>) => {
                        for (const x of list.filter((r) => r.status === 'draft')) await api(`/api/quotations/${x.id}`, { method: 'DELETE' });
                        await queryClient.invalidateQueries({ queryKey: ['quotations'] });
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

/** /app/quotations/new (the Create menu): makes a blank draft and opens it. */
export function NewQuotation() {
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<{ quotation: { id: string } }>('/api/quotations', { method: 'POST', json: {} })
      .then((res) => navigate(`/app/quotations/${res.quotation.id}`, { replace: true }))
      .catch((e: Error) => setError(e));
  }, [navigate]);
  return error ? <ErrorNotice error={error} /> : <Loading />;
}
