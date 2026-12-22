import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CreatePanel } from '../../components/CreatePanel';
import { CustomFieldInputs, CustomFieldsCard } from '../../components/CustomFields';
import { DataTable } from '../../components/DataTable';
import { HsAdd, HsCard, HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { MoreActions } from '../../components/Record';
import { RecordPicker } from '../../components/RecordPicker';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { linkPath, useCustomObjects, type CustomObject, type CustomRecord } from '../../lib/custom-objects';
import { fieldColumns, useAllFields, useFields, type FieldObject } from '../../lib/fields';
import { formatDate, useMembers } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.customObjects;
type Kind = CustomObject['links'][number];
const nameOf = (r: CustomRecord, k: Kind) => ({ project: r.projectName, contact: r.contactName, deal: r.dealName, lead: r.leadName })[k];
const idOf = (r: CustomRecord, k: Kind) => ({ project: r.projectId, contact: r.contactId, deal: r.dealId, lead: r.leadId })[k];
const canEdit = (can: (p: string) => boolean) => can('contacts.edit') || can('projects.edit');

/** A custom object's list (its own menu item), with its fields as columns. */
export function CustomRecordsList() {
  const { key = '' } = useParams();
  const { can } = useSession();
  const objects = useCustomObjects();
  const object = objects.data?.objects.find((o) => o.key === key);
  const fields = useFields(key as `x_${string}`);
  const members = useMembers().data?.members ?? [];
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['custom-records', key], enabled: Boolean(object), queryFn: () => api<{ records: CustomRecord[] }>(`/api/custom-objects/${key}/records`) });
  if (objects.isPending) return <Loading />;
  if (!object) return <ErrorNotice error={objects.error ?? new Error(labels.common.errorGeneric)} />;
  return (
    <>
      <PageHeader title={object.labelPlural} description={object.description ?? undefined} actions={canEdit(can) && <Button appearance="primary" onClick={() => setAdding(true)}>{t.add(object.label)}</Button>} />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id={`custom-${key.replace(/_/g, '-')}`}
            noun={(n) => `${n} ${n === 1 ? object.label.toLowerCase() : object.labelPlural.toLowerCase()}`}
            rows={q.data?.records ?? []}
            rowKey={(r) => r.id}
            rowHref={(r) => `/app/x/${key}/${r.id}`}
            exportName={object.labelPlural}
            empty={<EmptyState header={t.noRecords(object.labelPlural)} description={object.description ?? undefined} />}
            columns={[
              { key: 'name', label: t.name, fixed: true, value: (r) => r.name, filter: 'text', render: (r) => <span className="strong">{r.name}</span> },
              ...object.links.map((k) => ({ key: `link-${k}`, label: t.linkNames[k] ?? k, value: (r: CustomRecord) => nameOf(r, k), filter: 'text' as const, render: (r: CustomRecord) => (idOf(r, k) ? <Link to={`${linkPath[k]}${idOf(r, k)}`} onClick={(e) => e.stopPropagation()}>{nameOf(r, k)}</Link> : '—') })),
              ...fieldColumns<CustomRecord>(fields, members).map((c, i) => ({ ...c, hidden: i >= 4 })),
              { key: 'owner', label: t.owner, value: (r) => r.ownerName, render: (r) => r.ownerName ?? '—', tabletHidden: true },
              { key: 'created', label: t.created, value: (r) => r.createdAt, filter: 'date', render: (r) => formatDate(r.createdAt), secondary: true },
            ]}
          />
        )}
      </div>
      {adding && <RecordPanel object={object} onClose={() => setAdding(false)} onSaved={(id) => navigate(`/app/x/${key}/${id}`)} />}
    </>
  );
}

/** Pick a project, contact, deal or lead by typing its name. */
function LinkPicker({ kind, value, onChange }: { kind: Kind; value: { id: string; label: string } | null; onChange: (v: { id: string; label: string } | null) => void }) {
  const id = `cr-link-${kind}`;
  return (
    <div className="field">
      <label htmlFor={id} className="field-legend">{t.linkNames[kind]}</label>
      <RecordPicker object={kind} id={id} value={value} onChange={onChange} placeholder={t.choose(t.linkNames[kind] ?? kind)} />
    </div>
  );
}

/** Add a record; a list on a project or contact passes that link in. */
export function RecordPanel({ object, preset, onClose, onSaved }: { object: CustomObject; preset?: Partial<Record<Kind, { id: string; label: string }>>; onClose: () => void; onSaved: (id: string) => unknown }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [links, setLinks] = useState<Partial<Record<Kind, { id: string; label: string } | null>>>(preset ?? {});
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <CreatePanel title={t.add(object.label)} onClose={onClose}>
      {() => (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const res = await api<{ record: { id: string } }>(`/api/custom-objects/${object.key}/records`, {
                method: 'POST',
                json: { name, projectId: links.project?.id ?? null, contactId: links.contact?.id ?? null, dealId: links.deal?.id ?? null, leadId: links.lead?.id ?? null, custom },
              });
              await Promise.all([queryClient.invalidateQueries({ queryKey: ['custom-records'] }), queryClient.invalidateQueries({ queryKey: ['custom-related'] }), queryClient.invalidateQueries({ queryKey: ['custom-objects'] })]);
              onClose();
              onSaved(res.record.id);
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="cr-name" label={t.name} required value={name} onChange={setName} />
          {object.links.filter((k) => !preset?.[k]).map((k) => (
            <LinkPicker key={k} kind={k} value={links[k] ?? null} onChange={(v) => setLinks({ ...links, [k]: v })} />
          ))}
          <CustomFieldInputs object={object.key} value={custom} onChange={setCustom} error={error?.message} />
          <span>
            <Button type="submit" appearance="primary" isLoading={busy}>
              {labels.common.save}
            </Button>
          </span>
        </form>
      )}
    </CreatePanel>
  );
}

/** One record: its links, its fields edited in place, delete (the HubSpot record frame). */
export function CustomRecordPage() {
  const { key = '', id = '' } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const [confirm, confirmUi] = useConfirm();
  const [error, setError] = useState<Error | null>(null);
  const queryKey = ['custom-record', id];
  const q = useQuery({ queryKey, queryFn: () => api<{ record: CustomRecord; object: CustomObject }>(`/api/custom-records/${id}`) });
  const fields = useFields(key as `x_${string}`);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { record: r, object: o } = q.data;
  return (
    <>
      <HsRecord
        back={{ to: `/app/x/${o.key}`, label: o.labelPlural }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={r.name} title={false} />
            </span>
            <h1 className="hs-name">{r.name}</h1>
            <span className="hs-line">{[`${o.label} #${r.number}`, r.ownerName, formatDate(r.createdAt)].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={
          (can('contacts.delete') || can('projects.delete')) && (
            <MoreActions
              label={labels.common.more}
              items={[
                {
                  label: t.deleteRecord,
                  onClick: async () => {
                    if (!(await confirm({ title: t.deleteTitle(r.name), body: labels.common.cannotUndo, action: t.deleteRecord, danger: true }))) return;
                    try {
                      await api(`/api/custom-records/${r.id}`, { method: 'DELETE' });
                      navigate(`/app/x/${o.key}`);
                    } catch (e) {
                      setError(e as Error);
                    }
                  },
                },
              ]}
            />
          )
        }
        about={
          <HsCard title={t.linkedTo}>
            <dl className="details hs-props">
              {o.links.map((k) => (
                <div key={k}>
                  <dt>{t.linkNames[k]}</dt>
                  <dd>{idOf(r, k) ? <Link to={`${linkPath[k]}${idOf(r, k)}`}>{nameOf(r, k)}</Link> : '—'}</dd>
                </div>
              ))}
            </dl>
          </HsCard>
        }
        tabs={[{ key: 'details', label: t.details }]}
        active="details"
        onTab={() => undefined}
        main={
          <div className="stack">
            <ErrorNotice error={error} />
            {fields.length === 0 ? <Panel title={t.details}><p className="muted">{t.addFieldsHint}</p></Panel> : <CustomFieldsCard object={o.key} custom={r.custom} endpoint={`/api/custom-records/${r.id}`} canEdit={canEdit(can)} queryKey={queryKey} />}
          </div>
        }
        right={<LinkedRecords object={o.key} id={r.id} />}
      />
      {confirmUi}
    </>
  );
}

/** Records whose link field points to this one, a card for each field (Salesforce's related lists). */
function LinkedRecords({ object, id }: { object: string; id: string }) {
  const fields = useAllFields().data?.fields ?? [];
  const q = useQuery({ queryKey: ['linked-records', object, id], enabled: fields.some((f) => f.type === 'link' && f.linkObject === object), queryFn: () => api<{ linked: Array<{ field: { id: string; label: string; object: FieldObject }; total: number; records: Array<{ id: string; title: string; to: string }> }> }>(`/api/custom-fields/linked/${object}/${id}`) });
  const own = useCustomObjects().data?.objects ?? [];
  return (
    <>
      {(q.data?.linked ?? []).map(({ field, total, records }) => (
        <HsCard key={field.id} title={t.linkedFrom(own.find((o) => o.key === field.object)?.labelPlural ?? t.objectsPlural[field.object] ?? field.object, field.label)} count={total}>
          <ul className="tool-list">
            {records.map((r) => (
              <li key={r.id} className="tool-row">
                <span className="tool-main">
                  <Link to={r.to} className="strong">{r.title}</Link>
                </span>
              </li>
            ))}
          </ul>
          {total > records.length && <p className="muted">{t.linkedMore(total - records.length)}</p>}
        </HsCard>
      ))}
    </>
  );
}

/** On a project, contact, deal or lead: a card per custom object that links to it, with its records and Add. */
export function RelatedCustomRecords({ kind, id, label }: { kind: Kind; id: string; label: string }) {
  const { can } = useSession();
  const objects = useCustomObjects().data?.objects ?? [];
  const linked = objects.filter((o) => o.links.includes(kind));
  const navigate = useNavigate();
  const [adding, setAdding] = useState<CustomObject | null>(null);
  const q = useQuery({ queryKey: ['custom-related', kind, id], enabled: linked.length > 0, queryFn: () => api<{ related: Array<{ object: CustomObject; records: CustomRecord[] }> }>(`/api/custom-objects/related/${kind}/${id}`) });
  return (
    <>
      <LinkedRecords object={kind} id={id} />
      {(q.data?.related ?? []).map(({ object, records }) => (
        <HsCard key={object.id} title={object.labelPlural} count={records.length} empty={t.noRecords(object.labelPlural)} action={canEdit(can) ? <HsAdd label={object.label} onClick={() => setAdding(object)} /> : undefined}>
          {records.length > 0 && (
            <ul className="tool-list">
              {records.map((r) => (
                <li key={r.id} className="tool-row">
                  <span className="tool-main">
                    <Link to={`/app/x/${object.key}/${r.id}`} className="strong">
                      {r.name}
                    </Link>
                    <span className="muted">{formatDate(r.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </HsCard>
      ))}
      {adding && <RecordPanel object={adding} preset={{ [kind]: { id, label } }} onClose={() => setAdding(null)} onSaved={(rid) => navigate(`/app/x/${adding.key}/${rid}`)} />}
    </>
  );
}

