// DWG drawings shown in the browser: LibreDWG's dwg2dxf (GPL-3, run as its own program) makes a DXF copy, which the
// drawing viewer already opens. The copy is made on first view and kept beside the file.
import { execFile } from 'node:child_process';
import { access, chmod, copyFile, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { HttpError } from './errors.js';

const run = promisify(execFile);
export const dxfCopy = (file: string) => `${file}.preview.dxf`;
const making = new Map<string, Promise<string>>();

async function convert(file: string) {
  const out = dxfCopy(file);
  if (await access(out).then(() => true, () => false)) return out;
  const dir = await mkdtemp(path.join(tmpdir(), 'dwg-'));
  try {
    // The drawing comes from outside, so the converter gets no environment, no privileges, and bounded time, memory and output.
    const root = process.getuid?.() === 0;
    if (root) await chmod(dir, 0o777);
    const input = path.join(dir, 'in.dwg');
    const made = path.join(dir, 'out.dxf');
    await copyFile(file, input);
    await chmod(input, 0o644);
    const limits = process.platform === 'linux' ? 'ulimit -v 2000000; ulimit -f 600000; ' : '';
    // It can end with an error code for parts it doesn't know and still write a usable drawing.
    await run('/bin/sh', ['-c', `${limits}exec dwg2dxf -y -o "$1" "$2"`, 'sh', made, input], {
      cwd: dir,
      timeout: 60_000,
      killSignal: 'SIGKILL',
      maxBuffer: 20 * 1024 * 1024,
      env: { PATH: '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin' },
      ...(root ? { uid: 65534, gid: 65534 } : {}),
    }).catch((err: { killed?: boolean }) => {
      if (err.killed) throw err;
    });
    if (!(await stat(made).then((s) => s.size > 0, () => false))) throw new Error('No drawing came out');
    // Copied then renamed, so a half-written copy is never served.
    await copyFile(made, `${out}.part`);
    await rename(`${out}.part`, out);
    return out;
  } catch {
    throw new HttpError(422, 'no_preview', 'This drawing could not be opened for a preview. Download it to open in your CAD app.');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** The path of a DXF copy of a DWG file, made once even when several people open it together. */
export function dwgAsDxf(file: string) {
  let p = making.get(file);
  if (!p) {
    p = convert(file).finally(() => making.delete(file));
    making.set(file, p);
  }
  return p;
}
