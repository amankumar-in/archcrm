// Pieces of the quotation page: tier switch, tier comparison, brand picker per line, catalogue picker,
// Zoho's "What's next?" banner and the quotation's history.
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Select from '@atlaskit/select';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { lineAmount, quoteTotals } from '../../lib/quote-math';
import { brandsFor, inr0, inr2, pickForTier, rateFor, type Catalogue, type LibraryItem, type Tier } from '../../lib/quotations';
import { units } from '../../lib/quote-math';
import { labels } from '../../labels';

const t = labels.quotes;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

/** Segmented tier switch with each tier's package rate for the chosen work. */
export function TierPicker({ tiers, value, onChange, rates, workTypeId, disabled }: { tiers: Tier[]; value: string; onChange: (id: string) => void; rates: Catalogue['rates']; workTypeId: string; disabled?: boolean }) {
  return (
    <div className="field">
      <span className="field-label" id="tier-picker-label">{t.tier}</span>
      <div className="tier-switch" role="radiogroup" aria-labelledby="tier-picker-label">
        {tiers.map((x) => {
          const r = rateFor(rates, workTypeId || null, x.id);
          return (
            <button key={x.id} type="button" role="radio" aria-checked={value === x.id} className={`tier-switch-option${value === x.id ? ' is-selected' : ''}`} onClick={() => onChange(x.id)} disabled={disabled}>
              <span className="tier-switch-name">{x.name}</span>
              {r?.ratePerSqft ? <span className="tier-switch-rate">{t.perSqft(inr0(r.ratePerSqft))}</span> : null}
            </button>
          );
        })}
      </div>
      {!tiers.some((x) => x.id === value) && <span className="field-hint">{t.tierNone}</span>}
    </div>
  );
}

interface CompareRow {
  material: string;
  libraryItemId: string;
  description: string;
  quantity: number;
  rate: number;
  discountPercent: number;
  gstRate: number;
  section: string;
}

/** The same quotation priced at every tier, as a side-by-side summary (premium vs economy). */
export function CompareTiers({ catalogue, rows, currentTier, workTypeId, firmState, placeOfSupply, onUse }: { catalogue: Catalogue; rows: CompareRow[]; currentTier: string; workTypeId: string; firmState: string | null; placeOfSupply: string | null; onUse: (tierId: string) => void }) {
  const items = catalogue.items.filter((i) => i.active);
  const tiers = catalogue.tiers.filter((x) => x.active);
  const work = catalogue.workTypes.find((w) => w.id === workTypeId);
  const columns = tiers.map((tier) => {
    const priced = rows.map((r) => {
      if (r.material) {
        const pick = pickForTier(items, r.material, tier.id);
        return pick ? { ...r, rate: pick.rate, gstRate: Number(pick.gstRate), brand: pick.brand } : { ...r, brand: null };
      }
      const cur = rateFor(catalogue.rates, workTypeId || null, currentTier || null);
      const next = rateFor(catalogue.rates, workTypeId || null, tier.id);
      const curName = catalogue.tiers.find((x) => x.id === currentTier)?.name;
      if (work && curName && next?.ratePerSqft && r.description.startsWith(`${work.name}, ${curName} package`) && (!cur || cur.ratePerSqft === r.rate)) return { ...r, rate: next.ratePerSqft, brand: null };
      return { ...r, brand: null };
    });
    const totals = quoteTotals(priced, firmState, placeOfSupply);
    const brands = [...new Set(priced.map((p) => p.brand).filter((b): b is string => Boolean(b)))];
    return { tier, totals, brands };
  });
  const base = columns.find((c) => c.tier.id === currentTier)?.totals.total ?? 0;
  if (!rows.length) return null;
  return (
    <Panel title={t.compareTiers} className="compare-tiers">
      <div className="compare-grid">
        {columns.map(({ tier, totals, brands }) => {
          const diff = totals.total - base;
          const current = tier.id === currentTier;
          return (
            <section key={tier.id} className={`compare-col${current ? ' is-current' : ''}`} aria-label={tier.name}>
              <header className="compare-head">
                <span className="compare-name">{tier.name}</span>
                {current && <span className="tier-tag">{t.compareCurrent}</span>}
              </header>
              <span className="compare-total">{inr0(totals.total)}</span>
              <span className={`compare-diff${diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : ''}`}>{current || !base ? '\u00a0' : `${diff > 0 ? '+' : '−'} ${inr0(Math.abs(diff))}`}</span>
              <ul className="compare-brands">
                {brands.slice(0, 6).map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {!current && (
                <Button spacing="compact" onClick={() => onUse(tier.id)}>
                  {t.compareUse}
                </Button>
              )}
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

/** Swap the brand of a material line: the tier's brands first, then others with their tier named. */
export function BrandPicker({ items, tiers, material, tierId, value, onPick, id }: { items: LibraryItem[]; tiers: Tier[]; material: string; tierId: string; value: string; onPick: (item: LibraryItem) => void; id: string }) {
  const options = brandsFor(items, material, tierId || null).map((i) => ({
    value: i.id,
    label: `${i.brand ?? i.description} · ${inr2(i.rate)}/${unitLabel(i.unit)}${i.tierId && i.tierId !== tierId ? ` · ${t.otherTier(tiers.find((x) => x.id === i.tierId)?.name ?? '')}` : ''}`,
  }));
  if (options.length < 2) return null;
  return (
    <div className="brand-picker">
      <Select
        inputId={id}
        // The rate has its own box on the line; it is only needed to compare brands in the list.
        formatOptionLabel={(o, { context }) => (context === 'value' ? o.label.split(' · ')[0] : o.label)}
        aria-label={`${t.changeBrand}: ${material}`}
        spacing="compact"
        options={options}
        value={options.find((o) => o.value === value) ?? null}
        placeholder={t.changeBrand}
        onChange={(o) => {
          const item = items.find((i) => i.id === o?.value);
          if (item) onPick(item);
        }}
        menuPosition="fixed"
        menuPortalTarget={document.body}
        classNamePrefix="modal-select"
      />
    </div>
  );
}

export function SaveTemplateDialog({ quoteId, defaultName, hasArea, onClose, onSaved }: { quoteId: string; defaultName: string; hasArea: boolean; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(defaultName);
  const [perSqft, setPerSqft] = useState(hasArea);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.saveAsTemplate}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="tpl-name" label={t.templateName} required value={name} onChange={setName} />
          {hasArea && <Checkbox label={t.templatePerSqft} isChecked={perSqft} onChange={(e) => setPerSqft(e.currentTarget.checked)} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/api/quotations/${quoteId}/save-as-template`, { method: 'POST', json: { name, perSqft } });
              onSaved();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.saveAsTemplate}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export { lineAmount };
