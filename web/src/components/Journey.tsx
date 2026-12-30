import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { labels } from '../labels';
import { api } from '../lib/api';

type Key = 'enquiry' | 'visit' | 'quotation' | 'project' | 'paid';
interface Step {
  key: Key;
  state: 'done' | 'now' | 'todo';
  ref: string | null;
  to: string | null;
}

/**
 * Where this client's job stands: Lead (with its stage), Site visit, Quotation, Project, Paid. It is the same strip on
 * the quotation, the visit and the project, and each step that exists is a link, so the records of one job are
 * one click apart in both directions. `here` is the step of the page you are on.
 */
export function Journey({ from, id, here }: { from: 'lead' | 'deal' | 'project' | 'quotation' | 'visit' | 'invoice'; id: string; here: Key }) {
  const q = useQuery({ queryKey: ['journey', from, id], queryFn: () => api<{ steps: Step[]; additional?: { ref: string; to: string | null } }>(`/api/journey?${from}=${id}`), staleTime: 15_000 });
  const steps = q.data?.steps ?? (['enquiry', 'visit', 'quotation', 'project', 'paid'] as Key[]).map((key): Step => ({ key, state: 'todo', ref: null, to: null }));
  const t = labels.journey;
  const { pathname } = useLocation();
  // A record on its own (an invoice or a quotation for a walk-in) has no job to show.
  if (q.data && !steps.some((s) => s.ref && s.key !== here)) return null;
  const more = q.data?.additional;
  if (more) {
    return (
      <p className="journey-note">
        {t.additional} {more.to ? <Link to={more.to} className="lk">{t.project(more.ref)}</Link> : t.project(more.ref)}
      </p>
    );
  }
  // A step that was skipped (a quotation with no site visit) is left out, not shown as a gap between two done ones.
  const reached = steps.reduce((last, s, i) => (s.state === 'todo' ? last : i), -1);
  const shown = steps.filter((s, i) => s.state !== 'todo' || i > reached || (s.key === here && s.ref));
  return (
    <nav className="journey" aria-label={t.label}>
      <ol className="jsteps">
        {shown.map((s) => {
          const cls = `jstep${s.state === 'done' ? ' is-done' : s.state === 'now' ? ' is-now' : ''}`;
          const body = (
            <>
              {t.steps[s.key]}
              {s.ref && <span className="jstep-sub">{s.ref}</span>}
            </>
          );
          return (
            <li key={s.key} className="journey-step">
              {/* The step of the page you are on is not a link, unless it points at another record: an earlier quotation of the same job. */}
              {s.to && s.to !== pathname ? (
                <Link to={s.to} className={cls}>{body}</Link>
              ) : (
                <span className={cls} aria-current={s.key === here ? 'step' : undefined}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
