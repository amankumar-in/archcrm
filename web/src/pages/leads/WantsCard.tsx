import { useQuery } from '@tanstack/react-query';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDate, labelOf, type LeadOptions } from '../../lib/leads';
import { answered, applicable, type Section } from '../../lib/questionnaire';
import Button from '../../ui/Button';
import { Card } from '../../ui/Card';

const t = labels.questionnaire;

interface Person { propertyType?: string | null; carpetArea?: number | null; budget?: string | null; possessionDate?: string | null; requirements?: string | null }

const text = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v === undefined || v === null ? '' : String(v));

/** What the client wants, as a salesperson needs it before a call: read from the design brief and the enquiry. */
export function WantsCard({ leadId, dealId, person, home, options, onOpen }: { leadId?: string; dealId?: string; person: Person | null; home: string; options?: LeadOptions; onOpen?: () => void }) {
  const on = dealId ? `dealId=${dealId}` : `leadId=${leadId}`;
  const q = useQuery({
    queryKey: ['questionnaire', on],
    enabled: Boolean(onOpen),
    queryFn: () => api<{ sections: Section[]; rooms: string[]; record: { answers: Record<string, unknown> } | null }>(`/api/questionnaire?${on}`),
  });
  const a = q.data?.record?.answers ?? {};
  const all = q.data ? applicable(q.data.sections, a, q.data.rooms).flatMap((s) => s.questions) : [];
  const done = all.filter((x) => answered(a[x.id])).length;
  const join = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' · ');
  const day = (v: unknown) => (v ? formatDate(String(v)) : '');
  const rows: Array<[string, string]> = [
    [t.wantsHome, join(home, labelOf(options?.propertyTypes, person?.propertyType), person?.carpetArea ? labels.visits.sqft(person.carpetArea) : '')],
    [t.wantsRooms, text(a['home.rooms'] ?? q.data?.rooms)],
    [t.wantsBudget, join(text(a['budget.total']) || labelOf(options?.budgets, person?.budget), text(a['budget.flex']), text(a['budget.package']))],
    [t.wantsStyle, join(text(a['design.styles']), text(a['design.colours']))],
    [t.wantsTimeline, join(a['timeline.handover'] ? t.wantsHandover(day(a['timeline.handover'])) : '', a['timeline.install'] ? t.wantsStart(day(a['timeline.install'])) : '', person?.possessionDate ? t.wantsPossession(day(person.possessionDate)) : '')],
    [t.wantsMust, join(text(a['family.goals']), text(a['final.success']))],
  ];
  return (
    <Card title={t.wants} actions={onOpen && <Button spacing="compact" onClick={onOpen}>{done ? `${t.title}: ${done}/${all.length}` : t.fill}</Button>}>
      <dl className="kv">
        {rows.map(([label, value]) => (
          <div key={label} className="kv-row">
            <dt>{label}</dt>
            <dd className={value ? 'prewrap' : 'muted'}>{value || t.wantsNot}</dd>
          </div>
        ))}
        {person?.requirements && (
          <div className="kv-row">
            <dt>{t.wantsEnquiry}</dt>
            <dd className="prewrap">{person.requirements}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}
