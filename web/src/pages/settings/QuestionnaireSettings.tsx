import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Question, Section } from '../../lib/questionnaire';
import Button, { IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { AddIcon, CrossIcon } from '../../ui/icons';
import { BackToSettings } from './SettingsHome';

const t = labels.questionnaire.settings;
interface Extra { id: string; section: string; label: string; type: Question['type']; options?: string[] }

/** The organization's own questions on the design questionnaire, added under any of its sections. */
export function QuestionnaireSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['questionnaire-questions'], queryFn: () => api<{ sections: Section[]; extra: Extra[] }>('/api/questionnaire/questions') });
  const [adding, setAdding] = useState<{ section: string; label: string; type: Question['type']; options: string } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const save = async (extra: Extra[]) => {
    setError(null);
    try {
      await api('/api/questionnaire/questions', { method: 'PUT', json: { extra }, quiet: true });
      await queryClient.invalidateQueries({ queryKey: ['questionnaire-questions'] });
      await queryClient.invalidateQueries({ queryKey: ['questionnaire'] });
      setAdding(null);
    } catch (e) {
      setError(e as Error);
    }
  };
  const choices = adding && (adding.type === 'one' || adding.type === 'many');
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      <ErrorNotice error={error} />
      <Card title={t.own}>
        {q.data.extra.length === 0 && !adding && <p className="muted">{t.none}</p>}
        <ul className="name-list">
          {q.data.extra.map((x) => (
            <li key={x.id} className="tool-row">
              <span className="tool-main">
                <span className="strong">{x.label}</span>
                <span className="cell-sub">{[q.data.sections.find((s) => s.key === x.section)?.group ?? q.data.sections.find((s) => s.key === x.section)?.title, t.types[x.type]].join(' · ')}</span>
              </span>
              <IconButton spacing="compact" icon={CrossIcon} label={t.remove(x.label)} isTooltipDisabled onClick={() => void save(q.data.extra.filter((y) => y.id !== x.id))} />
            </li>
          ))}
        </ul>
        {adding ? (
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            void save([...q.data.extra, { id: `own.${crypto.randomUUID().slice(0, 8)}`, section: adding.section, label: adding.label, type: adding.type, ...(choices ? { options: adding.options.split(',').map((x) => x.trim()).filter(Boolean) } : {}) }]);
          }}>
            <SelectField id="qs-section" label={t.section} required options={q.data.sections.map((s) => ({ key: s.key, label: s.group ?? s.title }))} value={adding.section} onChange={(section) => setAdding({ ...adding, section: section ?? adding.section })} />
            <TextField id="qs-label" label={t.question} required value={adding.label} onChange={(label) => setAdding({ ...adding, label })} />
            <SelectField id="qs-type" label={t.answer} required options={(['text', 'long', 'number', 'date', 'yesno', 'one', 'many'] as const).map((key) => ({ key, label: t.types[key]! }))} value={adding.type} onChange={(type) => setAdding({ ...adding, type: (type ?? 'text') as Question['type'] })} />
            {choices && <TextField id="qs-options" label={t.choices} hint={t.choicesHint} value={adding.options} onChange={(options) => setAdding({ ...adding, options })} />}
            <span className="quick-actions">
              <Button type="submit" appearance="primary" isDisabled={!adding.label.trim() || Boolean(choices && !adding.options.trim())}>{t.add}</Button>
              <Button appearance="subtle" onClick={() => setAdding(null)}>{labels.common.cancel}</Button>
            </span>
          </form>
        ) : (
          <div><Button spacing="compact" iconBefore={AddIcon} onClick={() => setAdding({ section: q.data.sections[0]!.key, label: '', type: 'text', options: '' })}>{t.add}</Button></div>
        )}
      </Card>
    </>
  );
}
