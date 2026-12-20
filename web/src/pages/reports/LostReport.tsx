import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { BarChart } from '../../components/Charts';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { dealNumber, inrShort } from '../../lib/deals';
import { formatDate, labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';
import { RecordCard } from '../leads/LeadParts';

const t = labels.lost;
type Row = { reason?: string; source?: string; stage?: string; competitor?: string; n: number; value?: number };

/** Why leads and deals close: by reason, source, stage and competitor, plus who is due a win-back call (spec step 7). */
export function LostReport() {
  const [days, setDays] = useState(90);
  const options = useLeadOptions().data;
  const q = useQuery({
    queryKey: ['reports', 'lost', days],
    queryFn: () => api<{ byUnqualified: Row[]; byLost: Row[]; lostBySource: Row[]; lostByStage: Row[]; lostTo: Row[]; notNow: number; winBack: Array<{ id: string; number: number; name: string; value: number | null; revisitOn: string }> }>(`/api/reports/lost?days=${days}`),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const r = q.data;
  const chart = (rows: Row[], key: keyof Row, title: string, money = false) => (
    <RecordCard title={title}>
      {rows.length === 0 ? <p className="muted">{t.none}</p> : <BarChart colours label={title} data={rows.map((x) => ({ label: key === 'source' ? labelOf(options?.sources, String(x[key])) : String(x[key] ?? ''), value: x.n, note: money && x.value ? inrShort(x.value) : undefined }))} />}
    </RecordCard>
  );
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.reports, to: '/app/reports' }]} title={t.reportTitle} description={t.notNowCount(r.notNow)} />
      <div className="dash-range seg" role="group" aria-label={labels.home.rangeLabel}>
        {[30, 90, 365].map((d) => (
          <button key={d} type="button" aria-pressed={days === d} className={days === d ? 'is-on' : undefined} onClick={() => setDays(d)}>
            {labels.table.lastNDays(d)}
          </button>
        ))}
      </div>
      <div className="lgrid lgrid-2">
        {chart(r.byLost, 'reason', t.byLost, true)}
        {chart(r.byUnqualified, 'reason', t.byUnqualified)}
        {chart(r.lostByStage, 'stage', t.lostByStage)}
        {chart(r.lostBySource, 'source', t.lostBySource)}
        {chart(r.lostTo, 'competitor', t.lostTo, true)}
        <RecordCard title={t.winBackList}>
          {r.winBack.length === 0 ? (
            <p className="muted">{t.none}</p>
          ) : (
            <ul className="lvisits">
              {r.winBack.map((dl) => (
                <li key={dl.id}>
                  <Link to={`/app/pipeline/${dl.id}`}>{`${dealNumber(dl.number)} ${dl.name}`}</Link>
                  <span className="muted">{inrShort(dl.value)}</span>
                  <span>{formatDate(dl.revisitOn)}</span>
                </li>
              ))}
            </ul>
          )}
        </RecordCard>
      </div>
    </>
  );
}
