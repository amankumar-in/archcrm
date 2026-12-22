import { wideMenu } from './fields';
// One item table for every money document (Zoho's item table on invoices, recurring invoices, bills and purchase
// orders): item and HSN, any extra columns the document needs, quantity, unit, rate, discount, GST, the line amount and
// a remove button, with Add line and Add from catalogue under it. On a phone each line becomes a small card.
import Button from '../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import type { ReactNode } from 'react';
import { labels } from '../labels';
import { lineAmount, units } from '../lib/quote-math';
import { inr2, useQuoteCatalogue } from '../lib/quotations';
import { SelectField } from './fields';

const t = labels.itemTable;
const num = (s: string | undefined) => Number(String(s ?? '').replace(/,/g, '')) || 0;
const unitOptions = units.map((u) => ({ key: u.key, label: u.label }));

export interface ItemLine {
  key: string;
  description: string;
  hsnSac: string;
  unit: string;
  quantity: string;
  rate: string;
  gstRate: string;
  discountPercent?: string;
  /** A discount in rupees instead of a percentage. Used where the line has discountMode. */
  discountAmount?: string;
  discountMode?: 'pct' | 'amt';
}

export interface ExtraColumn<T> {
  key: string;
  label: string;
  cell: (row: T, index: number, set: (patch: Partial<T>) => void) => ReactNode;
}

export function ItemTable<T extends ItemLine>({
  id,
  rows,
  onChange,
  newRow,
  gstOptions,
  editable = true,
  showRate = true,
  discount = false,
  catalogue,
  extra = [],
  note,
  minRows = 1,
}: {
  id: string;
  rows: T[];
  onChange: (rows: T[]) => void;
  newRow: (patch?: Partial<ItemLine>) => T;
  gstOptions: Array<{ key: string; label: string }>;
  editable?: boolean;
  /** Off for people who may not see cost prices (site staff on a purchase order). */
  showRate?: boolean;
  discount?: boolean;
  /** Offer catalogue items, at the selling rate or the purchase rate. */
  catalogue?: 'sale' | 'purchase';
  extra?: Array<ExtraColumn<T>>;
  /** A line under the row, such as how much has arrived on site. */
  note?: (row: T) => ReactNode;
  minRows?: number;
}) {
  const lib = useQuoteCatalogue(Boolean(catalogue) && editable);
  const set = (key: string, patch: Partial<T>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const items = (lib.data?.items ?? []).filter((i) => i.active);
  const groups = [...new Set(items.map((i) => i.category || t.other))].map((category) => ({
    label: category,
    options: items
      .filter((i) => (i.category || t.other) === category)
      .map((i) => {
        const rate = catalogue === 'purchase' ? i.purchaseRate : i.rate;
        return { value: i.id, label: `${i.material ?? i.description}${i.brand ? ` · ${i.brand}` : ''}${rate ? ` · ${inr2(rate)}` : ''}` };
      }),
  }));
  return (
    <div className="item-table-wrap">
      <div className="item-table-scroll">
      <table className="item-table" aria-label={t.items}>
        <thead>
          <tr>
            <th scope="col" className="item-col-item">{extra.length ? `${t.item} · ${extra.map((x) => x.label).join(' · ')}` : t.item}</th>
            <th scope="col" className="num item-col-qty">{t.qty}</th>
            <th scope="col" className="item-col-unit">{t.unit}</th>
            {showRate && <th scope="col" className="num item-col-rate">{t.rate}</th>}
            {showRate && discount && <th scope="col" className="num item-col-disc">{t.discount}</th>}
            {showRate && <th scope="col" className="item-col-gst">{t.gst}</th>}
            {showRate && <th scope="col" className="num item-col-amount">{t.amount}</th>}
            <th scope="col" className="item-col-remove">
              <span className="visually-hidden">{t.remove}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const amount = lineAmount({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: discount && r.discountMode !== 'amt' ? num(r.discountPercent) : 0, discountAmount: discount && r.discountMode === 'amt' ? num(r.discountAmount) : 0, gstRate: 0 });
            return (
              <tr key={r.key}>
                <td data-label={t.item}>
                  <div className="item-cell-item">
                  <TextArea aria-label={`${t.item} ${i + 1}`} placeholder={t.itemPlaceholder} value={r.description} minimumRows={1} resize="smart" onChange={(e) => set(r.key, { description: e.currentTarget.value.replace(/\n/g, ' ') } as Partial<T>)} isDisabled={!editable} />
                  <label className="item-hsn">
                    <span>{t.hsn}</span>
                    <Textfield aria-label={`${t.hsn} ${i + 1}`} value={r.hsnSac} onChange={(e) => set(r.key, { hsnSac: e.currentTarget.value.replace(/\D/g, '').slice(0, 8) } as Partial<T>)} isCompact isDisabled={!editable} />
                  </label>
                  {extra.length > 0 && (
                    <span className="item-cell-extras">
                      {extra.map((x) => (
                        <span key={x.key} className="item-cell-extra item-cell-select">
                          {x.cell(r, i, (patch) => set(r.key, patch))}
                        </span>
                      ))}
                    </span>
                  )}
                  {note?.(r)}
                  </div>
                </td>
                <td className="item-cell-num" data-label={t.qty}>
                  <Textfield aria-label={`${t.qty} ${i + 1}`} inputMode="decimal" value={r.quantity} onChange={(e) => set(r.key, { quantity: e.currentTarget.value } as Partial<T>)} isCompact isDisabled={!editable} />
                </td>
                <td className="item-cell-select" data-label={t.unit}>
                  <SelectField id={`${id}-u-${r.key}`} label={`${t.unit} ${i + 1}`} options={unitOptions} value={r.unit} onChange={(v) => set(r.key, { unit: v ?? 'nos' } as Partial<T>)} />
                </td>
                {showRate && (
                  <td className="item-cell-num" data-label={t.rate}>
                    <Textfield elemBeforeInput={<span className="field-affix">₹</span>} aria-label={`${t.rate} ${i + 1}`} inputMode="decimal" value={r.rate} onChange={(e) => set(r.key, { rate: e.currentTarget.value } as Partial<T>)} isCompact isDisabled={!editable} />
                  </td>
                )}
                {showRate && discount && (
                  <td className="item-cell-num" data-label={t.discount}>
                    <Textfield
                      aria-label={`${t.discount} ${i + 1}`}
                      inputMode="decimal"
                      value={(r.discountMode === 'amt' ? r.discountAmount : r.discountPercent) ?? ''}
                      onChange={(e) => set(r.key, (r.discountMode === 'amt' ? { discountAmount: e.currentTarget.value } : { discountPercent: e.currentTarget.value }) as Partial<T>)}
                      isCompact
                      isDisabled={!editable}
                      elemAfterInput={
                        r.discountMode ? (
                          <select className="field-unit-select" aria-label={labels.quoteX.discountIn} value={r.discountMode} disabled={!editable} onChange={(e) => set(r.key, (e.currentTarget.value === 'amt' ? { discountMode: 'amt', discountPercent: '' } : { discountMode: 'pct', discountAmount: '' }) as Partial<T>)}>
                            <option value="pct">{labels.quoteX.discountPct}</option>
                            <option value="amt">{labels.quoteX.discountRs}</option>
                          </select>
                        ) : (
                          <span className="field-affix field-affix-after">%</span>
                        )
                      }
                    />
                  </td>
                )}
                {showRate && (
                  <td className="item-cell-select" data-label={t.gst}>
                    <SelectField id={`${id}-g-${r.key}`} label={`${t.gst} ${i + 1}`} options={gstOptions} value={r.gstRate} onChange={(v) => set(r.key, { gstRate: v ?? '18' } as Partial<T>)} />
                  </td>
                )}
                {showRate && (
                  <td className="num strong item-cell-amount" data-label={t.amount}>
                    {inr2(amount)}
                  </td>
                )}
                <td className="item-cell-remove">
                  {editable && (
                    <Button appearance="subtle" spacing="compact" isDisabled={rows.length <= minRows} onClick={() => onChange(rows.filter((x) => x.key !== r.key))} aria-label={t.removeLine(i + 1)}>
                      ×
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      {editable && (
        <div className="item-table-add">
          <Button onClick={() => onChange([...rows, newRow()])}>{t.addLine}</Button>
          {catalogue && groups.length > 0 && (
            <div className="item-table-catalogue">
              <Select
                inputId={`${id}-catalogue`}
                aria-label={t.addFromCatalogue}
                placeholder={t.addFromCatalogue}
                options={groups}
                value={null}
                onChange={(o) => {
                  const it = items.find((x) => x.id === (o as { value: string } | null)?.value);
                  if (!it) return;
                  const rate = catalogue === 'purchase' ? it.purchaseRate : it.rate;
                  const line = newRow({ description: `${it.material ?? it.description}${it.brand ? ` · ${it.brand}` : ''}`, hsnSac: it.hsnSac ?? '', unit: it.unit, quantity: '1', rate: rate ? String(rate) : '', gstRate: String(it.gstRate) });
                  // Fill a blank last line rather than leaving it empty above the new one.
                  const last = rows[rows.length - 1];
                  onChange(last && !last.description.trim() && !num(last.rate) ? [...rows.slice(0, -1), { ...line, key: last.key }] : [...rows, line]);
                }}
                spacing="compact"
                menuPlacement="auto"
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
                styles={wideMenu}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** The input-tax-credit tick used as an extra column on bills. */
export function ItcCell({ checked, onChange, index }: { checked: boolean; onChange: (v: boolean) => void; index: number }) {
  return <Checkbox label={t.itc} name={`itc-${index}`} isChecked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />;
}
