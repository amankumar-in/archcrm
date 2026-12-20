import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItem, DropdownItemCheckbox, DropdownItemCheckboxGroup, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ArrowDownIcon from '@atlaskit/icon/core/arrow-down';
import ArrowUpIcon from '@atlaskit/icon/core/arrow-up';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import CrossIcon from '@atlaskit/icon/core/cross';
import FilterIcon from '@atlaskit/icon/core/filter';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import { labels } from '../labels';
import { useConfirm } from './common';

const t = labels.table;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };

export type FilterKind = 'text' | 'number' | 'date' | Array<{ value: string; label: string }>;

export interface Column<R> {
  key: string;
  label: string;
  render: (row: R) => ReactNode;
  /** Plain value for sorting, filtering and export. Columns without one cannot be sorted or filtered. */
  value?: (row: R) => string | number | null | undefined;
  filter?: FilterKind;
  align?: 'end';
  /** Off until the person adds it from Edit columns. */
  hidden?: boolean;
  /** Always shown (the name column). */
  fixed?: boolean;
}

export interface BulkAction<R> {
  label: string;
  /** With choices, the button opens a menu (assign to a person, set a status) and run gets the picked value. */
  choices?: Array<{ value: string; label: string }>;
  run: (rows: R[], value?: string) => Promise<unknown> | void;
  /** Asks first, naming how many records it touches. */
  confirm?: string;
}

type Op = 'contains' | 'is' | 'not' | 'empty' | 'filled' | 'gt' | 'lt' | 'before' | 'after' | 'lastDays';
interface Condition {
  col: string;
  op: Op;
  value: string;
}
interface ViewState {
  filters: Condition[];
  match: 'all' | 'any';
  sort: { key: string; dir: 1 | -1 } | null;
  cols: string[] | null;
}
interface SavedView {
  id: string;
  name: string;
  query: string;
  shared: boolean;
  mine: boolean;
}

const EMPTY: ViewState = { filters: [], match: 'all', sort: null, cols: null };
const opsFor = (k: FilterKind): Op[] => (Array.isArray(k) ? ['is', 'not', 'empty', 'filled'] : k === 'number' ? ['gt', 'lt', 'is', 'empty', 'filled'] : k === 'date' ? ['lastDays', 'after', 'before', 'empty', 'filled'] : ['contains', 'is', 'empty', 'filled']);
const needsValue = (op: Op) => op !== 'empty' && op !== 'filled';

function test(raw: string | number | null | undefined, c: Condition, kind: FilterKind) {
  const blank = raw === null || raw === undefined || raw === '';
  if (c.op === 'empty') return blank;
  if (c.op === 'filled') return !blank;
  if (blank) return c.op === 'not';
  if (kind === 'number') {
    const n = Number(raw);
    const v = Number(c.value);
    return c.op === 'gt' ? n > v : c.op === 'lt' ? n < v : n === v;
  }
  if (kind === 'date') {
    const d = new Date(String(raw)).getTime();
    if (c.op === 'lastDays') return d >= Date.now() - Number(c.value || 0) * 86_400_000;
    const v = new Date(c.value).getTime();
    return c.op === 'after' ? d >= v : d <= v + 86_399_999;
  }
  const s = String(raw).toLowerCase();
  const v = c.value.toLowerCase();
  return c.op === 'contains' ? s.includes(v) : c.op === 'not' ? s !== v : s === v;
}

const encode = (v: ViewState) => `v=${encodeURIComponent(JSON.stringify(v))}`;
const decode = (q: string): ViewState => {
  try {
    const raw = new URLSearchParams(q).get('v');
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as ViewState) } : EMPTY;
  } catch {
    return EMPTY;
  }
};

/**
 * The list table used on every index screen, modelled on HubSpot's index pages and Zoho Books lists:
 * saved view tabs, a filter builder (match all or any), sort on every column, Edit columns, row checkboxes with
 * bulk actions and "select all", export of what is shown, and pages of 25, 50 or 100.
 */
export function DataTable<R>({
  id,
  rows,
  columns,
  rowKey,
  rowHref,
  onRowClick,
  bulk = [],
  toolbar,
  exportName,
  empty,
  rowActions,
  noun,
}: {
  /** Module key: saved views and column choices are stored under it. */
  id: string;
  rows: R[];
  columns: Array<Column<R>>;
  rowKey: (row: R) => string;
  rowHref?: (row: R) => string;
  /** Instead of a link, open something in place (the task popup). */
  onRowClick?: (row: R) => void;
  bulk?: Array<BulkAction<R>>;
  /** Search box and quick filters, shown before the table tools. */
  toolbar?: ReactNode;
  exportName?: string;
  empty?: ReactNode;
  /** Buttons shown at the end of a row while it is hovered (HubSpot's Preview, Zoho's row actions). */
  rowActions?: (row: R) => ReactNode;
  noun: (n: number) => string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const storeKey = `archcrm.table.${id}`;
  const [state, setState] = useState<ViewState>(() => {
    try {
      return { ...EMPTY, ...(JSON.parse(localStorage.getItem(storeKey) ?? 'null') as Partial<ViewState>) };
    } catch {
      return EMPTY;
    }
  });
  const [viewId, setViewId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);

  const views = useQuery({ queryKey: ['views', id], queryFn: () => api<{ views: SavedView[] }>(`/api/views?module=${id}`) });
  const update = (patch: Partial<ViewState>) => {
    const next = { ...state, ...patch };
    setState(next);
    localStorage.setItem(storeKey, JSON.stringify(next));
    setPage(1);
    setSelected(new Set());
    setAllMatching(false);
  };

  const visible = columns.filter((c) => c.fixed || (state.cols ? state.cols.includes(c.key) : !c.hidden));
  const byKey = new Map(columns.map((c) => [c.key, c]));

  const filtered = useMemo(() => {
    const active = state.filters.filter((f) => byKey.get(f.col)?.value && (!needsValue(f.op) || f.value !== ''));
    let list = rows;
    if (active.length) {
      list = rows.filter((r) => {
        const results = active.map((f) => {
          const col = byKey.get(f.col)!;
          return test(col.value!(r), f, col.filter ?? 'text');
        });
        return state.match === 'all' ? results.every(Boolean) : results.some(Boolean);
      });
    }
    const s = state.sort;
    const sortCol = s ? byKey.get(s.key) : undefined;
    if (s && sortCol?.value) {
      const get = sortCol.value;
      list = [...list].sort((a, b) => {
        const x = get(a);
        const y = get(b);
        if (x === y) return 0;
        if (x === null || x === undefined || x === '') return 1;
        if (y === null || y === undefined || y === '') return -1;
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en-IN', { numeric: true })) * s.dir;
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, state.filters, state.match, state.sort, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * pageSize, current * pageSize);
  const pickedRows = allMatching ? filtered : filtered.filter((r) => selected.has(rowKey(r)));
  const allOnPage = shown.length > 0 && shown.every((r) => selected.has(rowKey(r)));
  const activeFilters = state.filters.filter((f) => !needsValue(f.op) || f.value !== '').length;

  const sortBy = (key: string) => {
    const s = state.sort;
    update({ sort: s?.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null });
  };

  const exportCsv = () => {
    const cols = visible.filter((c) => c.value);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => esc(c.label)).join(','), ...(pickedRows.length ? pickedRows : filtered).map((r) => cols.map((c) => esc(c.value!(r))).join(','))];
    const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName ?? id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runBulk = async (b: BulkAction<R>, value?: string) => {
    const list = pickedRows;
    if (b.confirm && !(await askConfirm({ title: b.confirm, body: t.confirmCount(noun(list.length)), action: b.label }))) return;
    setBusy(true);
    try {
      await b.run(list, value);
      setSelected(new Set());
      setAllMatching(false);
    } finally {
      setBusy(false);
    }
  };

  const saved = views.data?.views ?? [];
  const openView = (v: SavedView | null) => {
    setViewId(v?.id ?? null);
    update(v ? decode(v.query) : EMPTY);
  };
  const activeView = saved.find((v) => v.id === viewId);
  const changed = activeView ? activeView.query !== encode(state) : state.filters.length > 0 || state.sort !== null || state.cols !== null;

  return (
    <div className="dt">
      <div className="dt-views" role="tablist" aria-label={t.views}>
        <button type="button" role="tab" aria-selected={!viewId} className={!viewId ? 'dt-view is-active' : 'dt-view'} onClick={() => openView(null)}>
          {t.allRecords}
        </button>
        {saved.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={viewId === v.id} className={viewId === v.id ? 'dt-view is-active' : 'dt-view'} onClick={() => openView(v)}>
            {v.name}
          </button>
        ))}
        {changed && naming === null && (
          <Button appearance="subtle" spacing="compact" onClick={() => setNaming(activeView?.mine ? activeView.name : '')}>
            {activeView?.mine ? t.updateView : t.saveView}
          </Button>
        )}
        {naming !== null && (
          <form
            className="dt-name"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!naming.trim()) return;
              if (activeView?.mine && naming.trim() === activeView.name) {
                await api(`/api/views/${activeView.id}`, { method: 'DELETE' });
              }
              const res = await api<{ view: SavedView }>('/api/views', { method: 'POST', json: { module: id, name: naming.trim(), query: encode(state), shared: false } });
              await queryClient.invalidateQueries({ queryKey: ['views', id] });
              setViewId(res.view?.id ?? null);
              setNaming(null);
            }}
          >
            <Textfield isCompact autoFocus aria-label={t.viewName} placeholder={t.viewName} value={naming} onChange={(e) => setNaming(e.currentTarget.value)} />
            <Button type="submit" spacing="compact" appearance="primary">
              {labels.common.save}
            </Button>
            <Button spacing="compact" appearance="subtle" onClick={() => setNaming(null)}>
              {labels.common.cancel}
            </Button>
          </form>
        )}
        {activeView?.mine && naming === null && (
          <Button
            appearance="subtle"
            spacing="compact"
            onClick={async () => {
              await api(`/api/views/${activeView.id}`, { method: 'DELETE' });
              await queryClient.invalidateQueries({ queryKey: ['views', id] });
              openView(null);
            }}
          >
            {t.deleteView}
          </Button>
        )}
      </div>

      <div className="toolbar dt-toolbar">
        {toolbar}
        <Button iconBefore={FilterIcon} isSelected={showFilters || activeFilters > 0} onClick={() => setShowFilters((x) => !x)}>
          {activeFilters ? t.filtersCount(activeFilters) : t.filters}
        </Button>
        {activeFilters > 0 && (
          <Button appearance="subtle" onClick={() => update({ filters: [] })}>
            {t.clearAll}
          </Button>
        )}
        <span className="spacer" />
        <DropdownMenu<HTMLButtonElement>
          placement="bottom-end"
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef}>
              {t.columns}
            </Button>
          )}
        >
          <DropdownItemCheckboxGroup id={`${id}-columns`}>
            {columns
              .filter((c) => !c.fixed)
              .map((c) => (
                <DropdownItemCheckbox
                  key={c.key}
                  id={c.key}
                  isSelected={visible.includes(c)}
                  onClick={() => {
                    const now = visible.filter((x) => !x.fixed).map((x) => x.key);
                    update({ cols: now.includes(c.key) ? now.filter((k) => k !== c.key) : columns.filter((x) => x.key === c.key || now.includes(x.key)).map((x) => x.key) });
                  }}
                >
                  {c.label}
                </DropdownItemCheckbox>
              ))}
          </DropdownItemCheckboxGroup>
        </DropdownMenu>
        <Button onClick={exportCsv}>{t.export}</Button>
      </div>

      {showFilters && (
        <div className="dt-filters" role="group" aria-label={t.filters}>
          <div className="dt-match">
            <span>{t.matchLead}</span>
            <div className="seg" role="group" aria-label={t.match}>
              {(['all', 'any'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={state.match === m} className={state.match === m ? 'is-on' : undefined} onClick={() => update({ match: m })}>
                  {m === 'all' ? t.matchAll : t.matchAny}
                </button>
              ))}
            </div>
          </div>
          {state.filters.map((f, i) => {
            const col = byKey.get(f.col);
            const kind = col?.filter ?? 'text';
            const colOptions = columns.filter((c) => c.value).map((c) => ({ value: c.key, label: c.label }));
            const opOptions = opsFor(kind).map((o) => ({ value: o, label: t.ops[o] }));
            const set = (patch: Partial<Condition>) => update({ filters: state.filters.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="dt-filter-row">
                <div className="dt-filter-col">
                  <Select aria-label={t.field} options={colOptions} value={colOptions.find((o) => o.value === f.col) ?? null} onChange={(o) => o && set({ col: o.value, op: opsFor(byKey.get(o.value)?.filter ?? 'text')[0]!, value: '' })} {...sel} />
                </div>
                <div className="dt-filter-op">
                  <Select aria-label={t.operator} options={opOptions} value={opOptions.find((o) => o.value === f.op) ?? null} onChange={(o) => o && set({ op: o.value })} {...sel} />
                </div>
                {needsValue(f.op) && (
                  <div className="dt-filter-value">
                    {Array.isArray(kind) ? (
                      <Select aria-label={t.value} options={kind} value={kind.find((o) => o.value === f.value) ?? null} onChange={(o) => set({ value: o?.value ?? '' })} {...sel} />
                    ) : (
                      <Textfield
                        isCompact
                        aria-label={t.value}
                        type={kind === 'date' && f.op !== 'lastDays' ? 'date' : kind === 'number' || f.op === 'lastDays' ? 'number' : 'text'}
                        placeholder={f.op === 'lastDays' ? t.days : ''}
                        value={f.value}
                        onChange={(e) => set({ value: e.currentTarget.value })}
                      />
                    )}
                  </div>
                )}
                <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeFilter} onClick={() => update({ filters: state.filters.filter((_, j) => j !== i) })} />
              </div>
            );
          })}
          <div>
            <Button
              spacing="compact"
              onClick={() => {
                const first = columns.find((c) => c.value);
                if (first) update({ filters: [...state.filters, { col: first.key, op: opsFor(first.filter ?? 'text')[0]!, value: '' }] });
              }}
            >
              {t.addFilter}
            </Button>
          </div>
        </div>
      )}

      {pickedRows.length > 0 && (
        <div className="bulkbar" role="region" aria-label={t.selected(pickedRows.length)}>
          <strong>{t.selected(pickedRows.length)}</strong>
          {!allMatching && allOnPage && filtered.length > shown.length && (
            <Button appearance="subtle" spacing="compact" onClick={() => setAllMatching(true)}>
              {t.selectAll(noun(filtered.length))}
            </Button>
          )}
          {bulk.map((b) =>
            b.choices ? (
              <DropdownMenu<HTMLButtonElement>
                key={b.label}
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                  <Button {...props} ref={triggerRef} spacing="compact" isDisabled={busy}>
                    {b.label}
                  </Button>
                )}
              >
                <DropdownItemGroup>
                  {b.choices.map((c) => (
                    <DropdownItem key={c.value} onClick={() => void runBulk(b, c.value)}>
                      {c.label}
                    </DropdownItem>
                  ))}
                </DropdownItemGroup>
              </DropdownMenu>
            ) : (
              <Button key={b.label} spacing="compact" isDisabled={busy} onClick={() => void runBulk(b)}>
                {b.label}
              </Button>
            ),
          )}
          <Button spacing="compact" onClick={exportCsv}>
            {t.exportSelected}
          </Button>
          <span className="spacer" />
          <Button
            appearance="subtle"
            spacing="compact"
            onClick={() => {
              setSelected(new Set());
              setAllMatching(false);
            }}
          >
            {t.clearSelection}
          </Button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="dt-empty">{rows.length === 0 ? empty : <p className="muted">{t.noMatch}</p>}</div>
      ) : (
        <div className="table-wrap">
          <table className="dtable">
            <thead>
              <tr>
                <th className="col-check">
                  <Checkbox
                    aria-label={t.selectPage}
                    isChecked={allOnPage}
                    isIndeterminate={!allOnPage && shown.some((r) => selected.has(rowKey(r)))}
                    onChange={() => {
                      setAllMatching(false);
                      setSelected(allOnPage ? new Set() : new Set(shown.map(rowKey)));
                    }}
                  />
                </th>
                {visible.map((c) => (
                  <th key={c.key} className={c.align === 'end' ? 'r' : undefined} aria-sort={state.sort?.key === c.key ? (state.sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                    {c.value ? (
                      <button type="button" className="th-sort" onClick={() => sortBy(c.key)}>
                        {c.label}
                        {state.sort?.key === c.key && (state.sort.dir === 1 ? <ArrowUpIcon label="" size="small" color="currentColor" /> : <ArrowDownIcon label="" size="small" color="currentColor" />)}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                {rowActions && <th aria-label={t.actions} />}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const key = rowKey(r);
                const on = allMatching || selected.has(key);
                return (
                  <tr key={key} className={`${rowHref || onRowClick ? 'is-clickable' : ''}${on ? ' is-selected' : ''}`} onClick={onRowClick ? () => onRowClick(r) : rowHref ? () => navigate(rowHref(r)) : undefined}>
                    <td className="col-check" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={t.selectRow}
                        isChecked={on}
                        onChange={() => {
                          setAllMatching(false);
                          const next = new Set(allMatching ? filtered.map(rowKey) : selected);
                          if (next.has(key)) next.delete(key);
                          else next.add(key);
                          setSelected(next);
                        }}
                      />
                    </td>
                    {visible.map((c) => (
                      <td key={c.key} className={c.align === 'end' ? 'num' : undefined}>
                        {c.render(r)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="dt-row-actions" onClick={(e) => e.stopPropagation()}>
                        {rowActions(r)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="table-foot">
        <span>{filtered.length ? t.range((current - 1) * pageSize + 1, Math.min(filtered.length, current * pageSize), noun(filtered.length)) : noun(0)}</span>
        <span className="dt-pager">
          <span className="dt-size">
            <Select
              aria-label={t.perPage}
              options={[25, 50, 100].map((n) => ({ value: n, label: t.perPageN(n) }))}
              value={{ value: pageSize, label: t.perPageN(pageSize) }}
              onChange={(o) => {
                if (!o) return;
                setPageSize(o.value);
                setPage(1);
              }}
              {...sel}
              menuPlacement="top"
            />
          </span>
          <IconButton spacing="compact" icon={ChevronLeftIcon} label={t.prev} isDisabled={current <= 1} onClick={() => setPage(current - 1)} />
          <span>{t.pageOf(current, pages)}</span>
          <IconButton spacing="compact" icon={ChevronRightIcon} label={t.next} isDisabled={current >= pages} onClick={() => setPage(current + 1)} />
        </span>
      </div>
      {confirmDialog}
    </div>
  );
}
