import { labels } from '../labels';
import { formatFeetInches } from './measure';
import type { Room } from './visits';

const v = labels.visits;

/** "12' × 8' × 10'" when all three are in; otherwise only what was measured, each by name, never a question mark. */
export function roomSize(r: Pick<Room, 'lengthFt' | 'widthFt' | 'heightFt'>): string {
  const sides: Array<[string, number | null | undefined]> = [[v.length, r.lengthFt], [v.width, r.widthFt], [v.height, r.heightFt]];
  const known = sides.filter((s): s is [string, number] => s[1] != null);
  if (!known.length) return v.notMeasured;
  if (known.length === sides.length) return known.map(([, x]) => formatFeetInches(x)).join(' × ');
  return known.map(([name, x]) => `${name} ${formatFeetInches(x)}`).join(', ');
}
