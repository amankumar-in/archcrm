import { fieldColumns, useFields } from '../../lib/fields';
import { CustomFieldInputs } from '../../components/CustomFields';
import { BottomSheet, Fab, PhoneSearchBar, SheetChoices } from '../../components/Phone';
import { AddIcon, ChevronDownIcon } from '../../ui/icons';
import Button, { LinkIconButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import { CommentIcon } from '../../ui/icons';
import { EditIcon } from '../../ui/icons';
import { PageIcon as NoteIcon } from '../../ui/icons';
import { PhoneIcon } from '../../ui/icons';
import { LinkExternalIcon as ShortcutIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { contactStatus, lifecycleAppearance, useContactTypes, type Contact, type ContactSummary } from '../../lib/contacts';
import { dealNumber, inrShort } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useMembers, whatsappUrl } from '../../lib/leads';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { Initials } from '../../components/Initials';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { toast } from '../../components/Toast';
import { MoreActions } from '../../components/Record';
import { ImportWizard } from '../../components/ImportWizard';
import { SwipeRow } from '../../components/SwipeRow';
import { RestoreRecordsPanel } from '../../components/RecordHistory';
import { DataTable } from '../../components/DataTable';
import { useIsMobile } from '../../shell/use-is-mobile';

const c = labels.contacts;

export function ContactsList() {
  const navigate = useNavigate();
  const { can, user } = useSession();
  const [params, setParams] = useSearchParams();
  const types = useContactTypes().data?.types ?? [];
  const type = params.get('type') ?? '';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [q, setQ] = useState(search);
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (type) query.set('type', type);
  query.set('pageSize', '1000');
  const list = useQuery({ queryKey: ['contacts', query.toString()], queryFn: () => api<{ contacts: ContactSummary[] }>(`/api/contacts?${query}`), placeholderData: keepPreviousData });
  const typeOptions = [{ label: c.allTypes, value: '' }, ...types.map((t) => ({ label: t.label, value: t.key }))];
  const rows = list.data?.contacts ?? [];
  const isMobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const [importing, setImporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const customFields = useFields('contact');
  const tagList = useQuery({ queryKey: ['contact-tags'], queryFn: () => api<{ tags: Array<{ id: string; name: string; color: string }> }>('/api/contact-tags') });
  const tagColour = (name: string) => tagList.data?.tags.find((t) => t.name === name)?.color ?? 'gray';
  const queryClient = useQueryClient();
  const bulkPatch = async (list: ContactSummary[], json: Record<string, unknown>) => {
    for (const x of list) await api(`/api/contacts/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['contacts'] });
  };
  const bulkDelete = async (list: ContactSummary[]) => {
    for (const x of list) await api(`/api/contacts/${x.id}`, { method: 'DELETE' });
    await queryClient.invalidateQueries({ queryKey: ['contacts'] });
  };

  return (
    <>
      {isMobile ? (
        <div className="ph-titlebar">
          <h1 className="ph-title">{c.title}</h1>
          <span className="muted">{list.data ? c.count(rows.length) : ''}</span>
        </div>
      ) : <PageHeader crumbs={[{ label: labels.sections.sales }]} title={c.title} actions={
          <span className="quick-actions">
            {can('contacts.create') && can('data.import') && <Button onClick={() => setImporting(true)}>{labels.bulkTasks.importBtn}</Button>}
            {can('contacts.create') && <Button appearance="primary" iconBefore={AddIcon} onClick={() => setParams((p) => { p.set('create', '1'); return p; })}>{c.add}</Button>}
            {/* HubSpot's ⋮ next to the create button holds Manage duplicates (LDC-004), as on Leads. */}
            <MoreActions label={labels.invoices.more} items={[{ label: labels.duplicates.title, onClick: () => navigate('/app/contacts/duplicates') }, can('contacts.delete') && { label: labels.recordHistory.restoreDeleted, onClick: () => setRestoring(true) }]} />
          </span>
        } />}
      {params.get('create') === '1' && <ContactCreatePanel onClose={() => setParams((p) => { p.delete('create'); return p; }, { replace: true })} />}
      {restoring && <RestoreRecordsPanel object="contacts" onClose={() => setRestoring(false)} />}
      {importing && <ImportWizard object="contacts" options={{ sources: [], types }} onClose={() => setImporting(false)} />}
      <div className="list-panel">
      {isMobile && (
        <>
          {/* HubSpot app list: saved views as chips, one search with a filter sheet, the count and sort line. */}
          <div className="ph-chips ph-scopes" role="tablist" aria-label={c.type}>
            {typeOptions.map((o) => (
              <button
                key={o.value || 'all'}
                type="button"
                role="tab"
                aria-selected={type === o.value}
                className={type === o.value ? 'ph-choice is-on' : 'ph-choice'}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  if (o.value) next.set('type', o.value);
                  else next.delete('type');
                  setParams(next, { replace: true });
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <PhoneSearchBar value={search} onChange={setSearch} placeholder={c.search} filterCount={type ? 1 : 0} onFilter={() => setSheet(true)} />
          <BottomSheet open={sheet} title={labels.phone.filters} onClose={() => setSheet(false)} onClear={() => setParams(new URLSearchParams(), { replace: true })}>
            <SheetChoices
              title={c.type}
              options={types.map((t) => ({ value: t.key, label: t.label }))}
              value={type ? [type] : []}
              onChange={(v) => {
                const next = new URLSearchParams(params);
                if (v[0]) next.set('type', v[0]);
                else next.delete('type');
                setParams(next, { replace: true });
              }}
            />
          </BottomSheet>
          {can('contacts.create') && <Fab label={c.add} onClick={() => setParams((p) => { p.set('create', '1'); return p; })} />}
        </>
      )}
      <ErrorNotice error={list.error} />
      {list.isPending && !list.data ? (
        <Loading />
      ) : isMobile && rows.length === 0 ? (
        <EmptyState header={q || type ? c.noMatch : c.empty} description={q || type ? labels.leads.noMatchBody : c.emptyBody} />
      ) : (
        isMobile ? (
          <ul className="card-list">
            {rows.map((x) => (
              <SwipeRow
                key={x.id}
                className="lead-card-item"
                actions={[
                  ...(x.phone ? [{ key: 'call', label: labels.leads.call, icon: PhoneIcon, href: `tel:${x.phone}`, tone: 'success' as const }, { key: 'wa', label: labels.leads.whatsapp, icon: CommentIcon, href: whatsappUrl(x.phone), external: true, tone: 'success' as const }] : []),
                  ...(can('contacts.edit') ? [{ key: 'log', label: labels.swipe.logCall, icon: EditIcon, onClick: () => navigate(`/app/contacts/${x.id}?log=call`), tone: 'brand' as const }, { key: 'note', label: labels.swipe.note, icon: NoteIcon, onClick: () => navigate(`/app/contacts/${x.id}?log=note`), tone: 'neutral' as const }] : []),
                ]}
              >
                <Link to={`/app/contacts/${x.id}`} className="lead-card has-avatar">
                  <Initials name={x.name} title={false} />
                  <span className="lead-card-body">
                    <span className="lead-card-top">
                      <span className="lead-card-name">{x.name}</span>
                      <Lozenge appearance={lifecycleAppearance[x.lifecycle ?? 'other'] ?? 'default'}>{contactStatus(x, types)}</Lozenge>
                    </span>
                    <span className="lead-card-sub">{[x.company, x.phone ? formatPhone(x.phone) : null, x.city].filter(Boolean).join(' · ')}</span>
                  </span>
                </Link>
                {x.phone && (
                  <span className="lead-card-actions">
                    <LinkIconButton href={`tel:${x.phone}`} icon={PhoneIcon} label={`${labels.leads.call} ${x.name}`} appearance="subtle" />
                    <LinkIconButton href={whatsappUrl(x.phone)} target="_blank" icon={CommentIcon} label={`${labels.leads.whatsapp} ${x.name}`} appearance="subtle" />
                  </span>
                )}
              </SwipeRow>
            ))}
          </ul>
        ) : (
          <DataTable
            id="contacts"
            noun={c.count}
            empty={<EmptyState header={q || type ? c.noMatch : c.empty} description={q || type ? labels.leads.noMatchBody : c.emptyBody} />}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => `/app/contacts/${x.id}`}
            exportName="contacts"
            columns={[
              {
                key: 'name',
                label: c.colName,
                fixed: true,
                value: (x) => x.name,
                render: (x) => (
                  <span className="cell-person">
                    <Initials name={x.name} small title={false} />
                    <span className="cell-two">
                      <Link to={`/app/contacts/${x.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{x.name}</Link>
                      {x.company && <span className="t-detail">{x.company}</span>}
                    </span>
                  </span>
                ),
              },
              {
                key: 'lifecycle',
                label: labels.contactRecord.lifecycle,
                value: (x) => labels.contactRecord.lifecycles[x.lifecycle ?? 'other'],
                filter: Object.values(labels.contactRecord.lifecycles).map((v) => ({ value: v, label: v })),
                render: (x) => <Lozenge appearance={lifecycleAppearance[x.lifecycle ?? 'other'] ?? 'default'}>{contactStatus(x, types)}</Lozenge>,
              },
              {
                key: 'tags',
                label: labels.contactRecord.tagsCol,
                secondary: true,
                value: (x) => (x.tags ?? []).join(', '),
                filter: (tagList.data?.tags ?? []).map((t) => ({ value: t.name, label: t.name })),
                render: (x) => (x.tags?.length ? <span className="ctags">{x.tags.map((t) => <span key={t} className={`tlabel tlabel-${tagColour(t)}`}>{t}</span>)}</span> : ''),
              },
              { key: 'type', label: c.type, hidden: true, value: (x) => labelOf(types, x.type), filter: types.map((ty) => ({ value: ty.label, label: ty.label })), render: (x) => <Lozenge>{labelOf(types, x.type)}</Lozenge> },
              { key: 'company', label: c.colCompany, hidden: true, value: (x) => x.company, render: (x) => x.company ?? '' },
              { key: 'phone', label: c.colPhone, value: (x) => x.phone, render: (x) => (x.phone ? formatPhone(x.phone) : '') },
              {
                key: 'email',
                label: c.colEmail,
                secondary: true,
                value: (x) => x.email,
                render: (x) =>
                  x.email ? (
                    <a className="cell-email" href={`mailto:${x.email}`} onClick={(e) => e.stopPropagation()}>
                      <span className="cell-clip">{x.email}</span>
                      <ShortcutIcon label="" size="small" color="currentColor" />
                    </a>
                  ) : null,
              },
              { key: 'city', label: c.colCity, value: (x) => x.city, filter: [...new Set(rows.map((r) => r.city).filter(Boolean))].map((v) => ({ value: v!, label: v! })), render: (x) => x.city ?? '' },
              { key: 'owner', label: c.colOwner, value: (x) => x.ownerName, filter: 'people', render: (x) => (x.ownerName ? <span className="cell-person"><Initials name={x.ownerName} small title={false} />{x.ownerName}</span> : '') },
              { key: 'activity', label: c.colActivity, value: (x) => x.lastActivityAt ?? null, filter: 'date', render: (x) => (x.lastActivityAt ? formatDateTime(x.lastActivityAt) : '') },
              { key: 'created', label: c.colCreated, hidden: true, value: (x) => x.createdAt, filter: 'date', render: (x) => formatDate(x.createdAt) },
              // The firm's own fields as optional columns (Settings > Fields).
              ...fieldColumns(customFields, members),
            ]}
            rowActions={(x) =>
              x.phone ? (
                <span className="quick-actions">
                  <LinkIconButton spacing="compact" href={`tel:${x.phone}`} icon={PhoneIcon} label={`${labels.leads.call} ${x.name}`} appearance="subtle" />
                  <LinkIconButton spacing="compact" href={whatsappUrl(x.phone)} target="_blank" icon={CommentIcon} label={`${labels.leads.whatsapp} ${x.name}`} appearance="subtle" />
                </span>
              ) : null
            }
            bulk={[
              ...(can('contacts.edit')
                ? [
                    { label: c.bulkOwner, people: true, run: (list: ContactSummary[], v?: string) => bulkPatch(list, { ownerId: v }) },
                    { label: c.bulkType, choices: types.map((ty) => ({ value: ty.key, label: ty.label })), run: (list: ContactSummary[], v?: string) => bulkPatch(list, { type: v }) },
                  ]
                : []),
              ...(can('tasks.create') ? [{ label: labels.bulkTasks.action, run: () => undefined, dialog: (list: ContactSummary[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => ({ contactId: x.id }))} noun={labels.bulkTasks.contacts} onClose={done} /> }] : []),
              ...(can('campaigns.create') ? [{ label: labels.campaigns.bulk, run: (list: ContactSummary[]) => void navigate('/app/campaigns/new', { state: { audience: { who: 'contacts', contactIds: list.map((x) => x.id) } } }) }] : []),
              ...(can('contacts.delete') ? [{ label: labels.common.archive, confirm: c.bulkArchiveTitle, run: (list: ContactSummary[]) => bulkDelete(list) }] : []),
            ]}
            search={{ value: search, onChange: setSearch, placeholder: c.search }}
            views={[
              { key: 'mine', label: c.viewMine, state: { filters: [{ col: 'owner', op: 'in', value: user?.name ?? '' }] } },
              { key: 'unassigned', label: c.viewUnassigned, state: { filters: [{ col: 'owner', op: 'empty', value: '' }] } },
              { key: 'clients', label: c.viewClients, state: { filters: [{ col: 'lifecycle', op: 'in', value: `${labels.contactRecord.lifecycles.client}|${labels.contactRecord.lifecycles.past_client}` }] } },
              { key: 'vendors', label: c.viewVendors, state: { filters: [{ col: 'lifecycle', op: 'in', value: labels.contactRecord.lifecycles.vendor! }] } },
              { key: 'lost', label: labels.contactRecord.lifecycles.lost!, state: { filters: [{ col: 'lifecycle', op: 'in', value: labels.contactRecord.lifecycles.lost! }] } },
            ]}
            quick={['owner', 'lifecycle', 'tags', 'city', 'activity']}
            expand={(x) => <ContactLinks contact={x} />}
          />
        )
      )}
      </div>
    </>
  );
}

type Draft = Record<'type' | 'name' | 'company' | 'phone' | 'altPhone' | 'email' | 'city' | 'address' | 'state' | 'gstin' | 'commissionPercent' | 'notes' | 'ownerId', string>;
const toDraft = (x?: Contact, userId?: string): Draft => ({
  type: x?.type ?? 'client',
  name: x?.name ?? '',
  company: x?.company ?? '',
  phone: x?.phone ?? '',
  altPhone: x?.altPhone ?? '',
  email: x?.email ?? '',
  city: x?.city ?? '',
  address: x?.address ?? '',
  state: x?.state ?? '',
  gstin: x?.gstin ?? '',
  commissionPercent: x?.commissionPercent != null ? String(x.commissionPercent) : '',
  notes: x?.notes ?? '',
  ownerId: x ? (x.ownerId ?? '') : (userId ?? ''),
});

/** The field to start on when the window is opened from an empty line of the details ("Add email"). */
export type ContactFieldId = 'name' | 'company' | 'phone' | 'altPhone' | 'email' | 'address' | 'city' | 'gstin' | 'notes';

/** Quick create for a contact in the shared create window, as leads are created. */
export function ContactCreatePanel({ onClose }: { onClose: () => void }) {
  return (
    <CreatePanel title={c.newTitle} onClose={onClose}>
      {(round, another) => <ContactForm key={round} onClose={onClose} onAnother={another} />}
    </CreatePanel>
  );
}

/** Edit a contact in the same window, over the page it was opened from. */
export function ContactEditPanel({ contact, focus, onClose }: { contact: Contact; focus?: ContactFieldId; onClose: () => void }) {
  return (
    <CreatePanel title={c.edit} onClose={onClose}>
      {() => <ContactForm existing={contact} focus={focus} onClose={onClose} />}
    </CreatePanel>
  );
}

function ContactForm({ existing, focus = 'name', onClose, onAnother }: { existing?: Contact; focus?: ContactFieldId; onClose: () => void; onAnother?: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const types = useContactTypes().data?.types ?? [];
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const [d, setD] = useState<Draft>(() => toDraft(existing, user?.id));
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [customError, setCustomError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [duplicate, setDuplicate] = useState<{ message: string; id?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const markDirty = useMarkDirty();
  const set = (k: keyof Draft) => (v: string | null) => {
    markDirty(true);
    setD((s) => ({ ...s, [k]: v ?? '' }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };

  const save = async (allowDuplicate = false, another = false) => {
    if (!d.name.trim()) return setErrors({ name: c.nameMissing });
    setSaving(true);
    setError(null);
    setErrors({});
    const body = {
      ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim() === '' ? null : v])),
      type: d.type,
      commissionPercent: d.commissionPercent ? Number(d.commissionPercent) : null,
      ...(existing ? {} : { allowDuplicate }),
    };
    try {
      const res = existing
        ? await api<{ contact: Contact }>(`/api/contacts/${existing.id}`, { method: 'PATCH', quiet: true, json: body })
        : await api<{ contact: Contact }>('/api/contacts', { method: 'POST', quiet: true, json: { ...body, custom } });
      markDirty(false);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['contacts'] }), queryClient.invalidateQueries({ queryKey: ['contact', res.contact.id] })]);
      if (existing) {
        toast(c.saved, { kind: 'success' });
        return onClose();
      }
      toast(c.created(res.contact.name), { kind: 'success', actions: another ? [{ label: c.viewContact, run: () => navigate(`/app/contacts/${res.contact.id}`) }] : undefined });
      if (another && onAnother) return onAnother();
      navigate(`/app/contacts/${res.contact.id}`);
    } catch (e) {
      setSaving(false);
      if (e instanceof ApiError && e.code === 'duplicate') return setDuplicate({ message: e.message, id: (e.body as { duplicate?: { id: string } }).duplicate?.id });
      if (e instanceof ApiError && e.fields.length) return setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      setCustomError(e instanceof ApiError ? e.message : null);
      setError(e as Error);
    }
  };

  const showCommission = d.type === 'channel_partner' || d.type === 'referrer';
  // The rest is folded on a new contact; on an existing one it opens when it holds something or was asked for.
  const billing = Boolean(errors.gstin || errors.address || errors.state || focus === 'gstin' || focus === 'address' || (existing && (d.address || d.gstin || d.state)));
  const more = Boolean(errors.altPhone || errors.notes || focus === 'altPhone' || focus === 'notes' || (existing && (d.altPhone || d.notes)));
  return (
    <form className="create-form" noValidate onSubmit={(e) => { e.preventDefault(); void save(Boolean(duplicate)); }}>
      <ErrorNotice error={error} />
      <div className="g2 create-row">
        <TextField id="c-name" label={c.name} required value={d.name} onChange={set('name')} error={errors.name} autoFocus={focus === 'name'} />
        <TextField id="c-company" label={c.company} value={d.company} onChange={set('company')} error={errors.company} autoFocus={focus === 'company'} />
      </div>
      <div className="g2 create-row">
        <TextField id="c-phone" label={c.phone} type="tel" inputMode="tel" value={d.phone} onChange={set('phone')} error={errors.phone} autoFocus={focus === 'phone'} />
        <TextField id="c-email" label={c.email} type="email" inputMode="email" value={d.email} onChange={set('email')} error={errors.email} autoFocus={focus === 'email'} />
      </div>
      {duplicate && (
        <SectionMessage
          appearance="warning"
          actions={[
            ...(duplicate.id ? [<SectionMessageAction key="o" onClick={() => { onClose(); navigate(`/app/contacts/${duplicate.id}`); }}>{c.openExisting}</SectionMessageAction>] : []),
            <SectionMessageAction key="s" onClick={() => void save(true)}>{c.duplicateHint}</SectionMessageAction>,
          ]}
        >
          <p>{duplicate.message}</p>
        </SectionMessage>
      )}
      <div className="g2 create-row">
        <SelectField id="c-type" label={c.type} required options={types} value={d.type} onChange={(v) => set('type')(v ?? 'client')} />
        <TextField id="c-city" label={c.city} value={d.city} onChange={set('city')} error={errors.city} autoFocus={focus === 'city'} />
      </div>
      {showCommission && (
        <div className="g2 create-row">
          <TextField id="c-commission" label={c.commission} inputMode="decimal" value={d.commissionPercent} onChange={set('commissionPercent')} error={errors.commissionPercent} />
        </div>
      )}
      {!existing && <CustomFieldInputs object="contact" value={custom} onChange={(v) => { markDirty(true); setCustom(v); }} error={customError} />}
      <div className="folds">
        <details className="fold" open={billing || undefined}>
          <summary><span className="fold-title">{c.foldBilling}</span><span className="t-detail fill">{[c.address, c.state, c.gstin].join(' · ')}</span><ChevronDownIcon label="" size="small" /></summary>
          <div className="vstack">
            <TextAreaField id="c-address" label={c.address} rows={2} value={d.address} onChange={set('address')} error={errors.address} autoFocus={focus === 'address'} />
            <div className="g2 create-row">
              <SelectField id="c-state" label={c.state} options={states} value={d.state || null} onChange={set('state')} clearable />
              <TextField id="c-gstin" label={c.gstin} value={d.gstin} onChange={set('gstin')} error={errors.gstin} hint={c.gstinHint} autoFocus={focus === 'gstin'} />
            </div>
          </div>
        </details>
        <details className="fold" open={more || undefined}>
          <summary><span className="fold-title">{c.foldMore}</span><span className="t-detail fill">{[c.altPhone, c.owner, c.notes].join(' · ')}</span><ChevronDownIcon label="" size="small" /></summary>
          <div className="vstack">
            <div className="g2 create-row">
              <TextField id="c-alt" label={c.altPhone} type="tel" inputMode="tel" value={d.altPhone} onChange={set('altPhone')} error={errors.altPhone} autoFocus={focus === 'altPhone'} />
              <PersonField id="c-owner" label={c.owner} value={d.ownerId || null} onChange={set('ownerId')} clearable />
            </div>
            <TextAreaField id="c-notes" label={c.notes} rows={3} value={d.notes} onChange={set('notes')} error={errors.notes} autoFocus={focus === 'notes'} />
          </div>
        </details>
      </div>
      <div className="create-foot">
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        {onAnother && <Button onClick={() => void save(false, true)} isDisabled={saving}>{labels.leads.createAnother}</Button>}
        <Button type="submit" appearance="primary" isLoading={saving}>{existing ? labels.common.save : c.createBtn}</Button>
      </div>
    </form>
  );
}

/** The expand arrow on a contact row: the leads, deals and projects it is linked to (HubSpot's associations). */
function ContactLinks({ contact }: { contact: ContactSummary }) {
  const q = useQuery({
    queryKey: ['contact', contact.id],
    queryFn: () => api<{ leads: Array<{ id: string; number: number; name: string; status: string }>; deals: Array<{ id: string; number: number; name: string; value: number | null }> }>(`/api/contacts/${contact.id}`),
  });
  if (q.isPending) return <span className="muted">{labels.common.loading}</span>;
  const leads = q.data?.leads ?? [];
  const deals = q.data?.deals ?? [];
  if (!leads.length && !deals.length) return <span className="muted">{c.noLinks}</span>;
  return (
    <div className="assoc">
      {leads.length > 0 && (
        <section>
          <h4>{c.linkedLeads(leads.length)}</h4>
          <ul>
            {leads.map((l) => (
              <li key={l.id}>
                <Link to={`/app/leads/${l.id}`}>{`${leadNumber(l.number)} ${l.name}`}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {deals.length > 0 && (
        <section>
          <h4>{c.linkedDeals(deals.length)}</h4>
          <ul>
            {deals.map((d) => (
              <li key={d.id}>
                <Link to={`/app/pipeline/${d.id}`}>{`${dealNumber(d.number)} ${d.name}`}</Link>
                {d.value ? <span className="muted">{` · ${inrShort(d.value)}`}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
