import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { labels } from '../labels';
import { formatDateTime } from '../lib/leads';
import Button from '../ui/Button';
import { CalendarIcon, CashIcon, ClockIcon, EmailIcon, FileIcon, LocationIcon, PageIcon, PhoneIcon, WhatsappIcon } from '../ui/icons';

const icons: Record<string, typeof PhoneIcon> = { call: PhoneIcon, note: PageIcon, email: EmailIcon, whatsapp: WhatsappIcon, meeting: CalendarIcon, visit: LocationIcon, quote: FileIcon, money: CashIcon };
const FEW = 12;
/** Lines the app wrote itself get the picture of what they are about. */
const about = (x: HistoryItem) => (typeof x.title !== 'string' ? x.kind : /^Site visit/.test(x.title) ? 'visit' : /^Payment/.test(x.title) ? 'money' : /^Quotation/.test(x.title) ? 'quote' : x.kind);

export interface HistoryItem {
  key: string;
  at: string;
  /** call, note, email, whatsapp, meeting, visit or quote; anything else is a change the app recorded. */
  kind: string;
  title: ReactNode;
  body?: string;
  link?: string;
  who?: string | null;
  /** Where it was written, when that is another record: "Lead", "Deal". */
  on?: { label: string; to: string };
  extra?: ReactNode;
}

/** What has happened with a client, newest first: two short lines each, the same on a lead, deal and contact. */
export function History({ items }: { items: HistoryItem[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <p className="muted">{labels.contactRecord.noActivity}</p>;
  return (
    <>
      <ol className="hist">
        {(all ? items : items.slice(0, FEW)).map((x) => {
          const Icon = icons[about(x)] ?? ClockIcon;
          return (
            <li key={x.key}>
              <span className="hist-icon" aria-hidden="true"><Icon label="" size="small" /></span>
              <span className="hist-main">
                {!(x.kind === 'note' && x.body) && <span className={x.body ? 'hist-title' : undefined}>{x.link ? <Link to={x.link}>{x.title}</Link> : x.title}</span>}
                {x.body && <span className="pre-wrap">{x.body}</span>}
                {x.extra}
                <span className="t-detail">
                  {[formatDateTime(x.at), x.who].filter(Boolean).join(' · ')}
                  {x.on && <>{' · '}<Link className="lk-quiet" to={x.on.to}>{x.on.label}</Link></>}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {!all && items.length > FEW && <div><Button spacing="compact" onClick={() => setAll(true)}>{labels.contactRecord.showAll(items.length)}</Button></div>}
    </>
  );
}
