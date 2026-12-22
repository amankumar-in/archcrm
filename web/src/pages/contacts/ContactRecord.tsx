import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DropdownItemCheckbox, DropdownItemCheckboxGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { ConsentCard, StoppedNotice } from '../../components/Consent';
import { HsCard, HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { LayoutCards } from '../../components/LayoutCards';
import Lozenge from '../../components/Lozenge';
import { MapsLink } from '../../components/MapsLink';
import { MessageComposer } from '../../components/MessageComposer';
import { MoreActions } from '../../components/Record';
import { PropertyHistoryPanel } from '../../components/RecordHistory';
import { toast } from '../../components/Toast';
import { Upcoming } from '../../components/Upcoming';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { contactNumber, contactStatus, lifecycleAppearance, useContactTypes, type Contact } from '../../lib/contacts';
import { dealNumber } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions } from '../../lib/leads';
import { useNewQuote } from '../../lib/quotations';
import { useRecent } from '../../lib/recent';
import { useVisitOptions } from '../../lib/visits';
import { useSession } from '../../session/SessionProvider';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, CommentIcon, CopyIcon, DeviceMobileIcon, EmailIcon, FileIcon, LocationIcon, PhoneIcon } from '../../ui/icons';
import { useFirmTypes } from '../auth/fields';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { RecordDocuments } from '../documents/DocumentsPages';
import { useCreateInvoice } from '../invoices/InvoicePages';
import { LeadCreatePanel } from '../leads/LeadForm';
import { isLogKind, LogActivity, type LogKind } from '../leads/LeadParts';
import { PortalLinkCard } from '../portal/PortalLinkCard';
import { CommissionCard } from '../purchase/Commissions';
import { BookVisit } from '../visits/BookVisit';
import { ClientStatement } from './ClientStatement';
import { ContactRelationsCard } from './ContactRelations';
import { ContactEditPanel, type ContactFieldId } from './ContactsPages';
import { MergeReview } from './Duplicates';
import { downloadPersonal, ErasePersonDialog } from './PersonalData';

const c = labels.contacts;
const r = labels.contactRecord;

interface LeadRow { id: string; number: number; name: string; status: string; createdAt: string }
interface Detail {
  contact: Contact;
  tags: Array<{ id: string; name: string; color: string }>;
  lifecycle: string;
  company: { id: string; name: string } | null;
  leads: LeadRow[];
  referred: LeadRow[];
  deals: Array<{ id: string; number: number; name: string; value: number | null; closedAt: string | null; stage: string; kind: 'open' | 'won' | 'lost' }>;
  projects: Array<{ id: string; number: number; name: string; status: string; siteAddress: string | null; contractValue: number | null }>;
  visits: Array<{ id: string; number: number; purpose: string; status: string; scheduledAt: string; address: string | null; assignedName: string | null }>;
  quotations: Array<{ id: string; number: number; version: number; title: string; status: string; total: number; sentAt: string | null }>;
  invoices: Array<{ id: string; number: string | null; kind: string; status: string; total: number; invoiceDate: string | null; dueDate: string | null }>;
  orders: Array<{ id: string; number: number; status: string; total: number; orderDate: string | null }>;
  warranties: Array<{ id: string; item: string; endsOn: string; projectId: string; projectName: string; openClaims: number }>;
  documents: Array<{ id: string }>;
  activity: Array<{ id: string; type: string; body: string; createdAt: string; on: 'lead' | 'deal' | 'contact'; recordId: string; authorName: string | null }>;
  money: { invoiced: number; received: number; due: number; contractValue: number; overdueInvoices: number; advanceUnused: number };
}
type Tab = 'overview' | 'sales' | 'projects' | 'visits' | 'quotes' | 'money' | 'orders' | 'warranties' | 'documents';

type Tone = 'success' | 'inprogress' | 'removed' | 'moved' | 'new' | 'default';
const visitTone: Record<string, Tone> = { completed: 'success', scheduled: 'inprogress', checked_in: 'inprogress' };
const doneTone: Record<string, Tone> = { accepted: 'success', invoiced: 'success', paid: 'success', closed: 'success', received: 'success', billed: 'success', sent: 'inprogress', viewed: 'inprogress', issued: 'inprogress', partly_paid: 'moved', partly_received: 'moved', declined: 'removed', expired: 'removed' };
const projectTone: Record<string, Tone> = { in_progress: 'inprogress', completed: 'success', on_hold: 'moved' };
const rupees = (n: number | null | undefined) => (n == null ? '' : `₹${Math.round(n).toLocaleString('en-IN')}`);
const pad = (p: string, n: number) => `${p}-${String(n).padStart(4, '0')}`;

/** One linked record: its name, what it is about, its status and amount. The whole row opens it. */
interface RowData { key: string; to: string; title: string; detail?: Array<string | null | undefined | false>; status?: string; tone?: Tone; amount?: string }
function Rows({ rows }: { rows: RowData[] }) {
  return (
    <ul className="go-list">
      {rows.map((x) => (
        <li key={x.key}>
          <Link className="go-row" to={x.to}>
            <span className="item-main">
              <span className="item-title">{x.title}</span>
              <span className="item-detail">{(x.detail ?? []).filter(Boolean).join(' · ')}</span>
            </span>
            {x.amount && <span className="go-amount">{x.amount}</span>}
            {x.status && <span className="go-status"><Lozenge appearance={x.tone ?? 'default'}>{x.status}</Lozenge></span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A tab's card: the records of one kind, with the button that adds one. */
function Section({ title, rows, empty, action }: { title: string; rows: RowData[]; empty: string; action?: ReactNode }) {
  return (
    <section className="card next-card">
      <div className="hstack">
        <h2 className="card-title fill">{title}</h2>
        {action}
      </div>
      {rows.length ? <Rows rows={rows} /> : <p className="muted">{empty}</p>}
    </section>
  );
}

function Copy({ text }: { text: string }) {
  return (
    <IconButton
      appearance="subtle"
      spacing="compact"
      icon={CopyIcon}
      label={`${labels.leadRecord.copy} ${text}`}
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        toast(labels.hsLead.copied);
      }}
    />
  );
}

/**
 * A person in Contacts. The header is what you do with them (call, message, e-mail, book a site visit, start a lead);
 * the overview says where their work stands, what is planned and what was said; each tab lists one kind of record with
 * the button to add one. Their details are edited in place.
 */
export function ContactRecord() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, role } = useSession();
  const [params, setParams] = useSearchParams();
  const logParam = params.get('log');
  const [log, setLog] = useState<LogKind>(isLogKind(logParam) ? logParam : 'note');
  const [message, setMessage] = useState<'whatsapp' | 'email' | 'sms' | null>(null);
  const [window_, setWindow] = useState<'visit' | 'lead' | 'archive' | 'merge' | 'history' | 'erase' | null>(null);
  const [editing, setEditing] = useState<ContactFieldId | null>(null);
  const [addingTask, setAddingTask] = useState(logParam === 'task');
  const [error, setError] = useState<Error | null>(null);
  const smsOn = Boolean(useFirmTypes().data?.smsEnabled);
  const leadOptions = useLeadOptions().data;
  const purposes = useVisitOptions().data?.purposes ?? [];
  const types = useContactTypes().data?.types ?? [];
  const newQuote = useNewQuote();
  const newInvoice = useCreateInvoice();
  const query = useQuery({ queryKey: ['contact', id], queryFn: () => api<Detail>(`/api/contacts/${id}`) });
  const allTags = useQuery({ queryKey: ['contact-tags'], queryFn: () => api<{ tags: Array<{ id: string; name: string; color: string }> }>('/api/contact-tags') });
  useRecent(query.data ? { to: `/app/contacts/${id}`, title: query.data.contact.name, sub: contactNumber(query.data.contact.number), path: '/app/contacts' } : null);
  const loaded = Boolean(query.data);
  useEffect(() => {
    if (!loaded || !logParam) return;
    requestAnimationFrame(() => document.getElementById('contact-log')?.scrollIntoView({ block: 'center' }));
    setParams((p) => { p.delete('log'); return p; }, { replace: true });
  }, [loaded, logParam, setParams]);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const d = query.data;
  const x = d.contact;
  const supplier = x.type === 'vendor' || x.type === 'contractor';
  const canEdit = can('contacts.edit');
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['contact', id] });
  };
  const setTags = async (ids: string[]) => {
    await api(`/api/contacts/${x.id}/tags`, { method: 'PUT', json: { tagIds: ids } });
    await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['contacts'] })]);
  };
  const tagIds = d.tags.map((t) => t.id);
  const status = contactStatus({ type: x.type, lifecycle: d.lifecycle }, types);
  // A tag that only repeats the status beside it is not shown twice.
  const tags = d.tags.filter((t) => t.name.toLowerCase() !== status?.toLowerCase());
  const run = (work: Promise<unknown>) => void work.catch((e: Error) => setError(e));

  const leadRow = (l: LeadRow): RowData => ({ key: l.id, to: `/app/leads/${l.id}`, title: `${labels.leadTop.leadWord} ${leadNumber(l.number)}`, detail: [l.name !== x.name && l.name, labels.leadTop.added(formatDate(l.createdAt))], status: labelOf(leadOptions?.statuses, l.status), tone: l.status === 'converted' ? 'success' : ['unqualified', 'not_now'].includes(l.status) ? 'default' : 'inprogress' });
  const dealRow = (dl: Detail['deals'][number]): RowData => ({ key: dl.id, to: `/app/pipeline/${dl.id}`, title: dl.name === x.name ? `${labels.deals.deal} ${dealNumber(dl.number)}` : dl.name, detail: [dl.name !== x.name && `${labels.deals.deal} ${dealNumber(dl.number)}`], amount: rupees(dl.value), status: dl.stage, tone: dl.kind === 'won' ? 'success' : dl.kind === 'lost' ? 'removed' : 'inprogress' });
  const projectRow = (p: Detail['projects'][number]): RowData => ({ key: p.id, to: `/app/projects/${p.id}`, title: p.name, detail: [`${labels.contactRecord.project} ${pad('P', p.number)}`, p.siteAddress], amount: rupees(p.contractValue), status: r.projectStatus[p.status] ?? p.status, tone: projectTone[p.status] });
  // What is open with them now: running projects, then open deals, then open leads.
  const current = [
    ...d.projects.filter((p) => !['completed', 'cancelled'].includes(p.status)).map(projectRow),
    ...d.deals.filter((dl) => dl.kind === 'open').map(dealRow),
    ...d.leads.filter((l) => !['converted', 'unqualified'].includes(l.status)).map(leadRow),
  ];
  const visitBtn = can('site_visits.create') && (
    <Button spacing="compact" onClick={() => setWindow('visit')}>{labels.visits.schedule}</Button>
  );
  const leadBtn = can('leads.create') && (
    <Button spacing="compact" onClick={() => setWindow('lead')}>{r.newLead}</Button>
  );

  const detail = (label: string, field: ContactFieldId, value: ReactNode, add?: string) =>
    value || (add && canEdit) ? (
      <>
        <dt>{label}</dt>
        <dd>{value || <button type="button" className="lk" onClick={() => setEditing(field)}>{add}</button>}</dd>
      </>
    ) : null;

  const allTabs: Array<{ key: Tab; label: string; count?: number; show: boolean }> = [
    { key: 'overview', label: r.overview, show: true },
    { key: 'sales', label: r.sales, count: d.leads.length + d.deals.length + d.referred.length, show: !supplier || d.leads.length + d.deals.length + d.referred.length > 0 },
    { key: 'projects', label: r.projects, count: d.projects.length, show: !supplier || d.projects.length > 0 },
    { key: 'orders', label: r.orders, count: d.orders.length, show: supplier || d.orders.length > 0 },
    { key: 'visits', label: r.visits, count: d.visits.length, show: can('site_visits.view') && (!supplier || d.visits.length > 0) },
    { key: 'quotes', label: r.quotes, count: d.quotations.length, show: can('quotations.view') && (!supplier || d.quotations.length > 0) },
    { key: 'money', label: r.money, count: d.invoices.length, show: can('invoices.view') && (!supplier || d.invoices.length > 0) },
    { key: 'documents', label: r.documents, count: d.documents.length, show: can('documents.view') },
    { key: 'warranties', label: r.warranties, count: d.warranties.length, show: d.warranties.length > 0 },
  ];
  const wanted = params.get('tab') as Tab | null;
  const tab: Tab = allTabs.some((t) => t.key === wanted && t.show) ? wanted! : 'overview';
  const openTab = (k: string) => setParams((p) => { if (k === 'overview') p.delete('tab'); else p.set('tab', k); return p; }, { replace: true });
  const m = d.money;
  const hasMoney = m.contractValue > 0 || m.invoiced > 0 || m.received > 0;

  return (
    <>
      {message && <MessageComposer channel={message} to={{ name: x.name, phone: x.phone, email: x.email }} logUrl={`/api/contacts/${x.id}/activities`} onClose={() => setMessage(null)} onSent={refresh} />}
      <HsRecord
        hub
        bare
        back={{ to: '/app/contacts', label: c.title }}
        highlight={
          <>
            <span className="hs-avatar"><Initials name={x.name} title={false} /></span>
            <h1 className="hs-name">{x.name}</h1>
            <span className="hs-tags">
              {status && <Lozenge appearance={lifecycleAppearance[d.lifecycle] ?? 'default'}>{status}</Lozenge>}
              {tags.map((t) => <span key={t.id} className={`tlabel tlabel-${t.color}`}>{t.name}</span>)}
              {canEdit && (allTags.data?.tags.length ?? 0) > 0 && (
                <DropdownMenu<HTMLButtonElement>
                  shouldRenderToParent
                  trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                    <button {...props} ref={triggerRef} type="button" className="ctag-add">
                      <AddIcon label="" size="small" color="currentColor" />
                      {r.addTag}
                    </button>
                  )}
                >
                  <DropdownItemCheckboxGroup id="contact-tags" title={r.tags}>
                    {(allTags.data?.tags ?? []).map((t) => (
                      <DropdownItemCheckbox key={t.id} id={t.id} isSelected={tagIds.includes(t.id)} onClick={() => run(setTags(tagIds.includes(t.id) ? tagIds.filter((k) => k !== t.id) : [...tagIds, t.id]))}>
                        {t.name}
                      </DropdownItemCheckbox>
                    ))}
                  </DropdownItemCheckboxGroup>
                </DropdownMenu>
              )}
            </span>
            <span className="hs-sub">
              {[contactNumber(x.number), d.company?.name ?? x.company, x.city].filter(Boolean).join(' · ')}
              {x.phone && <>{' · '}<span className="with-copy"><a className="lk" href={`tel:${x.phone}`}>{formatPhone(x.phone)}</a><Copy text={x.phone} /></span></>}
            </span>
          </>
        }
        buttons={[
          // Calling also readies the box below to write down how the call went.
          ...(x.phone ? [
            { key: 'call', label: labels.leads.call, icon: PhoneIcon, href: `tel:${x.phone}`, onClick: () => setLog('call') },
            { key: 'wa', label: labels.leads.whatsapp, icon: CommentIcon, onClick: () => setMessage('whatsapp') },
          ] : []),
          ...(x.email ? [{ key: 'email', label: labels.leadRecord.email, icon: EmailIcon, onClick: () => setMessage('email') }] : []),
          ...(smsOn && x.phone ? [{ key: 'sms', label: labels.messages.sms, icon: DeviceMobileIcon, onClick: () => setMessage('sms') }] : []),
          ...(!supplier && can('site_visits.create') ? [{ key: 'visit', label: labels.visits.schedule, icon: LocationIcon, onClick: () => setWindow('visit') }] : []),
        ]}
        primary={!supplier && can('leads.create') ? <Button appearance="primary" iconBefore={AddIcon} onClick={() => setWindow('lead')}>{r.newLead}</Button> : null}
        more={
          <MoreActions
            label={labels.invoices.more}
            items={[
              canEdit && { label: c.edit, onClick: () => setEditing('name') },
              supplier && can('costs.view') && { label: r.vendorPage, onClick: () => navigate(`/app/purchase/vendors/${x.id}`) },
              canEdit && { label: r.merge, onClick: () => setWindow('merge') },
              { label: labels.recordHistory.viewHistory, onClick: () => setWindow('history') },
              can('data.export') && { label: labels.privacy.download, onClick: () => run(downloadPersonal(x.id)) },
              can('contacts.delete') && { label: labels.common.archive, onClick: () => setWindow('archive') },
              role?.key === 'owner' && { label: labels.privacy.erase, onClick: () => setWindow('erase') },
            ]}
          />
        }
        tabs={allTabs.filter((t) => t.show)}
        active={tab}
        onTab={openTab}
        about={
          tab === 'overview' && (
            <LayoutCards
              object="contact"
              action={canEdit && <button type="button" className="lk" onClick={() => setEditing('name')}>{labels.common.edit}</button>}
              standard={{
                phone: detail(c.phone, 'phone', x.phone && formatPhone(x.phone), c.addPhone),
                altPhone: detail(c.altPhone, 'altPhone', x.altPhone && formatPhone(x.altPhone)),
                email: detail(c.email, 'email', x.email && <a className="lk" href={`mailto:${x.email}`}>{x.email}</a>, c.addEmail),
                company: detail(r.company, 'company', d.company?.name ?? x.company),
                city: detail(c.city, 'city', x.city),
                address: detail(c.address, 'address', x.address && <>{x.address} <MapsLink address={[x.address, x.city].filter(Boolean).join(', ')} /></>, c.addAddress),
                gstin: detail(c.gstin, 'gstin', x.gstin, supplier || x.company ? c.addGstin : undefined),
                owner: detail(c.owner, 'name', x.ownerName),
                since: detail(r.since, 'name', formatDate(x.createdAt)),
              }}
              extra={x.mergedNumbers?.length ? <><dt>{labels.duplicates.mergedIds}</dt><dd>{x.mergedNumbers.map(contactNumber).join(', ')}</dd></> : null}
              footer={x.notes && <p className="prewrap about-words">{x.notes}</p>}
              after={
                hasMoney && can('invoices.view') && (
                  <HsCard title={r.account} action={<button type="button" className="lk" onClick={() => openTab('money')}>{r.statement}</button>}>
                    <dl className="details hs-props">
                      {([
                        [r.contract, m.contractValue],
                        [r.invoiced, m.invoiced],
                        [r.received, m.received],
                        [r.advance, m.advanceUnused],
                      ] as Array<[string, number]>).filter(([, v]) => v > 0).map(([k, v]) => (
                        <div key={k}><dt>{k}</dt><dd>{rupees(v)}</dd></div>
                      ))}
                      <div>
                        <dt>{r.due}</dt>
                        <dd className={m.overdueInvoices > 0 ? 'text-danger' : undefined}>{`${rupees(m.due)}${m.overdueInvoices > 0 ? ` · ${r.overdue(m.overdueInvoices)}` : ''}`}</dd>
                      </div>
                    </dl>
                  </HsCard>
                )
              }
              custom={x.custom}
              endpoint={`/api/contacts/${x.id}`}
              canEdit={canEdit}
              queryKey={['contact', id]}
            />
          )
        }
        right={
          tab === 'overview' && (
            <>
              <ContactRelationsCard contactId={x.id} canEdit={canEdit} />
              <CommissionCard contactId={x.id} />
              <PortalLinkCard contactId={x.id} vendor={supplier} />
              <ConsentCard kind="contact" id={x.id} canEdit={canEdit} />
              <RelatedCustomRecords kind="contact" id={x.id} label={x.company ?? x.name} />
            </>
          )
        }
        main={
          <>
            <ErrorNotice error={error} />
            <StoppedNotice kind="contact" id={x.id} />
            {tab === 'overview' && (
              <>
                {current.length > 0 && <Section title={r.current} rows={current} empty="" />}
                <Upcoming contactId={x.id} name={x.name} adding={addingTask} onAdding={setAddingTask} />
                {canEdit && (
                  <div id="contact-log">
                    <LogActivity key={log} url={`/api/contacts/${x.id}/activities`} options={leadOptions} onSaved={refresh} initialKind={log} />
                  </div>
                )}
                <Timeline items={d.activity} />
              </>
            )}
            {tab === 'sales' && (
              <>
                <Section title={r.dealsTitle} rows={d.deals.map(dealRow)} empty={r.noDeals} />
                <Section title={r.leadsTitle} rows={d.leads.map(leadRow)} empty={r.noLeads} action={leadBtn} />
                {d.referred.length > 0 && <Section title={c.referred} rows={d.referred.map((l) => ({ ...leadRow(l), title: l.name, detail: [leadNumber(l.number)] }))} empty="" />}
              </>
            )}
            {tab === 'projects' && <Section title={r.projects} rows={d.projects.map(projectRow)} empty={r.noProjects} />}
            {tab === 'visits' && (
              <Section
                title={r.visits}
                action={visitBtn}
                empty={r.noVisits}
                rows={d.visits.map((v) => ({ key: v.id, to: `/app/site-visits/${v.id}`, title: purposes.find((p) => p.key === v.purpose)?.label ?? pad('SV', v.number), detail: [formatDateTime(v.scheduledAt), v.address, v.assignedName], status: labels.leadRecord.visitStatus[v.status] ?? v.status, tone: visitTone[v.status] }))}
              />
            )}
            {tab === 'quotes' && (
              <Section
                title={r.quotes}
                action={can('quotations.create') && <Button spacing="compact" onClick={() => run(newQuote({ contactId: x.id }))}>{labels.quotes.newQuote}</Button>}
                empty={r.noQuotes}
                rows={d.quotations.map((q) => ({ key: q.id, to: `/app/quotations/${q.id}`, title: `${pad('Q', q.number)}${q.version > 1 ? ` v${q.version}` : ''}`, detail: [q.title, q.sentAt && r.sentOn(formatDate(q.sentAt))], amount: rupees(q.total), status: labels.quotes.status[q.status] ?? q.status, tone: doneTone[q.status] }))}
              />
            )}
            {tab === 'money' && (
              <>
                <Section
                  title={labels.invoices.title}
                  action={can('invoices.create') && <Button spacing="compact" onClick={() => run(newInvoice({ kind: 'tax', contactId: x.id }))}>{labels.invoices.new}</Button>}
                  empty={r.noInvoices}
                  rows={d.invoices.map((i) => ({ key: i.id, to: `/app/invoices/${i.id}`, title: i.number ?? labels.top.draftInvoice, detail: [i.kind === 'retainer' ? labels.invoices.newRetainer : ((labels.invoices.kinds as Record<string, string>)[i.kind] ?? i.kind), i.invoiceDate && formatDate(i.invoiceDate), i.dueDate && !['paid', 'void', 'draft'].includes(i.status) && r.dueBy(formatDate(i.dueDate))], amount: rupees(i.total), status: labels.invoices.status[i.status] ?? i.status, tone: doneTone[i.status] }))}
                />
                <ClientStatement contactId={x.id} />
              </>
            )}
            {tab === 'orders' && (
              <Section
                title={r.orders}
                empty={r.noOrders}
                rows={d.orders.map((o) => ({ key: o.id, to: `/app/purchase/${o.id}`, title: pad('PO', o.number), detail: [o.orderDate && formatDate(o.orderDate)], amount: rupees(o.total), status: labels.purchase.status[o.status] ?? o.status, tone: doneTone[o.status] }))}
              />
            )}
            {tab === 'warranties' && (
              <Section title={r.warranties} empty="" rows={d.warranties.map((w) => ({ key: w.id, to: `/app/projects/${w.projectId}/warranty`, title: w.item, detail: [w.projectName, r.warrantyTo(formatDate(w.endsOn))], status: w.openClaims ? r.claims(w.openClaims) : undefined, tone: 'moved' }))} />
            )}
            {tab === 'documents' && (
              <section className="card next-card">
                <h2 className="card-title">{r.documents}</h2>
                <RecordDocuments contactId={x.id} clientName={x.name} />
              </section>
            )}
          </>
        }
      />
      {(editing || (params.get('edit') === '1' && canEdit)) && (
        <ContactEditPanel
          contact={x}
          focus={editing ?? 'name'}
          onClose={() => {
            setEditing(null);
            if (params.has('edit')) setParams((p) => { p.delete('edit'); return p; }, { replace: true });
          }}
        />
      )}
      {window_ === 'visit' && (
        <BookVisit
          target={{ contactId: x.id, name: x.name, ref: contactNumber(x.number), phone: formatPhone(x.phone), area: [x.address, x.city].filter(Boolean).join(', ') || undefined, works: [...d.projects.filter((p) => p.status !== 'cancelled').map((p) => ({ projectId: p.id, name: p.name, address: p.siteAddress })), ...d.deals.filter((dl) => dl.kind === 'open').map((dl) => ({ dealId: dl.id, name: `${labels.deals.deal} ${dealNumber(dl.number)}` })), ...d.leads.filter((l) => !['converted', 'unqualified'].includes(l.status)).map((l) => ({ leadId: l.id, name: `${labels.leadTop.leadWord} ${leadNumber(l.number)}` }))] }}
          onClose={() => setWindow(null)}
        />
      )}
      {window_ === 'lead' && <LeadCreatePanel person={x} onClose={() => setWindow(null)} />}
      <ModalTransition>
        {window_ === 'archive' && (
          <ModalDialog onClose={() => setWindow(null)} width="small">
            <ModalHeader><ModalTitle>{c.deleteTitle}</ModalTitle></ModalHeader>
            <ModalBody><p>{c.deleteBody}</p></ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setWindow(null)}>{labels.common.cancel}</Button>
              <Button
                appearance="primary"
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
        {window_ === 'history' && <PropertyHistoryPanel object="contacts" recordId={x.id} name={x.name} onClose={() => setWindow(null)} onRestored={() => void refresh()} />}
        {window_ === 'erase' && <ErasePersonDialog contactId={x.id} name={x.name} onClose={() => setWindow(null)} onDone={() => { setWindow(null); void refresh(); }} />}
        {window_ === 'merge' && <MergeReview firstId={x.id} onClose={() => setWindow(null)} onMerged={(kept) => { setWindow(null); if (kept !== x.id) navigate(`/app/contacts/${kept}`); else void refresh(); }} />}
      </ModalTransition>
    </>
  );
}

function Timeline({ items }: { items: Detail['activity'] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 15);
  return (
    <section className="card next-card">
      <h2 className="card-title">{r.activity}</h2>
      {items.length === 0 ? (
        <p className="muted">{r.noActivity}</p>
      ) : (
        <ol className="ltl">
          {shown.map((a) => (
            <li key={a.id} className={`ltl-item k-${a.type === 'call' ? 'call' : a.type === 'note' ? 'note' : 'system'}`}>
              <span className="ltl-when">{formatDateTime(a.createdAt)}</span>
              <span className="ltl-dot" aria-hidden="true">
                {a.type === 'call' ? <PhoneIcon label="" size="small" color="currentColor" /> : <FileIcon label="" size="small" color="currentColor" />}
              </span>
              <span className="ltl-main">
                <span className="ltl-body">{a.body}</span>
                <span className="ltl-who">
                  {a.authorName}
                  {a.on !== 'contact' && a.authorName ? ' · ' : ''}
                  {a.on !== 'contact' && <Link to={a.on === 'lead' ? `/app/leads/${a.recordId}` : `/app/pipeline/${a.recordId}`}>{a.on === 'lead' ? labels.leadTop.leadWord : labels.deals.deal}</Link>}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {!all && items.length > 15 && <div><Button spacing="compact" onClick={() => setAll(true)}>{r.showAll(items.length)}</Button></div>}
    </section>
  );
}
