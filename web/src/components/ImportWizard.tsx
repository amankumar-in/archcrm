import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import CrossIcon from '@atlaskit/icon/core/cross';
import LockLockedIcon from '@atlaskit/icon/core/lock-locked';
import { Radio } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { labels } from '../labels';
import { api } from '../lib/api';
import { useMembers } from '../lib/leads';
import { parseSheet } from '../lib/sheet';
import { useSession } from '../session/SessionProvider';
import { ErrorNotice } from './common';
import { SelectField, TextAreaField, TextField } from './fields';

const t = labels.importWizard;

export type ImportObject = 'leads' | 'contacts';
type Mode = 'create_update' | 'create' | 'update';
type MergeRule = 'complete' | 'crm' | 'file';
type Decision = 'merge' | 'skip' | 'create';
interface Dup {
  row: number;
  existing: { id: string; number: number; name: string; phone: string | null; email: string | null; city: string | null };
  incoming: Record<string, string | null>;
  changes: Record<string, string>;
}
interface Preview {
  toCreate: number;
  duplicates: Dup[];
  errors: Array<{ row: number; message: string }>;
  skipped: number;
}
interface Result {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

/** Columns each object takes; phone and e-mail are how existing records are found (HubSpot's key icon). */
const FIELDS: Record<ImportObject, string[]> = {
  leads: ['name', 'phone', 'email', 'city', 'locality', 'source', 'service', 'budget', 'requirements'],
  contacts: ['name', 'phone', 'email', 'type', 'company', 'city', 'address', 'gstin', 'notes'],
};
const KEYS = new Set(['phone', 'email']);
const GUESS: Record<string, RegExp> = {
  name: /^(full\s*)?name|client|customer|contact\s*name/i,
  phone: /phone|mobile|contact\s*(no|number)|whatsapp/i,
  email: /e-?mail/i,
  city: /^city|town/i,
  locality: /area|locality|location/i,
  address: /address/i,
  source: /source|channel|platform/i,
  service: /requirement|service|scope|project\s*type|interest/i,
  budget: /budget/i,
  type: /^type|category|relationship/i,
  company: /company|firm|organi[sz]ation|business/i,
  gstin: /gst/i,
  requirements: /note|remark|comment|message|description/i,
  notes: /note|remark|comment/i,
};
const EXAMPLE: Record<ImportObject, string> = {
  leads: 'Name,Phone,Email,City,Area,Source,Requirement,Budget,Notes\nPriya Sharma,98200 11111,priya@example.com,Mumbai,Andheri West,Instagram,Full home interiors,15-25 lakh,3 BHK handover in March\n',
  contacts: 'Name,Phone,Email,Type,Company,City,GSTIN\nRavi Traders,98200 22222,sales@ravitraders.in,Vendor,Ravi Traders,Pune,27AAAPL1234C1ZV\n',
};

/**
 * HubSpot's import wizard for one object: Type – Upload – Map – Details, then a duplicate review
 * ("Duplicate groups" with the winning record and the rows from ArchCRM and the file) and a result summary.
 */
export function ImportWizard({ object: initial, options, onClose }: { object: ImportObject; options: { sources: Array<{ key: string; label: string }>; types?: Array<{ key: string; label: string }> }; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const file = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [object, setObject] = useState<ImportObject>(initial);
  const [mode, setMode] = useState<Mode>('create_update');
  const [table, setTable] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState('');
  const [paste, setPaste] = useState('');
  const [dragging, setDragging] = useState(false);
  const [map, setMap] = useState<Record<number, string>>({});
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const [source, setSource] = useState('other');
  const [type, setType] = useState('client');
  const [owner, setOwner] = useState<string | null>(user?.id ?? null);
  const [rule, setRule] = useState<MergeRule>('complete');
  const [consent, setConsent] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const head = table?.[0] ?? [];
  const body = useMemo(() => table?.slice(1) ?? [], [table]);
  const fields = FIELDS[object];
  const mapped = Object.values(map).filter(Boolean);
  const hasKey = mapped.includes('phone') || mapped.includes('email');
  const canMap = hasKey && (mode === 'update' || mapped.includes('name'));
  const rows = useMemo(() => body.map((r) => Object.fromEntries(Object.entries(map).filter(([, f]) => f).map(([i, f]) => [f, r[Number(i)] ?? '']))), [body, map]);

  const load = (text: string, label: string) => {
    const parsed = parseSheet(text);
    if (parsed.length < 2) return setError(new Error(t.needRows));
    setError(null);
    setTable(parsed);
    setFileName(label);
    setName((n) => n || label.replace(/\.[a-z]+$/i, ''));
    const guess: Record<number, string> = {};
    const used = new Set<string>();
    (parsed[0] ?? []).forEach((h, i) => {
      const hit = Object.entries(GUESS).find(([f, re]) => FIELDS[object].includes(f) && !used.has(f) && re.test(h.trim()));
      if (hit) {
        guess[i] = hit[0];
        used.add(hit[0]);
      }
    });
    setMap(guess);
  };
  const readFile = async (f: File) => {
    if (!/\.(csv|tsv|txt)$/i.test(f.name)) return setError(new Error(t.csvOnly));
    load(await f.text(), f.name);
  };

  const payload = () => ({ mode, rows, name, ownerId: owner, source, type, mergeRule: rule, dontOverwrite: [...keep] });
  const runPreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await api<Preview>(`/api/import/${object}`, { method: 'POST', quiet: true, json: { ...payload(), preview: true } });
      setPreview(p);
      setDecisions(Object.fromEntries(p.duplicates.map((d) => [d.row, 'merge' as Decision])));
      setStep(4);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<Result>(`/api/import/${object}`, { method: 'POST', quiet: true, json: { ...payload(), decisions } });
      setResult(res);
      setStep(5);
      await queryClient.invalidateQueries({ queryKey: [object] });
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const setAll = (d: Decision) => setDecisions(Object.fromEntries((preview?.duplicates ?? []).map((x) => [x.row, d])));
  const fieldLabel = (f: string) => t.fields[f] ?? f;
  const steps = [t.stepType, t.stepUpload, t.stepMap, t.stepDetails];
  const counts = { merge: 0, skip: 0, create: 0 };
  for (const d of Object.values(decisions)) counts[d]++;

  return createPortal(
    <div className="imp-page" role="dialog" aria-modal="true" aria-label={t.title(t.objects[object])}>
      <header className="imp-top">
        <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        <h1 className="imp-title">{t.title(t.objects[object])}</h1>
        <ol className="imp-steps" aria-label={t.progress}>
          {steps.map((s, i) => (
            <li key={s} className={i < Math.min(step, 4) ? 'is-done' : i === Math.min(step, 3) ? 'is-on' : ''} aria-current={i === step ? 'step' : undefined}>
              <span className="imp-dot">{i < Math.min(step, 4) ? <CheckMarkIcon label="" size="small" color="currentColor" /> : i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </header>

      <main className="imp-body">
        <ErrorNotice error={error} />

        {step === 0 && (
          <section className="imp-card">
            <h2>{t.typeHeading}</h2>
            <div className="imp-choices" role="radiogroup" aria-label={t.objectLabel}>
              {(['leads', 'contacts'] as const).map((o) => (
                <label key={o} className={object === o ? 'imp-choice is-on' : 'imp-choice'}>
                  <Radio name="imp-object" value={o} isChecked={object === o} onChange={() => { setObject(o); setMap({}); }} label={t.objects[o]} />
                  <span className="imp-choice-sub">{t.objectHint[o]}</span>
                </label>
              ))}
            </div>
            <SelectField id="imp-mode" label={t.modeLabel(t.objects[object])} value={mode} options={(['create_update', 'create', 'update'] as const).map((k) => ({ key: k, label: t.modes[k](t.objects[object]) }))} onChange={(v) => setMode((v as Mode) ?? 'create_update')} />
            <p className="imp-help">{t.modeHelp[mode]}</p>
          </section>
        )}

        {step === 1 && (
          <section className="imp-card">
            <h2>{t.uploadHeading}</h2>
            <p className="imp-help">
              {t.uploadHelp}{' '}
              <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(EXAMPLE[object])}`} download={`archcrm-${object}-example.csv`}>
                {t.example}
              </a>
            </p>
            <div
              className={dragging ? 'imp-drop is-over' : 'imp-drop'}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void readFile(f); }}
            >
              <input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv" className="visually-hidden" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void readFile(f); }} />
              <p className="imp-drop-title">{fileName ? t.loaded(fileName, body.length) : t.dropTitle}</p>
              <p className="imp-help">{t.dropHint}</p>
              <Button onClick={() => file.current?.click()}>{fileName ? t.chooseAnother : t.choose}</Button>
            </div>
            <TextAreaField id="imp-paste" label={t.pasteLabel} hint={t.pasteHint} rows={4} value={paste} onChange={(v) => { setPaste(v); if (v.trim()) load(v, t.pasted); }} />
          </section>
        )}

        {step === 2 && (
          <section className="imp-card">
            <h2>{t.mapHeading}</h2>
            <p className="imp-help">{t.mapHelp(body.length)}</p>
            <div className="table-wrap">
              <table className="dtable imp-map">
                <thead>
                  <tr>
                    <th>{t.colFile}</th>
                    <th>{t.colPreview}</th>
                    <th>{t.colMapped}</th>
                    <th>{t.colImportAs}</th>
                    {mode !== 'create' && <th>{t.colKeep}</th>}
                  </tr>
                </thead>
                <tbody>
                  {head.map((h, i) => {
                    const f = map[i] ?? '';
                    return (
                      <tr key={`${h}-${i}`}>
                        <th scope="row">{h || t.unnamed(i + 1)}</th>
                        <td>
                          <div className="imp-sample">
                            {body.slice(0, 3).map((r, ri) => (
                              <span key={ri}>{r[i] || '—'}</span>
                            ))}
                          </div>
                        </td>
                        <td>{f ? <span className="imp-tick"><CheckMarkIcon label={t.mapped} color="currentColor" /></span> : <span className="imp-untick">{t.notMapped}</span>}</td>
                        <td>
                          <div className="imp-as">
                            {KEYS.has(f) && <LockLockedIcon label={t.keyHint} color="currentColor" size="small" />}
                            <SelectField
                              id={`imp-map-${i}`}
                              label={t.importAsFor(h)}
                              hideLabel
                              value={f}
                              options={[{ key: '', label: t.dontImport }, ...fields.filter((x) => x === f || !mapped.includes(x)).map((x) => ({ key: x, label: fieldLabel(x) }))]}
                              onChange={(v) => setMap((m) => ({ ...m, [i]: v ?? '' }))}
                            />
                          </div>
                        </td>
                        {mode !== 'create' && (
                          <td>
                            {f && !KEYS.has(f) && (
                              <Checkbox
                                label={t.keepShort}
                                isChecked={keep.has(f)}
                                onChange={(e) => {
                                  const on = e.currentTarget.checked;
                                  setKeep((s) => { const n = new Set(s); if (on) n.add(f); else n.delete(f); return n; });
                                }}
                              />
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!canMap && <SectionMessage appearance="warning"><p>{mode === 'update' ? t.needKey : t.needNameKey}</p></SectionMessage>}
          </section>
        )}

        {step === 3 && (
          <section className="imp-card">
            <h2>{t.detailsHeading}</h2>
            <TextField id="imp-name" label={t.importName} value={name} onChange={setName} hint={t.importNameHint} />
            <div className="imp-grid">
              {object === 'leads' ? (
                <SelectField id="imp-source" label={t.defaultSource} hint={t.defaultSourceHint} options={options.sources} value={source} onChange={(v) => setSource(v ?? 'other')} />
              ) : (
                <SelectField id="imp-type" label={t.defaultType} hint={t.defaultTypeHint} options={options.types ?? []} value={type} onChange={(v) => setType(v ?? 'client')} />
              )}
              <SelectField id="imp-owner" label={t.owner} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={owner} onChange={setOwner} />
            </div>
            {mode !== 'create' && (
              <SelectField id="imp-rule" label={t.mergeRule} hint={t.mergeRuleHint} value={rule} options={(['complete', 'crm', 'file'] as const).map((k) => ({ key: k, label: t.rules[k] }))} onChange={(v) => setRule((v as MergeRule) ?? 'complete')} />
            )}
            <Checkbox isChecked={consent} onChange={(e) => setConsent(e.currentTarget.checked)} label={t.consent(t.objects[object])} />
          </section>
        )}

        {step === 4 && preview && (
          <section className="imp-card">
            <h2>{t.reviewHeading}</h2>
            <ul className="imp-summary">
              <li><strong>{preview.toCreate}</strong> {t.willCreate}</li>
              <li><strong>{preview.duplicates.length}</strong> {t.dupGroups}</li>
              <li><strong>{preview.errors.length}</strong> {t.withProblems}</li>
            </ul>
            {preview.duplicates.length > 0 && (
              <>
                <p className="imp-help">{t.dupHelp(t.rules[rule])}</p>
                <div className="imp-bulk">
                  <Button spacing="compact" onClick={() => setAll('merge')}>{t.approveAll}</Button>
                  <Button spacing="compact" onClick={() => setAll('create')}>{t.notDupAll}</Button>
                  <Button spacing="compact" onClick={() => setAll('skip')}>{t.removeAll}</Button>
                  <span className="imp-count">{t.decisionCounts(counts.merge, counts.create, counts.skip)}</span>
                </div>
                <ul className="imp-groups">
                  {preview.duplicates.map((d) => {
                    const choice = decisions[d.row] ?? 'merge';
                    const changed = Object.keys(d.changes);
                    return (
                      <li key={d.row} className="imp-group">
                        <button type="button" className="imp-group-head" aria-expanded={open === d.row} onClick={() => setOpen(open === d.row ? null : d.row)}>
                          <span className="imp-group-name">{d.existing.name}</span>
                          <span className="imp-help">{[d.existing.phone, d.existing.email].filter(Boolean).join(' · ')}</span>
                          <span className={`imp-pill is-${choice}`}>{t.decisionWord[choice]}</span>
                        </button>
                        {open === d.row && (
                          <table className="dtable imp-compare">
                            <thead>
                              <tr>
                                <th>{t.colField}</th>
                                <th>{t.inCrm}</th>
                                <th>{t.inFile(d.row + 2)}</th>
                                <th>{t.winning}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {fields.filter((f) => d.incoming[f] || (d.existing as Record<string, unknown>)[f]).map((f) => {
                                const crm = String((d.existing as Record<string, unknown>)[f] ?? '') || '—';
                                const win = d.changes[f] ?? crm;
                                return (
                                  <tr key={f} className={d.changes[f] ? 'is-changed' : ''}>
                                    <th scope="row">{fieldLabel(f)}</th>
                                    <td>{crm}</td>
                                    <td>{d.incoming[f] || '—'}</td>
                                    <td>{choice === 'merge' ? win : choice === 'create' ? d.incoming[f] || '—' : crm}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                        <div className="imp-group-actions" role="radiogroup" aria-label={t.whatToDo(d.existing.name)}>
                          {(['merge', 'create', 'skip'] as const).map((k) => (
                            <Radio key={k} name={`imp-d-${d.row}`} value={k} isChecked={choice === k} onChange={() => setDecisions((s) => ({ ...s, [d.row]: k }))} label={k === 'merge' ? t.mergeWith(changed.length) : t.decisionLabel[k]} />
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {preview.errors.length > 0 && (
              <SectionMessage appearance="warning" title={t.problemsTitle}>
                <ul className="plain-list">
                  {preview.errors.slice(0, 50).map((e) => (
                    <li key={e.row}>{t.rowProblem(e.row, e.message)}</li>
                  ))}
                </ul>
              </SectionMessage>
            )}
          </section>
        )}

        {step === 5 && result && (
          <section className="imp-card">
            <SectionMessage appearance="success" title={t.doneTitle}>
              <p>{t.doneBody(result.created, result.updated, result.skipped, t.objects[object])}</p>
            </SectionMessage>
            {result.errors.length > 0 && (
              <SectionMessage appearance="warning" title={t.problemsTitle}>
                <ul className="plain-list">
                  {result.errors.slice(0, 50).map((e) => (
                    <li key={e.row}>{t.rowProblem(e.row, e.message)}</li>
                  ))}
                </ul>
              </SectionMessage>
            )}
          </section>
        )}
      </main>

      <footer className="imp-foot">
        {step > 0 && step < 5 && (
          <Button appearance="subtle" onClick={() => setStep(step - 1)} isDisabled={busy}>
            {t.back}
          </Button>
        )}
        <span className="spacer" />
        {step === 0 && <Button appearance="primary" onClick={() => setStep(1)}>{t.next}</Button>}
        {step === 1 && <Button appearance="primary" isDisabled={!table} onClick={() => setStep(2)}>{t.next}</Button>}
        {step === 2 && <Button appearance="primary" isDisabled={!canMap} onClick={() => setStep(3)}>{t.next}</Button>}
        {step === 3 && <Button appearance="primary" isDisabled={!consent} isLoading={busy} onClick={() => void runPreview()}>{t.checkDuplicates}</Button>}
        {step === 4 && <Button appearance="primary" isLoading={busy} onClick={() => void finish()}>{t.finish}</Button>}
        {step === 5 && <Button appearance="primary" onClick={onClose}>{t.done}</Button>}
      </footer>
    </div>,
    document.body,
  );
}
