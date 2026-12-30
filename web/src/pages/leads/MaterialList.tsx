// The design's material list, written room by room with no prices. The kitchen of it is speed: Enter moves down a
// column and adds the next line, a line can be copied, and rows can be pasted from a spreadsheet.
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField, TextAreaField } from '../../components/fields';
import { Suggest } from '../../components/Suggest';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { lineQuantity, useDesignCatalogue, useDesignList, type DesignCatalogueItem, type DesignLine, type DesignList } from '../../lib/design-list';
import { formatDate } from '../../lib/leads';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { units } from '../../lib/quote-math';
import { useSession } from '../../session/SessionProvider';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, CopyIcon, CrossIcon, EditIcon, SearchIcon } from '../../ui/icons';
import { Modal } from './MaterialModal';

const t = labels.materialList;

/** A line as it is being typed: sizes and numbers stay as written until they are saved. */
interface Row {
  id: string;
  room: string;
  item: string;
  material: string;
  brand: string;
  product: string;
  finish: string;
  height: string;
  width: string;
  count: string;
  quantity: string;
  unit: string;
  catalogItemId: string | null;
  visitItemId: string | null;
}
const columns = ['item', 'material', 'brand', 'product', 'finish', 'height', 'width', 'count', 'quantity', 'unit'] as const;
type Column = (typeof columns)[number];

const newId = () => crypto.randomUUID().slice(0, 32);
const blank = (room: string): Row => ({ id: newId(), room, item: '', material: '', brand: '', product: '', finish: '', height: '', width: '', count: '1', quantity: '', unit: 'nos', catalogItemId: null, visitItemId: null });
const num = (s: string) => {
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const size = (s: string) => {
  const n = parseLength(s);
  return n && !Number.isNaN(n) ? Math.round(n * 100) / 100 : null;
};
const unitKey = (s: string) => {
  const v = s.trim().toLowerCase().replace(/\./g, '');
  return units.find((u) => u.key === v || u.label.toLowerCase() === v)?.key;
};
const toRow = (l: DesignLine): Row => ({ ...l, height: l.heightFt ? feetInchesInput(l.heightFt) : '', width: l.widthFt ? feetInchesInput(l.widthFt) : '', count: String(l.count), quantity: l.quantity ? String(l.quantity) : '' });
const toLine = (r: Row): DesignLine => ({
  id: r.id,
  room: r.room.trim(),
  item: r.item.trim(),
  material: r.material.trim(),
  brand: r.brand.trim(),
  product: r.product.trim(),
  finish: r.finish.trim(),
  heightFt: size(r.height),
  widthFt: size(r.width),
  count: Math.max(1, Math.round(num(r.count) ?? 1)),
  quantity: num(r.quantity),
  unit: size(r.height) && size(r.width) ? 'sqft' : r.unit,
  catalogItemId: r.catalogItemId,
  visitItemId: r.visitItemId,
});
const lacks = (r: Row) => {
  const l = toLine(r);
  return [!l.item && 'item', !l.material && !l.product && 'material', !(l.heightFt && l.widthFt) && !l.quantity && 'size'].filter((x): x is 'item' | 'material' | 'size' => Boolean(x));
};

/** Rows copied out of a spreadsheet: cells split by tabs, a heading row read by its names. */
export function fromSpreadsheet(text: string, start: Column | 'room', room: string): Row[] {
  const grid = text.replace(/\r/g, '').split('\n').filter((l) => l.trim()).map((l) => l.split('\t').map((c) => c.trim()));
  const all: Array<Column | 'room'> = ['room', ...columns];
  const named = (grid[0] ?? []).map((c) => {
    const v = c.toLowerCase();
    return all.find((k) => v === k || v === (t.col[k] ?? '').toLowerCase()) ?? (v.startsWith('finish') ? 'finish' : v === 'qty' ? 'quantity' : v === 'nos' ? 'count' : undefined);
  });
  const headed = named.includes('item') && named.filter(Boolean).length > 1;
  const order = headed ? named : all.slice(all.indexOf(start));
  let at = room;
  return (headed ? grid.slice(1) : grid).map((cells) => {
    const r = blank(at);
    cells.forEach((c, i) => {
      const k = order[i];
      if (!k || !c) return;
      if (k === 'unit') r.unit = unitKey(c) ?? r.unit;
      else r[k] = c;
    });
    at = r.room;
    return r;
  });
}

export function MaterialList({ on }: { on: string }) {
  const { can } = useSession();
  const q = useDesignList(on);
  if (q.error) return <ErrorNotice error={q.error} />;
  if (!q.data) return null;
  return <Editor key={on} on={on} list={q.data} canEdit={can('documents.create')} />;
}

function Editor({ on, list, canEdit }: { on: string; list: DesignList; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Row[]>(() => list.lines.map(toRow));
  const [handedOver, setHandedOver] = useState(list.handedOverAt);
  const [state, setState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<Error | null>(null);
  /** The box to move to once the rows it belongs to are on the screen. */
  const focusNext = useRef<string | null>(null);
  /** On a narrow screen a line is one short entry, opened to change it. */
  const [opened, setOpened] = useState<string[]>([]);
  const openLine = (id: string) => setOpened((x) => (x.includes(id) ? x : [...x, id]));
  const setFocus = (column: Column, row: string) => {
    openLine(row);
    focusNext.current = `ml-${column}-${row}`;
    document.getElementById(focusNext.current)?.focus();
  };
  const [paste, setPaste] = useState<string | null>(null);
  const [browse, setBrowse] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const catalogue = useDesignCatalogue(canEdit).data?.items ?? [];
  const version = useRef(list.version);
  const latest = useRef(rows);
  const dirty = useRef(false);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));

  /** One save at a time, always of what is on the screen when it starts. */
  const save = useCallback(() => {
    saving.current = saving.current.then(async () => {
      if (!dirty.current) return true;
      dirty.current = false;
      setState('saving');
      try {
        const res = await api<{ version: number }>(`/api/design-list?${on}`, { method: 'PUT', json: { lines: latest.current.map(toLine), version: version.current }, quiet: true });
        version.current = res.version;
        setState(dirty.current ? 'dirty' : 'saved');
        setError(null);
        void queryClient.invalidateQueries({ queryKey: ['design-list', on], refetchType: 'none' });
        return true;
      } catch (e) {
        dirty.current = true;
        setError(e as Error);
        setState('dirty');
        return false;
      }
    });
    return saving.current;
  }, [on, queryClient]);
  const write = (next: Row[]) => {
    latest.current = next;
    dirty.current = true;
    setRows(next);
    setState('dirty');
  };
  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => void save(), 1000);
    return () => clearTimeout(timer);
  }, [rows, save]);
  // What was typed just before leaving the tab is still saved.
  useEffect(() => () => void save().then(() => queryClient.removeQueries({ queryKey: ['design-list', on] })), [on, queryClient, save]);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  }, [rows, opened]);

  const set = (id: string, patch: Partial<Row>) => write(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  /** Picking from the catalogue fills the line and ties it to the item; changing those words again unties it. */
  const pick = (id: string, item: DesignCatalogueItem) => set(id, { material: item.material ?? item.description, brand: item.brand ?? '', unit: item.unit, catalogItemId: item.id });
  const names = new Map(catalogue.map((i) => [i.description, i]));
  const options = [...names.keys()];
  const addAfter = (index: number, row: Row, column: Column = 'item') => {
    write([...rows.slice(0, index + 1), row, ...rows.slice(index + 1)]);
    setFocus(column, row.id);
  };
  const onKey = (e: KeyboardEvent, index: number, column: Column) => {
    if (e.defaultPrevented || (e.key !== 'Enter' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const down = e.key !== 'ArrowUp' && !(e.key === 'Enter' && e.shiftKey);
    const next = rows[index + (down ? 1 : -1)];
    e.preventDefault();
    if (next && (e.key !== 'Enter' || next.room === rows[index]!.room)) setFocus(column, next.id);
    else if (e.key === 'Enter' && down) addAfter(index, blank(rows[index]!.room));
  };
  const onPaste = (e: ClipboardEvent, index: number, column: Column) => {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\t') && !text.trim().includes('\n')) return;
    e.preventDefault();
    const made = fromSpreadsheet(text, column, rows[index]!.room);
    // The empty line being pasted into gives way to what is pasted.
    const empty = !rows[index]!.item && !rows[index]!.material && !rows[index]!.product;
    write([...rows.slice(0, empty ? index : index + 1), ...made, ...rows.slice(index + 1)]);
  };
  const handOver = async () => {
    setTried(true);
    setError(null);
    if (!rows.length || rows.some((r) => lacks(r).length)) return;
    dirty.current = true;
    if (!(await save())) return;
    try {
      await api(`/api/design-list/handover?${on}`, { method: 'POST' });
      setHandedOver(new Date().toISOString());
    } catch (e) {
      setError(e as Error);
    }
  };

  /** Lines of one room that follow one another are shown together. */
  const groups: Array<{ key: string; room: string; rows: Array<{ row: Row; index: number }> }> = [];
  rows.forEach((row, index) => {
    const last = groups.at(-1);
    if (last && last.room === row.room) last.rows.push({ row, index });
    else groups.push({ key: row.id, room: row.room, rows: [{ row, index }] });
  });
  const open = rows.map((r) => ({ r, what: lacks(r) })).filter((x) => x.what.length);

  const summary = (r: Row) => {
    const line = toLine(r);
    const unit = r.height && r.width ? 'sqft' : r.unit;
    const size = line.heightFt && line.widthFt ? `${formatFeetInches(line.heightFt)} × ${formatFeetInches(line.widthFt)}` : '';
    return [r.material, r.brand, r.product, r.finish && `${t.finishIs} ${r.finish}`, size, size || r.quantity ? `${lineQuantity(line)} ${units.find((u) => u.key === unit)?.label ?? unit}` : ''].filter(Boolean).join(', ');
  };
  const cell = (row: Row, index: number, column: Exclude<Column, 'unit'>) => {
    const bad = tried && lacks(row).includes(column === 'item' ? 'item' : column === 'material' ? 'material' : column === 'quantity' ? 'size' : ('' as 'item'));
    const input = (
      <input
        id={`ml-${column}-${row.id}`}
        className="ml-input"
        value={column === 'quantity' && row.height && row.width ? String(lineQuantity(toLine(row))) : row[column]}
        readOnly={!canEdit || (column === 'quantity' && Boolean(row.height && row.width))}
        aria-label={`${t.col[column]}, ${row.item || t.line(index + 1)}`}
        aria-invalid={bad || undefined}
        placeholder={t.col[column]}
        inputMode={column === 'count' || column === 'quantity' ? 'decimal' : undefined}
        autoComplete="off"
        onFocus={() => openLine(row.id)}
        onChange={(e) => {
          const v = e.currentTarget.value;
          const named = column === 'material' ? names.get(v) : undefined;
          if (named) pick(row.id, named);
          else set(row.id, { [column]: v, ...(column === 'material' || column === 'brand' ? { catalogItemId: null } : {}) });
        }}
        onKeyDown={(e) => onKey(e, index, column)}
        onPaste={(e) => onPaste(e, index, column)}
      />
    );
    return (
      <label key={column} className={`ml-cell ml-${column}`}>
        <span className="ml-cell-label">{t.col[column]}</span>
        {column === 'material' && canEdit && row.material.trim().length > 1 && !row.catalogItemId ? (
          <Suggest value={row.material} options={options} onChange={(v) => (names.get(v) ? pick(row.id, names.get(v)!) : set(row.id, { material: v, catalogItemId: null }))}>
            {input}
          </Suggest>
        ) : (
          input
        )}
      </label>
    );
  };

  return (
    <Panel
      title={t.title}
      actions={
        canEdit && (
          <div className="quick-actions">
            <Button spacing="compact" onClick={() => setPaste('')}>{t.paste}</Button>
            <Button spacing="compact" appearance="primary" onClick={() => void handOver()}>{t.handOver}</Button>
          </div>
        )
      }
    >
      <p className="muted" role="status">
        {[
          handedOver ? t.handedOver(formatDate(handedOver)) : null,
          state === 'saving' ? labels.common.saving : state === 'saved' ? t.saved : null,
          !list.version && rows.length && state === 'idle' ? t.fromVisit : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <ErrorNotice error={error} />
      {tried && (!rows.length || open.length > 0) && (
        <div className="ml-missing" role="alert">
          <p>{rows.length ? t.cannotHandOver : t.writeFirst}</p>
          <ul>
            {open.map(({ r, what }) => (
              <li key={r.id}>
                <button type="button" className="link-button" onClick={() => setFocus(what[0] === 'size' ? 'quantity' : what[0]!, r.id)}>
                  {`${[r.room, r.item || t.line(rows.indexOf(r) + 1)].filter(Boolean).join(', ')}: ${what.map((w) => t.lacks[w]).join(', ')}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!rows.length && <p className="muted">{t.empty}</p>}
      {groups.map((g) => (
        <section key={g.key} className="ml-room" aria-label={g.room || t.noRoom}>
          <header className="ml-room-head">
            <input className="ml-input ml-room-name" value={g.room} readOnly={!canEdit} aria-label={t.col.room} placeholder={t.col.room} onChange={(e) => write(rows.map((r) => (g.rows.some((x) => x.row.id === r.id) ? { ...r, room: e.currentTarget.value } : r)))} />
            {canEdit && <Button spacing="compact" appearance="subtle" iconBefore={AddIcon} onClick={() => addAfter(g.rows.at(-1)!.index, blank(g.room))}>{t.addLine}</Button>}
          </header>
          <div className="ml-scroll">
            {g.rows.map(({ row, index }) => (
              <div key={row.id} className={opened.includes(row.id) || !row.item ? 'ml-row is-open' : 'ml-row'}>
                <button type="button" className="ml-summary" aria-expanded={opened.includes(row.id)} onClick={() => setOpened((x) => (x.includes(row.id) ? x.filter((y) => y !== row.id) : [...x, row.id]))}>
                  <span className="ml-summary-name strong">{row.item || t.line(index + 1)}<EditIcon label="" size="small" color="currentColor" /></span>
                  <span className="cell-sub">{summary(row)}</span>
                  {lacks(row).length > 0 && <span className="text-warning">{lacks(row).map((w) => t.lacks[w]).join(', ')}</span>}
                </button>
                {cell(row, index, 'item')}
                {cell(row, index, 'material')}
                {cell(row, index, 'brand')}
                {cell(row, index, 'product')}
                {cell(row, index, 'finish')}
                {cell(row, index, 'height')}
                {cell(row, index, 'width')}
                {cell(row, index, 'count')}
                {cell(row, index, 'quantity')}
                <label className="ml-cell ml-unit">
                  <span className="ml-cell-label">{t.col.unit}</span>
                  <select id={`ml-unit-${row.id}`} className="ml-input" aria-label={`${t.col.unit}, ${row.item || t.line(index + 1)}`} value={row.height && row.width ? 'sqft' : row.unit} disabled={!canEdit || Boolean(row.height && row.width)} onChange={(e) => set(row.id, { unit: e.currentTarget.value })}>
                    {units.map((u) => <option key={u.key} value={u.key}>{u.label}</option>)}
                  </select>
                </label>
                {canEdit && (
                  <span className="ml-acts">
                    <IconButton spacing="compact" appearance="subtle" icon={SearchIcon} label={t.browseFor(row.item || t.line(index + 1))} onClick={() => setBrowse(row.id)} />
                    <IconButton spacing="compact" appearance="subtle" icon={CopyIcon} label={t.copy(row.item || t.line(index + 1))} onClick={() => addAfter(index, { ...row, id: newId(), visitItemId: null })} />
                    <IconButton spacing="compact" appearance="subtle" icon={CrossIcon} label={t.remove(row.item || t.line(index + 1))} onClick={() => write(rows.filter((r) => r.id !== row.id))} />
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
      {canEdit && (
        <div className="quick-actions">
          <Button spacing="compact" iconBefore={AddIcon} onClick={() => addAfter(rows.length - 1, blank(''), 'item')}>{t.addRoom}</Button>
        </div>
      )}
      {paste !== null && (
        <Modal title={t.paste} confirm={t.addRows} onClose={() => setPaste(null)} onConfirm={() => {
          write([...rows, ...fromSpreadsheet(paste, 'room', '')]);
          setPaste(null);
        }}>
          <p className="muted">{t.pasteHint(['room', ...columns].map((k) => t.col[k as Column | 'room']).join(', '))}</p>
          <TextAreaField id="ml-paste" label={t.pasteLabel} rows={8} value={paste} onChange={setPaste} autoFocus />
        </Modal>
      )}
      {browse && <Browse items={catalogue} onClose={() => setBrowse(null)} onPick={(item) => { pick(browse, item); setBrowse(null); }} />}
    </Panel>
  );
}

function Browse({ items, onPick, onClose }: { items: DesignCatalogueItem[]; onPick: (i: DesignCatalogueItem) => void; onClose: () => void }) {
  const categories = [...new Set(items.map((i) => i.category || t.other))];
  const [category, setCategory] = useState(categories[0] ?? '');
  return (
    <Modal title={t.catalogue} onClose={onClose}>
      <SelectField id="ml-category" label={t.category} options={categories.map((c) => ({ key: c, label: c }))} value={category || null} onChange={(c) => setCategory(c ?? '')} />
      <ul className="plain-list ml-browse">
        {items.filter((i) => (i.category || t.other) === category).map((i) => (
          <li key={i.id}>
            <button type="button" className="link-button" onClick={() => onPick(i)}>{i.description}</button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
