import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import Select from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type DragEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { daysInStage, dealNumber, inrShort, usePipelines, type DealCard, type Pipeline, type Stage } from '../../lib/deals';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';

const d = labels.deals;

function Card({ deal, draggable }: { deal: DealCard; draggable: boolean }) {
  return (
    <Link
      to={`/app/pipeline/${deal.id}`}
      className="deal-card"
      draggable={draggable}
      onDragStart={(e: DragEvent<HTMLAnchorElement>) => {
        e.dataTransfer.setData('text/deal', deal.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
    >
      <span className="deal-card-name">{deal.name}</span>
      <span className="deal-card-row">
        {deal.value != null ? <span className="deal-card-value">{inrShort(deal.value)}</span> : <span className="deal-card-meta">{d.noValue}</span>}
        <span className="deal-card-meta">{dealNumber(deal.number)}</span>
      </span>
      <span className="deal-card-meta">{[deal.ownerName, d.daysInStage(daysInStage(deal.stageChangedAt))].filter(Boolean).join(' · ')}</span>
    </Link>
  );
}

function totals(stage: Stage, deals: DealCard[]) {
  const sum = deals.reduce((s, x) => s + (x.value ?? 0), 0);
  return { count: deals.length, sum, weighted: Math.round((sum * stage.probability) / 100) };
}

export function PipelineBoard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const pipelineId = params.get('pipeline') ?? '';
  const mine = params.get('owner') === 'me';
  const [error, setError] = useState<Error | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  usePipelines();

  const query = new URLSearchParams();
  if (pipelineId) query.set('pipelineId', pipelineId);
  if (mine) query.set('owner', 'me');
  const board = useQuery({
    queryKey: ['deals', query.toString()],
    queryFn: () => api<{ pipeline: Pipeline | null; pipelines: Array<{ id: string; name: string }>; deals: DealCard[] }>(`/api/deals?${query}`),
  });
  const pipeline = board.data?.pipeline;
  const deals = board.data?.deals ?? [];
  const [phoneStage, setPhoneStage] = useState<string | null>(null);

  const move = async (dealId: string, stage: Stage) => {
    const current = deals.find((x) => x.id === dealId);
    if (!current || current.stageId === stage.id) return;
    if (stage.kind === 'lost') {
      navigate(`/app/pipeline/${dealId}?lose=1`);
      return;
    }
    if (stage.kind === 'won') {
      navigate(`/app/pipeline/${dealId}?book=1`);
      return;
    }
    setError(null);
    try {
      await api(`/api/deals/${dealId}`, { method: 'PATCH', json: { stageId: stage.id } });
      await queryClient.invalidateQueries({ queryKey: ['deals'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  if (board.isPending) return <Loading />;
  if (!pipeline) return <ErrorNotice error={board.error} />;

  const pipelineOptions = (board.data?.pipelines ?? []).map((p) => ({ label: p.name, value: p.id }));
  const ownerOptions = [
    { label: d.filterAll, value: '' },
    { label: d.filterMine, value: 'me' },
  ];
  const byStage = (stageId: string) => deals.filter((x) => x.stageId === stageId);
  const openStages = pipeline.stages;
  const activePhoneStage = phoneStage && openStages.some((s) => s.id === phoneStage) ? phoneStage : openStages[0]?.id;
  const openTotal = deals.filter((x) => pipeline.stages.find((s) => s.id === x.stageId)?.kind === 'open');
  const openSum = openTotal.reduce((s, x) => s + (x.value ?? 0), 0);
  const booked = deals.filter((x) => pipeline.stages.find((s) => s.id === x.stageId)?.kind === 'won');
  const bookedSum = booked.reduce((s, x) => s + (x.value ?? 0), 0);
  const openWeighted = openTotal.reduce((s, x) => s + Math.round(((x.value ?? 0) * (pipeline.stages.find((st) => st.id === x.stageId)?.probability ?? 0)) / 100), 0);

  return (
    <>
      <PageHeader
        title={d.title}
        description={`${openTotal.length} open · ${d.total} ${inrShort(openSum)} · ${d.weighted} ${inrShort(openWeighted)} · ${d.bookedRecent(booked.length, inrShort(bookedSum))}`}
        actions={can('deals.create') && <Button appearance="primary" onClick={() => navigate(`/app/pipeline/new?pipeline=${pipeline.id}`)}>{d.add}</Button>}
      />
      <div className="filters filters-compact">
        <div className="filter">
          <Select aria-label={d.pipeline} spacing="compact" options={pipelineOptions} value={pipelineOptions.find((o) => o.value === pipeline.id)} onChange={(o) => setParam('pipeline', o?.value ?? '')} />
        </div>
        <div className="filter">
          <Select aria-label={d.owner} spacing="compact" options={ownerOptions} value={ownerOptions.find((o) => o.value === (mine ? 'me' : ''))} onChange={(o) => setParam('owner', o?.value ?? '')} />
        </div>
      </div>
      <ErrorNotice error={error} />

      {deals.length === 0 ? (
        <EmptyState header={d.emptyBoard} description={d.emptyBoardBody} primaryAction={<Button onClick={() => navigate('/app/leads?status=contacted')}>{labels.leads.title}</Button>} />
      ) : isMobile ? (
        <>
          <div className="stage-tabs" role="tablist" aria-label={d.stage}>
            {openStages.map((s) => {
              const t = totals(s, byStage(s.id));
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={s.id === activePhoneStage}
                  className={s.id === activePhoneStage ? 'stage-tab is-active' : 'stage-tab'}
                  onClick={() => setPhoneStage(s.id)}
                >
                  <span>{s.name}</span>
                  <span className="stage-tab-count">{t.count}</span>
                </button>
              );
            })}
          </div>
          {(() => {
            const stage = openStages.find((s) => s.id === activePhoneStage)!;
            const list = byStage(stage.id);
            const t = totals(stage, list);
            return (
              <section className="stage-list" role="tabpanel">
                <p className="list-count">{`${t.count} · ${inrShort(t.sum)}`}</p>
                {list.length ? list.map((x) => <Card key={x.id} deal={x} draggable={false} />) : <p className="muted">{d.empty}</p>}
              </section>
            );
          })()}
        </>
      ) : (
        <>
          <p className="list-count">{d.dragHint}</p>
          <div className="board">
            {pipeline.stages.map((stage) => {
              const list = byStage(stage.id);
              const t = totals(stage, list);
              return (
                <section
                  key={stage.id}
                  className={`board-col board-col-${stage.kind}${dropTarget === stage.id ? ' is-drop' : ''}`}
                  aria-label={stage.name}
                  onDragOver={(e) => {
                    if (!can('deals.edit')) return;
                    e.preventDefault();
                    setDropTarget(stage.id);
                  }}
                  onDragLeave={() => setDropTarget((v) => (v === stage.id ? null : v))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropTarget(null);
                    const id = e.dataTransfer.getData('text/deal');
                    if (id) void move(id, stage);
                  }}
                >
                  <header className="board-col-head">
                    <span className="board-col-name">{stage.name}</span>
                    <span className="board-col-count">{t.count}</span>
                  </header>
                  <p className="board-col-total">{stage.kind === 'open' ? `${inrShort(t.sum)} · ${d.weighted.toLowerCase()} ${inrShort(t.weighted)}` : inrShort(t.sum)}</p>
                  <div className="board-col-cards">
                    {list.map((x) => (
                      <Card key={x.id} deal={x} draggable={can('deals.edit')} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
