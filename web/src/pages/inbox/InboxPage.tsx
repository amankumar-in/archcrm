import { TextSelect } from '../../components/TextSelect';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import Button, { LinkButton } from '../../ui/Button';
import { PersonSelect } from '../../components/People';
import EmptyState from '@atlaskit/empty-state';
import { ArrowLeftIcon, WhatsappIcon } from '../../ui/icons';
import Textfield from '@atlaskit/textfield';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import Lozenge from '../../components/Lozenge';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { chatChannels, type ChatChannel, type Conversation, type Thread } from '../../lib/inbox';
import { formatDateTime, formatPhone, labelOf, timeAgo, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { WHATSAPP_MANAGER, type WaStatus, type WaTemplate } from '../../lib/whatsapp';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import { InboxChannels, appIcons } from './InboxChannels';
import { NewMessage } from './FindPerson';
import { MoveChatDialog } from './MoveChatDialog';

const t = labels.inbox;
const views = ['all', 'unread', 'mine', 'unassigned'] as const;
type View = (typeof views)[number];

/** The inbox for WhatsApp, Instagram and Messenger (Interakt's shared team inbox, HubSpot's Conversations): the list on the left, the thread on the right. */
export function InboxPage() {
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const view = (views as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as View) : 'all';
  const channel = chatChannels.find((x) => x === params.get('app')) ?? null;
  const asked = params.get('c');
  /** On a computer the newest conversation opens by itself; it stays open while newer ones arrive, so nobody's typing is lost. */
  // Kept for the tab and app it was opened under: under another, it may not be in the list at all.
  const [newest, setNewest] = useState<{ under: string; key: string } | null>(null);
  const under = `${view}|${channel ?? ''}`;
  const opened = newest?.under === under ? newest.key : null;
  const [writing, setWriting] = useState(false);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const wa = useQuery({ queryKey: ['whatsapp'], queryFn: () => api<WaStatus>('/api/whatsapp') });
  const list = useQuery({
    queryKey: ['inbox', 'list', view, channel, q],
    queryFn: () => api<{ conversations: Conversation[] }>(`/api/inbox?view=${view}${channel ? `&channel=${channel}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    refetchInterval: 20_000,
  });
  const first = list.data?.conversations[0];
  // Not in Unread: opening one marks it read, so they would all be ticked off one after another.
  if (first && !opened && !asked && !isMobile && view !== 'unread') setNewest({ under, key: `${first.kind}:${first.id}` });
  const picked = asked ?? (isMobile ? null : opened);
  const none = list.data?.conversations.length === 0;
  const set = (patch: Record<string, string | null>) =>
    setParams((p) => {
      for (const [k, v] of Object.entries(patch)) {
        if (v) p.set(k, v);
        else p.delete(k);
      }
      return p;
    });
  const showList = !isMobile || !picked;
  const showThread = !isMobile || Boolean(picked);

  return (
    <>
      {showList && <PageHeader title={t.title} actions={<Button appearance="primary" onClick={() => setWriting(true)}>{t.newMessage}</Button>} />}
      {writing && <NewMessage onClose={() => setWriting(false)} onPick={(c) => set({ c })} />}
      <div className={`inbox${picked ? ' has-thread' : ''}`}>
        {showList && (
          <aside className="inbox-list" aria-label={t.title}>
            <Tabs label={t.title} value={view} onChange={(v) => set({ view: v === 'all' ? null : v, c: null })} tabs={views.map((key) => ({ key, label: t.views[key] }))} />
            <div className="inbox-search">
              <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
              <TextSelect label={t.channelFilter} value={channel ?? ''} onChange={(v) => set({ app: v || null, c: null })} options={[{ key: '', label: t.allChannels }, ...chatChannels.map((key) => ({ key: key as string, label: t.channels[key]! }))]} />
            </div>
            <ErrorNotice error={list.error} />
            {list.isPending ? (
              <Loading />
            ) : (list.data?.conversations ?? []).length === 0 ? (
              <div className="inbox-empty">
                <EmptyState header={t.empty} description={channel || q || view !== 'all' ? t.noMatch : t.emptyBody} />
              </div>
            ) : (
              <ul className="inbox-rows">
                {list.data!.conversations.map((c) => {
                  const key = `${c.kind}:${c.id}`;
                  const AppIcon = appIcons[c.lastChannel];
                  return (
                    <li key={key}>
                      <button type="button" className={`inbox-row${picked === key ? ' is-on' : ''}${c.unread ? ' is-unread' : ''}`} aria-current={picked === key || undefined} onClick={() => set({ c: key })}>
                        <span className="inbox-row-top">
                          <span className="inbox-row-name">{c.name}</span>
                          <span className="inbox-row-when">{timeAgo(c.lastAt)}</span>
                        </span>
                        <span className="inbox-row-bottom">
                          <span className="inbox-row-last">{`${c.lastIn ? '' : t.youPrefix}${c.lastBody}`}</span>
                          {c.unread > 0 && <span className="inbox-row-count" aria-label={t.unread(c.unread)}>{c.unread}</span>}
                        </span>
                        <span className="inbox-row-meta"><AppIcon label={t.channels[c.lastChannel]!} size="small" /> {[t.kinds[c.kind], c.ownerName ?? t.unassigned].join(' · ')}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <InboxChannels />
          </aside>
        )}
        {showThread &&
          (picked ? (
            <ThreadView key={picked} target={picked} connected={Boolean(wa.data?.account)} onBack={() => set({ c: null })} onOpen={(c) => set({ c })} />
          ) : (
            <section className="inbox-thread inbox-pick">
              {!none && <p className="muted">{t.pick}</p>}
            </section>
          ))}
      </div>
    </>
  );
}

function ThreadView({ target, connected, onBack, onOpen }: { target: string; connected: boolean; onBack: () => void; onOpen: (target: string) => void }) {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const [kind, id] = target.split(':') as ['lead' | 'contact', string];
  const thread = useQuery({ queryKey: ['inbox', 'thread', target], queryFn: () => api<Thread>(`/api/inbox/${kind}/${id}`), refetchInterval: 15_000 });
  const templates = useQuery({ queryKey: ['whatsapp', 'templates'], queryFn: () => api<{ templates: WaTemplate[] }>('/api/whatsapp/templates'), enabled: connected });
  const options = useLeadOptions().data;
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [body, setBody] = useState('');
  const [tpl, setTpl] = useState<WaTemplate | null>(null);
  const [params, setParams] = useState<string[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [chosen, setChosen] = useState<ChatChannel | null>(null);
  const [moving, setMoving] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const read = useMutation({ mutationFn: () => api(`/api/inbox/${kind}/${id}/read`, { method: 'POST', quiet: true }) });

  // Opening the thread marks it read for this person (HubSpot), and the list and menu badge follow.
  const count = thread.data?.messages.length ?? 0;
  useEffect(() => {
    if (!count) return;
    read.mutate(undefined, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['inbox'], refetchType: 'active', exact: false, predicate: (q) => q.queryKey[1] !== 'thread' }) });
    end.current?.scrollIntoView({ block: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  if (thread.isPending) return <section className="inbox-thread"><Loading /></section>;
  if (!thread.data) return <section className="inbox-thread"><ErrorNotice error={thread.error} /></section>;
  const { record, messages, windowOpen } = thread.data;
  const fill = (x: WaTemplate, p: string[]) => x.body.replace(/\{\{(\d+)\}\}/g, (_m, i) => p[Number(i) - 1] || `{{${i}}}`);
  const recordHref = kind === 'lead' ? `/app/leads/${id}` : `/app/contacts/${id}`;
  // A reply goes where the person last wrote, unless this person picks another app they can be reached on.
  const { chats } = thread.data;
  const reachable: ChatChannel[] = [...(record.phone || !chats.length ? (['whatsapp'] as const) : []), ...chatChannels.filter((x) => chats.some((c) => c.channel === x))];
  const channel = chosen ?? (reachable.includes(thread.data.channel) ? thread.data.channel : reachable[0]!);
  const chat = chats.filter((c) => c.channel === channel).sort((a, b) => Number(b.open) - Number(a.open))[0];
  const app = t.channels[channel]!;
  const username = chats.find((c) => c.username)?.username;
  const needsTemplate = mode === 'reply' && !chat && connected && !windowOpen;
  const approved = templates.data?.templates ?? [];
  // Only a chosen template can go now, so until there is one to choose there is nothing to send.
  const noTemplate = needsTemplate && !approved.length;
  const wroteHere = messages.some((m) => m.kind === 'in' && m.channel === 'whatsapp');
  const text = needsTemplate && tpl ? fill(tpl, params) : body;
  // Without the organization's own number the chat is in WhatsApp itself, so that is what opens.
  const byHand = mode === 'reply' && !chat && !connected && Boolean(record.phone);
  // Notes never leave the team, so they work without a connected number.
  const canSend = mode === 'note' ? body.trim().length > 0 : chat ? chat.open && body.trim().length > 0 : connected && (needsTemplate ? Boolean(tpl) && params.every((p) => p.trim()) : body.trim().length > 0);

  const send = async () => {
    setError(null);
    try {
      const url = kind === 'lead' ? `/api/leads/${id}/activities` : `/api/contacts/${id}/activities`;
      if (mode === 'note') {
        await api(url, { method: 'POST', quiet: true, json: { type: 'note', body } });
        toast(t.noteSaved);
      } else if (chat) {
        await api(`/api/inbox/${kind}/${id}/reply`, { method: 'POST', quiet: true, json: { chatId: chat.id, body } });
        toast(t.replySent(app));
      } else {
        await api(url, { method: 'POST', quiet: true, json: { type: 'whatsapp', body: text, send: true, ...(needsTemplate && tpl ? { template: { name: tpl.name, language: tpl.language, params } } : {}) } });
        toast(t.sent);
      }
      setBody('');
      setTpl(null);
      setParams([]);
      await queryClient.invalidateQueries({ queryKey: ['inbox'] });
      await queryClient.invalidateQueries({ queryKey: [kind === 'lead' ? 'leads' : 'contacts'] });
    } catch (e) {
      setError(e as Error);
    }
  };
  const assign = async (ownerId: string | null) => {
    setError(null);
    try {
      await api(kind === 'lead' ? `/api/leads/${id}` : `/api/contacts/${id}`, { method: 'PATCH', json: { ownerId } });
      await queryClient.invalidateQueries({ queryKey: ['inbox'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <section className="inbox-thread" aria-label={record.name}>
      <header className="inbox-head">
        {isMobile && (
          <button type="button" className="inbox-back" onClick={onBack} aria-label={t.back}>
            <ArrowLeftIcon label="" color="currentColor" />
          </button>
        )}
        <div className="inbox-head-main">
          <h2 className="inbox-head-name">{record.name}</h2>
          <span className="inbox-head-sub">
            {[t.kinds[record.kind], formatPhone(record.phone), username ? `@${username}` : null].filter(Boolean).join(' · ')}
            {record.status && <Lozenge appearance="default">{record.stageName ?? labelOf(options?.statuses, record.status)}</Lozenge>}
          </span>
        </div>
        <div className="inbox-head-tools">
        <div className="inbox-owner">
          <span className="inbox-owner-label">{t.owner}</span>
          <PersonSelect label={t.owner} clearable placeholder={t.unassigned} value={record.ownerId} onChange={(v) => void assign(v)} />
        </div>
        {chats.length > 0 && <button type="button" className="inbox-link" onClick={() => setMoving(true)}>{t.move}</button>}
        <Link className="inbox-open" to={recordHref}>{t.openRecord(record.kind)}</Link>
        </div>
      </header>
      {record.nextFollowUpAt && <p className="inbox-follow">{`${t.nextFollowUp}: ${formatDateTime(record.nextFollowUpAt)}`}</p>}
      <div className="inbox-messages" role="log" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`inbox-msg is-${m.kind}${m.opened ? ' is-opened' : ''}`}>
            {m.kind === 'note' && <span className="inbox-msg-tag">{t.note}</span>}
            <p className="inbox-msg-body">{m.body}</p>
            {m.opened && <span className="inbox-msg-meta">{t.opened}</span>}
            <span className="inbox-msg-meta">{[m.kind === 'in' ? record.name : m.inApp && m.channel ? t.fromApp(t.channels[m.channel]!) : (m.by ?? (m.automation ? null : t.you)), m.campaign ? t.campaign : m.automation ? labels.automations.objectName : null, m.channel && !m.inApp && chats.length > 0 ? t.channels[m.channel] : null, formatDateTime(m.at)].filter(Boolean).join(' · ')}</span>
          </div>
        ))}
        {!messages.length && <p className="muted inbox-none">{t.noneYet}</p>}
        <div ref={end} />
      </div>
      <ErrorNotice error={error} />
      <footer className="inbox-compose" role="form" aria-label={t.writeReply}>
        <Tabs label={t.writeReply} value={mode} onChange={setMode} tabs={[{ key: 'reply', label: t.reply }, { key: 'note', label: t.note }]} />
        {mode === 'note' && <span className="inbox-mode-hint">{t.noteGoes(record.name, record.kind)}</span>}
        {mode === 'reply' && reachable.length > 1 && (
          <div className="inbox-owner">
            <span className="inbox-owner-label">{t.replyOn}</span>
            <Picks label={t.replyOn} value={channel} onChange={setChosen} options={reachable.map((key) => ({ key, label: t.channels[key]! }))} />
          </div>
        )}
        {mode === 'reply' && chat && !chat.open ? (
          <p className="inbox-window">
            {t.socialClosed(app, chat.closedAt ? formatDateTime(chat.closedAt) : null)} {t.socialClosedHelp(Boolean(record.phone))}
          </p>
        ) : byHand ? (
          <div className="inbox-open-chat">
            <LinkButton appearance="primary" iconBefore={WhatsappIcon} href={whatsappUrl(record.phone!)} target="_blank">{t.openChat}</LinkButton>
            {/* The other way: not a second button, but what makes this one unnecessary. On a computer the foot of the list says it. */}
            {/* Aman asked for this line here, on every screen: it is not a repeat to be tidied away. */}
            <span className="muted"><Link className="lk" to="/app/settings/whatsapp">{t.connect}</Link> {t.connectFor}</span>
          </div>
        ) : mode === 'reply' && !chat && !connected ? (
          <p className="inbox-window">{t.noPhone}</p>
        ) : needsTemplate ? (
          <div className="inbox-template">
            {templates.isPending ? <Loading /> : <p className="inbox-window">{t.windowClosed(record.name, wroteHere, Boolean(approved.length || templates.error))}</p>}
            <ErrorNotice error={templates.error} />
            {noTemplate ? (
              !templates.isPending && (
                <div className="inbox-open-chat">
                  {record.phone && <LinkButton appearance="primary" iconBefore={WhatsappIcon} href={whatsappUrl(record.phone)} target="_blank">{t.openChat}</LinkButton>}
                  {!templates.error && <span className="muted"><a className="lk" href={WHATSAPP_MANAGER} target="_blank" rel="noopener noreferrer">{t.createTemplate}</a> {t.createTemplateFor}</span>}
                </div>
              )
            ) : (
              <>
                <TextSelect
                  label={t.template}
                  value={tpl ? `${tpl.name}|${tpl.language}` : ''}
                  onChange={(v) => {
                    const x = approved.find((y) => `${y.name}|${y.language}` === v) ?? null;
                    setTpl(x);
                    setParams(Array.from({ length: x?.params ?? 0 }, (_, i) => (i === 0 ? record.name.split(/\s+/)[0]! : '')));
                  }}
                  options={[{ key: '', label: t.template }, ...approved.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name} · ${x.language}` }))]}
                />
                {tpl && params.map((p, i) => <Textfield key={i} isCompact aria-label={`{{${i + 1}}}`} placeholder={`{{${i + 1}}}`} value={p} onChange={(e) => { const v = e.currentTarget.value; setParams(params.map((x, j) => (j === i ? v : x))); }} />)}
                {tpl && <p className="inbox-preview">{text}</p>}
              </>
            )}
          </div>
        ) : (
          <textarea className="inbox-input" rows={3} value={body} placeholder={mode === 'note' ? t.writeNote : t.writeReply} aria-label={mode === 'note' ? t.writeNote : t.writeReply} onChange={(e) => setBody(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSend) void send(); }} />
        )}
        {/* With no way to send, there is no Send to press. */}
        {!(mode === 'reply' && (chat ? !chat.open : !connected || (needsTemplate && !tpl))) && <div className="inbox-send">
          <Button appearance="primary" isDisabled={!canSend} onClick={() => void send()}>{mode === 'note' ? t.addNote : t.send}</Button>
        </div>}
      </footer>
      {moving && chats[0] && <MoveChatDialog chat={chat ?? chats[0]} current={target} onClose={() => setMoving(false)} onMoved={onOpen} />}
    </section>
  );
}
