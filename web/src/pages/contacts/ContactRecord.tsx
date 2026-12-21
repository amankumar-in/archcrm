import Button from '@atlaskit/button/new';
import { DropdownItemCheckbox, DropdownItemCheckboxGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import CommentIcon from '@atlaskit/icon/core/comment';
import EditIcon from '@atlaskit/icon/core/edit';
import FileIcon from '@atlaskit/icon/core/file';
import PhoneIcon from '@atlaskit/icon/core/phone';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { Initials } from '../../components/Initials';
import Lozenge from '../../components/Lozenge';
import { MoreActions } from '../../components/Record';
import { HsAdd, HsCard, HsRecord } from '../../components/HsRecord';
import EmailIcon from '@atlaskit/icon/core/email';
import CopyIcon from '@atlaskit/icon/core/copy';
import { IconButton } from '@atlaskit/button/new';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { contactNumber, type Contact } from '../../lib/contacts';
import { dealNumber, inrShort } from '../../lib/deals';
import { formatDate, formatDateTime, formatPhone, labelOf, leadNumber, useLeadOptions, whatsappUrl } from '../../lib/leads';
import { useRecent } from '../../lib/recent';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { RecordCard } from '../leads/LeadParts';

const c = labels.contacts;
const r = labels.contactRecord;

type Row = Record<string, unknown> & { id: string };
interface Detail {
  contact: Contact & { ownerName?: string | null; notes?: string | null; gstin?: string | null; address?: string | null; altPhone?: string | null };
  tags: Array<{ id: string; name: string; color: string }>;
  lifecycle: string;
  company: { id: string; name: string } | null;
  leads: Array<{ id: string; number: number; name: string; status: string; createdAt: string }>;
  referred: Array<{ id: string; number: number; name: string; status: string }>;
  deals: Array<{ id: string; number: number; name: string; value: number | null; closedAt: string | null }>;
  projects: Row[];
  visits: Row[];
  quotations: Row[];
  invoices: Row[];
  orders: Row[];
  documents: Row[];
  activity: Array<{ id: string; type: string; body: string; createdAt: string; on: 'lead' | 'deal'; recordId: string; authorName: string | null }>;
  money: { invoiced: number; received: number; due: number; contractValue: number };
}
type Tab = 'overview' | 'sales' | 'projects' | 'visits' | 'quotes' | 'money' | 'orders' | 'documents' | 'activity';

const lifeTone: Record<string, 'success' | 'inprogress' | 'removed' | 'moved' | 'new' | 'default'> = { client: 'success', past_client: 'default', prospect: 'moved', enquiry: 'inprogress', lost: 'removed', vendor: 'default', other: 'default' };
const rupees = (n: unknown) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

function Table({ head, rows }: { head: string[]; rows: Array<{ key: string; to: string; cells: ReactNode[] }> }) {
  const navigate = useNavigate();
  if (!rows.length) return <p className="muted">{c.noneYet}</p>;
  return (
    <div className="table-wrap">
      <table className="dtable">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="is-clickable" onClick={() => navigate(row.to)}>
              {row.cells.map((cell, i) => (
                <td key={i}>{i === 0 ? <Link to={row.to} onClick={(e) => e.stopPropagation()}>{cell}</Link> : cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The contact as the one record of everything the firm has done with this person (HubSpot's record with
 * associations): lifecycle worked out from linked records, relationship tags, money summary and every lead, deal,
 * project, visit, quotation, invoice, purchase order and file, with one merged timeline.
 */
function CopyBtn({ text }: { text: string }) {
  return (
    <IconButton
      appearance="subtle"
      spacing="compact"
      icon={CopyIcon}
      label={labels.hsLead.copied}
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        toast(labels.hsLead.copied);
      }}
    />
  );
}

export function ContactRecord() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const leadOptions = useLeadOptions().data;
  const [tab, setTab] = useState<Tab>('overview');
  const [archiving, setArchiving] = useState(false);
  const [merging, setMerging] = useState(false);
  const query = useQuery({ queryKey: ['contact', id], queryFn: () => api<Detail>(`/api/contacts/${id}`) });
  const allTags = useQuery({ queryKey: ['contact-tags'], queryFn: () => api<{ tags: Array<{ id: string; name: string; color: string }> }>('/api/contact-tags') });
  useRecent(query.data ? { to: `/app/contacts/${id}`, title: query.data.contact.name, sub: contactNumber(query.data.contact.number), path: '/app/contacts' } : null);
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const d = query.data;
  const x = d.contact;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contact', id] });
  const setTags = async (ids: string[]) => {
    await api(`/api/contacts/${x.id}/tags`, { method: 'PUT', json: { tagIds: ids } });
    await refresh();
    await queryClient.invalidateQueries({ queryKey: ['contacts'] });
  };
  const tagIds = d.tags.map((t) => t.id);
  const openDeals = d.deals.filter((dl) => !dl.closedAt).length;

  const assoc = (title: string, count: number, items: Array<{ key: string; to: string; text: string; sub?: string }>, add?: { label: string; to: string }) => (
    <HsCard title={title} count={count} empty={r.noneLinked} action={add ? <HsAdd label={labels.hsLead.add} onClick={() => navigate(add.to)} /> : undefined}>
      <ul className="hs-assoc-list">
        {items.slice(0, 5).map((it) => (
          <li key={it.key}>
            <Link to={it.to}>{it.text}</Link>
            {it.sub && <span className="muted">{it.sub}</span>}
          </li>
        ))}
      </ul>
      {items.length > 5 && <span className="muted">{r.andMore(items.length - 5)}</span>}
    </HsCard>
  );

  return (
    <>
      <HsRecord
        back={{ to: '/app/contacts', label: c.title }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={x.name} title={false} />
            </span>
            <h1 className="hs-name">{x.name}</h1>
            <span className="hs-tags">
              <Lozenge appearance={lifeTone[d.lifecycle] ?? 'default'}>{r.lifecycles[d.lifecycle] ?? d.lifecycle}</Lozenge>
            </span>
            <span className="hs-sub">{[contactNumber(x.number), d.company?.name ?? x.company, x.city].filter(Boolean).join(' · ')}</span>
            {x.phone && (
              <span className="hs-line">
                <a href={`tel:${x.phone}`}>{formatPhone(x.phone)}</a>
                <CopyBtn text={x.phone} />
              </span>
            )}
            {x.email && (
              <span className="hs-line">
                <a href={`mailto:${x.email}`}>{x.email}</a>
                <CopyBtn text={x.email} />
              </span>
            )}
            <span className="ctags">
              {d.tags.map((t) => (
                <span key={t.id} className={`tlabel tlabel-${t.color}`}>
                  {t.name}
                </span>
              ))}
              {can('contacts.edit') && (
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
                      <DropdownItemCheckbox key={t.id} id={t.id} isSelected={tagIds.includes(t.id)} onClick={() => void setTags(tagIds.includes(t.id) ? tagIds.filter((k) => k !== t.id) : [...tagIds, t.id])}>
                        {t.name}
                      </DropdownItemCheckbox>
                    ))}
                  </DropdownItemCheckboxGroup>
                </DropdownMenu>
              )}
            </span>
          </>
        }
        buttons={[
          { key: 'call', label: labels.leads.call, icon: PhoneIcon, href: x.phone ? `tel:${x.phone}` : undefined, disabled: !x.phone },
          { key: 'wa', label: labels.leads.whatsapp, icon: CommentIcon, href: x.phone ? whatsappUrl(x.phone) : undefined, external: true, disabled: !x.phone },
          { key: 'email', label: labels.leadRecord.email, icon: EmailIcon, href: x.email ? `mailto:${x.email}` : undefined, disabled: !x.email },
          ...(can('leads.create') ? [{ key: 'lead', label: r.newLead, icon: AddIcon, onClick: () => navigate(`/app/leads/new?name=${encodeURIComponent(x.name)}&phone=${encodeURIComponent(x.phone ?? '')}`) }] : []),
          ...(can('contacts.edit') ? [{ key: 'edit', label: labels.common.edit, icon: EditIcon, onClick: () => navigate(`/app/contacts/${x.id}/edit`) }] : []),
        ]}
        more={
          <MoreActions
            label={labels.invoices.more}
            items={[can('contacts.edit') && { label: r.merge, onClick: () => setMerging(true) }, can('contacts.delete') && { label: labels.common.archive, onClick: () => setArchiving(true) }]}
          />
        }
        about={
          <>
            <HsCard title={r.details}>
              <dl className="details hs-props">
                {(
                  [
                    [c.phone, x.phone ? formatPhone(x.phone) : ''],
                    [c.altPhone, x.altPhone ? formatPhone(x.altPhone) : ''],
                    [c.email, x.email ?? ''],
                    [r.company, d.company?.name ?? x.company ?? ''],
                    [c.city, x.city ?? ''],
                    [c.address, x.address ?? ''],
                    [c.gstin, x.gstin ?? ''],
                    [c.owner, x.ownerName ?? ''],
                    [r.since, formatDate(x.createdAt)],
                  ] as Array<[string, string]>
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v || <span className="muted">—</span>}</dd>
                  </div>
                ))}
              </dl>
              {x.notes && <p className="prewrap">{x.notes}</p>}
            </HsCard>
            <HsCard title={r.money}>
              <dl className="details hs-props">
                {(
                  [
                    [r.contract, inrShort(d.money.contractValue)],
                    [r.invoiced, inrShort(d.money.invoiced)],
                    [r.received, inrShort(d.money.received)],
                    [r.due, inrShort(d.money.due)],
                    [r.openDeals, String(openDeals)],
                  ] as Array<[string, string]>
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd className={k === r.due && d.money.due > 0 ? 'text-danger' : undefined}>{v}</dd>
                  </div>
                ))}
              </dl>
            </HsCard>
          </>
        }
        tabs={[
          { key: 'overview', label: r.activity, count: d.activity.length },
          { key: 'sales', label: r.sales, count: d.leads.length + d.deals.length },
          { key: 'projects', label: r.projects, count: d.projects.length },
          { key: 'visits', label: r.visits, count: d.visits.length },
          { key: 'quotes', label: r.quotes, count: d.quotations.length },
          { key: 'money', label: r.money, count: d.invoices.length },
          { key: 'orders', label: r.orders, count: d.orders.length },
          { key: 'documents', label: r.documents, count: d.documents.length },
        ]}
        active={tab === 'activity' ? 'overview' : tab}
        onTab={(k) => setTab(k as Tab)}
        main={
          <>
            {(tab === 'overview' || tab === 'activity') && <Timeline items={d.activity} />}
      {tab === 'sales' && (
        <RecordCard title={r.sales}>
          <Table head={[r.record, labels.leads.status, r.value]} rows={[...d.deals.map((dl) => ({ key: dl.id, to: `/app/pipeline/${dl.id}`, cells: [`${dealNumber(dl.number)} ${dl.name}`, dl.closedAt ? r.closed : r.open, inrShort(dl.value)] })), ...d.leads.map((l) => ({ key: l.id, to: `/app/leads/${l.id}`, cells: [`${leadNumber(l.number)} ${l.name}`, labelOf(leadOptions?.statuses, l.status), formatDate(l.createdAt)] })), ...d.referred.map((l) => ({ key: `ref${l.id}`, to: `/app/leads/${l.id}`, cells: [`${leadNumber(l.number)} ${l.name}`, r.referredLead, labelOf(leadOptions?.statuses, l.status)] }))]} />
        </RecordCard>
      )}
      {tab === 'projects' && (
        <RecordCard title={r.projects}>
          <Table head={[r.record, labels.leads.status, r.contract]} rows={d.projects.map((p) => ({ key: p.id, to: `/app/projects/${p.id}`, cells: [String(p.name), r.projectStatus[String(p.status)] ?? String(p.status), p.contractValue ? rupees(p.contractValue) : '—'] }))} />
        </RecordCard>
      )}
      {tab === 'visits' && (
        <RecordCard title={r.visits}>
          <Table head={[r.record, r.date, labels.leads.status]} rows={d.visits.map((v) => ({ key: v.id, to: `/app/site-visits/${v.id}`, cells: [`SV-${String(v.number).padStart(4, '0')}`, formatDateTime(String(v.scheduledAt)), labels.leadRecord.visitStatus[String(v.status)] ?? String(v.status)] }))} />
        </RecordCard>
      )}
      {tab === 'quotes' && (
        <RecordCard title={r.quotes}>
          <Table head={[r.record, labels.leads.status, r.value]} rows={d.quotations.map((q) => ({ key: q.id, to: `/app/quotations/${q.id}`, cells: [`Q-${String(q.number).padStart(4, '0')}${Number(q.version) > 1 ? ` v${q.version}` : ''} ${q.title}`, String(q.status), rupees(q.total)] }))} />
        </RecordCard>
      )}
      {tab === 'money' && (
        <RecordCard title={r.money}>
          <Table head={[r.record, labels.leads.status, r.value, r.dueOn]} rows={d.invoices.map((i) => ({ key: i.id, to: `/app/invoices/${i.id}`, cells: [String(i.number ?? labels.top.draftInvoice), String(i.status), rupees(i.total), i.dueDate ? formatDate(String(i.dueDate)) : '—'] }))} />
        </RecordCard>
      )}
      {tab === 'orders' && (
        <RecordCard title={r.orders}>
          <Table head={[r.record, labels.leads.status, r.value]} rows={d.orders.map((o) => ({ key: o.id, to: `/app/purchase/${o.id}`, cells: [`PO-${String(o.number).padStart(4, '0')}`, String(o.status), rupees(o.total)] }))} />
        </RecordCard>
      )}
      {tab === 'documents' && (
        <RecordCard title={r.documents}>
          <Table head={[r.record, r.category, r.date]} rows={d.documents.map((doc) => ({ key: doc.id, to: `/app/documents/${doc.id}`, cells: [String(doc.title), String(doc.category), formatDate(String(doc.updatedAt))] }))} />
        </RecordCard>
      )}
          </>
        }
        right={
          <>
            {d.company && assoc(r.company, 1, [{ key: d.company.id, to: `/app/contacts/${d.company.id}`, text: d.company.name }])}
            {assoc(r.leadsTitle, d.leads.length, d.leads.map((l) => ({ key: l.id, to: `/app/leads/${l.id}`, text: `${leadNumber(l.number)} ${l.name}`, sub: labelOf(leadOptions?.statuses, l.status) })), can('leads.create') ? { label: r.newLead, to: `/app/leads/new?name=${encodeURIComponent(x.name)}&phone=${encodeURIComponent(x.phone ?? '')}` } : undefined)}
            {assoc(r.dealsTitle, d.deals.length, d.deals.map((dl) => ({ key: dl.id, to: `/app/pipeline/${dl.id}`, text: `${dealNumber(dl.number)} ${dl.name}`, sub: [inrShort(dl.value), dl.closedAt ? r.closed : r.open].join(' · ') })))}
            {assoc(r.projects, d.projects.length, d.projects.map((p) => ({ key: p.id, to: `/app/projects/${p.id}`, text: String(p.name), sub: r.projectStatus[String(p.status)] ?? String(p.status) })))}
            {assoc(r.visits, d.visits.length, d.visits.map((v) => ({ key: v.id, to: `/app/site-visits/${v.id}`, text: `SV-${String(v.number).padStart(4, '0')}`, sub: formatDateTime(String(v.scheduledAt)) })))}
            {assoc(r.quotes, d.quotations.length, d.quotations.map((q) => ({ key: q.id, to: `/app/quotations/${q.id}`, text: `Q-${String(q.number).padStart(4, '0')} ${q.title}`, sub: rupees(q.total) })))}
            {assoc(r.documents, d.documents.length, d.documents.map((doc) => ({ key: doc.id, to: `/app/documents/${doc.id}`, text: String(doc.title), sub: formatDate(String(doc.updatedAt)) })))}
          </>
        }
      />
      <ModalTransition>
        {archiving && (
          <ModalDialog onClose={() => setArchiving(false)} width="small">
            <ModalHeader>
              <ModalTitle>{c.deleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{c.deleteBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setArchiving(false)}>
                {labels.common.cancel}
              </Button>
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
        {merging && <MergeModal keep={x} onClose={() => setMerging(false)} onDone={refresh} />}
      </ModalTransition>
    </>
  );
}

function Timeline({ items }: { items: Detail['activity'] }) {
  return (
    <RecordCard title={r.activity}>
      {items.length === 0 ? (
        <p className="muted">{r.noActivity}</p>
      ) : (
        <ol className="ltl">
          {items.map((a) => (
            <li key={a.id} className={`ltl-item k-${a.type === 'call' ? 'call' : a.type === 'note' ? 'note' : 'system'}`}>
              <span className="ltl-when">{formatDateTime(a.createdAt)}</span>
              <span className="ltl-dot" aria-hidden="true">
                {a.type === 'call' ? <PhoneIcon label="" size="small" color="currentColor" /> : <FileIcon label="" size="small" color="currentColor" />}
              </span>
              <span className="ltl-main">
                <span className="ltl-body">{a.body}</span>
                <span className="ltl-who">
                  <Link to={a.on === 'lead' ? `/app/leads/${a.recordId}` : `/app/pipeline/${a.recordId}`}>{a.on === 'lead' ? r.onLead : r.onDeal}</Link>
                  {a.authorName ? ` · ${a.authorName}` : ''}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </RecordCard>
  );
}

/** Merge another contact into this one (HubSpot's merge): pick by name or phone; its links move here. */
function MergeModal({ keep, onClose, onDone }: { keep: Contact; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [term, setTerm] = useState('');
  const [picked, setPicked] = useState<{ id: string; name: string; number: number } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const found = useQuery({
    queryKey: ['contacts', 'merge', term],
    enabled: term.trim().length >= 2,
    queryFn: () => api<{ contacts: Array<{ id: string; name: string; number: number; phone: string | null }> }>(`/api/contacts?pageSize=8&q=${encodeURIComponent(term.trim())}`),
  });
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{r.mergeTitle(keep.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack-sm">
          <p className="muted">{r.mergeBody}</p>
          <ErrorNotice error={error} />
          <Textfield autoFocus aria-label={r.mergeSearch} placeholder={r.mergeSearch} value={term} onChange={(e) => setTerm(e.currentTarget.value)} />
          <ul className="merge-list">
            {(found.data?.contacts ?? [])
              .filter((o) => o.id !== keep.id)
              .map((o) => (
                <li key={o.id}>
                  <button type="button" className={picked?.id === o.id ? 'merge-pick is-on' : 'merge-pick'} onClick={() => setPicked(o)}>
                    <Initials name={o.name} small title={false} />
                    <span>{`${contactNumber(o.number)} ${o.name}`}</span>
                    <span className="muted">{o.phone ? formatPhone(o.phone) : ''}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isDisabled={!picked}
          onClick={async () => {
            try {
              await api(`/api/contacts/${keep.id}/merge`, { method: 'POST', json: { otherId: picked!.id } });
              toast(r.merged);
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {r.merge}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Contacts that look like the same person, with Merge (HubSpot's Manage duplicates). */
export function ContactDuplicates() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['contacts', 'duplicates'], queryFn: () => api<{ pairs: Array<{ aId: string; aName: string; aNumber: number; bId: string; bName: string; bNumber: number; reason: string }> }>('/api/contacts/duplicates') });
  if (q.isPending) return <Loading />;
  const pairs = q.data?.pairs ?? [];
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.sales }, { label: c.title, to: '/app/contacts' }]} title={r.duplicates} description={r.duplicatesIntro} />
      <section className="rcard">
        {pairs.length === 0 ? (
          <p className="muted">{r.noDuplicates}</p>
        ) : (
          <ul className="dup-list">
            {pairs.map((p) => (
              <li key={`${p.aId}${p.bId}`}>
                <Link to={`/app/contacts/${p.aId}`}>{`${contactNumber(p.aNumber)} ${p.aName}`}</Link>
                <span className="muted">{r.sameAs(p.reason === 'phone' ? r.byPhone : r.byEmail)}</span>
                <Link to={`/app/contacts/${p.bId}`}>{`${contactNumber(p.bNumber)} ${p.bName}`}</Link>
                <Button
                  spacing="compact"
                  onClick={async () => {
                    await api(`/api/contacts/${p.aId}/merge`, { method: 'POST', json: { otherId: p.bId } });
                    toast(r.merged);
                    await queryClient.invalidateQueries({ queryKey: ['contacts'] });
                  }}
                >
                  {r.mergeInto(contactNumber(p.aNumber))}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
