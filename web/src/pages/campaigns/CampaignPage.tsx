import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { labels } from '../../labels';
import { activeWorkspace, api } from '../../lib/api';
import { useCampaign, type CampaignDetail, type CampaignPerson, type FollowUpGroup, type PeopleGroup } from '../../lib/campaigns';
import { formatDateTime, formatPhone } from '../../lib/leads';
import { inrShort } from '../../lib/money';
import { useSession } from '../../session/SessionProvider';
import { CampaignEditor, type CampaignStart } from './CampaignEditor';
import { CampaignStatusTag, LeftOutList, MessagePreview } from './CampaignParts';

const t = labels.campaigns;
const TILES = ['total', 'delivered', 'read', 'replied', 'failed'] as const;
const groupOf: Record<(typeof TILES)[number], PeopleGroup> = { total: 'all', delivered: 'delivered', read: 'read', replied: 'replied', failed: 'failed' };
/** Groups that make sense to write to again. */
const FOLLOW: Partial<Record<PeopleGroup, FollowUpGroup>> = { delivered: 'delivered', read: 'read', replied: 'replied', read_no_reply: 'read_no_reply', failed: 'not_delivered' };

/** A draft opens in the editor; anything else shows how it is going. */
export function CampaignPage() {
  const { id } = useParams();
  const q = useCampaign(id);
  const [editing, setEditing] = useState(false);
  const { can } = useSession();
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const c = q.data.campaign;
  if (can('campaigns.edit') && can('campaigns.create') && (c.status === 'draft' || (editing && c.status === 'scheduled')))
    return (
      <>
        {c.status === 'draft' && c.note && (
          <SectionMessage appearance="warning" title={t.notSentTitle}>
            <p>{c.note}</p>
          </SectionMessage>
        )}
        <CampaignEditor key={c.id} campaign={c} />
      </>
    );
  return <Results d={q.data} onEdit={() => setEditing(true)} />;
}

function Results({ d, onEdit }: { d: CampaignDetail; onEdit: () => void }) {
  const c = d.campaign;
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [error, setError] = useState<unknown>(null);
  const [group, setGroup] = useState<PeopleGroup>('all');
  const [reason, setReason] = useState<string | null>(null);
  const act = async (go: () => Promise<unknown>) => {
    setError(null);
    try {
      await go();
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    } catch (e) {
      setError(e);
    }
  };
  const cancel = async () => {
    const sending = c.status === 'sending';
    if (!(await confirm({ title: sending ? t.stopTitle : t.unscheduleTitle, body: sending ? t.stopBody(d.counts.waiting) : t.unscheduleBody, action: sending ? t.stop : t.unschedule, danger: sending }))) return;
    await act(() => api(`/api/campaigns/${c.id}/cancel`, { method: 'POST' }));
  };
  const copy = () =>
    act(async () => {
      const r = await api<{ campaign: { id: string } }>(`/api/campaigns/${c.id}/copy`, { method: 'POST' });
      navigate(`/app/campaigns/${r.campaign.id}`);
    });
  const followUp = (g: FollowUpGroup) => {
    const state: CampaignStart = { name: t.followUpName(c.name).slice(0, 120), audience: { who: 'both', from: { campaignId: c.id, group: g } }, about: t.fromNamed(t.group[g], c.name) };
    navigate('/app/campaigns/new', { state });
  };
  const share = (n: number) => (d.counts.total ? `${Math.round((n / d.counts.total) * 100)}%` : '');
  const tpl = c.content.template;
  const show = (g: PeopleGroup, r: string | null = null) => {
    setGroup(g);
    setReason(r);
  };
  const waiting = c.note === 'limit' ? t.waitLimit : c.note === 'slow' ? t.waitSlow : c.note;

  return (
    <>
      <PageHeader
        crumbs={[{ label: t.title, to: '/app/campaigns' }]}
        title={c.name}
        description={
          <span className="cmp-sub">
            <CampaignStatusTag status={c.status} />
            {[t.channel[c.channel], c.startedAt ? t.sentOn(formatDateTime(c.startedAt)) : c.scheduledAt ? t.goesOut(formatDateTime(c.scheduledAt)) : null, d.sentByName ?? d.by].filter(Boolean).join(' · ')}
          </span>
        }
        actions={
          can('campaigns.create') ? (
            <span className="quick-actions">
              {c.status === 'scheduled' && can('campaigns.edit') && <Button onClick={onEdit}>{labels.common.edit}</Button>}
              {(c.status === 'scheduled' || c.status === 'sending') && <Button onClick={() => void cancel()}>{c.status === 'sending' ? t.stop : t.unschedule}</Button>}
              <Button onClick={() => void copy()}>{t.copy}</Button>
            </span>
          ) : undefined
        }
      />
      <ErrorNotice error={error} />
      <div className="stack">
        {c.status === 'sending' && (
          <SectionMessage appearance={c.note && c.note !== 'limit' && c.note !== 'slow' ? 'warning' : 'information'} title={t.progress(d.counts.total - d.counts.waiting, d.counts.total)}>
            {waiting && <p>{[waiting, c.resumeAt && t.resumes(formatDateTime(c.resumeAt))].filter(Boolean).join(' ')}</p>}
          </SectionMessage>
        )}
        {c.startedAt && (
          <div className="stat-grid" role="group" aria-label={t.results}>
            {TILES.map((k) => (
              <button key={k} type="button" className={`stat cmp-tile${group === groupOf[k] && !reason ? ' is-on' : ''}`} aria-pressed={group === groupOf[k] && !reason} onClick={() => show(groupOf[k])}>
                <span className="stat-label">{t.tile[k]}</span>
                <span className="stat-value">{d.counts[k].toLocaleString('en-IN')}</span>
                {k !== 'total' && <span className="stat-label">{share(d.counts[k])}</span>}
              </button>
            ))}
            {d.deals && (
              <div className="stat">
                <span className="stat-label">{t.dealsAfter}</span>
                <span className="stat-value">{d.deals.opened}</span>
                <span className="stat-label">{t.dealsWon(d.deals.won, inrShort(d.deals.value))}</span>
              </div>
            )}
          </div>
        )}
        {d.deals && d.deals.opened + d.deals.won > 0 && <p className="muted">{t.dealsNote}</p>}
        <div className="cmp-layout">
          <div className="stack">
            {c.startedAt ? (
              <People key={`${group}-${reason ?? ''}`} campaignId={c.id} group={group} reason={reason} onGroup={show} onFollowUp={can('campaigns.create') && c.status !== 'sending' && FOLLOW[group] && !reason ? () => followUp(FOLLOW[group]!) : undefined} />
            ) : (
              <Panel>
                <p>{t.beforeSend}</p>
              </Panel>
            )}
          </div>
          <aside className="stack cmp-side">
            {d.reasons.length > 0 && (
              <Panel title={t.whyNot}>
                <ul className="row-list">
                  {d.reasons.map((x) => (
                    <li key={`${x.status}-${x.reason}-${x.detail ?? ''}`}>
                      <button type="button" className="cmp-reason" onClick={() => show(x.status, x.reason)}>
                        <span>{(x.reason === 'other' && x.detail) || t.reason[x.reason ?? 'unknown'] || t.reason.other}</span>
                        <strong>{x.count.toLocaleString('en-IN')}</strong>
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {c.startedAt && Object.values(c.leftOut).some(Boolean) && (
              <Panel>
                <LeftOutList leftOut={c.leftOut} />
              </Panel>
            )}
            {tpl && (
              <Panel title={t.message}>
                <MessagePreview body={tpl.body} values={tpl.params.map((p) => (p.kind === 'text' ? p.value : ''))} blankName={(i) => (tpl.params[i - 1]?.kind === 'field' ? t.fields[tpl.params[i - 1]!.value as keyof typeof t.fields] : t.blank(i))} image={tpl.imageKey ? `${API_URL}/api/campaigns/${c.id}/image?ws=${activeWorkspace.get() ?? ''}` : null} />
              </Panel>
            )}
          </aside>
        </div>
      </div>
      {confirmUi}
    </>
  );
}

function People({ campaignId, group, reason, onGroup, onFollowUp }: { campaignId: string; group: PeopleGroup; reason: string | null; onGroup: (g: PeopleGroup) => void; onFollowUp?: () => void }) {
  const { can } = useSession();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const query = new URLSearchParams({ group, ...(reason ? { reason } : {}), ...(search.trim() ? { q: search.trim() } : {}) }).toString();
  const q = useQuery({
    queryKey: ['campaigns', campaignId, 'people', query, page],
    queryFn: () => api<{ people: CampaignPerson[]; total: number; hidden: number; pageSize: number }>(`/api/campaigns/${campaignId}/people?${query}&page=${page}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.pageSize)) : 1;
  const download = async () => {
    setBusy(true);
    const ws = activeWorkspace.get();
    const res = await fetch(`${API_URL}/api/campaigns/${campaignId}/export?${query}`, { credentials: 'include', headers: ws ? { 'x-workspace-id': ws } : {} });
    if (res.ok) {
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'campaign.csv';
      a.click();
      URL.revokeObjectURL(url);
    } else toast(labels.common.errorGeneric, { kind: 'warning' });
    setBusy(false);
  };
  const last = (p: CampaignPerson) => p.repliedAt ?? p.readAt ?? p.deliveredAt ?? p.sentAt;
  return (
    <Panel
      title={reason ? (t.reason[reason] ?? t.reason.other) : t.group[group]}
      actions={
        <span className="quick-actions">
          {onFollowUp && <Button onClick={onFollowUp}>{t.followUp}</Button>}
          {can('data.export') && <Button isLoading={busy} onClick={() => void download()}>{t.export}</Button>}
        </span>
      }
    >
      <div className="cmp-groups" role="group" aria-label={t.show}>
        {(['all', 'read_no_reply', 'replied', 'failed', 'skipped'] as const).map((g) => (
          <button key={g} type="button" className={group === g && !reason ? 'lchip is-on' : 'lchip'} aria-pressed={group === g && !reason} onClick={() => onGroup(g)}>
            {t.group[g]}
          </button>
        ))}
      </div>
      <TextField id="cmp-people-q" label={t.findPerson} value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
      <ErrorNotice error={q.error} />
      {q.isPending ? (
        <Loading />
      ) : q.data && q.data.people.length ? (
        <ul className="row-list">
          {q.data.people.map((p) => (
            <li key={p.id} className="cmp-person">
              <span className="cmp-person-main">
                {p.leadId || p.contactId ? <Link to={p.leadId ? `/app/leads/${p.leadId}` : `/app/contacts/${p.contactId}`}>{p.name}</Link> : p.name}
                <span className="muted">{formatPhone(p.address)}</span>
              </span>
              <span className="cmp-person-state">
                {p.repliedAt ? t.person.replied : t.person[p.status]}
                <span className="muted">{p.status === 'failed' || p.status === 'skipped' ? (p.reason === 'other' && p.detail) || t.reason[p.reason ?? 'unknown'] : last(p) ? formatDateTime(last(p)!) : ''}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t.nobody}</p>
      )}
      {q.data && q.data.hidden > 0 && <p className="muted">{t.hidden(q.data.hidden)}</p>}
      {pages > 1 && (
        <div className="list-more">
          <Button isDisabled={page <= 1} onClick={() => setPage(page - 1)}>{t.previous}</Button>
          <span className="cmp-page">{t.page(page, pages)}</span>
          <Button isDisabled={page >= pages} onClick={() => setPage(page + 1)}>{t.next}</Button>
        </div>
      )}
    </Panel>
  );
}
