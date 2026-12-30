import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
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
import { SendDesigns } from './SendDesigns';
import { MaterialList } from './MaterialList';
import { designTarget } from '../../lib/design-list';

const d = labels.deals;

const DESIGN_SECTIONS: Array<{ key: string; cats: string[] }> = [
  { key: 'concepts', cats: ['concept', 'moodboard'] },
  { key: 'drawings', cats: ['drawing', 'approval'] },
  { key: 'renders', cats: ['3d_view', 'render'] },
];

/**
 * The Design section of a lead in the pipeline: the brief, concepts and moodboards, drawings, and 3D views and renders,
 * each with its revision, whether the client has seen it and their approval, and an upload in every section.
 */
export function LeadDesign({ leadId, dealId, projectId, phone, name, asked }: { leadId?: string; dealId?: string; /** On a project's Design tab, so files added there and since it started are one list. */ projectId?: string; phone?: string | null; name: string; /** What the lead says they want, said here so it is not asked again. */ asked?: ReactNode }) {
  const { can } = useSession();
  const [uploading, setUploading] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const on = dealId ? `dealId=${dealId}` : `leadId=${leadId}`;
  const q = useQuery({
    queryKey: ['documents', on, projectId, 'design'],
    queryFn: async () => {
      type Doc = { id: string; title: string; category: string; status: string; currentRevision: number; sharedRevision: number | null; updatedAt: string; reviewStatus: string | null; reviewRevision: number | null };
      const lists = await Promise.all([on, ...(projectId ? [`projectId=${projectId}`] : [])].map((x) => api<{ documents: Doc[] }>(`/api/documents?${x}`)));
      return { documents: [...new Map(lists.flatMap((l) => l.documents).map((x) => [x.id, x])).values()] };
    },
  });
  const all = q.data?.documents ?? [];
  const design = all.filter((x) => DESIGN_SECTIONS.some((s) => s.cats.includes(x.category)));
  const approved = design.filter((x) => x.status === 'approved').length;
  const waiting = design.filter((x) => x.status === 'for_approval').length;
  const changes = design.filter((x) => x.status === 'changes_requested').length;
  // Files with something new for the client: not yet sent, or changed since, and not held back by a colleague's check.
  const sendable = design.filter((x) => x.category !== 'design_brief' && x.sharedRevision !== x.currentRevision && !(x.reviewRevision === x.currentRevision && x.reviewStatus !== 'ok'));
  return (
    <div className="stack-sm">
      {asked && <Panel title={d.design.asked}>{asked}</Panel>}
      {/* The brief and what was measured on site are used together: side by side where there is room. */}
      <div className="design-brief">
        <div className="design-pair">
          <div>
          <LeadQuestionnaire
            leadId={leadId}
            dealId={dealId}
            phone={phone}
            name={name}
            attachments={(answerFiles) => (
              <div className="qn-attach">
                <span className="field-label">{d.design.briefFiles}</span>
                {all.filter((x) => x.category === 'design_brief' && !answerFiles.includes(x.id)).map((x) => <Link key={x.id} to={`/app/documents/${x.id}`}>{x.title}</Link>)}
                <Button spacing="compact" iconBefore={AddIcon} onClick={() => setUploading('design_brief')}>{d.design.upload}</Button>
              </div>
            )}
          />
          </div>
          {can('site_visits.view') && (
            <div className="stack-sm">
              <Measurements name={name} {...(dealId ? { dealId } : { leadId: leadId! })} />
            </div>
          )}
        </div>
      </div>
      {design.length > 0 && <div className="lkpis">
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
      </div>}
      {can('documents.edit') && sendable.length > 1 && (
        <div className="quick-actions">
          <Button appearance="primary" onClick={() => setSending(true)}>{labels.documents.setSend}</Button>
        </div>
      )}
      {sending && <SendDesigns files={sendable} client={name} onClose={() => { setSending(false); void q.refetch(); }} />}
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
                        {x.reviewStatus === 'waiting' && x.reviewRevision === x.currentRevision && <Lozenge appearance="default">{d.design.checking}</Lozenge>}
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
      <div id="material-list">
        <MaterialList on={designTarget(leadId, dealId)} />
      </div>
      {uploading && <UploadModal leadId={dealId ? undefined : leadId} dealId={dealId} projectId={projectId} category={uploading} onClose={() => { setUploading(null); void q.refetch(); }} />}
    </div>
  );
}

