import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { useState } from 'react';
import { Link } from 'react-router';
import { inr, plans, pricing, yearlySaving } from './content';

/**
 * The plan cards, as HubSpot and Zoho lay them out: a billing toggle, then one card per plan with its
 * line, price, a button and what it includes. Used on the homepage and the pricing page.
 */
export function PlanCards({ headingLevel = 'h3' }: { headingLevel?: 'h2' | 'h3' }) {
  const [yearly, setYearly] = useState(true);
  const Heading = headingLevel;
  return (
    <div className="plans">
      <div className="plans-toggle" role="group" aria-label="Billing period">
        <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>
          {pricing.monthly}
        </button>
        <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
          {pricing.yearly}
          <span className="plans-save">{`Save up to ${yearlySaving}%`}</span>
        </button>
      </div>
      <ul className="plans-grid">
        {plans.map((p) => (
          <li key={p.key} id={p.key} className={p.recommended ? 'plan is-recommended' : 'plan'}>
            {p.recommended && <span className="plan-tag">{pricing.recommended}</span>}
            <Heading className="plan-name">{p.name}</Heading>
            <p className="plan-line">{p.line}</p>
            <p className="plan-price">
              <span className="plan-amount">{`${inr(yearly ? p.yearly : p.monthly)}*`}</span>
              <span className="plan-unit">{yearly ? pricing.priceUnit : pricing.priceUnitMonthly}</span>
            </p>
            <Link to={`/signup?plan=${p.key}`} className={p.recommended ? 'site-btn site-btn-primary site-btn-block' : 'site-btn site-btn-block'}>
              {pricing.planButton}
            </Link>
            {p.plus && <p className="plan-plus">{p.plus}</p>}
            <ul className="plan-features">
              {p.features.map((f) => (
                <li key={f}>
                  <CheckMarkIcon label="" color="currentColor" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="plans-foot">
        <span>{pricing.trial}</span>
        <span>{pricing.tax}</span>
      </p>
    </div>
  );
}
