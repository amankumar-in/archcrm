-- GST the firm cannot claim back is money spent, so it is part of the cost. Claimable: the item (or expense) is marked
-- for credit and the vendor has a GSTIN (or is marked registered, or the firm pays it under reverse charge).
CREATE OR REPLACE VIEW project_cost AS
SELECT 'order:' || o.id AS key, o.project_id, 'order'::text AS kind, o.id AS source_id, o.order_date AS date, o.vendor_name AS who,
  coalesce((SELECT (array_agg(i.description ORDER BY i.position))[1] || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END FROM purchase_order_item i WHERE i.order_id = o.id), 'Purchase order') AS what,
  o.cost_code, greatest((o.taxable + CASE WHEN (coalesce(o.vendor_gstin, '') <> '' OR EXISTS (SELECT 1 FROM vendor_profile vp WHERE vp.contact_id = o.vendor_id AND vp.gst_treatment = 'registered')) THEN 0 ELSE o.cgst + o.sgst + o.igst END), coalesce((SELECT sum((x.taxable + coalesce((SELECT sum(round(i.amount * i.gst_rate / 100, 2)) FROM purchase_bill_item i WHERE i.bill_id = x.id AND NOT (i.itc_eligible AND (x.reverse_charge OR (coalesce(x.vendor_gstin, '') <> '' OR EXISTS (SELECT 1 FROM vendor_profile vp WHERE vp.contact_id = x.vendor_id AND vp.gst_treatment = 'registered'))))), 0))) FROM purchase_bill x WHERE x.order_id = o.id AND x.status <> 'void'), 0))::numeric(14, 2) AS amount
FROM purchase_order o WHERE o.project_id IS NOT NULL AND o.status NOT IN ('draft', 'cancelled')
UNION ALL
SELECT 'bill:' || b.id, b.project_id, 'bill', b.id, b.bill_date, b.vendor_name,
  coalesce((SELECT (array_agg(i.description ORDER BY i.position))[1] || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END FROM purchase_bill_item i WHERE i.bill_id = b.id), 'Vendor bill'),
  b.cost_code, (b.taxable + coalesce((SELECT sum(round(i.amount * i.gst_rate / 100, 2)) FROM purchase_bill_item i WHERE i.bill_id = b.id AND NOT (i.itc_eligible AND (b.reverse_charge OR (coalesce(b.vendor_gstin, '') <> '' OR EXISTS (SELECT 1 FROM vendor_profile vp WHERE vp.contact_id = b.vendor_id AND vp.gst_treatment = 'registered'))))), 0))::numeric(14, 2)
FROM purchase_bill b WHERE b.project_id IS NOT NULL AND b.status <> 'void'
  AND NOT EXISTS (SELECT 1 FROM purchase_order o WHERE o.id = b.order_id AND o.project_id IS NOT NULL AND o.status NOT IN ('draft', 'cancelled'))
UNION ALL
SELECT 'expense:' || e.id, e.project_id, 'expense', e.id, e.date, coalesce(e.vendor_name, (SELECT u.name FROM "user" u WHERE u.id = coalesce(e.holder_id, e.paid_by)), ''), e.description, e.cost_code, (e.taxable + CASE WHEN e.itc_eligible AND (e.reverse_charge OR coalesce(e.vendor_gstin, '') <> '') THEN 0 ELSE e.gst END)::numeric(14, 2)
FROM expense e WHERE e.project_id IS NOT NULL AND e.approval = 'approved'
UNION ALL
SELECT 'labour:' || l.id, l.project_id, 'labour', l.id, l.date, coalesce((SELECT coalesce(c.company, c.name) FROM contact c WHERE c.id = l.contractor_id), l.trade),
  l.trade || ', ' || l.workers || CASE WHEN l.workers = 1 THEN ' worker' ELSE ' workers' END, 'Labour', l.amount
FROM labour_attendance l
UNION ALL
SELECT 'stock:' || s.id, s.project_id, 'stock', s.id, s.date, 'Warehouse', s.material, NULL, s.charge
FROM site_stock_move s WHERE s.project_id IS NOT NULL AND s.charge <> 0;
