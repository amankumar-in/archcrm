import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { TextSelect } from '../../components/TextSelect';
import { labels } from '../../labels';
import type { LeadPath } from '../../lib/leadPath';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { PipelineEditor } from './PipelineEditor';

type Pipeline = LeadPath['pipelines'][number];

/** Which pipeline the board shows, with a new one at the end of the list, and the way to edit the one in view. */
export function PipelineChoice({ path, pipeline, onChange, compact }: { path: LeadPath; pipeline: Pipeline; onChange: (id: string | null) => void; /** On a phone "Edit pipeline" is in the list too. */ compact?: boolean }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Settings opens the editor through the address, and closing it goes back there.
  const asked = params.get('stages');
  const [open, setOpen] = useState<'edit' | 'new' | null>(null);
  const may = can('settings.workspace');
  const showing = open ?? (asked && may ? 'edit' : null);
  const p = labels.pipelineView;
  const several = path.pipelines.length > 1;
  const first = path.early.map((e) => e.name);
  const close = () => {
    setOpen(null);
    if (asked === 'settings') void navigate('/app/settings');
    else if (asked) setParams((x) => (x.delete('stages'), x), { replace: true });
  };
  const options = [
    ...path.pipelines.map((x) => ({ key: x.id, label: x.name })),
    ...(may && compact ? [{ key: 'edit', label: labels.leadPath.editStages, adds: true, icon: 'edit' as const }] : []),
    ...(may ? [{ key: 'new', label: p.newPipeline, adds: true }] : []),
  ];
  return (
    <>
      {(several || may) && <TextSelect label={labels.deals.pipeline} value={pipeline.id} onChange={(k) => (k === 'new' || k === 'edit' ? setOpen(k) : onChange(k))} options={options} />}
      {may && !compact && <Button onClick={() => setOpen('edit')}>{labels.leadPath.editStages}</Button>}
      {showing === 'edit' && <PipelineEditor key={pipeline.id} pipeline={pipeline} first={first} others={path.pipelines.filter((x) => x.id !== pipeline.id)} onSaved={() => undefined} onClose={close} onDeleted={() => { onChange(null); close(); }} />}
      {showing === 'new' && <PipelineEditor pipeline={null} copyFrom={pipeline} first={first} others={path.pipelines} onSaved={onChange} onClose={close} onDeleted={close} />}
    </>
  );
}
