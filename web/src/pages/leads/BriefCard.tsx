import { useQuery } from '@tanstack/react-query';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { answered, applicable, type Section } from '../../lib/questionnaire';
import Button from '../../ui/Button';
import { Card } from '../../ui/Card';

const t = labels.questionnaire;

/** What the client wants, beside what they first said: how far the design brief is, and the way into it. */
export function BriefCard({ leadId, dealId, onOpen }: { leadId?: string; dealId?: string; onOpen: () => void }) {
  const on = dealId ? `dealId=${dealId}` : `leadId=${leadId}`;
  const q = useQuery({
    queryKey: ['questionnaire', on],
    queryFn: () => api<{ sections: Section[]; rooms: string[]; record: { answers: Record<string, unknown>; signedName: string | null } | null }>(`/api/questionnaire?${on}`),
  });
  if (!q.data) return null;
  const answers = q.data.record?.answers ?? {};
  const all = applicable(q.data.sections, answers, q.data.rooms).flatMap((s) => s.questions);
  const done = all.filter((x) => answered(answers[x.id])).length;
  return (
    <Card title={t.title} actions={<Button spacing="compact" onClick={onOpen}>{done ? t.open : t.fill}</Button>}>
      <p className="t-detail">{done ? t.progress(done, all.length) : t.notStarted}</p>
    </Card>
  );
}
