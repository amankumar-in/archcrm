import { useCallback, useEffect, useRef, useState } from 'react';

export interface Question { id: string; label: string; type: 'text' | 'long' | 'number' | 'date' | 'yesno' | 'one' | 'many' | 'rows' | 'files'; options?: string[]; columns?: string[]; showIf?: { id: string; is: unknown }; rooms?: string[] }
export interface Section { key: string; title: string; group?: string; questions: Question[] }
export type Answers = Record<string, unknown>;
export interface FileRef { id: string; title: string }

export const answered = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '');

/** The questions that apply to this home and these answers: progress counts only these. */
export function applicable(sections: Section[], answers: Answers, homeRooms: string[]) {
  const rooms = (answers['home.rooms'] as string[] | undefined) ?? homeRooms;
  return sections
    .filter((s) => !s.group || rooms.includes(s.group))
    .map((s) => ({ ...s, questions: s.questions.filter((x) => (!x.showIf || answers[x.showIf.id] === x.showIf.is) && (!x.rooms || x.rooms.some((r) => rooms.includes(r)))) }))
    .filter((s) => s.questions.length);
}

/** Answers are saved as they are given, a moment after the last keystroke: nothing is lost if the page is closed. */
export function useAutosave(initial: Answers, save: (changed: Answers) => Promise<unknown>) {
  const [answers, setAnswers] = useState<Answers>(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const waiting = useRef<Answers>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(save);
  useEffect(() => {
    saving.current = save;
  });
  const flush = useCallback(async () => {
    const changed = waiting.current;
    if (!Object.keys(changed).length) return;
    waiting.current = {};
    setState('saving');
    try {
      await saving.current(changed);
      setState('saved');
    } catch {
      waiting.current = { ...changed, ...waiting.current };
      setState('failed');
    }
  }, []);
  useEffect(() => () => void flush(), [flush]);
  const set = useCallback((id: string, value: unknown) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    waiting.current[id] = value ?? null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }, [flush]);
  /** A file the server has already filed under a question. */
  const added = useCallback((id: string, fileId: string) => setAnswers((a) => ({ ...a, [id]: [...((a[id] as string[] | undefined) ?? []), fileId] })), []);
  return { answers, set, added, state, flush };
}
