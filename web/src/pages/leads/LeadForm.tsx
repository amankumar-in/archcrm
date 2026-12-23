import { BranchField } from '../../components/Branch';
import { CustomFieldInputs } from '../../components/CustomFields';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { WhenField } from '../../components/WhenField';
import { ChevronDownIcon } from '../../ui/icons';
import { toast } from '../../components/Toast';
import Button from '../../ui/Button';
import { KnownClient, type Known } from './KnownClient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { HelperMessage, Label } from '@atlaskit/form';
import { AsyncSelect } from '@atlaskit/select';
import { useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { usePipelines } from '../../lib/deals';
import { useFirmKind } from '../../lib/firm-kind';
import { refreshLeads } from '../../lib/leadPath';
import { fromLocalInput, leadNumber, toLocalInput, useLeadOptions, useMembers, type Lead } from '../../lib/leads';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

/** Sources where a person sent the lead. */
const REFERRED = ['referral', 'existing_client', 'builder'];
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
  priority: string;
  ownerId: string | null;
  nextFollowUpAt: string;
  requirements: string;
  referredById: string | null;
  referredByLabel: string | null;
}

const fromLead = (lead?: Lead, userId?: string): Draft => ({
  name: lead?.name ?? '',
  phone: lead?.phone ?? '',
  altPhone: lead?.altPhone ?? '',
  email: lead?.email ?? '',
  city: lead?.city ?? '',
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
  priority: lead?.priority ?? 'warm',
  ownerId: lead ? lead.ownerId : (userId ?? null),
  nextFollowUpAt: toLocalInput(lead?.nextFollowUpAt ?? null),
  requirements: lead?.requirements ?? '',
  referredById: lead?.referredById ?? null,
  referredByLabel: null,
});

const toBody = (d: Draft) => ({
  name: d.name,
  phone: d.phone.trim() || null,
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
  priority: d.priority,
  ownerId: d.ownerId,
  requirements: d.requirements || null,
  // Only a lead that came from someone keeps who sent it.
  referredById: REFERRED.includes(d.source) ? d.referredById : null,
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
export interface LeadPerson { name: string; phone?: string | null; altPhone?: string | null; email?: string | null; city?: string | null }

/** `person`: opened from someone already in Contacts, whose details are filled in. */
export function LeadCreatePanel({ onClose, person, pipelineId }: { onClose: () => void; person?: LeadPerson; /** Added from a pipeline's board, it belongs to that one. */ pipelineId?: string }) {
  const options = useLeadOptions();
  const members = useMembers();
  return (
    <CreatePanel title={l.newTitle} onClose={onClose}>
      {(round, another) => (options.isPending || members.isPending ? <Loading /> : <LeadForm key={round} person={round === 0 ? person : undefined} pipelineId={pipelineId} panel={{ onClose, onAnother: another }} />)}
    </CreatePanel>
  );
}

function LeadForm({ lead, referredName, panel, person, pipelineId }: { pipelineId?: string; person?: LeadPerson; lead?: Lead; referredName?: string | null; panel?: { onClose: () => void; onAnother: () => void } }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, can } = useSession();
  const pipelines = usePipelines().data?.pipelines ?? [];
  const options = useLeadOptions().data!;
  const kind = useFirmKind();
  const [draft, setDraft] = useState<Draft>(() => {
    const start = fromLead(lead, user?.id);
    return person ? { ...start, name: person.name, phone: person.phone ?? '', altPhone: person.altPhone ?? '', email: person.email ?? '', city: person.city ?? start.city } : start;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [known, setKnown] = useState<Known | null>(null);
  /** The number and e-mail that were looked up, so a quick Create does not outrun the answer. */
  const checked = useRef('');
  const [saving, setSaving] = useState(false);

  const markDirty = useMarkDirty();
  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => {
    markDirty(true);
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  /** Who has this number or e-mail already. True when someone does, and the notice says who. */
  const lookUp = async () => {
    const phone = draft.phone.replace(/\D/g, '').length >= 10 ? draft.phone : '';
    const key = `${phone}|${draft.email}`;
    if (lead || !can('leads.create') || key === '|' || key === checked.current) return false;
    checked.current = key;
    const res = await api<Known>(`/api/leads/known?${new URLSearchParams({ ...(phone ? { phone } : {}), ...(draft.email ? { email: draft.email } : {}) })}`).catch(() => null);
    setKnown(res?.person ? res : null);
    if (res?.person) requestAnimationFrame(() => document.getElementById('known-client')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    return Boolean(res?.person);
  };

  const save = async (allowDuplicate = false, another = false, knownName?: string) => {
    const local: Record<string, string> = {};
    if (!knownName && !draft.name.trim()) local.name = 'Enter a name.';
    if (!draft.phone.trim() && !draft.email.trim()) local.phone = l.phoneOrEmail;
    if (!draft.source) local.source = l.sourceRequired;
    setErrors(local);
    if (Object.keys(local).length) return;

    setSaving(true);
    setError(null);
    try {
      // The follow-up and the stage of a lead that exists are changed on its page.
      const body = { ...toBody(draft), ...(knownName ? { name: knownName } : {}), ...(lead ? {} : { nextFollowUpAt: fromLocalInput(draft.nextFollowUpAt) }) };
      // Someone already known is shown first; the button in that notice, or pressing Create again, saves.
      if (!lead && !allowDuplicate && (await lookUp())) return setSaving(false);
      if (!lead && !can('leads.create')) {
        // A role that works only in the pipeline adds a client straight into its first stage.
        const made = await api<{ deal: { id: string } }>('/api/deals', { method: 'POST', json: { name: body.name, stageId: pipelines[0]!.stages.find((x) => x.kind === 'open')!.id, ownerId: body.ownerId, contact: { name: body.name, phone: body.phone, email: body.email, source: body.source } } });
        await refreshLeads(queryClient);
        markDirty(false);
        panel?.onClose();
        return navigate(`/app/pipeline/${made.deal.id}`);
      }
      const res = lead
        ? await api<{ lead: Lead }>(`/api/leads/${lead.id}`, { method: 'PATCH', json: body })
        : await api<{ lead: Lead }>('/api/leads', { method: 'POST', json: { ...body, ...(pipelineId ? { pipelineId } : {}), ...(branchId ? { branchId } : {}), custom, allowDuplicate } });
      await refreshLeads(queryClient);
      markDirty(false);
      if (panel) {
        // After saving you see the thing you made. "Create and add another" stays, with a link to the one just saved.
        if (another) {
          toast(l.created(res.lead.name), { actions: [{ label: l.viewLead, run: () => navigate(`/app/leads/${res.lead.id}`) }] });
          panel.onAnother();
          return;
        }
        toast(l.created(res.lead.name));
        panel.onClose();
        navigate(`/app/leads/${res.lead.id}`);
        return;
      }
      navigate(`/app/leads/${res.lead.id}`, { replace: true });
    } catch (e) {
      setSaving(false);
      if (e instanceof ApiError && e.code === 'duplicate') {
        checked.current = '';
        await lookUp();
        return;
      }
      if (e instanceof ApiError && e.fields.length) {
        setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
        return;
      }
      setError(e as Error);
    }
  };


  const phoneField = (
    <TextField
      id="phone"
      label={l.phone}
      type="tel"
      inputMode="tel"
      required={Boolean(panel)}
      value={draft.phone}
      onChange={set('phone')}
      onBlur={() => void lookUp()}
      error={errors.phone}
      hint={panel ? undefined : l.phoneHint}
    />
  );
  const dupWarning = known?.person && <KnownClient known={known} saving={saving} note={draft.requirements} onNew={() => void save(true, false, known.person?.name ?? undefined)} />;
  const referredBy = (
    <>
            {(
              <div className="field">
                <Label htmlFor="referredBy">{labels.contacts.referredBy}</Label>
                <AsyncSelect className="is-search"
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
    </>
  );

  if (panel) {
    // The short form: what a phone call gives you, then the rest folded under names that say what is inside.
    const has = (...keys: string[]) => keys.some((k) => errors[k]);
    return (
      <form
        className="create-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(Boolean(known));
        }}
      >
        <ErrorNotice error={error} />
        <div className="g2 create-row">
          <TextField id="name" label={l.name} required value={draft.name} onChange={set('name')} error={errors.name} autoComplete="off" autoFocus />
          {phoneField}
        </div>
        {dupWarning}
        <SelectField id="source" label={l.source} required options={options.sources} value={draft.source || null} onChange={(v) => set('source')(v ?? '')} error={errors.source} />
        {REFERRED.includes(draft.source) && referredBy}
        <TextAreaField id="requirements" label={l.requirements} value={draft.requirements} onChange={set('requirements')} error={errors.requirements} rows={2} />
        <div className="g2 create-row">
          <WhenField id="nextFollowUpAt" label={l.nextFollowUp} value={draft.nextFollowUpAt} onChange={set('nextFollowUpAt')} />
          <PersonField id="ownerId" label={l.owner} value={draft.ownerId} onChange={set('ownerId')} clearable placeholder={l.unassigned} />
        </div>
        <div className="folds">
          <details className="fold" open={has('carpetArea', 'possessionDate') || undefined}>
            <summary><span className="fold-title">{kind.fold.title}</span><span className="fill" /><ChevronDownIcon label="" size="small" /></summary>
            <div className="g2 create-row">
              <SelectField id="service" label={l.service} options={options.offered.services} value={draft.service} onChange={set('service')} clearable />
              <SelectField id="propertyType" label={kind.lead.propertyType} options={options.offered.propertyTypes} value={draft.propertyType} onChange={set('propertyType')} clearable />
              {kind.asks('configuration', lead?.configuration) && <SelectField id="configuration" label={kind.lead.configuration} options={options.configurations} value={draft.configuration} onChange={set('configuration')} clearable />}
              <SelectField id="propertyStatus" label={kind.lead.propertyStatus} options={options.offered.propertyStatuses} value={draft.propertyStatus} onChange={set('propertyStatus')} clearable />
              {kind.asks('carpetArea', lead?.carpetArea) && <TextField id="carpetArea" label={l.carpetArea} inputMode="numeric" value={draft.carpetArea} onChange={set('carpetArea')} error={errors.carpetArea} />}
              <SelectField id="budget" label={kind.lead.budget} options={options.offered.budgets} value={draft.budget} onChange={set('budget')} clearable />
              <TextField id="possessionDate" label={kind.lead.possessionDate} type="date" value={draft.possessionDate} onChange={set('possessionDate')} error={errors.possessionDate} />
              <CustomFieldInputs object="lead" about="property" value={custom} onChange={setCustom} error={error?.message} />
            </div>
          </details>
          <details className="fold" open={has('altPhone', 'email', 'city', 'locality') || undefined}>
            <summary><span className="fold-title">{labels.leadNew.foldContact}</span><span className="fill" /><ChevronDownIcon label="" size="small" /></summary>
            <div className="g2 create-row">
              <TextField id="altPhone" label={l.altPhone} type="tel" inputMode="tel" value={draft.altPhone} onChange={set('altPhone')} error={errors.altPhone} />
              <TextField id="email" label={l.email} type="email" inputMode="email" value={draft.email} onChange={set('email')} onBlur={() => void lookUp()} error={errors.email} />
              <TextField id="city" label={l.city} value={draft.city} onChange={set('city')} error={errors.city} />
              <TextField id="locality" label={l.locality} value={draft.locality} onChange={set('locality')} error={errors.locality} />
            </div>
          </details>
          <details className="fold" open={has('sourceDetail') || undefined}>
            <summary><span className="fold-title">{labels.leadNew.foldLead}</span><span className="fill" /><ChevronDownIcon label="" size="small" /></summary>
            <div className="g2 create-row">
              <TextField id="sourceDetail" label={l.sourceDetail} value={draft.sourceDetail} onChange={set('sourceDetail')} hint={l.sourceDetailHint} />
              <SelectField id="priority" label={l.priority} required options={options.priorities} value={draft.priority} onChange={(v) => set('priority')(v ?? 'warm')} />
              <BranchField id="lead-branch" value={branchId} onChange={setBranchId} placeholder={labels.branches.ofOwner} clearable />
              <CustomFieldInputs object="lead" about="lead" value={custom} onChange={setCustom} error={error?.message} />
            </div>
          </details>
        </div>
        <div className="create-foot">
          <Button appearance="subtle" onClick={panel.onClose}>{labels.common.cancel}</Button>
          <Button isDisabled={saving} onClick={() => void save(Boolean(known), true)}>{l.createAnother}</Button>
          <Button type="submit" appearance="primary" isLoading={saving}>{labels.leadNew.createOpen}</Button>
        </div>
      </form>
    );
  }

  return (
    <>
      {<PageHeader crumbs={[{ label: lead ? `${lead.name} (${leadNumber(lead.number)})` : l.title, to: lead ? `/app/leads/${lead.id}` : '/app/leads' }]} title={lead ? l.edit : l.newTitle} />}
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(Boolean(known));
        }}
      >
        <ErrorNotice error={error} />

        <Panel title={l.sectionContact}>
          <div className="form-grid">
            <TextField id="name" label={l.name} required value={draft.name} onChange={set('name')} error={errors.name} autoComplete="off" />
            {phoneField}
            <SelectField id="source" label={l.source} required options={options.sources} value={draft.source || null} onChange={(v) => set('source')(v ?? '')} error={errors.source} />
            <TextField id="altPhone" label={l.altPhone} type="tel" inputMode="tel" value={draft.altPhone} onChange={set('altPhone')} error={errors.altPhone} />
            <TextField id="email" label={l.email} type="email" inputMode="email" value={draft.email} onChange={set('email')} error={errors.email} />
            <TextField id="city" label={l.city} value={draft.city} onChange={set('city')} error={errors.city} />
            <TextField id="locality" label={l.locality} value={draft.locality} onChange={set('locality')} error={errors.locality} />
          </div>
        {dupWarning}
        </Panel>

        <Panel title={kind.fold.title}>
          <div className="form-grid">
            <SelectField id="service" label={l.service} options={options.offered.services} value={draft.service} onChange={set('service')} clearable />
            <SelectField id="propertyType" label={kind.lead.propertyType} options={options.offered.propertyTypes} value={draft.propertyType} onChange={set('propertyType')} clearable />
            {kind.asks('configuration', lead?.configuration) && <SelectField id="configuration" label={kind.lead.configuration} options={options.configurations} value={draft.configuration} onChange={set('configuration')} clearable />}
            <SelectField id="propertyStatus" label={kind.lead.propertyStatus} options={options.offered.propertyStatuses} value={draft.propertyStatus} onChange={set('propertyStatus')} clearable />
            {kind.asks('carpetArea', lead?.carpetArea) && <TextField id="carpetArea" label={l.carpetArea} inputMode="numeric" value={draft.carpetArea} onChange={set('carpetArea')} error={errors.carpetArea} />}
            <SelectField id="budget" label={kind.lead.budget} options={options.offered.budgets} value={draft.budget} onChange={set('budget')} clearable />
            <TextField id="possessionDate" label={kind.lead.possessionDate} type="date" value={draft.possessionDate} onChange={set('possessionDate')} error={errors.possessionDate} />
            {!lead && <CustomFieldInputs object="lead" about="property" value={custom} onChange={setCustom} error={error?.message} />}
          </div>
          <TextAreaField id="requirements" label={l.requirements} value={draft.requirements} onChange={set('requirements')} error={errors.requirements} />
        </Panel>

        <Panel title={l.sectionLead}>
          <div className="form-grid">
            {REFERRED.includes(draft.source) && referredBy}
            <TextField id="sourceDetail" label={l.sourceDetail} value={draft.sourceDetail} onChange={set('sourceDetail')} hint={l.sourceDetailHint} />
            <SelectField id="priority" label={l.priority} required options={options.priorities} value={draft.priority} onChange={(v) => set('priority')(v ?? 'warm')} />
            <PersonField id="ownerId" label={l.owner} value={draft.ownerId} onChange={set('ownerId')} clearable placeholder={l.unassigned} />
            {!lead && <BranchField id="lead-branch" value={branchId} onChange={setBranchId} placeholder={labels.branches.ofOwner} clearable />}
            {/* The firm's own fields chosen for the create form (Settings > Fields). */}
            {!lead && <CustomFieldInputs object="lead" about="lead" value={custom} onChange={setCustom} error={error?.message} />}
          </div>
        </Panel>

        <div className="form-actions form-actions-sticky">
          <Button appearance="subtle" onClick={() => navigate(lead ? `/app/leads/${lead.id}` : '/app/leads')}>
            {labels.common.cancel}
          </Button>
          <Button type="submit" appearance="primary" isLoading={saving}>
            {labels.common.save}
          </Button>
        </div>
      </form>
    </>
  );
}
