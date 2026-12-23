import Button from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { DataTable, type Column } from '../../components/DataTable';
import { Fab } from '../../components/Phone';
import { labels } from '../../labels';
import { useCampaigns, type CampaignRow } from '../../lib/campaigns';
import { formatDateTime } from '../../lib/leads';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { CampaignStatusTag } from './CampaignParts';

const t = labels.campaigns;
// A draft may hold a chosen time, but it is not going out, so the list gives it no date.
const when = (c: CampaignRow) => c.startedAt ?? (c.status === 'scheduled' ? c.scheduledAt : null);

/** Campaigns: every message sent to many people, and what came of it. */
export function CampaignsPage() {
  const q = useCampaigns();
  const { can } = useSession();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const add = can('campaigns.create') ? (
    <Button appearance="primary" onClick={() => navigate('/app/campaigns/new')}>
      {t.create}
    </Button>
  ) : undefined;
  const number = (key: 'total' | 'delivered' | 'read' | 'replied', label: string): Column<CampaignRow> => ({ key, label, align: 'end', value: (c) => c.counts[key], filter: 'number', render: (c) => (c.startedAt ? c.counts[key].toLocaleString('en-IN') : '') });
  const columns: Array<Column<CampaignRow>> = [
    { key: 'name', label: t.col.name, fixed: true, value: (c) => c.name, filter: 'text', render: (c) => <span className="cell-main">{c.name}</span> },
    { key: 'status', label: t.col.status, value: (c) => t.status[c.status], filter: Object.values(t.status).map((x) => ({ value: x, label: x })), render: (c) => <CampaignStatusTag status={c.status} /> },
    { key: 'channel', label: t.col.channel, value: (c) => t.channel[c.channel], filter: [...new Set(['whatsapp' as const, ...(q.data?.campaigns ?? []).map((c) => c.channel)])].map((x) => ({ value: t.channel[x], label: t.channel[x] })), tabletHidden: true, render: (c) => t.channel[c.channel] },
    number('total', t.col.people),
    number('delivered', t.col.delivered),
    number('read', t.col.read),
    number('replied', t.col.replied),
    { key: 'when', label: t.col.when, value: when, filter: 'date', render: (c) => (when(c) ? formatDateTime(when(c)!) : <span className="muted">{t.notSent}</span>) },
    { key: 'by', label: t.col.by, value: (c) => c.by, secondary: true, render: (c) => c.by ?? '' },
  ];
  const empty = <EmptyState header={t.emptyTitle} primaryAction={isMobile ? add : undefined} />;
  // A phone also finds one by name.
  const found = (q.data?.campaigns ?? []).filter((c) => !isMobile || c.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className={isMobile ? 'ph-page' : undefined}>
      {isMobile ? (
        <div className="ph-titlebar">
          <h1 className="ph-title">{t.title}</h1>
        </div>
      ) : <PageHeader title={t.title} actions={add} />}
      <div className="list-panel">
        <ErrorNotice error={q.error} />
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="campaigns"
            rows={found}
            columns={columns}
            rowKey={(c) => c.id}
            rowHref={(c) => `/app/campaigns/${c.id}`}
            noun={(n) => t.count(n)}
            quick={['status', 'channel', 'when']}
            exportName="campaigns"
            empty={isMobile && search.trim() ? <p className="muted">{t.noMatch}</p> : empty}
            phone={{
              search: { value: search, onChange: setSearch, placeholder: t.search },
              list: (shown) => (
                <ul className="card-list">
              {shown.map((c) => (
                <li key={c.id} className="lead-card-item">
                  <Link to={`/app/campaigns/${c.id}`} className="lead-card">
                    <span className="lead-card-body">
                      <span className="lead-card-top">
                        <span className="lead-card-name">{c.name}</span>
                        <CampaignStatusTag status={c.status} />
                      </span>
                      <span className="lead-card-sub">{[t.channel[c.channel], when(c) ? formatDateTime(when(c)!) : t.notSent].join(' · ')}</span>
                      {c.startedAt && <span className="lead-card-sub">{t.summary(c.counts.total, c.counts.read, c.counts.replied)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
              ),
            }}
          />
        )}
      </div>
      {isMobile && Boolean(q.data?.campaigns.length) && can('campaigns.create') && <Fab label={t.create} onClick={() => navigate('/app/campaigns/new')} />}
    </div>
  );
}
