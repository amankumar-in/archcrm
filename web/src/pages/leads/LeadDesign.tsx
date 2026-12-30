import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Panel } from '../../components/common';
import Lozenge from '../../components/Lozenge';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { revLabel } from '../../lib/documents';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import { Measurements } from '../visits/Measurements';
import { UploadModal } from '../documents/DocumentsPages';
import { LeadQuestionnaire } from './LeadQuestionnaire';

const d = labels.deals;

const DESIGN_SECTIONS: Array<{ key: string; cats: string[] }> = [
  { key: 'brief', cats: ['design_brief'] },
  { key: 'concepts', cats: ['concept', 'moodboard'] },
  { key: 'drawings', cats: ['drawing', 'approval'] },
  { key: 'renders', cats: ['3d_view', 'render'] },
];

/**
 * The Design section of a lead in the pipeline: the brief, concepts and moodboards, drawings, and 3D views and renders,
 * each with its revision, whether the client has seen it and their approval, and an upload in every section.
 */
export function LeadDesign({ leadId, dealId, phone, name }: { leadId?: string; dealId?: string; phone?: string | null; name: string }) {
  const { can } = useSession();
  const [uploading, setUploading] = useState<string | null>(null);
  const on = dealId ? `dealId=${dealId}` : `leadId=${leadId}`;
  const q = useQuery({
    queryKey: ['documents', on, 'design'],
    queryFn: () => api<{ documents: Array<{ id: string; title: string; category: string; status: string; currentRevision: number; sharedRevision: number | null; updatedAt: string }> }>(`/api/documents?${on}`),
  });
  const all = q.data?.documents ?? [];
  const design = all.filter((x) => DESIGN_SECTIONS.some((s) => s.cats.includes(x.category)));
  const approved = design.filter((x) => x.status === 'approved').length;
  const waiting = design.filter((x) => x.status === 'for_approval').length;
  const changes = design.filter((x) => x.status === 'changes_requested').length;
  return (
    <div className="stack-sm">
      <LeadQuestionnaire leadId={leadId} dealId={dealId} phone={phone} name={name} />
      {/* What was measured and planned on site, read from the visit: the designer may only ever open this tab. */}
      {can('site_visits.view') && <Measurements name={name} {...(dealId ? { dealId } : { leadId: leadId! })} />}
      <div className="lkpis">
        {(
          [
            [d.design.files, String(design.length)],
            [d.design.approved, String(approved)],
            [d.design.waiting, String(waiting)],
            [d.design.changes, String(changes)],
          ] as Array<[string, string]>
        ).map(([k, v]) => (
          <div key={k} className="lkpi">
            <span className="lkpi-text">
              <span className="lkpi-label">{k}</span>
              <span className="lkpi-value">{v}</span>
            </span>
          </div>
        ))}
      </div>
      {DESIGN_SECTIONS.map((sec) => {
        const docs = design.filter((x) => sec.cats.includes(x.category));
        return (
          <Panel key={sec.key} title={d.design.sections[sec.key]!} actions={<Button spacing="compact" iconBefore={AddIcon} onClick={() => setUploading(sec.cats[0]!)}>{d.design.upload}</Button>}>
            {docs.length === 0 ? (
              <p className="muted">{d.design.empty[sec.key]}</p>
            ) : (
              <table className="dtable">
                <thead>
                  <tr>
                    <th>{d.design.colTitle}</th>
                    <th>{d.design.colVersion}</th>
                    <th>{d.design.colClient}</th>
                    <th>{d.design.colUpdated}</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <Link to={`/app/documents/${x.id}`}>{x.title}</Link>
                      </td>
                      <td>{`${revLabel(x.currentRevision)}${x.sharedRevision !== null && x.currentRevision > x.sharedRevision ? ` · ${d.design.notShared}` : ''}`}</td>
                      <td>
                        <span className="quick-actions">
                        <Lozenge appearance={x.status === 'approved' ? 'success' : x.status === 'changes_requested' ? 'removed' : x.status === 'for_approval' ? 'inprogress' : 'default'}>{labels.documents.status[x.status] ?? x.status}</Lozenge>
                        {/* Approval starts here: the drawing's page sends it to the client. */}
                        {x.status !== 'approved' && x.status !== 'for_approval' && <Link className="lk" to={`/app/documents/${x.id}`}>{d.design.sendForApproval}</Link>}
                        </span>
                      </td>
                      <td>{formatDate(x.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        );
      })}
      {uploading && <UploadModal leadId={dealId ? undefined : leadId} dealId={dealId} category={uploading} onClose={() => { setUploading(null); void q.refetch(); }} />}
    </div>
  );
}

