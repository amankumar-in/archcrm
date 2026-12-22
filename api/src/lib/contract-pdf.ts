// Contracts as text: # Heading, ## Subheading, - bullet, **bold**, blank line between paragraphs. One small parser and
// a PDF of it (PDFKit) on A4 with the organization's name, page numbers and signature lines.
import { createRequire } from 'node:module';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const require = createRequire(import.meta.url);
// Noto Sans has ₹ and Devanagari; PDF's built-in fonts have neither.
const fontDir = path.dirname(require.resolve('@expo-google-fonts/noto-sans/package.json'));
const REGULAR = path.join(fontDir, '400Regular', 'NotoSans_400Regular.ttf');
const BOLD = path.join(fontDir, '700Bold', 'NotoSans_700Bold.ttf');

export type Block = { kind: 'h1' | 'h2' | 'bullet' | 'p'; runs: Array<{ text: string; bold: boolean }> };

export function parseContract(body: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const runs = (s: string) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') && x.endsWith('**') && x.length > 4 ? { text: x.slice(2, -2), bold: true } : { text: x, bold: false }));
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', runs: runs(para.join('\n')) });
    para = [];
  };
  for (const line of body.replace(/\r\n/g, '\n').split('\n')) {
    const m = /^(##|#|-)\s+(.*)$/.exec(line.trim());
    if (m) {
      flush();
      blocks.push({ kind: m[1] === '#' ? 'h1' : m[1] === '##' ? 'h2' : 'bullet', runs: runs(m[2]!) });
    } else if (!line.trim()) flush();
    else para.push(line.trim());
  }
  flush();
  return blocks;
}

export function contractPdf(opts: { title: string; body: string; firm: string; firmLine: string | null; client: string }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 64, bottom: 72, left: 64, right: 64 }, bufferPages: true, info: { Title: opts.title, Author: opts.firm } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('r', REGULAR).registerFont('b', BOLD);
    const width = doc.page.width - 128;
    const write = (b: Block, size: number, options: PDFKit.Mixins.TextOptions = {}) => {
      b.runs.forEach((r, i) => doc.font(r.bold || b.kind === 'h1' || b.kind === 'h2' ? 'b' : 'r').fontSize(size).text(r.text, { width, lineGap: 3, ...options, continued: i < b.runs.length - 1 }));
    };
    doc.font('b').fontSize(13).text(opts.firm, { width });
    if (opts.firmLine) doc.font('r').fontSize(9).text(opts.firmLine, { width });
    doc.moveDown(0.5).moveTo(64, doc.y).lineTo(64 + width, doc.y).lineWidth(0.75).stroke();
    doc.moveDown(1);
    for (const b of parseContract(opts.body)) {
      if (b.kind === 'h1') {
        write(b, 16, { align: 'center' });
        doc.moveDown(0.7);
      } else if (b.kind === 'h2') {
        // A heading never sits alone at the foot of a page.
        if (doc.y > doc.page.height - 130) doc.addPage();
        doc.moveDown(0.3);
        write(b, 11.5);
        doc.moveDown(0.25);
      } else if (b.kind === 'bullet') {
        if (doc.y > doc.page.height - 90) doc.addPage();
        const y = doc.y;
        doc.font('r').fontSize(10).text('•', 72, y, { width: 10, lineBreak: false });
        // The dot moved the cursor down a line; the words start beside it.
        doc.x = 86;
        doc.y = y;
        write(b, 10, { width: width - 22 });
        doc.x = 64;
        doc.moveDown(0.2);
      } else {
        write(b, 10);
        doc.moveDown(0.6);
      }
    }
    // Both signatures stay together.
    if (doc.y > doc.page.height - 190) doc.addPage();
    doc.moveDown(2.5);
    const y = doc.y;
    const half = (width - 32) / 2;
    ([[64, `For ${opts.firm}`], [64 + half + 32, opts.client]] as Array<[number, string]>).forEach(([x, name]) => {
      doc.moveTo(x, y + 36).lineTo(x + half, y + 36).stroke();
      doc.font('b').fontSize(10).text(name, x, y + 42, { width: half });
      doc.font('r').fontSize(9).text('Signature and date', x, doc.y, { width: half });
    });
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      // Footers sit in the bottom margin, so the margin is lifted or PDFKit adds a page for each.
      doc.page.margins.bottom = 0;
      doc.font('r').fontSize(8).text(`${opts.title} · Page ${i + 1} of ${range.count}`, 64, doc.page.height - 44, { width, align: 'center', lineBreak: false });
    }
    doc.end();
  });
}
