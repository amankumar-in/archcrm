import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { brandIcons } from './brand-icons';
import { leadSources, site } from './content';
import { DemoForm } from './forms';
import { ScreenCard } from './home-media';
import { usePageMeta } from './meta';

const v = `?v=${__SITE_V__}`;

/**
 * Demo request, laid out like HubSpot's and Salesforce's: on the left what the demo covers, what happens after
 * the form is sent, a real screen and the lead sources' marks; on the right the form.
 */
export function DemoPage() {
  usePageMeta(site.requestDemo, site.demoLead, '/demo');
  const marks = leadSources.filter((s) => s.icon || s.logo);
  return (
    <section className="site-section demo-page">
      <div className="site-container demo-grid">
        <div className="demo-about">
          <h1 className="site-display site-display-page">{site.requestDemo}</h1>
          <p className="site-lead">{site.demoLead}</p>
          <h2 className="demo-sub">{site.demoCoversTitle}</h2>
          <ul className="demo-covers">
            {site.demoCovers.map((c) => (
              <li key={c}>
                <CheckMarkIcon label="" color="currentColor" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
          <h2 className="demo-sub">{site.demoNextTitle}</h2>
          <ol className="demo-steps">
            {site.demoNext.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
          <div className="demo-shot">
            <ScreenCard name="deals" />
          </div>
          <h2 className="demo-sub">{site.demoSourcesTitle}</h2>
          <ul className="demo-marks">
            {marks.map((s) => {
              const brand = s.icon ? brandIcons[s.icon] : null;
              return (
                <li key={s.name}>
                  {brand ? (
                    <svg viewBox="0 0 24 24" role="img" aria-label={s.name}>
                      <path d={brand.path} fill={brand.hex} />
                    </svg>
                  ) : (
                    s.logo && <img src={`/site/home/logos/${s.logo.file}${v}`} width={s.logo.w} height={s.logo.h} alt={s.name} loading="lazy" />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="demo-form">
          <DemoForm showTitle={false} askTime />
        </div>
      </div>
    </section>
  );
}
