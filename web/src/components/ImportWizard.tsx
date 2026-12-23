import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';
import { api } from '../lib/api';
import { useFirmKind } from '../lib/firm-kind';
import { formatDate } from '../lib/leads';
import { parseSheet, readFile, UnreadSheet, type Sheet } from '../lib/sheet';
import { useSession } from '../session/SessionProvider';
import { useIsMobile } from '../shell/use-is-mobile';
import Button, { IconButton } from '../ui/Button';
import { CrossIcon } from '../ui/icons';
import { ErrorNotice, Loading, useConfirm } from './common';
import { FilePick } from './FilePick';
import { PersonSelect } from './People';
import { TextSelect } from './TextSelect';
import { toast } from './Toast';

const t = labels.importWizard;

export type ImportObject = 'leads' | 'contacts';
type Choice = 'add' | 'join' | 'new' | 'skip';
interface Field { key: string; label: string; kind: string; options?: Array<{ key: string; label: string }> }
interface Row {
  i: number;
  state: 'new' | 'here' | 'same' | 'stop';
  choice: Choice;
  texts: Record<string, string>;
  marks: Record<string, string>;
  stop?: string;
  same?: number;
  here?: { id: string; name: string; owner: string | null; canOpen: boolean; adds: string[] };
}
interface Check {
  heading: number;
  columns: Array<{ heading: string; field: string; sample: string }>;
  fields: Field[];
  left: Array<{ row: number; text: string }>;
  groups: Array<{ field: string; word: string; key: string; rows: number; value: string; guess: boolean }>;
  rows: Row[];
}
interface Answers {
  heading?: number;
  columns?: string[];
  edits: Record<string, string>;
  words: Record<string, Record<string, string>>;
  choices: Record<string, Choice>;
  all: { here?: Choice; same?: Choice };
}
interface Made { id: string; name: string; row: number }
interface Result { id: string; created: Made[]; updated: Made[] }
interface Recent { id: string; name: string; at: string; who: string | null; created: number; updated: number }

const none: Answers = { edits: {}, words: {}, choices: {}, all: {} };
const EXAMPLE = {
  leads: ['Name,Phone,Email,City,Area,Source,Requirement,Budget,Next follow-up,Notes', 'Priya Sharma,98200 11111,priya@example.com,Mumbai,Andheri West,Instagram,Full home interiors,15 lakh,28/12/2026,3 BHK handover in March'],
  architecture: ['Name,Phone,Email,City,Area,Source,Requirement,Budget,Next follow-up,Notes', 'Priya Sharma,98200 11111,priya@example.com,Pune,Baner,Referral,Architecture design,1.5 crore,28/12/2026,House on a 2400 sq ft plot'],
  contacts: ['Name,Company,Phone,Email,Type,City,Address,GSTIN,Notes', 'Ravi Traders,Ravi Traders,98200 22222,sales@example.com,Vendor,Pune,"Shop 4, Timber Market",27AAPFU0939F1ZV,Plywood and laminates'],
};
const csv = (rows: string[][]) => `\uFEFF${rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(',')).join('\r\n')}`;
const save = (name: string, text: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

/** One value of a row, changed where it stands: press it, type or choose, Enter. */
function Cell({ field, row, open: always, onSave }: { field: Field; row: Row; open: boolean; onSave: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const shown = row.texts[field.key] ?? '';
  const mark = row.marks[field.key];
  const label = t.editCell(field.label, row.i + 1);
  const finish = (v: string) => {
    setOpen(false);
    if (v.trim() !== shown.trim()) onSave(v.trim());
  };
  let body: ReactNode;
  if ((open || always) && field.options && field.kind !== 'multi_select') {
    const now = field.options.find((o) => o.label === shown)?.key ?? '';
    body = (
      <TextSelect className="imp-choice" label={label} startOpen={open} value={now} onDone={() => setOpen(false)} onChange={onSave} options={[{ key: '', label: t.clear }, ...field.options.map((o) => ({ key: o.key, label: o.label }))]} />
    );
  } else if (open || always) {
    const keys = { onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => finish(e.currentTarget.value) };
    body = field.kind === 'long' ? (
      <textarea key={shown} className="imp-input" aria-label={label} autoFocus={open} defaultValue={shown} rows={4} {...keys} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }} />
    ) : (
      <input
        key={shown}
        className="imp-input"
        aria-label={label}
        aria-invalid={always || undefined}
        autoFocus={open}
        defaultValue={shown}
        inputMode={field.kind === 'phone' ? 'tel' : undefined}
        placeholder={always ? field.label : undefined}
        {...keys}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.currentTarget.value = shown;
            setOpen(false);
          }
        }}
      />
    );
  } else
    body = (
      <button type="button" className="imp-cell" aria-label={`${label}: ${shown || t.clear}`} onClick={() => setOpen(true)}>
        {shown}
      </button>
    );
  return (
    <>
      {body}
      {mark && !row.stop && <span className="imp-mark">{mark}</span>}
    </>
  );
}

/** One line of what needs a look: what it is, and the answer as a dropdown. */
function Line({ text, more, children }: { text: ReactNode; more?: string; children?: ReactNode }) {
  return (
    <li className="imp-line">
      <span className="imp-line-text">
        {text}
        {more && <span className="muted">{` · ${more}`}</span>}
      </span>
      {children}
    </li>
  );
}

/**
 * Bringing in a list from Excel, in two screens: the file, then its rows as they will be saved with whatever needs a
 * look above them. Pressing Import saves exactly what is shown. Afterwards the whole import can be undone.
 */
export function ImportWizard({ object, noun = object, type: startType = 'client', options, onClose }: { object: ImportObject; /** What the page calls them. */ noun?: 'leads' | 'contacts' | 'vendors'; type?: string; options: { sources: Array<{ key: string; label: string }>; types?: Array<{ key: string; label: string }> }; onClose: () => void }) {
  const client = useQueryClient();
  const { user } = useSession();
  const firm = useFirmKind();
  const isMobile = useIsMobile();
  const [ask, askWindow] = useConfirm();
  const words = t.nouns[noun];
  const many = (n: number) => t.n(n, words);
  const [file, setFile] = useState<{ name: string; sheets: Sheet[]; at: number; id: number } | null>(null);
  const [answers, setAnswers] = useState<Answers>(none);
  const [owner, setOwner] = useState<string | null>(user?.id ?? null);
  const [source, setSource] = useState('other');
  const [type, setType] = useState(startType);
  const [show, setShow] = useState(100);
  const [allWords, setAllWords] = useState(false);
  const [result, setResult] = useState<{ made: Result; out: Row[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const top = useRef<HTMLElement>(null);

  const cells = file?.sheets[file.at]?.cells;
  const input = { ...answers, ownerId: owner, source, type };
  const check = useQuery({
    queryKey: ['import-check', object, file?.id, file?.at, input],
    queryFn: () => api<Check>(`/api/import/${object}/check`, { method: 'POST', quiet: true, json: { cells, ...input } }),
    enabled: Boolean(cells) && !result,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
  });
  const data = cells ? check.data : undefined;
  const recent = useQuery({ queryKey: ['import-recent', object], queryFn: () => api<{ imports: Recent[] }>(`/api/import/${object}/recent`), enabled: !file });

  const load = (name: string, sheets: Sheet[]) => {
    // The sheet with the most rows is the list; the others are a press away.
    const at = sheets.reduce((best, s, i) => (s.cells.length > sheets[best]!.cells.length ? i : best), 0);
    if (sheets.length === 1 && sheets[0]!.cells.length > 5050) return setError(new Error(t.tooMany(sheets[0]!.cells.length)));
    setError(null);
    setAnswers(none);
    setShow(100);
    setFile({ name, sheets, at, id: Date.now() });
  };
  const take = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      load(f.name, await readFile(f));
    } catch (e) {
      setError(new Error(t.unread[e instanceof UnreadSheet ? e.why : 'broken']));
    } finally {
      setBusy(false);
    }
  };
  const pasted = (text: string) => {
    const rows = parseSheet(text);
    if (rows.length) load(t.pasted, [{ name: '', cells: rows }]);
  };
  const paste = useRef(pasted);
  useEffect(() => {
    paste.current = pasted;
  });
  // On the first screen, pasting works wherever the cursor is.
  useEffect(() => {
    if (file) return;
    const onPaste = (e: ClipboardEvent) => {
      const f = e.clipboardData?.files[0];
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (text.trim()) {
        e.preventDefault();
        paste.current(text);
      } else if (f) void take(f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- take only sets state
  }, [file]);
  useEffect(() => {
    if (top.current) top.current.scrollTop = 0;
  }, [file?.id, result]);

  const refresh = () => Promise.all(['leads', 'contacts', 'vendors', 'setup', 'import-recent', 'lead-path', 'dashboard', 'menu-counts'].map((k) => client.invalidateQueries({ queryKey: [k] })));
  const close = async () => {
    if (busy) return;
    if (file && !result && !(await ask({ title: t.leaveTitle, body: t.leaveBody, action: t.leave, danger: false }))) return;
    onClose();
  };
  const closeNow = useRef(close);
  useEffect(() => {
    closeNow.current = close;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.create-wrap') && void closeNow.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const set = (change: Partial<Answers>) => setAnswers((a) => ({ ...a, ...change }));
  const editCell = (row: number, field: string, v: string) => setAnswers((a) => ({ ...a, edits: { ...a.edits, [`${row}:${field}`]: v } }));
  const choose = (row: number, c: Choice) => setAnswers((a) => ({ ...a, choices: { ...a.choices, [row]: c } }));
  const setColumn = (at: number, field: string) => {
    if (!data || at < 0) return;
    // A field belongs to one column: the one that had it is kept in the notes instead.
    const columns = data.columns.map((c, i) => (i === at ? field : c.field === field && field !== 'keep' && field !== 'skip' ? 'keep' : c.field));
    set({ columns });
  };
  const wordIs = (field: string, word: string, v: string) => setAnswers((a) => ({ ...a, words: { ...a.words, [field]: { ...a.words[field], [word]: v } } }));

  const rows = useMemo(() => data?.rows ?? [], [data]);
  // Rows that needed a look when the file was read come first, and stay where they are while they are put right.
  const [first, setFirst] = useState<{ id: string; rows: number[] }>({ id: '', rows: [] });
  const fileKey = `${file?.id}-${file?.at}`;
  if (data && !check.isPlaceholderData && first.id !== fileKey) setFirst({ id: fileKey, rows: [...rows.filter((r) => r.stop), ...rows.filter((r) => !r.stop && (r.state !== 'new' || Object.keys(r.marks).length > 0))].map((r) => r.i) });
  const ordered = useMemo(() => [...first.rows.flatMap((i) => rows.find((r) => r.i === i) ?? []), ...rows.filter((r) => !first.rows.includes(r.i))], [rows, first]);

  const fresh = data && !check.isPlaceholderData;
  const saved = rows.filter((r) => r.state !== 'stop' && (r.choice === 'new' || (r.choice === 'add' && r.here!.adds.length > 0)));
  const out = rows.filter((r) => r.state === 'stop' || r.choice === 'skip');
  const field = (key: string) => data?.fields.find((f) => f.key === key);
  const notes = data?.fields.at(-1);
  // Every field some row fills in, in the order of the file, the notes last.
  const used = useMemo(() => {
    if (!data) return [];
    const inFile = data.columns.map((c) => c.field);
    const has = (f: Field) => inFile.includes(f.key) || data.rows.some((r) => r.texts[f.key] || r.marks[f.key]);
    const last = data.fields.at(-1)!.key;
    const at = (f: Field) => (f.key === 'name' ? -2 : f.key === last ? 999 : f.key === 'phone' ? -1 : inFile.includes(f.key) ? inFile.indexOf(f.key) : f.key === 'sourceDetail' ? inFile.indexOf('source') + 0.5 : f.key === 'altPhone' ? -0.5 : 500);
    const list = data.fields.filter((f) => has(f) || f.key === 'name' || f.key === 'phone');
    return list.sort((a, b) => at(a) - at(b));
  }, [data]);

  const run = async () => {
    if (!cells) return;
    setBusy(true);
    setError(null);
    try {
      const made = await api<Result>(`/api/import/${object}`, { method: 'POST', quiet: true, json: { cells, ...input, name: file!.name } });
      setResult({ made, out });
      await refresh();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const undo = async (id: string, count: string) => {
    if (!(await ask({ title: t.undoTitle(count), body: t.undoBody, action: t.undo }))) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ removed: number; kept: Made[] }>(`/api/import/undo/${id}`, { method: 'POST', quiet: true });
      toast(t.undone(many(r.removed)), { kind: 'success', ...(r.kept.length ? { persist: true, description: t.undoneKept(`${r.kept.slice(0, 8).map((k) => k.name).join(', ')}${r.kept.length > 8 ? ` +${r.kept.length - 8}` : ''}`) } : {}) });
      setResult(null);
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: ['import-check'] })]);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const columnOptions = (at: number) => {
    const c = data!.columns[at]!;
    return [...data!.fields.map((f) => ({ key: f.key, label: f.label })), ...(c.field === 'lastName' ? [{ key: 'lastName', label: labels.leads.name }] : []), { key: 'keep', label: t.keptIn(notes!.label) }, { key: 'skip', label: t.skipColumn }];
  };
  const headingOf = (at: number) => data!.columns[at]!.heading || t.noHeading(at + 1);

  const resultCell = (r: Row): ReactNode => {
    if (r.stop) return <span className="text-danger">{r.stop}</span>;
    if (r.state === 'here' && r.here) {
      const h = r.here;
      const opts: Array<{ key: Choice; label: string }> = [...(h.canOpen ? [{ key: 'add' as const, label: t.addTo(h.name) }] : []), { key: 'new', label: t.asNew(words[0]) }, { key: 'skip', label: t.leaveOut }];
      return (
        <>
          <TextSelect label={t.result} options={opts} value={r.choice} onChange={(v) => choose(r.i, v)} />
          <span className="imp-sub">{!h.canOpen ? t.ownedBy(h.owner) : r.choice === 'add' ? (h.adds.length ? t.adds(h.adds.join(', ').toLowerCase()) : t.addsNothing) : ''}</span>
        </>
      );
    }
    if (r.state === 'same') return <TextSelect label={t.result} options={[{ key: 'join', label: t.joinRow(r.same! + 1) }, { key: 'new', label: t.asNew(words[0]) }, { key: 'skip', label: t.leaveOut }]} value={r.choice} onChange={(v) => choose(r.i, v)} />;
    return r.choice === 'skip' ? <button type="button" className="lk" onClick={() => choose(r.i, 'new')}>{t.putBack}</button> : null;
  };
  const needs = (r: Row, f: Field) => Boolean(r.stop) && ((f.key === 'name' && !r.texts.name) || (f.key === 'phone' && (!r.texts.phone || Boolean(r.marks.phone)) && !/letters/.test(r.stop!) && r.stop !== 'Needs a name.'));
  const drop = (r: Row) => r.state === 'new' && r.choice !== 'skip' && <IconButton spacing="compact" appearance="subtle" icon={CrossIcon} label={t.leaveOut} isTooltipDisabled onClick={() => choose(r.i, 'skip')} />;

  const lines = () => {
    if (!data) return null;
    const at = (key: string) => data.columns.findIndex((c) => c.field === key);
    const missing = [...(at('name') < 0 && !(object === 'contacts' && at('company') >= 0) ? (['name'] as const) : []), ...(at('phone') < 0 && at('email') < 0 ? (['phone'] as const) : [])];
    const here = rows.filter((r) => r.state === 'here');
    const same = rows.filter((r) => r.state === 'same');
    const one = (list: Row[]) => (new Set(list.map((r) => r.choice)).size > 1 ? 'mixed' : list[0]!.choice);
    const forAll = (kind: 'here' | 'same', list: Row[], names: Record<string, string>) => {
      const now = one(list);
      return (
        <TextSelect<string>
          label={kind === 'here' ? t.here('') : t.same(list.length)}
          options={[...(now === 'mixed' ? [{ key: 'mixed', label: t.mixed }] : []), ...Object.entries(names).map(([key, label]) => ({ key, label }))]}
          value={now}
          onChange={(v) => v !== 'mixed' && setAnswers((a) => ({ ...a, all: { ...a.all, [kind]: v as Choice }, choices: Object.fromEntries(Object.entries(a.choices).filter(([i]) => !list.some((r) => r.i === Number(i)))) }))}
        />
      );
    };
    const extra = data.columns.map((c, i) => ({ ...c, i })).filter((c) => (c.heading || c.sample) && (isMobile || c.field === 'keep' || c.field === 'skip'));
    const groups = allWords ? data.groups : data.groups.slice(0, 8);
    const noSource = object === 'leads' && rows.some((r) => !r.texts.source);
    const noType = object === 'contacts' && noun !== 'vendors' && rows.some((r) => !r.texts.type);
    const toCheck = missing.length + data.groups.length + here.length + same.length > 0;
    const columnLines = extra.map((c) => (
      <Line key={c.i} text={t.column(headingOf(c.i))} more={c.sample.slice(0, 40)}>
        <TextSelect label={t.columnIs(headingOf(c.i))} options={columnOptions(c.i)} value={c.field} onChange={(v) => setColumn(c.i, v)} />
      </Line>
    ));
    return (
      <div className="imp-top-lines">
        {toCheck && (
          <section className="imp-lines" aria-label={t.check}>
            <h2>{t.check}</h2>
            <ul>
              {missing.map((key) => (
                <Line key={key} text={<strong>{t.chooseColumn[key]}</strong>}>
                  <TextSelect<string> label={t.chooseColumn[key]} options={[{ key: '', label: t.pick }, ...data.columns.map((c, i) => ({ key: String(i), label: [headingOf(i), c.sample.slice(0, 24)].filter(Boolean).join(': ') }))]} value="" onChange={(v) => v && setColumn(Number(v), key)} />
                </Line>
              ))}
              {here.length > 0 && <Line text={t.here(many(here.length))}>{forAll('here', here, t.hereAll)}</Line>}
              {same.length > 0 && <Line text={t.same(same.length)}>{forAll('same', same, t.sameAll)}</Line>}
              {groups.map((g) => {
                const f = field(g.field)!;
                return (
                  <Line key={`${g.field}-${g.key}`} text={t.word(f.label, g.word)} more={g.rows > 1 ? t.rows(g.rows) : undefined}>
                    <TextSelect label={t.word(f.label, g.word)} options={[{ key: '', label: g.field === 'source' ? t.keepSource : t.keepIn(notes!.label) }, ...(f.options ?? [])]} value={g.value} onChange={(v) => wordIs(g.field, g.key, v)} />
                  </Line>
                );
              })}
            </ul>
            {data.groups.length > groups.length && <button type="button" className="lk" onClick={() => setAllWords(true)}>{t.moreWords(data.groups.length - groups.length)}</button>}
          </section>
        )}
        <div>
        {columnLines.length > 0 && (isMobile ? (
          <details className="imp-lines">
            <summary>{t.columns}</summary>
            <ul>{columnLines}</ul>
          </details>
        ) : (
          <section className="imp-lines" aria-label={t.columns}>
            <h2>{t.columns}</h2>
            <ul>{columnLines}</ul>
          </section>
        ))}
        <ul className="imp-rest">
          <Line text={t.ownerForRest}><PersonSelect inline label={t.ownerForRest} value={owner} onChange={(v) => setOwner(v ?? user?.id ?? null)} /></Line>
          {noSource && <Line text={t.sourceForRest}><TextSelect label={t.sourceForRest} options={options.sources} value={source} onChange={setSource} /></Line>}
          {noType && <Line text={t.typeForRest}><TextSelect label={t.typeForRest} options={options.types ?? []} value={type} onChange={setType} /></Line>}
        </ul>
        </div>
      </div>
    );
  };

  const table = () => {
    const page = ordered.slice(0, show);
    const anyResult = rows.some((r) => r.state !== 'new' || r.choice === 'skip');
    const state = (r: Row) => (r.stop ? 'is-stop' : r.choice === 'skip' || r.choice === 'join' ? 'is-out' : undefined);
    return (
      <section aria-label={t.table}>
        {isMobile ? (
          <ul className="imp-cards">
            {page.map((r) => (
              <li key={r.i} className={['imp-row', state(r)].filter(Boolean).join(' ')}>
                <div className="imp-row-head">
                  <span className="muted">{`${t.row} ${r.i + 1}`}</span>
                  <span className="fill">{resultCell(r)}</span>
                  {drop(r)}
                </div>
                <dl>
                  {used.filter((f) => r.texts[f.key] || r.marks[f.key] || needs(r, f)).map((f) => (
                    <div key={f.key}>
                      <dt>{f.label}</dt>
                      <dd><Cell field={f} row={r} open={needs(r, f)} onSave={(v) => editCell(r.i, f.key, v)} /></dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <div className="imp-scroll">
            <table className="imp-table">
              <thead>
                <tr>
                  <th scope="col"><span className="imp-th">{t.row}</span></th>
                  {anyResult && <th scope="col"><span className="imp-th">{t.result}</span></th>}
                  {used.map((f) => {
                    const at = data!.columns.findIndex((c) => c.field === f.key);
                    const head = at >= 0 ? data!.columns[at]!.heading : '';
                    return (
                      <th key={f.key} scope="col">
                        {at >= 0 ? <TextSelect label={t.columnIs(headingOf(at))} options={columnOptions(at)} value={f.key} onChange={(v) => setColumn(at, v)} /> : <span className="imp-th">{f.label}</span>}
                        {head && head.toLowerCase() !== f.label.toLowerCase() && <span className="imp-sub">{head}</span>}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {page.map((r) => (
                  <tr key={r.i} className={state(r)}>
                    <th scope="row"><span className="imp-no">{r.i + 1}{drop(r)}</span></th>
                    {anyResult && <td className="imp-result">{resultCell(r)}</td>}
                    {used.map((f) => (
                      <td key={f.key} className={[`is-${f.kind}`, r.marks[f.key] && !r.stop ? 'is-marked' : ''].join(' ')}>
                        <Cell field={f} row={r} open={needs(r, f)} onSave={(v) => editCell(r.i, f.key, v)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ordered.length > show && <button type="button" className="lk imp-more" onClick={() => setShow((n) => n + 100)}>{t.showMore(Math.min(100, ordered.length - show))}</button>}
      </section>
    );
  };

  const total = result ? result.made.created.length + result.made.updated.length : 0;
  return createPortal(
    <div className="imp-page" role="dialog" aria-modal="true" aria-label={t.title(words[1])}>
      <header className="imp-top">
        <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={() => void close()} />
        <h1 className="imp-title">{t.title(words[1])}</h1>
        {file && !result && (
          <span className="imp-file">
            <span className="imp-file-name">{file.name}</span>
            {file.sheets.length > 1 && <TextSelect label={t.sheet} options={file.sheets.map((s, i) => ({ key: String(i), label: s.name }))} value={String(file.at)} onChange={(v) => { setAnswers(none); setFile({ ...file, at: Number(v) }); }} />}
            <button type="button" className="lk" onClick={() => { setFile(null); setError(null); }}>{t.otherFile}</button>
          </span>
        )}
      </header>

      <main className="imp-body" ref={top}>
        <ErrorNotice error={error ?? (file ? check.error : null)} />

        {!file && (
          <div className="imp-start">
            <FilePick id="imp-file" accept=".xlsx,.xlsm,.csv,.tsv,.txt,.xls" hint={t.dropHint} files={[]} onFiles={(list) => void take(list[0])} />
            <label className="imp-paste">
              <span>{t.paste}</span>
              <textarea rows={3} placeholder={t.pasteHint} onChange={(e) => { if (/[\n\t]/.test(e.currentTarget.value.trim())) pasted(e.currentTarget.value); }} />
            </label>
            <button type="button" className="lk" onClick={() => save(`${noun}-example.csv`, `\uFEFF${EXAMPLE[object === 'contacts' ? 'contacts' : firm.type === 'architecture' ? 'architecture' : 'leads'].join('\r\n')}\r\n`)}>{t.example}</button>
            {(recent.data?.imports.length ?? 0) > 0 && (
              <section className="imp-lines" aria-label={t.recent}>
                <h2>{t.recent}</h2>
                <ul>
                  {recent.data!.imports.map((r) => (
                    <Line key={r.id} text={r.name} more={t.recentBy(many(r.created + r.updated), formatDate(r.at), r.who)}>
                      <button type="button" className="lk" disabled={busy} onClick={() => void undo(r.id, many(r.created + r.updated))}>{t.undo}</button>
                    </Line>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {file && !result && (!data ? check.isError ? null : <Loading /> : (
          <>
            <p className="imp-count" role="status">
              <strong>{t.toImport(many(saved.length))}</strong>
              <span className="muted">{[t.inFile(rows.length), out.length ? t.leftOut(out.length) : ''].filter(Boolean).join(' · ')}</span>
            </p>
            {lines()}
            {data.left.length > 0 && <p className="muted imp-above">{t.above(data.left.slice(0, 5).map((l) => `${t.row.toLowerCase()} ${l.row}, “${l.text}”`).join('; '))}</p>}
            {rows.length > 0 && table()}
          </>
        ))}

        {result && (
          <div className="imp-start">
            <h2 className="imp-done">{result.made.created.length ? t.done(many(result.made.created.length)) : t.doneAdded(many(result.made.updated.length))}</h2>
            {result.made.created.length > 0 && result.made.updated.length > 0 && <p>{t.doneAdded(many(result.made.updated.length))}</p>}
            {result.out.length > 0 && (
              <p>
                {t.outTitle(result.out.length)}{' '}
                <button type="button" className="lk" onClick={() => save(`${file!.name.replace(/\.[a-z]+$/i, '')} - ${t.outFile}.csv`, csv([...(data && data.heading >= 0 ? [cells![data.heading]!] : []), ...result.out.map((r) => cells![r.i]!)]))}>{t.outDownload}</button>
              </p>
            )}
            <ul className="imp-made">
              {[...result.made.created, ...result.made.updated].slice(0, show).map((m) => (
                <li key={m.id}><a href={`/app/${noun === 'vendors' ? 'purchase/vendors' : object}/${m.id}`} target="_blank" rel="noopener" title={t.openHint(m.name)}>{m.name}</a></li>
              ))}
            </ul>
            {total > show && <button type="button" className="lk" onClick={() => setShow((n) => n + 100)}>{t.showMore(Math.min(100, total - show))}</button>}
          </div>
        )}
      </main>

      {file && (
        <footer className="imp-foot">
          {result ? (
            <>
              <Button isDisabled={busy} onClick={() => void undo(result.made.id, many(total))}>{t.undo}</Button>
              <Button appearance="primary" onClick={onClose}>{t.finish}</Button>
            </>
          ) : (
            <>
              <Button appearance="subtle" onClick={() => void close()}>{labels.common.cancel}</Button>
              <Button appearance="primary" isLoading={busy} isDisabled={!saved.length || !fresh} onClick={() => void run()}>{t.import(many(saved.length))}</Button>
            </>
          )}
        </footer>
      )}
      {askWindow}
    </div>,
    document.body,
  );
}
