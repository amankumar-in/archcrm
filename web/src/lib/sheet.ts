/** Reading spreadsheet rows for the import wizard: a CSV file, or rows pasted from Excel or Google Sheets (tab-separated). */

/** Parse CSV text (quotes, commas and new lines inside quotes). */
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
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim())) out.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) out.push(row);
  return out;
}


/** Pasted cells come tab-separated; a file or a paste without tabs is read as CSV. */
export function parseSheet(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  return parseCsv(text, firstLine.includes('\t') ? '\t' : ',');
}
