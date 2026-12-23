import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorNotice } from '../../components/common';
import { ListSearch } from '../../components/ListSearch';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Pipeline } from '../../lib/deals';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { refreshLeads, type PathRow } from '../../lib/leadPath';

const t = labels.leadPath;

/** Open leads go to another pipeline: to its stage of the same name, else its first. One not yet in a stage keeps its status. */
export async function moveToPipeline(list: PathRow[], to: Pipeline) {
  const open = to.stages.filter((s) => s.kind === 'open');
  const left: string[] = [];
  let done = 0;
  for (const x of list) {
    if (x.stagesId === to.id) continue;
    if (x.kind !== 'open') {
      left.push(x.name);
      continue;
    }
    try {
      if (x.dealId) await api(`/api/deals/${x.dealId}`, { method: 'PATCH', quiet: true, json: { stageId: (open.find((s) => s.name.toLowerCase() === x.stageName.toLowerCase()) ?? open[0]!).id } });
      else await api(`/api/leads/${x.leadId}`, { method: 'PATCH', quiet: true, json: { pipelineId: to.id } });
      done += 1;
    } catch {
      left.push(x.name);
    }
  }
  return { done, left };
}

/** Which of the open leads elsewhere come to this pipeline. */
function BringLeads({ rows, to, pipelines, onClose }: { rows: PathRow[]; to: Pipeline; pipelines: Pipeline[]; onClose: () => void }) {
  const client = useQueryClient();
  const [q, setQ] = useState('');
  const [on, setOn] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const all = rows.filter((x) => x.kind === 'open' && x.stagesId !== to.id);
  const shown = all.filter((x) => `${x.name} ${x.phone ?? ''} ${x.city ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  const press = (id: string) => setOn((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const { done, left } = await moveToPipeline(all.filter((x) => on.has(x.id)), to);
      await refreshLeads(client);
      toast(t.movedMany(done, to.name), left.length ? { kind: 'warning', description: t.notMoved(left) } : {});
      onClose();
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };
  return (
    <Window onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.bringTitle(to.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <ListSearch value={q} onChange={(e) => setQ(e.currentTarget.value)} placeholder={labels.leadsList.search} />
          {shown.length ? (
            <ul className="row-list bring-list">
              {shown.map((x) => (
                <li key={x.id}>
                  <label className="bring-row">
                    <input type="checkbox" checked={on.has(x.id)} onChange={() => press(x.id)} />
                    <span className="fill strong">{x.name}</span>
                    <span className="t-detail">{[x.stageName, pipelines.length > 2 ? pipelines.find((p) => p.id === x.stagesId)?.name : null].filter(Boolean).join(' · ')}</span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{labels.leads.noMatch}</p>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={!on.size} onClick={() => void save()}>{t.bring(on.size)}</Button>
      </ModalFooter>
    </Window>
  );
}

/** A pipeline with no open lead says so, and how to put some in it. */
export function EmptyPipeline({ rows, pipeline, pipelines, onNew }: { /** Every lead, whichever pipeline it is in. */ rows: PathRow[]; pipeline: Pipeline; pipelines: Pipeline[]; /** Only for someone who may add leads. */ onNew?: () => void }) {
  const { can } = useSession();
  const [bringing, setBringing] = useState(false);
  if (rows.some((x) => x.kind === 'open' && x.stagesId === pipeline.id)) return null;
  return (
    <div className="board-empty">
      <strong>{t.emptyPipeline(pipeline.name)}</strong>
      {can('leads.edit') && rows.some((x) => x.kind === 'open') && <Button onClick={() => setBringing(true)}>{t.bringHere}</Button>}
      {onNew && <Button iconBefore={AddIcon} onClick={onNew}>{labels.leads.newTitle}</Button>}
      {bringing && <BringLeads rows={rows} to={pipeline} pipelines={pipelines} onClose={() => setBringing(false)} />}
    </div>
  );
}
