import { AddIcon } from '../../ui/icons';
// A base quotation: sections and lines whose quantities are fixed or per sq ft of area. Material lines
// take the brand and rate of the tier chosen when the quotation is made; the preview shows the result.
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Select from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { BackLink } from '../../ui/BackLink';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { quoteTotals, units } from '../../lib/quote-math';
import { inr0, inr2, pickForTier, useQuoteCatalogue, useQuoteOptions, type Catalogue, type TemplateLine, type TemplateSummary } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.catalogue;
const tq = labels.quotes;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;

interface Line {
  key: string;
  section: string;
  material: string;
  description: string;
  hsnSac: string;
  unit: string;
  quantityBasis: 'fixed' | 'per_sqft';
  quantity: string;
  rate: string;
  gstRate: string;
}
let seq = 0;
const toLine = (l: TemplateLine): Line => ({ key: `l${++seq}`, section: l.section, material: l.material ?? '', description: l.description, hsnSac: l.hsnSac ?? '', unit: l.unit, quantityBasis: l.quantityBasis, quantity: String(l.quantity), rate: l.rate ? String(l.rate) : '', gstRate: String(Number(l.gstRate)) });

export function TemplateEditor() {
  const { id = 'new' } = useParams();
  const catalogue = useQuoteCatalogue();
  const tpl = useQuery({ queryKey: ['quote-template', id], queryFn: () => api<{ template: TemplateSummary; lines: TemplateLine[] }>(`/api/quote-templates/${id}`), enabled: id !== 'new' });
  if (!catalogue.data || (id !== 'new' && !tpl.data)) return catalogue.error || tpl.error ? <ErrorNotice error={catalogue.error ?? tpl.error} /> : <Loading />;
  return <Editor key={id} id={id} cat={catalogue.data} template={tpl.data?.template ?? null} lines={tpl.data?.lines ?? []} />;
}

function Editor({ id, cat, template, lines: initialLines }: { id: string; cat: Catalogue; template: TemplateSummary | null; lines: TemplateLine[] }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const options = useQuoteOptions().data;
  const rates = options?.gstRates ?? [0, 5, 18, 40];
  const [h, setH] = useState({
    name: template?.name ?? '',
    workTypeId: template?.workTypeId ?? '',
    title: template?.title ?? '',
    description: template?.description ?? '',
    validDays: String(template?.validDays ?? 15),
    paymentTerms: template?.paymentTerms ?? '',
    terms: template?.terms ?? '',
    notes: template?.notes ?? '',
    active: template?.active ?? true,
  });
  const [lines, setLines] = useState<Line[]>(() => initialLines.map(toLine));
  const [previewTier, setPreviewTier] = useState(cat.tiers[Math.min(1, cat.tiers.length - 1)]?.id ?? '');
  const [previewArea, setPreviewArea] = useState('1000');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const editable = can(id === 'new' ? 'quotations.create' : 'quotations.edit');
  const items = cat.items.filter((i) => i.active);
  const materials = [...new Set(items.map((i) => i.material).filter((m): m is string => Boolean(m)))].sort();
  const materialOptions = materials.map((m) => ({ value: m, label: m }));
  const sections = [...new Set(lines.map((l) => l.section))];
  const setLine = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const defaultGst = rates.includes(18) ? '18' : String(rates[0]);
  const addLine = (section: string) =>
    setLines((ls) => {
      const last = ls.map((l) => l.section).lastIndexOf(section);
      const line: Line = { key: `l${++seq}`, section, material: '', description: '', hsnSac: '', unit: 'sqft', quantityBasis: 'fixed', quantity: '1', rate: '', gstRate: defaultGst };
      return last < 0 ? [...ls, line] : [...ls.slice(0, last + 1), line, ...ls.slice(last + 1)];
    });

  // Preview: what a quotation from this template would come to at the chosen tier and area.
  const area = num(previewArea);
  const priced = lines.map((l) => {
    const pick = l.material ? pickForTier(items, l.material, previewTier || null) : undefined;
    const quantity = l.quantityBasis === 'per_sqft' ? Math.round(area * num(l.quantity) * 100) / 100 : num(l.quantity);
    return { quantity, rate: pick?.rate ?? num(l.rate), discountPercent: 0, gstRate: pick ? Number(pick.gstRate) : num(l.gstRate), brand: pick?.brand ?? null, unit: pick?.unit ?? l.unit };
  });
  const totals = quoteTotals(priced, null, null);

  const named = (l: Line) => Boolean(l.description.trim() || l.material);
  const save = async () => {
    setBusy(true);
    setErrors({});
    setError(null);
    // A line with a rate but no name would be dropped by the save: ask for the name instead.
    if (lines.some((l) => !named(l) && num(l.rate) > 0)) {
      setError(new Error(t.lineNeedsName));
      setBusy(false);
      return;
    }
    try {
      const json = {
        ...h,
        workTypeId: h.workTypeId || null,
        validDays: Math.round(num(h.validDays)) || 15,
        lines: lines
          .filter(named)
          .map((l) => {
            const m = l.material ? items.find((i) => i.material === l.material) : undefined;
            return {
              section: l.section,
              material: l.material || null,
              description: l.description.trim() || m?.description.split(', ').slice(0, -1).join(', ') || l.material,
              hsnSac: l.hsnSac || m?.hsnSac || null,
              unit: l.material && m ? m.unit : l.unit,
              quantityBasis: l.quantityBasis,
              quantity: num(l.quantity),
              rate: num(l.rate),
              gstRate: num(l.gstRate),
            };
          }),
      };
      if (id === 'new') {
        const res = await api<{ template: { id: string } }>('/api/quote-templates', { method: 'POST', json });
        await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
        navigate(`/app/quotations/catalogue/templates/${res.template.id}`, { replace: true });
      } else {
        await api(`/api/quote-templates/${id}`, { method: 'PUT', json });
        await queryClient.invalidateQueries({ queryKey: ['quote-catalogue'] });
        await queryClient.invalidateQueries({ queryKey: ['quote-template', id] });
      }
      // Lines left wholly empty are not kept, so they leave the screen too.
      setLines((ls) => ls.filter(named));
      toast(labels.quotes.saved);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((f) => [f.path, f.message])));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const gstOptions = [...new Set([...rates, ...lines.map((l) => num(l.gstRate))])].sort((a, b) => a - b).map((r) => ({ key: String(r), label: `${r}%` }));
  return (
    <>
      <div className="rec-back"><BackLink to="/app/quotations/catalogue?tab=templates">{t.title}</BackLink></div>
      <PageHeader
        title={h.name || template?.name || t.newTemplate}
        actions={editable && <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>}
      />
      <ErrorNotice error={error} />
      <div className="template-layout">
        <div className="stack">
          <Panel>
            <fieldset className="fieldset" disabled={!editable}>
              <div className="form-grid">
                <TextField id="te-name" label={t.templateName} required value={h.name} onChange={(name) => setH({ ...h, name })} error={errors.name} />
                <SelectField id="te-work" label={t.work} options={cat.workTypes.map((w) => ({ key: w.id, label: w.name }))} value={h.workTypeId || null} onChange={(workTypeId) => setH({ ...h, workTypeId: workTypeId ?? '' })} />
                <TextField id="te-title" label={t.templateTitle} value={h.title} onChange={(title) => setH({ ...h, title })} />
                <TextField id="te-valid" label={t.validDays} inputMode="numeric" value={h.validDays} onChange={(validDays) => setH({ ...h, validDays })} error={errors.validDays} />
              </div>
              <TextAreaField id="te-desc" label={t.description} value={h.description} onChange={(description) => setH({ ...h, description })} />
              <Checkbox label={t.active} isChecked={h.active} onChange={(e) => setH({ ...h, active: e.currentTarget.checked })} />
            </fieldset>
          </Panel>

          {sections.map((section) => (
            <Panel key={section || '_'} title={section || tq.unsectioned}>
              <div className="stack">
                {editable && (
                  <TextField id={`ts-${section}`} label={tq.section} value={section} onChange={(v) => setLines((ls) => ls.map((l) => (l.section === section ? { ...l, section: v } : l)))} />
                )}
                <ul className="tpl-lines">
                  {lines
                    .filter((l) => l.section === section)
                    .map((l) => {
                      const i = lines.indexOf(l);
                      const p = priced[i]!;
                      return (
                        <li key={l.key} className="tpl-line">
                          <div className="tpl-line-main">
                            <div className="field">
                              <span className="field-label">{t.material}</span>
                              <Select
                                aria-label={t.material}
                                isClearable
                                isDisabled={!editable}
                                spacing="compact"
                                options={materialOptions}
                                value={l.material ? { value: l.material, label: l.material } : null}
                                placeholder={tq.lineFromCatalogue}
                                onChange={(o) => {
                                  const m = o ? items.find((x) => x.material === o.value) : undefined;
                                  setLine(l.key, { material: o?.value ?? '', unit: m?.unit ?? l.unit, hsnSac: m?.hsnSac ?? l.hsnSac, gstRate: m ? String(Number(m.gstRate)) : l.gstRate });
                                }}
                                menuPosition="fixed"
                                menuPortalTarget={document.body}
                                classNamePrefix="modal-select"
                              />
                            </div>
                            <TextField id={`td-${l.key}`} label={tq.description} value={l.description} onChange={(description) => setLine(l.key, { description })} hint={l.material ? `${p.brand ?? ''}` : undefined} />
                          </div>
                          <div className="tpl-line-grid">
                            <SelectField
                              id={`tb-${l.key}`}
                              label={t.basis}
                              options={[{ key: 'fixed', label: t.basisFixed }, { key: 'per_sqft', label: t.basisPerSqft }]}
                              value={l.quantityBasis}
                              onChange={(v) => setLine(l.key, { quantityBasis: (v as Line['quantityBasis']) ?? 'fixed' })}
                            />
                            <TextField id={`tq-${l.key}`} label={l.quantityBasis === 'per_sqft' ? `${tq.qty} ${t.perSqftShort}` : tq.qty} inputMode="decimal" value={l.quantity} onChange={(quantity) => setLine(l.key, { quantity })} />
                            <SelectField id={`tu-${l.key}`} label={tq.unit} options={options?.units ?? []} value={l.unit} onChange={(unit) => setLine(l.key, { unit: unit ?? 'nos' })} />
                            <TextField id={`tr-${l.key}`} label={tq.rate} inputMode="decimal" value={l.material ? String(p.rate) : l.rate} onChange={(rate) => setLine(l.key, { rate })} />
                            <SelectField id={`tg-${l.key}`} label={tq.gst} options={gstOptions} value={l.gstRate} onChange={(gstRate) => setLine(l.key, { gstRate: gstRate ?? defaultGst })} />
                          </div>
                          <div className="quote-item-foot">
                            <span className="quote-item-amount">{`${p.quantity.toLocaleString('en-IN')} ${unitLabel(p.unit)} × ${inr2(p.rate)} = ${inr0(p.quantity * p.rate)}`}</span>
                            {editable && (
                              <Button appearance="subtle" spacing="compact" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                                {tq.removeItem}
                              </Button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                </ul>
                {editable && (
                  <div className="quote-add-row">
                    <Button iconBefore={AddIcon} onClick={() => addLine(section)}>{t.addLine}</Button>
                  </div>
                )}
              </div>
            </Panel>
          ))}
          {editable && (
            <Panel title={tq.addSection}>
              <div className="room-suggestions">
                {[...labels.visits.roomSuggestions, 'Structure', 'Masonry', 'Electrical', 'Plumbing', 'Flooring', 'Painting']
                  .filter((n) => !sections.includes(n))
                  .map((name) => (
                    <button key={name} type="button" className="stage-tab" onClick={() => addLine(name)}>
                      {name}
                    </button>
                  ))}
                {!sections.includes('') && (
                  <button type="button" className="stage-tab" onClick={() => addLine('')}>
                    {tq.unsectioned}
                  </button>
                )}
              </div>
            </Panel>
          )}
          <Panel>
            <fieldset className="fieldset" disabled={!editable}>
              <TextAreaField id="te-pay" label={tq.paymentTerms} value={h.paymentTerms} onChange={(paymentTerms) => setH({ ...h, paymentTerms })} />
              <TextAreaField id="te-terms" label={tq.terms} value={h.terms} onChange={(terms) => setH({ ...h, terms })} />
              <TextAreaField id="te-notes" label={tq.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} />
            </fieldset>
          </Panel>
        </div>
        <aside className="template-preview">
          <Panel title={t.previewAt(cat.tiers.find((x) => x.id === previewTier)?.name ?? '', Number(area).toLocaleString('en-IN'))}>
            <div className="stack">
              <SelectField id="tp-tier" label={t.tier} options={cat.tiers.map((x) => ({ key: x.id, label: x.name }))} value={previewTier} onChange={(v) => setPreviewTier(v ?? '')} />
              <TextField id="tp-area" label={t.previewArea} inputMode="decimal" value={previewArea} onChange={setPreviewArea} />
              <dl className="details quote-totals">
                <dt>{tq.taxable}</dt>
                <dd>{inr0(totals.taxable)}</dd>
                <dt>{tq.totalTax}</dt>
                <dd>{inr0(totals.cgst + totals.sgst + totals.igst)}</dd>
                <dt className="quote-grand">{tq.total}</dt>
                <dd className="quote-grand">{inr0(totals.total)}</dd>
                {area > 0 && (
                  <>
                    <dt>{t.costPerSqft}</dt>
                    <dd>{inr0(totals.taxable / area)}</dd>
                  </>
                )}
              </dl>
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
