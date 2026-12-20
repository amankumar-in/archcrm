import CalendarIcon from '@atlaskit/icon/core/calendar';
import CommentIcon from '@atlaskit/icon/core/comment';
import EmailIcon from '@atlaskit/icon/core/email';
import LocationIcon from '@atlaskit/icon/core/location';
import PhoneIcon from '@atlaskit/icon/core/phone';
import TaskIcon from '@atlaskit/icon/core/task';
import { Link } from 'react-router';
import { labels } from '../labels';

const icons = { call: PhoneIcon, whatsapp: CommentIcon, email: EmailIcon, visit: LocationIcon, task: TaskIcon, meeting: CalendarIcon };

export type RecordAction = { kind: keyof typeof icons; href: string; external?: boolean };

/** Round action buttons under a record's name, as on HubSpot and Salesforce records. */
export function RecordActions({ actions }: { actions: RecordAction[] }) {
  const t = labels.recordActions;
  return (
    <div className="ractions">
      {actions.map((a) => {
        const Icon = icons[a.kind];
        const inner = (
          <>
            <span className="ract-icon" aria-hidden>
              <Icon label="" color="currentColor" />
            </span>
            <span className="ract-label">{t[a.kind]}</span>
          </>
        );
        return a.external || a.href.startsWith('tel:') || a.href.startsWith('mailto:') ? (
          <a key={a.kind} className="ract" href={a.href} target={a.external ? '_blank' : undefined} rel={a.external ? 'noopener noreferrer' : undefined}>
            {inner}
          </a>
        ) : (
          <Link key={a.kind} className="ract" to={a.href}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
