import { usePageMeta } from './meta';
import { company, whatsappLink } from './content';
import { DemoForm } from './forms';
import { PageHeader } from './sections';

export function ContactPage() {
  usePageMeta('Contact', 'Questions about ArchCRM, pricing or moving your data? Leave your details and we will call you back within one working day.', '/contact');
  const wa = whatsappLink();
  const rows = [
    wa && { label: 'WhatsApp', value: company.whatsapp!, href: wa, external: true },
    company.phone && { label: 'Phone', value: company.phone, href: `tel:${company.phone.replace(/\s/g, '')}` },
    company.email && { label: 'Email', value: company.email, href: `mailto:${company.email}` },
    company.address && { label: 'Office', value: company.address },
  ].filter(Boolean) as { label: string; value: string; href?: string; external?: boolean }[];

  return (
    <>
      <PageHeader title="Talk to us" lead="Questions about ArchCRM, pricing or moving your data? Leave your details and we will call you back within one working day." />
      <section className="site-section site-section-tight">
        <div className="site-container site-split">
          <div className="site-split-text">
            {rows.length > 0 && (
              <dl className="site-contact-list">
                {rows.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>{r.href ? <a href={r.href} {...(r.external ? { target: '_blank', rel: 'noreferrer' } : {})}>{r.value}</a> : r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="site-body-lg">Support hours: {company.supportHours}.</p>
            <p className="site-body-lg">Already a customer? Mention your firm name so we can find your account quickly.</p>
          </div>
          <DemoForm />
        </div>
      </section>
    </>
  );
}
