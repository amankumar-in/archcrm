import { useChanged, useUnsaved } from '../../components/Unsaved';
import { AddIcon } from '../../ui/icons';
import { useFirmKind } from '../../lib/firm-kind';
import { WordingFields } from '../../components/ConsentFields';
import { mediaSrc } from '../../components/media/Gallery';
import { FormQr, QuestionsEditor } from './FormBuilder';
import { API_URL } from '../../config';
import Button, { LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { Label } from '@atlaskit/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { formatDateTime, leadNumber } from '../../lib/leads';
import { formFieldKeys, statusAppearance, useLeadSource, type LeadSource, type LeadSourceDetail as Detail } from '../../lib/lead-sources';
import { labels } from '../../labels';

const c = labels.capture;

/** A read-only value with a Copy button: webhook URLs, keys, addresses, code. */
export function CopyField({ label, value, multiline = false, hint }: { label: string; value: string; multiline?: boolean; hint?: ReactNode }) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  return (
    <div className="field copy-field">
      <Label htmlFor={id}>{label}</Label>
      <div className="copy-field-row">
        {multiline ? (
          <pre id={id} className="code-block" tabIndex={0}>
            {value}
          </pre>
        ) : (
          <Textfield id={id} value={value} isReadOnly isCompact onFocus={(e) => e.currentTarget.select()} />
        )}
        <Button
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? labels.common.copied : labels.common.copy}
        </Button>
      </div>
      {hint && <p className="muted field-hint">{hint}</p>}
    </div>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="source-steps">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

function Confirm({ title, body, action, onConfirm, onClose, danger }: { title: string; body: string; action: string; onConfirm: () => Promise<void>; onClose: () => void; danger?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader hasCloseButton>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <p>{body}</p>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance={danger ? 'danger' : 'primary'}
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onConfirm();
              onClose();
            } catch (err) {
              setError(err as Error);
              setBusy(false);
            }
          }}
        >
          {action}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

// ---------- Setup sections, one per way of connecting ----------

function EmailSetup({ source, portal }: { source: LeadSource; portal: string }) {
  if (!source.links.emailAddress) return <SectionMessage appearance="warning"><p>{c.emailUnavailable}</p></SectionMessage>;
  const sender = portal === 'Other lead emails' ? 'the portal' : portal;
  return (
    <div className="stack">
      <CopyField label={c.emailAddress} value={source.links.emailAddress} />
      <Steps
        items={[
          `In Gmail, open Settings, then See all settings, then Forwarding and POP/IMAP. Choose Add a forwarding address and paste the address above.`,
          `Gmail sends a confirmation code to that address. It appears under Recent deliveries on this page within a minute. Enter it in Gmail to confirm.`,
          `In Gmail, search for emails from ${sender} (for example by its sender address), choose Create filter, tick Forward it to, and pick the address above. Choose Create filter.`,
          `In Outlook, use Settings, then Mail, then Rules, and add a rule that forwards emails from ${sender} to the address above.`,
          `Each forwarded email becomes a lead. If the email has neither a phone number nor an e-mail address to reply to, it is listed under Recent deliveries as not saved.`,
        ]}
      />
    </div>
  );
}

function WebhookSetup({ source, kindKey, label }: { source: LeadSource; kindKey: string; label: string }) {
  if (!source.links.webhookUrl) return null;
  const portalSteps =
    kindKey === 'justdial'
      ? [
          'Call or email your JustDial account manager and ask them to turn on lead push (CRM integration) for your listing.',
          'Give them the webhook URL above. JustDial can send leads to it as a web request with the lead details.',
          'Once they confirm, ask them to send a test lead. It appears under Recent deliveries on this page.',
        ]
      : kindKey === 'webhook'
        ? [
            'Paste the webhook URL above into the tool or portal that sends your leads.',
            'It can send a GET request with the details in the address, or a POST with JSON or form fields.',
            'Field names such as name, mobile or phone, email, city, area, requirement and budget are recognised. Anything else is kept in the lead’s Requirements.',
          ]
        : [
            `Ask your ${label} account manager whether they can send leads to a CRM link (webhook) for your account.`,
            'If they can, give them the webhook URL above and ask for a test lead. Until then, use email forwarding below.',
          ];
  return (
    <div className="stack">
      <CopyField label={c.webhookUrl} value={source.links.webhookUrl} />
      <Steps items={portalSteps} />
    </div>
  );
}

function GoogleSetup({ source, googleKey }: { source: LeadSource; googleKey: string | null }) {
  return (
    <div className="stack">
      <CopyField label={c.webhookUrl} value={source.links.webhookUrl ?? ''} />
      {googleKey && <CopyField label={c.key} value={googleKey} />}
      <Steps
        items={[
          'In Google Ads, open the campaign and go to Assets, then open your lead form asset to edit it.',
          'Under Lead delivery (Export leads from Google Ads), choose Other data integration options and then Webhook integration.',
          'Paste the webhook URL and the key above into the two boxes.',
          'Choose Send test data. A test lead appears in Leads, marked as a test, and under Recent deliveries below.',
          'Save the form. Do this for each lead form you run. One webhook URL can serve all your forms.',
        ]}
      />
      <p className="muted">Make Phone number a required question on the form. Leads with only an e-mail are saved too, but you cannot call them.</p>
    </div>
  );
}

function IndiaMartSetup({ source, refresh }: { source: LeadSource; refresh: () => Promise<void> }) {
  const [pullKey, setPullKey] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useUnsaved(pullKey !== '' && busy === null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    setMessage(null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="stack">
      <CopyField label={c.listenerUrl} value={source.links.webhookUrl ?? ''} />
      <Steps
        items={[
          'Sign in at seller.indiamart.com and open Lead Manager.',
          'Open the menu (three dots), choose Import/Export Leads, then Push API.',
          'For the CRM, choose Other, type ArchCRM as the name, and paste the listener URL above.',
          'Choose Test. IndiaMART checks the URL. Then confirm with the OTP sent to your registered mobile.',
          'New leads, buy leads and PNS calls now arrive in Leads within seconds.',
        ]}
      />
      <ErrorNotice error={error} />
      {message && <SectionMessage appearance="success"><p>{message}</p></SectionMessage>}
      {source.config.hasPullKey ? (
        <div className="stack-sm">
          <p>{c.pullKeySaved}</p>
          <div className="form-actions">
            <Button isLoading={busy === 'pull'} onClick={() => void run('pull', async () => setMessage((await api<{ message: string }>(`/api/lead-sources/${source.id}/pull`, { method: 'POST', json: { days: 7 } })).message))}>
              {c.fetchNow}
            </Button>
            <Button appearance="subtle" isLoading={busy === 'remove'} onClick={() => void run('remove', async () => void (await api(`/api/lead-sources/${source.id}`, { method: 'PATCH', json: { pullKey: '' } })))}>
              {c.removePullKey}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pullKey.trim()) return;
            void run('save', async () => {
              await api(`/api/lead-sources/${source.id}`, { method: 'PATCH', json: { pullKey } });
              setPullKey('');
            });
          }}
        >
          <TextField id="pull-key" label={c.pullKey} value={pullKey} onChange={setPullKey} hint={`${c.pullKeyHint} Find it in Lead Manager under Import/Export Leads, then Pull API.`} />
          <div>
            <Button type="submit" isLoading={busy === 'save'} isDisabled={!pullKey.trim()}>
              {labels.common.save}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function ApiSetup({ source, apiKey }: { source: LeadSource; apiKey: string | null }) {
  const example = `curl -X POST ${source.links.apiUrl} \\
  -H "Authorization: Bearer ${apiKey ?? 'YOUR_API_KEY'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Priya Sharma",
    "phone": "9876543210",
    "email": "priya@example.com",
    "city": "Pune",
    "message": "3 BHK full home interiors",
    "utm_source": "google",
    "utm_campaign": "brand",
    "external_id": "your-own-id-123"
  }'`;
  return (
    <div className="stack">
      <CopyField label={c.endpoint} value={source.links.apiUrl ?? ''} />
      {apiKey ? (
        <>
          <SectionMessage appearance="warning"><p>{c.apiKeyOnce}</p></SectionMessage>
          <CopyField label={c.apiKey} value={apiKey} />
        </>
      ) : (
        <p className="muted">{`${c.apiKey}: ${c.apiKeyHidden(source.keyHint ?? '····')}`}</p>
      )}
      <CopyField label="Example" value={example} multiline />
      <dl className="details details-wrap">
        <dt>name, phone</dt>
        <dd>Required. An email can be sent instead of a phone number. Indian mobile numbers can be sent with or without +91.</dd>
        <dt>email, city, locality, message</dt>
        <dd>Optional contact details and the enquiry.</dd>
        <dt>service, property_type, configuration, budget</dt>
        <dd>Optional. Plain words work, for example “Modular kitchen”, “3 BHK” or “12 lakh”.</dd>
        <dt>source</dt>
        <dd>Optional lead source, for example instagram, facebook, google_ads or website.</dd>
        <dt>utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, landing_page, referrer, campaign, ad_name</dt>
        <dd>Optional tracking details, shown on the lead.</dd>
        <dt>answers</dt>
        <dd>Optional object of other questions and answers. Kept in the lead’s Requirements.</dd>
        <dt>external_id</dt>
        <dd>Optional. Your own id for the enquiry. Sending the same id again does not create a second lead.</dd>
        <dt>test</dt>
        <dd>Optional. true marks the lead as a test.</dd>
      </dl>
      <p className="muted">Replies: 201 when a lead is saved, 200 when it was added to an open lead with the same phone or email, 400 when the name is missing, or both phone and email are, 401 for a wrong key.</p>
    </div>
  );
}

const escapeHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function FormSetup({ source, refresh }: { source: LeadSource; refresh: () => Promise<void> }) {
  const cfg = source.config;
  const [title, setTitle] = useState(cfg.title ?? 'Tell us about your project');
  const [intro, setIntro] = useState(cfg.intro ?? '');
  const firm = useFirmKind();
  const [fields, setFields] = useState<string[]>(cfg.fields ?? ['email', 'city', 'service', 'message']);
  const [submitLabel, setSubmitLabel] = useState(cfg.submitLabel ?? 'Send');
  const [thankYou, setThankYou] = useState(cfg.thankYou ?? 'Thank you. We will call you shortly.');
  const [consent, setConsent] = useState(cfg.consent ?? '');
  const [offers, setOffers] = useState(cfg.offers ?? '');
  const [redirectUrl, setRedirectUrl] = useState(cfg.redirectUrl ?? '');
  const [questions, setQuestions] = useState(cfg.questions ?? []);
  const [stepTitles, setStepTitles] = useState<string[]>(cfg.stepTitles ?? []);
  const [landing, setLanding] = useState({ enabled: cfg.page?.enabled ?? false, headline: cfg.page?.headline ?? '', subheadline: cfg.page?.subheadline ?? '', points: (cfg.page?.points ?? []).join('\n'), photoIds: cfg.page?.photoIds ?? [], showWhatsApp: cfg.page?.showWhatsApp ?? true });
  const formOptions = useQuery({ queryKey: ['hosted-form-options', source.id], queryFn: async () => (await fetch(source.links.formUrl ? `${API_URL}/api/capture/forms/${source.links.formUrl.split('/f/')[1] ?? ''}` : '')).json() as Promise<{ options?: Record<string, string[]> }>, enabled: Boolean(source.links.formUrl) });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const formUrl = source.links.formUrl ?? '';
  const { changed, saved: keep } = useChanged([title, intro, fields, submitLabel, thankYou, consent, offers, redirectUrl, questions, stepTitles, landing]);
  useUnsaved(changed && !saving);
  const embed = `<iframe src="${formUrl}?embed=1" title="Enquiry form" width="100%" height="680" loading="lazy" style="border:0"></iframe>
<script>(function(){var f=document.currentScript.previousElementSibling;var p=new URLSearchParams(location.search);p.set('landing_page',location.href);if(document.referrer)p.set('referrer',document.referrer);f.src='${formUrl}?embed=1&'+p.toString();})();</script>`;
  const html = `<form action="${source.links.formPostUrl}" method="post">
  <input name="name" required placeholder="Name">
  <input name="phone" type="tel" required placeholder="Mobile number">
  <input name="email" type="email" placeholder="Email">
  <input name="city" placeholder="City">
  <textarea name="message" placeholder="Tell us about your project"></textarea>
  <input name="company_website" tabindex="-1" autocomplete="off" hidden>
  <input type="hidden" name="landing_page">${consent ? `
  <p>${escapeHtml(consent)}</p>
  <input type="hidden" name="consent_text" value="${escapeHtml(consent)}">` : ''}${offers ? `
  <label><input type="checkbox" name="offers_consent" value="yes"> ${escapeHtml(offers)}</label>
  <input type="hidden" name="offers_text" value="${escapeHtml(offers)}">` : ''}
  <button type="submit">Send</button>
</form>
<script>(function(){var f=document.currentScript.previousElementSibling;var p=new URLSearchParams(location.search);['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid'].forEach(function(k){if(p.get(k)){var i=document.createElement('input');i.type='hidden';i.name=k;i.value=p.get(k);f.appendChild(i);}});f.landing_page.value=location.href;})();</script>`;
  return (
    <div className="stack">
      <CopyField label={c.formLink} value={formUrl} hint="Share it on WhatsApp, in your Instagram bio or in an email." />
      <div>
        <LinkButton href={formUrl} target="_blank">
          {c.preview}
        </LinkButton>
      </div>
      {formUrl && <FormQr url={formUrl} name={source.name} />}
      <CopyField label={c.embedCode} value={embed} multiline hint="Paste it into your website or landing page builder (WordPress, Wix, Webflow, Elementor) as custom HTML. UTM details from the page address are saved with each lead." />
      <CopyField label={c.htmlForm} value={html} multiline hint="For developers who want to style the form themselves. The field names are the same as the lead API." />
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setSaved(false);
          setError(null);
          try {
            await api(`/api/lead-sources/${source.id}`, {
              method: 'PATCH',
              json: { form: { title, intro: intro || null, fields, submitLabel, thankYou, consent: consent || null, offers: offers || null, redirectUrl: redirectUrl || null, questions: questions.filter((q) => q.label.trim()), stepTitles, page: { ...landing, headline: landing.headline || null, subheadline: landing.subheadline || null, points: landing.points.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 5) } } },
            });
            await refresh();
            keep();
            setSaved(true);
          } catch (err) {
            setError(err as Error);
          } finally {
            setSaving(false);
          }
        }}
      >
        <ErrorNotice error={error} />
        <TextField id="form-title" label={c.formTitle} value={title} onChange={setTitle} required />
        <TextAreaField id="form-intro" label={c.formIntro} value={intro} onChange={setIntro} rows={2} />
        <fieldset className="fieldset">
          <legend className="field-legend">{c.formFields}</legend>
          <div className="checkbox-list">
            {formFieldKeys.filter((key) => firm.asks(key, fields.includes(key))).map((key) => (
              <Checkbox
                key={key}
                label={c.fieldLabels[key]}
                isChecked={fields.includes(key)}
                onChange={(e) => setFields(e.currentTarget.checked ? formFieldKeys.filter((k) => k === key || fields.includes(k)) : fields.filter((f) => f !== key))}
              />
            ))}
          </div>
        </fieldset>
        <QuestionsEditor
          value={questions}
          onChange={setQuestions}
          stepTitles={stepTitles}
          onStepTitles={setStepTitles}
          picklists={(['service', 'propertyType', 'configuration', 'budget'] as const).filter((k) => fields.includes(k)).map((k) => ({ id: `builtin:${k}`, label: c.fieldLabels[k] ?? k, options: formOptions.data?.options?.[k] ?? [] }))}
        />
        <TextField id="form-submit" label={c.formSubmit} value={submitLabel} onChange={setSubmitLabel} required />
        <TextAreaField id="form-thanks" label={c.formThanks} value={thankYou} onChange={setThankYou} rows={2} />
        <WordingFields id="form" notice={consent} offers={offers} onNotice={setConsent} onOffers={setOffers} hint={labels.consent.fromFirm} />
        <TextField id="form-redirect" label={c.formRedirect} value={redirectUrl} onChange={setRedirectUrl} type="url" inputMode="text" hint={c.formRedirectHint} />
        <LandingSetup value={landing} onChange={setLanding} />
        <div className="form-actions">
          <Button type="submit" appearance="primary" isLoading={saving}>
            {labels.common.save}
          </Button>
          {saved && <span className="muted">{labels.common.saved}</span>}
        </div>
      </form>
    </div>
  );
}

type Landing = { enabled: boolean; headline: string; subheadline: string; points: string; photoIds: string[]; showWhatsApp: boolean };

/** Turn the form into a landing page for ads: headline, points, the firm's own project photos, WhatsApp. */
function LandingSetup({ value, onChange }: { value: Landing; onChange: (v: Landing) => void }) {
  const photos = useQuery({ queryKey: ['landing-photos'], queryFn: () => api<{ photos: Array<{ id: string; projectId: string; projectName: string; caption: string | null }> }>('/api/landing-photos'), enabled: value.enabled });
  const toggle = (id: string) => onChange({ ...value, photoIds: value.photoIds.includes(id) ? value.photoIds.filter((x) => x !== id) : value.photoIds.length < 8 ? [...value.photoIds, id] : value.photoIds });
  return (
    <fieldset className="fieldset">
      <legend>{c.landingTitle}</legend>
      <Checkbox isChecked={value.enabled} onChange={(e) => onChange({ ...value, enabled: e.currentTarget.checked })} label={c.landingOn} />
      {value.enabled && (
        <>
          <p className="muted">{c.landingIntro}</p>
          <TextField id="landing-headline" label={c.landingHeadline} value={value.headline} onChange={(headline) => onChange({ ...value, headline })} hint={c.landingHeadlineHint} />
          <TextAreaField id="landing-sub" label={c.landingSub} value={value.subheadline} onChange={(subheadline) => onChange({ ...value, subheadline })} rows={2} />
          <TextAreaField id="landing-points" label={c.landingPoints} value={value.points} onChange={(points) => onChange({ ...value, points })} rows={4} hint={c.landingPointsHint} />
          <Checkbox isChecked={value.showWhatsApp} onChange={(e) => onChange({ ...value, showWhatsApp: e.currentTarget.checked })} label={c.landingWhatsApp} />
          <p className="muted">{c.landingPhotos(value.photoIds.length)}</p>
          <div className="landing-picker">
            {(photos.data?.photos ?? []).map((p) => (
              <button key={p.id} type="button" className={value.photoIds.includes(p.id) ? 'landing-pick is-on' : 'landing-pick'} aria-pressed={value.photoIds.includes(p.id)} onClick={() => toggle(p.id)}>
                <img src={mediaSrc(`/api/projects/${p.projectId}/photos/${p.id}`)} alt={p.caption ?? p.projectName} loading="lazy" />
              </button>
            ))}
            {photos.data && !photos.data.photos.length && <p className="muted">{c.landingNoPhotos}</p>}
          </div>
        </>
      )}
    </fieldset>
  );
}

/** One switch per connected Page: bring its Messenger and Instagram messages into the inbox. */
function PageMessages({ sourceId, pages, refresh }: { sourceId: string; pages: NonNullable<Detail['meta']>['pages']; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const change = async (pageId: string, on: boolean) => {
    setBusy(pageId);
    setError(null);
    try {
      await api(`/api/lead-sources/${sourceId}/meta/messages`, { method: 'PUT', json: { pageId, on } });
      await refresh();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(null);
    }
  };
  return (
    <fieldset className="fieldset">
      <legend className="field-legend">{c.meta.messagesTitle}</legend>
      <p className="muted">{c.meta.messagesHint}</p>
      <ErrorNotice error={error} />
      <div className="checkbox-list">
        {pages.map((p) => (
          <div key={p.id} className="stack-sm">
            <Checkbox label={c.meta.messagesPage(p.pageName)} isChecked={p.messages} isDisabled={busy === p.pageId} onChange={(e) => void change(p.pageId, e.currentTarget.checked)} />
            {p.messages && <span className="muted field-hint">{c.meta.messagesFrom(p.instagramName)}</span>}
          </div>
        ))}
      </div>
      {pages.some((p) => p.messages && p.instagramName) && <p className="muted">{c.meta.messagesInstagramHelp}</p>}
    </fieldset>
  );
}

function MetaSetup({ detail, refresh }: { detail: Detail; refresh: () => Promise<void> }) {
  const { source, meta, metaAvailable } = detail;
  const [params, setParams] = useSearchParams();
  const result = params.get('meta');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [picked, setSelected] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetched, setFetched] = useState<string | null>(null);
  const pages = useQuery({
    queryKey: ['meta-pages', source.id],
    queryFn: () => api<{ pages: Array<{ id: string; name: string; canAdvertise: boolean; selected: boolean }> }>(`/api/lead-sources/${source.id}/meta/pages`),
    enabled: Boolean(meta?.connected),
    retry: false,
  });
  const selected = picked ?? pages.data?.pages.filter((p) => p.selected).map((p) => p.id) ?? null;
  const chosenNow = pages.data?.pages.filter((p) => p.selected).map((p) => p.id);
  useUnsaved(Boolean(picked && chosenNow && !busy && [...picked].sort().join() !== chosenNow.sort().join()));

  if (!metaAvailable) return <SectionMessage appearance="information"><p>{c.meta.unavailable}</p></SectionMessage>;

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api<{ url: string }>(`/api/lead-sources/${source.id}/meta/connect`, { method: 'POST' });
      window.location.assign(url);
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      {result && (
        <SectionMessage appearance={result === 'connected' ? 'success' : 'warning'}>
          <p>{c.meta.result[result] ?? c.meta.result.failed}</p>
          <p>
            <Button appearance="subtle" spacing="compact" onClick={() => setParams({}, { replace: true })}>
              {labels.common.close}
            </Button>
          </p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />
      {meta?.connected ? (
        <div className="form-actions">
          <span>{c.meta.connectedAs(meta.userName ?? 'Facebook user')}</span>
          <Button onClick={() => void connect()} isLoading={busy}>
            {c.meta.reconnect}
          </Button>
        </div>
      ) : (
        <div>
          <Button appearance="primary" onClick={() => void connect()} isLoading={busy}>
            {c.meta.connect}
          </Button>
        </div>
      )}
      {meta?.connected && meta.tokenExpiresAt && <p className="muted">{`${c.meta.expires} ${formatDateTime(meta.tokenExpiresAt)}. Your Pages keep sending leads after that; connect again only to change Pages.`}</p>}
      {meta?.connected && (
        <fieldset className="fieldset">
          <legend className="field-legend">{c.meta.pages}</legend>
          <p className="muted">{c.meta.pagesHint}</p>
          {pages.isPending && <Loading />}
          <ErrorNotice error={pages.error} />
          {pages.data && pages.data.pages.length === 0 && <p>{c.meta.noPages}</p>}
          {pages.data && selected && (
            <div className="checkbox-list">
              {pages.data.pages.map((p) => (
                <div key={p.id} className="stack-sm">
                  <Checkbox
                    label={p.name}
                    isChecked={selected.includes(p.id)}
                    isDisabled={!p.canAdvertise}
                    onChange={(e) => {
                      setSaved(false);
                      setSelected(e.currentTarget.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id));
                    }}
                  />
                  {!p.canAdvertise && <span className="muted field-hint">{c.meta.cannotAdvertise}</span>}
                </div>
              ))}
            </div>
          )}
          {pages.data && pages.data.pages.length > 0 && (
            <div className="form-actions">
              <Button
                appearance="primary"
                isLoading={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await api(`/api/lead-sources/${source.id}/meta/pages`, { method: 'PUT', json: { pageIds: selected ?? [] } });
                    await refresh();
                    await pages.refetch();
                    setSaved(true);
                  } catch (err) {
                    setError(err as Error);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {c.meta.savePages}
              </Button>
              {saved && <span className="muted">{c.meta.pagesSaved}</span>}
              {/* Zoho's Sync now: read the last week's leads from the Pages' forms without waiting for Meta's webhook. */}
              {pages.data.pages.some((p) => p.selected) && (
                <Button
                  isLoading={fetching}
                  onClick={async () => {
                    setFetching(true);
                    setError(null);
                    try {
                      const r = await api<{ found: number; added: number }>(`/api/lead-sources/${source.id}/meta/fetch`, { method: 'POST' });
                      setFetched(c.meta.fetched(r.found, r.added));
                      await refresh();
                    } catch (err) {
                      setError(err as Error);
                    } finally {
                      setFetching(false);
                    }
                  }}
                >
                  {c.meta.fetchNow}
                </Button>
              )}
              {fetched && <span className="muted">{fetched}</span>}
            </div>
          )}
        </fieldset>
      )}
      {meta && meta.pages.some((p) => p.subscribed) && <PageMessages sourceId={source.id} pages={meta.pages.filter((p) => p.subscribed)} refresh={refresh} />}
      <Steps
        items={[
          'Choose Connect with Facebook and log in with the Facebook account that manages your business Page and ads.',
          'Allow ArchCRM to see your Pages and lead ads when Facebook asks.',
          'Tick the Pages your lead ads run on and choose Save Pages.',
          'To check, open Meta’s Lead Ads Testing Tool (developers.facebook.com/tools/lead-ads-testing), pick your Page and form, and create a test lead. It appears in Leads within a minute.',
        ]}
      />
      <p className="muted">Leads from Instagram are marked Instagram and leads from Facebook are marked Facebook. The campaign, ad set, ad and form names are saved on each lead.</p>
    </div>
  );
}

// ---------- Page ----------

export function LeadSourceDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useLeadSource(id);
  const [apiKey, setApiKey] = useState<string | null>((location.state as { apiKey?: string } | null)?.apiKey ?? null);
  const [confirm, setConfirm] = useState<'remove' | 'rotate' | null>(null);
  const [testResult, setTestResult] = useState<{ leadId: string | null; message: string | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [name, setName] = useState<string | null>(null);
  const unsaved = useUnsaved(Boolean(name !== null && query.data && name !== query.data.source.name && busy !== 'name'));

  // Do not keep the one-time key in browser history.
  useEffect(() => {
    if ((location.state as { apiKey?: string } | null)?.apiKey) navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location, navigate]);

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorNotice error={query.error} />;
  const detail = query.data;
  const { source, kind, events } = detail;
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['lead-source', id] });
    await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
  };
  const act = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: c.title, to: '/app/settings/lead-sources' }]}
        title={source.name}
        description={
          <span className="lead-head-meta">
            {source.name !== kind.label && <span>{kind.label}</span>}
            <Lozenge appearance={statusAppearance[source.status]}>{c.status[source.status]}</Lozenge>
            <span>{c.leadsReceived(source.leadCount)}</span>
          </span>
        }
        actions={
          <>
            {source.status !== 'not_connected' && source.status !== 'unavailable' && (
              <Button
                isLoading={busy === 'test'}
                onClick={() =>
                  void act('test', async () => {
                    const res = await api<{ leadId: string | null; message: string | null }>(`/api/lead-sources/${source.id}/test`, { method: 'POST' });
                    setTestResult(res);
                    await queryClient.invalidateQueries({ queryKey: ['leads'] });
                  })
                }
              >
                {c.sendTest}
              </Button>
            )}
            <Button isLoading={busy === 'pause'} onClick={() => void act('pause', async () => void (await api(`/api/lead-sources/${source.id}`, { method: 'PATCH', json: { paused: !source.paused } })))}>
              {source.paused ? c.resume : c.pause}
            </Button>
          </>
        }
      />
      <div className="stack">
        <ErrorNotice error={error} />
        {testResult && (
          <SectionMessage appearance={testResult.leadId ? 'success' : 'warning'}>
            <p>
              {testResult.leadId ? c.testSent : testResult.message}{' '}
              {testResult.leadId && <Link to={`/app/leads/${testResult.leadId}`}>{c.openLead}</Link>}
            </p>
          </SectionMessage>
        )}
        {source.paused && <SectionMessage appearance="information"><p>{c.pausedNote}</p></SectionMessage>}
        {source.status === 'attention' && source.lastError && (
          <SectionMessage appearance="warning">
            <p>{source.lastError}</p>
          </SectionMessage>
        )}

        <Panel title={c.howItWorks}>
          <p>{kind.api}</p>
        </Panel>

        <Panel title={c.steps}>
          {kind.connect === 'meta' && <MetaSetup detail={detail} refresh={refresh} />}
          {kind.connect === 'google' && <GoogleSetup source={source} googleKey={detail.googleKey} />}
          {kind.connect === 'form' && <FormSetup source={source} refresh={refresh} />}
          {kind.connect === 'api' && <ApiSetup source={source} apiKey={apiKey} />}
          {kind.connect === 'indiamart' && <IndiaMartSetup source={source} refresh={refresh} />}
          {kind.connect === 'webhook' && <WebhookSetup source={source} kindKey={kind.key} label={kind.label} />}
          {kind.connect === 'email' && <EmailSetup source={source} portal={kind.label} />}
        </Panel>

        {kind.alsoWebhook && (
          <Panel title={c.webhookUrl}>
            <WebhookSetup source={source} kindKey={kind.key} label={kind.label} />
          </Panel>
        )}
        {kind.alsoEmail && (
          <Panel title={c.emailAddress}>
            <EmailSetup source={source} portal={kind.label} />
          </Panel>
        )}

        <Panel title={c.activity}>
          {events.length === 0 ? (
            <p className="muted">{c.noActivity}</p>
          ) : (
            <ul className="row-list">
              {events.map((e) => (
                <li key={e.id} className="delivery">
                  <span className="delivery-head">
                    <Lozenge appearance={e.outcome === 'created' ? 'success' : e.outcome === 'merged' || e.outcome === 'test' ? 'inprogress' : 'removed'}>{c.outcome[e.outcome] ?? e.outcome}</Lozenge>
                    <span className="muted">{formatDateTime(e.receivedAt)}</span>
                  </span>
                  {e.summary && <span>{e.summary}</span>}
                  {e.message && <span className="muted delivery-message">{e.message}</span>}
                  {e.leadId && e.leadNumber && <Link to={`/app/leads/${e.leadId}`}>{leadNumber(e.leadNumber)}</Link>}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={labels.common.edit}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (name === null || !name.trim()) return;
              void act('name', async () => {
                await api(`/api/lead-sources/${source.id}`, { method: 'PATCH', json: { name } });
                setName(null);
              });
            }}
          >
            <TextField id="source-name" label={c.name} value={name ?? source.name} onChange={setName} required />
            <div className="form-actions">
              <Button type="submit" isLoading={busy === 'name'} isDisabled={name === null || name === source.name}>
                {labels.common.save}
              </Button>
              {kind.connect !== 'meta' && (
                <Button iconBefore={AddIcon} onClick={() => setConfirm('rotate')}>
                  {c.newLink}
                </Button>
              )}
              <Button appearance="subtle" onClick={() => setConfirm('remove')}>
                {c.remove}
              </Button>
            </div>
          </form>
        </Panel>
      </div>
      <ModalTransition>
        {confirm === 'remove' && (
          <Confirm
            danger
            title={c.removeTitle}
            body={c.removeBody}
            action={c.remove}
            onClose={() => setConfirm(null)}
            onConfirm={async () => {
              await api(`/api/lead-sources/${source.id}`, { method: 'DELETE' });
              await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
              unsaved.release();
              navigate('/app/settings/lead-sources', { replace: true });
            }}
          />
        )}
        {confirm === 'rotate' && (
          <Confirm
            title={c.newLinkTitle}
            body={c.newLinkBody}
            action={c.newLink}
            onClose={() => setConfirm(null)}
            onConfirm={async () => {
              const res = await api<{ apiKey: string | null }>(`/api/lead-sources/${source.id}/rotate`, { method: 'POST' });
              if (res.apiKey) setApiKey(res.apiKey);
              await refresh();
            }}
          />
        )}
      </ModalTransition>
    </>
  );
}
