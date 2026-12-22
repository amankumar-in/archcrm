import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { whatsappUrl } from '../lib/leads';
import { fillTemplate, useMessageTemplates } from '../lib/messages';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { useFirmTypes } from '../pages/auth/fields';
import { ErrorNotice } from './common';
import { SelectField, TextAreaField, TextField } from './fields';
import { toast } from './Toast';

const t = labels.messages;

/**
 * Write a WhatsApp or e-mail to the person on a record, from a saved message or from scratch (HubSpot's record
 * e-mail, Interakt's templates). WhatsApp opens with the text ready; e-mail is sent from the app. Both are logged.
 */
export function MessageComposer({
  channel,
  to,
  logUrl,
  onClose,
  onSent,
}: {
  channel: 'whatsapp' | 'email' | 'sms';
  to: { name: string; phone?: string | null; email?: string | null };
  /** The record's activities endpoint, such as /api/leads/:id/activities. */
  logUrl: string;
  onClose: () => void;
  onSent?: () => unknown;
}) {
  const { user, workspace } = useSession();
  const templates = (useMessageTemplates().data?.templates ?? []).filter((x) => x.channel === (channel === 'sms' ? 'whatsapp' : channel));
  const meta = useFirmTypes().data;
  // AI drafts need the record: a lead's or contact's activities endpoint names it.
  const record = /\/api\/(leads|contacts)\/([0-9a-f-]{36})\//.exec(logUrl);
  const [ask, setAsk] = useState('');
  const [drafting, setDrafting] = useState(false);
  const vars = { name: to.name, first_name: to.name.split(/\s+/)[0], firm: workspace?.name, organization: workspace?.name, me: user?.name, my_phone: workspace?.phone };
  const [pick, setPick] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const choose = (id: string | null) => {
    setPick(id);
    const tpl = templates.find((x) => x.id === id);
    if (!tpl) return;
    setBody(fillTemplate(tpl.body, vars));
    if (tpl.subject) setSubject(fillTemplate(tpl.subject, vars));
  };
  const missing = channel === 'email' ? !to.email : !to.phone;
  const draft = async () => {
    if (!record) return;
    setDrafting(true);
    setError(null);
    try {
      const res = await api<{ subject: string; body: string }>('/api/ai/draft', { method: 'POST', json: { recordType: record[1] === 'leads' ? 'lead' : 'contact', recordId: record[2], channel, instruction: ask } });
      setBody(res.body);
      if (channel === 'email' && res.subject) setSubject(res.subject);
    } catch (e) {
      setError(e as Error);
    } finally {
      setDrafting(false);
    }
  };
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (channel === 'whatsapp') {
        // Open WhatsApp straight from the click (browsers block pop-ups opened later), then log it.
        window.open(`${whatsappUrl(to.phone ?? '')}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
        await api(logUrl, { method: 'POST', json: { type: 'whatsapp', body } });
        toast(t.logged, { kind: 'success' });
      } else if (channel === 'sms') {
        await api(logUrl, { method: 'POST', json: { type: 'sms', body, send: true } });
        toast(t.smsSent, { kind: 'success' });
      } else {
        await api(logUrl, { method: 'POST', json: { type: 'email', subject, body, send: true } });
        toast(t.sent, { kind: 'success' });
      }
      await onSent?.();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e : (e as Error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{channel === 'whatsapp' ? t.composeWhatsApp(to.name) : channel === 'sms' ? t.composeSms(to.name) : t.composeEmail(to.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {missing && <p className="muted">{channel === 'email' ? t.noEmail : t.noPhone}</p>}
          {meta?.aiEnabled && record && (
            <div className="ai-ask">
              <TextField id="msg-ai" label={t.aiLabel} value={ask} onChange={setAsk} hint={`${t.aiPlaceholder}. ${t.aiHint}`} />
              <span>
                <Button isLoading={drafting} onClick={() => void draft()}>{t.aiWrite}</Button>
              </span>
            </div>
          )}
          {templates.length > 0 && (
            <SelectField id="msg-pick" label={t.pick} options={[{ key: '', label: t.pickNone }, ...templates.map((x) => ({ key: x.id, label: x.name }))]} value={pick ?? ''} onChange={(v) => choose(v || null)} />
          )}
          {channel === 'email' && <TextField id="msg-subject" label={t.subject} value={subject} onChange={setSubject} />}
          <TextAreaField id="msg-body" label={t.body} rows={8} value={body} onChange={setBody} />
          <p className="muted">{channel === 'whatsapp' ? t.whatsappHint : channel === 'sms' ? t.smsHint : t.emailHint(`${user?.name ?? ''}, ${workspace?.name ?? ''}`)}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isLoading={busy} isDisabled={missing || !body.trim() || (channel === 'email' && !subject.trim())} onClick={() => void send()}>
          {channel === 'whatsapp' ? t.openWhatsApp : channel === 'sms' ? t.sendSms : t.sendEmail}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
