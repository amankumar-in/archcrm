import { useState } from 'react';
import { Link } from 'react-router';
import { WhenField } from '../../components/WhenField';
import { formatShortDay, formatTime } from '../../lib/calendar';
import { fromLocalInput, toLocalInput } from '../../lib/leads';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import { ClockIcon } from '../../ui/icons';

const t = labels.leadPath;

/** The next follow-up said as a sentence, with what to do about it. The date and time are fields only while being changed. */
export function FollowUp({ at, late, canEdit, onSet, onLog }: { at: string | null; late: boolean; canEdit: boolean; onSet: (at: string | null) => void; onLog: () => void }) {
  const [changing, setChanging] = useState(false);
  const when = at ? `${formatShortDay(new Date(at))}, ${formatTime(at)}` : '';
  return (
    <div className="follow-row">
      <span className={late ? 'ic ic-late' : at ? 'ic' : 'ic ic-due'} aria-hidden="true"><ClockIcon label="" /></span>
      <span className={late ? 'item-title fill text-danger' : 'item-title fill'}>{!at ? labels.leads.nextFollowUp : late ? t.followWasDue(when) : t.followDue(when)}</span>
      {/* A follow-up is also a task: said here, so nobody makes a second one. */}
      {at && !changing && <Link to="/app/tasks" className="lk t-detail">{t.alsoInTasks}</Link>}
      {canEdit && (!at || changing) && <WhenField id="follow-at" label={labels.leads.nextFollowUp} hideLabel clearable={false} value={toLocalInput(at)} onChange={(x) => onSet(x ? fromLocalInput(x) : null)} />}
      {canEdit && at && (changing ? (
        <span className="quick-actions">
          <Button appearance="subtle" onClick={() => { setChanging(false); onSet(null); }}>{t.followRemove}</Button>
          <Button onClick={() => setChanging(false)}>{t.followDone}</Button>
        </span>
      ) : (
        <span className="quick-actions">
          {/* What was promised is done by saying how the call went, and when to ring next. */}
          <Button onClick={onLog}>{labels.leadPath.logFollowUp}</Button>
          <Button appearance="subtle" onClick={() => setChanging(true)}>{t.followReschedule}</Button>
        </span>
      ))}
    </div>
  );
}
