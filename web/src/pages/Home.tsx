import Button, { LinkIconButton } from '@atlaskit/button/new';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import PhoneIcon from '@atlaskit/icon/core/phone';
import Lozenge from '@atlaskit/lozenge';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../components/common';
import { api } from '../lib/api';
import { formatDateTime, isOverdue, labelOf, leadNumber, priorityAppearance, useLeadOptions } from '../lib/leads';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const h = labels.home;

interface FollowUp {
  id: string;
  number: number;
  name: string;
  phone: string;
  status: string;
  priority: string;
  nextFollowUpAt: string;
  ownerName: string | null;
}

interface Dashboard {
  tasks: Array<{ id: string; title: string; dueAt: string | null; priority: string; leadId: string | null; leadName: string | null }> | null;
  visits: Array<{ id: string; contactName: string; scheduledAt: string; address: string | null; status: string; assignedName: string | null }> | null;
  leads: {
    open: number;
    new: number;
    last7Days: number;
    overdue: number;
    dueToday: number;
    byStatus: Record<string, number>;
    today: FollowUp[];
    overdueList: FollowUp[];
  } | null;
}

function FollowUpList({ items, empty, overdue }: { items: FollowUp[]; empty: string; overdue?: boolean }) {
  const options = useLeadOptions().data;
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="followups">
      {items.map((f) => (
        <li key={f.id} className="followup">
          <Link to={`/app/leads/${f.id}`} className="followup-main">
            <span className="followup-name">{f.name}</span>
            <span className={overdue ? 'followup-when text-danger' : 'followup-when'}>
              {`${formatDateTime(f.nextFollowUpAt)} · ${leadNumber(f.number)}`}
            </span>
          </Link>
          <Lozenge appearance={priorityAppearance[f.priority] ?? 'default'}>{labelOf(options?.priorities, f.priority)}</Lozenge>
          <LinkIconButton href={`tel:${f.phone}`} icon={PhoneIcon} label={`${labels.leads.call} ${f.name}`} appearance="subtle" />
        </li>
      ))}
    </ul>
  );
}

export function Home() {
  const { user, role, workspace, can } = useSession();
  const navigate = useNavigate();
  const options = useLeadOptions().data;
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/api/dashboard'), refetchInterval: 60_000 });
  const d = dashboard.data?.leads;
  const myTasks = dashboard.data?.tasks;
  const visits = dashboard.data?.visits;

  const setup = [
    { to: '/app/settings/users', title: h.setupInvite, body: h.setupInviteBody, show: can('settings.users') },
    { to: '/app/settings/roles', title: h.setupRoles, body: h.setupRolesBody, show: can('settings.roles') },
    { to: '/app/settings/firm', title: h.setupFirm, body: h.setupFirmBody, show: can('settings.workspace') },
  ].filter((item) => item.show);

  const stats = d
    ? [
        { label: h.statOverdue, value: d.overdue, to: '/app/leads?followUp=overdue', tone: d.overdue > 0 ? 'stat-danger' : '' },
        { label: h.statToday, value: d.dueToday, to: '/app/leads?followUp=today', tone: '' },
        { label: h.statNew, value: d.new, to: '/app/leads?status=new', tone: '' },
        { label: h.statOpen, value: d.open, to: '/app/leads', tone: '' },
      ]
    : [];
  const maxStatus = d ? Math.max(1, ...Object.values(d.byStatus)) : 1;

  return (
    <>
      <PageHeader
        title={user ? h.greeting(user.name) : h.title}
        description={role && workspace ? `${role.name}, ${workspace.name}` : undefined}
        actions={can('leads.create') && <Button appearance="primary" onClick={() => navigate('/app/leads/new')}>{labels.leads.add}</Button>}
      />
      <ErrorNotice error={dashboard.error} />
      {dashboard.isPending && <Loading />}
      {dashboard.data && (
        <div className="stack">
          {d && <div className="stat-grid">
            {stats.map((s) => (
              <Link key={s.label} to={s.to} className={`stat ${s.tone}`}>
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </Link>
            ))}
          </div>}
          <div className="dash-grid">
            {myTasks && (
              <Panel title={h.tasksTitle} actions={<Link to="/app/tasks">{h.allTasks}</Link>}>
                {myTasks.length ? (
                  <ul className="followups">
                    {myTasks.map((x) => (
                      <li key={x.id} className="followup">
                        <Link to="/app/tasks" className="followup-main">
                          <span className="followup-name">{x.title}</span>
                          <span className={x.dueAt && isOverdue(x.dueAt) ? 'followup-when text-danger' : 'followup-when'}>
                            {[x.dueAt ? formatDateTime(x.dueAt) : null, x.leadName].filter(Boolean).join(' · ')}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">{h.tasksEmpty}</p>
                )}
              </Panel>
            )}
            {visits && (
              <Panel title={h.visitsTitle} actions={<Link to="/app/site-visits">{h.allVisits}</Link>}>
                {visits.length ? (
                  <ul className="followups">
                    {visits.map((x) => (
                      <li key={x.id} className="followup">
                        <Link to={`/app/site-visits/${x.id}`} className="followup-main">
                          <span className="followup-name">{x.contactName}</span>
                          <span className="followup-when">{[formatDateTime(x.scheduledAt), x.address].filter(Boolean).join(' · ')}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">{h.visitsEmpty}</p>
                )}
              </Panel>
            )}
            {d && <>
            <Panel title={h.overdueTitle}>
              <FollowUpList items={d.overdueList} empty={h.overdueEmpty} overdue />
            </Panel>
            <Panel title={h.todayTitle}>
              <FollowUpList items={d.today} empty={h.todayEmpty} />
            </Panel>
            <Panel title={h.statusTitle} actions={<Link to="/app/leads?status=all">{h.viewAll}</Link>}>
              <ul className="bars">
                {(options?.statuses ?? []).map((s) => {
                  const n = d.byStatus[s.key] ?? 0;
                  return (
                    <li key={s.key} className="bar-row">
                      <Link to={`/app/leads?status=${s.key}`} className="bar-label">{s.label}</Link>
                      <meter className="bar-meter" min={0} max={maxStatus} value={n} aria-label={s.label} />
                      <span className="bar-value">{n}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="muted">{h.last7Days(d.last7Days)}</p>
            </Panel>
            </>}
          </div>
        </div>
      )}
      {setup.length > 0 && (
        <div className="dash-setup">
          <Panel title={h.setupTitle}>
            <ul className="link-list">
              {setup.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="link-list-item">
                    <span className="link-list-text">
                      <span className="link-list-title">{item.title}</span>
                      <span className="link-list-body">{item.body}</span>
                    </span>
                    <ArrowRightIcon label="" color="currentColor" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
