import Lozenge from '../../components/Lozenge';
import type { Stage } from '../../lib/deals';
import type { PathRow } from '../../lib/leadPath';
import { formatDate, formatDateTime, formatPhone, labelOf, type LeadOptions } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.leadPath;

/** What the client wants: the home and the work, else what was typed when they rang. */
export const wantOf = (x: Pick<PathRow, 'configuration' | 'service' | 'requirements'>, options?: LeadOptions) => {
  const what = [x.configuration && x.configuration !== 'na' ? labelOf(options?.configurations, x.configuration) : '', labelOf(options?.services, x.service)].filter(Boolean).join(' ');
  const said = x.requirements?.split('\n')[0]?.trim() ?? '';
  return what || (said.length > 60 ? `${said.slice(0, 58).trimEnd()}…` : said);
};

/** What a card says of the lead: what they want and where, else where they came from, else the number to ring. */
export const aboutOf = (x: PathRow, options?: LeadOptions) => [wantOf(x, options), x.locality || x.city].filter(Boolean).join(', ') || (x.source === 'other' ? '' : labelOf(options?.sources, x.source)) || formatPhone(x.phone);

/** With nothing planned: how long it has waited, or when the site was seen. */
export function sinceOf(x: PathRow, now = Date.now()) {
  if (nextState(x, now) !== 'none' || x.quoteAccepted) return '';
  if (x.lastVisitAt) return t.visitDone(formatDate(x.lastVisitAt));
  const days = Math.max(0, Math.floor((now - new Date(x.stage === 'new' ? x.createdAt : (x.stageChangedAt ?? x.createdAt)).getTime()) / 86_400_000));
  return x.stage === 'new' ? t.waited(days) : t.inStage(days);
}

export type NextState = 'none' | 'overdue' | 'today' | 'later' | 'closed';
/** Where the next step of an open lead stands: a follow-up, a task or a site visit, whichever is first. */
export function nextState(x: Pick<PathRow, 'kind' | 'nextAt'>, now = Date.now()): NextState {
  if (x.kind !== 'open') return 'closed';
  if (!x.nextAt) return 'none';
  const at = new Date(x.nextAt).getTime();
  if (at < now) return 'overdue';
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return at <= end.getTime() ? 'today' : 'later';
}

/** Days without a change past the stage's own limit, or 0. */
export function rotDays(x: PathRow, stage?: Stage) {
  if (!stage?.rottingDays || x.kind !== 'open') return 0;
  const idle = Math.floor((Date.now() - new Date(x.updatedAt ?? x.createdAt).getTime()) / 86_400_000);
  return idle > stage.rottingDays ? idle : 0;
}

/** What is next and when; red once its time has passed, amber when it is today or when nothing is planned. */
export function NextStep({ lead: x, short = false }: { lead: PathRow; short?: boolean }) {
  const st = nextState(x);
  if (st === 'closed') return x.backOn ? <span className="t-detail">{t.callBackOn(formatDate(x.backOn))}</span> : null;
  if (x.quoteAccepted && st !== 'overdue') return <span className="t-due">{t.quoteAccepted}</span>;
  if (st === 'none') {
    const since = sinceOf(x);
    return since ? <span className="t-detail">{since}</span> : null;
  }
  const what = x.nextKind ? t.nextKinds[x.nextKind] : '';
  const when = !short ? ` ${formatDateTime(x.nextAt!).replace(/^(Today|Tomorrow|Yesterday)/, (w) => w.toLowerCase())}` : st === 'today' ? ` ${labels.phone.today.toLowerCase()}` : ` ${formatDate(x.nextAt!)}`;
  return <span className={st === 'overdue' ? 't-late' : st === 'today' ? 't-due' : 't-detail'}>{`${what}${when}`}</span>;
}

/** The stage in words. Grey while it is open, green once booked, and why it was lost beside Lost. */
export function StageTag({ lead: x }: { lead: PathRow }) {
  const name = x.kind === 'lost' ? t.lost : x.kind === 'not_now' ? t.notNow : x.stageName;
  return (
    <span className="lozenge-row">
      <Lozenge appearance={x.kind === 'won' ? 'success' : 'default'}>{name}</Lozenge>
      {x.responseLate && <Lozenge appearance="removed">{labels.leads.late}</Lozenge>}
      {x.kind === 'lost' && x.lostReason && <span className="cell-sub">{x.lostReason}</span>}
    </span>
  );
}
