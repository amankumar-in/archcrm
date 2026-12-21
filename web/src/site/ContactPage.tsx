import { company, site, whatsappLink } from './content';
import { DemoForm } from './forms';
import { usePageMeta } from './meta';
import { PageHeader } from './sections';

/** Contact page: Sales and Support side by side with how and when to reach each, then the demo form. */
export function ContactPage() {
  usePageMeta(site.contactUs, site.contactLead, '/contact');
  const wa = whatsappLink();
  const tel = company.phone ? `tel:${company.phone.replace(/\s/g, '')}` : null;
  return (
    <>
      <PageHeader title={site.contactUs} lead={site.contactLead} />
      <section className="site-section site-section-tight">
        <div className="site-container contact-cards">
          <article className="contact-card">
            <h2 className="contact-card-title">{site.salesTitle}</h2>
            <p className="contact-card-for">{site.salesFor}</p>
            <dl className="contact-card-list">
              {company.phone && tel && (
                <div>
                  <dt>{site.phoneAndWhatsapp}</dt>
                  <dd>
                    <a href={tel}>{company.phone}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Hours</dt>
                <dd>{site.hours}</dd>
              </div>
            </dl>
            <div className="contact-card-actions">
              {tel && <a href={tel} className="site-btn site-btn-primary">Call</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="site-btn">WhatsApp</a>}
              <a href="#demo" className="site-btn">{site.requestDemo}</a>
            </div>
          </article>
          <article className="contact-card">
            <h2 className="contact-card-title">{site.supportTitle}</h2>
            <p className="contact-card-for">{site.supportFor}</p>
            <dl className="contact-card-list">
              {company.email && (
                <div>
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${company.email}`}>{company.email}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Hours</dt>
                <dd>{site.hours}</dd>
              </div>
            </dl>
            <div className="contact-card-actions">
              {company.email && <a href={`mailto:${company.email}`} className="site-btn site-btn-primary">Email support</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="site-btn">WhatsApp</a>}
            </div>
          </article>
        </div>
      </section>
      <section className="home-chapter home-ground-surface" id="demo">
        <div className="site-container contact-demo">
          <DemoForm askTime />
        </div>
      </section>
    </>
  );
}
