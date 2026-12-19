import { company, site, whatsappLink } from './content';
import { DemoForm } from './forms';
import { usePageMeta } from './meta';

export function ContactPage() {
  usePageMeta(site.contactUs, site.heroBody, '/contact');
  const wa = whatsappLink();
  const rows = [
    wa && { label: 'WhatsApp', value: company.whatsapp!, href: wa, external: true },
    company.phone && { label: 'Phone', value: company.phone, href: `tel:${company.phone.replace(/\s/g, '')}` },
    company.email && { label: 'Email', value: company.email, href: `mailto:${company.email}` },
    company.address && { label: 'Office', value: company.address },
  ].filter(Boolean) as { label: string; value: string; href?: string; external?: boolean }[];
  return (
    <section className="site-section">
      <div className="site-container site-split">
        <div className="site-split-text">
          <h1 className="site-display site-display-page">{site.contactUs}</h1>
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
        </div>
        <DemoForm />
      </div>
    </section>
  );
}
