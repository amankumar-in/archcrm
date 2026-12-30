import { EmptyPipeline, moveToPipeline } from './PipelineMove';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { DataTable, listLink, type Condition, type ViewState } from '../../components/DataTable';
import { ImportWizard } from '../../components/ImportWizard';
import { Initials } from '../../components/Initials';
import { RestoreRecordsPanel } from '../../components/RecordHistory';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { inrShort } from '../../lib/deals';
import { fieldColumns, useFields } from '../../lib/fields';
import { refreshLeads, useLeadPath, type PathRow } from '../../lib/leadPath';
import { formatDate, formatPhone, labelOf, useLeadOptions, useMembers, whatsappUrl } from '../../lib/leads';
import { usePeople } from '../../lib/people';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import Button, { IconButton, LinkIconButton } from '../../ui/Button';
import { EmailIcon, PhoneIcon, ShowMoreHorizontalIcon, WhatsappIcon } from '../../ui/icons';
import { CardFieldsPanel } from '../deals/CardFields';
import { InlineEdit } from '../deals/InlineEdit';
import { Forecast } from '../deals/Forecast';
import { PipelineChoice } from '../deals/PipelineChoice';
import { NextStep, StageTag, nextState, wantOf } from './LeadCells';
import { LeadCreatePanel } from './LeadForm';
import { LeadsBoard } from './LeadsBoard';
import { LeadsPhone } from './LeadsPhone';
import { phoneFilters } from './phoneFilters';
import { pipelineOf } from './StageBar';
import { useMoveLead, type MoveTo } from './useMoveLead';

const l = labels.leads;
const t = labels.leadsList;
const p = labels.leadPath;
type View = 'list' | 'board' | 'forecast';

/** Leads, from the first call to the booking: the shared list or a board on a computer, cards on a phone. */
export function LeadsList() {
  const isMobile = useIsMobile();
  const [params] = useSearchParams();
  const { members } = usePeople();
  // A link that brings its own filters (?dt=) starts the table afresh; the table then takes them out of the address.
  const { key: visit } = useLocation();
  const dt = params.get('dt');
  const [link, setLink] = useState<string | null>(null);
  if (dt && visit !== link) setLink(visit);
  if (isMobile) return dt ? <OnPhone dt={dt} /> : <LeadsPhone />;
  // Links from reports and notifications say what to show in the address (?source=referral&followUp=overdue).
  const named = ['status', 'source', 'owner', 'followUp'].filter((k) => params.get(k));
  if (named.length) return members.length || !params.get('owner') ? <FromAddress params={params} nameOf={(id) => members.find((m) => m.userId === id)?.name} /> : <Loading />;
  return <LeadsTable key={link ?? 'own'} />;
}

function FromAddress({ params, nameOf }: { params: URLSearchParams; nameOf: (id: string) => string | undefined }) {
  const options = useLeadOptions().data;
  if (!options) return <Loading />;
  const f: Condition[] = [];
  const owner = params.get('owner');
  if (params.get('status') !== 'all') f.push({ col: 'state', op: 'in', value: p.states.open });
  if (params.get('status') === 'new') f.push({ col: 'status', op: 'in', value: labelOf(options.statuses, 'new'), quick: true });
  if (params.get('source')) f.push({ col: 'source', op: 'in', value: labelOf(options.sources, params.get('source')), quick: true });
  if (owner) f.push({ col: 'owner', op: 'in', value: owner === 'me' ? 'me' : (nameOf(owner) ?? owner), quick: true });
  if (params.get('followUp')) f.push({ col: 'followState', op: 'in', value: t.follow[params.get('followUp')!] ?? '', quick: true });
  return <Navigate to={listLink('/app/leads', { filters: f })} replace />;
}

/** The same link on a phone, whose list filters through the address. */
function OnPhone({ dt }: { dt: string }) {
  const options = useLeadOptions().data;
  const { members } = usePeople();
  if (!options) return <Loading />;
  return <Navigate to={`/app/leads?${phoneFilters(JSON.parse(dt) as Partial<ViewState>, options, members).query}`} replace />;
}

function LeadsTable() {
  const { can, user } = useSession();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  // The board is what Leads opens on; the list is one press away.
  const view = (['list', 'forecast'].includes(params.get('view') ?? '') ? params.get('view') : 'board') as View;
  const options = useLeadOptions().data;
  const leadFields = useFields('lead');
  const dealFields = useFields('deal');
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [open, setOpen] = useState<'import' | 'restore' | 'cards' | null>(() => (params.get('import') === '1' ? 'import' : null));
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const path = useLeadPath(q);
  const pipelines = path.data?.pipelines ?? [];
  const mover = useMoveLead(pipelines);
  const set = (key: string, value: string | null) =>
    setParams((x) => {
      if (value) x.set(key, value);
      else x.delete(key);
      return x;
    }, { replace: true });

  if (path.isPending && !path.data) return <Loading />;
  if (!path.data) return <ErrorNotice error={path.error} />;
  const pipeline = pipelineOf(pipelines, params.get('pipeline'))!;
  // The board and the forecast are of one pipeline, so every figure above them is too.
  const rows = view !== 'list' && pipelines.length > 1 ? path.data.leads.filter((x) => x.stagesId === pipeline.id) : path.data.leads;
  const opts = (list?: Array<{ key: string; label: string }>) => (list ?? []).map((o) => ({ value: o.label, label: o.label }));
  // Every stage once by name, in the order of the path: two pipelines may both have a "Site visit".
  const stageNames = [...new Set([...path.data.early.map((e) => e.name), ...pipelines.flatMap((x) => x.stages.filter((s) => s.kind !== 'lost').map((s) => s.name)), p.notNow, p.lost])];
  const shownStage = (x: PathRow) => (x.kind === 'lost' ? p.lost : x.kind === 'not_now' ? p.notNow : x.stageName);
  const state = (key: keyof typeof p.states) => ({ col: 'state', op: 'in' as const, value: p.states[key] });
  const patchDeal = async (x: PathRow, json: Record<string, unknown>) => {
    await api(`/api/deals/${x.dealId}`, { method: 'PATCH', json });
    await refreshLeads(client);
  };
  const bulk = async (list: PathRow[], action: string, value: string | null) => {
    const ids = list.flatMap((x) => (x.leadId ? [x.leadId] : []));
    if (ids.length) await api('/api/leads/bulk', { method: 'POST', json: { ids, action, value } });
    const alone = list.flatMap((x) => (x.leadId ? [] : [x.dealId!]));
    if (alone.length && action === 'delete') await api('/api/deals/archive', { method: 'POST', json: { ids: alone, archived: true } });
    if (alone.length && action === 'owner') for (const id of alone) await api(`/api/deals/${id}`, { method: 'PATCH', quiet: true, json: { ownerId: value } });
    await refreshLeads(client);
    const n = action === 'priority' ? ids.length : list.length;
    const what = n === 1 ? '1 lead' : `${n} leads`;
    return action === 'delete' ? labels.table.bulkArchived(what) : labels.table.bulkUpdated(what);
  };
  const stageChoices: Array<{ value: string; label: string; to: MoveTo }> = [
    ...path.data.early.map((e) => ({ value: e.key as string, label: e.name, to: e.key as MoveTo })),
    ...pipelines.flatMap((x) => x.stages.filter((s) => s.kind === 'open').map((s) => ({ value: s.id, label: pipelines.length > 1 ? `${s.name} (${x.name})` : s.name, to: s as MoveTo }))),
  ];
  const canAdd = can('leads.create') || can('deals.create');
  const ended = { won: rows.filter((x) => x.kind === 'won').length, not_now: rows.filter((x) => x.kind === 'not_now').length, lost: rows.filter((x) => x.kind === 'lost').length };
  const seesMoney = can('deals.view');
  // What the open leads are worth together, beside the title: nobody should have to add up a column.
  const openWorth = seesMoney ? rows.reduce((sum, x) => sum + (x.kind === 'open' ? (x.value ?? 0) : 0), 0) : 0;
  const custom = [
    ...fieldColumns<PathRow>(leadFields, members),
    // The fields a lead gets once it is in the pipeline.
    ...fieldColumns<{ custom?: Record<string, unknown> | null }>(dealFields, members).map((c) => ({ ...c, key: `d.${c.key}`, render: (x: PathRow) => c.render({ custom: x.dealCustom }), value: (x: PathRow) => c.value?.({ custom: x.dealCustom }) })),
  ];

  return (
    <>
      <PageHeader
        title={l.title}
        description={openWorth > 0 ? p.openWorth(inrShort(openWorth)) : undefined}
        actions={
          <span className="quick-actions">
            <div className="seg" role="group" aria-label={p.view}>
              {(['board', 'list', ...(seesMoney ? ['forecast'] : [])] as View[]).map((v) => (
                <button key={v} type="button" className="seg-option" aria-pressed={view === v} onClick={() => set('view', v === 'board' ? null : v)}>{p.views[v]}</button>
              ))}
            </div>
            {canAdd && <Button appearance="primary" onClick={() => set('create', '1')}>{l.newTitle}</Button>}
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={labels.invoices.more} />}
            >
              <DropdownItemGroup>
                {can('leads.create') && can('data.import') && <DropdownItem onClick={() => setOpen('import')}>{labels.leadBoard.importLeads}</DropdownItem>}
                {can('leads.view') && <DropdownItem onClick={() => navigate('/app/contacts/duplicates')}>{labels.leadBoard.duplicates}</DropdownItem>}
                {can('leads.delete') && <DropdownItem onClick={() => setOpen('restore')}>{p.restore}</DropdownItem>}
              </DropdownItemGroup>
              <DropdownItemGroup hasSeparator>
                {can('settings.workspace') && view !== 'board' && <DropdownItem onClick={() => navigate('/app/leads?view=board&stages=1')}>{p.editStages}</DropdownItem>}
                {view === 'board' && <DropdownItem onClick={() => setOpen('cards')}>{labels.cardFields.title}</DropdownItem>}
                {can('settings.workspace') && <DropdownItem onClick={() => navigate('/app/settings/close-reasons')}>{labels.pipelineView.manageLostReasons}</DropdownItem>}
                {can('reports.view') && <DropdownItem onClick={() => navigate('/app/reports/lost')}>{labels.lost.openReport}</DropdownItem>}
              </DropdownItemGroup>
            </DropdownMenu>
          </span>
        }
      />
      <ErrorNotice error={mover.error} />
      <div className="list-panel">
        {view === 'forecast' ? (
          <Forecast pipeline={pipeline} pick={<PipelinePick pipelines={pipelines} value={pipeline.id} onChange={(id) => set('pipeline', id)} />} />
        ) : (
          <DataTable
            id="leads"
            storeId="lead-path"
            noun={(n) => (n === 1 ? '1 lead' : `${n} leads`)}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => x.to}
            exportName="leads"
            search={{ value: search, onChange: setSearch, placeholder: t.search }}
            toolbar={view === 'board' && <span className="quick-actions"><PipelineChoice path={path.data} pipeline={pipeline} onChange={(id) => set('pipeline', id)} /></span>}
            instead={(list) =>
              // The lists of leads that ended stay a table: they have no stage left to show on a board.
              view === 'board' && (!list.length || list.some((x) => x.kind === 'open')) ? (
                <>
                <EmptyPipeline rows={path.data!.leads} pipeline={pipeline} pipelines={pipelines} onNew={canAdd ? () => set('create', '1') : undefined} />
                <LeadsBoard rows={list} path={path.data!} pipeline={pipeline} ended={ended} mayMove={mover.mayMove} onMove={mover.move} onOpenList={(kind) => navigate(listLink('/app/leads', { filters: [state(kind === 'won' ? 'won' : kind), ...(pipelines.length > 1 ? [{ col: 'pipeline', op: 'in' as const, value: pipeline.name }] : [])] }))} />
                </>
              ) : null
            }
            empty={q ? <EmptyState header={t.noSearch(q)} primaryAction={<Button onClick={() => { setSearch(''); setQ(''); }}>{t.clearSearch}</Button>} /> : <EmptyState header={l.empty} description={canAdd ? l.emptyBody : undefined} primaryAction={canAdd ? <Button appearance="primary" onClick={() => set('create', '1')}>{l.newTitle}</Button> : undefined} secondaryAction={can('settings.workspace') ? <Button onClick={() => navigate('/app/settings/lead-sources')}>{labels.emptyFlow.connectSource}</Button> : undefined} />}
            defaultView="open"
            boxes={['', 'open', 'overdue', 'booked', 'lost']}
            views={[
              { key: 'open', label: p.lists.open, state: { filters: [state('open')] } },
              { key: 'mine', label: p.lists.mine, state: { filters: [state('open'), { col: 'owner', op: 'in', value: user?.name ?? '' }] } },
              ...(path.data.early.length ? [{ key: 'new', label: p.lists.new, state: { filters: [{ col: 'status', op: 'in' as const, value: labelOf(options?.statuses, 'new') }] } }] : []),
              { key: 'overdue', label: p.lists.overdue, state: { filters: [{ col: 'followState', op: 'in', value: t.follow.overdue! }] } },
              { key: 'booked', label: p.states.won, state: { filters: [state('won')] } },
              ...(path.data.early.length ? [{ key: 'not_now', label: p.notNow, state: { filters: [state('not_now')] } }] : []),
              { key: 'lost', label: p.lost, state: { filters: [state('lost')] } },
            ]}
            quick={['owner', 'status', 'followState', 'source', 'created', 'priority', ...(pipelines.length > 1 && view !== 'board' ? ['pipeline'] : [])]}
            defaultSort={{ key: 'followUp', dir: 1 }}
            columns={[
              { key: 'name', label: t.col.name!, fixed: true, value: (x) => x.name, render: (x) => <NameCell lead={x} /> },
              { key: 'requirement', label: t.col.requirement!, value: (x) => wantOf(x, options), render: (x) => {
                const budget = labelOf(options?.budgets, x.budget);
                const where = x.locality ?? x.city;
                return <span className="lead-want"><span>{[wantOf(x, options), where].filter(Boolean).join(', ')}</span>{budget && x.value == null && <span className="cell-sub">{budget}</span>}</span>;
              } },
              { key: 'status', label: p.stage, value: shownStage, sortBy: (x) => stageNames.indexOf(shownStage(x)), filter: stageNames.map((n) => ({ value: n, label: n })), render: (x) => <StageTag lead={x} /> },
              ...(seesMoney ? [{ key: 'value', label: p.value, align: 'end' as const, value: (x: PathRow) => x.value, filter: 'number' as const, render: (x: PathRow) => (x.dealId && x.kind === 'open' && can('deals.edit') ? <InlineEdit label={p.value} type="money" display={x.value != null ? inrShort(x.value) : ''} initial={x.value != null ? String(x.value) : ''} onSave={(v) => patchDeal(x, { value: v ? Number(v) : null })} /> : x.value != null ? inrShort(x.value) : null) }] : []),
              // Open leads with nothing planned come first, then the most overdue, then the soonest.
              { key: 'followUp', label: p.next, value: (x) => x.nextAt, sortBy: (x) => { const st = nextState(x); return st === 'closed' ? Number.MAX_SAFE_INTEGER : st === 'none' ? 0 : new Date(x.nextAt!).getTime(); }, filter: 'date', render: (x) => <NextStep lead={x} /> },
              { key: 'owner', label: t.col.owner!, value: (x) => x.ownerName, filter: 'people', render: (x) => (x.ownerName ? <Initials name={x.ownerName} small /> : <span className="cell-sub">{l.unassigned}</span>) },
              { key: 'source', label: t.col.source!, value: (x) => labelOf(options?.sources, x.source), filter: opts(options?.sources), secondary: true, render: (x) => labelOf(options?.sources, x.source) },
              { key: 'created', label: t.col.created!, value: (x) => x.createdAt, filter: 'date', secondary: true, render: (x) => <span className="cell-sub">{formatDate(x.createdAt)}</span> },
              // There to add, sort and filter by.
              { key: 'state', label: p.state, hidden: true, value: (x) => p.states[x.kind], filter: Object.values(p.states).map((v) => ({ value: v, label: v })), render: (x) => p.states[x.kind] },
              { key: 'followState', label: t.follow.label!, hidden: true, value: (x) => t.follow[nextState(x)]!, filter: (['none', 'overdue', 'today', 'later'] as const).map((k) => ({ value: t.follow[k]!, label: t.follow[k]! })), render: (x) => t.follow[nextState(x)] },
              { key: 'phone', label: t.col.phone!, hidden: true, value: (x) => x.phone, render: (x) => formatPhone(x.phone) },
              { key: 'city', label: t.col.city!, hidden: true, value: (x) => [x.locality, x.city].filter(Boolean).join(', '), render: (x) => [x.locality, x.city].filter(Boolean).join(', ') },
              { key: 'budget', label: t.col.budget!, hidden: true, value: (x) => labelOf(options?.budgets, x.budget), sortBy: (x) => (x.budget ? (options?.budgets ?? []).findIndex((o) => o.key === x.budget) : null), filter: opts(options?.budgets), render: (x) => labelOf(options?.budgets, x.budget) },
              { key: 'priority', label: t.col.priority!, hidden: true, value: (x) => labelOf(options?.priorities, x.priority), filter: opts(options?.priorities), render: (x) => labelOf(options?.priorities, x.priority) },
              ...(seesMoney ? [{ key: 'close', label: p.bookingDate, hidden: true, value: (x: PathRow) => x.expectedCloseDate, filter: 'date' as const, render: (x: PathRow) => (x.expectedCloseDate ? formatDate(x.expectedCloseDate) : '') }] : []),
              { key: 'pipeline', label: labels.deals.pipeline, hidden: true, value: (x) => pipelines.find((y) => y.id === x.stagesId)?.name, filter: pipelines.map((y) => ({ value: y.name, label: y.name })), render: (x) => pipelines.find((y) => y.id === x.stagesId)?.name },
              { key: 'reason', label: p.reason, hidden: true, value: (x) => x.lostReason, render: (x) => x.lostReason },
              { key: 'lostTo', label: p.wentWith, hidden: true, value: (x) => x.lostTo, render: (x) => x.lostTo },
              { key: 'backOn', label: p.contactAgain, hidden: true, value: (x) => x.backOn, filter: 'date', render: (x) => (x.backOn ? formatDate(x.backOn) : '') },
              ...custom,
            ]}
            rowActions={(x) => (
              <span className="quick-actions">
                {!x.phone && x.email && <LinkIconButton spacing="compact" href={`mailto:${x.email}`} icon={EmailIcon} label={`${labels.leadRecord.email} ${x.name}`} />}
                {x.phone && <LinkIconButton spacing="compact" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${l.call} ${x.name}`} />}
                {x.phone && <LinkIconButton spacing="compact" href={whatsappUrl(x.phone)} target="_blank" icon={WhatsappIcon} label={`${l.whatsapp} ${x.name}`} />}
              </span>
            )}
            bulk={[
              ...(can('leads.edit') || can('deals.edit')
                ? [
                    { label: t.bulkOwner, people: true, run: (list: PathRow[], v?: string) => bulk(list, 'owner', v ?? null) },
                    { label: p.moveTo, choices: stageChoices.map(({ value, label }) => ({ value, label })), run: async (list: PathRow[], v?: string) => {
                      const to = stageChoices.find((c) => c.value === v)!;
                      const { done, left } = await mover.moveMany(list, to.to);
                      toast(p.movedMany(done, to.label), left.length ? { kind: 'warning', description: p.notMoved(left) } : {});
                    } },
                    ...(pipelines.length > 1
                      ? [{ label: p.toPipeline, choices: pipelines.map((x) => ({ value: x.id, label: x.name })), run: async (list: PathRow[], v?: string) => {
                          const to = pipelines.find((x) => x.id === v)!;
                          const { done, left } = await moveToPipeline(list, to);
                          await refreshLeads(client);
                          toast(p.movedMany(done, to.name), left.length ? { kind: 'warning', description: p.notMoved(left) } : {});
                        } }]
                      : []),
                    { label: t.bulkPriority, choices: (options?.priorities ?? []).map((x) => ({ value: x.key, label: x.label })), run: (list: PathRow[], v?: string) => bulk(list.filter((x) => x.leadId), 'priority', v ?? null) },
                  ]
                : []),
              ...(can('tasks.create') ? [{ label: labels.bulkTasks.action, run: () => undefined, dialog: (list: PathRow[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => (x.dealId ? { dealId: x.dealId } : { leadId: x.leadId! }))} noun={labels.bulkTasks.leads} onClose={done} /> }] : []),
              ...(can('campaigns.create') ? [{ label: labels.campaigns.bulk, run: (list: PathRow[]) => void navigate('/app/campaigns/new', { state: { audience: { who: 'leads', leadIds: list.flatMap((x) => (x.leadId ? [x.leadId] : [])) } } }) }] : []),
              ...(can('leads.delete') ? [{ label: labels.common.archive, confirm: p.archiveMany, run: (list: PathRow[]) => bulk(list, 'delete', null) }] : []),
            ]}
          />
        )}
      </div>
      {open === 'restore' && <RestoreRecordsPanel object="leads" onClose={() => { setOpen(null); void refreshLeads(client); }} />}
      {open === 'import' && <ImportWizard object="leads" options={{ sources: options?.sources ?? [] }} onClose={() => { setOpen(null); set('import', null); void refreshLeads(client); }} />}
      {open === 'cards' && <CardFieldsPanel pipelineId={pipeline.id} pipelineName={pipeline.name} onClose={() => setOpen(null)} />}
      {params.get('create') === '1' && <LeadCreatePanel pipelineId={view === 'board' && pipelines.length > 1 ? pipeline.id : undefined} onClose={() => set('create', null)} />}
      {mover.windows}
    </>
  );
}

/** Which pipeline's stages follow Contacted, for a firm with more than one. */
export function PipelinePick({ pipelines, value, onChange }: { pipelines: Array<{ id: string; name: string }>; value: string; onChange: (id: string) => void }) {
  if (pipelines.length < 2) return null;
  return <TextSelect label={labels.deals.pipeline} value={value} onChange={onChange} options={pipelines.map((x) => ({ key: x.id, label: x.name }))} />;
}

function NameCell({ lead: x }: { lead: PathRow }) {
  const options = useLeadOptions().data;
  return (
    <span className="lead-name">
      <span className="lead-name-row">
        <Link to={x.to} className="cell-main" onClick={(e) => e.stopPropagation()}>{x.name}</Link>
        {x.priority === 'hot' && x.kind === 'open' && <span className="pill pill-late pill-sm">{labelOf(options?.priorities, 'hot')}</span>}
      </span>
      <span className="cell-sub nowrap">{[x.ref, formatPhone(x.phone) || x.email].filter(Boolean).join(' · ')}</span>
    </span>
  );
}
