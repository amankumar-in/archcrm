import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { home, homeFaq, planComparison, plans, pricing } from './content';
import { usePageMeta } from './meta';
import { PlanCards } from './plans';
import { CallBand, Faq, PageHeader } from './sections';

/** Pricing as HubSpot and Zoho lay it out: plan cards, a full comparison table, then the FAQ. */
export function PricingPage() {
  usePageMeta(pricing.title, pricing.intro, '/pricing');
  return (
    <>
      <PageHeader title={pricing.title} lead={pricing.intro} />
      <section className="site-section site-section-tight">
        <div className="site-container">
          <PlanCards headingLevel="h2" />
        </div>
      </section>

      <section className="home-chapter home-ground-surface" id="compare">
        <div className="site-container">
          <h2 className="home-h2">{pricing.compareTitle}</h2>
          <div className="compare-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col"><span className="visually-hidden">Feature</span></th>
                  {plans.map((p) => (
                    <th key={p.key} scope="col">{p.name}</th>
                  ))}
                </tr>
              </thead>
              {planComparison.map((g) => (
                <tbody key={g.group}>
                  <tr className="compare-group">
                    <th scope="colgroup" colSpan={plans.length + 1}>{g.group}</th>
                  </tr>
                  {g.rows.map((r) => (
                    <tr key={r.label}>
                      <th scope="row">{r.label}</th>
                      {r.values.map((v, i) => (
                        <td key={plans[i]!.key}>
                          {v === true ? (
                            <CheckMarkIcon label="Included" color="currentColor" />
                          ) : v === false ? (
                            <span className="compare-no" aria-label="Not included">–</span>
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <section className="home-chapter" id="faq">
        <div className="site-container home-faq">
          <h2 className="home-h2">{home.faqTitle}</h2>
          <Faq items={homeFaq} />
        </div>
      </section>

      <CallBand />
    </>
  );
}
