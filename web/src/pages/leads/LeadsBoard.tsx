import { DndContext, DragOverlay, PointerSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Initials } from '../../components/Initials';
import { dragAnnouncements } from '../../lib/dragAnnounce';
import { daysInStage, inrShort, type Pipeline, type Stage } from '../../lib/deals';
import type { LeadPath, PathRow } from '../../lib/leadPath';
import { formatDate, formatPhone, labelOf, useLeadOptions } from '../../lib/leads';
import { labels } from '../../labels';
import { CardFieldsContext, useCardFields, useCardFieldsInBoard, type CardField } from '../deals/CardFields';
import { NextStep, aboutOf, rotDays, wantOf } from './LeadCells';
import type { MoveTo } from './useMoveLead';

const t = labels.leadPath;
/** Whose lead it is, is said only where there is more than one person's on the board. */
const SeveralOwners = createContext(false);
/** On touch and mouse alike, a press that does not travel opens the lead. */
const DRAG = { activationConstraint: { distance: 4 } };

/** Under the pointer, with Booked, Not now and Lost first: they stay on top of the stages that scroll past behind them. */
const underPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const end = hits.find((h) => h.data?.droppableContainer?.data?.current?.end);
  return end ? [end] : hits.length ? hits : rectIntersection(args);
};

/**
 * The whole path as one board: New, Attempting contact, Contacted, then the pipeline's stages. Dropping a card on a stage
 * puts the lead there, on either side of where the pipeline starts. The board shows every lead it is given, so what the
 * chosen box counts is on it: where that includes leads that ended, Won, Not now and Lost are lanes at the end. Where it
 * does not, they are offered at the foot of the screen while a card is being carried.
 */
export function LeadsBoard({ rows, path, pipeline, mayMove, onMove }: { rows: PathRow[]; path: LeadPath; pipeline: Pipeline; mayMove: (x: PathRow, to: MoveTo) => boolean; onMove: (x: PathRow, to: MoveTo) => Promise<unknown>}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  // Where a dropped card is shown until the server has answered, so it does not jump back.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const sensors = useSensors(useSensor(PointerSensor, DRAG));
  const fields = useCardFields(pipeline.id);
  const won = pipeline.stages.find((s): s is Stage => s.kind === 'won');
  const columns: Array<{ key: string; name: string; to: MoveTo; stage?: Stage }> = [...path.early.map((e) => ({ key: e.key as string, name: e.name, to: e.key as MoveTo })), ...pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, name: s.name, to: s as MoveTo, stage: s }))];
  const ends: Array<{ key: 'won' | 'not_now' | 'lost'; name: string; to: MoveTo }> = [...(won ? [{ key: 'won' as const, name: won.name, to: won as MoveTo }] : []), ...(path.early.length ? [{ key: 'not_now' as const, name: t.notNow, to: 'not_now' as const }] : []), { key: 'lost', name: t.lost, to: 'lost' }];
  const shown = rows.filter((x) => x.stagesId === pipeline.id);
  if (shown.some((x) => x.kind !== 'open')) columns.push(...ends.filter((e) => e.key !== 'not_now' || shown.some((x) => x.kind === 'not_now')));
  // A lead that ended stands in the lane of how it ended, whichever stage it ended from.
  const laneOf = (x: PathRow) => moved[x.id] ?? (x.kind === 'open' ? x.stage : x.kind);
  const active = shown.find((x) => x.id === activeId);

  const drop = async (e: DragEndEvent) => {
    setActiveId(null);
    const x = shown.find((r) => r.id === String(e.active.id));
    const over = e.over ? String(e.over.id) : null;
    const col = columns.find((c) => c.key === over);
    const to = col?.to ?? ends.find((c) => c.key === over)?.to;
    if (!x || !to || over === laneOf(x) || !mayMove(x, to)) return;
    // A stage that asks for something keeps the card where it is until it has been answered.
    if (col && !col.stage?.requiredFields?.length && !col.stage?.approverIds?.length) setMoved((m) => ({ ...m, [x.id]: col.key }));
    await onMove(x, to);
    setMoved(({ [x.id]: _done, ...rest }) => rest);
  };

  return (
    <CardFieldsContext.Provider value={fields}>
    <SeveralOwners.Provider value={new Set(shown.map((x) => x.ownerId)).size > 1}>
      <DndContext
        accessibility={{ announcements: dragAnnouncements((id) => shown.find((x) => x.id === id)?.name ?? '', (id) => [...columns, ...ends].find((c) => c.key === id)?.name ?? ''), screenReaderInstructions: { draggable: labels.drag.instructions } }}
        sensors={sensors}
        collisionDetection={underPointer}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragEnd={(e) => void drop(e)}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="lead-path">
        <div className="dboard lead-board">
          {columns.map((c) => {
            const list = shown.filter((x) => laneOf(x) === c.key);
            const sum = list.reduce((n, x) => n + (x.value ?? 0), 0);
            return (
              <Column key={c.key} id={c.key} name={c.name} empty={!list.length} blocked={Boolean(active && !mayMove(active, c.to) && laneOf(active) !== c.key)}>
                <header className="dcol-head">
                  <span className="dcol-name">{c.name}</span>
                  <span className="dcol-n">{list.length}</span>
                  <span className="fill" />
                  {sum > 0 && <span className="dcol-sum">{inrShort(sum)}</span>}
                </header>
                <div className="dcol-cards">
                  {list.map((x) => (
                    <Card key={x.id} lead={x} stage={c.stage} hidden={x.id === activeId} disabled={!columns.some((k) => k.key !== c.key && mayMove(x, k.to))} />
                  ))}
                </div>
              </Column>
            );
          })}
        </div>
        </div>
        {/* Where a card goes to be closed, shown only while one is being carried: the totals above already count them. */}
        {active && ends.some((e) => !columns.some((c) => c.key === e.key)) && (
          <div className="lead-ends">
            {ends.filter((e) => !columns.some((c) => c.key === e.key)).map((c) => (
              <End key={c.key} id={c.key} name={c.name} blocked={!mayMove(active, c.to)} />
            ))}
          </div>
        )}
        <DragOverlay dropAnimation={null}>{active ? <div className="dcard is-overlay"><CardBody lead={active} /></div> : null}</DragOverlay>
      </DndContext>
    </SeveralOwners.Provider>
    </CardFieldsContext.Provider>
  );
}

function Column({ id, name, empty, blocked, children }: { id: string; name: string; empty: boolean; blocked: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: blocked });
  return (
    <section ref={setNodeRef} className={`dcol${empty ? ' is-empty' : ''}${isOver ? ' is-over' : ''}${blocked ? ' is-blocked' : ''}`} aria-label={name}>
      {children}
    </section>
  );
}

function End({ id, name, blocked }: { id: string; name: string; blocked: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: blocked, data: { end: true } });
  return (
    <div ref={setNodeRef} className={`lead-end is-${id}${isOver ? ' is-over' : ''}${blocked ? ' is-blocked' : ''}`}>
      {name}
    </div>
  );
}

function Card({ lead, stage, hidden, disabled }: { lead: PathRow; stage?: Stage; hidden: boolean; disabled: boolean }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: lead.id, disabled });
  return (
    <div ref={setNodeRef} {...(disabled ? {} : { ...listeners, ...attributes })} className={hidden ? 'dcard-slot is-dragging' : 'dcard-slot'}>
      <Link to={lead.to} className="dcard" draggable={false}>
        <CardBody lead={lead} stage={stage} />
      </Link>
    </div>
  );
}

/** The name, then the fields this person chose for the pipeline's cards, then what is next, in words. */
function CardBody({ lead: x, stage }: { lead: PathRow; stage?: Stage }) {
  const several = useContext(SeveralOwners);
  const options = useLeadOptions().data;
  const fields = useCardFieldsInBoard();
  const on = (f: CardField) => fields.includes(f);
  const rot = rotDays(x, stage);
  const chosen = [on('home') ? wantOf(x, options) : null, on('place') ? x.locality || x.city : null].filter(Boolean).join(', ');
  const line = chosen || (on('home') || on('place') ? aboutOf(x, options) : '');
  const extra = (
    [
      ['client', x.job],
      ['number', x.ref],
      ['phone', formatPhone(x.phone)],
      ['close', x.expectedCloseDate ? labels.pipelineView.cardClose(formatDate(x.expectedCloseDate)) : ''],
      ['age', x.stageChangedAt ? labels.deals.daysInStage(daysInStage(x.stageChangedAt)) : ''],
      ['created', labels.pipelineView.cardCreated(formatDate(x.createdAt))],
      ['service', labelOf(options?.services, x.service)],
      ['source', labelOf(options?.sources, x.source)],
    ] as Array<[CardField, string | null]>
  ).filter(([f, v]) => on(f) && f !== 'client' && v);
  return (
    <>
      <span className="hstack">
        <span className="dcard-name fill">{x.name}</span>
        {x.priority === 'hot' && <span className="pill pill-late pill-sm">{labelOf(options?.priorities, 'hot')}</span>}
        {on('owner') && several && x.ownerName && <Initials name={x.ownerName} small />}
      </span>
      {(line || (on('value') && x.value != null)) && (
        <span className="dcard-line">
          <span className="dcard-sub fill">{line}</span>
          {on('value') && x.value != null && <span className="dcard-value">{inrShort(x.value)}</span>}
        </span>
      )}
      {extra.map(([f, v]) => <span key={f} className="dcard-extra">{v}</span>)}
      {x.waitingFor && <span className="dcard-extra text-warning">{labels.approvals.waiting(x.waitingFor)}</span>}
      <span className="dcard-row">
        <NextStep lead={x} short />
        <span className="spacer" />
        {rot > 0 && <span className="pill pill-late pill-sm">{t.idleFor(rot)}</span>}
      </span>
    </>
  );
}
