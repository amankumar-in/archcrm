import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorMessage } from '@atlaskit/form';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Panel } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { SendMark } from '../../components/WaitingList';
import { useVisitChanges } from '../../lib/outbox';
import { markOf, saveAtVisit, type VisitRef } from '../../lib/visit-changes';
import { labels } from '../../labels';

const t = labels.checklists;
export interface Checklist {
  id: string;
  name: string;
  purposes: string[];
  items: Array<{ id: string; label: string; type: 'check' | 'text' | 'number' | 'choice' | 'photo'; options?: string[]; unit?: string | null; required: boolean }>;
}

/**
 * The firm's site checklists on a visit (Settings > Site checklists): what to check, read and photograph on site,
 * offered by the visit's purpose. Answers save as you go; "Mark done" checks the required items.
 */
export function VisitChecklists({ visit, purpose, saved, canEdit }: { visit: VisitRef; purpose: string; saved: Record<string, Record<string, unknown>>; canEdit: boolean }) {
  const q = useQuery({ queryKey: ['visit-checklists'], queryFn: () => api<{ checklists: Checklist[] }>('/api/visit-checklists'), staleTime: 60_000 });
  const lists = (q.data?.checklists ?? []).filter((c) => !c.purposes.length || c.purposes.includes(purpose));
  if (!lists.length) return null;
  return (
    <>
      {lists.map((c) => (
        <ChecklistCard key={c.id} visit={visit} list={c} saved={saved[c.id] ?? {}} canEdit={canEdit} />
      ))}
    </>
  );
}

function ChecklistCard({ visit, list, saved, canEdit }: { visit: VisitRef; list: Checklist; saved: Record<string, unknown>; canEdit: boolean }) {
  const [answers, setAnswers] = useState<Record<string, unknown>>(saved);
  // Someone else's answers (or a choice made in the waiting list) come in without touching what is being typed.
  const [had, setHad] = useState(saved);
  if (had !== saved && JSON.stringify(had) !== JSON.stringify(saved)) {
    setHad(saved);
    const news = list.items.filter((i) => JSON.stringify(had[i.id]) !== JSON.stringify(saved[i.id])).map((i) => [i.id, saved[i.id]]);
    if (news.length) setAnswers({ ...answers, ...Object.fromEntries(news) });
  }
  const mark = useVisitChanges(visit.id).filter((i) => i.key === `checklist:${visit.id}:${list.id}`).map(markOf).find(Boolean);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const done = Boolean(saved._done);
  const filled = list.items.filter((i) => answers[i.id] !== undefined && answers[i.id] !== '' && answers[i.id] !== false).length;
  const save = async (next: Record<string, unknown>, markDone = false) => {
    const { _done: _d, ...rest } = next;
    const { _done: _b, ...base } = had;
    const same = list.items.every((i) => String(rest[i.id] ?? '') === String(base[i.id] ?? ''));
    if (same && !markDone) return;
    const missing = markDone ? list.items.filter((i) => i.required && (rest[i.id] == null || rest[i.id] === '' || rest[i.id] === false)) : [];
    if (missing.length) return setError(t.missing(missing.map((i) => i.label).join(', ')));
    setSaving(true);
    setError(null);
    try {
      await saveAtVisit(visit, { kind: 'checklist', method: 'PUT', path: `/checklists/${list.id}`, json: { answers: rest, done: markDone, base }, about: list.name, key: `checklist:${visit.id}:${list.id}` });
      if (markDone) toast(t.doneToast(list.name), { kind: 'success' });
    } catch (e) {
      setError(e instanceof Error ? e.message : t.failed);
    } finally {
      setSaving(false);
    }
  };
  const set = (id: string, v: unknown, persist: boolean) => {
    const next = { ...answers, [id]: v };
    setAnswers(next);
    if (persist) void save(next, false);
  };
  return (
    <Panel title={list.name} actions={<><SendMark mark={mark} />{done ? <Lozenge appearance="success">{t.done}</Lozenge> : <span className="muted">{t.progress(filled, list.items.length)}</span>}</>}>
      <ul className="vc-list">
        {list.items.map((it) => (
          <li key={it.id} className="vc-item">
            {it.type === 'check' || it.type === 'photo' ? (
              <Checkbox isDisabled={!canEdit} isChecked={Boolean(answers[it.id])} onChange={(e) => set(it.id, e.currentTarget.checked, true)} label={`${it.label}${it.type === 'photo' ? ` ${t.photoHint}` : ''}${it.required ? ' *' : ''}`} />
            ) : (
              <label className="vc-field">
                <span>
                  {it.label}
                  {it.required ? ' *' : ''}
                </span>
                {it.type === 'choice' ? (
                  <Select classNamePrefix="modal-select" isDisabled={!canEdit} aria-label={it.label} isClearable options={(it.options ?? []).map((o) => ({ value: o, label: o }))} value={answers[it.id] ? { value: String(answers[it.id]), label: String(answers[it.id]) } : null} onChange={(o) => set(it.id, o?.value ?? null, true)} />
                ) : (
                  <Textfield
                    isDisabled={!canEdit}
                    aria-label={it.label}
                    inputMode={it.type === 'number' ? 'decimal' : undefined}
                    value={answers[it.id] == null ? '' : String(answers[it.id])}
                    elemAfterInput={it.unit ? <span className="input-suffix">{it.unit}</span> : undefined}
                    onChange={(e) => set(it.id, e.currentTarget.value, false)}
                    onBlur={() => void save(answers, false)}
                  />
                )}
              </label>
            )}
          </li>
        ))}
      </ul>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {canEdit && !done && (
        <div className="form-actions">
          <Button appearance="primary" isLoading={saving} onClick={() => void save(answers, true)}>{t.markDone}</Button>
        </div>
      )}
    </Panel>
  );
}
