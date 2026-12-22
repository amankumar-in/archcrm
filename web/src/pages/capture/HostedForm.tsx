import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { ConsentFields } from '../../components/ConsentFields';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { ApiError } from '../../lib/api';
import { consentAnswers } from '../../lib/consent';
import { labels } from '../../labels';

const c = labels.capture;

interface LandingPage {
  headline: string | null;
  subheadline: string | null;
  points: string[];
  photos: string[];
  whatsApp: string | null;
  logo: string | null;
}

/** The landing page around a form (HubSpot landing pages): the firm's promise and work beside the form. */
function LandingShell({ landing, firmName, children }: { landing: LandingPage; firmName: string; children: React.ReactNode }) {
  return (
    <div className="landing">
      <header className="landing-hero">
        {landing.logo ? <img className="landing-logo" src={`${API_URL}${landing.logo}`} alt={firmName} /> : <p className="landing-firm">{firmName}</p>}
        {landing.headline && <h1 className="landing-title">{landing.headline}</h1>}
        {landing.subheadline && <p className="landing-sub">{landing.subheadline}</p>}
        {landing.points.length > 0 && (
          <ul className="landing-points">
            {landing.points.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        {landing.whatsApp && (
          <a className="btn-link" href={`https://wa.me/${landing.whatsApp}`} target="_blank" rel="noopener noreferrer">
            {labels.capture.landingWhatsApp}
          </a>
        )}
      </header>
      <div className="landing-body">
        <div className="hosted-form landing-form">{children}</div>
        {landing.photos.length > 0 && (
          <div className="landing-photos">
            {landing.photos.map((src) => (
              <img key={src} src={`${API_URL}${src}`} alt={labels.capture.landingPhoto(firmName)} loading="lazy" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface PublicForm {
  page?: LandingPage | null;
  form: { firmName: string; title: string; intro: string | null; fields: string[]; submitLabel: string; thankYou: string; consent: string | null; offers: string | null; questions?: Question[]; stepTitles?: string[] };
  options: Record<'service' | 'propertyType' | 'configuration' | 'budget', string[]>;
}

/** A question from the form builder: the firm's own lead field or a free question, on a step, maybe conditional. */
interface Question {
  id: string;
  label: string;
  type: 'text' | 'long_text' | 'number' | 'date' | 'select' | 'checkbox';
  options: string[];
  required: boolean;
  step: number;
  showIf: { id: string; value: string } | null;
}

const trackingKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'landing_page', 'referrer'];
const picklists = ['service', 'propertyType', 'configuration', 'budget'] as const;
const fieldNames: Record<string, string> = { propertyType: 'property_type' };

/** A firm's enquiry form, shared as a link or embedded on its website. No sign-in. */
export function HostedForm() {
  const { token = '' } = useParams();
  const [params] = useSearchParams();
  const embedded = params.get('embed') === '1';
  const url = `${API_URL}/api/capture/forms/${encodeURIComponent(token)}`;
  const query = useQuery({
    queryKey: ['hosted-form', token],
    queryFn: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? 'This form is not available.');
      return (await res.json()) as PublicForm;
    },
    retry: false,
  });
  const tracking = useMemo(() => {
    const t: Record<string, string> = {};
    for (const key of trackingKeys) {
      const v = params.get(key);
      if (v) t[key] = v;
    }
    if (!embedded) {
      if (!t.landing_page) t.landing_page = window.location.href;
      if (!t.referrer && document.referrer) t.referrer = document.referrer;
    }
    return t;
  }, [params, embedded]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [step, setStep] = useState(1);
  const [offers, setOffers] = useState(false);

  const landing = !embedded && query.data?.page ? query.data.page : null;
  const page = (body: React.ReactNode) =>
    landing ? <LandingShell landing={landing} firmName={query.data!.form.firmName}>{body}</LandingShell> : <div className={embedded ? 'hosted-form hosted-form-embedded' : 'hosted-form'}>{body}</div>;
  if (query.isPending) return page(<Loading />);
  if (query.isError) return page(<SectionMessage appearance="warning"><p>{(query.error as Error).message}</p></SectionMessage>);
  const { form, options } = query.data;
  const set = (key: string) => (v: string | null) => setValues((old) => ({ ...old, [key]: v ?? '' }));
  const questions = form.questions ?? [];
  const steps = Math.max(1, ...questions.map((q) => q.step));
  // Conditional logic: a question shows only when the answer it depends on matches.
  const shown = (q: Question) => !q.showIf || (q.showIf.id.startsWith('builtin:') ? values[q.showIf.id.slice(8)] : values[`q_${q.showIf.id}`]) === q.showIf.value;
  const onStep = (n: number) => questions.filter((q) => q.step === n && shown(q));
  const checkStep = (n: number) => {
    const next: Record<string, string> = {};
    if (n === 1) {
      if (!values.name?.trim()) next.name = 'Enter your name.';
      if (!/\d{10}/.test((values.phone ?? '').replace(/\D/g, ''))) next.phone = 'Enter your 10-digit mobile number.';
    }
    for (const q of onStep(n)) if (q.required && !values[`q_${q.id}`]?.trim()) next[`q_${q.id}`] = 'Answer this question.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const questionInput = (q: Question) => {
    const key = `q_${q.id}`;
    const common = { id: `hf-${key}`, label: q.label, required: q.required, error: errors[key] };
    if (q.type === 'select') return <SelectField key={key} {...common} clearable options={q.options.map((o) => ({ key: o, label: o }))} value={values[key] || null} onChange={set(key)} />;
    if (q.type === 'checkbox') return <SelectField key={key} {...common} clearable options={[{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }]} value={values[key] || null} onChange={set(key)} />;
    if (q.type === 'long_text') return <TextAreaField key={key} {...common} value={values[key] ?? ''} onChange={set(key)} rows={3} />;
    return <TextField key={key} {...common} type={q.type === 'date' ? 'date' : 'text'} inputMode={q.type === 'number' ? 'decimal' : undefined} value={values[key] ?? ''} onChange={set(key)} />;
  };

  if (done) {
    return page(
      <SectionMessage appearance="success" title={form.firmName}>
        <p>{done}</p>
      </SectionMessage>,
    );
  }

  return page(
    <form
      className="form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!checkStep(step)) return;
        // Multi-step: Next until the last step, then send.
        if (step < steps) {
          setStep(step + 1);
          return;
        }
        setSending(true);
        setError(null);
        try {
          const payload: Record<string, string> = { ...tracking, company_website: honeypot, ...consentAnswers(form, offers) };
          for (const [key, value] of Object.entries(values)) if (value.trim()) payload[fieldNames[key] ?? key] = value.trim();
          const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          const body = await res.json().catch(() => null);
          if (!res.ok) throw new ApiError(res.status, body?.code ?? 'error', body?.message ?? labels.common.errorGeneric);
          setDone(body?.message ?? form.thankYou);
        } catch (err) {
          setError(err as Error);
        } finally {
          setSending(false);
        }
      }}
    >
      <header className="hosted-form-head">
        {!landing && <p className="muted">{form.firmName}</p>}
        <h1 className="hosted-form-title">{form.title}</h1>
        {form.intro && <p>{form.intro}</p>}
      </header>
      <ErrorNotice error={error} />
      {steps > 1 && <p className="muted">{c.stepOf(step, steps, step > 1 ? (form.stepTitles?.[step - 2] ?? '') : '')}</p>}
      {step === 1 && (
        <>
      <TextField id="hf-name" label="Name" required value={values.name ?? ''} onChange={set('name')} autoComplete="name" error={errors.name} />
      <TextField id="hf-phone" label="Mobile number" required type="tel" inputMode="tel" autoComplete="tel" value={values.phone ?? ''} onChange={set('phone')} error={errors.phone} />
      {form.fields.includes('email') && <TextField id="hf-email" label={c.fieldLabels.email!} type="email" inputMode="email" autoComplete="email" value={values.email ?? ''} onChange={set('email')} />}
      {form.fields.includes('city') && <TextField id="hf-city" label={c.fieldLabels.city!} autoComplete="address-level2" value={values.city ?? ''} onChange={set('city')} />}
      {form.fields.includes('locality') && <TextField id="hf-locality" label={c.fieldLabels.locality!} value={values.locality ?? ''} onChange={set('locality')} />}
      {picklists
        .filter((key) => form.fields.includes(key))
        .map((key) => (
          <SelectField key={key} id={`hf-${key}`} label={c.fieldLabels[key]!} clearable options={options[key].map((label) => ({ key: label, label }))} value={values[key] || null} onChange={set(key)} />
        ))}
      {form.fields.includes('message') && <TextAreaField id="hf-message" label={c.fieldLabels.message!} value={values.message ?? ''} onChange={set('message')} rows={3} />}
        </>
      )}
      {onStep(step).map(questionInput)}
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="hf-website">Website</label>
        <input id="hf-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.currentTarget.value)} />
      </div>
      {step === steps && <ConsentFields wording={form} offers={offers} onOffers={setOffers} />}
      <div className="quick-actions">
        {step > 1 && <Button onClick={() => setStep(step - 1)}>{c.back}</Button>}
        <Button type="submit" appearance="primary" isLoading={sending} shouldFitContainer={steps === 1}>
          {step < steps ? c.next : form.submitLabel}
        </Button>
      </div>
    </form>,
  );
}
