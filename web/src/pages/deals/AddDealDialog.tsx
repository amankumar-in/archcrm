import { CustomFieldInputs } from '../../components/CustomFields';
import Button from '@atlaskit/button/new';
import { ErrorMessage, Label } from '@atlaskit/form';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { AsyncCreatableSelect } from '@atlaskit/select';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api, ApiError } from '../../lib/api';
import { usePipelines, type Deal } from '../../lib/deals';
import { formatPhone, leadNumber, useLeadOptions, useMembers } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';

const t = labels.addDeal;
type Person = { value: string; label: string; name: string; phone?: string | null; isNew?: boolean };

/**
 * Pipedrive's "Add deal" (pipeline-deals.md 6.10): a dialog, not a page. Left column: contact person (search an
 * existing lead, or type a new name), title (prefilled from the person), value in ₹, pipeline, the stage picked on a
 * chevron bar (first stage by default), expected close date and owner. Right column: the person's phone, e-mail and
 * source when they are new. Opened from "+ Deal", a column's "+ Add deal" and the phone's floating button.
 */
export function AddDealDialog({ pipelineId, stageId, onClose }: { pipelineId?: string | null; stageId?: string | null; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const pipelines = usePipelines().data?.pipelines ?? [];
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const sources = useLeadOptions().data?.sources ?? [];
  const [pid, setPid] = useState(pipelineId ?? null);
  const pipeline = pipelines.find((p) => p.id === pid) ?? pipelines[0];
  const openStages = (pipeline?.stages ?? []).filter((s) => s.kind === 'open');
  const [sid, setSid] = useState(stageId ?? null);
  const stage = openStages.find((s) => s.id === sid) ?? openStages[0];
  const [person, setPerson] = useState<Person | null>(null);
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [value, setValue] = useState('');
  const [close, setClose] = useState('');
  const [owner, setOwner] = useState<string | null>(user?.id ?? null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  const pick = (p: Person | null) => {
    setPerson(p);
    // Choosing the person fills the title, as choosing an organisation does in Pipedrive, unless it was typed already.
    if (p && !titleTouched) setTitle(t.titleFor(p.name));
  };

  const save = async (andOpen: boolean) => {
    const local: Record<string, string> = {};
    if (!person) local.person = t.personRequired;
    if (!title.trim()) local.title = t.titleRequired;
    if (person?.isNew) {
      if (!phone.trim() && !email.trim()) local.phone = t.phoneRequired;
      if (!source) local.source = labels.leads.sourceRequired;
    }
    setErrors(local);
    if (Object.keys(local).length || !stage || !person) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ deal: Deal }>('/api/deals', {
        method: 'POST',
        quiet: true,
        json: {
          name: title.trim(),
          stageId: stage.id,
          value: value ? Number(value.replace(/[^\d]/g, '')) : null,
          expectedCloseDate: close || null,
          ownerId: owner,
          custom,
          ...(person.isNew ? { contact: { name: person.name, phone, email: email || null, source } } : { leadId: person.value }),
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['deals'] });
      toast(t.created(title.trim()), { kind: 'success', actions: [{ label: t.view, run: () => navigate(`/app/pipeline/${res.deal.id}`) }] });
      if (andOpen) navigate(`/app/pipeline/${res.deal.id}`);
      else onClose();
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.path.replace(/^contact\./, ''), f.message])));
      else setError(err as Error);
    }
  };

  return (
    <ModalDialog onClose={onClose} width="large" shouldCloseOnOverlayClick={false}>
      <ModalHeader hasCloseButton>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="ad-cols">
          <div className="ad-main">
            <div className="field">
              <Label htmlFor="ad-person">{t.person}</Label>
              <AsyncCreatableSelect
                inputId="ad-person"
                cacheOptions
                defaultOptions
                isClearable
                loadOptions={async (input: string) => {
                  const res = await api<{ leads: Array<{ id: string; name: string; phone: string | null; number: number }> }>(`/api/leads?status=all&pageSize=20&q=${encodeURIComponent(input)}`);
                  return res.leads.map((x) => ({ value: x.id, name: x.name, phone: x.phone, label: [x.name, formatPhone(x.phone), leadNumber(x.number)].filter(Boolean).join(' · ') }));
                }}
                formatCreateLabel={(input: string) => t.addPerson(input)}
                onCreateOption={(input: string) => pick({ value: `new:${input}`, label: t.newPersonLabel(input), name: input.trim(), isNew: true })}
                value={person}
                onChange={(o) => pick((o as Person | null) ?? null)}
                placeholder={t.personPlaceholder}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
              {errors.person && <ErrorMessage>{errors.person}</ErrorMessage>}
            </div>
            <TextField id="ad-title" label={t.dealTitle} required value={title} onChange={(v) => { setTitle(v); setTitleTouched(true); }} error={errors.title ?? errors.name} />
            <div className="ad-row">
              <TextField id="ad-value" label={t.value} inputMode="numeric" value={value} onChange={setValue} error={errors.value} />
              <span className="ad-currency" aria-label={t.currency}>₹ INR</span>
            </div>
            <SelectField id="ad-pipeline" label={t.pipeline} value={pipeline?.id ?? null} options={pipelines.map((p) => ({ key: p.id, label: p.name }))} onChange={(v) => { setPid(v); setSid(null); }} />
            <div className="field">
              <span className="ad-label" id="ad-stage-label">{t.stage}</span>
              {/* Pipedrive picks the stage on a chevron bar; the first stage is chosen by default. */}
              <div className="ad-stagebar" role="radiogroup" aria-labelledby="ad-stage-label">
                {openStages.map((s, i) => {
                  const on = stage?.id === s.id;
                  const passed = openStages.findIndex((x) => x.id === stage?.id) >= i;
                  return (
                    <button key={s.id} type="button" role="radio" aria-checked={on} title={s.name} className={['ad-step', passed ? 'is-passed' : '', on ? 'is-on' : ''].filter(Boolean).join(' ')} onClick={() => setSid(s.id)}>
                      <span className="visually-hidden">{s.name}</span>
                    </button>
                  );
                })}
              </div>
              <span className="ad-stagename">{stage?.name}</span>
            </div>
            <TextField id="ad-close" label={t.expectedClose} type="date" value={close} onChange={setClose} error={errors.expectedCloseDate} />
            <SelectField id="ad-owner" label={t.owner} value={owner} options={members.map((m) => ({ key: m.userId, label: m.name }))} onChange={setOwner} clearable />
          </div>
          <aside className="ad-side" aria-label={t.personDetails}>
            <h3>{t.personDetails}</h3>
            {!person ? (
              <p className="muted">{t.pickPersonFirst}</p>
            ) : person.isNew ? (
              <>
                <TextField id="ad-phone" label={t.phone} type="tel" inputMode="tel" value={phone} onChange={setPhone} error={errors.phone} />
                <TextField id="ad-email" label={t.email} type="email" value={email} onChange={setEmail} error={errors.email} />
                <SelectField id="ad-source" label={labels.leads.source} required options={sources} value={source} onChange={setSource} error={errors.source} />
              </>
            ) : (
              <dl className="details">
                <dt>{t.phone}</dt>
                <dd>{person.phone ? formatPhone(person.phone) : '—'}</dd>
              </dl>
            )}
          </aside>
        </div>
        <div className="form-grid">
          <CustomFieldInputs object="deal" value={custom} onChange={setCustom} error={error?.message} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button onClick={() => void save(true)} isDisabled={saving}>{t.saveAndOpen}</Button>
        <Button appearance="primary" isLoading={saving} onClick={() => void save(false)}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
