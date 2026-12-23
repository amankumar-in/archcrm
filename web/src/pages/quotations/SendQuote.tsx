import { useState } from 'react';
import { CreatePanel } from '../../components/CreatePanel';
import { TextAreaField } from '../../components/fields';
import { labels } from '../../labels';
import { formatFullDate, formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';
import { ChevronRightIcon, CopyIcon, EmailIcon, CheckMarkIcon, WhatsappIcon } from '../../ui/icons';

const e = labels.quoteEdit;

/**
 * The one way a quotation goes to a client. It shows the message before anything leaves, then the ways to send it:
 * WhatsApp (opens WhatsApp with the message; the person presses send there), email (its own window to check), the
 * client link, or "Mark as sent" for a quotation handed over another way.
 */
export function SendQuote({
  number,
  client,
  phone,
  email,
  total,
  validUntil,
  firm,
  onClose,
  onWhatsApp,
  onEmail,
  onCopy,
  onMarkSent,
  again = false,
  title,
  initialMessage,
  copyLabel,
  whatsappOnly = false,
  link = whatsappOnly ? undefined : null,
}: {
  number: string;
  client: string;
  phone: string;
  email: string;
  total: string;
  validUntil: string;
  firm: string;
  onClose: () => void;
  onWhatsApp: (message: string) => void;
  /** Left out where the document is not sent by email from here. */
  onEmail?: () => void;
  onCopy: () => void;
  onMarkSent?: () => void;
  /** Sending a quotation that is already with the client: nothing to lock and nothing to mark. */
  again?: boolean;
  /** The same window sends a purchase order to a vendor: its own title, message and words. */
  title?: string;
  initialMessage?: string;
  copyLabel?: string;
  /** A reminder: one message to read, change and send on WhatsApp. No link is added. */
  whatsappOnly?: boolean;
  /** The link that goes after the message: the address, or null when it is only made on sending. Left out when no link goes. */
  link?: string | null;
}) {
  const [message, setMessage] = useState(initialMessage ?? labels.quotes.sendMessage(client, firm, number, total));
  const ways = [
    { key: 'whatsapp', icon: WhatsappIcon, name: e.whatsapp, hint: formatPhone(phone), run: () => onWhatsApp(message) },
    ...(onEmail ? [{ key: 'email', icon: EmailIcon, name: e.emailWay, hint: email, run: onEmail }] : []),
    ...(whatsappOnly ? [] : [{ key: 'copy', icon: CopyIcon, name: copyLabel ?? e.copy, hint: '', run: onCopy }]),
    ...(onMarkSent && !again ? [{ key: 'sent', icon: CheckMarkIcon, name: e.markSent, hint: '', run: onMarkSent }] : []),
  ];
  return (
    <CreatePanel title={title ?? (again ? e.sendAgainTitle : e.sendTitle)(number, client || labels.quoteEdit.client.toLowerCase())} onClose={onClose}>
      {() => (
        <div className="vstack send-quote">
          {total && <p className="send-sum">{e.sendSummary(total, validUntil ? formatFullDate(validUntil) : '')}</p>}
          <TextAreaField id="sq-message" label={e.message} value={message} onChange={setMessage} />
          {link !== undefined && <p className="muted send-link">{link ? e.linkAdded(link) : e.linkLater}</p>}
          <ul className="send-ways">
            {ways.map((w) => (
              <li key={w.key}>
                <button type="button" className="send-way" onClick={w.run}>
                  <span className="ic">
                    <w.icon label="" />
                  </span>
                  <span className="item-main">
                    <span className="item-title">{w.name}</span>
                    {w.hint && <span className="item-sub">{w.hint}</span>}
                  </span>
                  <ChevronRightIcon label="" size="small" color="currentColor" />
                </button>
              </li>
            ))}
          </ul>
          <div className="create-foot">
            <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          </div>
        </div>
      )}
    </CreatePanel>
  );
}
