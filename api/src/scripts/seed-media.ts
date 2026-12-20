/**
 * Adds sample photos, renders, a 360° panorama and a 3D model to every project of a test firm, so the Photos
 * tab, covers and viewers show what a real firm would see. Only firms named "TEST DATA ..." are allowed, and a
 * project that already has sample media is skipped.
 *
 *   node dist/scripts/seed-media.js --firm "TEST DATA - Reviewer Interiors"
 *
 * Run it inside the API container.
 */
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { and, eq, like } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { project, projectPhoto, workspace } from '../db/schema/index.js';
import { filePath } from '../routes/media.js';

const { values } = parseArgs({ options: { firm: { type: 'string' } } });
const firmName = values.firm?.trim();
if (!firmName?.startsWith('TEST DATA')) throw new Error('Pass --firm "TEST DATA ..."; sample media only goes to test firms.');
const [firm] = await db.select().from(workspace).where(eq(workspace.name, firmName));
if (!firm) throw new Error(`No firm named ${firmName}`);

const dir = path.resolve(process.cwd(), 'seed-media');
const files: Array<{ file: string; mime: string; kind: 'photo' | 'render' | 'pano' | 'model'; room: string | null; phase: 'before' | 'after' | null; caption: string }> = [
  { file: 'site-measure-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Living room', phase: 'before', caption: 'Sample: measuring the living room' },
  { file: 'material-board-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Kitchen', phase: 'before', caption: 'Sample: finishes chosen for the kitchen' },
  { file: 'stone-samples-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Kitchen', phase: null, caption: 'Sample: countertop stone options' },
  { file: 'site-team-1600.webp', mime: 'image/webp', kind: 'photo', room: null, phase: null, caption: 'Sample: site team at work' },
  { file: 'living-mumbai-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Living room', phase: 'after', caption: 'Sample: living room, finished' },
  { file: 'dining-kitchen-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Kitchen', phase: 'after', caption: 'Sample: kitchen and dining, finished' },
  { file: 'living-kochi-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Living room', phase: null, caption: 'Sample: living room detail' },
  { file: 'living-bengaluru-1600.webp', mime: 'image/webp', kind: 'photo', room: 'Master bedroom', phase: 'after', caption: 'Sample: bedroom, finished' },
  { file: 'render-sofa.jpg', mime: 'image/jpeg', kind: 'render', room: 'Living room', phase: null, caption: 'Sample render: living room' },
  { file: 'render-tv.jpg', mime: 'image/jpeg', kind: 'render', room: 'Living room', phase: null, caption: 'Sample render: TV wall' },
  { file: 'pano.jpg', mime: 'image/jpeg', kind: 'pano', room: 'Living room', phase: null, caption: 'Sample 360° view: living room' },
  { file: 'living-room.glb', mime: 'model/gltf-binary', kind: 'model', room: 'Living room', phase: null, caption: 'Sample 3D model: living room' },
];

const projects = await db.select().from(project).where(eq(project.workspaceId, firm.id));
let added = 0;
for (const p of projects) {
  const [has] = await db.select({ id: projectPhoto.id }).from(projectPhoto).where(and(eq(projectPhoto.projectId, p.id), like(projectPhoto.caption, 'Sample%'))).limit(1);
  if (has) continue;
  let cover: string | null = null;
  for (const f of files) {
    const ext = path.extname(f.file).slice(1);
    const key = path.join(firm.id, 'projects', `${randomUUID()}.${ext}`);
    await mkdir(path.dirname(filePath(key)), { recursive: true });
    await copyFile(path.join(dir, f.file), filePath(key));
    const { size } = await stat(filePath(key));
    const [row] = await db
      .insert(projectPhoto)
      .values({ workspaceId: firm.id, projectId: p.id, fileName: f.file, mimeType: f.mime, sizeBytes: size, storageKey: key, caption: f.caption, kind: f.kind, room: f.room, phase: f.phase, createdBy: p.createdBy })
      .returning({ id: projectPhoto.id });
    if (f.file.startsWith('living-mumbai')) cover = row!.id;
    added += 1;
  }
  if (cover && !p.coverPhotoId) await db.update(project).set({ coverPhotoId: cover }).where(eq(project.id, p.id));
}
console.log(JSON.stringify({ firm: firm.name, projects: projects.length, added }));
await pool.end();
