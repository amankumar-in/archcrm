import { useState } from 'react';
import Button from '../../ui/Button';
import { TextSelect } from '../../components/TextSelect';
import type { Pipeline, Stage } from '../../lib/deals';
import { EARLY, type PathLead } from '../../lib/leadPath';
import { formatDate, labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import type { MoveTo } from './useMoveLead';

const t = labels.leadPath;
const DAY = 86_400_000;

/** Days spent in each stage, by name, from the lead's "Moved from A to B" lines and when it came in. */
function daysByStage(history: Array<{ body: string; createdAt: string }>, createdAt: string, now: number) {
  const days = new Map<string, number>();
  let at: string | null = null;
  let since = new Date(createdAt).getTime();
  for (const h of [...history].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const m = /^(?:Moved|Status changed) from (.+?) to (.+?)(?: \(|,|$)/.exec(h.body);
    if (!m) continue;
    const when = new Date(h.createdAt).getTime();
    days.set(m[1]!, (days.get(m[1]!) ?? 0) + Math.max(0, when - since));
    at = m[2]!;
    since = when;
  }
  return (name: string, current: boolean) => {
    const ms = (days.get(name) ?? 0) + (current && (at === null || at === name) ? now - since : 0);
    return days.has(name) || current ? t.days(Math.floor(ms / DAY)) : '';
  };
}

/**
 * Where the lead stands, from New to Booked, on one line: press a stage to put it there. Not now and Lost sit at the end,
 * with Booked. On a phone it is the current stage and a list to change it.
 */
export function StageBar({ sets, onSet, visited, lead, pipeline, history, createdAt, visitOn, may, onMove }: { /** Every set of stages the organization has; with more than one, this lead's own is named at the start of its line. */ sets: Pipeline[]; onSet: ((id: string) => void) | undefined; /** A site visit of this lead was finished. */ visited?: boolean; /** The day of a site visit that is booked and not done, said under Site visit instead of how long it has been there. */ visitOn?: string | null; lead: PathLead; pipeline: Pipeline; history: Array<{ body: string; createdAt: string }>; createdAt: string; may: (to: MoveTo) => boolean; onMove: (to: MoveTo) => void }) {
  const statuses = useLeadOptions().data?.statuses;
  const isMobile = useIsMobile();
  const [now] = useState(() => Date.now());
  const days = daysByStage(history, createdAt, now);
  const open: Array<{ key: string; name: string; to: MoveTo }> = [
    // "No reply yet" is only for someone who hasn't answered: past that it would claim something that never happened.
    ...(lead.leadId ? EARLY.filter((key) => key !== 'attempting' || lead.stage === 'new' || lead.stage === 'attempting').map((key) => ({ key: key as string, name: labelOf(statuses, key), to: key as MoveTo })) : []),
    ...pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, name: s.name, to: s as MoveTo })),
  ];
  const won = pipeline.stages.find((s): s is Stage => s.kind === 'won');
  const ends: Array<{ key: string; name: string; to: MoveTo; kind: string }> = [
    ...(won ? [{ key: won.id, name: won.name, to: won as MoveTo, kind: 'won' }] : []),
    ...(lead.leadId ? [{ key: 'not_now', name: t.notNow, to: 'not_now' as MoveTo, kind: 'not_now' }] : []),
    { key: 'lost', name: t.lost, to: 'lost', kind: 'lost' },
  ];
  const at = open.findIndex((s) => s.key === lead.stage);
  // Green says it was done. A stage the lead was carried past (no design brief, straight to a quotation) stays plain.
  const happened = (s: { key: string; name: string }, i: number) => i === 0 || s.key === 'contacted' || Boolean(days(s.name, false)) || (visited && /site visit/i.test(s.name));
  const under = (s: { name: string }, current: boolean) => (current && visitOn && /site visit/i.test(s.name) ? t.visitOn(formatDate(visitOn)) : days(s.name, current));
  const which = sets.length > 1 && (onSet ? <TextSelect label={labels.deals.pipeline} value={pipeline.id} onChange={onSet} options={sets.map((x) => ({ key: x.id, label: x.name }))} /> : <strong>{pipeline.name}</strong>);
  if (isMobile) {
    const all = [...open, ...ends];
    const choices = all.filter((s) => s.key === lead.stage || may(s.to));
    return (
      <section className="stage-card" aria-label={t.stage}>
        <span className="stage-segs" aria-hidden="true">
          {open.map((s, i) => <span key={s.key} className={i <= at ? 'is-on' : undefined} />)}
        </span>
        <span className="hstack">
          <span className="t-detail">{t.stage}</span>
          {choices.length > 1 ? (
            <TextSelect label={t.stage} value={lead.stage} onChange={(k) => { const to = all.find((s) => s.key === k); if (to) onMove(to.to); }} options={choices.map((s) => ({ key: s.key, label: s.name }))} />
          ) : (
            <strong>{all[at]?.name}</strong>
          )}
          <span className="fill" />
          {which}
          {/* How long it has been there needs the step it sits under; alone on this line, "Today" says nothing. */}
          {at >= 0 && visitOn && /site visit/i.test(open[at]!.name) && <span className="t-detail">{t.visitBooked(formatDate(visitOn))}</span>}
        </span>
      </section>
    );
  }
  return (
    <section className="stage-card" aria-label={t.stage}>
      <div className="stage-line">
        {which && <span className="stage-which">{which}</span>}
        <ol className="stage-steps">
          {open.map((s, i) => (
            <li key={s.key} className="stage-cell">
              <button type="button" className={`stage-btn ${i === at ? 'is-now' : i < at && happened(s, i) ? 'is-done' : ''}`} disabled={i === at || !may(s.to)} aria-current={i === at ? 'step' : undefined} onClick={() => onMove(s.to)}>
                <span className="stage-name">{s.name}</span>
                {/* How long it took is said of stages it was in, not of those still ahead. */}
                {i <= at && under(s, i === at) && <span className="stage-days">{under(s, i === at)}</span>}
              </button>
            </li>
          ))}
        </ol>
        <span className="stage-ends">
          {ends.filter((e) => may(e.to)).map((e) => (
            <Button key={e.key} onClick={() => onMove(e.to)}>{e.name}</Button>
          ))}
        </span>
      </div>
    </section>
  );
}

/** The pipeline of a lead that is still before it, or the one its deal is in. */
export const pipelineOf = (pipelines: Pipeline[], id: string | null | undefined) => pipelines.find((p) => p.id === id) ?? pipelines[0];
