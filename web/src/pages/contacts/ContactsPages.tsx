import { fieldColumns, useFields } from '../../lib/fields';
import { CustomFieldInputs } from '../../components/CustomFields';
import { BottomSheet, Fab, PhoneSearchBar, SheetChoices } from '../../components/Phone';
import AddIcon from '@atlaskit/icon/core/add';
import { useRecent } from '../../lib/recent';
import Button, { LinkButton, LinkIconButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import CommentIcon from '@atlaskit/icon/core/comment';
import EditIcon from '@atlaskit/icon/core/edit';
import NoteIcon from '@atlaskit/icon/core/page';
import PhoneIcon from '@atlaskit/icon/core/phone';
import OfficeBuildingIcon from '@atlaskit/icon/core/office-building';
import ShortcutIcon from '@atlaskit/icon/core/link-external';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { contactNumber, useContactTypes, type Contact, type ContactSummary } from '../../lib/contacts';
import { dealNumber, inrShort } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions, useMembers, whatsappUrl } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { Initials } from '../../components/Initials';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { CreatePanel } from '../../components/CreatePanel';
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
      ) : <PageHeader crumbs={[{ label: labels.sections.sales }]} title={c.title} description={list.data ? c.count(rows.length) : undefined} actions={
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
          {can('contacts.create') && <Fab label={c.add} onClick={() => navigate('/app/contacts/new')} />}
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
                      <Lozenge>{labelOf(types, x.type)}</Lozenge>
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
                    <Link to={`/app/contacts/${x.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{x.name}</Link>
                  </span>
                ),
              },
              {
                key: 'lifecycle',
                label: labels.contactRecord.lifecycle,
                value: (x) => labels.contactRecord.lifecycles[x.lifecycle ?? 'other'],
                filter: Object.values(labels.contactRecord.lifecycles).map((v) => ({ value: v, label: v })),
                render: (x) => <Lozenge appearance={x.lifecycle === 'client' ? 'success' : x.lifecycle === 'lost' ? 'removed' : x.lifecycle === 'prospect' ? 'inprogress' : x.lifecycle === 'enquiry' ? 'new' : x.lifecycle === 'vendor' ? 'moved' : 'default'}>{labels.contactRecord.lifecycles[x.lifecycle ?? 'other']}</Lozenge>,
              },
              {
                key: 'tags',
                label: labels.contactRecord.tagsCol,
                value: (x) => (x.tags ?? []).join(', '),
                filter: (tagList.data?.tags ?? []).map((t) => ({ value: t.name, label: t.name })),
                render: (x) => (x.tags?.length ? <span className="ctags">{x.tags.map((t) => <span key={t} className={`tlabel tlabel-${tagColour(t)}`}>{t}</span>)}</span> : '—'),
              },
              { key: 'type', label: c.type, hidden: true, value: (x) => labelOf(types, x.type), filter: types.map((ty) => ({ value: ty.label, label: ty.label })), render: (x) => <Lozenge>{labelOf(types, x.type)}</Lozenge> },
              {
                key: 'company',
                label: c.colCompany,
                value: (x) => x.company,
                render: (x) =>
                  x.company ? (
                    <span className="cell-company">
                      <span className="company-tile" aria-hidden="true">
                        <OfficeBuildingIcon label="" size="small" color="currentColor" />
                      </span>
                      {x.company}
                    </span>
                  ) : (
                    '—'
                  ),
              },
              { key: 'phone', label: c.colPhone, value: (x) => x.phone, render: (x) => (x.phone ? formatPhone(x.phone) : '—') },
              {
                key: 'email',
                label: c.colEmail,
                value: (x) => x.email,
                render: (x) =>
                  x.email ? (
                    <a className="cell-email" href={`mailto:${x.email}`} onClick={(e) => e.stopPropagation()}>
                      <span className="cell-clip">{x.email}</span>
                      <ShortcutIcon label="" size="small" color="currentColor" />
                    </a>
                  ) : (
                    '—'
                  ),
              },
              { key: 'city', label: c.colCity, value: (x) => x.city, filter: [...new Set(rows.map((r) => r.city).filter(Boolean))].map((v) => ({ value: v!, label: v! })), render: (x) => x.city ?? '—' },
              { key: 'owner', label: c.colOwner, value: (x) => x.ownerName, filter: members.map((m) => ({ value: m.name, label: m.name })), render: (x) => (x.ownerName ? <span className="cell-person"><Initials name={x.ownerName} small title={false} />{x.ownerName}</span> : '—') },
              { key: 'activity', label: c.colActivity, value: (x) => x.lastActivityAt ?? null, filter: 'date', render: (x) => (x.lastActivityAt ? formatDateTime(x.lastActivityAt) : '—') },
              { key: 'created', label: c.colCreated, value: (x) => x.createdAt, filter: 'date', render: (x) => formatDate(x.createdAt) },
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
                    { label: c.bulkOwner, choices: members.map((m) => ({ value: m.userId, label: m.name })), run: (list: ContactSummary[], v?: string) => bulkPatch(list, { ownerId: v }) },
                    { label: c.bulkType, choices: types.map((ty) => ({ value: ty.key, label: ty.label })), run: (list: ContactSummary[], v?: string) => bulkPatch(list, { type: v }) },
                  ]
                : []),
              ...(can('tasks.create') ? [{ label: labels.bulkTasks.action, run: () => undefined, dialog: (list: ContactSummary[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => ({ contactId: x.id }))} noun={labels.bulkTasks.contacts} onClose={done} /> }] : []),
              ...(can('contacts.delete') ? [{ label: labels.common.archive, confirm: c.bulkArchiveTitle, run: (list: ContactSummary[]) => bulkDelete(list) }] : []),
            ]}
            search={{ value: search, onChange: setSearch, placeholder: c.search }}
            views={[
              { key: 'mine', label: c.viewMine, state: { filters: [{ col: 'owner', op: 'in', value: user?.name ?? '' }] } },
              { key: 'unassigned', label: c.viewUnassigned, state: { filters: [{ col: 'owner', op: 'empty', value: '' }] } },
              { key: 'clients', label: c.viewClients, state: { filters: [{ col: 'lifecycle', op: 'in', value: `${labels.contactRecord.lifecycles.client}|${labels.contactRecord.lifecycles.past_client}` }] } },
              { key: 'vendors', label: labels.contactRecord.lifecycles.vendor!, state: { filters: [{ col: 'lifecycle', op: 'in', value: labels.contactRecord.lifecycles.vendor! }] } },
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

export function ContactFormPage() {
  const { id } = useParams();
  const existing = useQuery({ queryKey: ['contact', id], queryFn: () => api<{ contact: Contact }>(`/api/contacts/${id}`), enabled: Boolean(id) });
  if (id && existing.isPending) return <Loading />;
  if (id && !existing.data) return <ErrorNotice error={existing.error} />;
  return <ContactForm key={id ?? 'new'} existing={existing.data?.contact} />;
}

/** Quick create for a contact in the shared create panel, as leads are created. */
export function ContactCreatePanel({ onClose }: { onClose: () => void }) {
  return (
    <CreatePanel title={c.newTitle} onClose={onClose}>
      {(round, another) => <ContactForm key={round} panel={{ onClose, onAnother: another }} />}
    </CreatePanel>
  );
}

function ContactForm({ existing, panel }: { existing?: Contact; panel?: { onClose: () => void; onAnother: () => void } }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const types = useContactTypes().data?.types ?? [];
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [d, setD] = useState<Draft>(() => toDraft(existing, user?.id));
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [customError, setCustomError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof Draft) => (v: string | null) => setD((s) => ({ ...s, [k]: v ?? '' }));

  const save = async (allowDuplicate = false, another = false) => {
    if (!d.name.trim()) return setErrors({ name: 'Enter a name.' });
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
        ? await api<{ contact: Contact }>(`/api/contacts/${existing.id}`, { method: 'PATCH', json: body })
        : await api<{ contact: Contact }>('/api/contacts', { method: 'POST', json: { ...body, custom } });
      await queryClient.invalidateQueries({ queryKey: ['contacts'] });
      await queryClient.invalidateQueries({ queryKey: ['contact', res.contact.id] });
      if (panel) {
        toast(c.created(res.contact.name), { kind: 'success', actions: [{ label: c.viewContact, run: () => navigate(`/app/contacts/${res.contact.id}`) }] });
        if (another) panel.onAnother();
        else panel.onClose();
        return;
      }
      navigate(`/app/contacts/${res.contact.id}`, { replace: true });
    } catch (e) {
      setSaving(false);
      if (e instanceof ApiError && e.code === 'duplicate') return setDuplicate(e.message);
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      setCustomError(e instanceof ApiError ? e.message : null);
      setError(e as Error);
    }
  };

  const showCommission = d.type === 'channel_partner' || d.type === 'referrer';
  return (
    <>
      {!panel && (
        <PageHeader
          crumbs={[{ label: existing ? existing.name : c.title, to: existing ? `/app/contacts/${existing.id}` : '/app/contacts' }]} title={existing ? c.edit : c.newTitle} />
      )}
      <form className={panel ? 'stack create-form' : 'stack'} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <ErrorNotice error={error} />
        {duplicate && (
          <SectionMessage appearance="warning" actions={[<SectionMessageAction key="s" onClick={() => void save(true)}>{c.duplicateHint}</SectionMessageAction>]}>
            <p>{duplicate}</p>
          </SectionMessage>
        )}
        <Panel>
          <div className="form-grid">
            <SelectField id="c-type" label={c.type} required options={types} value={d.type} onChange={(v) => set('type')(v ?? 'client')} />
            <TextField id="c-name" label={c.name} required value={d.name} onChange={set('name')} error={errors.name} />
            <TextField id="c-company" label={c.company} value={d.company} onChange={set('company')} error={errors.company} />
            <TextField id="c-phone" label={c.phone} type="tel" inputMode="tel" value={d.phone} onChange={set('phone')} error={errors.phone} />
            <TextField id="c-alt" label={c.altPhone} type="tel" inputMode="tel" value={d.altPhone} onChange={set('altPhone')} error={errors.altPhone} />
            <TextField id="c-email" label={c.email} type="email" inputMode="email" value={d.email} onChange={set('email')} error={errors.email} />
            <TextField id="c-city" label={c.city} value={d.city} onChange={set('city')} error={errors.city} />
            <SelectField id="c-state" label={c.state} options={states} value={d.state || null} onChange={set('state')} clearable />
            <TextField id="c-gstin" label={c.gstin} value={d.gstin} onChange={set('gstin')} error={errors.gstin} hint={c.gstinHint} />
            {showCommission && <TextField id="c-commission" label={c.commission} inputMode="decimal" value={d.commissionPercent} onChange={set('commissionPercent')} error={errors.commissionPercent} hint={c.commissionHint} />}
            <SelectField id="c-owner" label={c.owner} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={d.ownerId || null} onChange={set('ownerId')} clearable />
          </div>
          <TextAreaField id="c-address" label={c.address} value={d.address} onChange={set('address')} error={errors.address} />
          <TextAreaField id="c-notes" label={c.notes} value={d.notes} onChange={set('notes')} error={errors.notes} />
          {!existing && <CustomFieldInputs object="contact" value={custom} onChange={setCustom} error={customError} />}
        </Panel>
        {panel ? (
          <div className="form-actions create-panel-foot">
            <Button type="submit" appearance="primary" isLoading={saving}>{labels.leads.create}</Button>
            <Button onClick={() => void save(false, true)} isDisabled={saving}>{labels.leads.createAnother}</Button>
            <Button appearance="subtle" onClick={panel.onClose}>{labels.common.cancel}</Button>
          </div>
        ) : (
          <div className="form-actions form-actions-sticky">
            <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
            <Button appearance="subtle" onClick={() => navigate(-1)}>{labels.common.cancel}</Button>
          </div>
        )}
      </form>
    </>
  );
}

interface ContactDetailResponse {
  contact: Contact;
  leads: Array<{ id: string; number: number; name: string; status: string }>;
  referred: Array<{ id: string; number: number; name: string; status: string }>;
  deals: Array<{ id: string; number: number; name: string; value: number | null; closedAt: string | null }>;
}

export function ContactDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const types = useContactTypes().data?.types ?? [];
  const leadOptions = useLeadOptions().data;
  const states = useFirmTypes().data?.states ?? [];
  const [confirmDelete, setConfirmDelete] = useState(false);
  const query = useQuery({ queryKey: ['contact', id], queryFn: () => api<ContactDetailResponse>(`/api/contacts/${id}`) });
  useRecent(query.data ? { to: `/app/contacts/${id}`, title: query.data.contact.name, sub: contactNumber(query.data.contact.number), path: '/app/contacts' } : null);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { contact: x, leads, referred, deals } = query.data;
  const list = (items: Array<{ id: string; label: string; href: string; meta?: string }>) =>
    items.length ? (
      <ul className="followups">
        {items.map((i) => (
          <li key={i.id} className="followup">
            <Link to={i.href} className="followup-main">
              <span className="followup-name">{i.label}</span>
              {i.meta && <span className="followup-when">{i.meta}</span>}
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <p className="muted">{c.noneYet}</p>
    );

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.sections.sales }, { label: c.title, to: '/app/contacts' }]}
        title={
          <span className="title-with-tag">
            {x.name}
            <Lozenge>{labelOf(types, x.type)}</Lozenge>
          </span>
        }
        description={[contactNumber(x.number), x.company, x.city].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
            {x.phone && <LinkButton href={`tel:${x.phone}`}>{`${labels.leads.call} ${formatPhone(x.phone)}`}</LinkButton>}
            {x.phone && (
              <LinkButton href={whatsappUrl(x.phone)} target="_blank">
                {labels.leads.whatsapp}
              </LinkButton>
            )}
            {can('contacts.edit') && <Button onClick={() => navigate(`/app/contacts/${x.id}/edit`)}>{labels.common.edit}</Button>}
            <MoreActions label={labels.invoices.more} items={[can('contacts.delete') && { label: labels.common.archive, onClick: () => setConfirmDelete(true) }]} />
          </span>
        }
      />
      <div className="record-grid">
        <div className="stack-sm">
          <Panel title={labels.leads.sectionContact}>
            <dl className="details">
              {[
                [c.phone, x.phone ? formatPhone(x.phone) : ''],
                [c.altPhone, x.altPhone ? formatPhone(x.altPhone) : ''],
                [c.email, x.email ?? ''],
                [c.city, x.city ?? ''],
                [c.state, states.find((s) => s.key === x.state)?.label ?? ''],
                [c.address, x.address ?? ''],
                [c.gstin, x.gstin ?? ''],
                [c.commission, x.commissionPercent != null ? `${x.commissionPercent}%` : ''],
                [c.owner, x.ownerName ?? ''],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="details-row">
                    <dt>{k}</dt>
                    <dd className="prewrap-inline">{v}</dd>
                  </div>
                ))}
            </dl>
            {x.notes && <p className="prewrap">{x.notes}</p>}
          </Panel>
        </div>
        <aside className="stack-sm">
          <Panel title={c.deals}>{list(deals.map((dl) => ({ id: dl.id, label: dl.name, href: `/app/pipeline/${dl.id}`, meta: `${dealNumber(dl.number)} · ${inrShort(dl.value)}` })))}</Panel>
          <Panel title={c.leads}>{list(leads.map((l) => ({ id: l.id, label: l.name, href: `/app/leads/${l.id}`, meta: `${leadNumber(l.number)} · ${labelOf(leadOptions?.statuses, l.status)}` })))}</Panel>
          {(x.type === 'channel_partner' || x.type === 'referrer' || referred.length > 0) && (
            <Panel title={c.referred}>{list(referred.map((l) => ({ id: l.id, label: l.name, href: `/app/leads/${l.id}`, meta: `${leadNumber(l.number)} · ${labelOf(leadOptions?.statuses, l.status)}` })))}</Panel>
          )}
        </aside>
      </div>
      <ModalTransition>
        {confirmDelete && (
          <ModalDialog onClose={() => setConfirmDelete(false)} width="small">
            <ModalHeader><ModalTitle appearance="danger">{c.deleteTitle}</ModalTitle></ModalHeader>
            <ModalBody><p>{c.deleteBody}</p></ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
              <Button
                appearance="danger"
                onClick={async () => {
                  await api(`/api/contacts/${x.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['contacts'] });
                  navigate('/app/contacts', { replace: true });
                }}
              >
                {labels.common.archive}
              </Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
    </>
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
