import { whatsappUrl } from '../lib/leads';
import { useWhatsapp } from '../lib/useWhatsapp';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { MessageComposer } from '../components/MessageComposer';
import { labels } from '../labels';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/leads';
import { inr } from '../lib/money';
import type { Quotation } from '../lib/quotations';
import { useSession } from '../session/SessionProvider';
import Button, { LinkButton, LinkIconButton } from '../ui/Button';
import { CheckMarkIcon, CommentIcon, CrossIcon, PhoneIcon, RupeeIcon, WhatsappIcon } from '../ui/icons';
import { BookingDialog } from './deals/BookingDialog';
import { useHomeLists, type ClientUpdate } from './HomeWidgets';
import { CallModal } from './tasks/CallModal';

const t = labels.home.u;

/** The first few show, the rest are behind "Show all". */
const SHOWN = 5;

/** The first of each kind, then the second of each, so a run of yeses never hides a no or a question. */
function mixed(list: ClientUpdate[]) {
  const kinds = new Map<string, ClientUpdate[]>();
  for (const u of list) kinds.set(u.kind, [...(kinds.get(u.kind) ?? []), u]);
  const out: ClientUpdate[] = [];
  for (let i = 0; out.length < list.length; i++) for (const k of kinds.values()) if (k[i]) out.push(k[i]!);
  return out;
}

/**
 * What clients answered while the team was away: first on Home, each with its next step. A row leaves once that step
 * is done, or, where there is nothing to do, once it has been opened.
 */
export function ClientUpdates() {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const list = useHomeLists().data?.updates ?? [];
  const [all, setAll] = useState(false);
  const [calling, setCalling] = useState<ClientUpdate | null>(null);
  const wa = useWhatsapp();
  const [replying, setReplying] = useState<ClientUpdate | null>(null);
  // The booking window opens over Home, from a row here or from the notification that sent the person here.
  const [params, setParams] = useSearchParams();
  const booking = params.get('start');
  const setBooking = (id: string | null) =>
    setParams((p) => {
      if (id) p.set('start', id);
      else p.delete('start');
      return p;
    });
  const quote = useQuery({ queryKey: ['quotation', booking, 'book'], enabled: Boolean(booking), queryFn: () => api<{ quotation: Quotation }>(`/api/quotations/${booking}`) }).data?.quotation;
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['dashboard'] }), queryClient.invalidateQueries({ queryKey: ['notifications'] })]);
  const seen = async (u: ClientUpdate) => {
    if (!u.notificationId) return;
    await api('/api/notifications/read', { method: 'POST', quiet: true, json: { ids: [u.notificationId] } });
    await refresh();
  };
  const ticked = async (u: ClientUpdate) => {
    await api(`/api/tasks/${u.taskId}`, { method: 'PATCH', quiet: true, json: { status: 'done' } });
    await refresh();
  };

  const title = (u: ClientUpdate) => {
    if (u.kind === 'news') return u.sentence!;
    const sum = u.amount === null ? '' : inr(Math.round(u.amount));
    // A quotation number never breaks across two lines on a phone.
    return t[u.kind](u.name, (u.ref ?? '').replaceAll('-', '\u2011'), sum);
  };
  const mayBook = can('projects.create') || can('deals.edit');
  // One action leads: the first job that can be started.
  const lead = list.find((u) => u.kind === 'accepted')?.id;
  const actions = (u: ClientUpdate) => {
    if (u.kind === 'accepted') return mayBook && <Button appearance={u.id === lead ? 'primary' : 'default'} spacing="compact" onClick={() => setBooking(u.quotationId)}>{can('projects.create') ? t.start : t.book}</Button>;
    if (u.kind === 'declined') {
      return u.leadId && (
        <>
          {u.phone && <LinkIconButton spacing="compact" appearance="subtle" href={`tel:${u.phone}`} icon={PhoneIcon} label={`${labels.leads.call} ${u.name}`} />}
          <Button spacing="compact" onClick={() => setCalling(u)}>{labels.home.t.call}</Button>
        </>
      );
    }
    if (u.kind === 'question') return u.leadId && u.phone ? (wa.connected ? <Button spacing="compact" onClick={() => setReplying(u)}>{labels.home.t.reply}</Button> : <LinkButton spacing="compact" iconBefore={WhatsappIcon} href={whatsappUrl(u.phone)} target="_blank">{labels.home.t.reply}</LinkButton>) : <LinkButton spacing="compact" href={u.href}>{t.open}</LinkButton>;
    if (u.kind === 'drawing_changes') return <LinkButton spacing="compact" href={u.href}>{t.upload}</LinkButton>;
    if (u.kind === 'drawing_ok') return can('tasks.edit') && <Button spacing="compact" iconBefore={CheckMarkIcon} onClick={() => void ticked(u)}>{labels.home.t.done}</Button>;
    return <Button spacing="compact" onClick={() => void seen(u).then(() => navigate(u.href))}>{t.open}</Button>;
  };
  const icon = (u: ClientUpdate) =>
    u.kind === 'accepted' || u.kind === 'drawing_ok' ? { Icon: CheckMarkIcon, cls: 'ic ic-done' }
      : u.kind === 'declined' ? { Icon: CrossIcon, cls: 'ic ic-late' }
        : u.kind === 'news' ? { Icon: u.href.includes('/invoices/') || u.href.includes('tab=money') ? RupeeIcon : CommentIcon, cls: 'ic' }
          : { Icon: CommentIcon, cls: 'ic ic-due' };

  // Folded, some of each kind are in view, still in their order.
  const some = new Set(mixed(list).slice(0, SHOWN));
  const shown = all ? list : list.filter((u) => some.has(u));
  return (
    <>
      {list.length > 0 && (
        <section className="card today" aria-labelledby="home-updates">
          <div className="today-head">
            <h2 className="card-title" id="home-updates">{t.title}</h2>
          </div>
          <ul className="home-list">
            {shown.map((u) => {
              const { Icon, cls } = icon(u);
              const act = actions(u);
              return (
                <li key={`${u.kind}:${u.id}`} className="item item-one">
                  <span className={cls} aria-hidden="true">
                    <Icon label="" color="currentColor" />
                  </span>
                  <span className="item-main">
                    <Link to={u.href} className="item-title" onClick={() => void seen(u)}>{title(u)}</Link>
                    {u.detail && <span className="item-detail">{u.kind === 'news' ? u.detail : `“${u.detail}”`}</span>}
                    <span className="item-detail">{[formatDateTime(u.at), u.owner].filter(Boolean).join(' · ')}</span>
                  </span>
                  {act && <span className="item-acts">{act}</span>}
                </li>
              );
            })}
          </ul>
          {list.length > SHOWN && (
            <button type="button" className="lk today-more" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? labels.home.t.less : labels.home.t.showAll(list.length)}
            </button>
          )}
        </section>
      )}
      {booking && quote && <BookingDialog quote={quote} onClose={() => { setBooking(null); void refresh(); }} />}
      {calling && <CallModal task={{ id: calling.id, kind: 'followup', title: labels.home.t.followToday(calling.name), leadId: calling.leadId, dealId: null }} onClose={() => { setCalling(null); void refresh(); }} />}
      {replying && <MessageComposer channel="whatsapp" to={{ name: replying.name, phone: replying.phone }} logUrl={`/api/leads/${replying.leadId}/activities`} onClose={() => setReplying(null)} onSent={refresh} />}
    </>
  );
}
