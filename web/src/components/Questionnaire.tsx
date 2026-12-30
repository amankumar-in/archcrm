import { useState } from 'react';
import { labels } from '../labels';
import { answered, type Answers, type FileRef, type Question, type Section } from '../lib/questionnaire';
import Button, { IconButton } from '../ui/Button';
import { AddIcon, CrossIcon, AttachmentIcon, ChevronDownIcon } from '../ui/icons';
import { Picks } from '../ui/Picks';
import { TextAreaField, TextField } from './fields';
import Textfield from '@atlaskit/textfield';

const t = labels.questionnaire;

interface Common {
  answers: Answers;
  onChange: (id: string, value: unknown) => void;
  files: FileRef[];
  fileHref: (id: string) => string;
  onUpload: (questionId: string, file: File) => Promise<void>;
  disabled?: boolean;
}

/** The questionnaire itself, the same for the client on their link and the team on the lead. */
export function Questionnaire({ sections, openFirst = true, ...c }: Common & { sections: Section[]; openFirst?: boolean }) {
  const groups = sections.reduce<Array<{ title: string; list: Section[] }>>((out, s) => {
    const last = out.at(-1);
    if (last?.title === s.title) last.list.push(s);
    else out.push({ title: s.title, list: [s] });
    return out;
  }, []);
  return (
    <div className="qn">
      {groups.map((g, i) => {
        const all = g.list.flatMap((s) => s.questions);
        const done = all.filter((x) => answered(c.answers[x.id])).length;
        return (
          <details key={g.title} className="qn-section" open={openFirst && i === 0}>
            <summary>
              <span className="qn-title">{g.title}</span>
              <span className={done === all.length ? 'qn-count is-done' : 'qn-count'}>{t.count(done, all.length)}</span>
              <ChevronDownIcon label="" size="small" />
            </summary>
            {g.list.map((s) => (
              <div key={s.key} className="qn-group">
                {s.group && <h4 className="qn-room">{s.group}</h4>}
                <div className="qn-grid">
                  {s.questions.map((x) => <QuestionInput key={x.id} q={x} {...c} />)}
                </div>
              </div>
            ))}
          </details>
        );
      })}
    </div>
  );
}

function QuestionInput({ q, answers, onChange, files, fileHref, onUpload, disabled }: Common & { q: Question }) {
  const value = answers[q.id];
  const id = `qn-${q.id}`;
  const wide = q.type === 'rows' || q.type === 'files' || q.type === 'long' || q.type === 'many';
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  if (q.type === 'text' || q.type === 'number' || q.type === 'date')
    return <div className="qn-q"><TextField id={id} label={q.label} type={q.type === 'date' ? 'date' : 'text'} inputMode={q.type === 'number' ? 'numeric' : 'text'} value={text} onChange={(v) => !disabled && onChange(q.id, v)} /></div>;
  if (q.type === 'long') return <div className="qn-q is-wide"><TextAreaField id={id} label={q.label} rows={2} value={text} onChange={(v) => !disabled && onChange(q.id, v)} /></div>;
  return (
    <div className={wide ? 'qn-q is-wide field' : 'qn-q field'}>
      <span className="field-label" id={id}>{q.label}</span>
      {q.type === 'yesno' && <Picks labelledBy={id} disabled={disabled} value={(value === true ? 'yes' : value === false ? 'no' : null)} onChange={(k) => onChange(q.id, k === 'yes' ? true : false)} options={[{ key: 'yes', label: t.yes }, { key: 'no', label: t.no }]} />}
      {q.type === 'one' && <Picks labelledBy={id} disabled={disabled} value={(value as string) ?? null} onChange={(k) => onChange(q.id, value === k ? null : k)} options={q.options!.map((o) => ({ key: o, label: o }))} />}
      {q.type === 'many' && <Picks labelledBy={id} disabled={disabled} value={(value as string[]) ?? []} onChange={(k) => { const list = (value as string[]) ?? []; onChange(q.id, list.includes(k) ? list.filter((x) => x !== k) : [...list, k]); }} options={q.options!.map((o) => ({ key: o, label: o }))} />}
      {q.type === 'rows' && <Rows q={q} value={(value as Array<Record<string, string>>) ?? []} disabled={disabled} onChange={(v) => onChange(q.id, v)} />}
      {q.type === 'files' && <Files q={q} ids={(value as string[]) ?? []} files={files} fileHref={fileHref} onUpload={onUpload} onRemove={(x) => onChange(q.id, ((value as string[]) ?? []).filter((y) => y !== x))} disabled={disabled} />}
    </div>
  );
}

function Rows({ q, value, onChange, disabled }: { q: Question; value: Array<Record<string, string>>; onChange: (v: Array<Record<string, string>>) => void; disabled?: boolean }) {
  const rows = value.length ? value : [{}];
  return (
    <div className="qn-rows">
      {rows.map((r, i) => (
        <div key={i} className="qn-row">
          {q.columns!.map((c) => <Textfield key={c} isCompact aria-label={`${c} ${i + 1}`} placeholder={c} isDisabled={disabled} value={(r as Record<string, string>)[c] ?? ''} onChange={(e) => { const v = e.currentTarget.value; onChange(rows.map((x, j) => (j === i ? { ...x, [c]: v } : x)) as Array<Record<string, string>>); }} />)}
          {!disabled && value.length > 0 && <IconButton spacing="compact" icon={CrossIcon} label={t.removeRow} isTooltipDisabled onClick={() => onChange(value.filter((_, j) => j !== i))} />}
        </div>
      ))}
      {!disabled && <div><Button spacing="compact" iconBefore={AddIcon} onClick={() => onChange([...rows, {}] as Array<Record<string, string>>)}>{t.addRow}</Button></div>}
    </div>
  );
}

function Files({ q, ids, files, fileHref, onUpload, onRemove, disabled }: { q: Question; ids: string[]; files: FileRef[]; fileHref: (id: string) => string; onUpload: (questionId: string, file: File) => Promise<void>; onRemove: (id: string) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="qn-files">
      {ids.map((x) => (
        <span key={x} className="qn-file">
          <a href={fileHref(x)} target="_blank" rel="noopener noreferrer"><AttachmentIcon label="" size="small" />{files.find((f) => f.id === x)?.title ?? t.file}</a>
          {!disabled && <IconButton spacing="compact" icon={CrossIcon} label={t.removeFile} isTooltipDisabled onClick={() => onRemove(x)} />}
        </span>
      ))}
      {!disabled && (
        <label className={busy ? 'btn btn-default btn-sm is-loading' : 'btn btn-default btn-sm'}>
          <input type="file" className="visually-hidden" accept="image/*,.pdf" aria-label={`${t.upload}: ${q.label}`} multiple disabled={busy} onChange={async (e) => {
            const list = [...(e.currentTarget.files ?? [])];
            e.currentTarget.value = '';
            setError(null);
            setBusy(true);
            try {
              for (const f of list) await onUpload(q.id, f);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }} />
          <span className="btn-text">{t.upload}</span>
        </label>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
