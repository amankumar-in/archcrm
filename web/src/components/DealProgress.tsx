import Button from '../ui/Button';
import Popup from '@atlaskit/popup';
import { useState } from 'react';
import { labels } from '../labels';
import type { Pipeline } from '../lib/deals';

const t = labels.dealProgress;
const DAY = 86_400_000;

/**
 * Pipedrive's deal progress bar: one chevron per stage, green up to the current stage, each with the days the deal
 * spent there (from its "Moved from A to B" history). Under it, "Pipeline → Stage" opens a picker to move the deal.
 */
export function DealProgress({
  pipeline,
  currentId,
  enteredAt,
  moves,
  createdAt,
  onSelect,
}: {
  pipeline: Pipeline;
  currentId: string;
  enteredAt: string;
  moves: Array<{ body: string; at: string }>;
  createdAt?: string;
  onSelect?: (stageId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(currentId);
  const [now] = useState(() => Date.now());
  const current = pipeline.stages.find((s) => s.id === currentId);
  const steps = pipeline.stages.filter((s) => s.kind !== 'lost' || s.id === currentId);
  const at = steps.findIndex((s) => s.id === currentId);

  // Days per stage name: from entering a stage to leaving it (or now, for the current stage).
  const days = new Map<string, number>();
  const ordered = [...moves].sort((x, y) => x.at.localeCompare(y.at));
  let enteredName: string | null = null;
  let enteredTime = createdAt ? new Date(createdAt).getTime() : null;
  for (const m of ordered) {
    const r = /^Moved from (.+?) to (.+?)(?: \(|,|$)/.exec(m.body);
    if (!r) continue;
    const from = r[1]!;
    const to = r[2]!;
    const t0 = enteredName === from || enteredName === null ? enteredTime : null;
    if (t0 !== null) days.set(from, (days.get(from) ?? 0) + Math.max(0, new Date(m.at).getTime() - t0));
    enteredName = to;
    enteredTime = new Date(m.at).getTime();
  }
  if (current) days.set(current.name, (days.get(current.name) ?? 0) + Math.max(0, now - new Date(enteredAt).getTime()));
  const dayText = (name: string) => {
    const ms = days.get(name);
    return ms === undefined ? '' : t.days(Math.floor(ms / DAY));
  };

  const open_ = steps.filter((x) => x.kind === 'open');
  const won = steps.find((x) => x.kind === 'won');
  const lost = pipeline.stages.find((x) => x.kind === 'lost');
  const stageBtn = (st: (typeof steps)[number], i: number) => {
    const state = st.id === currentId ? 'is-now' : i < at ? 'is-done' : '';
    return (
      <li key={st.id} className="stage-cell">
        <button type="button" className={`stage-btn ${state}`} disabled={!onSelect || st.id === currentId} aria-current={st.id === currentId ? 'step' : undefined} onClick={() => onSelect?.(st.id)}>
          <span className="stage-name">{st.name}</span>
          <span className="stage-days">{dayText(st.name) || '\u00a0'}</span>
        </button>
      </li>
    );
  };
  return (
    <section className="card stage-card" aria-label={t.label}>
      <div className="hstack stage-head">
        <h2 className="card-title">{t.stage}</h2>
        {onSelect && <span className="t-detail fill">{t.hint}</span>}
        {onSelect && pipeline.stages.length > 0 && (
        <Popup
          isOpen={open}
          onClose={() => setOpen(false)}
          placement="bottom-start"
          content={() => (
            <div className="pd-move" role="dialog" aria-label={t.move}>
              <p className="muted">{pipeline.name}</p>
              <div className="pd-move-stages" role="radiogroup" aria-label={t.stage}>
                {steps.map((s) => (
                  <button key={s.id} type="button" role="radio" aria-checked={pick === s.id} className={pick === s.id ? 'is-on' : undefined} onClick={() => setPick(s.id)}>
                    {s.name}
                  </button>
                ))}
              </div>
              <div className="form-actions">
                <Button appearance="subtle" onClick={() => setOpen(false)}>{labels.common.cancel}</Button>
                <Button
                  appearance="primary"
                  isDisabled={pick === currentId}
                  onClick={() => {
                    setOpen(false);
                    onSelect(pick);
                  }}
                >
                  {labels.common.save}
                </Button>
              </div>
            </div>
          )}
          trigger={(props) => (
            <button {...props} type="button" className="lk" onClick={() => setOpen(!open)}>
              {t.change}
            </button>
          )}
        />
        )}
      </div>
      <div className="stage-row">
        <ol className="stage-steps">{open_.map((st) => stageBtn(st, steps.indexOf(st)))}</ol>
        <span className="stage-ends">
          {won && (
            <button type="button" className={won.id === currentId ? 'btn btn-sm stage-won is-on' : 'btn btn-sm stage-won'} disabled={!onSelect || won.id === currentId} onClick={() => onSelect?.(won.id)}>
              {won.name}
            </button>
          )}
          {lost && (
            <button type="button" className={lost.id === currentId ? 'btn btn-sm is-selected' : 'btn btn-sm'} disabled={!onSelect || lost.id === currentId} onClick={() => onSelect?.(lost.id)}>
              {lost.name}
            </button>
          )}
        </span>
      </div>
    </section>
  );
}
