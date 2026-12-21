import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { SelectField, TextAreaField, TextField } from '../components/fields';
import { ErrorNotice } from '../components/common';
import { api, ApiError } from '../lib/api';
import { Link } from 'react-router';
import { site } from './content';

/** Same choices as the API (api/src/routes/public.ts). */
const teamSizes = ['Just me', '2 to 10', '11 to 25', '26 to 50', 'More than 50'];

function utm() {
  const p = new URLSearchParams(window.location.search);
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  const found = keys.filter((k) => p.get(k)).map((k) => `${k}=${p.get(k)}`);
  return found.length ? found.join('&') : undefined;
}

export function DemoForm({ showTitle = true, askTime = false }: { showTitle?: boolean; askTime?: boolean }) {
  const [v, setV] = useState({ name: '', firm: '', email: '', phone: '', city: '', teamSize: '', preferredTime: '', message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof v) => (value: string | null) => setV((s) => ({ ...s, [k]: value ?? '' }));

  if (done) {
    return (
      <div className="site-form">
        <SectionMessage appearance="success" title={site.demoThanksTitle}>
          <p>{site.demoThanksBody}</p>
        </SectionMessage>
      </div>
    );
  }

  return (
    <form
      className="site-form"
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
              city: v.city || undefined,
              teamSize: v.teamSize || undefined,
              preferredTime: v.preferredTime || undefined,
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
      {showTitle && <Heading size="medium" as="h2">{site.requestDemo}</Heading>}
      <ErrorNotice error={error} />
      <div className="form-grid">
        <TextField id="d-name" label="Your name" required value={v.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField id="d-firm" label="Firm name" required value={v.firm} onChange={set('firm')} error={errors.firm} autoComplete="organization" />
        <TextField id="d-email" label="Work email" required type="email" inputMode="email" value={v.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField id="d-phone" label="Mobile" required type="tel" inputMode="tel" value={v.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
        <TextField id="d-city" label="City" value={v.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
        <SelectField id="d-team" label="Team size" value={v.teamSize || null} onChange={set('teamSize')} options={teamSizes.map((t) => ({ key: t, label: t }))} error={errors.teamSize} />
      </div>
      {askTime && (
        <SelectField id="d-time" label={site.demoTimeLabel} value={v.preferredTime || null} onChange={set('preferredTime')} options={site.demoTimes.map((t) => ({ key: t, label: t }))} error={errors.preferredTime} />
      )}
      <TextAreaField id="d-message" label="Anything we should know? (optional)" value={v.message} onChange={set('message')} />
      <input className="visually-hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={v.website} onChange={(e) => set('website')(e.currentTarget.value)} />
      <p className="site-fine">
        {site.demoConsent} <Link to="/privacy">Privacy policy</Link>
      </p>
      <div>
        <Button type="submit" appearance="primary" isLoading={saving} shouldFitContainer>{site.requestDemo}</Button>
      </div>
    </form>
  );
}
