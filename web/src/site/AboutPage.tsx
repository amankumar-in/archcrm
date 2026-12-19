import { usePageMeta } from './meta';
import { Link } from 'react-router';
import { Photo } from './media';
import { CtaBand, PageHeader } from './sections';

const beliefs = [
  { title: 'Built for one industry', body: 'Words like BHK, carpet area, site visit, booking advance and snag list are part of the product, not custom fields you set up yourself.' },
  { title: 'Phone first', body: 'Sales staff and site supervisors spend their day away from a desk. Every screen works on a phone.' },
  { title: 'Honest about what is ready', body: 'We describe only what works today. Everything else is on our public roadmap, in the order studios ask for it.' },
  { title: 'Your data stays yours', body: 'Each firm’s records are kept separate, and only the people you invite can see them.' },
];

const audiences = [
  { photo: 'livingKochi' as const, title: 'Interior designers', body: 'Full home interiors, modular kitchens and wardrobes. Track every enquiry from the first call to the booking advance.' },
  { photo: 'siteDrawings' as const, title: 'Architects', body: 'New houses, villas and offices. Keep site visits, measurements and client follow-ups in one place.' },
  { photo: 'diningKitchen' as const, title: 'Design and build firms', body: 'Sales, design and site teams on the same records, each seeing only what their role allows.' },
];

export function AboutPage() {
  usePageMeta('About', 'ArchCRM builds software for the interior designers and architects who design India’s homes.', '/about');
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
      <section className="site-section site-section-alt">
        <div className="site-container">
          <h2 className="site-h2 site-measure">Made for the way design firms in India work</h2>
          <div className="site-audiences">
            {audiences.map((a) => (
              <article key={a.title} className="site-audience">
                <Photo name={a.photo} className="site-audience-photo" sizes="(width >= 64rem) 33vw, 100vw" />
                <h3 className="site-h3">{a.title}</h3>
                <p>{a.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CtaBand title="Talk to us about your studio" body="We are happy to show ArchCRM with your own projects and answer every question." />
    </>
  );
}
