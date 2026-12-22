import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { inrShort, type DealCard, type Pipeline } from '../../lib/deals';
import { formatDate } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';
import Button, { IconButton } from '../../ui/Button';
import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon, ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from '../../ui/icons';

const t = labels.pipelineView;
interface BoardData {
  pipeline: Pipeline | null;
  deals: DealCard[];
}

/**
 * Pipedrive's forecast view: leads in the pipeline in columns by month (or week or quarter) of expected close date, each column with
 * its open value, "+ won" in green and the total; cards carry a green bar for how far along the pipeline they are.
 * Dragging a card to another column changes its expected close date.
 */
export function Forecast({ pipeline, pick }: { pipeline: Pipeline; /** Which pipeline, when there are several. */ pick?: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { can } = useSession();
  const [nowMs] = useState(() => Date.now());
  const [shift, setShift] = useState(0);
  const [interval, setIntervalKind] = useState<'week' | 'month' | 'quarter'>(() => (localStorage.getItem('archcrm.fc.interval') as 'week' | 'month' | 'quarter') ?? 'month');
  const [count, setCount] = useState<number>(() => Number(localStorage.getItem('archcrm.fc.cols')) || 4);
  const [showBy, setShowBy] = useState<'close' | 'created'>(() => (localStorage.getItem('archcrm.fc.by') as 'close' | 'created') ?? 'close');
  const [wonFirst, setWonFirst] = useState(() => localStorage.getItem('archcrm.fc.arrange') !== 'open');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const keep = (k: string, v: string) => localStorage.setItem(k, v);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 3 } }));
  const q = new URLSearchParams({ pipelineId: pipeline.id, closed: 'all' });
  const key = ['deals', 'forecast-board', q.toString()];
  const data = useQuery({ queryKey: key, queryFn: () => api<BoardData>(`/api/deals?${q}`) });
  if (data.isPending) return <Loading />;
  if (!data.data) return <ErrorNotice error={data.error} />;

  const stageOf = (x: DealCard) => pipeline.stages.find((st) => st.id === x.stageId);
  const openOrder = pipeline.stages.filter((st) => st.kind === 'open');
  // Period starts, in India: weeks from Monday, months, quarters.
  const today = new Date(nowMs + 330 * 60_000);
  const baseStart = (() => {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth();
    if (interval === 'week') {
      const dd = new Date(Date.UTC(y, m, today.getUTCDate()));
      dd.setUTCDate(dd.getUTCDate() - ((dd.getUTCDay() + 6) % 7));
      return dd;
    }
    return new Date(Date.UTC(y, interval === 'quarter' ? m - (m % 3) : m, 1));
  })();
  const periodStart = (i: number) => {
    const dd = new Date(baseStart);
    if (interval === 'week') dd.setUTCDate(dd.getUTCDate() + 7 * i);
    else dd.setUTCMonth(dd.getUTCMonth() + (interval === 'quarter' ? 3 : 1) * i);
    return dd;
  };
  const periods = Array.from({ length: count }, (_, i) => {
    const from = periodStart(shift + i);
    const to = periodStart(shift + i + 1);
    const label =
      interval === 'week'
        ? `${new Date(from).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })} – ${new Date(to.getTime() - 86_400_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
        : interval === 'quarter'
          ? `Q${Math.floor(from.getUTCMonth() / 3) + 1} ${from.getUTCFullYear()}`
          : from.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return { id: from.toISOString().slice(0, 10), from, to, label };
  });
  const dateOf = (x: DealCard) => {
    const kind = stageOf(x)?.kind;
    if (kind === 'won' && x.closedAt) return new Date(new Date(x.closedAt).getTime() + 330 * 60_000);
    if (showBy === 'created') return x.createdAt ? new Date(new Date(x.createdAt).getTime() + 330 * 60_000) : null;
    return x.expectedCloseDate ? new Date(`${x.expectedCloseDate}T00:00:00Z`) : null;
  };
  const inPeriod = (x: DealCard, pr: (typeof periods)[number]) => {
    const kind = stageOf(x)?.kind;
    if (kind === 'lost') return false;
    const dt = dateOf(x);
    return Boolean(dt && dt >= pr.from && dt < pr.to);
  };
  const progress = (x: DealCard) => {
    const st = stageOf(x);
    if (st?.kind === 'won') return 100;
    const i = openOrder.findIndex((o) => o.id === x.stageId);
    return Math.round(((i + 1) / (openOrder.length + 1)) * 100);
  };
  const deals = data.data.deals;
  const active = deals.find((x) => x.id === activeId);

  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const pr = periods.find((x) => x.id === (e.over ? String(e.over.id) : ''));
    const deal = deals.find((x) => x.id === id);
    if (!pr || !deal || stageOf(deal)?.kind !== 'open' || inPeriod(deal, pr)) return;
    // Keep the day of the month where the period allows it, as Pipedrive moves the date into the new column.
    const old = deal.expectedCloseDate ? new Date(`${deal.expectedCloseDate}T00:00:00Z`) : pr.from;
    const target = new Date(pr.from);
    if (interval !== 'week') {
      target.setUTCDate(Math.min(old.getUTCDate(), new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()));
      if (interval === 'quarter') target.setUTCMonth(pr.from.getUTCMonth() + (old.getUTCMonth() % 3));
    }
    const day = target.toISOString().slice(0, 10);
    setError(null);
    queryClient.setQueryData<BoardData>(key, (prev) => prev && { ...prev, deals: prev.deals.map((x) => (x.id === id ? { ...x, expectedCloseDate: day } : x)) });
    try {
      await api(`/api/deals/${id}`, { method: 'PATCH', json: { expectedCloseDate: day } });
      toast(t.closeDateMoved(formatDate(day)));
    } catch (err) {
      setError(err as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  return (
    <div className="pd-fc">
      <div className="pd-fc-bar">
        <IconButton appearance="subtle" icon={ChevronDoubleLeftIcon} label={t.fcBack(count)} onClick={() => setShift(shift - count)} />
        <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.fcPrev} onClick={() => setShift(shift - 1)} />
        <Button onClick={() => setShift(0)}>{labels.calendar.today}</Button>
        <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.fcNext} onClick={() => setShift(shift + 1)} />
        <IconButton appearance="subtle" icon={ChevronDoubleRightIcon} label={t.fcForward(count)} onClick={() => setShift(shift + count)} />
        <span className="spacer" />
        {pick}
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          placement="bottom-end"
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={SettingsIcon} label={t.fcSettings} />}
        >
          <DropdownItemGroup title={t.fcShowBy}>
            {(['close', 'created'] as const).map((k) => (
              <DropdownItem key={k} isSelected={showBy === k} onClick={() => { setShowBy(k); keep('archcrm.fc.by', k); }}>{t.fcShowByOpts[k]}</DropdownItem>
            ))}
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcArrange} hasSeparator>
            <DropdownItem isSelected={wonFirst} onClick={() => { setWonFirst(true); keep('archcrm.fc.arrange', 'won'); }}>{t.fcWonFirst}</DropdownItem>
            <DropdownItem isSelected={!wonFirst} onClick={() => { setWonFirst(false); keep('archcrm.fc.arrange', 'open'); }}>{t.fcOpenFirst}</DropdownItem>
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcInterval} hasSeparator>
            {(['week', 'month', 'quarter'] as const).map((k) => (
              <DropdownItem key={k} isSelected={interval === k} onClick={() => { setIntervalKind(k); setShift(0); keep('archcrm.fc.interval', k); }}>{t.fcIntervals[k]}</DropdownItem>
            ))}
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcColumns} hasSeparator>
            {[3, 4, 5].map((n) => (
              <DropdownItem key={n} isSelected={count === n} onClick={() => { setCount(n); keep('archcrm.fc.cols', String(n)); }}>{String(n)}</DropdownItem>
            ))}
          </DropdownItemGroup>
        </DropdownMenu>
      </div>
      <ErrorNotice error={error} />
      <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => setActiveId(null)}>
        <div className={`pd-fc-cols pd-fc-n${count + (showBy === 'close' && deals.some((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate) ? 1 : 0)}`}>
          {periods.map((pr) => {
            const list = deals.filter((x) => inPeriod(x, pr));
            const won = list.filter((x) => stageOf(x)?.kind === 'won');
            const open = list.filter((x) => stageOf(x)?.kind === 'open');
            const sum = (l: DealCard[]) => l.reduce((n, x) => n + (x.value ?? 0), 0);
            const weighted = open.reduce((n, x) => n + Math.round(((x.value ?? 0) * (stageOf(x)?.probability ?? 0)) / 100), 0);
            const ordered = wonFirst ? [...won, ...open] : [...open, ...won];
            return (
              <FcColumn key={pr.id} id={pr.id}>
                <header className="pd-fc-head" title={t.fcHeadHint}>
                  <strong>{pr.label}</strong>
                  <span>
                    {(open.length > 0 || !won.length) && inrShort(sum(open))}
                    {won.length > 0 && <span className="text-success">{`${open.length ? ' + ' : ''}${inrShort(sum(won))}`}</span>}
                    {open.length > 0 && won.length > 0 && ` = ${inrShort(sum(open) + sum(won))}`}
                  </span>
                  {open.length > 0 && pipeline.probabilityEnabled !== false && <span className="muted">{t.fcWeighted(inrShort(weighted))}</span>}
                </header>
                <div className="pd-fc-cards">
                  {ordered.length === 0 && <p className="dcol-empty">{t.noDeals}</p>}
                  {ordered.map((x) => (
                    <FcCard key={x.id} deal={x} won={stageOf(x)?.kind === 'won'} pct={progress(x)} disabled={!can('deals.edit') || stageOf(x)?.kind !== 'open'} hidden={x.id === activeId} onOpen={() => navigate(`/app/pipeline/${x.id}`)} />
                  ))}
                </div>
              </FcColumn>
            );
          })}
          {/* Open leads without an expected close date wait here; drag one into a month to give it a date. */}
          {showBy === 'close' && deals.some((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate) && (
            <section className="pd-fc-col is-nodate">
              <header className="pd-fc-head">
                <strong>{t.fcNoDate}</strong>
                <span>{inrShort(deals.filter((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate).reduce((n, x) => n + (x.value ?? 0), 0))}</span>
              </header>
              <div className="pd-fc-cards">
                {deals
                  .filter((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate)
                  .map((x) => (
                    <FcCard key={x.id} deal={x} won={false} pct={progress(x)} disabled={!can('deals.edit')} hidden={x.id === activeId} onOpen={() => navigate(`/app/pipeline/${x.id}`)} />
                  ))}
              </div>
            </section>
          )}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <div className="pd-fc-card is-overlay"><strong>{active.name}</strong></div> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function FcColumn({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} className={`pd-fc-col${isOver ? ' is-over' : ''}`}>
      {children}
    </section>
  );
}

function FcCard({ deal, won, pct, disabled, hidden, onOpen }: { deal: DealCard; won: boolean; pct: number; disabled: boolean; hidden: boolean; onOpen: () => void }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: deal.id, disabled });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`pd-fc-card${won ? ' is-won' : ''}${hidden ? ' is-dragging' : ''}`} role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <strong>{deal.name}</strong>
      <span className="muted">{[deal.value != null ? inrShort(deal.value) : null, deal.clientName !== deal.name ? deal.clientName : null].filter(Boolean).join(' · ')}</span>
      {/* The green bar shows how far along the pipeline the deal is. */}
      <meter className="pd-fc-meter" min={0} max={100} value={pct} aria-label={t.fcProgress(pct)} />
    </div>
  );
}
