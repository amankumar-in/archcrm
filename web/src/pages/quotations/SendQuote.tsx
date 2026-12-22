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
  onEmail: () => void;
  onCopy: () => void;
  onMarkSent?: () => void;
  /** Sending a quotation that is already with the client: nothing to lock and nothing to mark. */
  again?: boolean;
}) {
  const [message, setMessage] = useState(labels.quotes.sendMessage(firm, number, total));
  const ways = [
    { key: 'whatsapp', icon: WhatsappIcon, name: e.whatsapp, hint: e.whatsappHint(phone), run: () => onWhatsApp(message) },
    { key: 'email', icon: EmailIcon, name: e.emailWay, hint: e.emailHint(email), run: onEmail },
    { key: 'copy', icon: CopyIcon, name: e.copy, hint: e.copyHint, run: onCopy },
    ...(onMarkSent && !again ? [{ key: 'sent', icon: CheckMarkIcon, name: e.markSent, hint: e.markSentHint, run: onMarkSent }] : []),
  ];
  return (
    <CreatePanel title={(again ? e.sendAgainTitle : e.sendTitle)(number, client || labels.quoteEdit.client.toLowerCase())} intro={e.sendIntro} onClose={onClose}>
      {() => (
        <div className="vstack send-quote">
          <p className="send-sum">{e.sendSummary(total, validUntil ? formatFullDate(validUntil) : '')}</p>
          <TextAreaField id="sq-message" label={e.message} value={message} onChange={setMessage} hint={e.messageHint} />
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
          {!again && <p className="t-detail">{e.lockNote}</p>}
          <div className="create-foot">
            <Button onClick={onClose}>{labels.common.cancel}</Button>
          </div>
        </div>
      )}
    </CreatePanel>
  );
}
