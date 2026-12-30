import { EmptyPipeline } from './PipelineMove';
import EmptyState from '@atlaskit/empty-state';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { ImportWizard } from '../../components/ImportWizard';
import { FilterSheet, held, narrowing, type FilterGroup } from '../../components/FilterSheet';
import { usePeopleText } from '../../components/People';
import { ChipRow, PhoneListBar } from '../../components/Phone';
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
import { NextStep, StageTag, aboutOf, nextState } from './LeadCells';
import { LeadCreatePanel } from './LeadForm';
import { phoneFilters } from './phoneFilters';
import { PipelineChoice } from '../deals/PipelineChoice';
import { pipelineOf } from './StageBar';

const l = labels.leads;
const t = labels.leadsList;
const p = labels.leadPath;
type ListKey = 'open' | 'mine' | 'new' | 'overdue' | 'won' | 'not_now' | 'lost' | 'all';
const FILTERS = ['owner', 'stage', 'followUp', 'source', 'days', 'priority', 'service', 'inPipeline'] as const;
/** Set only by a link from elsewhere (a chart's week), and taken off like the others. */
const FROM_LINK = ['from', 'to'] as const;
/** "Last 7 days", as on the computer's Created filter. */
const DAYS = [1, 7, 30, 90];
const STEP = 25;
const BOXES: ListKey[] = ['all', 'open', 'overdue', 'won', 'lost'];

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
  // The board is what Leads opens on; the list is one press away.
  const board = params.get('view') !== 'list';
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
  const names: Record<ListKey, string> = { open: p.lists.open, mine: p.lists.mine, new: p.lists.new, overdue: p.lists.overdue, won: p.booked, not_now: p.notNow, lost: p.lost, all: p.lists.all };
  // The views saved on the computer, as far as this list can say the same thing.
  const saved = options ? (views.data?.views ?? []).flatMap((view) => { const m = phoneFilters(decode(view.query), options, members); return m.whole ? [{ view, query: m.query }] : []; }) : [];
  const kept = saved.find((v) => v.view.id === params.get('saved')) ?? null;
  const asked = params.get('status') ?? 'open';
  const list = (asked in inList ? asked : 'open') as ListKey;
  const owners = params.get('owner');
  /** Several people may be picked, among them "Me" and "Unassigned". */
  const wanted = owners ? owners.split('|').flatMap((v) => (v === 'me' ? [user?.id ?? ''] : v === 'unassigned' ? [''] : expand(v))) : null;
  /** Any of the values asked for, or nothing asked. */
  const has = (key: string, value: string | null) => !params.get(key) || params.get(key)!.split('|').includes(value ?? '');
  const stageOf = (x: PathRow) => (x.kind === 'lost' ? p.lost : x.kind === 'not_now' ? p.notNow : x.stageName);
  /** Whether a lead passes what is chosen, leaving one filter out to see what else it could be. */
  const passes = (x: PathRow, but?: string) => {
    const is = (key: string, value: string | null) => but === key || has(key, value);
    return (
      (but === 'owner' || !wanted || wanted.includes(x.ownerId ?? '')) &&
      is('source', x.source) &&
      is('priority', x.priority) &&
      is('service', x.service) &&
      is('followUp', nextState(x)) &&
      is('stage', stageOf(x)) &&
      is('inPipeline', x.stagesId) &&
      (!params.get('from') || x.createdAt >= new Date(`${params.get('from')!.slice(0, 10)}T00:00:00`).toISOString()) &&
      (!params.get('to') || x.createdAt <= new Date(`${params.get('to')!.slice(0, 10)}T23:59:59`).toISOString()) &&
      (but === 'days' || !params.get('days') || Date.parse(x.createdAt) >= openedAt - Number(params.get('days')) * 86_400_000)
    );
  };
  const filtered = rows.filter((x) => passes(x));
  // What needs someone first: nothing planned, then the most overdue, then the soonest.
  const order = (x: PathRow) => (nextState(x) === 'closed' ? -new Date(x.createdAt).getTime() : x.nextAt ? new Date(x.nextAt).getTime() : 0);
  const shown = filtered.filter(inList[list]).sort((a, b) => order(a) - order(b));
  const pipeline = pipelineOf(path.data.pipelines, params.get('pipeline'))!;
  // On the board the counts are of its pipeline, as on the computer.
  const counted = board && path.data.pipelines.length > 1 ? filtered.filter((x) => x.stagesId === pipeline.id) : filtered;
  const onBoard = filtered.filter((x) => x.kind === 'open' && x.stagesId === pipeline.id);
  const lanes = [...path.data.early.map((e) => ({ key: e.key as string, name: e.name })), ...pipeline.stages.filter((s) => s.kind === 'open').map((s) => ({ key: s.id, name: s.name }))].map((x) => ({ ...x, rows: onBoard.filter((r) => r.stage === x.key).sort((a, b) => order(a) - order(b)) }));
  const at = lanes.find((x) => x.key === lane) ?? lanes.find((x) => x.rows.length) ?? lanes[0]!;
  const cards = board ? at.rows : shown.slice(0, n);
  // The filter's choices are the computer's columns, and only what the open list holds is offered.
  const base = board ? rows.filter((x) => x.kind === 'open' && x.stagesId === pipeline.id) : rows.filter(inList[list]);
  const opts = (of?: Array<{ key: string; label: string }>) => (of ?? []).map((o) => ({ value: o.key, label: o.label }));
  const picked = (key: string) => params.get(key)?.split('|') ?? [];
  /** What the other choices leave, so no choice comes back empty. */
  const left = (key: string) => base.filter((x) => passes(x, key));
  const group = (key: (typeof FILTERS)[number], title: string, of: (x: PathRow) => string | null | undefined, choices: Array<{ value: string; label: string }>): FilterGroup => ({ key, title, options: held(left(key), of, choices, picked(key)), value: picked(key), onChange: (v) => set({ [key]: v.join('|') || null }) });
  const theirs = left('owner');
  const owned = [...new Map(theirs.filter((x) => x.ownerId && x.ownerId !== user?.id).map((x) => [x.ownerId!, x.ownerName ?? ''])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'en-IN')).map(([value, label]) => ({ value, label }));
  const ownerChoices = [
    ...(theirs.some((x) => x.ownerId === user?.id) || picked('owner').includes('me') ? [{ value: 'me', label: l.me }] : []),
    ...owned,
    ...(theirs.some((x) => !x.ownerId) || picked('owner').includes('unassigned') ? [{ value: 'unassigned', label: l.unassigned }] : []),
  ];
  // A link may name a team, or a person who holds none of these: it stays, to be taken off.
  for (const v of picked('owner')) if (!ownerChoices.some((c) => c.value === v)) ownerChoices.push({ value: v, label: ownerText(v) });
  const stageNames = [...new Set([...path.data.early.map((e) => e.name), ...path.data.pipelines.flatMap((x) => x.stages.filter((s) => s.kind !== 'lost').map((s) => s.name)), p.notNow, p.lost])];
  const days = DAYS.filter((d) => picked('days')[0] === String(d) || left('days').some((x) => Date.parse(x.createdAt) >= openedAt - d * 86_400_000));
  const groups = narrowing([
    { key: 'owner', title: t.col.owner!, options: ownerChoices, value: picked('owner'), onChange: (v) => set({ owner: v.join('|') || null }) },
    // The board's columns are its stages.
    ...(board ? [] : [group('stage', p.stage, stageOf, stageNames.map((n) => ({ value: n, label: n })))]),
    group('followUp', t.follow.label!, (x) => nextState(x), (['none', 'overdue', 'today', 'later'] as const).map((key) => ({ value: key as string, label: t.follow[key]! }))),
    group('source', t.col.source!, (x) => x.source, opts(options?.sources)),
    { key: 'days', title: t.col.created!, single: true, options: days.map((d) => ({ value: String(d), label: labels.table.lastNDays(d) })), value: picked('days'), onChange: (v) => set({ days: v[0] ?? null }) },
    group('priority', t.col.priority!, (x) => x.priority, opts(options?.priorities)),
    group('service', t.requirement, (x) => x.service, opts(options?.offered.services)),
    ...(board || path.data.pipelines.length < 2 ? [] : [group('inPipeline', labels.deals.pipeline, (x) => x.stagesId, path.data.pipelines.map((y) => ({ value: y.id, label: y.name })))]),
  ]);
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = FILTERS.filter((k) => params.get(k)).map((k) => {
    const g = groups.find((x) => x.key === k);
    const said = picked(k).map((v) => (k === 'days' ? labels.table.lastNDays(Number(v)) : (g?.options.find((o) => o.value === v)?.label ?? v))).join(', ');
    const title = g?.title ?? (k === 'stage' ? p.stage : k === 'days' ? t.col.created! : '');
    return { key: k, label: title ? `${title}: ${said}` : said, onRemove: () => set({ [k]: null }) };
  });
  const linked = FROM_LINK.filter((k) => params.get(k));
  if (linked.length) chips.push({ key: 'link', label: linked.map((k) => formatDate(params.get(k)!)).join(' to '), onRemove: () => set({ from: null, to: null }) });
  const clear = () => set(Object.fromEntries([...FILTERS, ...FROM_LINK].map((k) => [k, null])));
  const shownCount = board ? onBoard.length : shown.length;
  // A short list is read at a glance. Once something narrows it, the button stays so it can be taken off.
  const canFilter = groups.length > 0 && (chips.length > 0 || Boolean(q) || base.length > 12);
  return (
    <div className="ph-page">
      {params.get('import') === '1' && can('leads.create') && can('data.import') && <ImportWizard object="leads" options={{ sources: options?.sources ?? [] }} onClose={() => { set({ import: null }); void path.refetch(); }} />}
      <div className="hstack">
        <h1 className="page-title fill">{l.title}</h1>
        <div className="seg" role="group" aria-label={p.view}>
          <button type="button" className="seg-option" aria-pressed={!board} onClick={() => set({ view: 'list' })}>{p.views.list}</button>
          <button type="button" className="seg-option" aria-pressed={board} onClick={() => set({ view: null, status: null })}>{p.views.board}</button>
        </div>
        {(can('leads.create') || can('deals.create')) && <Button appearance="primary" onClick={() => set({ create: '1' })}>{l.newTitle}</Button>}
      </div>
      {/* The counts are the filter: the five the sponsor asked for, one joined strip. */}
      <div className="view-boxes" role="tablist" aria-label={t.view}>
        {BOXES.map((key) => (
          <button key={key} type="button" role="tab" aria-selected={board ? key === 'open' : list === key && !kept} className={`view-box is-${key}`} onClick={() => set({ status: key === 'open' ? null : key, view: key === 'open' ? (board ? null : 'list') : 'list' })}>
            <span className="view-box-n">{counted.filter(inList[key]).length}</span>
            <span className="view-box-name">{names[key]}</span>
          </button>
        ))}
      </div>
      <PhoneListBar
        search={{ value: search, onChange: setSearch, placeholder: t.search }}
        filterCount={chips.length}
        onFilter={canFilter ? () => setSheet(true) : undefined}
        picker={
          board ? (
            <>
              {/* The board is of open leads; any other list opens as a list. */}
              <TextSelect label={t.view} value="box" onChange={(k) => { if (k !== 'box') set({ status: k, view: 'list' }); }} options={[{ key: 'box', label: p.everyone }, ...(['mine', 'not_now'] as const).map((k) => ({ key: k as string, label: `${names[k]} (${counted.filter(inList[k]).length})` }))]} />
              <TextSelect label={p.stage} value={at.key} onChange={setLane} options={lanes.map((x) => ({ key: x.key, label: `${x.name} (${x.rows.length})` }))} />
              <PipelineChoice path={path.data} pipeline={pipeline} onChange={(id) => set({ pipeline: id })} />
            </>
          ) : (
            <TextSelect
              label={t.view}
              value={kept ? `saved:${kept.view.id}` : BOXES.includes(list) ? 'box' : list}
              onChange={(k) => {
                const view = saved.find((v) => `saved:${v.view.id}` === k);
                const status = k === 'box' ? null : k;
                if (view) setParams(new URLSearchParams([...view.query, ['saved', view.view.id]]), { replace: true });
                // A saved view's own filters go with it.
                else if (kept) setParams(new URLSearchParams(status ? { view: 'list', status } : { view: 'list' }), { replace: true });
                else set({ status });
              }}
              options={[{ key: 'box', label: p.everyone }, ...(['mine', 'new', 'not_now'] as const).map((k) => ({ key: k as string, label: `${names[k]}${kept ? '' : ` (${filtered.filter(inList[k]).length})`}` })), ...saved.map((v) => ({ key: `saved:${v.view.id}`, label: v.view.name }))]}
            />
          )
        }
      />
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
      ) : chips.length ? (
        <EmptyState header={labels.table.noMatchTitle} primaryAction={<Button onClick={clear}>{labels.table.clearAll}</Button>} />
      ) : rows.length ? (
        <p className="t-detail ph-none">{labels.table.noneIn('leads', board ? at.name : names[list])}</p>
      ) : (
        <EmptyState header={l.empty} description={l.emptyBody} />
      )}
      {!board && shown.length > n && <button type="button" className="ph-more" onClick={() => setN(n + STEP)}>{l.loadMore}</button>}
      <FilterSheet open={sheet} groups={groups} show={labels.table.showN(t.count(shownCount))} onClear={clear} onClose={() => setSheet(false)} />
      {params.get('create') === '1' && <LeadCreatePanel pipelineId={board && path.data.pipelines.length > 1 ? pipeline.id : undefined} onClose={() => set({ create: null })} />}
    </div>
  );
}

function LeadCard({ lead: x, stage }: { lead: PathRow; stage: boolean }) {
  const navigate = useNavigate();
  const options = useLeadOptions().data;
  const line = aboutOf(x, options);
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
