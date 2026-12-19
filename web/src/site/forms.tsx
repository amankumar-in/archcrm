import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { SelectField, TextAreaField, TextField } from '../components/fields';
import { ErrorNotice } from '../components/common';
import { api, ApiError } from '../lib/api';
import { useFirmTypes } from '../pages/auth/fields';
import { site } from './content';

const teamSizes = ['Just me', '2 to 10', '11 to 25', '26 to 50', 'More than 50'].map((t) => ({ key: t, label: t }));

function utm() {
  const p = new URLSearchParams(window.location.search);
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  const found = keys.filter((k) => p.get(k)).map((k) => `${k}=${p.get(k)}`);
  return found.length ? found.join('&') : undefined;
}

export function DemoForm() {
  const firmTypes = (useFirmTypes().data?.firmTypes ?? []).map((f) => ({ key: f.key, label: f.label }));
  const [v, setV] = useState({ name: '', firm: '', email: '', phone: '', city: '', teamSize: null as string | null, firmType: null as string | null, message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof v) => (value: string | null) => setV((s) => ({ ...s, [k]: value ?? '' }));

  if (done) {
    return (
      <div className="panel site-form">
        <SectionMessage appearance="success" title={site.demoThanksTitle}>
          <p>{site.demoThanksBody}</p>
        </SectionMessage>
      </div>
    );
  }

  return (
    <form
      className="panel site-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        setErrors({});
        try {
          await api('/api/public/demo-requests', {
            method: 'POST',
            json: {
              ...v,
              teamSize: v.teamSize || undefined,
              firmType: v.firmType || undefined,
              city: v.city || undefined,
              message: v.message || undefined,
              utm: utm(),
            },
          });
          setDone(true);
        } catch (err) {
          if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.path, f.message])));
          else setError(err as Error);
        } finally {
          setSaving(false);
        }
      }}
    >
      <Heading size="medium" as="h2">{site.requestDemo}</Heading>
      <ErrorNotice error={error} />
      <div className="form-grid">
        <TextField id="d-name" label="Your name" required value={v.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField id="d-firm" label="Firm name" required value={v.firm} onChange={set('firm')} error={errors.firm} autoComplete="organization" />
        <TextField id="d-email" label="Work email" required type="email" inputMode="email" value={v.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField id="d-phone" label="Mobile" required type="tel" inputMode="tel" value={v.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
        <TextField id="d-city" label="City" value={v.city} onChange={set('city')} autoComplete="address-level2" />
        <SelectField id="d-team" label="Team size" options={teamSizes} value={v.teamSize} onChange={set('teamSize')} />
        <SelectField id="d-type" label="Type of firm" options={firmTypes} value={v.firmType} onChange={set('firmType')} />
      </div>
      <TextAreaField id="d-message" label="What would you like to see?" value={v.message} onChange={set('message')} />
      <input className="visually-hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={v.website} onChange={(e) => set('website')(e.currentTarget.value)} />
      <div>
        <Button type="submit" appearance="primary" isLoading={saving}>{site.requestDemo}</Button>
      </div>
    </form>
  );
}

export function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done) return <p className="site-fine">{site.newsletterDone}</p>;
  return (
    <form
      className="site-inline-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await api('/api/public/newsletter', { method: 'POST', json: { email } });
          setDone(true);
        } catch (err) {
          setError(err instanceof ApiError && err.fields[0] ? err.fields[0].message : (err as Error).message);
        }
      }}
    >
      <Textfield aria-label="Email address" placeholder="you@yourfirm.in" type="email" value={email} onChange={(e) => setEmail(e.currentTarget.value)} isInvalid={Boolean(error)} />
      <Button type="submit">{site.subscribe}</Button>
      {error && <p className="text-danger site-inline-error">{error}</p>}
    </form>
  );
}
