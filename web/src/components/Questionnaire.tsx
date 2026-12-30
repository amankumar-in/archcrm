import { useState, type ReactNode } from 'react';
import { labels } from '../labels';
import { answered, applicable, type Answers, type FileRef, type Question, type Section } from '../lib/questionnaire';
import Button, { IconButton } from '../ui/Button';
import { AddIcon, CrossIcon, AttachmentIcon, ChevronDownIcon, CheckMarkIcon, EditIcon } from '../ui/icons';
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

const nameOf = (x: Section) => x.group ?? x.title;

/**
 * The questionnaire itself, the same for the client on their link and the team on the lead: one section at a time, the
 * list of sections beside it where there is room. The team reads a filled section as answers and edits it from there.
 */
export function Questionnaire({ sections, homeRooms, summary, last, ...c }: Common & { sections: Section[]; /** The rooms the site visit or the lead says the home has. */ homeRooms: string[]; summary?: boolean; /** Shown under the last section. */ last?: ReactNode }) {
  const steps = applicable(sections, c.answers, homeRooms);
  const done = (x: Section) => x.questions.filter((y) => answered(c.answers[y.id])).length;
  const [key, setKey] = useState(steps[0]?.key ?? '');
  const [listed, setListed] = useState(false);
  /** Whether the open section is being written in. A section with answers opens as its answers. */
  const [editing, setEditing] = useState(() => !summary || !steps[0] || !done(steps[0]));
  const at = Math.max(0, steps.findIndex((x) => x.key === key));
  const step = steps[at];
  if (!step) return null;
  const open = (x: Section) => {
    setKey(x.key);
    setEditing(!summary || !done(x));
    setListed(false);
    document.querySelector('.qn')?.scrollIntoView({ block: 'nearest' });
  };
  const all = steps.reduce((n, x) => n + x.questions.length, 0);
  const given = steps.reduce((n, x) => n + done(x), 0);
  // The home's rooms, filled from what is already known until somebody changes them.
  const answers = { ...c.answers, 'home.rooms': c.answers['home.rooms'] ?? homeRooms };
  return (
    <div className="qn">
      <div className="qn-wrap">
        <button type="button" className="qn-jump" aria-expanded={listed} onClick={() => setListed(!listed)}>
          <span className="t-detail">{t.step(at + 1, steps.length)}</span>
          <span className="strong">{nameOf(step)}</span>
          <ChevronDownIcon label="" size="small" />
        </button>
        <nav className={listed ? 'qn-nav is-open' : 'qn-nav'} aria-label={t.sections}>
          {steps.map((x, i) => {
            const n = done(x);
            const state = n === x.questions.length ? 'done' : n ? 'started' : 'new';
            return (
              <div key={x.key}>
                {x.group && x.title !== steps[i - 1]?.title && <p className="qn-nav-head">{x.title}</p>}
                <button type="button" className={x.group ? 'qn-item is-room' : 'qn-item'} aria-current={x.key === step.key ? 'step' : undefined} onClick={() => open(x)}>
                  <span className={`qn-mark is-${state}`} aria-hidden="true">{state === 'done' && <CheckMarkIcon label="" size="small" />}</span>
                  <span className="qn-name">{nameOf(x)}</span>
                  {state === 'started' && <span className="t-detail">{t.count(n, x.questions.length)}</span>}
                  <span className="visually-hidden">{t.state[state]}</span>
                </button>
              </div>
            );
          })}
        </nav>
        <section className="qn-body" aria-label={nameOf(step)}>
          <progress className="qn-bar" max={all} value={given} aria-label={t.progress(given, all)} />
          <header className="qn-head">
            <h3 className="qn-title">{nameOf(step)}</h3>
            {!editing && !c.disabled && <Button spacing="compact" iconBefore={EditIcon} onClick={() => setEditing(true)}>{t.edit}</Button>}
          </header>
          {editing ? (
            <div className="qn-grid">
              {step.questions.map((x) => <QuestionInput key={x.id} q={x} {...c} answers={answers} />)}
            </div>
          ) : (
            <Summary step={step} answers={answers} files={c.files} fileHref={c.fileHref} />
          )}
          {at === steps.length - 1 && last}
          <div className="qn-foot">
            {at > 0 && <Button onClick={() => open(steps[at - 1]!)}>{t.back}</Button>}
            {steps[at + 1] && <Button appearance="primary" onClick={() => open(steps[at + 1]!)}>{t.next(nameOf(steps[at + 1]!))}</Button>}
          </div>
        </section>
      </div>
    </div>
  );
}

function Summary({ step, answers, files, fileHref }: { step: Section; answers: Answers; files: FileRef[]; fileHref: (id: string) => string }) {
  const said = (q: Question) => {
    const v = answers[q.id];
    if (q.type === 'yesno') return v ? t.yes : t.no;
    if (q.type === 'files') return (v as string[]).map((x) => <a key={x} className="qn-file" href={fileHref(x)} target="_blank" rel="noopener noreferrer"><AttachmentIcon label="" size="small" />{files.find((f) => f.id === x)?.title ?? t.file}</a>);
    if (q.type === 'rows') return (v as Array<Record<string, string>>).map((r, i) => <span key={i} className="qn-line">{q.columns!.map((col) => r[col]).filter(Boolean).join(', ')}</span>);
    return Array.isArray(v) ? v.join(', ') : String(v);
  };
  const given = step.questions.filter((q) => answered(answers[q.id]));
  const left = step.questions.filter((q) => !answered(answers[q.id]));
  return (
    <>
      <dl className="qn-summary">
        {given.map((q) => (
          <div key={q.id}>
            <dt>{q.label}</dt>
            <dd>{said(q)}</dd>
          </div>
        ))}
      </dl>
      {left.length > 0 && <p className="t-detail">{t.unanswered(left.length)}: {left.map((q) => q.label).join(' · ')}</p>}
    </>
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
