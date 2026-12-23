import { Picks } from '../../ui/Picks';
import { WhenField } from '../../components/WhenField';
import Button, { IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { MultiSelectField, SelectField, TextField } from '../../components/fields';
import { MenuButton } from '../../components/MenuButton';
import { toast } from '../../components/Toast';
import { CrossIcon } from '../../ui/icons';
import { API_URL } from '../../config';
import { labels } from '../../labels';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { useAudienceCount, useCampaignOptions, type Audience, type Campaign, type Param } from '../../lib/campaigns';
import { formatPhone, fromLocalInput, statusChoices, toLocalInput, useLeadOptions, useMembers } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';
import { LeftOutList, MessagePreview } from './CampaignParts';

const t = labels.campaigns;
const TEXT = 'text';
const FIELDS = Object.keys(t.fields) as Array<keyof typeof t.fields>;

const languages = new Intl.DisplayNames(['en-IN'], { type: 'language' });
const languageName = (code: string) => languages.of(code.replace('_', '-')) ?? code;

/** What another screen hands over when it starts a campaign: ticked rows, or a group from an earlier campaign. */
export interface CampaignStart {
  name?: string;
  audience?: Audience;
  about?: string;
}

/** The first blank of nearly every template is the person's name. */
const startingParams = (n: number): Param[] => Array.from({ length: n }, (_, i) => (i === 0 ? { kind: 'field', value: 'first_name', fallback: t.there } : { kind: 'text', value: '' }));

/** One page from top to bottom: name, who gets it, the message, then when. The count and preview follow along. */
export function CampaignEditor({ campaign }: { campaign?: Campaign }) {
  const start = useLocation().state as CampaignStart | null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [confirm, confirmUi] = useConfirm();
  const options = useCampaignOptions();
  const lead = useLeadOptions().data;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [name, setName] = useState(campaign?.name ?? start?.name ?? '');
  const [audience, setAudience] = useState<Audience>(campaign?.audience ?? start?.audience ?? { who: 'leads' });
  const [templateKey, setTemplateKey] = useState<string | null>(campaign?.content.template ? `${campaign.content.template.name}|${campaign.content.template.language}` : null);
  const [params, setParams] = useState<Param[]>(campaign?.content.template?.params ?? []);
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [savedPicture, setSavedPicture] = useState(campaign?.content.template?.imageKey ?? null);
  const [id, setId] = useState(campaign?.id ?? null);
  const [later, setLater] = useState(Boolean(campaign?.scheduledAt));
  const [at, setAt] = useState(campaign?.scheduledAt ? toLocalInput(campaign.scheduledAt) : '');
  const [testPhone, setTestPhone] = useState('');
  const [busy, setBusy] = useState<'save' | 'test' | 'send' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  // A phone starts with one choice; the rest open on request, or when a saved campaign already uses them.
  const [added, setAdded] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const template = options.data?.templates.find((x) => `${x.name}|${x.language}` === templateKey) ?? null;
  // Count again a moment after the last change, not on every key.
  const [asked, setAsked] = useState({ audience, params });
  useEffect(() => {
    const timer = setTimeout(() => setAsked({ audience, params }), 400);
    return () => clearTimeout(timer);
  }, [audience, params]);
  const ready = params.every((p) => p.kind === 'field' || p.value.trim());
  const count = useAudienceCount(asked.audience, asked.params.every((p) => p.kind === 'field' || p.value.trim()) ? asked.params : [], true);

  const picked = audience.leadIds !== undefined || audience.contactIds !== undefined || Boolean(audience.from);
  const pickedCount = (audience.leadIds?.length ?? 0) + (audience.contactIds?.length ?? 0);
  const set = (patch: Partial<Audience>) => setAudience({ ...audience, ...patch });
  const setParam = (i: number, patch: Partial<Param>) => setParams(params.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const templates = useMemo(() => (options.data?.templates ?? []).filter((x) => !x.unsupported), [options.data]);
  const unsupported = (options.data?.templates.length ?? 0) - templates.length;

  /** Save what is on screen. Returns the campaign's id, or null when something needs attention. */
  const save = async (): Promise<string | null> => {
    setError(null);
    try {
      const json = { name: name.trim() || template?.name.replace(/_/g, ' ') || '', audience, template: template ? { name: template.name, language: template.language, params } : null, at: later && at ? fromLocalInput(at) : null };
      const r = id ? await api<{ campaign: Campaign }>(`/api/campaigns/${id}`, { method: 'PATCH', json }) : await api<{ campaign: Campaign }>('/api/campaigns', { method: 'POST', json });
      setId(r.campaign.id);
      setName(r.campaign.name);
      if (picture && template?.image) {
        const form = new FormData();
        form.append('file', picture.file);
        const up = await api<{ campaign: Campaign }>(`/api/campaigns/${r.campaign.id}/image`, { method: 'POST', body: form });
        setSavedPicture(up.campaign.content.template?.imageKey ?? null);
        setPicture(null);
      }
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      return r.campaign.id;
    } catch (e) {
      setError(e instanceof ApiError ? e : new Error(labels.common.errorGeneric));
      return null;
    }
  };
  const run = async (what: 'save' | 'test' | 'send', go: (id: string) => Promise<void>) => {
    setBusy(what);
    const saved = await save();
    if (saved) {
      try {
        await go(saved);
      } catch (e) {
        setError(e);
      }
    }
    setBusy(null);
  };
  const send = (agreed: boolean) =>
    run('send', async (cid) => {
      setConfirming(false);
      await api(`/api/campaigns/${cid}/send`, { method: 'POST', json: { agreed, at: later ? fromLocalInput(at) : null } });
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast(later ? t.scheduledToast : t.sendingToast, { kind: 'success' });
      navigate(`/app/campaigns/${cid}`, { replace: true });
    });

  const remove = async () => {
    if (!campaign || !(await confirm({ title: t.removeTitle, body: t.removeBody, action: t.remove, danger: true }))) return;
    try {
      await api(`/api/campaigns/${campaign.id}`, { method: 'DELETE' });
      navigate('/app/campaigns', { replace: true });
      await queryClient.invalidateQueries({ queryKey: ['campaigns'], exact: true });
    } catch (e) {
      setError(e);
    }
  };

  const filters: Array<{ key: string; name: string; used: boolean; clear: Partial<Audience>; control: ReactNode }> = [
    ...(audience.who === 'contacts' ? [] : [
      { key: 'statuses', name: t.leadStatus, used: Boolean(audience.statuses?.length), clear: { statuses: [] }, control: <MultiSelectField id="cmp-status" label={t.leadStatus} placeholder={t.any} options={statusChoices(lead)} value={audience.statuses ?? []} onChange={(statuses) => set({ statuses })} /> },
      { key: 'sources', name: t.leadSource, used: Boolean(audience.sources?.length), clear: { sources: [] }, control: <MultiSelectField id="cmp-source" label={t.leadSource} placeholder={t.any} options={lead?.sources ?? []} value={audience.sources ?? []} onChange={(sources) => set({ sources })} /> },
      { key: 'services', name: t.leadService, used: Boolean(audience.services?.length), clear: { services: [] }, control: <MultiSelectField id="cmp-service" label={t.leadService} placeholder={t.any} options={lead?.offered.services ?? []} value={audience.services ?? []} onChange={(services) => set({ services })} /> },
    ]),
    ...(audience.who === 'leads' ? [] : [
      { key: 'tags', name: t.contactTag, used: Boolean(audience.tagIds?.length), clear: { tagIds: [] }, control: <MultiSelectField id="cmp-tag" label={t.contactTag} placeholder={t.any} options={(options.data?.tags ?? []).map((x) => ({ key: x.id, label: x.name }))} value={audience.tagIds ?? []} onChange={(tagIds) => set({ tagIds })} /> },
    ]),
    { key: 'cities', name: t.city, used: Boolean(audience.cities?.length), clear: { cities: [] }, control: <MultiSelectField id="cmp-city" label={t.city} placeholder={t.any} options={(options.data?.cities ?? []).map((x) => ({ key: x, label: x }))} value={audience.cities ?? []} onChange={(cities) => set({ cities })} /> },
    { key: 'owners', name: t.owner, used: Boolean(audience.owners?.length), clear: { owners: [] }, control: <MultiSelectField id="cmp-owner" label={t.owner} placeholder={t.any} options={[{ key: 'unassigned', label: labels.leads.unassigned }, ...members.map((m) => ({ key: m.userId, label: m.name }))]} value={audience.owners ?? []} onChange={(owners) => set({ owners })} /> },
    { key: 'added', name: t.dateAdded, used: Boolean(audience.addedFrom || audience.addedTo), clear: { addedFrom: null, addedTo: null }, control: (
      <div className="cmp-dates">
        <TextField id="cmp-from" type="date" label={t.addedFrom} value={audience.addedFrom ?? ''} onChange={(v) => set({ addedFrom: v || null })} />
        <TextField id="cmp-to" type="date" label={t.addedTo} value={audience.addedTo ?? ''} onChange={(v) => set({ addedTo: v || null })} />
      </div>
    ) },
  ];
  if (options.isPending) return <Loading />;
  const sample = count.data?.sample[0];
  const people = count.data?.count ?? 0;
  const image = picture?.url ?? (savedPicture && id ? `${API_URL}/api/campaigns/${id}/image?ws=${activeWorkspace.get() ?? ''}&v=${encodeURIComponent(savedPicture)}` : null);
  const missing = !template ? t.need.template : !ready ? t.need.blanks : template.image && !image ? t.need.picture : later && !at ? t.need.time : !people ? t.need.people : null;

  return (
    <>
      <PageHeader crumbs={[{ label: t.title, to: '/app/campaigns' }]} title={campaign ? campaign.name : t.create} />
      <ErrorNotice error={error ?? options.error} />
      {options.data && !options.data.connected && (
        <SectionMessage appearance="warning" title={t.notConnected}>
          <p>
            {t.notConnectedBody} <Link to="/app/settings/whatsapp">{t.connect}</Link>
          </p>
        </SectionMessage>
      )}
      <div className="cmp-layout">
        <div className="stack">
          <Panel>
            <TextField id="cmp-name" label={t.name} value={name} hint={t.nameHint} onChange={setName} />
          </Panel>

          <Panel title={t.step.who}>
            {picked ? (
              <div className="cmp-picked">
                <span>{audience.from ? (start?.about ?? t.fromCampaign(t.group[audience.from.group])) : t.pickedPeople(pickedCount)}</span>
                <Button onClick={() => setAudience({ who: 'leads' })}>
                  {t.chooseOthers}
                </Button>
              </div>
            ) : (
              <div className="cmp-filters">
                <SelectField id="cmp-who" label={t.who} options={Object.entries(t.whoOptions).map(([key, label]) => ({ key, label }))} value={audience.who} onChange={(who) => set({ who: (who as Audience['who']) ?? 'leads' })} />
                {/* Only the filters someone asked for, one line each. */}
                {filters.filter((f) => f.used || added.includes(f.key)).map((f) => (
                  <div key={f.key} className="cmp-filter">
                    {f.control}
                    <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeFilter(f.name)} onClick={() => { setAdded(added.filter((k) => k !== f.key)); set(f.clear); }} />
                  </div>
                ))}
                {filters.some((f) => !f.used && !added.includes(f.key)) && (
                  <span><MenuButton label={t.addFilter} spacing="compact" items={filters.filter((f) => !f.used && !added.includes(f.key)).map((f) => ({ label: f.name, onClick: () => setAdded([...added, f.key]) }))} /></span>
                )}
              </div>
            )}
            <SelectField id="cmp-recent" label={t.skipRecent} options={Object.entries(t.skipOptions).map(([key, label]) => ({ key, label }))} value={String(audience.skipRecentDays ?? 0)} onChange={(v) => set({ skipRecentDays: Number(v) || null })} />
            <Checkbox isChecked={Boolean(audience.agreedOnly)} onChange={(e) => set({ agreedOnly: e.currentTarget.checked })} label={t.agreedOnly} />
            <span className="muted">{t.agreedOnlyHint}</span>
          </Panel>

          <Panel title={t.step.message}>
            {options.data?.templatesError && <ErrorNotice error={new Error(options.data.templatesError)} />}
            <SelectField
              id="cmp-template"
              label={t.template}
              hint={unsupported ? t.unsupported(unsupported) : t.templateHint}
              options={templates.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name.replace(/_/g, ' ')} (${languageName(x.language)})` }))}
              value={templateKey}
              placeholder={templates.length ? undefined : t.noTemplates}
              onChange={(key) => {
                setTemplateKey(key);
                setParams(startingParams(templates.find((x) => `${x.name}|${x.language}` === key)?.params ?? 0));
                setSavedPicture(null);
              }}
            />
            {template?.category === 'UTILITY' && <p className="muted">{t.utilityNote}</p>}
            {template?.image && (
              <div className="cmp-picked">
                <input
                  ref={file}
                  className="visually-hidden"
                  type="file"
                  aria-label={t.picture}
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (f) setPicture({ file: f, url: URL.createObjectURL(f) });
                  }}
                />
                <span className="muted">{t.pictureHint}</span>
                <Button onClick={() => file.current?.click()}>{image ? t.changePicture : t.picture}</Button>
              </div>
            )}
            {params.map((p, i) => (
              <div key={i} className="cmp-fields">
                <SelectField
                  id={`cmp-p-${i}`}
                  label={t.blank(i + 1)}
                  options={[...FIELDS.map((key) => ({ key, label: t.fields[key] })), { key: TEXT, label: t.sameText }]}
                  value={p.kind === 'text' ? TEXT : p.value}
                  onChange={(v) => setParam(i, v === TEXT || !v ? { kind: 'text', value: '', fallback: null } : { kind: 'field', value: v, fallback: v === 'first_name' || v === 'name' ? t.there : '' })}
                />
                {p.kind === 'text' ? (
                  <TextField id={`cmp-v-${i}`} label={t.text} value={p.value} onChange={(value) => setParam(i, { value })} />
                ) : (
                  <TextField id={`cmp-v-${i}`} label={t.fallback} value={p.fallback ?? ''} hint={t.fallbackHint} onChange={(fallback) => setParam(i, { fallback })} />
                )}
              </div>
            ))}
            {template && (
              <div className="cmp-test">
                <TextField id="cmp-test" type="tel" inputMode="tel" label={t.test} hint={t.testHint} value={testPhone} onChange={setTestPhone} />
                <Button
                  isLoading={busy === 'test'}
                  isDisabled={!testPhone.trim() || !ready}
                  onClick={() =>
                    void run('test', async (cid) => {
                      const r = await api<{ phone: string }>(`/api/campaigns/${cid}/test`, { method: 'POST', json: { phone: testPhone } });
                      toast(t.testSent(formatPhone(r.phone)), { kind: 'success' });
                    })
                  }
                >
                  {t.sendTest}
                </Button>
              </div>
            )}
          </Panel>

          <Panel title={t.step.when}>
            <Picks label={t.step.when} value={later ? 'later' : 'now'} onChange={(k) => setLater(k === 'later')} options={[{ key: 'now', label: t.now }, { key: 'later', label: t.later }]} />
            {later && <WhenField id="cmp-at" label={t.time} value={at} onChange={setAt} />}
          </Panel>
        </div>

        <aside className="stack cmp-side">
          <Panel>
            <p className="cmp-count" role="status">
              <strong>{count.isPending ? '…' : people.toLocaleString('en-IN')}</strong> {t.willGet(people)}
            </p>
            <ErrorNotice error={count.error} />
            {count.data && <LeftOutList leftOut={count.data.leftOut} />}
            {count.data && count.data.days > 1 && <p className="muted">{t.spread(count.data.days, count.data.limit ?? 0)}</p>}
          </Panel>
          {template && (
            <Panel title={t.preview}>
              <MessagePreview body={template.body} values={sample?.params.length ? sample.params : params.map((p) => (p.kind === 'text' ? p.value : ''))} blankName={(i) => (params[i - 1]?.kind === 'field' ? t.fields[params[i - 1]!.value as keyof typeof t.fields] : t.blank(i))} headerText={template.headerText} footer={template.footer} buttons={template.buttons} image={image} />
              {sample && sample.params.length === template.params && ready && <p className="muted">{t.previewFor(sample.name)}</p>}
            </Panel>
          )}
          <div className="cmp-actions">
            {/* Not connected: the notice at the top says why, and there are no templates to choose. */}
            {missing && options.data?.connected && <p className="muted">{missing}</p>}
            <Button appearance="primary" isDisabled={Boolean(missing) || busy !== null || !options.data?.connected} isLoading={busy === 'send'} onClick={() => setConfirming(true)}>
              {later ? t.schedule : t.send}
            </Button>
            {/* A scheduled campaign has one way to save, so a changed time is never lost. */}
            {campaign?.status !== 'scheduled' && (
              <Button
                isLoading={busy === 'save'}
                isDisabled={busy !== null || (!name.trim() && !template)}
                onClick={() =>
                  void run('save', async (cid) => {
                    toast(t.saved, { kind: 'success' });
                    navigate(`/app/campaigns/${cid}`, { replace: true });
                  })
                }
              >
                {t.saveDraft}
              </Button>
            )}
            {campaign?.status === 'draft' && can('campaigns.delete') && (
              <Button appearance="subtle" isDisabled={busy !== null} onClick={() => void remove()}>
                {t.remove}
              </Button>
            )}
          </div>
        </aside>
      </div>
      {confirmUi}
      {confirming && <ConfirmSend people={people} days={count.data?.days ?? 1} later={later} busy={busy !== null} onClose={() => setConfirming(false)} onSend={() => void send(true)} />}
    </>
  );
}

function ConfirmSend({ people, days, later, busy, onClose, onSend }: { people: number; days: number; later: boolean; busy: boolean; onClose: () => void; onSend: () => void }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{later ? t.confirmLater(people) : t.confirmNow(people)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          {days > 1 && <p>{t.confirmDays(days)}</p>}
          <p>{t.confirmCost}</p>
          <Checkbox isChecked={agreed} onChange={(e) => setAgreed(e.currentTarget.checked)} label={t.agreed} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isDisabled={!agreed || busy} onClick={onSend}>
          {later ? t.schedule : t.send}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
