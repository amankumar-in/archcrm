import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { PersonSelect } from '../../components/People';
import Lozenge from '../../components/Lozenge';
import { Questionnaire } from '../../components/Questionnaire';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { fileUrl, uploadForm } from '../../lib/documents';
import { formatDate, whatsappUrl } from '../../lib/leads';
import { answered, applicable, useAutosave, type FileRef, type Section } from '../../lib/questionnaire';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { LinkIcon, WhatsappIcon } from '../../ui/icons';

const t = labels.questionnaire;

interface Data {
  sections: Section[];
  confirmation: string;
  files: FileRef[];
  rooms: string[];
  record: { answers: Record<string, unknown>; designerId: string | null; signedName: string | null; signedAt: string | null } | null;
}

export function LeadQuestionnaire({ leadId, dealId, phone, name, attachments }: { leadId?: string; dealId?: string; phone?: string | null; name: string; /** A brief received as a file, kept with this one. */ attachments?: (answerFiles: string[]) => ReactNode }) {
  const on = dealId ? `dealId=${dealId}` : `leadId=${leadId}`;
  const q = useQuery({ queryKey: ['questionnaire', on], queryFn: () => api<Data>(`/api/questionnaire?${on}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  return <Editor key={on} on={on} data={q.data} phone={phone} name={name} attachments={attachments} />;
}

function Editor({ on, data, phone, name, attachments }: { on: string; data: Data; phone?: string | null; name: string; attachments?: (answerFiles: string[]) => ReactNode }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const editable = can('leads.edit') || can('deals.edit') || can('documents.create');
  const auto = useAutosave(data.record?.answers ?? {}, async (changed) => {
    await api(`/api/questionnaire?${on}`, { method: 'PUT', json: { answers: changed }, quiet: true });
  });
  const [designer, setDesigner] = useState(data.record?.designerId ?? null);
  const [error, setError] = useState<Error | null>(null);
  const assign = (designerId: string | null) => {
    const was = designer;
    setDesigner(designerId);
    void api(`/api/questionnaire?${on}`, { method: 'PUT', json: { designerId }, quiet: true })
      .then(() => queryClient.invalidateQueries({ queryKey: ['tasks'] }))
      .catch((e: Error) => (setDesigner(was), setError(e)));
  };
  const all = applicable(data.sections, auto.answers, data.rooms).flatMap((s) => s.questions);
  const done = all.filter((x) => answered(auto.answers[x.id])).length;
  const answerFiles = Object.entries(auto.answers).filter(([k]) => k.startsWith('files.')).flatMap(([, v]) => v as string[]);
  const link = async () => {
    await auto.flush();
    const { token } = await api<{ token: string }>(`/api/questionnaire/share?${on}`, { method: 'POST' });
    return `${window.location.origin}/f/brief/${token}`;
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await link());
      toast(t.copied);
    } catch (e) {
      setError(e as Error);
    }
  };
  const whatsapp = async () => {
    const win = window.open('', '_blank');
    try {
      const url = `${whatsappUrl(phone)}?text=${encodeURIComponent(t.message(name, await link()))}`;
      if (win) win.location.href = url;
      else window.open(url, '_blank', 'noopener');
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  return (
    <Panel
      title={t.title}
      actions={
        editable && (
          <span className="quick-actions">
            <Button spacing="compact" iconBefore={LinkIcon} onClick={() => void copy()}>{t.copyLink}</Button>
            {phone && <Button spacing="compact" iconBefore={WhatsappIcon} onClick={() => void whatsapp()}>{t.send}</Button>}
          </span>
        )
      }
    >
      <ErrorNotice error={error} />
      <div className="qn-designer">
        <span className="field-label">{t.designer}</span>
        <PersonSelect id="qn-designer" label={t.designer} value={designer} onChange={assign} clearable placeholder={t.noDesigner} disabled={!editable} />
      </div>
      <p className="qn-status">
        {data.record?.signedAt ? <Lozenge appearance="success">{t.signed(data.record.signedName ?? '', formatDate(data.record.signedAt))}</Lozenge> : <Lozenge appearance={done ? 'inprogress' : 'default'}>{done ? t.progress(done, all.length) : t.notStarted}</Lozenge>}
        <span className="t-detail" role="status">{auto.state === 'saving' ? t.saving : auto.state === 'saved' ? t.saved : auto.state === 'failed' ? t.failed : ''}</span>
      </p>
      <Questionnaire
        sections={data.sections}
        homeRooms={data.rooms}
        summary
        answers={auto.answers}
        onChange={auto.set}
        files={data.files}
        disabled={!editable}
        fileHref={(id) => fileUrl(id, 0)}
        onUpload={async (questionId, file) => {
          const res = await uploadForm<{ file: FileRef }>(`/api/questionnaire/files/${questionId}?${on}`, {}, file, () => undefined);
          auto.added(questionId, res.file.id);
          await queryClient.invalidateQueries({ queryKey: ['questionnaire', on] });
          await queryClient.invalidateQueries({ queryKey: ['documents'] });
        }}
      />
      {attachments?.(answerFiles)}
    </Panel>
  );
}
