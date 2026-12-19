import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { TextAreaField, TextField } from '../components/fields';
import { ErrorNotice } from '../components/common';
import { api, ApiError } from '../lib/api';
import { Link } from 'react-router';
import { site } from './content';

function utm() {
  const p = new URLSearchParams(window.location.search);
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  const found = keys.filter((k) => p.get(k)).map((k) => `${k}=${p.get(k)}`);
  return found.length ? found.join('&') : undefined;
}

export function DemoForm() {
  const [v, setV] = useState({ name: '', firm: '', email: '', phone: '', message: '', website: '' });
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
      <Heading size="medium" as="h2">Book a demo</Heading>
      <ErrorNotice error={error} />
      <div className="form-grid">
        <TextField id="d-name" label="Your name" required value={v.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField id="d-firm" label="Firm name" required value={v.firm} onChange={set('firm')} error={errors.firm} autoComplete="organization" />
        <TextField id="d-email" label="Work email" required type="email" inputMode="email" value={v.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField id="d-phone" label="Mobile" required type="tel" inputMode="tel" value={v.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
      </div>
      <TextAreaField id="d-message" label="Anything we should know? (optional)" value={v.message} onChange={set('message')} />
      <input className="visually-hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={v.website} onChange={(e) => set('website')(e.currentTarget.value)} />
      <p className="site-fine">We use these details only to contact you about ArchCRM. See our <Link to="/privacy">privacy policy</Link>.</p>
      <div>
        <Button type="submit" appearance="primary" isLoading={saving} shouldFitContainer>Book my demo</Button>
      </div>
    </form>
  );
}
