import { Link } from 'react-router';
import { Photo } from './media';
import { CtaBand, PageHeader } from './sections';

const beliefs = [
  { title: 'Built for one industry', body: 'Words like BHK, carpet area, site visit, booking advance and snag list are part of the product, not custom fields you set up yourself.' },
  { title: 'Phone first', body: 'Sales staff and site supervisors spend their day away from a desk. Every screen works on a phone.' },
  { title: 'Honest about what is ready', body: 'We describe only what works today. Everything else is on our public roadmap, in the order studios ask for it.' },
  { title: 'Your data stays yours', body: 'Each firm’s records are kept separate, and only the people you invite can see them.' },
];

export function AboutPage() {
  return (
    <>
      <PageHeader title="We build software for the people who design India’s homes" lead="Interior designers and architects win work on trust and follow-up. Most still run sales on WhatsApp, Excel and memory. ArchCRM gives them one place for every enquiry, site visit and task." />
      <section className="site-section site-section-tight">
        <div className="site-container site-about-photos">
          <Photo name="livingBengaluru" className="site-about-photo" sizes="(width >= 64rem) 60vw, 100vw" eager />
          <Photo name="materialBoard" className="site-about-photo" sizes="(width >= 64rem) 40vw, 100vw" eager />
        </div>
      </section>
      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">What we believe</h2>
          <div className="site-beliefs">
            {beliefs.map((b) => (
              <article key={b.title}>
                <h3 className="site-h3">{b.title}</h3>
                <p>{b.body}</p>
              </article>
            ))}
          </div>
          <p className="site-body-lg site-measure">
            See <Link to="/features">what ArchCRM does today</Link> and <Link to="/features#roadmap">what we are building next</Link>.
          </p>
        </div>
      </section>
      <CtaBand title="Talk to us about your studio" body="We are happy to show ArchCRM with your own projects and answer every question." />
    </>
  );
}
