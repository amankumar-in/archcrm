import { createPortal } from 'react-dom';
import { IconButton } from '@atlaskit/button/new';
import CrossIcon from '@atlaskit/icon/core/cross';
import { toast } from '../../components/Toast';
import Button from '@atlaskit/button/new';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { HelperMessage, Label } from '@atlaskit/form';
import { AsyncSelect } from '@atlaskit/select';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { fromLocalInput, leadNumber, toLocalInput, useLeadOptions, useMembers, type Duplicate, type Lead } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const l = labels.leads;

interface Draft {
  name: string;
  phone: string;
  altPhone: string;
  email: string;
  city: string;
  locality: string;
  source: string;
  sourceDetail: string;
  service: string | null;
  propertyType: string | null;
  propertyStatus: string | null;
  configuration: string | null;
  carpetArea: string;
  budget: string | null;
  possessionDate: string;
  status: string;
  unqualifiedReason: string | null;
  priority: string;
  ownerId: string | null;
  nextFollowUpAt: string;
  requirements: string;
  referredById: string | null;
  referredByLabel: string | null;
}

const fromLead = (lead?: Lead, userId?: string, city?: string | null): Draft => ({
  name: lead?.name ?? '',
  phone: lead?.phone ?? '',
  altPhone: lead?.altPhone ?? '',
  email: lead?.email ?? '',
  city: lead?.city ?? city ?? '',
  locality: lead?.locality ?? '',
  source: lead?.source ?? '',
  sourceDetail: lead?.sourceDetail ?? '',
  service: lead?.service ?? null,
  propertyType: lead?.propertyType ?? null,
  propertyStatus: lead?.propertyStatus ?? null,
  configuration: lead?.configuration ?? null,
  carpetArea: lead?.carpetArea ? String(lead.carpetArea) : '',
  budget: lead?.budget ?? null,
  possessionDate: lead?.possessionDate ?? '',
  status: lead?.status ?? 'new',
  unqualifiedReason: lead?.unqualifiedReason ?? null,
  priority: lead?.priority ?? 'warm',
  ownerId: lead ? lead.ownerId : (userId ?? null),
  nextFollowUpAt: toLocalInput(lead?.nextFollowUpAt ?? null),
  requirements: lead?.requirements ?? '',
  referredById: lead?.referredById ?? null,
  referredByLabel: null,
});

const toBody = (d: Draft) => ({
  name: d.name,
  phone: d.phone,
  altPhone: d.altPhone || null,
  email: d.email || null,
  city: d.city || null,
  locality: d.locality || null,
  source: d.source,
  sourceDetail: d.sourceDetail || null,
  service: d.service,
  propertyType: d.propertyType,
  propertyStatus: d.propertyStatus,
  configuration: d.configuration,
  carpetArea: d.carpetArea ? Number(d.carpetArea.replace(/[^\d]/g, '')) || null : null,
  budget: d.budget,
  possessionDate: d.possessionDate || null,
  status: d.status,
  unqualifiedReason: d.status === 'unqualified' ? d.unqualifiedReason : null,
  priority: d.priority,
  ownerId: d.ownerId,
  nextFollowUpAt: fromLocalInput(d.nextFollowUpAt),
  requirements: d.requirements || null,
  referredById: d.referredById,
});

export function LeadFormPage() {
  const { id } = useParams();
  const lead = useQuery({
    queryKey: ['lead', id],
    queryFn: () => api<{ lead: Lead; referredBy: { name: string } | null }>(`/api/leads/${id}`),
    enabled: Boolean(id),
  });
  const options = useLeadOptions();
  const members = useMembers();
  if ((id && lead.isPending) || options.isPending || members.isPending) return <Loading />;
  if (id && !lead.data) return <ErrorNotice error={lead.error} />;
  return <LeadForm key={id ?? 'new'} lead={lead.data?.lead} referredName={lead.data?.referredBy?.name} />;
}

/** The create panel on the Leads page (HubSpot's right-side "Create lead"): Create, Create and add another, Cancel. */
export function LeadCreatePanel({ onClose }: { onClose: () => void }) {
  const options = useLeadOptions();
  const members = useMembers();
  const [round, setRound] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="side-panel-wrap" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="side-panel" role="dialog" aria-modal="true" aria-label={l.newTitle}>
        <header className="side-panel-head">
          <h2>{l.newTitle}</h2>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </header>
        <div className="side-panel-body">
          {options.isPending || members.isPending ? <Loading /> : <LeadForm key={round} panel={{ onClose, onAnother: () => setRound(round + 1) }} />}
        </div>
      </section>
    </div>,
    document.body,
  );
}

function LeadForm({ lead, referredName, panel }: { lead?: Lead; referredName?: string | null; panel?: { onClose: () => void; onAnother: () => void } }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, workspace } = useSession();
  const options = useLeadOptions().data!;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active' || m.userId === lead?.ownerId);
  const [draft, setDraft] = useState<Draft>(() => fromLead(lead, user?.id, workspace?.city));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  const save = async (allowDuplicate = false, another = false) => {
    const local: Record<string, string> = {};
    if (!draft.name.trim()) local.name = 'Enter a name.';
    if (!draft.phone.trim()) local.phone = 'Enter a phone number.';
    if (!draft.source) local.source = l.sourceRequired;
    if (draft.status === 'unqualified' && !draft.unqualifiedReason) local.unqualifiedReason = 'Choose why the lead is unqualified.';
    setErrors(local);
    if (Object.keys(local).length) return;

    setSaving(true);
    setError(null);
    try {
      const body = toBody(draft);
      const res = lead
        ? await api<{ lead: Lead }>(`/api/leads/${lead.id}`, { method: 'PATCH', json: body })
        : await api<{ lead: Lead }>('/api/leads', { method: 'POST', json: { ...body, allowDuplicate } });
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
      await queryClient.invalidateQueries({ queryKey: ['lead', res.lead.id] });
      if (panel) {
        // HubSpot keeps you on the list: a toast with a link, and "Create and add another" starts a fresh form.
        toast(l.created(res.lead.name), { actions: [{ label: l.viewLead, run: () => navigate(`/app/leads/${res.lead.id}`) }] });
        if (another) panel.onAnother();
        else panel.onClose();
        return;
      }
      navigate(`/app/leads/${res.lead.id}`, { replace: true });
    } catch (e) {
      setSaving(false);
      if (e instanceof ApiError && e.code === 'duplicate') {
        setDuplicates((e.body as { duplicates: Duplicate[] }).duplicates);
        // Shown next to the phone field and scrolled into view, so Save never looks dead (HubSpot).
        setTimeout(() => document.getElementById('dup-warning')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
        return;
      }
      if (e instanceof ApiError && e.fields.length) {
        setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
        return;
      }
      setError(e as Error);
    }
  };

  const ownerOptions = members.map((m) => ({ key: m.userId, label: m.name }));

  return (
    <>
      {!panel && <PageHeader crumbs={[{ label: lead ? `${lead.name} (${leadNumber(lead.number)})` : l.title, to: lead ? `/app/leads/${lead.id}` : '/app/leads' }]} title={lead ? l.edit : l.newTitle} />}
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(duplicates.length > 0);
        }}
      >
        <ErrorNotice error={error} />

        <Panel title={l.sectionContact}>
          <div className="form-grid">
            <TextField id="name" label={l.name} required value={draft.name} onChange={set('name')} error={errors.name} autoComplete="off" />
            <TextField
              id="phone"
              label={l.phone}
              required
              type="tel"
              inputMode="tel"
              value={draft.phone}
              onChange={set('phone')}
              onBlur={async () => {
                if (lead || draft.phone.replace(/\D/g, '').length < 10) return;
                const res = await api<{ duplicates: Duplicate[] }>(`/api/leads/check-phone?phone=${encodeURIComponent(draft.phone)}`).catch(() => null);
                setDuplicates(res?.duplicates ?? []);
              }}
              error={errors.phone}
              hint="10-digit mobile, or with country code."
            />
            <SelectField id="source" label={l.source} required options={options.sources} value={draft.source || null} onChange={(v) => set('source')(v ?? '')} error={errors.source} />
            <TextField id="altPhone" label={l.altPhone} type="tel" inputMode="tel" value={draft.altPhone} onChange={set('altPhone')} error={errors.altPhone} />
            <TextField id="email" label={l.email} type="email" inputMode="email" value={draft.email} onChange={set('email')} error={errors.email} />
            <TextField id="city" label={l.city} value={draft.city} onChange={set('city')} error={errors.city} />
            <TextField id="locality" label={l.locality} value={draft.locality} onChange={set('locality')} error={errors.locality} />
          </div>
        {duplicates.length > 0 && (
          <div id="dup-warning" className="dup-inline">
          <SectionMessage
            appearance="warning"
            title={l.duplicateTitle}
            actions={[<SectionMessageAction key="save" onClick={() => void save(true)}>{l.saveAnyway}</SectionMessageAction>]}
          >
            <p>{l.duplicateBody}</p>
            <ul className="plain-list">
              {duplicates.map((d) => (
                <li key={d.id}>
                  {d.canOpen ? (
                    <span className="dup-row">
                      <Link to={`/app/leads/${d.id}`}>{`${d.name} (${leadNumber(d.number)})`}</Link>
                      {/* A returning client: reopen the old lead with its history instead of starting a new one (spec step 7). */}
                      <Button
                        spacing="compact"
                        appearance="primary"
                        onClick={async () => {
                          const closed = d.status === 'unqualified' || d.status === 'not_now' || d.status === 'converted';
                          if (closed && d.status !== 'converted') await api(`/api/leads/${d.id}`, { method: 'PATCH', json: { status: 'contacted' } });
                          const note = [l.returnedNote, draft.requirements].filter(Boolean).join('\n');
                          await api(`/api/leads/${d.id}/activities`, { method: 'POST', json: { type: 'note', body: note } });
                          navigate(`/app/leads/${d.id}`);
                        }}
                      >
                        {d.status === 'unqualified' || d.status === 'not_now' ? l.reopenOld : l.addToOld}
                      </Button>
                    </span>
                  ) : (
                    `${leadNumber(d.number)}: ${l.duplicateHidden(d.ownerName)}`
                  )}
                </li>
              ))}
            </ul>
          </SectionMessage>
          </div>
        )}
        </Panel>

        <Panel title={l.sectionProperty}>
          <div className="form-grid">
            <SelectField id="service" label={l.service} options={options.services} value={draft.service} onChange={set('service')} clearable />
            <SelectField id="propertyType" label={l.propertyType} options={options.propertyTypes} value={draft.propertyType} onChange={set('propertyType')} clearable />
            <SelectField id="configuration" label={l.configuration} options={options.configurations} value={draft.configuration} onChange={set('configuration')} clearable />
            <SelectField id="propertyStatus" label={l.propertyStatus} options={options.propertyStatuses} value={draft.propertyStatus} onChange={set('propertyStatus')} clearable />
            <TextField id="carpetArea" label={l.carpetArea} inputMode="numeric" value={draft.carpetArea} onChange={set('carpetArea')} error={errors.carpetArea} />
            <SelectField id="budget" label={l.budget} options={options.budgets} value={draft.budget} onChange={set('budget')} clearable />
            <TextField id="possessionDate" label={l.possessionDate} type="date" value={draft.possessionDate} onChange={set('possessionDate')} error={errors.possessionDate} />
          </div>
          <TextAreaField id="requirements" label={l.requirements} value={draft.requirements} onChange={set('requirements')} error={errors.requirements} />
        </Panel>

        <Panel title={l.sectionLead}>
          <div className="form-grid">
            {['referral', 'existing_client', 'builder'].includes(draft.source) && (
              <div className="field">
                <Label htmlFor="referredBy">{labels.contacts.referredBy}</Label>
                <AsyncSelect
                  inputId="referredBy"
                  cacheOptions
                  defaultOptions
                  isClearable
                  loadOptions={async (input: string) => {
                    const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(input)}`);
                    return res.contacts.map((x) => ({ value: x.id, label: x.company ? `${x.name}, ${x.company}` : x.name }));
                  }}
                  value={draft.referredById ? { value: draft.referredById, label: draft.referredByLabel ?? referredName ?? '…' } : null}
                  onChange={(o) => {
                    const opt = o as { value: string; label: string } | null;
                    setDraft((x) => ({ ...x, referredById: opt?.value ?? null, referredByLabel: opt?.label ?? null }));
                  }}
                  placeholder={labels.contacts.search}
                  menuPosition="fixed"
                  menuPortalTarget={document.body}
                  classNamePrefix="modal-select"
                />
                <HelperMessage>{labels.contacts.referredByHint}</HelperMessage>
              </div>
            )}
            <TextField id="sourceDetail" label={l.sourceDetail} value={draft.sourceDetail} onChange={set('sourceDetail')} hint={l.sourceDetailHint} />
            <SelectField id="status" label={l.status} required options={options.statuses} value={draft.status} onChange={(v) => set('status')(v ?? 'new')} />
            {draft.status === 'unqualified' && (
              <SelectField id="unqualifiedReason" label={l.unqualifiedReason} required options={options.unqualifiedReasons} value={draft.unqualifiedReason} onChange={set('unqualifiedReason')} error={errors.unqualifiedReason} />
            )}
            <SelectField id="priority" label={l.priority} required options={options.priorities} value={draft.priority} onChange={(v) => set('priority')(v ?? 'warm')} />
            <SelectField id="ownerId" label={l.owner} options={ownerOptions} value={draft.ownerId} onChange={set('ownerId')} clearable placeholder={l.unassigned} />
            <TextField id="nextFollowUpAt" label={l.nextFollowUp} type="datetime-local" value={draft.nextFollowUpAt} onChange={set('nextFollowUpAt')} error={errors.nextFollowUpAt} />
          </div>
        </Panel>

        <div className="form-actions form-actions-sticky">
          <Button type="submit" appearance="primary" isLoading={saving}>
            {panel ? l.create : labels.common.save}
          </Button>
          {panel && (
            <Button isDisabled={saving} onClick={() => void save(duplicates.length > 0, true)}>
              {l.createAnother}
            </Button>
          )}
          <Button appearance="subtle" onClick={() => (panel ? panel.onClose() : navigate(lead ? `/app/leads/${lead.id}` : '/app/leads'))}>
            {labels.common.cancel}
          </Button>
        </div>
      </form>
    </>
  );
}
