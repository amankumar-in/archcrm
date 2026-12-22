import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { Initials } from '../../components/Initials';
import { api } from '../../lib/api';
import { formatDate, formatPhone, labelOf, type LeadOptions, type LeadSummary } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.leadBoard;
const TONES: Record<string, string> = { new: 'blue', attempting: 'yellow', contacted: 'teal', qualified: 'green', converted: 'lime', unqualified: 'red', not_now: 'gray' };

/**
 * The lead pipeline as a board (HubSpot's lead board, docs/research/leads-contacts.md 6.8 and 6.18): one lane per
 * stage with a coloured pill and the count, cards with the label dot, requirement, phone, place, owner and created
 * date, "+ Lead" at the foot of each lane, and drag to change the stage. Converting and disqualifying ask for
 * details on the lead's page.
 */
export function LeadsBoard({ rows, options }: { rows: LeadSummary[]; options?: LeadOptions }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [error, setError] = useState<Error | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [moved, setMoved] = useState<Record<string, string>>({});
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const lanes = (options?.statuses ?? []).filter((s) => s.key !== 'not_now');
  const statusOf = (x: LeadSummary) => moved[x.id] ?? x.status;
  const active = rows.find((x) => x.id === activeId);

  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const to = e.over ? String(e.over.id) : null;
    const lead = rows.find((x) => x.id === id);
    if (!lead || !to || statusOf(lead) === to) return;
    // Converting needs a deal and disqualifying needs a reason: both open on the lead's page.
    if (to === 'converted' || to === 'unqualified') return navigate(`/app/leads/${id}`);
    setError(null);
    setMoved({ ...moved, [id]: to });
    try {
      await api(`/api/leads/${id}`, { method: 'PATCH', json: { status: to } });
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
    } catch (err) {
      setError(err as Error);
    }
    setMoved((m) => {
      const next = { ...m };
      delete next[id];
      return next;
    });
  };

  return (
    <DndContext sensors={sensors} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => setActiveId(null)}>
      <ErrorNotice error={error} />
      <div className="lb-board">
        {lanes.map((lane) => {
          const list = rows.filter((x) => statusOf(x) === lane.key);
          return (
            <Lane key={lane.key} id={lane.key}>
              <header className="lb-head">
                <span className={`lb-pill tone-${TONES[lane.key] ?? 'gray'}`}>{lane.label}</span>
                <span className="lb-count">{list.length}</span>
              </header>
              <div className="lb-cards">
                {list.length === 0 && <p className="dcol-empty">{t.empty}</p>}
                {list.map((x) => (
                  <Card key={x.id} lead={x} options={options} hidden={x.id === activeId} disabled={!can('leads.edit')} />
                ))}
              </div>
              {can('leads.create') && lane.key === 'new' && (
                <button type="button" className="dcol-add" onClick={() => navigate('/app/leads/new')}>
                  {`+ ${t.add}`}
                </button>
              )}
            </Lane>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>{active ? <div className="lb-card is-overlay"><strong>{active.name}</strong></div> : null}</DragOverlay>
    </DndContext>
  );
}

function Lane({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} className={`lb-lane${isOver ? ' is-over' : ''}`}>
      {children}
    </section>
  );
}

function Card({ lead, options, hidden, disabled }: { lead: LeadSummary; options?: LeadOptions; hidden: boolean; disabled: boolean }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: lead.id, disabled });
  const requirement = [labelOf(options?.configurations, lead.configuration), labelOf(options?.services, lead.service)].filter(Boolean).join(' ');
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`lb-card${hidden ? ' is-dragging' : ''}`}>
      <Link to={`/app/leads/${lead.id}`} className="lb-name" draggable={false}>
        {lead.name}
      </Link>
      <span className="lb-label">
        <span className={`lb-dot is-${lead.priority}`} aria-hidden="true" />
        {labelOf(options?.priorities, lead.priority)}
        {lead.source && <span className="muted">{` · ${labelOf(options?.sources, lead.source)}`}</span>}
      </span>
      {requirement && <span className="lb-line">{requirement}</span>}
      <span className="lb-line muted">{[formatPhone(lead.phone) || lead.email, [lead.locality, lead.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</span>
      <span className="lb-foot">
        {lead.ownerName && <Initials name={lead.ownerName} small />}
        <span className="muted">{t.created(formatDate(lead.createdAt))}</span>
      </span>
    </div>
  );
}
