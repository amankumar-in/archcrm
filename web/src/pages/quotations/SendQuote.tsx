import { useState } from 'react';
import { CreatePanel } from '../../components/CreatePanel';
import { TextAreaField } from '../../components/fields';
import { labels } from '../../labels';
import { formatFullDate } from '../../lib/leads';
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
  lockNote,
  copyLabel,
  whatsappOnly = false,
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
  lockNote?: string;
  copyLabel?: string;
  /** A reminder: one message to read, change and send on WhatsApp. No link is added. */
  whatsappOnly?: boolean;
}) {
  const [message, setMessage] = useState(initialMessage ?? labels.quotes.sendMessage(firm, number, total));
  const ways = [
    { key: 'whatsapp', icon: WhatsappIcon, name: e.whatsapp, hint: e.whatsappHint(phone), run: () => onWhatsApp(message) },
    ...(onEmail ? [{ key: 'email', icon: EmailIcon, name: e.emailWay, hint: e.emailHint(email), run: onEmail }] : []),
    ...(whatsappOnly ? [] : [{ key: 'copy', icon: CopyIcon, name: copyLabel ?? e.copy, hint: e.copyHint, run: onCopy }]),
    ...(onMarkSent && !again ? [{ key: 'sent', icon: CheckMarkIcon, name: e.markSent, hint: e.markSentHint, run: onMarkSent }] : []),
  ];
  return (
    <CreatePanel title={title ?? (again ? e.sendAgainTitle : e.sendTitle)(number, client || labels.quoteEdit.client.toLowerCase())} intro={e.sendIntro} onClose={onClose}>
      {() => (
        <div className="vstack send-quote">
          {total && <p className="send-sum">{e.sendSummary(total, validUntil ? formatFullDate(validUntil) : '')}</p>}
          <TextAreaField id="sq-message" label={e.message} value={message} onChange={setMessage} hint={whatsappOnly ? undefined : e.messageHint} />
          <ul className="send-ways">
            {ways.map((w) => (
              <li key={w.key}>
                <button type="button" className="send-way" onClick={w.run}>
                  <span className="ic">
                    <w.icon label="" />
                  </span>
                  <span className="item-main">
                    <span className="item-title">{w.name}</span>
                    <span className="item-sub">{w.hint}</span>
                  </span>
                  <ChevronRightIcon label="" size="small" color="currentColor" />
                </button>
              </li>
            ))}
          </ul>
          {!again && !whatsappOnly && <p className="t-detail">{lockNote ?? e.lockNote}</p>}
          <div className="create-foot">
            <Button onClick={onClose}>{labels.common.cancel}</Button>
          </div>
        </div>
      )}
    </CreatePanel>
  );
}
