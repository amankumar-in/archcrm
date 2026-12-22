import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import AddIcon from '@atlaskit/icon/core/add';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { DataTable, type Column } from '../../components/DataTable';
import { BottomSheet, Fab, PhoneSearchBar, SheetChoices } from '../../components/Phone';
import { labels } from '../../labels';
import { useCampaigns, type CampaignRow } from '../../lib/campaigns';
import { formatDateTime } from '../../lib/leads';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { CampaignStatusTag } from './CampaignParts';

const t = labels.campaigns;
const when = (c: CampaignRow) => c.startedAt ?? c.scheduledAt;

/** Campaigns: every message sent to many people, and what came of it. */
export function CampaignsPage() {
  const q = useCampaigns();
  const { can } = useSession();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [statuses, setStatuses] = useState<string[]>([]);
  const [sheet, setSheet] = useState(false);
  const add = can('campaigns.create') ? (
    <Button appearance="primary" iconBefore={AddIcon} onClick={() => navigate('/app/campaigns/new')}>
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
  const empty = <EmptyState header={t.emptyTitle} description={t.emptyBody} primaryAction={add} />;
  if (isMobile) {
    const rows = (q.data?.campaigns ?? []).filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()) && (!statuses.length || statuses.includes(c.status)));
    return (
      <div className="ph-page">
        <div className="ph-titlebar">
          <h1 className="ph-title">{t.title}</h1>
        </div>
        <ErrorNotice error={q.error} />
        {q.isPending ? (
          <Loading />
        ) : !q.data?.campaigns.length ? (
          empty
        ) : (
          <>
            <PhoneSearchBar value={search} onChange={setSearch} placeholder={t.search} filterCount={statuses.length ? 1 : 0} onFilter={() => setSheet(true)} />
            <BottomSheet open={sheet} title={labels.phone.filters} onClose={() => setSheet(false)} onClear={() => setStatuses([])}>
              <SheetChoices title={t.col.status} options={Object.entries(t.status).map(([value, label]) => ({ value, label }))} value={statuses} onChange={setStatuses} />
            </BottomSheet>
            {rows.length === 0 && <p className="muted">{t.noMatch}</p>}
            <ul className="card-list">
              {rows.map((c) => (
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
            {can('campaigns.create') && <Fab label={t.create} onClick={() => navigate('/app/campaigns/new')} />}
          </>
        )}
      </div>
    );
  }
  return (
    <>
      <PageHeader crumbs={[{ label: labels.navGroups.sales }]} title={t.title} description={t.intro} actions={add} />
      <div className="list-panel">
        <ErrorNotice error={q.error} />
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="campaigns"
            rows={q.data?.campaigns ?? []}
            columns={columns}
            rowKey={(c) => c.id}
            rowHref={(c) => `/app/campaigns/${c.id}`}
            noun={(n) => t.count(n)}
            quick={['status', 'channel', 'when']}
            exportName="campaigns"
            empty={empty}
          />
        )}
      </div>
    </>
  );
}
