import Button from '../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Thread } from '../lib/inbox';
import type { WaStatus, WaTemplate } from '../lib/whatsapp';
import { api, ApiError } from '../lib/api';
import { formatDateTime, formatPhone, whatsappUrl } from '../lib/leads';
import { inrFull } from '../lib/quotations';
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
  person,
  onClose,
  onSent,
}: {
  channel: 'whatsapp' | 'email' | 'sms';
  to: { name: string; phone?: string | null; email?: string | null };
  /** The record's activities endpoint, such as /api/leads/:id/activities. */
  logUrl: string;
  /** Whose chat this is, when the record itself is a deal. */
  person?: { kind: 'lead' | 'contact'; id: string };
  onClose: () => void;
  onSent?: () => unknown;
}) {
  const { user, workspace } = useSession();
  const meta = useFirmTypes().data;
  // AI drafts need the record: a lead's or contact's activities endpoint names it.
  const record = /\/api\/(leads|contacts)\/([0-9a-f-]{36})\//.exec(logUrl);
  // A payment reminder names what is really asked for now, and is offered only when there is something to pay.
  const payer = /\/api\/(lead|contact|deal)s\/([0-9a-f-]{36})\//.exec(logUrl);
  const asked = useQuery({ queryKey: ['amount-due', payer?.[1], payer?.[2]], enabled: Boolean(payer), queryFn: () => api<{ due: number | null; visitAt?: string | null }>(`/api/amount-due?${payer![1]}=${payer![2]}`) }).data;
  const due = asked?.due ?? 0;
  const templates = (useMessageTemplates().data?.templates ?? []).filter((x) => x.channel === (channel === 'sms' ? 'whatsapp' : channel) && (due > 0 || !x.body.includes('{{amount_due}}')));
  const [ask, setAsk] = useState('');
  const [asking, setAsking] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const vars = { name: to.name, first_name: to.name.split(/\s+/)[0], firm: workspace?.name, organization: workspace?.name, me: user?.name, my_phone: formatPhone(workspace?.phone), amount_due: due > 0 ? inrFull(due) : null, visit_time: asked?.visitAt ? formatDateTime(asked.visitAt) : null };
  const [pick, setPick] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  // The organization's own WhatsApp number, when connected: messages are sent from it instead of opening WhatsApp.
  const wa = useQuery({ queryKey: ['whatsapp'], queryFn: () => api<WaStatus>('/api/whatsapp'), enabled: channel === 'whatsapp' });
  const waAcc = channel === 'whatsapp' ? (wa.data?.account ?? null) : null;
  const waTemplates = useQuery({ queryKey: ['whatsapp', 'templates'], queryFn: () => api<{ templates: WaTemplate[] }>('/api/whatsapp/templates'), enabled: Boolean(waAcc) }).data?.templates ?? [];
  // WhatsApp delivers a normal message only within 24 hours of the person's last one.
  const who = person ?? (record ? { kind: record[1] === 'leads' ? ('lead' as const) : ('contact' as const), id: record[2]! } : null);
  const chat = useQuery({ queryKey: ['inbox', 'thread', `${who?.kind}:${who?.id}`], queryFn: () => api<Thread>(`/api/inbox/${who!.kind}/${who!.id}`), enabled: Boolean(waAcc && who) });
  const closed = Boolean(waAcc) && chat.data?.windowOpen === false;
  const wrote = Boolean(chat.data?.messages.some((m) => m.kind === 'in' && m.channel === 'whatsapp'));
  const [waPick, setWaPick] = useState<WaTemplate | null>(null);
  const [waParams, setWaParams] = useState<string[]>([]);
  const fillWa = (tpl: WaTemplate, params: string[]) => tpl.body.replace(/\{\{(\d+)\}\}/g, (_m, i) => params[Number(i) - 1] || `{{${i}}}`);
  const chooseWa = (key: string) => {
    const tpl = waTemplates.find((x) => `${x.name}|${x.language}` === key) ?? null;
    setWaPick(tpl);
    if (!tpl) return;
    const params = Array.from({ length: tpl.params }, (_, i) => (i === 0 ? (vars.first_name ?? '') : ''));
    setWaParams(params);
    setBody(fillWa(tpl, params));
  };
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
  // From here on the message goes out of the organization's number, or opens in the person's own WhatsApp.
  const fromNumber = Boolean(waAcc) && (!closed || Boolean(waPick));
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (channel === 'whatsapp' && fromNumber) {
        await api(logUrl, { method: 'POST', quiet: true, json: { type: 'whatsapp', body, send: true, ...(waPick ? { template: { name: waPick.name, language: waPick.language, params: waParams } } : {}) } });
        toast(t.whatsappSent, { kind: 'success' });
      } else if (channel === 'whatsapp') {
        // Open WhatsApp straight from the click (browsers block pop-ups opened later), then log it.
        window.open(`${whatsappUrl(to.phone ?? '')}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
        await api(logUrl, { method: 'POST', quiet: true, json: { type: 'whatsapp', body } });
        toast(t.logged, { kind: 'success' });
      } else if (channel === 'sms') {
        await api(logUrl, { method: 'POST', quiet: true, json: { type: 'sms', body, send: true } });
        toast(t.smsSent, { kind: 'success' });
      } else {
        await api(logUrl, { method: 'POST', quiet: true, json: { type: 'email', subject, body, send: true } });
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
          {meta?.aiEnabled && record && (asking ? (
            <div className="ai-ask">
              <TextField id="msg-ai" label={t.aiLabel} autoFocus placeholder={t.aiPlaceholder} value={ask} onChange={setAsk} />
              <Button isLoading={drafting} isDisabled={!ask.trim()} onClick={() => void draft()}>{t.aiWrite}</Button>
            </div>
          ) : (
            <div><button type="button" className="lk" onClick={() => setAsking(true)}>{t.aiLabel}</button></div>
          ))}
          {waTemplates.length > 0 && (
            <SelectField
              id="msg-wa-template"
              label={t.waTemplate}
              options={[{ key: '', label: closed ? t.waTemplateOwn : t.waTemplateNone }, ...waTemplates.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name} · ${x.language}` }))]}
              value={waPick ? `${waPick.name}|${waPick.language}` : ''}
              onChange={(v) => chooseWa(v ?? '')}
            />
          )}
          {waPick &&
            waParams.map((v, i) => (
              <TextField
                key={i}
                id={`msg-wa-p${i}`}
                label={t.waParam(i + 1)}
                value={v}
                onChange={(x) => {
                  const next = waParams.map((p, j) => (j === i ? x : p));
                  setWaParams(next);
                  setBody(fillWa(waPick, next));
                }}
              />
            ))}
          {!waPick && templates.length > 0 && (
            <SelectField id="msg-pick" label={t.pick} options={[{ key: '', label: t.pickNone }, ...templates.map((x) => ({ key: x.id, label: x.name }))]} value={pick ?? ''} onChange={(v) => choose(v || null)} />
          )}
          {channel === 'email' && <TextField id="msg-subject" label={t.subject} value={subject} onChange={setSubject} />}
          {waPick ? <p className="prewrap-inline">{body}</p> : <TextAreaField id="msg-body" label={t.body} rows={8} value={body} onChange={setBody} />}
          <p className="muted">{closed && !waPick ? `${t.closedHint(to.name, wrote)} ${t.whatsappHint}` : waAcc ? t.orgNumberHint : channel === 'whatsapp' ? t.whatsappHint : channel === 'sms' ? t.smsHint : t.emailHint(`${user?.name ?? ''}, ${workspace?.name ?? ''}`)}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        {fromNumber && !waPick && (
          <Button
            isDisabled={missing || !body.trim()}
            onClick={() => {
              window.open(`${whatsappUrl(to.phone ?? '')}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
              void api(logUrl, { method: 'POST', json: { type: 'whatsapp', body } }).then(() => onSent?.());
              onClose();
            }}
          >
            {t.openWhatsApp}
          </Button>
        )}
        <Button appearance="primary" isLoading={busy || (channel === 'whatsapp' && (wa.isPending || (Boolean(waAcc && who) && chat.isPending)))} isDisabled={missing || !body.trim() || (channel === 'email' && !subject.trim()) || (Boolean(waPick) && waParams.some((p) => !p.trim()))} onClick={() => void send()}>
          {fromNumber ? t.sendFromNumber(waAcc!.displayPhone ?? '') : channel === 'whatsapp' ? t.openWhatsApp : channel === 'sms' ? t.sendSms : t.sendEmail}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
