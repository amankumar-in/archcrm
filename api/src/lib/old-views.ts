import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { pipeline, pipelineStage } from '../db/schema/index.js';

/**
 * Views saved while Leads and Deals were two lists, read as views of the one Leads list. Nothing stored is changed: a view
 * is put in today's words each time it is read, and is stored that way only when its owner saves it again.
 */
interface Condition { col: string; op: string; value: string; group?: number; quick?: boolean }
interface ViewState { filters?: Condition[]; match?: 'all' | 'any'; sort?: { key: string; dir: 1 | -1 } | null; cols?: string[] | null }

/** Words of the old Status column that changed. "Qualified" reads as Contacted; a converted lead is anywhere in the pipeline. */
const STATUS: Record<string, string> = { 'Attempting contact': 'No reply yet', Qualified: 'Contacted', Unqualified: 'Lost' };
/** The Deals list's columns under their names on Leads. The rest (weighted value, days in stage) no longer exist. */
const DEAL_COLUMNS: Record<string, string> = { deal: 'name', client: 'name', stage: 'status', value: 'value', close: 'close', next: 'followUp', source: 'source', owner: 'owner', revisit: 'backOn', lostTo: 'lostTo', branch: 'branch' };

export interface Stages { open: string[]; won: string[]; lost: string[] }
export async function stageNames(workspaceId: string): Promise<Stages> {
  const rows = await db.select({ name: pipelineStage.name, kind: pipelineStage.kind }).from(pipelineStage).innerJoin(pipeline, eq(pipeline.id, pipelineStage.pipelineId)).where(and(eq(pipeline.workspaceId, workspaceId))).orderBy(asc(pipelineStage.position));
  const of = (kind: string) => [...new Set(rows.filter((r) => r.kind === kind).map((r) => r.name))];
  return { open: of('open'), won: of('won'), lost: of('lost') };
}

function change(query: string, edit: (v: ViewState) => ViewState) {
  try {
    const raw = new URLSearchParams(query).get('v');
    return raw ? `v=${encodeURIComponent(JSON.stringify(edit(JSON.parse(raw) as ViewState)))}` : query;
  } catch {
    return query;
  }
}

/** A view of the old Leads list: the same columns, with the statuses in today's words. */
export function leadsView(query: string, stages: Stages) {
  const mine = new Set([...stages.open, ...stages.won, ...stages.lost]);
  // A firm's own stage may carry one of the old words; that one is meant as it stands.
  const words = (value: string) => [...new Set(value.split('|').flatMap((w) => (mine.has(w) ? [w] : w === 'Converted to deal' ? [...stages.open, ...stages.won] : [STATUS[w] ?? w])))];
  return change(query, (v) => ({
    ...v,
    filters: (v.filters ?? []).map((f) => {
      if (f.col !== 'status' || !['in', 'is', 'not'].includes(f.op)) return f;
      const now = words(f.value);
      return { ...f, op: f.op === 'is' && now.length > 1 ? 'in' : f.op, value: now.join('|') };
    }),
  }));
}

/** A view of the old Deals list. It showed what was in the pipeline, so unless the view chose stages it is kept to those. */
export function dealsView(query: string, stages: Stages) {
  const column = (key: string) => (key.startsWith('cf.') ? `d.${key}` : (DEAL_COLUMNS[key] ?? null));
  const word = (w: string) => (stages.lost.includes(w) ? 'Lost' : w);
  return change(query, (v) => {
    const filters = (v.filters ?? []).flatMap((f) => {
      const col = column(f.col);
      return col ? [{ ...f, col, value: col === 'status' ? [...new Set(f.value.split('|').map(word))].join('|') : f.value }] : [];
    });
    const ended = filters.some((f) => f.col === 'backOn' || f.col === 'lostTo');
    if (!filters.some((f) => f.col === 'status')) filters.push({ col: 'status', op: 'in', value: ended ? 'Lost' : stages.open.join('|'), quick: true });
    const sort = v.sort ? column(v.sort.key) : null;
    const cols = v.cols?.map(column).filter((c): c is string => c !== null && c !== 'name');
    return { ...v, filters, sort: sort ? { key: sort, dir: v.sort!.dir } : null, cols: cols?.length ? [...new Set(cols)] : null };
  });
}
