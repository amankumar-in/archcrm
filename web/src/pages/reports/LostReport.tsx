import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { BarChart } from '../../components/Charts';
import { ErrorNotice, Loading } from '../../components/common';
import { api } from '../../lib/api';
import { inrShort } from '../../lib/deals';
import { formatDate, labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';
import { Card } from '../../ui/Card';

const t = labels.lost;
type Row = { reason?: string; source?: string; stage?: string; competitor?: string; n: number; value?: number };

/** Links to "why leads are lost" open the one report that answers it: Won and lost. */
export function LostReport() {
  return <Navigate to="/app/reports?report=winloss" replace />;
}

/** Under Won and lost: by reason, source, stage and competitor, and who is due a call again. Only what has something. */
export function LostBreakdown({ from, to, owner }: { from: string; to: string; owner: string }) {
  const options = useLeadOptions().data;
  const query = new URLSearchParams({ from, to, ...(owner ? { owner } : {}) }).toString();
  const q = useQuery({
    queryKey: ['reports', 'lost', query],
    queryFn: () => api<{ byUnqualified: Row[]; byLost: Row[]; lostBySource: Row[]; lostByStage: Row[]; lostTo: Row[]; winBack: Array<{ id: string; number: number; name: string; value: number | null; revisitOn: string }> }>(`/api/reports/lost?${query}`),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const r = q.data;
  const chart = (rows: Row[], key: keyof Row, title: string, money = false) =>
    rows.length > 0 && (
      <Card title={title}>
        <BarChart colours label={title} data={rows.map((x) => ({ label: key === 'source' ? labelOf(options?.sources, String(x[key])) : String(x[key] ?? ''), value: x.n, note: money && x.value ? inrShort(x.value) : undefined }))} />
      </Card>
    );
  return (
    <div className="lgrid lgrid-2">
      {chart(r.byLost, 'reason', t.byLost, true)}
      {chart(r.byUnqualified, 'reason', t.byUnqualified)}
      {chart(r.lostByStage, 'stage', t.lostByStage)}
      {chart(r.lostBySource, 'source', t.lostBySource)}
      {chart(r.lostTo, 'competitor', t.lostTo, true)}
      {r.winBack.length > 0 && (
        <Card title={t.winBackList}>
          <ul className="lvisits">
            {r.winBack.map((dl) => (
              <li key={dl.id}>
                <Link to={`/app/pipeline/${dl.id}`}>{dl.name}</Link>
                <span className="muted">{inrShort(dl.value)}</span>
                <span>{formatDate(dl.revisitOn)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
