import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import { Picks } from '../../ui/Picks';
import { UploadModal } from '../documents/DocumentsPages';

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
export function LeadDesign({ dealId }: { dealId: string }) {
  const [uploading, setUploading] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['documents', `dealId=${dealId}`, 'design'],
    queryFn: () => api<{ documents: Array<{ id: string; title: string; category: string; status: string; currentRevision: number; sharedRevision: number | null; updatedAt: string }> }>(`/api/documents?dealId=${dealId}`),
  });
  const all = q.data?.documents ?? [];
  const design = all.filter((x) => DESIGN_SECTIONS.some((s) => s.cats.includes(x.category)));
  const approved = design.filter((x) => x.status === 'approved').length;
  const waiting = design.filter((x) => x.status === 'for_approval').length;
  const changes = design.filter((x) => x.status === 'changes_requested').length;
  return (
    <div className="stack-sm">
      <DesignBriefForm dealId={dealId} />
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
                      <td>{`R${x.currentRevision}${x.sharedRevision !== null && x.currentRevision > x.sharedRevision ? ` · ${d.design.notShared}` : ''}`}</td>
                      <td>
                        <Lozenge appearance={x.status === 'approved' ? 'success' : x.status === 'changes_requested' ? 'removed' : x.status === 'for_approval' ? 'inprogress' : 'default'}>{labels.documents.status[x.status] ?? x.status}</Lozenge>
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
      {uploading && <UploadModal dealId={dealId} category={uploading} onClose={() => { setUploading(null); void q.refetch(); }} />}
    </div>
  );
}

interface Brief {
  rooms: string[];
  styles: string[];
  household: string | null;
  lifestyle: string | null;
  colours: string | null;
  materialsLiked: string | null;
  avoid: string | null;
  mustHaves: string | null;
  storage: string | null;
  vastu: string | null;
  budget: string | null;
  moveIn: string | null;
  references: string | null;
  notes: string | null;
}

/** The design brief as a real form (Programa / Houzz Pro client questionnaire), saved on the lead. */
function DesignBriefForm({ dealId }: { dealId: string }) {
  const b = d.design.brief;
  const { can } = useSession();
  const q = useQuery({ queryKey: ['deal-brief', dealId], queryFn: () => api<{ brief: Brief | null; suggested: { budget: string | null } | null; styles: string[] }>(`/api/deals/${dealId}/brief`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  return <BriefEditor key={dealId} dealId={dealId} initial={q.data.brief} suggestedBudget={q.data.suggested?.budget ?? null} styles={q.data.styles} editable={can('deals.edit')} labelsFor={b} />;
}

function BriefEditor({ dealId, initial, suggestedBudget, styles, editable, labelsFor: b }: { dealId: string; initial: Brief | null; suggestedBudget: string | null; styles: string[]; editable: boolean; labelsFor: (typeof d.design)['brief'] }) {
  const queryClient = useQueryClient();
  const empty: Brief = { rooms: [], styles: [], household: null, lifestyle: null, colours: null, materialsLiked: null, avoid: null, mustHaves: null, storage: null, vastu: null, budget: suggestedBudget, moveIn: null, references: null, notes: null };
  const [v, setV] = useState<Brief>(initial ?? empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const toggle = (key: 'rooms' | 'styles', value: string) => setV({ ...v, [key]: v[key].includes(value) ? v[key].filter((x) => x !== value) : [...v[key], value] });
  const field = (key: keyof Brief) => (value: string) => setV({ ...v, [key]: value });
  const str = (key: keyof Brief) => (v[key] as string | null) ?? '';
  return (
    <Panel title={b.title}>
      <fieldset className="fieldset form" disabled={!editable}>
        <p className="muted">{b.hint}</p>
        <ErrorNotice error={error} />
        <div className="field">
          <span className="field-label">{b.rooms}</span>
          <Picks label={b.rooms} value={v.rooms} onChange={(x) => toggle('rooms', x)} options={labels.visits.roomSuggestions.map((x) => ({ key: x as string, label: x }))} />
        </div>
        <div className="field">
          <span className="field-label">{b.styles}</span>
          <Picks label={b.styles} value={v.styles} onChange={(x) => toggle('styles', x)} options={styles.map((x) => ({ key: x as string, label: x }))} />
        </div>
        <div className="form-grid form-grid-pair">
          <TextAreaField id="br-house" label={b.household} hint={b.householdHint} value={str('household')} onChange={field('household')} />
          <TextAreaField id="br-life" label={b.lifestyle} hint={b.lifestyleHint} value={str('lifestyle')} onChange={field('lifestyle')} />
          <TextField id="br-col" label={b.colours} value={str('colours')} onChange={field('colours')} />
          <TextField id="br-mat" label={b.materialsLiked} value={str('materialsLiked')} onChange={field('materialsLiked')} />
          <TextAreaField id="br-must" label={b.mustHaves} value={str('mustHaves')} onChange={field('mustHaves')} />
          <TextAreaField id="br-avoid" label={b.avoid} value={str('avoid')} onChange={field('avoid')} />
          <TextAreaField id="br-store" label={b.storage} value={str('storage')} onChange={field('storage')} />
          <TextField id="br-vastu" label={b.vastu} value={str('vastu')} onChange={field('vastu')} />
          <TextField id="br-budget" label={b.budget} value={str('budget')} onChange={field('budget')} />
          <TextField id="br-move" label={b.moveIn} type="date" value={str('moveIn')} onChange={field('moveIn')} />
        </div>
        <TextAreaField id="br-ref" label={b.references} value={str('references')} onChange={field('references')} />
        <TextAreaField id="br-notes" label={b.notes} value={str('notes')} onChange={field('notes')} />
        {editable && (
          <span>
            <Button
              appearance="primary"
              isLoading={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await api(`/api/deals/${dealId}/brief`, { method: 'PUT', json: { ...v, moveIn: v.moveIn || null } });
                  await queryClient.invalidateQueries({ queryKey: ['deal-brief', dealId] });
                  toast(b.saved);
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {b.save}
            </Button>
          </span>
        )}
      </fieldset>
    </Panel>
  );
}
