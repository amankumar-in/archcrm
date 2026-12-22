// A request from an automation (Power Automate's approvals): what it asks, about which record, and what a yes sets off.
import Button from '@atlaskit/button/new';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { TextAreaField } from '../../components/fields';
import { api } from '../../lib/api';
import { stepLine, type Action, type AutomationObject } from '../../lib/automations';
import { formatDateTime, useMembers } from '../../lib/leads';
import { MessagePreview } from '../campaigns/CampaignParts';
import { labels } from '../../labels';

const t = labels.approvals;
const a = labels.automations;
const c = labels.campaigns;

interface Asked {
  approval: { id: string; status: 'pending' | 'approved' | 'rejected'; message: string; comment: string | null; at: string; decidedAt: string | null; decidedByName: string | null; approvers: string[] };
  record: { object: AutomationObject; label: string; link: string };
  automation: string;
  next: Action[];
}

export function AutomationApprovalPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['approvals', id], queryFn: () => api<Asked>(`/api/approvals/${id}`) });
  const people = useMembers().data?.members ?? [];
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const { approval: x, record, automation, next } = q.data;
  const name = (uid: string) => people.find((m) => m.userId === uid)?.name ?? a.someone;
  const answer = async (approve: boolean) => {
    setBusy(approve ? 'yes' : 'no');
    setError(null);
    try {
      await api(`/api/approvals/${x.id}/decide`, { method: 'POST', json: { approve, comment: comment.trim() || null } });
    } catch (e) {
      setError(e as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['approvals'] });
    setBusy(null);
  };
  return (
    <>
      <PageHeader crumbs={[{ label: t.title, to: '/app/tasks?scope=approvals' }]} title={x.message} description={t.fromAutomation(automation, formatDateTime(x.at))} />
      <div className="auto-flow">
        <Panel title={a.objects[record.object]}>
          <Link to={record.link}>{record.label}</Link>
        </Panel>
        {x.status === 'pending' ? (
          <>
            <Panel title={t.ifYes}>
              <ol className="auto-next">
                {next.map((s, i) => (
                  <li key={i}>
                    <span>{stepLine(s, name)}</span>
                    {s.type === 'email' && <p className="pre-wrap muted">{s.body}</p>}
                    {s.type === 'whatsapp' && <MessagePreview body={s.template.body} values={[]} blankName={c.blank} />}
                  </li>
                ))}
              </ol>
            </Panel>
            <Panel title={t.yourAnswer}>
              <div className="stack-sm">
                <p className="muted">{t.firstCounts(x.approvers.join(', '))}</p>
                <ErrorNotice error={error} />
                <TextAreaField id="ap-comment" label={t.note} rows={2} value={comment} onChange={setComment} />
                <span className="quick-actions">
                  <Button appearance="primary" isLoading={busy === 'yes'} isDisabled={busy !== null} onClick={() => void answer(true)}>{t.approve}</Button>
                  <Button isLoading={busy === 'no'} isDisabled={busy !== null} onClick={() => void answer(false)}>{t.reject}</Button>
                </span>
              </div>
            </Panel>
          </>
        ) : (
          <Panel title={t.answer}>
            <div className="stack-sm">
              <ErrorNotice error={error} />
              <span className="quick-actions">
                <Lozenge appearance={x.status === 'approved' ? 'success' : 'removed'}>{x.status === 'approved' ? t.approved : t.sentBack}</Lozenge>
                <span className="muted">{t.answeredBy(x.decidedByName ?? a.someone, x.decidedAt ? formatDateTime(x.decidedAt) : '')}</span>
              </span>
              {x.comment && <p className="pre-wrap">{x.comment}</p>}
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
