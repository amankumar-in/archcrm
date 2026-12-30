import { createPortal } from 'react-dom';
import { Tabs } from '../../ui/Tabs';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ListSearch, NoSearchMatch } from '../../components/ListSearch';
// Quotation catalogue (Zoho Books Items + Price Lists, tailored for builders): materials with a brand
// and rate per tier, package rates per sq ft, base templates, and the firm's kinds of work and tiers.
import Button, { IconButton, LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { StarStarredIcon as StarIcon, AddIcon } from '../../ui/icons';
import { StarUnstarredIcon as StarUnIcon } from '../../ui/icons';
import { ArrowUpIcon, ChevronDownIcon } from '../../ui/icons';
import { ArrowDownIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { Fragment, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField, MoneyField } from '../../components/fields';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { units } from '../../lib/quote-math';
import { inr0, inrFull, rateFor, useQuoteCatalogue, useQuoteOptions, type Catalogue as Cat, type LibraryItem, type Tier, type WorkType } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { VendorSelect } from '../purchase/pickers';
import { settleAmount } from '../../lib/money';

const t = labels.catalogue;
const tq = labels.quotes;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const tabKeys = ['items', 'rates', 'templates', 'setup'] as const;
type Tab = (typeof tabKeys)[number];
const num = (s: string) => Number(s.replace(/,/g, '').replace('−', '-')) || 0;

export function Catalogue() {
  const isMobile = useIsMobile();
  const query = useQuoteCatalogue();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (tabKeys as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'items';
  const cat = query.data;
  /** Each section puts its main button in the page's top right corner, where every page has it. */
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  return (
    <>
      <PageHeader title={t.title} actions={<span ref={setCorner} className="quick-actions" />} />
      <Tabs label={t.title} value={tab} onChange={(k) => setParams(k === 'items' ? {} : { tab: k })} tabs={tabKeys.map((k) => ({ key: k, label: (isMobile ? t.tabsPhone : t.tabs)[k]! }))} />
      <ErrorNotice error={query.error} />
      {!cat ? <Loading /> : tab === 'items' ? <ItemsTab cat={cat} corner={corner} /> : tab === 'rates' ? <RatesTab cat={cat} /> : tab === 'templates' ? <TemplatesTab cat={cat} corner={corner} /> : <SetupTab cat={cat} />}
    </>
  );
}

// ---------------- Items and brands ----------------

function ItemsTab({ cat, corner }: { cat: Cat; corner: HTMLElement | null }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [tier, setTier] = useState<string | null>(null);
  const [work, setWork] = useState<string | null>(null);
  const [vendor, setVendor] = useState<string | null>(null);
  const [editing, setEditing] = useState<LibraryItem | Partial<LibraryItem> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const tierName = (id: string | null) => cat.tiers.find((x) => x.id === id)?.name ?? t.allTiers;
  const needle = search.trim().toLowerCase();
  const shown = cat.items.filter(
    (i) =>
      (!needle || `${i.material ?? ''} ${i.brand ?? ''} ${i.description} ${i.hsnSac ?? ''} ${i.category} ${i.vendorName ?? ''}`.toLowerCase().includes(needle)) &&
      (!category || i.category === category) &&
      (!tier || i.tierId === tier || i.tierId === null) &&
      (!work || i.workTypeId === work || i.workTypeId === null) &&
      (!vendor || (vendor === 'none' ? !i.vendorId : i.vendorId === vendor)),
  );
  const vendors = [...new Map(cat.items.flatMap((i) => (i.vendorId ? [[i.vendorId, i.vendorName ?? '']] as const : []))).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const categories = [...new Set(cat.items.map((i) => i.category).filter(Boolean))];
  // Materials, each with its brands, inside categories.
  const groups = useMemo(() => {
    const byCat = new Map<string, Map<string, LibraryItem[]>>();
    for (const i of shown) {
      const c = i.category || tq.unsectioned;
      const m = i.material ?? i.description;
      if (!byCat.has(c)) byCat.set(c, new Map());
      const mats = byCat.get(c)!;
      mats.set(m, [...(mats.get(m) ?? []), i]);
    }
    return [...byCat.entries()];
  }, [shown]);
  const tierPos = (id: string | null) => (id ? (cat.tiers.find((x) => x.id === id)?.position ?? 99) : -1);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
  const prefer = async (i: LibraryItem) => {
    try {
      await api(`/api/quote-items/${i.id}/prefer`, { method: 'POST' });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const toggle = (ids: string[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  // A column nothing shown would fill is left out.
  const listed = groups.flatMap(([, mats]) => [...mats.values()]);
  const hasMargin = listed.some((b) => b.some((i) => i.purchaseRate && i.rate));
  const hasChoice = listed.some((b) => b.some((i) => i.material && b.filter((x) => x.tierId === i.tierId).length > 1));

  return (
    <div className="stack">
      <ErrorNotice error={error} />
      <div className="cat-toolbar">
        <ListSearch aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
        <TextSelect label={labels.quotes.category} options={[{ key: '', label: t.allCategories }, ...categories.map((c) => ({ key: c, label: c }))]} value={category ?? ''} onChange={(v) => setCategory(v || null)} />
        <TextSelect label={t.tier} options={[{ key: '', label: t.allTiers }, ...cat.tiers.map((x) => ({ key: x.id, label: x.name }))]} value={tier ?? ''} onChange={(v) => setTier(v || null)} />
        <TextSelect label={t.work} options={[{ key: '', label: t.allWork }, ...cat.workTypes.map((x) => ({ key: x.id, label: x.name }))]} value={work ?? ''} onChange={(v) => setWork(v || null)} />
        {vendors.length > 0 && <TextSelect label={t.vendor} options={[{ key: '', label: t.allVendors }, ...vendors.map(([key, label]) => ({ key, label })), { key: 'none', label: t.noVendor }]} value={vendor ?? ''} onChange={(v) => setVendor(v || null)} />}
        {corner && createPortal(<>{selected.size > 0 && can('quotations.edit') && <Button onClick={() => setBulkOpen(true)}>{`${t.bulkRate} (${selected.size})`}</Button>}
          {can('quotations.create') && (
            <Button appearance="primary" onClick={() => setEditing({ active: true, preferred: false })}>
              {t.addItem}
            </Button>
          )}</>, corner)}
      </div>
      {groups.length === 0 ? (
        <NoSearchMatch q={search.trim()} onClear={() => setSearch('')} />
      ) : (
        <div className="cat-panel">
          <div className={`cat-table${hasMargin ? '' : ' no-margin'}${hasChoice ? '' : ' no-star'}`} role="table" aria-label={t.title}>
            <div className="cat-row cat-head" role="row">
              <span role="columnheader" className="cat-check" />
              <span role="columnheader">{t.item}</span>
              <span role="columnheader" className="cat-hide-sm">{t.tier}</span>
              <span role="columnheader" className="num">{t.rate}</span>
              {hasMargin && <span role="columnheader" className="num cat-hide-sm">{t.margin}</span>}
              <span role="columnheader" className="cat-hide-sm">{tq.gst}</span>
              <span role="columnheader" className="cat-hide-sm">{tq.hsn}</span>
              {hasChoice && <span role="columnheader" className="cat-star cat-hide-sm">{t.preferred}</span>}
            </div>
            {groups.map(([category, mats]) => (
              <div key={category} role="rowgroup" aria-label={category}>
                <h2 className="cat-category">{category}</h2>
              {[...mats.entries()].map(([material, brands]) => {
                const ids = brands.map((b) => b.id);
                const all = ids.every((id) => selected.has(id));
                return (
                  <Fragment key={material}>
                    {/* An item without brands is its own row, not a heading over itself. */}
                    {brands.some((b) => b.material) && <div className="cat-row cat-material" role="row">
                      <span className="cat-check">
                        <Checkbox aria-label={material} isChecked={all} isIndeterminate={!all && ids.some((id) => selected.has(id))} onChange={(e) => toggle(ids, e.currentTarget.checked)} />
                      </span>
                      <span className="cat-material-name">
                        <span className="strong">{material}</span>
                        <span className="muted">{` · ${unitLabel(brands[0]!.unit)}`}</span>
                      </span>
                      {can('quotations.create') && brands[0]?.material && (
                        <Button
                          spacing="compact"
                          onClick={() => setEditing({ material: brands[0]!.material, category: brands[0]!.category, unit: brands[0]!.unit, hsnSac: brands[0]!.hsnSac, gstRate: brands[0]!.gstRate, workTypeId: brands[0]!.workTypeId, active: true, preferred: false })}
                        >
                          {t.addBrand}
                        </Button>
                      )}
                    </div>}
                    {[...brands]
                      .sort((a, b) => tierPos(a.tierId) - tierPos(b.tierId) || a.rate - b.rate)
                      .map((i) => {
                        const margin = i.purchaseRate && i.rate ? Math.round(((i.rate - i.purchaseRate) / i.rate) * 100) : null;
                        return (
                          <div key={i.id} className={`cat-row cat-brand${i.material ? ' is-under' : ''}${i.active ? '' : ' is-inactive'}`} role="row">
                            <span className="cat-check">
                              <Checkbox aria-label={i.brand ?? i.description} isChecked={selected.has(i.id)} onChange={(e) => toggle([i.id], e.currentTarget.checked)} />
                            </span>
                            <span role="cell" className="cat-brand-name">
                              <button type="button" className="link-button" onClick={() => setEditing(i)} disabled={!can('quotations.edit')}>
                                {i.brand ?? i.description}
                              </button>
                              {!i.active && <span className="muted">{` · ${t.inactive}`}</span>}
                              {(i.vendorName || i.leadDays !== null) && <span className="cell-sub">{[i.vendorName, i.leadDays !== null && t.leadTime(i.leadDays)].filter(Boolean).join(' · ')}</span>}
                            </span>
                            <span role="cell" className="cat-tier">{i.tierId ? tierName(i.tierId) : ''}</span>
                            <span role="cell" className="num strong">{`${inrFull(Number(i.rate))} / ${unitLabel(i.unit)}`}</span>
                            {hasMargin && <span role="cell" className="num cat-hide-sm">{margin === null ? '' : `${margin}%`}</span>}
                            <span role="cell" className="cat-hide-sm">{`${Number(i.gstRate)}%`}</span>
                            <span role="cell" className="cat-hide-sm">{i.hsnSac ?? ''}</span>
                            {hasChoice && <span role="cell" className="cat-star cat-hide-sm">
                              {/* A choice only where the tier has more than one brand. */}
                              {i.material && brands.filter((b) => b.tierId === i.tierId).length > 1 && (
                                <IconButton
                                  appearance="subtle"
                                  spacing="compact"
                                  label={i.preferred ? t.preferred : t.makePreferred}
                                  isTooltipDisabled={false}
                                  icon={(p) => (i.preferred ? <StarIcon {...p} color="var(--ds-icon-accent-yellow)" /> : <StarUnIcon {...p} />)}
                                  onClick={() => !i.preferred && void prefer(i)}
                                  isDisabled={!can('quotations.edit')}
                                />
                              )}
                            </span>}
                          </div>
                        );
                      })}
                  </Fragment>
                );
              })}
              </div>
            ))}
          </div>
          <p className="t-detail">{t.starterNote}</p>
        </div>
      )}
      {editing && <ItemModal cat={cat} item={editing} onClose={() => setEditing(null)} />}
      {bulkOpen && (
        <BulkRateModal
          ids={[...selected]}
          onClose={() => setBulkOpen(false)}
          onDone={async () => {
            setBulkOpen(false);
            setSelected(new Set());
            await refresh();
          }}
        />
      )}
    </div>
  );
}

function ItemModal({ cat, item, onClose }: { cat: Cat; item: LibraryItem | Partial<LibraryItem>; onClose: () => void }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const options = useQuoteOptions().data;
  const rates = options?.gstRates ?? [0, 5, 18, 40];
  const isNew = !('id' in item) || !item.id;
  // An item saved without a brand list has only its description: that is its name.
  const plain = !isNew && !item.material;
  // "Add brand" opens this window on an item that already has a name: it says so and starts at the brand.
  const forBrand = isNew && Boolean(item.material);
  const [added, setAdded] = useState(0);
  const [v, setV] = useState({
    material: item.material ?? '',
    brand: item.brand ?? '',
    category: item.category ?? '',
    description: item.description ?? '',
    tierId: item.tierId ?? '',
    workTypeId: item.workTypeId ?? '',
    unit: item.unit ?? 'nos',
    rate: item.rate ? String(item.rate) : '',
    purchaseRate: item.purchaseRate ? String(item.purchaseRate) : '',
    gstRate: String(item.gstRate !== undefined ? Number(item.gstRate) : rates.includes(18) ? 18 : rates[0]),
    hsnSac: item.hsnSac ?? '',
    sku: item.sku ?? '',
    vendor: item.vendorId ? { id: item.vendorId, label: item.vendorName ?? '' } : null,
    productUrl: item.productUrl ?? '',
    leadDays: item.leadDays === null || item.leadDays === undefined ? '' : String(item.leadDays),
    preferred: item.preferred ?? false,
    active: item.active ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const rateOptions = [...new Set([...rates, Number(v.gstRate)])].sort((a, b) => a - b).map((r) => ({ key: String(r), label: `${r}%` }));
  const save = async (another = false) => {
    setErrors({});
    setError(null);
    if (!(plain ? v.description : v.material).trim()) return setErrors({ name: t.nameNeeded });
    setBusy(true);
    try {
      const { vendor, ...fields } = v;
      const json = {
        ...fields,
        // "plywood" and "Plywood" are one category: the spelling already in the list is kept.
        category: cat.items.map((i) => i.category).find((c) => c?.toLowerCase() === v.category.trim().toLowerCase()) ?? v.category.trim(),
        vendorId: vendor?.id ?? null,
        productUrl: v.productUrl.trim() || null,
        leadDays: v.leadDays.trim() ? num(v.leadDays) : null,
        description: v.description || [v.material, v.brand].filter(Boolean).join(', '),
        material: v.material || null,
        brand: v.brand || null,
        tierId: v.tierId || null,
        workTypeId: v.workTypeId || null,
        hsnSac: v.hsnSac || null,
        sku: v.sku || null,
        rate: num(v.rate),
        purchaseRate: v.purchaseRate ? num(v.purchaseRate) : null,
        gstRate: Number(v.gstRate),
      };
      if (isNew) await api('/api/quote-items', { method: 'POST', json });
      else await api(`/api/quote-items/${(item as LibraryItem).id}`, { method: 'PATCH', json });
      await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
      if (!another) return onClose();
      // A price list is entered many rows at a time: the next one keeps the unit, GST, tier and category.
      toast(t.itemAdded);
      setAdded((n) => n + 1);
      setV({ ...v, material: '', brand: '', description: '', rate: '', purchaseRate: '', sku: '', productUrl: '', preferred: false });
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>{forBrand ? t.addBrand : isNew ? t.addItem : t.editItem}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="cat-item-form"
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <div className="form-grid" key={added}>
            <TextField id="ci-mat" label={t.itemName} required autoFocus={isNew && !forBrand} value={plain ? v.description : v.material} onChange={(name) => setV(plain ? { ...v, description: name } : { ...v, material: name })} error={errors.name} />
            {!plain && <TextField id="ci-brand" label={t.brand} autoFocus={forBrand} value={v.brand} onChange={(brand) => setV({ ...v, brand })} />}
            <MoneyField id="ci-rate" label={t.rate} value={v.rate} onChange={(rate) => setV({ ...v, rate })} error={errors.rate} />
            <SelectField id="ci-unit" label={tq.unit} options={options?.units ?? []} value={v.unit} onChange={(unit) => setV({ ...v, unit: unit ?? 'nos' })} />
            <SelectField id="ci-gst" label={tq.gst} options={rateOptions} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '18' })} />
            <SelectField id="ci-tier" label={t.tier} options={[{ key: '', label: tq.anyTier }, ...cat.tiers.map((x) => ({ key: x.id, label: x.name }))]} value={v.tierId} onChange={(tierId) => setV({ ...v, tierId: tierId ?? '' })} />
          </div>
          {!plain && <TextAreaField id="ci-desc" label={t.description} value={v.description} onChange={(description) => setV({ ...v, description })} error={errors.description} rows={2} />}
          <div className="folds">
            <details className="fold" open={Object.keys(errors).some((k) => ['purchaseRate', 'productUrl', 'leadDays'].includes(k)) || undefined}>
              <summary>
                <span className="fold-title">{t.moreFields}</span>
                <span className="fill" />
                <ChevronDownIcon label="" size="small" color="currentColor" />
              </summary>
              <div className="form-grid">
                <TextField id="ci-cat" label={labels.quotes.category} value={v.category} onChange={(category) => setV({ ...v, category })} suggestions={[...new Set(cat.items.map((i) => i.category).filter((c): c is string => Boolean(c)))]} />
                <SelectField id="ci-work" label={t.work} options={[{ key: '', label: t.allWork }, ...cat.workTypes.map((x) => ({ key: x.id, label: x.name }))]} value={v.workTypeId} onChange={(workTypeId) => setV({ ...v, workTypeId: workTypeId ?? '' })} />
                <TextField id="ci-hsn" label={tq.hsn} value={v.hsnSac} onChange={(hsnSac) => setV({ ...v, hsnSac })} />
                <TextField id="ci-sku" label={t.sku} value={v.sku} onChange={(sku) => setV({ ...v, sku })} />
                {can('costs.view') && <TextField id="ci-prate" label={t.purchaseRate} inputMode="decimal" value={v.purchaseRate} onChange={(purchaseRate) => setV({ ...v, purchaseRate })} error={errors.purchaseRate} />}
                {can('costs.view') && <VendorSelect id="ci-vendor" label={t.vendor} value={v.vendor} onChange={(x) => setV({ ...v, vendor: x ? { id: x.id, label: x.label } : null })} />}
                <TextField id="ci-lead" label={t.leadDays} inputMode="numeric" value={v.leadDays} onChange={(leadDays) => setV({ ...v, leadDays })} error={errors.leadDays} />
                {can('costs.view') && <TextField id="ci-url" label={t.productUrl} type="url" value={v.productUrl} onChange={(productUrl) => setV({ ...v, productUrl })} error={errors.productUrl} />}
              </div>
            </details>
          </div>
          <div className="quick-actions">
            {!plain && <Checkbox label={t.preferredBrand} isChecked={v.preferred} onChange={(e) => setV({ ...v, preferred: e.currentTarget.checked })} />}
            <Checkbox label={t.active} isChecked={v.active} onChange={(e) => setV({ ...v, active: e.currentTarget.checked })} />
          </div>
        </form>
      </ModalBody>
      <ModalFooter>
        {!isNew && can('quotations.delete') && (
          <Button
            appearance="subtle"
            onClick={async () => {
              await api(`/api/quote-items/${(item as LibraryItem).id}`, { method: 'DELETE' });
              await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        {isNew && <Button isDisabled={busy} onClick={() => void save(true)}>{t.saveAnother}</Button>}
        <Button type="submit" form="cat-item-form" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function BulkRateModal({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: () => void }) {
  const [percent, setPercent] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.bulkRateTitle(ids.length)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="bulk-pct" label={t.bulkRatePercent} inputMode="decimal" value={percent} onChange={setPercent} hint={t.bulkRateHint} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!num(percent)}
          onClick={async () => {
            setBusy(true);
            try {
              await api('/api/quote-items/bulk-rate', { method: 'POST', json: { ids, percent: num(percent) } });
              onDone();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.bulkRate}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

// ---------------- Package rates ----------------

function RatesTab({ cat }: { cat: Cat }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const tiers = cat.tiers;
  const types = cat.workTypes;
  const [grid, setGrid] = useState<Record<string, { rate: string; inclusions: string }>>(() =>
    Object.fromEntries(types.flatMap((w) => tiers.map((x) => {
      const r = rateFor(cat.rates, w.id, x.id);
      return [`${w.id}:${x.id}`, { rate: r?.ratePerSqft ? String(r.ratePerSqft) : '', inclusions: r?.inclusions ?? '' }];
    }))),
  );
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const rates = Object.entries(grid)
        .filter(([, v]) => v.rate || v.inclusions)
        .map(([k, v]) => {
          const [workTypeId, tierId] = k.split(':');
          return { workTypeId, tierId, ratePerSqft: num(v.rate), inclusions: v.inclusions || null };
        });
      await api('/api/quote-tier-rates', { method: 'PUT', json: { rates } });
      await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
      toast(t.ratesSaved);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={t.ratesTitle} actions={can('quotations.edit') && <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{t.saveRates}</Button>}>
      <div className="stack">
        <ErrorNotice error={error} />
        <div className="rate-matrix-wrap">
          <table className="rate-matrix">
            <thead>
              <tr>
                <th scope="col">{t.work}</th>
                {tiers.map((x) => (
                  <th key={x.id} scope="col">{x.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {types.map((w) => (
                <tr key={w.id}>
                  <th scope="row">
                    <span className="strong">{w.name}</span>
                    <span className="muted rate-matrix-basis">{tq.areaBasis[w.areaBasis]}</span>
                  </th>
                  {tiers.map((x) => {
                    const key = `${w.id}:${x.id}`;
                    const cell = grid[key] ?? { rate: '', inclusions: '' };
                    return (
                      <td key={x.id}>
                        <div className="rate-cell">
                          <Textfield
                            aria-label={`${w.name}, ${x.name}`}
                            isCompact
                            inputMode="decimal"
                            value={cell.rate}
                            isDisabled={!can('quotations.edit')}
                            onChange={(e) => setGrid({ ...grid, [key]: { ...cell, rate: e.currentTarget.value } })}
                            onBlur={() => setGrid((g) => (g[key] ? { ...g, [key]: { ...g[key]!, rate: settleAmount(g[key]!.rate) } } : g))}
                            elemBeforeInput={<span className="input-affix">₹</span>}
                            elemAfterInput={<span className="input-affix">{t.perSqftShort}</span>}
                          />
                          {open === key ? (
                            <TextAreaField id={`inc-${key}`} label={t.inclusions} value={cell.inclusions} onChange={(inclusions) => setGrid({ ...grid, [key]: { ...cell, inclusions } })} />
                          ) : (
                            <button type="button" className={cell.inclusions ? 'rate-cell-text' : 'link-button rate-cell-inc'} aria-label={`${t.inclusions}, ${w.name}, ${x.name}`} disabled={!can('quotations.edit')} onClick={() => setOpen(key)}>
                              {cell.inclusions || t.addInclusions}
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}

// ---------------- Templates ----------------

function TemplatesTab({ cat, corner }: { cat: Cat; corner: HTMLElement | null }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<Error | null>(null);
  const workName = (id: string | null) => cat.workTypes.find((w) => w.id === id)?.name ?? t.allTiers;
  return (
    <div className="stack">
      <div className="cat-toolbar">
        {corner && createPortal(<>{can('quotations.create') && <LinkButton appearance="primary" href="/app/quotations/catalogue/templates/new">{t.newTemplate}</LinkButton>}</>, corner)}
      </div>
      <ErrorNotice error={error} />
      <ul className="template-grid">
        {cat.templates.map((tp) => (
          <li key={tp.id} className={`template-card${tp.active ? '' : ' is-inactive'}`}>
            <Link to={`/app/quotations/catalogue/templates/${tp.id}`} className="template-card-main">
              <span className="template-card-work">{workName(tp.workTypeId)}</span>
              <span className="template-card-name">{tp.name}</span>
              <span className="template-card-desc">{tp.description}</span>
              <span className="template-card-meta">{tq.templateLines(tp.lineCount, tp.sections.slice(0, 5).join(', '))}</span>
            </Link>
            <span className="template-card-actions">
              {can('quotations.create') && (
                <Button
                  spacing="compact"
                  onClick={async () => {
                    try {
                      const res = await api<{ template: { id: string } }>(`/api/quote-templates/${tp.id}/duplicate`, { method: 'POST' });
                      await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
                      navigate(`/app/quotations/catalogue/templates/${res.template.id}`);
                    } catch (e) {
                      setError(e as Error);
                    }
                  }}
                >
                  {t.duplicate}
                </Button>
              )}
              {can('quotations.delete') && (
                <Button
                  spacing="compact"
                  appearance="subtle"
                  onClick={async () => {
                    if (!(await askConfirm({ title: `${labels.common.delete} ${tp.name}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
                    await api(`/api/quote-templates/${tp.id}`, { method: 'DELETE' });
                    await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
                  }}
                >
                  {labels.common.delete}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {confirmDialog}
    </div>
  );
}

// ---------------- Work types and tiers ----------------

function SetupTab({ cat }: { cat: Cat }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [editType, setEditType] = useState<Partial<WorkType> | null>(null);
  const [editTier, setEditTier] = useState<Partial<Tier> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
  const move = async (index: number, dir: -1 | 1) => {
    const ids = cat.tiers.map((x) => x.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j]!, ids[index]!];
    try {
      await api('/api/quote-tiers/order', { method: 'POST', json: { ids } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <div className="setup-grid">
      <ErrorNotice error={error} />
      <Panel title={t.tiers} actions={can('quotations.edit') && <Button iconBefore={AddIcon} onClick={() => setEditTier({ active: true })}>{t.addTier}</Button>}>
        <p className="muted">{t.tiersHint}</p>
        <ol className="setup-list">
          {cat.tiers.map((x, i) => (
            <li key={x.id} className={`setup-item${x.active ? '' : ' is-inactive'}`}>
              <button type="button" className="setup-item-main" onClick={() => setEditTier(x)} disabled={!can('quotations.edit')}>
                <span className="strong">{x.name}</span>
                <span className="muted">{x.description}</span>
              </button>
              {can('quotations.edit') && (
                <span className="setup-item-actions">
                  <IconButton appearance="subtle" spacing="compact" label={t.moveUp} icon={ArrowUpIcon} isDisabled={i === 0} onClick={() => void move(i, -1)} />
                  <IconButton appearance="subtle" spacing="compact" label={t.moveDown} icon={ArrowDownIcon} isDisabled={i === cat.tiers.length - 1} onClick={() => void move(i, 1)} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title={t.workTypes} actions={can('quotations.edit') && <Button iconBefore={AddIcon} onClick={() => setEditType({ active: true, areaBasis: 'built_up', gstRate: 18 })}>{t.addWorkType}</Button>}>
        <ul className="setup-list">
          {cat.workTypes.map((w) => (
            <li key={w.id} className={`setup-item${w.active ? '' : ' is-inactive'}`}>
              <button type="button" className="setup-item-main" onClick={() => setEditType(w)} disabled={!can('quotations.edit')}>
                <span className="strong">{w.name}</span>
                <span className="muted">{[tq.areaBasis[w.areaBasis], w.sac ? `SAC ${w.sac}` : null, `GST ${Number(w.gstRate)}%`].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      {editTier && (
        <SimpleModal
          title={editTier.id ? editTier.name ?? t.tiers : t.addTier}
          onClose={() => setEditTier(null)}
          onDelete={
            editTier.id && can('quotations.delete')
              ? async () => {
                  if (!(await askConfirm({ title: `${labels.common.delete} ${editTier.name}?`, body: t.deleteTierBody, action: labels.common.delete, danger: true }))) return false;
                  await api(`/api/quote-tiers/${editTier.id}`, { method: 'DELETE' });
                  await refresh();
                  return true;
                }
              : undefined
          }
          initial={{ name: editTier.name ?? '', description: editTier.description ?? '', active: editTier.active ?? true }}
          fields={[{ key: 'name', label: t.name, required: true }, { key: 'description', label: t.description, area: true }]}
          onSave={async (v) => {
            const json = { name: v.name, description: v.description || null, active: v.active };
            if (editTier.id) await api(`/api/quote-tiers/${editTier.id}`, { method: 'PATCH', json });
            else await api('/api/quote-tiers', { method: 'POST', json });
            await refresh();
          }}
        />
      )}
      {editType && (
        <SimpleModal
          title={editType.id ? editType.name ?? t.workTypes : t.addWorkType}
          onClose={() => setEditType(null)}
          onDelete={
            editType.id && can('quotations.delete')
              ? async () => {
                  if (!(await askConfirm({ title: `${labels.common.delete} ${editType.name}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return false;
                  await api(`/api/quote-work-types/${editType.id}`, { method: 'DELETE' });
                  await refresh();
                  return true;
                }
              : undefined
          }
          initial={{ name: editType.name ?? '', areaBasis: editType.areaBasis ?? 'built_up', sac: editType.sac ?? '', gstRate: String(Number(editType.gstRate ?? 18)), active: editType.active ?? true }}
          fields={[
            { key: 'name', label: t.name, required: true },
            { key: 'areaBasis', label: t.areaBasis, options: Object.entries(tq.areaBasis).map(([key, label]) => ({ key, label })) },
            { key: 'sac', label: t.sac },
            { key: 'gstRate', label: t.gst, options: (cat.workTypes.length ? [0, 5, 18, 40] : [18]).map((r) => ({ key: String(r), label: `${r}%` })) },
          ]}
          onSave={async (v) => {
            const json = { name: v.name, areaBasis: v.areaBasis, sac: v.sac || null, gstRate: Number(v.gstRate), active: v.active };
            if (editType.id) await api(`/api/quote-work-types/${editType.id}`, { method: 'PATCH', json });
            else await api('/api/quote-work-types', { method: 'POST', json });
            await refresh();
          }}
        />
      )}
      {confirmDialog}
    </div>
  );
}

type FieldSpec = { key: string; label: string; required?: boolean; area?: boolean; options?: Array<{ key: string; label: string }> };
function SimpleModal({
  title,
  initial,
  fields,
  onSave,
  onClose,
  onDelete,
}: {
  title: string;
  initial: Record<string, string | boolean>;
  fields: FieldSpec[];
  onSave: (v: Record<string, string> & { active: boolean }) => Promise<void>;
  onClose: () => void;
  onDelete?: () => Promise<boolean>;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="simple-form"
          className="form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await onSave(v as Record<string, string> & { active: boolean });
              onClose();
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          {fields.map((f) =>
            f.options ? (
              <SelectField key={f.key} id={`sm-${f.key}`} label={f.label} options={f.options} value={String(v[f.key] ?? '')} onChange={(x) => setV({ ...v, [f.key]: x ?? '' })} />
            ) : f.area ? (
              <TextAreaField key={f.key} id={`sm-${f.key}`} label={f.label} value={String(v[f.key] ?? '')} onChange={(x) => setV({ ...v, [f.key]: x })} />
            ) : (
              <TextField key={f.key} id={`sm-${f.key}`} label={f.label} required={f.required} value={String(v[f.key] ?? '')} onChange={(x) => setV({ ...v, [f.key]: x })} />
            ),
          )}
          <Checkbox label={t.active} isChecked={Boolean(v.active)} onChange={(e) => setV({ ...v, active: e.currentTarget.checked })} />
        </form>
      </ModalBody>
      <ModalFooter>
        {onDelete && (
          <Button appearance="subtle" onClick={async () => (await onDelete()) && onClose()}>
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" form="simple-form" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export { inr0 };
