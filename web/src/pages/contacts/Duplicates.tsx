import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItemCheckbox, DropdownItemCheckboxGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { Radio } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { SelectField } from '../../components/fields';
import { Initials } from '../../components/Initials';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { contactNumber, useContactTypes, type Contact } from '../../lib/contacts';
import { formatDate, formatPhone, useMembers } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';

const t = labels.duplicates;

interface Pair {
  aId: string;
  aName: string;
  aNumber: number;
  aPhone: string | null;
  aEmail: string | null;
  aCreated: string;
  aOwner: string | null;
  bId: string;
  bName: string;
  bNumber: number;
  bPhone: string | null;
  bEmail: string | null;
  bCreated: string;
  bOwner: string | null;
  reason: 'phone' | 'email' | 'name';
}
interface HistoryRow {
  id: string;
  kind: 'rejected' | 'merged';
  aLabel: string;
  bLabel: string;
  createdAt: string;
  by: string | null;
  canUndo: boolean;
}
type Field = 'name' | 'type' | 'phone' | 'altPhone' | 'email' | 'company' | 'city' | 'address' | 'state' | 'gstin' | 'ownerId';
const FIELDS: Field[] = ['name', 'type', 'phone', 'altPhone', 'email', 'company', 'city', 'address', 'state', 'gstin', 'ownerId'];
const DEFAULT_REVIEW: Field[] = ['name', 'phone', 'email', 'company', 'city', 'ownerId'];
type Criteria = 'recent_activity' | 'oldest_activity' | 'created_first' | 'created_last' | 'recently_updated';

/**
 * HubSpot's "Merge duplicate records": both records side by side with a radio for which one survives, a row per property
 * with the two values as tiles to pick from, and a live preview of the merged record. Used by the duplicates manager
 * (with Merge and review next / Reject and review next / Review next) and by a record's Actions > Merge (with a search).
 */
export function MergeReview({
  firstId,
  secondId,
  onClose,
  onMerged,
  onReject,
  onNext,
  position,
}: {
  firstId: string;
  secondId?: string | null;
  onClose: () => void;
  onMerged: (keptId: string) => void;
  onReject?: () => void;
  onNext?: () => void;
  position?: string;
}) {
  const queryClient = useQueryClient();
  const members = useMembers().data?.members ?? [];
  const types = useContactTypes().data?.types ?? [];
  const [pickedId, setPickedId] = useState<string | null>(secondId ?? null);
  const [term, setTerm] = useState('');
  const [keepId, setKeepId] = useState(firstId);
  const [choice, setChoice] = useState<Partial<Record<Field, 'a' | 'b'>>>({});
  const [review, setReview] = useState<Field[]>(DEFAULT_REVIEW);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const load = (id: string | null) => ({ queryKey: ['contact', id], enabled: Boolean(id), queryFn: () => api<{ contact: Contact }>(`/api/contacts/${id}`) });
  const a = useQuery(load(firstId)).data?.contact;
  const b = useQuery(load(pickedId)).data?.contact;
  const found = useQuery({
    queryKey: ['contacts', 'merge-search', term],
    enabled: !secondId && term.trim().length >= 2,
    queryFn: () => api<{ contacts: Array<{ id: string; name: string; number: number; phone: string | null }> }>(`/api/contacts?pageSize=8&q=${encodeURIComponent(term.trim())}`),
  });

  const show = (f: Field, x?: Contact) => {
    const v = x?.[f];
    if (!v) return '';
    if (f === 'ownerId') return members.find((m) => m.userId === v)?.name ?? '';
    if (f === 'type') return types.find((ty) => ty.key === v)?.label ?? String(v);
    if (f === 'phone' || f === 'altPhone') return formatPhone(String(v));
    return String(v);
  };
  // Default per field: the surviving record's value, or the other's when the survivor has none.
  const sideFor = (f: Field): 'a' | 'b' => choice[f] ?? (keepId === firstId ? (a?.[f] ? 'a' : 'b') : b?.[f] ? 'b' : 'a');
  const merged = (f: Field) => show(f, sideFor(f) === 'a' ? a : b);
  const reviewFields = FIELDS.filter((f) => review.includes(f) && (show(f, a) || show(f, b)));

  const merge = async () => {
    if (!a || !b) return;
    setBusy(true);
    setError(null);
    const keep = keepId === a.id ? 'a' : 'b';
    const values = Object.fromEntries(FIELDS.filter((f) => choice[f]).map((f) => [f, choice[f] === keep ? 'keep' : 'other']));
    try {
      await api(`/api/contacts/${keep === 'a' ? a.id : b.id}/merge`, { method: 'POST', quiet: true, json: { otherId: keep === 'a' ? b.id : a.id, values } });
      await queryClient.invalidateQueries({ queryKey: ['contacts'] });
      await queryClient.invalidateQueries({ queryKey: ['contact'] });
      toast(t.mergedToast, { kind: 'success' });
      onMerged(keepId);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const card = (x: Contact | undefined, side: 'a' | 'b') =>
    x ? (
      <label className={keepId === x.id ? 'dup-card is-on' : 'dup-card'}>
        <Radio name="dup-keep" value={x.id} isChecked={keepId === x.id} onChange={() => { setKeepId(x.id); setChoice({}); }} label={t.keepThis} />
        <span className="dup-card-who">
          <Initials name={x.name} small title={false} />
          <span>
            <strong>{x.name}</strong>
            <span className="dup-sub">{[contactNumber(x.number), x.email ?? (x.phone ? formatPhone(x.phone) : '')].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
        <span className="dup-sub">{t.created(formatDate(x.createdAt))}</span>
        <Link to={`/app/contacts/${x.id}`} target="_blank" className="dup-sub">{t.viewRecord}</Link>
        <span className="visually-hidden">{side}</span>
      </label>
    ) : null;

  return (
    <ModalDialog onClose={onClose} width="x-large">
      <ModalHeader>
        <ModalTitle>{secondId ? t.reviewTitle : t.mergeFromRecord(a?.name ?? '')}</ModalTitle>
        {position && <span className="dup-sub">{position}</span>}
      </ModalHeader>
      <ModalBody>
        <div className="dup-review">
          <ErrorNotice error={error} />
          {!secondId && (
            <div className="dup-search">
              <Textfield autoFocus aria-label={t.searchSecond} placeholder={t.searchSecond} value={term} onChange={(e) => setTerm(e.currentTarget.value)} />
              <ul className="merge-list">
                {(found.data?.contacts ?? [])
                  .filter((o) => o.id !== firstId)
                  .map((o) => (
                    <li key={o.id}>
                      <button type="button" className={pickedId === o.id ? 'merge-pick is-on' : 'merge-pick'} onClick={() => { setPickedId(o.id); setChoice({}); }}>
                        <Initials name={o.name} small title={false} />
                        <span>{`${contactNumber(o.number)} ${o.name}`}</span>
                        <span className="muted">{o.phone ? formatPhone(o.phone) : ''}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {!a || (pickedId && !b) ? (
            <Loading />
          ) : (
            <>
              <div className="dup-cards" role="radiogroup" aria-label={t.whichSurvives}>
                {card(a, 'a')}
                {b ? card(b, 'b') : <div className="dup-card is-empty">{t.pickSecond}</div>}
              </div>
              {b && (
                <div className="dup-body">
                  <div className="dup-props">
                    <div className="dup-props-head">
                      <h3>{t.customise}</h3>
                      <DropdownMenu<HTMLButtonElement>
                        shouldRenderToParent
                        trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                          <Button {...props} ref={triggerRef} spacing="compact" appearance="subtle">
                            {t.setProperties}
                          </Button>
                        )}
                      >
                        <DropdownItemCheckboxGroup id="dup-props" title={t.setProperties}>
                          {FIELDS.map((f) => (
                            <DropdownItemCheckbox key={f} id={`dup-p-${f}`} isSelected={review.includes(f)} onClick={() => setReview((r) => (r.includes(f) ? r.filter((x) => x !== f) : [...r, f]))}>
                              {t.fields[f]}
                            </DropdownItemCheckbox>
                          ))}
                        </DropdownItemCheckboxGroup>
                      </DropdownMenu>
                    </div>
                    {reviewFields.map((f) => (
                      <fieldset key={f} className="dup-row">
                        <legend>{t.fields[f]}</legend>
                        {(['a', 'b'] as const).map((side) => {
                          const v = show(f, side === 'a' ? a : b);
                          const on = sideFor(f) === side;
                          return (
                            <label key={side} className={on ? 'dup-tile is-on' : 'dup-tile'}>
                              <Radio name={`dup-${f}`} value={side} isChecked={on} isDisabled={!v} onChange={() => setChoice((c) => ({ ...c, [f]: side }))} label={v || t.empty} />
                            </label>
                          );
                        })}
                      </fieldset>
                    ))}
                  </div>
                  <aside className="dup-preview" aria-label={t.preview}>
                    <h3>{t.preview}</h3>
                    <dl className="details hs-props">
                      {FIELDS.filter((f) => merged(f)).map((f) => (
                        <div key={f}>
                          <dt>{t.fields[f]}</dt>
                          <dd>{merged(f)}</dd>
                        </div>
                      ))}
                    </dl>
                  </aside>
                </div>
              )}
              <details className="dup-what">
                <summary>{t.whatHappens}</summary>
                <ul>
                  {t.whatList.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
              <SectionMessage appearance="warning">
                <p>{t.cannotUndo}</p>
              </SectionMessage>
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        {onNext ? (
          <>
            <Button appearance="subtle" onClick={onNext} isDisabled={busy}>
              {t.reviewNext}
            </Button>
            {onReject && (
              <Button onClick={onReject} isDisabled={busy}>
                {t.rejectNext}
              </Button>
            )}
            <Button appearance="primary" isDisabled={!b} isLoading={busy} onClick={() => void merge()}>
              {t.mergeNext}
            </Button>
          </>
        ) : (
          <>
            <Button appearance="subtle" onClick={onClose}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" isDisabled={!b} isLoading={busy} onClick={() => void merge()}>
              {t.merge}
            </Button>
          </>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

/** HubSpot's duplicates manager: candidate pairs with Review, Reject and bulk merge, and a History tab with undo. */
export function ContactDuplicates() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [tab, setTab] = useState<'pairs' | 'history'>('pairs');
  const [owner, setOwner] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [bulk, setBulk] = useState(false);
  const [criteria, setCriteria] = useState<Criteria>('recent_activity');
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ['contacts', 'duplicates'], queryFn: () => api<{ pairs: Pair[]; checkedAt: string }>('/api/contacts/duplicates') });
  const h = useQuery({ queryKey: ['contacts', 'duplicates', 'history'], enabled: tab === 'history', queryFn: () => api<{ history: HistoryRow[] }>('/api/contacts/duplicates/history') });
  const pairs = useMemo(() => (q.data?.pairs ?? []).filter((p) => (!owner || p.aOwner === owner || p.bOwner === owner) && (!reason || p.reason === reason)), [q.data, owner, reason]);
  const key = (p: Pair) => `${p.aId}:${p.bId}`;
  const picked = pairs.filter((p) => selected.has(key(p)));
  const owners = [...new Set((q.data?.pairs ?? []).flatMap((p) => [p.aOwner, p.bOwner]).filter((x): x is string => Boolean(x)))];
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['contacts', 'duplicates'] });
  };
  // Review walks the selected pairs, or all pairs when none are selected.
  const queue = picked.length ? picked : pairs;
  const current = reviewing !== null ? queue[reviewing] : undefined;
  const next = () => setReviewing((i) => (i !== null && i + 1 < queue.length ? i + 1 : null));
  const reject = async (list: Pair[]) => {
    await api('/api/contacts/duplicates/reject', { method: 'POST', quiet: true, json: { pairs: list.map((p) => ({ aId: p.aId, bId: p.bId })) } });
    toast(t.rejectedToast(list.length));
  };

  if (q.isPending) return <Loading />;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.sales }, { label: labels.contacts.title, to: '/app/contacts' }]} title={t.title} description={t.intro} />
      <div className="dup-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'pairs'} className={tab === 'pairs' ? 'is-on' : ''} onClick={() => setTab('pairs')}>
          {t.tabContacts(q.data?.pairs.length ?? 0)}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-on' : ''} onClick={() => setTab('history')}>
          {t.tabHistory}
        </button>
      </div>

      {tab === 'pairs' ? (
        <section className="rcard dup-manager">
          <div className="dup-toolbar">
            <span className="dup-sub">{t.checkedAt(q.data ? new Date(q.data.checkedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '')}</span>
            <span className="spacer" />
            <SelectField id="dup-owner" label={t.owner} hideLabel clearable placeholder={t.anyOwner} value={owner} options={owners.map((o) => ({ key: o, label: o }))} onChange={setOwner} />
            <SelectField id="dup-reason" label={t.matchedOn} hideLabel clearable placeholder={t.anyMatch} value={reason} options={(['phone', 'email', 'name'] as const).map((k) => ({ key: k, label: t.reasons[k] }))} onChange={setReason} />
          </div>
          {picked.length > 0 && can('contacts.edit') && (
            <div className="dt-bulk" role="toolbar" aria-label={t.selectedN(picked.length)}>
              <strong>{t.selectedN(picked.length)}</strong>
              <Button spacing="compact" onClick={() => setReviewing(0)}>{t.review}</Button>
              <Button spacing="compact" isDisabled={busy} onClick={async () => { setBusy(true); await reject(picked); setSelected(new Set()); await refresh(); setBusy(false); }}>{t.reject}</Button>
              <Button spacing="compact" onClick={() => setBulk(true)}>{t.mergeN(picked.length)}</Button>
            </div>
          )}
          {pairs.length === 0 ? (
            <p className="muted">{t.none}</p>
          ) : (
            <div className="table-wrap">
              <table className="dtable">
                <thead>
                  <tr>
                    <th className="dt-check">
                      <Checkbox aria-label={t.selectAll} isChecked={picked.length === pairs.length} isIndeterminate={picked.length > 0 && picked.length < pairs.length} onChange={() => setSelected(picked.length === pairs.length ? new Set() : new Set(pairs.map(key)))} />
                    </th>
                    <th>{t.contact1}</th>
                    <th>{t.contact2}</th>
                    <th>{t.matchedOn}</th>
                    <th>{t.owners}</th>
                    <th>{t.createdCol}</th>
                    <th aria-label={t.review} />
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((p, i) => (
                    <tr key={key(p)}>
                      <td className="dt-check">
                        <Checkbox aria-label={t.selectPair(p.aName, p.bName)} isChecked={selected.has(key(p))} onChange={() => setSelected((s) => { const n = new Set(s); if (n.has(key(p))) n.delete(key(p)); else n.add(key(p)); return n; })} />
                      </td>
                      <td>
                        <Link to={`/app/contacts/${p.aId}`}>{p.aName}</Link>
                        <span className="dup-sub">{[contactNumber(p.aNumber), p.aPhone ? formatPhone(p.aPhone) : p.aEmail].filter(Boolean).join(' · ')}</span>
                      </td>
                      <td>
                        <Link to={`/app/contacts/${p.bId}`}>{p.bName}</Link>
                        <span className="dup-sub">{[contactNumber(p.bNumber), p.bPhone ? formatPhone(p.bPhone) : p.bEmail].filter(Boolean).join(' · ')}</span>
                      </td>
                      <td>{t.reasons[p.reason]}</td>
                      <td>{[...new Set([p.aOwner, p.bOwner].filter(Boolean))].join(', ') || '—'}</td>
                      <td>{`${formatDate(p.aCreated)} / ${formatDate(p.bCreated)}`}</td>
                      <td>{can('contacts.edit') && <Button spacing="compact" onClick={() => { setSelected(new Set()); setReviewing(i); }}>{t.review}</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="rcard">
          {h.isPending ? (
            <Loading />
          ) : (h.data?.history ?? []).length === 0 ? (
            <p className="muted">{t.noHistory}</p>
          ) : (
            <div className="table-wrap">
              <table className="dtable">
                <thead>
                  <tr>
                    <th>{t.pair}</th>
                    <th>{t.decision}</th>
                    <th>{t.by}</th>
                    <th>{t.when}</th>
                    <th aria-label={t.undo} />
                  </tr>
                </thead>
                <tbody>
                  {(h.data?.history ?? []).map((x) => (
                    <tr key={x.id}>
                      <td>{`${x.aLabel} · ${x.bLabel}`}</td>
                      <td>{t.kinds[x.kind]}</td>
                      <td>{x.by ?? '—'}</td>
                      <td>{formatDate(x.createdAt)}</td>
                      <td>
                        {x.canUndo && can('contacts.edit') && (
                          <Button spacing="compact" appearance="subtle" onClick={async () => { await api(`/api/contacts/duplicates/history/${x.id}`, { method: 'DELETE' }); await refresh(); }}>
                            {t.undo}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {current && (
        <MergeReview
          key={key(current)}
          firstId={current.aId}
          secondId={current.bId}
          position={t.position(reviewing! + 1, queue.length)}
          onClose={() => setReviewing(null)}
          onNext={next}
          onReject={async () => { await reject([current]); await refresh(); next(); }}
          onMerged={async () => { await refresh(); next(); }}
        />
      )}

      {bulk && (
        <ModalDialog onClose={() => setBulk(false)} width="medium">
          <ModalHeader>
            <ModalTitle>{t.bulkTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="bulk-task">
              <p>{t.bulkLead(picked.length)}</p>
              <SelectField id="dup-criteria" label={t.criteria} value={criteria} options={(Object.keys(t.criteriaLabels) as Criteria[]).map((k) => ({ key: k, label: t.criteriaLabels[k] }))} onChange={(v) => setCriteria((v as Criteria) ?? 'recent_activity')} />
              <SectionMessage appearance="warning" title={t.cannotUndoTitle}>
                <ul>
                  {t.whatList.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </SectionMessage>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setBulk(false)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              isLoading={busy}
              onClick={async () => {
                setBusy(true);
                const res = await api<{ merged: number; skipped: number }>('/api/contacts/duplicates/merge-all', { method: 'POST', quiet: true, json: { pairs: picked.map((p) => ({ aId: p.aId, bId: p.bId })), criteria } });
                toast(t.bulkDone(res.merged, res.skipped), { kind: 'success' });
                setBulk(false);
                setSelected(new Set());
                setBusy(false);
                await refresh();
              }}
            >
              {t.mergeAll}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}
