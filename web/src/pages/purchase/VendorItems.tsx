// The catalogue items the firm buys from a vendor, on the vendor's page (Programa's supplier on each product).
import { LinkButton } from '../../ui/Button';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { DataTable } from '../../components/DataTable';
import { units } from '../../lib/quote-math';
import { inr2, useQuoteCatalogue } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.catalogue;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

export function VendorItems({ vendorId }: { vendorId: string }) {
  const query = useQuoteCatalogue();
  const items = (query.data?.items ?? []).filter((i) => i.vendorId === vendorId);
  // Nothing of theirs in the catalogue: the rate card above is the page.
  if (query.data && !items.length) return null;
  return (
    <Panel title={t.vendorItems} actions={<LinkButton href="/app/quotations/catalogue">{t.openCatalogue}</LinkButton>}>
      <ErrorNotice error={query.error} />
      {query.isPending ? (
        <Loading />
      ) : (
        <DataTable
          id="vendor-items"
          noun={t.items}
          rows={items}
          rowKey={(i) => i.id}
          exportName="vendor-items"
          columns={[
            { key: 'item', label: labels.siteOps.colMaterial, fixed: true, value: (i) => i.description, render: (i) => <span className="cell-stack"><span className="strong">{i.description}</span>{i.brand && !i.description.includes(i.brand) && <span className="cell-sub">{i.brand}</span>}</span> },
            { key: 'cost', label: t.purchaseRate, align: 'end', value: (i) => i.purchaseRate, filter: 'number', render: (i) => (i.purchaseRate ? labels.pay.rates.perUnit(inr2(i.purchaseRate), unitLabel(i.unit)) : '') },
            { key: 'lead', label: t.leadDays, align: 'end', value: (i) => i.leadDays, filter: 'number', render: (i) => (i.leadDays === null ? '' : t.leadTime(i.leadDays)) },
            { key: 'link', label: t.productUrl, value: (i) => i.productUrl, render: (i) => (i.productUrl ? <a href={i.productUrl} target="_blank" rel="noreferrer">{t.openProduct}</a> : '') },
          ]}
        />
      )}
    </Panel>
  );
}
