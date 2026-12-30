import { ViewDialog } from './ViewDialog';
import { FilterSheet, narrowing, type FilterGroup } from './FilterSheet';
import { ChipRow, PhoneListBar } from './Phone';
import { SavedViewsContext, ViewPicker } from './ViewPicker';
import { useIsMobile } from '../shell/use-is-mobile';
import { useSession } from '../session/SessionProvider';
import { PeopleGroupIcon } from '../ui/icons';
import { useBranches } from '../lib/branches';
import { rememberList } from '../lib/list-nav';
import Button, { IconButton } from '../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { toast } from './Toast';
import { SelectField, TextField } from './fields';
import { PeopleMenu, PersonSelect, usePeopleText } from './People';
import { usePeople } from '../lib/people';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import { DropdownItem, DropdownItemCheckbox, DropdownItemCheckboxGroup, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { AddIcon } from '../ui/icons';
import { ArrowDownIcon } from '../ui/icons';
import { ArrowLeftIcon } from '../ui/icons';
import { ArrowRightIcon } from '../ui/icons';
import { ArrowUpIcon } from '../ui/icons';
import { ChevronDownIcon } from '../ui/icons';
import { ChevronLeftIcon } from '../ui/icons';
import { ChevronRightIcon } from '../ui/icons';
import { CrossIcon } from '../ui/icons';
import { CopyIcon } from '../ui/icons';
import { DayPick } from './DayPick';
import { DeleteIcon } from '../ui/icons';
import { createPortal } from 'react-dom';
import { EyeOpenStrikethroughIcon as EyeOffIcon } from '../ui/icons';
import { FilterIcon } from '../ui/icons';
import { SearchIcon } from '../ui/icons';
import { SettingsIcon } from '../ui/icons';
import { ShowMoreHorizontalIcon } from '../ui/icons';
import { SortAscendingIcon as SortAscIcon } from '../ui/icons';
import { SortDescendingIcon as SortDescIcon } from '../ui/icons';
import EmptyState from '@atlaskit/empty-state';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useMemo, useState, type ReactNode, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../lib/api';
import { labels } from '../labels';
import { useConfirm } from './common';

const t = labels.table;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };

export type FilterKind = 'text' | 'number' | 'date' | 'people' | Array<{ value: string; label: string }>;

export interface Column<R> {
  key: string;
  label: string;
  render: (row: R) => ReactNode;
  /** Plain value for sorting, filtering and export. Columns without one cannot be sorted or filtered. */
  value?: (row: R) => string | number | null | undefined;
  /** Sort by this instead of the value, such as a budget band's place in the list rather than its text. */
  sortBy?: (row: R) => number | null | undefined;
  filter?: FilterKind;
  align?: 'end';
  /** Off until the person adds it from Edit columns. */
  hidden?: boolean;
  /** Always shown (the name column). */
  fixed?: boolean;
  /** Left out below a wide laptop screen, so the money columns at the end stay in view on a tablet. */
  secondary?: boolean;
  /** Also left out on a tablet (below 1024 px). */
  tabletHidden?: boolean;
}

export interface BulkAction<R> {
  label: string;
  /** With choices, the button opens a menu (assign to a person, set a status) and run gets the picked value. */
  choices?: Array<{ value: string; label: string }>;
  /** Pick a person from the people list instead; run gets their id. */
  people?: boolean;
  /** Return a sentence to say what was done; the table shows it. */
  run: (rows: R[], value?: string) => Promise<unknown> | void;
  /** Asks first, naming how many records it touches. */
  confirm?: string;
  /** The picked rows this action can change, where it is not all of them: the question counts only these. */
  applies?: (row: R) => boolean;
  /** Nothing is destroyed: the question's button is the ordinary blue one. */
  safe?: boolean;
  /** Opens a dialog of its own (Create tasks) with the picked rows; call done(true) after it saved to clear the selection. */
  dialog?: (rows: R[], done: (saved: boolean) => void) => ReactNode;
}

type Op = 'contains' | 'is' | 'not' | 'empty' | 'filled' | 'gt' | 'lt' | 'before' | 'after' | 'lastDays' | 'nextDays' | 'in';
export interface Condition {
  col: string;
  op: Op;
  value: string;
  /** Advanced filter group: conditions in a group must all match; any group may match (HubSpot's AND / OR). */
  group?: number;
  /** Set by a quick-filter pill: always required, on top of the groups. */
  quick?: boolean;
}
export interface ViewState {
  filters: Condition[];
  match: 'all' | 'any';
  sort: { key: string; dir: 1 | -1 } | null;
  cols: string[] | null;
  /** The list's own view (Accepted, Overdue) a saved view was made on. */
  own?: string;
}
export interface SavedView {
  id: string;
  name: string;
  query: string;
  shared: boolean;
  sharedWith: string[];
  /** Who made it. */
  by: string | null;
  mine: boolean;
  canEdit: boolean;
}

/** Whoever is looking, so one shared view shows each person their own records. */
const ME = [{ value: 'me', label: labels.leads.me }];
const EMPTY: ViewState = { filters: [], match: 'all', sort: null, cols: null };
const opsFor = (k: FilterKind): Op[] => (Array.isArray(k) || k === 'people' ? ['is', 'not', 'empty', 'filled'] : k === 'number' ? ['gt', 'lt', 'is', 'empty', 'filled'] : k === 'date' ? ['lastDays', 'nextDays', 'after', 'before', 'empty', 'filled'] : ['contains', 'is', 'empty', 'filled']);
/** A filter set from the row of filters, not from the panel of rules. */
const fromRow = (f: Condition, keys: Set<string>) => Boolean(f.quick) || ((f.op === 'in' || f.op === 'lastDays' || f.op === 'nextDays') && f.group === undefined && keys.has(f.col));
const needsValue = (op: Op) => op !== 'empty' && op !== 'filled';
/** Page numbers as HubSpot shows them: the first, the last and up to two either side of the current one. */
function pageList(current: number, pages: number): Array<number | '…'> {
  const out: Array<number | '…'> = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - current) <= 2 || pages <= 9) out.push(i);
    else if (out[out.length - 1] !== '…') out.push('…');
  }
  return out;
}
const QUICK_DAYS = [1, 7, 30, 90];

function test(raw: string | number | null | undefined, c: Condition, kind: FilterKind) {
  const blank = raw === null || raw === undefined || raw === '';
  if (c.op === 'empty') return blank;
  if (c.op === 'filled') return !blank;
  if (blank) return c.op === 'not';
  if (c.op === 'in') {
    // A cell may hold several values (tags), listed with commas.
    const parts = String(raw).split(', ');
    return c.value.split('|').some((v) => parts.includes(v));
  }
  if (kind === 'number') {
    const n = Number(raw);
    const v = Number(c.value);
    return c.op === 'gt' ? n > v : c.op === 'lt' ? n < v : n === v;
  }
  if (kind === 'date') {
    const d = new Date(String(raw)).getTime();
    if (c.op === 'lastDays' || c.op === 'nextDays') {
      // Whole days, today among them: "Last 7 days" ends today and "Next 7 days" starts today.
      const today = new Date().setHours(0, 0, 0, 0);
      const n = Math.max(1, Number(c.value || 0));
      const from = new Date(today);
      const to = new Date(today);
      if (c.op === 'lastDays') from.setDate(from.getDate() - n + 1);
      else to.setDate(to.getDate() + n - 1);
      return d >= from.getTime() && d <= to.getTime() + 86_399_999;
    }
    // A day alone means that day where the person is, not from midnight UTC.
    const v = new Date(c.value.length === 10 ? `${c.value}T00:00:00` : c.value).getTime();
    return c.op === 'after' ? d >= v : d <= v + 86_399_999;
  }
  const s = String(raw).toLowerCase();
  const v = c.value.toLowerCase();
  return c.op === 'contains' ? s.includes(v) : c.op === 'not' ? s !== v : s === v;
}

const encode = (v: ViewState) => `v=${encodeURIComponent(JSON.stringify(v))}`;

/**
 * A link that opens a list with these filters applied (HubSpot's "Copy link to view", and every drill-down from a
 * chart or a count to the records behind it). The list reads ?dt= once and keeps it as its current view.
 */
export function listLink(path: string, view: Partial<ViewState>) {
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}dt=${encodeURIComponent(JSON.stringify({ ...EMPTY, ...view }))}`;
}
export const decode = (q: string): ViewState => {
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
  storeId,
  rows,
  columns: ownColumns,
  rowKey,
  rowHref,
  onRowClick,
  bulk = [],
  selectable = true,
  toolbar,
  ownViews,
  exportName,
  empty,
  rowActions,
  noun,
  views: builtIn = [],
  quick: ownQuick = [],
  search,
  expand,
  groupBy = [],
  groupFixed,
  defaultGroup,
  defaultView,
  boxes,
  defaultSort,
  instead,
  phone,
}: {
  /** Module key: saved views and column choices are stored under it. */
  id: string;
  /** Where this browser keeps the last view, when a list changed so much that the old one no longer fits. */
  storeId?: string;
  rows: R[];
  columns: Array<Column<R>>;
  rowKey: (row: R) => string;
  rowHref?: (row: R) => string;
  /** Instead of a link, open something in place (the task popup). */
  onRowClick?: (row: R) => void;
  bulk?: Array<BulkAction<R>>;
  /** False where there is nothing to do with picked rows: no tick boxes. */
  selectable?: boolean;
  /** Search box and quick filters, shown before the table tools. */
  toolbar?: ReactNode;
  /** The toolbar has its own list of views, "All" included, so the table's All tab shows only beside saved views. */
  ownViews?: boolean;
  exportName?: string;
  empty?: ReactNode;
  /** Buttons shown at the end of a row while it is hovered (HubSpot's Preview, Zoho's row actions). */
  rowActions?: (row: R) => ReactNode;
  noun: (n: number) => string;
  /** Built-in view tabs after "All" (HubSpot's My contacts, Unassigned contacts). */
  views?: Array<{ key: string; label: string; state: Partial<ViewState> }>;
  /** Columns shown as quick filter buttons under the search (HubSpot's Contact owner, Create date, Lead status). */
  quick?: string[];
  search?: { value: string; onChange: (v: string) => void; placeholder: string };
  /** A row that opens below to show what the record is linked to (HubSpot's expand arrow). */
  expand?: (row: R) => ReactNode;
  /** Jira's Group: ways to group rows under headings (status, assignee, linked record); one is picked in the toolbar. */
  groupBy?: Array<{ key: string; label: string; of: (row: R) => { key: string; label: ReactNode; order?: number } }>;
  /** The list is always read under these headings, so there is nothing to choose. */
  groupFixed?: boolean;
  defaultGroup?: string;
  /** The built-in view a person lands on the first time (HubSpot opens a useful view, not everything). */
  defaultView?: string;
  /** Built-in views shown as a boxed pipeline across the top, in this order; '' is All. The rest stay tabs. */
  boxes?: string[];
  /** How the list is ordered until the person picks something else (the column they work from). */
  defaultSort?: { key: string; dir: 1 | -1 };
  /** Draws the rows the filters let through another way (a board) under the same lists, search and filters. Null keeps the table. */
  instead?: (rows: R[]) => ReactNode;
  /** On a phone: cards in place of the table, under the same lists and the same filter choices. */
  phone?: {
    list: (rows: R[]) => ReactNode;
    /** The list's own picker of lists, where it has one; otherwise the table's saved and ready-made lists. */
    picker?: ReactNode;
    search?: { value: string; onChange: (v: string) => void; placeholder: string };
    /** What narrows the list from outside the table (a link's address), as words that can be taken off. */
    chips?: Array<{ key: string; label: string; onRemove: () => void }>;
  };
}) {
  const isMobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Every list whose records belong to a branch gets the Branch column and filter, once there is more than one.
  const { branches, several, nameOf: branchName } = useBranches();
  const branchOf = (r: R) => branchName((r as { branchId?: string | null }).branchId) || null;
  const byBranch = several && rows.some((r) => 'branchId' in (r as object));
  const columns: Array<Column<R>> = byBranch
    ? [...ownColumns, { key: 'branch', label: labels.branches.one, value: branchOf, filter: branches.map((b) => ({ value: b.name, label: b.name })), render: (r) => <span className="nowrap">{branchOf(r)}</span> }]
    : ownColumns;
  // Every list offers its own columns to filter by, so Filter never opens on nothing. A list may name the ones that matter most.
  const choices = columns.filter((c) => c.value && c.filter && c.filter !== 'text' && c.filter !== 'number' && !(Array.isArray(c.filter) && c.filter.length < 2)).map((c) => c.key);
  const quick = ownQuick.length ? (byBranch ? [...ownQuick, 'branch'] : ownQuick) : choices.slice(0, 7);
  const canFilter = columns.some((c) => c.value && c.filter);
  const [askConfirm, confirmDialog] = useConfirm();
  const storeKey = `archcrm.table.${storeId ?? id}`;
  const [state, setState] = useState<ViewState>(() => {
    // A drill-down or a copied view link (?dt=) wins over the last view kept in this browser.
    const fromLink = new URLSearchParams(window.location.search).get('dt');
    if (fromLink) {
      try {
        return { ...EMPTY, ...(JSON.parse(fromLink) as Partial<ViewState>) };
      } catch {
        /* fall back to the kept view */
      }
    }
    const first = defaultView ? builtIn.find((v) => v.key === defaultView) : undefined;
    try {
      const kept = localStorage.getItem(storeKey);
      if (!kept && first) return { ...EMPTY, ...first.state };
      return { ...EMPTY, ...(JSON.parse(kept ?? 'null') as Partial<ViewState>) };
    } catch {
      return EMPTY;
    }
  });
  // The open view tab is kept with the filters, so after a reload the tab and the rows agree.
  const [openedFromLink] = useState(() => Boolean(new URLSearchParams(window.location.search).get('dt')));
  const [viewId, setViewIdRaw] = useState<string | null>(() => {
    // A link to exactly what a ready-made list shows opens that list, so its tab says where you are.
    if (new URLSearchParams(window.location.search).get('dt')) {
      const same = builtIn.find((v) => encode({ ...EMPTY, ...v.state }) === encode(state));
      return same ? `builtin:${same.key}` : null;
    }
    const kept = localStorage.getItem(`${storeKey}.view`);
    if (kept !== null) return kept || null;
    return !localStorage.getItem(storeKey) && defaultView ? `builtin:${defaultView}` : null;
  });
  const setViewId = (v: string | null) => {
    setViewIdRaw(v);
    if (!openedFromLink) localStorage.setItem(`${storeKey}.view`, v ?? '');
  };
  const [showFilters, setShowFilters] = useState(false);
  // The row of quick filters under the Filter button.
  const [showQuick, setShowQuick] = useState(false);
  // Esc closes the panel, as every side panel should.
  useEffect(() => {
    if (!showFilters) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowFilters(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFilters]);
  const QUICK_KEYS = new Set(quick);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [busy, setBusy] = useState(false);
  const [viewDialog, setViewDialog] = useState<'new' | 'edit' | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());

  const views = useQuery({ queryKey: ['views', id], queryFn: () => api<{ views: SavedView[] }>(`/api/views?module=${id}`) });
  const update = (patch: Partial<ViewState>) => {
    const next = { ...state, ...patch };
    setState(next);
    // A list opened from a link elsewhere (a project's quotations) keeps its filters for this visit only, so the
    // sidebar link still opens the person's own view (HubSpot: drill-down filters don't stick to the main list).
    if (!openedFromLink) localStorage.setItem(storeKey, JSON.stringify(next));
    setPage(1);
    setSelected(new Set());
    setAllMatching(false);
  };
  // A link with ?dt= opened the list on that view (read in the initial state above); clean it from the address.
  const [urlParams, setUrlParams] = useSearchParams();
  const linked = urlParams.get('dt');
  useEffect(() => {
    if (linked) setUrlParams((p) => { p.delete('dt'); return p; }, { replace: true });
  }, [linked, setUrlParams]);


  const ordered = state.cols ? [...columns.filter((c) => c.fixed), ...state.cols.map((k) => columns.find((c) => c.key === k && !c.fixed)).filter((c): c is Column<R> => Boolean(c))] : columns;
  // A column nothing on the list has a value for is left out, unless this person chose their columns themselves.
  const filled = (c: (typeof ordered)[number]) => !c.value || rows.some((r) => { const v = c.value!(r); return v !== null && v !== undefined && v !== ''; });
  const visible = ordered.filter((c) => c.fixed || (state.cols ? state.cols.includes(c.key) : !c.hidden && (!rows.length || filled(c))));
  const moveCol = (key: string, by: -1 | 1) => {
    const keys = visible.filter((c) => !c.fixed).map((c) => c.key);
    const i = keys.indexOf(key);
    const j = i + by;
    if (i < 0 || j < 0 || j >= keys.length) return;
    [keys[i], keys[j]] = [keys[j]!, keys[i]!];
    update({ cols: keys });
  };
  const people = usePeople();
  const peopleText = usePeopleText();
  const me = useSession().user?.name ?? '';
  const byKey = new Map(columns.map((c) => [c.key, c]));

  /** The rows a set of filters lets through. One function, so a view tab's count is exactly what opening it shows. */
  const matchRows = (filters: Condition[], match: ViewState['match']) => {
    const active = filters.filter((f) => byKey.get(f.col)?.value && (!needsValue(f.op) || f.value !== ''));
    if (!active.length) return rows;
    // "Pune sales" or "Asha and their people" stands for the people in it today.
    const asNames = (f: Condition): Condition => (byKey.get(f.col)!.filter === 'people' && /(^|\|)(team:|under:|branch:|me(\||$))/.test(f.value) ? { ...f, op: f.op === 'is' ? 'in' : f.op, value: f.value.split('|').flatMap((v) => (v === 'me' ? [me] : /^(team|under|branch):/.test(v) ? people.expand(v).map(people.nameOf) : [v])).join('|') } : f);
    const named = new Map(active.map((f) => [f, asNames(f)]));
    const pass = (r: R, f: Condition) => {
      const c = named.get(f)!;
      const kind = byKey.get(f.col)!.filter ?? 'text';
      return c.op === 'not' && c.value.includes('|') ? !test(byKey.get(f.col)!.value!(r), { ...c, op: 'in' }, kind) : test(byKey.get(f.col)!.value!(r), c, kind);
    };
    const isQuick = (f: Condition) => fromRow(f, QUICK_KEYS);
    const required = active.filter(isQuick);
    const advanced = active.filter((f) => !isQuick(f));
    // Groups: AND inside a group, OR between groups. Older views with "match any" treat each condition as a group.
    const groups = new Map<number, Condition[]>();
    advanced.forEach((f, i) => {
      const g = f.group ?? (match === 'any' ? 1000 + i : 0);
      groups.set(g, [...(groups.get(g) ?? []), f]);
    });
    return rows.filter((r) => required.every((f) => pass(r, f)) && (groups.size === 0 || [...groups.values()].some((g) => g.every((f) => pass(r, f)))));
  };

  const filtered = useMemo(() => {
    let list = matchRows(state.filters, state.match);
    const s = state.sort ?? defaultSort ?? null;
    const sortCol = s ? byKey.get(s.key) : undefined;
    if (s && sortCol?.value) {
      const get = sortCol.sortBy ?? sortCol.value;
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
  }, [rows, state.filters, state.match, state.sort, columns, people]);

  // Grouping keeps the sort inside each group; groups follow their own order, then their name.
  const [groupKey, setGroupKey] = useState<string>(() => localStorage.getItem(`${storeKey}.group`) ?? defaultGroup ?? '');
  const grouper = groupBy.find((g) => g.key === groupKey);
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const groupedRows = useMemo(() => {
    if (!grouper) return filtered;
    const info = new Map(filtered.map((r) => [r, grouper.of(r)]));
    const nameOf = (r: R) => { const l = info.get(r)!.label; return typeof l === 'string' ? l : info.get(r)!.key; };
    return [...filtered].sort((a, b) => (info.get(a)!.order ?? 0) - (info.get(b)!.order ?? 0) || nameOf(a).localeCompare(nameOf(b), 'en-IN'));
  }, [filtered, grouper]);
  const groupCounts = useMemo(() => {
    const m = new Map<string, number>();
    if (grouper) for (const r of groupedRows) m.set(grouper.of(r).key, (m.get(grouper.of(r).key) ?? 0) + 1);
    return m;
  }, [groupedRows, grouper]);
  const pages = Math.max(1, Math.ceil(groupedRows.length / pageSize));
  const current = Math.min(page, pages);
  const shown = groupedRows.slice((current - 1) * pageSize, current * pageSize);
  const pickedRows = allMatching ? filtered : filtered.filter((r) => selected.has(rowKey(r)));
  const allOnPage = shown.length > 0 && shown.every((r) => selected.has(rowKey(r)));

  const sortBy = (key: string) => {
    const s = state.sort;
    update({ sort: s?.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null });
  };

  // HubSpot's Export view dialog: the view's name and row count, a file name, and which columns to include.
  const [exporting, setExporting] = useState<{ name: string; all: boolean } | null>(null);
  const exportCsv = (opts?: { name?: string; all?: boolean }) => {
    const cols = (opts?.all ? columns : visible).filter((c) => c.value);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => esc(c.label)).join(','), ...(pickedRows.length ? pickedRows : filtered).map((r) => cols.map((c) => esc(c.value!(r))).join(','))];
    const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(opts?.name?.trim() || exportName || id).replace(/[\\/:*?"<>|]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const viewTitle = () => activeView?.name ?? activeBuiltIn?.label ?? t.allRecords;

  const [bulkDialog, setBulkDialog] = useState<{ b: BulkAction<R>; rows: R[] } | null>(null);
  const runBulk = async (b: BulkAction<R>, value?: string) => {
    const list = b.applies ? pickedRows.filter(b.applies) : pickedRows;
    if (!list.length) return toast(t.bulkNone);
    if (b.dialog) return setBulkDialog({ b, rows: list });
    if (b.confirm && !(await askConfirm({ title: b.confirm, body: t.confirmCount(noun(list.length), pickedRows.length - list.length), action: b.label, danger: !b.safe }))) return;
    setBusy(true);
    try {
      const said = await b.run(list, value);
      if (typeof said === 'string') toast(said);
      setSelected(new Set());
      setAllMatching(false);
    } finally {
      setBusy(false);
    }
  };

  const saved = views.data?.views ?? [];
  const [ownNow, setOwnNow] = useState<string>();
  const openView = (v: SavedView | null) => {
    setViewId(v?.id ?? null);
    update(v ? { ...decode(v.query), own: undefined } : EMPTY);
  };
  const openBuiltIn = (key: string, st: Partial<ViewState>) => {
    setViewId(`builtin:${key}`);
    update({ ...EMPTY, ...st });
  };
  const activeView = saved.find((v) => v.id === viewId);
  /** Hands the saved views to the list's own picker or switch. */
  const inPicker = ownViews ? { views: saved.map((v) => ({ key: v.id, label: v.name, own: decode(v.query).own })), active: activeView?.id ?? null, open: (key: string | null) => openView(saved.find((v) => v.id === key) ?? null), setOwn: setOwnNow } : null;
  const activeBuiltIn = builtIn.find((v) => `builtin:${v.key}` === viewId);
  const baseline = activeView ? encode({ ...decode(activeView.query), own: undefined }) : encode(activeBuiltIn ? { ...EMPTY, ...activeBuiltIn.state } : EMPTY);
  // A built-in list can depend on choices that load after the page (the open statuses). Until someone changes it, the
  // rows follow the list's own definition, so the tab and what it shows always agree.
  const [lastBaseline, setLastBaseline] = useState(baseline);
  if (baseline !== lastBaseline) {
    setLastBaseline(baseline);
    if (activeBuiltIn && encode(state) === lastBaseline) setState({ ...EMPTY, ...activeBuiltIn.state });
  }
  // A rule still waiting for its value filters nothing, so it is not a change to keep or take back.
  const changed = baseline !== encode({ ...state, filters: state.filters.filter((f) => !needsValue(f.op) || f.value !== '') });
  // The tab kept from last time may have nothing in it today. Coming back to an empty list reads as "everything is
  // gone", so the list opens on its usual tab instead. A tab the person has just pressed stays, empty or not.
  const keptTab = useRef(openedFromLink ? null : viewId);
  useEffect(() => {
    if (!keptTab.current || !rows.length) return;
    const kept = keptTab.current;
    keptTab.current = null;
    if (kept !== viewId || !activeBuiltIn || changed || filtered.length || activeBuiltIn.key === defaultView) return;
    const usual = builtIn.find((v) => v.key === defaultView);
    // Runs once, after the rows arrive: only then is it known that the kept tab is empty.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (usual) openBuiltIn(usual.key, usual.state);
    else openView(null);
  });
  /** What the open tab filters by is the tab's doing: it is not counted, listed or cleared as the person's own. */
  const ofTab = (f: Condition) => (activeBuiltIn?.state.filters ?? []).some((b) => b.col === f.col && b.op === f.op && b.value === f.value);
  const shownFilters = state.filters.filter((f) => !ofTab(f) && (!needsValue(f.op) || f.value !== ''));
  const advancedCount = shownFilters.filter((f) => !fromRow(f, QUICK_KEYS)).length;
  const reset = () => {
    if (activeView) openView(activeView);
    else if (activeBuiltIn) openBuiltIn(activeBuiltIn.key, activeBuiltIn.state);
    else openView(null);
  };
  const other = instead?.(groupedRows) ?? null;
  /** A filter that is on, in words. */
  const filterText = (f: Condition) => {
    const col = byKey.get(f.col)!;
    const vals = f.value.split('|').map((v) => (col.filter === 'people' ? peopleText(v) : v));
    return f.op === 'in' || f.op === 'is' ? `${col.label}: ${vals.join(', ')}` : f.op === 'lastDays' ? `${col.label}: ${t.lastNDays(Number(f.value))}` : f.op === 'nextDays' ? `${col.label}: ${t.nextNDays(Number(f.value))}` : `${col.label} ${(t.ops[f.op] ?? '')}${needsValue(f.op) ? ` ${vals.join(', ')}` : ''}`;
  };
  // A list that can be read at a glance keeps quiet: no All tab, Filter, Columns, count or pages until there is
  // something to narrow. Anything the person has already set on it brings the tools back.
  const short = rows.length <= 12 && !search && !saved.length && !state.filters.length && !state.cols;
  const quickCond = (key: string) => state.filters.find((f) => f.col === key && fromRow(f, QUICK_KEYS));
  /** Only what the open list holds can be chosen; what is already chosen stays, to be taken off. */
  const inTab = rows.filter((r) => state.filters.filter(ofTab).every((f) => { const c = byKey.get(f.col); return !c?.value || test(c.value(r), f, c.filter ?? 'text'); }));
  /** What the other choices leave, so no choice comes back empty. */
  const left = (key: string) => matchRows(state.filters.filter((f) => ofTab(f) || f.col !== key), state.match);
  /** Days back for what has happened, days ahead for what is due: whichever this column has. */
  const dayChoices = (col: Column<R>) => {
    const at = rows.map((r) => new Date(String(col.value!(r) ?? '')).getTime()).filter((x) => !Number.isNaN(x));
    const tomorrow = new Date().setHours(24, 0, 0, 0);
    const ahead = at.some((x) => x >= tomorrow);
    const back = !ahead || at.some((x) => x < tomorrow);
    const all = [...(back ? QUICK_DAYS.map((n) => ({ op: 'lastDays' as const, n })) : [{ op: 'lastDays' as const, n: 1 }]), ...(ahead ? [7, 30].map((n) => ({ op: 'nextDays' as const, n })) : [])];
    // Days that hold nothing are not offered.
    const cond = quickCond(col.key);
    const there = left(col.key);
    return all.filter(({ op, n }) => (cond?.op === op && cond.value === String(n)) || there.some((r) => test(col.value!(r), { col: col.key, op, value: String(n) }, 'date')));
  };
  /** The panel opens with a first rule ready to fill in, and leaves nothing half-filled behind. */
  const openRules = () => {
    if (!state.filters.some((f) => !fromRow(f, QUICK_KEYS) && !ofTab(f))) {
      const first = columns.find((c) => c.value && c.filter === 'number') ?? columns.find((c) => c.value)!;
      update({ filters: [...state.filters, { col: first.key, op: opsFor(first.filter ?? 'text')[0]!, value: '', group: 0 }] });
    }
    setShowFilters(true);
  };
  const closeRules = () => {
    if (state.filters.some((f) => needsValue(f.op) && f.value === '')) update({ filters: state.filters.filter((f) => !needsValue(f.op) || f.value !== '') });
    setShowFilters(false);
  };
  const offered = (col: Column<R>) => {
    if (!Array.isArray(col.filter)) return [];
    const there = left(col.key);
    return col.filter.filter((o) => quickCond(col.key)?.value.split('|').includes(o.value) || there.some((r) => test(col.value!(r), { col: col.key, op: 'in', value: o.value }, col.filter!)));
  };
  const setQuick = (key: string, cond: Condition | null) => update({ filters: [...state.filters.filter((f) => !(f.col === key && fromRow(f, QUICK_KEYS))), ...(cond ? [{ ...cond, quick: true }] : [])] });
  const sortable = columns.filter((c) => c.value);
  // The phone's filter: the same columns and the same choices as the row of dropdowns on a computer.
  const groups: FilterGroup[] = !isMobile ? [] : narrowing(quick.flatMap((key): FilterGroup[] => {
    const col = byKey.get(key);
    if (!col?.value) return [];
    const cond = quickCond(key);
    const picked = cond?.op === 'in' ? cond.value.split('|') : [];
    const several = (v: string[]) => setQuick(key, v.length ? { col: key, op: 'in', value: v.join('|') } : null);
    if (Array.isArray(col.filter)) return [{ key, title: col.label, options: offered(col), value: picked, onChange: several }];
    if (col.filter === 'people') {
      const there = [...new Set(left(key).map((r) => String(col.value!(r) ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en-IN'));
      const mine = there.includes(me) || picked.includes('me') ? ME : [];
      const options = [...mine, ...there.filter((n) => n !== me).map((n) => ({ value: n, label: n }))];
      return [{ key, title: col.label, options: [...options, ...picked.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: peopleText(v) }))], value: picked, onChange: several }];
    }
    if (col.filter !== 'date') return [];
    return [{
      key,
      title: col.label,
      single: true,
      options: dayChoices(col).map(({ op, n }) => ({ value: `${op}:${n}`, label: op === 'lastDays' ? t.lastNDays(n) : t.nextNDays(n) })),
      value: cond && (cond.op === 'lastDays' || cond.op === 'nextDays') ? [`${cond.op}:${cond.value}`] : [],
      onChange: (v) => {
        const [op, n] = (v[0] ?? '').split(':');
        setQuick(key, op ? { col: key, op: op as Op, value: n! } : null);
      },
    }];
  }));
  // A short list is read at a glance. Once something narrows it, the button stays so it can be taken off.
  const canSheet = groups.length > 0 && (shownFilters.length > 0 || Boolean(phone?.search?.value) || inTab.length > 12);
  const sheetNode = isMobile && <FilterSheet open={sheet} groups={groups} show={t.showN(noun(filtered.length))} onClear={() => update({ filters: state.filters.filter(ofTab) })} onClose={() => setSheet(false)} />;

  const columnsMenu = (trigger: 'icon' | 'add') => (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => trigger === 'add' ? <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={AddIcon} label={t.columns} /> : <Button {...props} ref={triggerRef} spacing="compact" iconBefore={SettingsIcon}>{t.columnsShort}</Button>}
    >
      <DropdownItemCheckboxGroup id={`${id}-columns-${trigger}`} title={t.columns}>
        {columns
          .filter((c) => !c.fixed)
          .map((c) => (
            <DropdownItemCheckbox
              key={c.key}
              id={c.key}
              isSelected={visible.includes(c)}
              onClick={() => {
                const now = visible.filter((x) => !x.fixed).map((x) => x.key);
                update({ cols: now.includes(c.key) ? now.filter((k) => k !== c.key) : [...now, c.key] });
              }}
            >
              {c.label}
            </DropdownItemCheckbox>
          ))}
      </DropdownItemCheckboxGroup>
    </DropdownMenu>
  );

  const SORT_MENU = (
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef} spacing="compact" iconAfter={(state.sort ?? defaultSort)?.dir === -1 ? SortDescIcon : SortAscIcon}>
              {state.sort || defaultSort ? t.sortedBy(byKey.get((state.sort ?? defaultSort)!.key)?.label ?? '') : t.sort}
            </Button>
          )}
        >
          <DropdownItemRadioGroup id={`${id}-sort`} title={t.sortBy}>
            {sortable.map((c) => (
              <DropdownItemRadio key={c.key} id={c.key} isSelected={state.sort?.key === c.key} onClick={() => update({ sort: { key: c.key, dir: state.sort?.key === c.key ? state.sort.dir : 1 } })}>
                {c.label}
              </DropdownItemRadio>
            ))}
          </DropdownItemRadioGroup>
          <DropdownItemRadioGroup id={`${id}-dir`} title={t.order} hasSeparator>
            <DropdownItemRadio id="asc" isSelected={state.sort?.dir === 1} onClick={() => state.sort && update({ sort: { ...state.sort, dir: 1 } })}>{t.ascending}</DropdownItemRadio>
            <DropdownItemRadio id="desc" isSelected={state.sort?.dir === -1} onClick={() => state.sort && update({ sort: { ...state.sort, dir: -1 } })}>{t.descending}</DropdownItemRadio>
          </DropdownItemRadioGroup>
          {state.sort && (
            <DropdownItemGroup hasSeparator>
              <DropdownItem onClick={() => update({ sort: null })}>{t.clearSort}</DropdownItem>
            </DropdownItemGroup>
          )}
        </DropdownMenu>
  );
  const GROUP_MENU = (
    <>
        {groupBy.length > 0 && !groupFixed && (
          <DropdownMenu<HTMLButtonElement>
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
              <Button {...props} ref={triggerRef} spacing="compact" iconAfter={ChevronDownIcon}>
                {grouper ? t.groupedBy(grouper.label) : t.group}
              </Button>
            )}
          >
            <DropdownItemRadioGroup id={`${id}-group`} title={t.group}>
              <DropdownItemRadio id="none" isSelected={!grouper} onClick={() => { setGroupKey(''); localStorage.setItem(`${storeKey}.group`, ''); }}>{t.noGroup}</DropdownItemRadio>
              {groupBy.map((g) => (
                <DropdownItemRadio key={g.key} id={g.key} isSelected={groupKey === g.key} onClick={() => { setGroupKey(g.key); localStorage.setItem(`${storeKey}.group`, g.key); }}>
                  {g.label}
                </DropdownItemRadio>
              ))}
            </DropdownItemRadioGroup>
          </DropdownMenu>
        )}
    </>
  );

  /** For the saved view that is open: who sees it, and taking it away. */
  const VIEW_TOOLS = activeView && (
    <>
      {activeView?.canEdit && (
        <Button spacing="compact" onClick={() => setViewDialog('edit')}>
          {t.shareView}
        </Button>
      )}
      {activeView && !activeView.mine && <span className="cell-sub">{t.sharedBy(activeView.by ?? t.someoneLeft)}</span>}
      {activeView?.canEdit && (
        <Button
          appearance="subtle"
          spacing="compact"
          onClick={async () => {
            if (!(await askConfirm({ title: t.deleteSharedTitle(activeView.name), body: activeView.shared || activeView.sharedWith.length > 0 ? t.deleteSharedBody : t.deleteOwnBody, action: t.deleteView, danger: true }))) return;
            await api(`/api/views/${activeView.id}`, { method: 'DELETE' });
            await queryClient.invalidateQueries({ queryKey: ['views', id] });
            openView(null);
          }}
        >
          {t.deleteView}
        </Button>
      )}
    </>
  );
  /** Keeps what is filtered and sorted now as a tab of its own, or in the one that is open. */
  const SAVE_VIEW = (
    <>
      {activeView?.canEdit && <Button spacing="compact" onClick={() => setViewDialog('new')}>{t.saveAsNew}</Button>}
      <Button
        spacing="compact"
        onClick={async () => {
          if (!activeView?.canEdit) return setViewDialog('new');
          try {
            await api(`/api/views/${activeView.id}`, { method: 'PATCH', json: { query: encode({ ...state, own: ownNow }) } });
            await queryClient.invalidateQueries({ queryKey: ['views', id] });
            toast(t.viewSaved(activeView.name), { kind: 'success' });
          } catch (err) {
            toast((err as Error).message, { kind: 'error' });
          }
        }}
      >
        {activeView?.canEdit ? t.updateView : t.saveView}
      </Button>
    </>
  );
  const none = (
        <div className="dt-empty">
          {rows.length === 0 ? (
            empty
          ) : (
            // HubSpot: a view with nothing in it says so and offers to clear the filters.
            // A ready-made view with nothing in it is usually good news; say it plainly ("No overdue follow-ups").
            activeBuiltIn && !changed ? (
              <p className="dt-none">{t.noneIn(noun(2).replace(/^\d+\s*/, ''), activeBuiltIn.label)}</p>
            ) : (
              <EmptyState
                header={t.noMatchTitle}
                description={t.noMatchBody}
                primaryAction={state.filters.length > 0 ? <Button onClick={() => update({ filters: [] })}>{t.clearAll}</Button> : undefined}
              />
            )
          )}
        </div>
  );
  if (isMobile && phone) {
    const lists = [
      { key: '', label: t.allNoun(noun(2).replace(/^\d+\s*/, '')), count: rows.length },
      ...builtIn.map((v) => ({ key: `builtin:${v.key}`, label: v.label, count: matchRows(v.state.filters ?? [], v.state.match ?? 'all').length })),
      ...saved.map((v) => ({ key: v.id, label: v.name, count: matchRows(decode(v.query).filters, decode(v.query).match).length })),
    ];
    const picker = phone.picker ?? (lists.length > 1 && (
      <ViewPicker
        label={t.views}
        views={lists}
        active={viewId ?? ''}
        onChange={(k) => {
          const ready = builtIn.find((v) => `builtin:${v.key}` === k);
          if (ready) openBuiltIn(ready.key, ready.state);
          else openView(saved.find((v) => v.id === k) ?? null);
        }}
      />
    ));
    const chips = [
      ...(phone.chips ?? []),
      ...shownFilters.filter((f) => byKey.has(f.col)).map((f) => ({ key: `${f.col}-${f.op}-${f.value}`, label: filterText(f), onRemove: () => update({ filters: state.filters.filter((x) => x !== f) }) })),
    ];
    return (
      <>
        <SavedViewsContext.Provider value={inPicker}><PhoneListBar picker={picker || undefined} search={phone.search} filterCount={shownFilters.length} onFilter={canSheet ? () => setSheet(true) : undefined} /></SavedViewsContext.Provider>
        <ChipRow chips={chips} onClearAll={() => { update({ filters: state.filters.filter(ofTab) }); phone.chips?.forEach((c) => c.onRemove()); }} />
        {filtered.length === 0 ? none : phone.list(groupedRows)}
        {sheetNode}
      </>
    );
  }
  return (
    <div className="dt">
      <div className="dt-toolbar-wrap">
      {/* Selecting rows lays the bulk actions over the toolbar, as HubSpot does, so the table does not move. */}
      {pickedRows.length > 0 && (
        <div className="bulkbar" role="region" aria-label={t.selected(pickedRows.length)}>
          <span className="bulk-count">
            <strong>{t.selected(pickedRows.length)}</strong>
            <IconButton
              spacing="compact"
              icon={CrossIcon}
              label={t.clearSelection}
              onClick={() => {
                setSelected(new Set());
                setAllMatching(false);
              }}
            />
          </span>
          {!allMatching && allOnPage && filtered.length > shown.length && (
            <Button spacing="compact" onClick={() => setAllMatching(true)}>
              {t.selectAll(noun(filtered.length))}
            </Button>
          )}
          {bulk.map((b) =>
            b.people ? (
              <PeopleMenu key={b.label} text={b.label} multi={false} closeOnPick disabled={busy} value={[]} onToggle={(v) => void runBulk(b, v)} />
            ) : b.choices ? (
              <DropdownMenu<HTMLButtonElement>
                key={b.label}
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                  <Button {...props} ref={triggerRef} spacing="compact" isDisabled={busy} iconAfter={ChevronDownIcon}>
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
          <Button spacing="compact" onClick={() => exportCsv()}>
            {t.exportSelected}
          </Button>
        </div>
      )}

      {boxes && (
        <div className="view-boxes" role="tablist" aria-label={t.views}>
          {boxes.map((key) => {
            const v = builtIn.find((x) => x.key === key);
            if (key && !v) return null;
            const n = v ? matchRows(v.state.filters ?? [], v.state.match ?? 'all').length : rows.length;
            const on = v ? viewId === `builtin:${v.key}` : !viewId;
            return (
              <button key={key || 'all'} type="button" role="tab" aria-selected={on} className={`view-box${v ? ` is-${v.key}` : ''}`} onClick={() => (v ? openBuiltIn(v.key, v.state) : openView(null))}>
                <span className="view-box-n">{n}</span>
                <span className="view-box-name">{v ? v.label : t.allNoun(noun(2).replace(/^\d+\s*/, ''))}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* One line: the saved lists on the left; search, filter and columns on the right. */}
      <div className="dt-bar">
      {!ownViews && (builtIn.length > 0 || saved.length > 0) && (
      <div className="tabs dt-views" role="tablist" aria-label={t.views}>
        {!boxes?.includes('') && <button type="button" role="tab" aria-selected={!viewId} className="tab" onClick={() => openView(null)}>
          {t.allNoun(noun(2).replace(/^\d+\s*/, ''))}
          <span className="tab-n">{rows.length}</span>
        </button>}
        {builtIn.filter((v) => !boxes?.includes(v.key)).map((v) => {
          const n = matchRows(v.state.filters ?? [], v.state.match ?? 'all').length;
          return (
            <button key={v.key} type="button" role="tab" aria-selected={viewId === `builtin:${v.key}`} className="tab" onClick={() => openBuiltIn(v.key, v.state)}>
              {v.label}
              <span className={n ? 'tab-n' : 'tab-n is-zero'}>{n}</span>
            </button>
          );
        })}
        {saved.map((v) => {
          const st = decode(v.query);
          const n = matchRows(st.filters, st.match).length;
          return (
            <button key={v.id} type="button" role="tab" aria-selected={viewId === v.id} className="tab" onClick={() => openView(v)}>
              {(v.shared || v.sharedWith.length > 0) && <PeopleGroupIcon label={t.sharedIcon} size="small" color="currentColor" />}
              {v.name}
              <span className={n ? 'tab-n' : 'tab-n is-zero'}>{n}</span>
            </button>
          );
        })}
        {VIEW_TOOLS}
      </div>
      )}
      <div className="toolbar dt-toolbar">
        {/* What you are looking at comes first, then finding something in it. */}
        <SavedViewsContext.Provider value={inPicker}>{toolbar}</SavedViewsContext.Provider>
        {ownViews && VIEW_TOOLS}
        {search && (
          <span className="dt-search">
            <Textfield
              isCompact
              aria-label={search.placeholder}
              placeholder={search.placeholder}
              value={search.value}
              onChange={(e) => search.onChange(e.currentTarget.value)}
              elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
            />
          </span>
        )}
        {(isMobile ? canSheet : !short && canFilter) && (
          <Button spacing="compact" iconBefore={FilterIcon} isSelected={showQuick} aria-expanded={isMobile ? sheet : showQuick} onClick={() => (isMobile ? setSheet(true) : setShowQuick((x) => !x))}>
            {t.filter}
          </Button>
        )}
        {/* On a computer the column headings sort. */}
        {rows.length > 1 && <span className="dt-sort">{SORT_MENU}</span>}
        {GROUP_MENU}
        {!short && !other && columnsMenu('icon')}
      </div>
      </div>
      {!showQuick && (changed || shownFilters.length > 0) && (
      <div className="dt-active">
        {/* Each filter that is on, in words, with a way to take it off. The open tab's own filters are what the tab says. */}
        {shownFilters.map((f, i) => {
          const col = byKey.get(f.col);
          if (!col) return null;
          const text = filterText(f);
          return (
            <span key={`${f.col}-${f.op}-${i}`} className="chip chip-sm dt-chip">
              <span className="dt-chip-text">{text}</span>
              <button type="button" className="dt-chip-x" aria-label={t.removeFilterOf(col.label)} onClick={() => update({ filters: state.filters.filter((x) => x !== f) })}>
                <CrossIcon label="" size="small" color="currentColor" />
              </button>
            </span>
          );
        })}
        {/* Shown once the list differs from the tab it came from: keep it as a tab of its own, or go back. */}
        {changed && (
          <>
            <Button spacing="compact" appearance="subtle" onClick={reset}>
              {t.reset}
            </Button>
            {SAVE_VIEW}
          </>
        )}
      </div>
      )}
      {showQuick && (
      <div className="dt-quick" role="group" aria-label={t.filter}>
          {quick.map((key) => {
          const col = byKey.get(key);
          if (!col) return null;
          const cond = quickCond(key);
          const kind = col.filter ?? 'text';
          if (!cond && (Array.isArray(kind) ? offered(col).length < 2 : kind === 'date' && !dayChoices(col).length)) return null;
          const picked = cond?.op === 'in' ? cond.value.split('|') : [];
          const text = !cond ? col.label : cond.op === 'lastDays' ? `${col.label}: ${t.lastNDays(Number(cond.value))}` : cond.op === 'nextDays' ? `${col.label}: ${t.nextNDays(Number(cond.value))}` : `${col.label}: ${picked.length === 1 ? (kind === 'people' ? peopleText(picked[0]!) : picked[0]) : t.nSelected(picked.length)}`;
          if (kind === 'people')
            return (
              <PeopleMenu
                key={key}
                text={text}
                teams
                byName
                extra={ME}
                value={picked}
                onClear={() => setQuick(key, null)}
                onToggle={(v) => {
                  const next = picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v];
                  setQuick(key, next.length ? { col: key, op: 'in', value: next.join('|') } : null);
                }}
              />
            );
          return (
            <DropdownMenu<HTMLButtonElement>
              key={key}
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <button {...props} ref={triggerRef} type="button" className={cond ? 'dt-quick-btn is-on' : 'dt-quick-btn'}>
                  {text}
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </button>
              )}
            >
              {Array.isArray(kind) ? (
                <DropdownItemCheckboxGroup id={`${id}-q-${key}`}>
                  {offered(col).map((o) => (
                    <DropdownItemCheckbox
                      key={o.value}
                      id={o.value}
                      isSelected={picked.includes(o.value)}
                      onClick={() => {
                        const next = picked.includes(o.value) ? picked.filter((x) => x !== o.value) : [...picked, o.value];
                        setQuick(key, next.length ? { col: key, op: 'in', value: next.join('|') } : null);
                      }}
                    >
                      {o.label}
                    </DropdownItemCheckbox>
                  ))}
                </DropdownItemCheckboxGroup>
              ) : (
                <DropdownItemRadioGroup id={`${id}-q-${key}`}>
                  {dayChoices(col).map(({ op, n }) => (
                    <DropdownItemRadio key={`${op}${n}`} id={`${op}${n}`} isSelected={cond?.op === op && cond.value === String(n)} onClick={() => setQuick(key, { col: key, op, value: String(n) })}>
                      {op === 'lastDays' ? t.lastNDays(n) : t.nextNDays(n)}
                    </DropdownItemRadio>
                  ))}
                </DropdownItemRadioGroup>
              )}
              {cond && (
                <DropdownItemGroup hasSeparator>
                  <DropdownItem onClick={() => setQuick(key, null)}>{t.clear}</DropdownItem>
                </DropdownItemGroup>
              )}
            </DropdownMenu>
          );
        })}
        <Button spacing="compact" isSelected={showFilters || advancedCount > 0} onClick={openRules}>
          {advancedCount ? t.allFiltersN(advancedCount) : t.allFilters}
        </Button>
        {shownFilters.length > 0 && (
          <Button appearance="subtle" spacing="compact" onClick={() => update({ filters: state.filters.filter(ofTab) })}>
            {t.clearAll}
          </Button>
        )}
        {changed && SAVE_VIEW}
      </div>
      )}
      </div>

      {sheetNode}
      {showFilters &&
        createPortal(
          <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && closeRules()}>
            <section className="side-panel dt-allfilters" role="dialog" aria-modal="true" aria-label={t.allFilters}>
              <header className="side-panel-head">
                <h2>{t.allFilters}</h2>
                <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={closeRules} />
              </header>
              <div className="side-panel-body">
                {/* HubSpot's All filters: group cards (AND inside), "or" between them, a sentence per filter. */}
                {(() => {
                  const adv = state.filters.map((f, i) => ({ f, i })).filter(({ f }) => !fromRow(f, QUICK_KEYS) && !ofTab(f));
                  const groupIds = [...new Set(adv.map(({ f }) => f.group ?? 0))].sort((x, y) => x - y);
                  if (!groupIds.length) groupIds.push(0);
                  const first = columns.find((c) => c.value);
                  const addTo = (g: number) => first && update({ filters: [...state.filters, { col: first.key, op: opsFor(first.filter ?? 'text')[0]!, value: '', group: g }] });
                  return (
                    <>
                      {groupIds.map((g, gi) => (
                        <div key={g}>
                          {gi > 0 && <p className="dt-or">{t.or}</p>}
                          <section className="dt-group">
                            {groupIds.length > 1 && <header className="dt-group-head">
                              <strong>{t.groupN(gi + 1)}</strong>
                              <span className="spacer" />
                              <IconButton
                                appearance="subtle"
                                spacing="compact"
                                icon={CopyIcon}
                                label={t.cloneGroup}
                                onClick={() => {
                                  const next = Math.max(...groupIds) + 1;
                                  update({ filters: [...state.filters, ...adv.filter(({ f }) => (f.group ?? 0) === g).map(({ f }) => ({ ...f, group: next }))] });
                                }}
                              />
                              <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.deleteGroup} onClick={() => update({ filters: state.filters.filter((_f, i) => !adv.some((x) => x.i === i && (x.f.group ?? 0) === g)) })} />
                            </header>}
                            {adv
                              .filter(({ f }) => (f.group ?? 0) === g)
                              .map(({ f, i }, k) => {
                                const col = byKey.get(f.col);
                                const kind = col?.filter ?? 'text';
                                const colOptions = columns.filter((c) => c.value).map((c) => ({ value: c.key, label: c.label }));
                                const opOptions = opsFor(kind).map((o) => ({ value: o, label: t.ops[o] }));
                                const set = (patch: Partial<Condition>) => update({ filters: state.filters.map((x, j) => (j === i ? { ...x, ...patch, group: x.group ?? 0 } : x)) });
                                return (
                                  <div key={i} className="dt-filter-row">
                                    {k > 0 && <span className="dt-and">{t.and}</span>}
                                    <div className="dt-filter-col">
                                      <Select aria-label={t.field} options={colOptions} value={colOptions.find((o) => o.value === f.col) ?? null} onChange={(o) => o && set({ col: o.value, op: opsFor(byKey.get(o.value)?.filter ?? 'text')[0]!, value: '' })} {...sel} />
                                    </div>
                                    <div className="dt-filter-op">
                                      <Select aria-label={t.operator} options={opOptions} value={opOptions.find((o) => o.value === f.op) ?? null} onChange={(o) => o && set({ op: o.value })} {...sel} />
                                    </div>
                                    {needsValue(f.op) && (
                                      <div className="dt-filter-value">
                                        {kind === 'people' ? (
                                          <PersonSelect label={t.value} teams byName value={f.value} onChange={(v) => set({ value: v ?? '' })} />
                                        ) : Array.isArray(kind) ? (
                                          <Select aria-label={t.value} options={kind} value={kind.find((o) => o.value === f.value) ?? null} onChange={(o) => set({ value: o?.value ?? '' })} {...sel} />
                                        ) : kind === 'date' && f.op !== 'lastDays' && f.op !== 'nextDays' ? (
                                          <DayPick label={t.value} value={f.value} empty={labels.when.pick} onChange={(value) => set({ value })} />
                                        ) : (
                                          <Textfield
                                            isCompact
                                            aria-label={t.value}
                                            type={kind === 'text' ? 'text' : 'number'}
                                            placeholder={kind === 'date' ? t.days : ''}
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
                              <Button spacing="compact" iconBefore={AddIcon} onClick={() => addTo(g)}>{t.addFilter}</Button>
                            </div>
                          </section>
                        </div>
                      ))}
                      {adv.some(({ f }) => f.value !== '' || !needsValue(f.op)) && (
                        <div>
                          <Button spacing="compact" iconBefore={AddIcon} onClick={() => addTo(Math.max(...groupIds) + 1)}>{t.addGroup}</Button>
                        </div>
                      )}
                      <div className="hstack">
                        <Button appearance="primary" onClick={closeRules}>{t.showN(noun(filtered.length))}</Button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </section>
          </div>,
          document.body,
        )}

      {other ?? (filtered.length === 0 ? (
        none
      ) : (
        <div className="table-wrap dt-card">
          <table className="dtable">
            <thead>
              <tr>
                {selectable && (<th className="col-check">
                  <Checkbox
                    aria-label={t.selectPage}
                    isChecked={allOnPage}
                    isIndeterminate={!allOnPage && shown.some((r) => selected.has(rowKey(r)))}
                    onChange={() => {
                      setAllMatching(false);
                      setSelected(allOnPage ? new Set() : new Set(shown.map(rowKey)));
                    }}
                  />
                </th>)}
                {expand && <th className="col-expand" aria-label={t.expand} />}
                {visible.map((c) => (
                  <th key={c.key} className={[c.align === 'end' ? 'r' : '', c.secondary ? 'dt-secondary' : '', c.tabletHidden ? 'dt-tablet-hide' : ''].filter(Boolean).join(' ') || undefined} aria-sort={state.sort?.key === c.key ? (state.sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                    <span className="th-cell">
                      {c.value ? (
                        <button type="button" className="th-sort" onClick={() => sortBy(c.key)}>
                          {c.label}
                          {state.sort?.key === c.key && (state.sort.dir === 1 ? <ArrowUpIcon label="" size="small" color="currentColor" /> : <ArrowDownIcon label="" size="small" color="currentColor" />)}
                        </button>
                      ) : (
                        c.label
                      )}
                      <DropdownMenu<HTMLButtonElement>
                        shouldRenderToParent
                        placement="bottom-start"
                        trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreHorizontalIcon} label={t.columnMenu(c.label)} />}
                      >
                        {c.value && (
                          <DropdownItemGroup>
                            <DropdownItem elemBefore={<SortAscIcon label="" />} onClick={() => update({ sort: { key: c.key, dir: 1 } })}>{t.ascending}</DropdownItem>
                            <DropdownItem elemBefore={<SortDescIcon label="" />} onClick={() => update({ sort: { key: c.key, dir: -1 } })}>{t.descending}</DropdownItem>
                            <DropdownItem
                              elemBefore={<FilterIcon label="" />}
                              onClick={() => {
                                update({ filters: [...state.filters, { col: c.key, op: opsFor(c.filter ?? 'text')[0]!, value: '' }] });
                                setShowFilters(true);
                              }}
                            >
                              {t.filterBy}
                            </DropdownItem>
                          </DropdownItemGroup>
                        )}
                        {!c.fixed && (
                          <DropdownItemGroup hasSeparator={Boolean(c.value)}>
                            <DropdownItem elemBefore={<ArrowLeftIcon label="" />} onClick={() => moveCol(c.key, -1)}>{t.moveLeft}</DropdownItem>
                            <DropdownItem elemBefore={<ArrowRightIcon label="" />} onClick={() => moveCol(c.key, 1)}>{t.moveRight}</DropdownItem>
                            <DropdownItem elemBefore={<EyeOffIcon label="" />} onClick={() => update({ cols: visible.filter((x) => !x.fixed && x.key !== c.key).map((x) => x.key) })}>{t.hideColumn}</DropdownItem>
                          </DropdownItemGroup>
                        )}
                      </DropdownMenu>
                    </span>
                  </th>
                ))}
                {rowActions && <th className="dt-row-actions-head" aria-label={t.actions} />}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => {
                const key = rowKey(r);
                const on = allMatching || selected.has(key);
                const isOpen = open.has(key);
                const g = grouper?.of(r);
                const newGroup = g && (i === 0 || grouper!.of(shown[i - 1]!).key !== g.key);
                const hidden = g ? closedGroups.has(g.key) : false;
                return (
                  <Fragment key={key}>
                  {newGroup && g && (
                    <tr className="dt-group-row">
                      <td colSpan={visible.length + (selectable ? 2 : 1) + (expand ? 1 : 0) + (rowActions ? 1 : 0)}>
                        <button
                          type="button"
                          aria-expanded={!hidden}
                          onClick={() => setClosedGroups((c) => { const n = new Set(c); if (n.has(g.key)) n.delete(g.key); else n.add(g.key); return n; })}
                        >
                          {hidden ? <ChevronRightIcon label="" size="small" color="currentColor" /> : <ChevronDownIcon label="" size="small" color="currentColor" />}
                          {g.label}
                          <span className="dt-group-count">{groupCounts.get(g.key) ?? 0}</span>
                        </button>
                      </td>
                    </tr>
                  )}
                  {!hidden && (<>
                  <tr className={`${rowHref || onRowClick ? 'is-clickable' : ''}${on ? ' is-selected' : ''}`} onClick={onRowClick ? () => onRowClick(r) : rowHref ? () => { rememberList(groupedRows.map(rowHref)); navigate(rowHref(r)); } : undefined}>
                    {selectable && (<td className="col-check" onClick={(e) => e.stopPropagation()}>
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
                    </td>)}
                    {expand && (
                      <td className="col-expand" onClick={(e) => e.stopPropagation()}>
                        <IconButton
                          appearance="subtle"
                          spacing="compact"
                          icon={isOpen ? ChevronDownIcon : ChevronRightIcon}
                          label={isOpen ? t.collapse : t.expand}
                          aria-expanded={isOpen}
                          onClick={() => {
                            const next = new Set(open);
                            if (isOpen) next.delete(key);
                            else next.add(key);
                            setOpen(next);
                          }}
                        />
                      </td>
                    )}
                    {visible.map((c) => (
                      <td key={c.key} className={[c.align === 'end' ? 'num r' : '', c.secondary ? 'dt-secondary' : '', c.tabletHidden ? 'dt-tablet-hide' : ''].filter(Boolean).join(' ') || undefined}>
                        {c.render(r)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="dt-row-actions" onClick={(e) => e.stopPropagation()}>
                        {rowActions(r)}
                      </td>
                    )}
                  </tr>
                  {expand && isOpen && (
                    <tr className="dt-expanded">
                      <td colSpan={visible.length + (selectable ? 2 : 1) + (rowActions ? 1 : 0)}>{expand(r)}</td>
                    </tr>
                  )}
                  </>)}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}

      {/* One footer band: count, pages, page size, export and the view's save buttons. */}
      {!other && !(short && !exportName) && !(filtered.length === 0 && !changed) && (
      <div className="dt-bottom">
        {!short && <span className="pill dt-count">{noun(filtered.length)}</span>}
        {filtered.length > 25 && (
        <nav className="dt-pages" aria-label={t.pagination}>
            <Button spacing="compact" iconBefore={ChevronLeftIcon} isDisabled={current <= 1} onClick={() => setPage(current - 1)}>
              {t.prevShort}
            </Button>
            {pageList(current, pages).map((n, i) =>
              n === '…' ? (
                <span key={`gap${i}`} className="dt-page-gap">…</span>
              ) : (
                <button key={n} type="button" className={n === current ? 'dt-page is-current' : 'dt-page'} aria-current={n === current ? 'page' : undefined} onClick={() => setPage(n)}>
                  {n}
                </button>
              ),
            )}
            <Button spacing="compact" iconAfter={ChevronRightIcon} isDisabled={current >= pages} onClick={() => setPage(current + 1)}>
              {t.nextShort}
            </Button>
            <DropdownMenu<HTMLButtonElement>
              shouldRenderToParent
              placement="top"
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <Button {...props} ref={triggerRef} spacing="compact" iconAfter={ChevronDownIcon}>
                  {t.perPageN(pageSize)}
                </Button>
              )}
            >
              <DropdownItemRadioGroup id={`${id}-size`} title={t.perPage}>
                {[25, 50, 100].map((n) => (
                  <DropdownItemRadio
                    key={n}
                    id={String(n)}
                    isSelected={pageSize === n}
                    onClick={() => {
                      setPageSize(n);
                      setPage(1);
                    }}
                  >
                    {t.perPageN(n)}
                  </DropdownItemRadio>
                ))}
              </DropdownItemRadioGroup>
            </DropdownMenu>
          </nav>
        )}
        <span className="spacer" />
        <span className="dt-quiet">
          <button type="button" className="dt-quiet-link" onClick={() => setExporting({ name: `${exportName ?? id} - ${viewTitle()}`, all: false })}>{t.export}</button>
          {!short && ' · '}
          {!short && <button
            type="button"
            className="dt-quiet-link"
            onClick={() => {
              void navigator.clipboard?.writeText(`${window.location.origin}${listLink(window.location.pathname, state)}`).catch(() => undefined);
              toast(t.linkCopied);
            }}
          >
            {t.copyLink}
          </button>}
        </span>
      </div>
      )}
      {confirmDialog}
      {viewDialog && (
        <ViewDialog
          module={id}
          view={viewDialog === 'edit' ? activeView : undefined}
          query={encode({ ...state, own: ownNow })}
          onClose={() => setViewDialog(null)}
          onSaved={async (v) => {
            await queryClient.invalidateQueries({ queryKey: ['views', id] });
            setViewId(v.id);
          }}
        />
      )}
      {exporting && (
        <ModalDialog onClose={() => setExporting(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.exportTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="bulk-task">
              <p className="bulk-task-lead">{t.exportLead(viewTitle(), filtered.length)}</p>
              <TextField id={`${id}-export-name`} label={t.exportName} value={exporting.name} onChange={(v) => setExporting({ ...exporting, name: v })} />
              <SelectField id={`${id}-export-format`} label={t.exportFormat} value="csv" options={[{ key: 'csv', label: t.exportCsv }]} onChange={() => undefined} hint={t.exportFormatHint} />
              <SelectField
                id={`${id}-export-cols`}
                label={t.exportColumns}
                value={exporting.all ? 'all' : 'view'}
                options={[
                  { key: 'view', label: t.exportViewCols(visible.filter((c) => c.value).length) },
                  { key: 'all', label: t.exportAllCols(columns.filter((c) => c.value).length) },
                ]}
                onChange={(v) => setExporting({ ...exporting, all: v === 'all' })}
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setExporting(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              onClick={() => {
                exportCsv(exporting);
                setExporting(null);
              }}
            >
              {t.export}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {bulkDialog?.b.dialog?.(bulkDialog.rows, (saved) => {
        setBulkDialog(null);
        if (saved) {
          setSelected(new Set());
          setAllMatching(false);
        }
      })}
    </div>
  );
}
