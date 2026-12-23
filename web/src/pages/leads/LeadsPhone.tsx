import { EmptyPipeline } from './PipelineMove';
import EmptyState from '@atlaskit/empty-state';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { ImportWizard } from '../../components/ImportWizard';
import { PeopleChoices, mineOrNone, usePeopleText } from '../../components/People';
import { BottomSheet, ChipRow, PhoneSearch, SheetChoices } from '../../components/Phone';
import { TextSelect } from '../../components/TextSelect';
import { decode, type SavedView } from '../../components/DataTable';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { inrShort } from '../../lib/deals';
import { useLeadPath, type PathRow } from '../../lib/leadPath';
import { formatDate, formatPhone, labelOf, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { usePeople } from '../../lib/people';
import { useSession } from '../../session/SessionProvider';
import Button, { LinkIconButton } from '../../ui/Button';
import { EmailIcon, PhoneIcon, WhatsappIcon } from '../../ui/icons';
import { NextStep, StageTag, nextState, wantOf } from './LeadCells';
import { LeadCreatePanel } from './LeadForm';
import { phoneFilters } from './phoneFilters';
import { PipelineChoice } from '../deals/PipelineChoice';
import { pipelineOf } from './StageBar';

const l = labels.leads;
const t = labels.leadsList;
const p = labels.leadPath;
type ListKey = 'open' | 'mine' | 'new' | 'overdue' | 'won' | 'not_now' | 'lost' | 'all';
const FILTERS = ['owner', 'source', 'priority', 'followUp', 'service'] as const;
/** Set only by a link from elsewhere (a chart's week, a stage), and taken off like the others. */
const FROM_LINK = ['stage', 'from', 'to', 'days'] as const;
const STEP = 25;

/** Leads on a phone: the same lists as the computer, one card a lead, and the board as one stage at a time. */
export function LeadsPhone() {
  const { user, can } = useSession();
  const [params, setParams] = useSearchParams();
  const options = useLeadOptions().data;
  const { expand, members } = usePeople();
  const views = useQuery({ queryKey: ['views', 'leads'], queryFn: () => api<{ views: SavedView[] }>('/api/views?module=leads') });
  const ownerText = usePeopleText();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [q, setQ] = useState(search);
  const [sheet, setSheet] = useState(false);
  const [n, setN] = useState(STEP);
  const [openedAt] = useState(() => Date.now());
  const [lane, setLane] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const path = useLeadPath(q);
  const set = (patch: Record<string, string | null>) => {
    setN(STEP);
    setParams((x) => {
      // Changed by hand, it is no longer the saved view.
      if (Object.keys(patch).some((k) => k !== 'create' && k !== 'view' && k !== 'import')) x.delete('saved');
      for (const [k, v] of Object.entries(patch)) if (v) x.set(k, v); else x.delete(k);
      return x;
    }, { replace: true });
  };
  if (path.isPending && !path.data) return <Loading />;
  if (!path.data) return <ErrorNotice error={path.error} />;
  const rows = path.data.leads;
  const board = params.get('view') === 'board';
  const inList: Record<ListKey, (x: PathRow) => boolean> = {
    open: (x) => x.kind === 'open',
    mine: (x) => x.kind === 'open' && x.ownerId === user?.id,
    new: (x) => x.stage === 'new',
    overdue: (x) => nextState(x) === 'overdue',
    won: (x) => x.kind === 'won',
    not_now: (x) => x.kind === 'not_now',
    lost: (x) => x.kind === 'lost',
    all: () => true,
  };
  const names: Record<ListKey, string> = { open: p.lists.open, mine: p.lists.mine, new: p.lists.new, overdue: p.lists.overdue, won: p.states.won, not_now: p.notNow, lost: p.lost, all: p.lists.all };
  // The views saved on the computer, as far as this list can say the same thing.
  const saved = options ? (views.data?.views ?? []).flatMap((view) => { const m = phoneFilters(decode(view.query), options, members); return m.whole ? [{ view, query: m.query }] : []; }) : [];
  const kept = saved.find((v) => v.view.id === params.get('saved')) ?? null;
  const asked = params.get('status') ?? 'open';
  const list = (asked in inList ? asked : 'open') as ListKey;
  const owners = params.get('owner');
  const wanted = owners === 'me' ? [user?.id] : owners && owners !== 'unassigned' ? expand(owners) : null;
  /** Any of the values asked for, or nothing asked. */
  const has = (key: string, value: string | null) => !params.get(key) || params.get(key)!.split('|').includes(value ?? '');
  const filtered = rows
    .filter(
      (x) =>
        (!owners || (owners === 'unassigned' ? !x.ownerId : (wanted ?? []).includes(x.ownerId ?? ''))) &&
        has('source', x.source) &&
        has('priority', x.priority) &&
        has('service', x.service) &&
        has('followUp', nextState(x)) &&
        has('stage', x.kind === 'lost' ? p.lost : x.kind === 'not_now' ? p.notNow : x.stageName) &&
        (!params.get('from') || x.createdAt >= new Date(`${params.get('from')!.slice(0, 10)}T00:00:00`).toISOString()) &&
        (!params.get('to') || x.createdAt <= new Date(`${params.get('to')!.slice(0, 10)}T23:59:59`).toISOString()) &&
        (!params.get('days') || Date.parse(x.createdAt) >= openedAt - Number(params.get('days')) * 86_400_000),
    );
  // What needs someone first: nothing planned, then the most overdue, then the soonest.
  const order = (x: PathRow) => (nextState(x) === 'closed' ? -new Date(x.createdAt).getTime() : x.nextAt ? new Date(x.nextAt).getTime() : 0);
  const shown = filtered.filter(inList[list]).sort((a, b) => order(a) - order(b));
  const pipeline = pipelineOf(path.data.pipelines, params.get('pipeline'))!;
  const onBoard = filtered.filter((x) => x.kind === 'open' && x.stagesId === pipeline.id);
  const lanes = [...path.data.early.map((e) => ({ key: e.key as string, name: e.name })), ...pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, name: s.name }))].map((x) => ({ ...x, rows: onBoard.filter((r) => r.stage === x.key).sort((a, b) => order(a) - order(b)) }));
  const at = lanes.find((x) => x.key === lane) ?? lanes.find((x) => x.rows.length) ?? lanes[0]!;
  const cards = board ? at.rows : shown.slice(0, n);
  const lists = { source: options?.sources, priority: options?.priorities, service: options?.offered.services, followUp: (['none', 'overdue', 'today', 'later'] as const).map((key) => ({ key: key as string, label: t.follow[key]! })) };
  const titles: Record<(typeof FILTERS)[number], string> = { owner: t.owner, source: t.source, priority: t.priority, followUp: t.follow.label!, service: t.requirement };
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = FILTERS.filter((k) => params.get(k)).map((k) => ({ key: k, label: `${titles[k]}: ${k === 'owner' ? (owners === 'me' ? l.me : owners === 'unassigned' ? l.unassigned : ownerText(owners!)) : params.get(k)!.split('|').map((v) => labelOf(lists[k], v)).join(', ')}`, onRemove: () => set({ [k]: null }) }));
  const linked = FROM_LINK.filter((k) => params.get(k));
  if (linked.length) chips.push({ key: 'link', label: params.get('stage')?.replaceAll('|', ', ') ?? (params.get('days') ? labels.table.lastNDays(Number(params.get('days'))) : [params.get('from'), params.get('to')].filter((x) => x !== null).map((x) => formatDate(x)).join(' to ')), onRemove: () => set(Object.fromEntries(FROM_LINK.map((k) => [k, null]))) });
  const clear = () => set(Object.fromEntries([...FILTERS, ...FROM_LINK].map((k) => [k, null])));
  return (
    <div className="ph-page">
      {params.get('import') === '1' && can('leads.create') && can('data.import') && <ImportWizard object="leads" options={{ sources: options?.sources ?? [] }} onClose={() => { set({ import: null }); void path.refetch(); }} />}
      <div className="hstack">
        <h1 className="page-title fill">{l.title}</h1>
        <div className="seg" role="group" aria-label={p.view}>
          <button type="button" className="seg-option" aria-pressed={!board} onClick={() => set({ view: null })}>{p.views.list}</button>
          <button type="button" className="seg-option" aria-pressed={board} onClick={() => set({ view: 'board' })}>{p.views.board}</button>
        </div>
        {(can('leads.create') || can('deals.create')) && <Button appearance="primary" onClick={() => set({ create: '1' })}>{l.newTitle}</Button>}
      </div>
      <PhoneSearch value={search} onChange={setSearch} placeholder={t.search} filterCount={chips.length} onFilter={() => setSheet(true)}>
        {(icons) => (
          <div className="hstack ph-pickers">
            {board ? (
              <TextSelect label={p.stage} value={at.key} onChange={setLane} options={lanes.map((x) => ({ key: x.key, label: `${x.name} (${x.rows.length})` }))} />
            ) : (
              <TextSelect
                label={t.view}
                value={kept ? `saved:${kept.view.id}` : list}
                onChange={(k) => {
                  const view = saved.find((v) => `saved:${v.view.id}` === k);
                  if (view) setParams(new URLSearchParams([...view.query, ['saved', view.view.id]]), { replace: true });
                  // A saved view's own filters go with it.
                  else if (kept) setParams(new URLSearchParams(k === 'open' ? {} : { status: k }), { replace: true });
                  else set({ status: k === 'open' ? null : k });
                }}
                options={[...(Object.keys(names) as ListKey[]).map((k) => ({ key: k as string, label: `${names[k]}${kept ? '' : ` (${filtered.filter(inList[k]).length})`}` })), ...saved.map((v) => ({ key: `saved:${v.view.id}`, label: v.view.name }))]}
              />
            )}
            {board && <PipelineChoice compact path={path.data} pipeline={pipeline} onChange={(id) => set({ pipeline: id })} />}
            <span className="fill" />
            {icons}
          </div>
        )}
      </PhoneSearch>
      <ChipRow chips={chips} onClearAll={clear} />
      {board && !onBoard.length ? (
        <EmptyPipeline rows={path.data.leads} pipeline={pipeline} pipelines={path.data.pipelines} onNew={can('leads.create') || can('deals.create') ? () => set({ create: '1' }) : undefined} />
      ) : null}
      {board && !onBoard.length ? null : cards.length ? (
        <ul className="card-list">
          {cards.map((x) => <LeadCard key={x.id} lead={x} stage={!board} />)}
        </ul>
      ) : q ? (
        <EmptyState header={t.noSearch(q)} primaryAction={<Button onClick={() => setSearch('')}>{t.clearSearch}</Button>} />
      ) : rows.length || chips.length ? (
        <p className="t-detail ph-none">{labels.table.noneIn('leads', board ? at.name : names[list])}</p>
      ) : (
        <EmptyState header={l.empty} description={l.emptyBody} />
      )}
      {!board && shown.length > n && <button type="button" className="ph-more" onClick={() => setN(n + STEP)}>{l.loadMore}</button>}
      <BottomSheet open={sheet} title={labels.phone.filters} footer="done" onClose={() => setSheet(false)} onClear={clear}>
        <PeopleChoices title={t.owner} teams extra={mineOrNone} value={owners} onChange={(v) => set({ owner: v })} />
        {FILTERS.filter((k) => k !== 'owner').map((k) => (
          <SheetChoices key={k} title={titles[k]} options={(lists[k as keyof typeof lists] ?? []).map((o) => ({ value: o.key, label: o.label }))} value={params.get(k)?.split('|') ?? []} onChange={(v) => set({ [k]: v[0] ?? null })} />
        ))}
      </BottomSheet>
      {params.get('create') === '1' && <LeadCreatePanel pipelineId={board && path.data.pipelines.length > 1 ? pipeline.id : undefined} onClose={() => set({ create: null })} />}
    </div>
  );
}

function LeadCard({ lead: x, stage }: { lead: PathRow; stage: boolean }) {
  const navigate = useNavigate();
  const options = useLeadOptions().data;
  const line = [wantOf(x, options), x.locality || x.city].filter(Boolean).join(', ');
  return (
    <li className="card lead-card2" onClick={() => navigate(x.to)}>
      <div className="hstack">
        <Link to={x.to} className="lk lead-card2-name">{x.name}</Link>
        {x.priority === 'hot' && x.kind === 'open' && <span className="pill pill-late">{labelOf(options?.priorities, 'hot')}</span>}
        {stage && <StageTag lead={x} />}
      </div>
      <p className="item-detail">{[line, x.value != null ? inrShort(x.value).replace(' ', '\u00a0') : null].filter(Boolean).join(' · ')}</p>
      <p><NextStep lead={x} /></p>
      <div className="lead-card2-acts" onClick={(e) => e.stopPropagation()}>
        {x.phone ? (
          <>
            <LinkIconButton appearance="subtle" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${l.call} ${x.name}, ${formatPhone(x.phone)}`} isTooltipDisabled />
            <LinkIconButton appearance="subtle" href={whatsappUrl(x.phone)} target="_blank" icon={WhatsappIcon} label={`${l.whatsapp} ${x.name}`} isTooltipDisabled />
          </>
        ) : x.email ? (
          <LinkIconButton appearance="subtle" href={`mailto:${x.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${x.name}`} isTooltipDisabled />
        ) : null}
      </div>
    </li>
  );
}
