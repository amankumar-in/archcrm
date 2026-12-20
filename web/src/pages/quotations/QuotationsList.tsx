import { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import SearchIcon from '@atlaskit/icon/core/search';
import Lozenge from '../../components/Lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2, quoteNumber, statusAppearance } from '../../lib/quotations';
import { labels } from '../../labels';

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
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (status) query.set('status', status);
  const list = useQuery({ queryKey: ['quotations', query.toString()], queryFn: () => api<{ quotations: Row[] }>(`/api/quotations?${query}`), placeholderData: keepPreviousData });
  const statusOptions = [{ label: t.allStatuses, value: '' }, ...['draft', 'sent', 'accepted', 'rejected'].map((s) => ({ label: t.status[s]!, value: s }))];
  const rows = list.data?.quotations ?? [];
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.money }]} title={t.title} actions={<LinkButton href="/app/quotations/items">{t.library}</LinkButton>} />
      <div className="list-panel">
      <div className="toolbar">
        <div className="toolbar-search">
          <Textfield aria-label={labels.top.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>} isCompact />
        </div>
        <div className="toolbar-select">
          <Select
            aria-label={labels.leads.status}
            spacing="compact"
            options={statusOptions}
            value={statusOptions.find((o) => o.value === status)}
            onChange={(o) => {
              const next = new URLSearchParams(params);
              if (o?.value) next.set('status', o.value);
              else next.delete('status');
              setParams(next, { replace: true });
            }}
          />
        </div>
      </div>
      <ErrorNotice error={list.error} />
      {list.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <EmptyState header={t.empty} description={t.emptyBody} />
      ) : isMobile ? (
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
                  {x.validUntil && <span>{`${t.validUntil} ${formatDate(x.validUntil)}`}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="list-table">
          <div className="table-wrap">
            <table className="dtable">
              <thead>
                <tr>
                  <th>{t.colDate}</th>
                  <th>{t.colNumber}</th>
                  <th>{t.colTitle}</th>
                  <th>{t.colClient}</th>
                  <th>{t.validUntil}</th>
                  <th>{labels.leads.status}</th>
                  <th className="r">{t.colAmount}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id} className="is-clickable" onClick={() => navigate(`/app/quotations/${x.id}`)}>
                    <td className="nowrap">{formatDate(x.quoteDate)}</td>
                    <td className="nowrap">
                      <Link to={`/app/quotations/${x.id}`} onClick={(e) => e.stopPropagation()}>{quoteNumber(x.number, x.version)}</Link>
                    </td>
                    <td className="strong">{x.title}</td>
                    <td>{x.clientName}</td>
                    <td className="nowrap">{x.validUntil ? formatDate(x.validUntil) : '—'}</td>
                    <td>
                      <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{t.status[x.status]}</Lozenge>
                    </td>
                    <td className="num">{inr2(x.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-foot">{t.count(rows.length)}</div>
        </div>
      )}
      </div>
    </>
  );
}
