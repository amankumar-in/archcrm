/**
 * Reading a spreadsheet for an import: an Excel file (.xlsx), a CSV file, or cells pasted from Excel or Google Sheets.
 * Everything is read in the browser, with no library: an .xlsx is a zip of XML files, and the browser can open both.
 * Rows keep their places, blank ones too, so "row 14" is row 14 in the person's own file.
 */

export interface Sheet { name: string; cells: string[][] }
/** Why a file could not be read; the words for each are in labels.importWizard.unread. */
export type Unread = 'oldExcel' | 'locked' | 'broken' | 'type' | 'big' | 'empty';
export class UnreadSheet extends Error {
  constructor(public readonly why: Unread) {
    super(why);
  }
}

const MAX_FILE = 15 * 1024 * 1024;
/** A sheet that unpacks to more than this is not a list of people. */
const MAX_PART = 150 * 1024 * 1024;

/** Parse CSV text (quotes, separators and new lines inside quotes). */
export function parseCsv(text: string, sep = ','): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      out.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) out.push([...row, cell]);
  return out;
}

/** Pasted cells come tab-separated; a file may use commas, or semicolons where Excel is set to a European language. */
export function parseSheet(text: string): string[][] {
  const start = text.slice(0, 4000);
  const count = (c: string) => start.split(c).length;
  const sep = start.includes('\t') ? '\t' : count(';') > count(',') ? ';' : ',';
  return tidy(parseCsv(text, sep));
}

/** Drops empty rows at the end, and trailing empty columns. */
function tidy(cells: string[][]): string[][] {
  const rows = cells.map((r) => r.map((c) => c.trim()));
  while (rows.length && !rows.at(-1)!.some(Boolean)) rows.pop();
  const width = Math.max(0, ...rows.map((r) => r.findLastIndex(Boolean) + 1));
  return rows.map((r) => r.slice(0, width));
}

/** Text as Excel saves it: UTF-8, UTF-16 ("Unicode text"), or the old Windows letters. */
function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function readFile(file: File): Promise<Sheet[]> {
  if (file.size > MAX_FILE) throw new UnreadSheet('big');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  // An old .xls and a workbook with a password both start with the same four bytes.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new UnreadSheet(/\.xls[xm]$/.test(name) ? 'locked' : 'oldExcel');
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!zip && !/\.(csv|tsv|txt)$/.test(name) && !file.type.startsWith('text/')) throw new UnreadSheet('type');
  let sheets: Sheet[];
  try {
    sheets = zip ? await readWorkbook(bytes) : [{ name: '', cells: parseSheet(decode(bytes)) }];
  } catch (e) {
    throw e instanceof UnreadSheet ? e : new UnreadSheet('broken');
  }
  const full = sheets.filter((s) => s.cells.length);
  if (!full.length) throw new UnreadSheet('empty');
  return full;
}

// ---------- .xlsx ----------
/** The files inside a zip, by name, each unpacked when asked for. */
function openZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new UnreadSheet('broken');
  const files = new Map<string, { at: number; size: number; packed: boolean }>();
  let p = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new UnreadSheet('broken');
    const [nameLength, extra, comment] = [view.getUint16(p + 28, true), view.getUint16(p + 30, true), view.getUint16(p + 32, true)];
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLength));
    files.set(name.replace(/^\//, ''), { at: view.getUint32(p + 42, true), size: view.getUint32(p + 20, true), packed: view.getUint16(p + 10, true) === 8 });
    p += 46 + nameLength + extra + comment;
  }
  return async (name: string): Promise<Document | null> => {
    const f = files.get(name);
    if (!f) return null;
    const start = f.at + 30 + view.getUint16(f.at + 26, true) + view.getUint16(f.at + 28, true);
    const part = bytes.slice(start, start + f.size);
    let text = '';
    if (f.packed) {
      const reader = new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const letters = new TextDecoder();
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_PART) {
          void reader.cancel();
          throw new UnreadSheet('big');
        }
        text += letters.decode(value, { stream: true });
      }
      text += letters.decode();
    } else text = new TextDecoder().decode(part);
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new UnreadSheet('broken');
    return doc;
  };
}

const all = (from: Document | Element | null, tag: string) => (from ? [...from.getElementsByTagNameNS('*', tag)] : []);
const place = (ref: string): [row: number, col: number] => {
  const [, letters = 'A', digits = '1'] = /^([A-Z]+)(\d+)$/.exec(ref) ?? [];
  return [Number(digits) - 1, [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1];
};
/** Whether a number format shows a date: letters for day, month, year or hour outside quotes and brackets. */
const isDate = (id: number, code: string | undefined) => (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58) || Boolean(code && /[dmyh]/i.test(code.replace(/"[^"]*"|\\.|\[[^\]]*\]|_./g, '').replace(/general|e[+-]/gi, '')));

async function readWorkbook(bytes: Uint8Array): Promise<Sheet[]> {
  const part = openZip(bytes);
  const book = await part('xl/workbook.xml');
  if (!book) throw new UnreadSheet('type');
  const rels = new Map(all(await part('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']));
  const later = all(book, 'workbookPr')[0]?.getAttribute('date1904');
  // Days are counted from 1900, or from 1904 in files first made on an old Mac.
  const firstDay = later === '1' || later === 'true' ? 24107 : 25569;
  const shared = all(await part('xl/sharedStrings.xml'), 'si').map((si) => all(si, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join(''));
  const styles = await part('xl/styles.xml');
  const codes = new Map(all(styles, 'numFmt').map((f) => [Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '']));
  const formats = all(all(styles, 'cellXfs')[0] ?? null, 'xf').map((x) => {
    const id = Number(x.getAttribute('numFmtId') ?? 0);
    return { date: isDate(id, codes.get(id)), percent: id === 9 || id === 10 || /%/.test(codes.get(id) ?? '') };
  });

  const valueOf = (c: Element): string => {
    const type = c.getAttribute('t');
    if (type === 'inlineStr') return all(c, 't').map((t) => t.textContent ?? '').join('');
    const v = all(c, 'v')[0]?.textContent ?? '';
    if (type === 's') return shared[Number(v)] ?? '';
    if (type === 'b') return v === '1' ? 'Yes' : 'No';
    if (type === 'e') return '';
    if (type === 'str' || type === 'd' || !v) return v;
    const n = Number(v);
    if (!Number.isFinite(n)) return v;
    const f = formats[Number(c.getAttribute('s') ?? 0)];
    if (f?.date && n >= 1) {
      const iso = new Date(Math.round((n - firstDay) * 86_400) * 1000).toISOString();
      return n % 1 ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : iso.slice(0, 10);
    }
    // 0.1 + 0.2 as Excel shows it, and a long phone number without an exponent.
    const plain = Number.isInteger(n) ? BigInt(n).toString() : String(Number(n.toPrecision(12)));
    return f?.percent ? `${Number((n * 100).toPrecision(10))}%` : plain;
  };

  const out: Sheet[] = [];
  for (const s of all(book, 'sheet')) {
    // A hidden sheet is not what the person sees when they open the file.
    if (s.getAttribute('state')?.toLowerCase().includes('hidden')) continue;
    const id = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? [...s.attributes].find((a) => a.localName === 'id')?.value ?? '';
    const target = rels.get(id) ?? '';
    const doc = await part(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
    if (!doc) continue;
    const cells: string[][] = [];
    let at = -1;
    for (const r of all(doc, 'row')) {
      at = r.hasAttribute('r') ? Number(r.getAttribute('r')) - 1 : at + 1;
      if (at > 60_000) break;
      const row: string[] = [];
      let col = -1;
      for (const c of all(r, 'c')) {
        const ref = c.getAttribute('r');
        col = ref ? place(ref)[1] : col + 1;
        if (col < 200) row[col] = valueOf(c).trim();
      }
      cells[at] = Array.from(row, (x) => x ?? '');
    }
    const grid = Array.from(cells, (r) => r ?? []);
    // One cell merged down several rows ("Instagram" beside five people) belongs to each of them.
    for (const m of all(doc, 'mergeCell')) {
      const [from = '', to = from] = (m.getAttribute('ref') ?? '').split(':');
      const [[top, left], [bottom]] = [place(from), place(to)];
      const text = grid[top]?.[left];
      if (!text || bottom === top) continue;
      for (let r = top + 1; r <= Math.min(bottom, grid.length - 1); r++) {
        // A blank row inside the merge stays blank.
        if (!grid[r]?.some(Boolean)) continue;
        while (grid[r]!.length < left) grid[r]!.push('');
        grid[r]![left] ||= text;
      }
    }
    out.push({ name: s.getAttribute('name') ?? '', cells: tidy(grid) });
  }
  return out;
}
