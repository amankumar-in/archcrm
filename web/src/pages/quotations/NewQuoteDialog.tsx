import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { inr0, rateFor, useQuoteCatalogue } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.quotes;

/** One choice in a radio group, drawn as a card (Zoho's template picker, Buildertrend's estimate start). */
export function ChoiceCard({ selected, onSelect, title, meta, children, disabled }: { selected: boolean; onSelect: () => void; title: ReactNode; meta?: ReactNode; children?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className={`choice-card${selected ? ' is-selected' : ''}`} onClick={onSelect} disabled={disabled}>
      <span className="choice-card-head">
        <span className="choice-card-title">{title}</span>
        {selected && (
          <span className="choice-card-tick">
            <CheckCircleIcon label="" color="currentColor" />
          </span>
        )}
      </span>
      {meta && <span className="choice-card-meta">{meta}</span>}
      {children && <span className="choice-card-body">{children}</span>}
    </button>
  );
}

export function NewQuoteDialog({ dealId, onClose }: { dealId?: string; onClose: () => void }) {
  const catalogue = useQuoteCatalogue();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cat = catalogue.data;
  const workTypes = (cat?.workTypes ?? []).filter((w) => w.active);
  const tiers = (cat?.tiers ?? []).filter((x) => x.active);
  const [workTypeId, setWorkTypeId] = useState<string | null>(null);
  const [tierId, setTierId] = useState<string | null>(null);
  const [pricing, setPricing] = useState<'itemised' | 'package'>('itemised');
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const work = workTypes.find((w) => w.id === workTypeId) ?? workTypes[0];
  const tier = tiers.find((x) => x.id === tierId) ?? tiers[Math.min(1, tiers.length - 1)];
  const templates = (cat?.templates ?? []).filter((tp) => tp.active && (!work || !tp.workTypeId || tp.workTypeId === work.id));
  const template = templateId === 'blank' ? null : (templates.find((tp) => tp.id === templateId) ?? templates[0] ?? null);
  const areaNum = Number(area.replace(/,/g, '')) || 0;
  const packageRate = work && tier && cat ? rateFor(cat.rates, work.id, tier.id) : undefined;
  const basis = t.areaBasis[work?.areaBasis ?? 'built_up'] ?? '';

  const create = async () => {
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await api<{ quotation: { id: string } }>('/api/quotations', {
        method: 'POST',
        json: {
          dealId,
          workTypeId: work?.id ?? null,
          tierId: tier?.id ?? null,
          area: areaNum || null,
          pricing,
          templateId: pricing === 'itemised' ? (template?.id ?? null) : null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      await queryClient.invalidateQueries({ queryKey: ['deal'] });
      navigate(`/app/quotations/${res.quotation.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setFieldErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} width="large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.newTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        {catalogue.isPending ? (
          <Loading />
        ) : (
          <div className="new-quote">
            <ErrorNotice error={error ?? catalogue.error} />
            <section className="new-quote-step" aria-labelledby="nq-work">
              <h3 id="nq-work" className="new-quote-label">{t.workType}</h3>
              <div className="chip-radio" role="radiogroup" aria-labelledby="nq-work">
                {workTypes.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    role="radio"
                    aria-checked={w.id === work?.id}
                    className={`chip-radio-option${w.id === work?.id ? ' is-selected' : ''}`}
                    onClick={() => {
                      setWorkTypeId(w.id);
                      setTemplateId(null);
                    }}
                  >
                    {w.name}
                  </button>
                ))}
              </div>
            </section>

            <section className="new-quote-step" aria-labelledby="nq-tier">
              <h3 id="nq-tier" className="new-quote-label">{t.tier}</h3>
              <div className="choice-grid choice-grid-tiers" role="radiogroup" aria-labelledby="nq-tier">
                {tiers.map((x) => {
                  const r = work && cat ? rateFor(cat.rates, work.id, x.id) : undefined;
                  return (
                    <ChoiceCard
                      key={x.id}
                      selected={x.id === tier?.id}
                      onSelect={() => setTierId(x.id)}
                      title={x.name}
                      meta={r?.ratePerSqft ? <span className="tier-rate">{t.perSqft(inr0(r.ratePerSqft))}</span> : <span className="muted">{t.noRate}</span>}
                    >
                      {r?.inclusions ?? x.description}
                    </ChoiceCard>
                  );
                })}
              </div>
            </section>

            <div className="new-quote-row">
              <section className="new-quote-step" aria-labelledby="nq-pricing">
                <h3 id="nq-pricing" className="new-quote-label">{t.pricing}</h3>
                <div className="choice-grid" role="radiogroup" aria-labelledby="nq-pricing">
                  <ChoiceCard selected={pricing === 'itemised'} onSelect={() => setPricing('itemised')} title={t.pricingItemised}>
                    {t.pricingItemisedHint}
                  </ChoiceCard>
                  <ChoiceCard selected={pricing === 'package'} onSelect={() => setPricing('package')} title={t.pricingPackage}>
                    {t.pricingPackageHint}
                  </ChoiceCard>
                </div>
              </section>
              <div className="new-quote-area">
                <TextField id="nq-area" label={t.area} inputMode="decimal" value={area} onChange={setArea} hint={t.areaHint(basis)} error={fieldErrors.area} />
                {pricing === 'package' && (
                  <div className="estimate-box" aria-live="polite">
                    <span className="estimate-label">{t.estimate}</span>
                    <span className="estimate-value">{packageRate?.ratePerSqft && areaNum ? inr0(packageRate.ratePerSqft * areaNum) : '—'}</span>
                    <span className="estimate-hint">{t.estimateHint}</span>
                  </div>
                )}
              </div>
            </div>

            {pricing === 'itemised' && (
              <section className="new-quote-step" aria-labelledby="nq-template">
                <h3 id="nq-template" className="new-quote-label">{t.startFrom}</h3>
                <div className="choice-grid" role="radiogroup" aria-labelledby="nq-template">
                  {templates.map((tp) => (
                    <ChoiceCard key={tp.id} selected={template?.id === tp.id} onSelect={() => setTemplateId(tp.id)} title={tp.name} meta={t.templateLines(tp.lineCount, tp.sections.slice(0, 4).join(', '))}>
                      {tp.description}
                    </ChoiceCard>
                  ))}
                  <ChoiceCard selected={template === null} onSelect={() => setTemplateId('blank')} title={t.blank}>
                    {t.blankHint}
                  </ChoiceCard>
                </div>
              </section>
            )}
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={catalogue.isPending} onClick={() => void create()}>
          {t.create}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
