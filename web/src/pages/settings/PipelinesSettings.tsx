import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { labels } from '../../labels';
import { useLeadPath } from '../../lib/leadPath';
import Button, { IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EditIcon } from '../../ui/icons';
import { PipelineEditor } from '../deals/PipelineEditor';
import { BackToSettings } from './SettingsHome';

const p = labels.pipelineView;

/** Every pipeline with its stages in order. Editing one, or adding one, opens the same window as on the Leads board. */
export function PipelinesSettings() {
  const path = useLeadPath('');
  const [open, setOpen] = useState<string | null>(null);
  if (path.isPending && !path.data) return <Loading />;
  if (!path.data) return <ErrorNotice error={path.error} />;
  const { pipelines, early } = path.data;
  const first = early.map((e) => e.name);
  const editing = pipelines.find((x) => x.id === open);
  const close = () => setOpen(null);
  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.leadPath.stagesTitle} actions={<Button appearance="primary" onClick={() => setOpen('new')}>{p.newPipeline}</Button>} />
      <div className="stack">
        {pipelines.map((x) => (
          <Card key={x.id} title={x.name} actions={<IconButton spacing="compact" icon={EditIcon} label={`${labels.common.edit}: ${x.name}`} onClick={() => setOpen(x.id)} />}>
            <ol className="pipe-stages">
              {[...first, ...x.stages.filter((s) => s.kind === 'open').map((s) => s.name), p.endsAs(x.stages.filter((s) => s.kind !== 'open').map((s) => s.name))].map((name, i) => <li key={`${i}-${name}`}>{name}</li>)}
            </ol>
          </Card>
        ))}
      </div>
      {editing && <PipelineEditor key={editing.id} pipeline={editing} first={first} others={pipelines.filter((x) => x.id !== editing.id)} onSaved={() => undefined} onClose={close} onDeleted={close} />}
      {open === 'new' && <PipelineEditor pipeline={null} copyFrom={pipelines[0]} first={first} others={pipelines} onSaved={() => undefined} onClose={close} onDeleted={close} />}
    </>
  );
}
