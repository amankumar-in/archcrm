import Button, { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import SearchIcon from '@atlaskit/icon/core/search';
import Lozenge from '../../components/Lozenge';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2, quoteNumber, statusAppearance } from '../../lib/quotations';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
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
}

export function QuotationsList() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  const list = useQuery({ queryKey: ['quotations', query.toString()], queryFn: () => api<{ quotations: Row[] }>(`/api/quotations?${query}`), placeholderData: keepPreviousData });
  const rows = list.data?.quotations ?? [];
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const statuses = ['draft', 'sent', 'accepted', 'rejected', 'superseded'].map((x) => ({ value: t.status[x] ?? x, label: t.status[x] ?? x }));
  const create = async () => {
    try {
      const res = await api<{ quotation: { id: string } }>('/api/quotations', { method: 'POST', json: {} });
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      navigate(`/app/quotations/${res.quotation.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const search_ = (
    <div className="toolbar-search">
      <Textfield aria-label={labels.top.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>} isCompact />
    </div>
  );
  const empty = <EmptyState header={t.empty} description={t.emptyBody} primaryAction={can('quotations.create') ? <Button appearance="primary" onClick={() => void create()}>{t.newQuote}</Button> : undefined} />;
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.sections.money }]}
        title={t.title}
        actions={
          <span className="quick-actions">
            <LinkButton href="/app/quotations/items">{t.library}</LinkButton>
            {can('quotations.create') && (
              <Button appearance="primary" onClick={() => void create()}>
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
                        <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{t.status[x.status]}</Lozenge>
                      </span>
                      <span className="lead-card-sub">{`${x.clientName} · ${inr2(x.total)}`}</span>
                      <span className="lead-card-meta">
                        <span>{quoteNumber(x.number, x.version)}</span>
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
              { key: 'number', label: t.colNumber, fixed: true, value: (x) => quoteNumber(x.number, x.version), render: (x) => <Link to={`/app/quotations/${x.id}`} onClick={(e) => e.stopPropagation()}>{quoteNumber(x.number, x.version)}</Link> },
              { key: 'title', label: t.colTitle, value: (x) => x.title, render: (x) => <span className="strong">{x.title}</span> },
              { key: 'client', label: t.colClient, value: (x) => x.clientName, render: (x) => x.clientName },
              { key: 'valid', label: t.validUntil, value: (x) => x.validUntil, filter: 'date', render: (x) => (x.validUntil ? formatDate(x.validUntil) : '—') },
              { key: 'status', label: labels.leads.status, value: (x) => t.status[x.status] ?? x.status, filter: statuses, render: (x) => <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{t.status[x.status]}</Lozenge> },
              { key: 'amount', label: t.colAmount, align: 'end', value: (x) => x.total, filter: 'number', render: (x) => inr2(x.total) },
            ]}
            rowActions={(x) => <LinkButton spacing="compact" appearance="subtle" href={`/app/quotations/${x.id}/print`}>{t.print}</LinkButton>}
            bulk={
              can('quotations.delete')
                ? [
                    {
                      label: t.deleteDrafts,
                      confirm: t.deleteDraftsTitle,
                      run: async (list: Row[]) => {
                        for (const x of list.filter((r) => r.status === 'draft')) await api(`/api/quotations/${x.id}`, { method: 'DELETE' });
                        await queryClient.invalidateQueries({ queryKey: ['quotations'] });
                      },
                    },
                  ]
                : []
            }
          />
        )}
      </div>
    </>
  );
}
