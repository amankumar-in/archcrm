# Purchase and Invoices: every research item, checked (21 Dec 2026)

Each item from `purchase-bills.md` (PUR-001 to PUR-232) and `invoices-payments.md` (INV-001 to INV-266), checked on the build deployed on 21 Dec 2026 (a local copy of the same code, the live test firm for data).

Status key:
- **Met**: works as described, or ArchCRM's equivalent does the same job.
- **Fixed**: missing or wrong before this check and fixed in this pass.
- **Partly**: the core works, and the note says what is missing.
- **Not met**: not built, with the reason.

Reasons for "Not met":
- *No ledger*: ArchCRM has no chart of accounts or journals. Account pickers, journals, transaction locking and the like wait for an accounting module.
- *No inventory*: there is no stock, warehouse or Zoho Inventory equivalent.
- *Single currency*: the app runs in INR only.
- *Procore*: a construction-ERP item outside Zoho Books parity (commitments, SOV, budget views). Projects has its own budget.
- *Later*: worth building but not in this pass; listed under "Next" at the end.

## Purchase (PUR)

| ID | Status | Note |
|---|---|---|
| PUR-001 | Partly | Purchase tabs: Vendors, Purchase orders, Bills, Payments made, Expenses, Advances and credits. No recurring expenses or recurring bills (Later). |
| PUR-002 | Not met | No GST portal prefill: there is no GSP or GSTN API access (Later, needs a GSP account). |
| PUR-003 | Partly | Vendors are Contacts: one name field, no salutation or first/last split. |
| PUR-004 | Met | Name is required, and the company name is the display name. |
| PUR-005 | Partly | One phone with +91 normalisation, no second phone. |
| PUR-006 | Partly | Contact form plus vendor profile (GST treatment, PAN, MSME, terms, TDS, bank). No tabs, contact persons or custom fields. |
| PUR-007 | Partly | GST treatment, GSTIN, state, PAN, MSME, terms and TDS are there. No "Get taxpayer details" (see PUR-002). |
| PUR-008 | Partly | View picker with All, Owed, Overdue and MSME views. No search, favourites or custom views. |
| PUR-009 | Partly | The vendor page has Edit details and statement. No attach or New transaction menu (Later). |
| PUR-010 | Not met | No New transaction menu on the vendor page (Later). |
| PUR-011 | Partly | Tabs for orders, bills, payments, credits and statement. No Comments or Mails tab. |
| PUR-012 | Partly | Details card. No collapsible sections. |
| PUR-013 | Not met | One address per contact (Later). |
| PUR-014 | Partly | Edit and contact links only. |
| PUR-015 | Not met | No spend chart on the vendor page (Later). |
| PUR-016 | Partly | Statement with period and print. No Excel, email or filter (Later). |
| PUR-017 | Not met | No TDS certificate records (Later). |
| PUR-018 | Met | Dates use the ADS date picker, shown as "21 Dec 2026" (India convention). |
| PUR-019 | Met | The vendor summary shows unused credits and payment terms. |
| PUR-020 | Partly | An empty address shows a dash. |
| PUR-021 | Met | PO views: Open, Draft, Pending approval, Received, Partly billed, Billed, Cancelled, All. |
| PUR-022 | Not met | No favourite or saved views on the money lists (DataTable views exist on CRM lists; Later). |
| PUR-023 | Partly | Column chooser and move left/right exist. No drag to reorder. |
| PUR-024 | Met | The number column is fixed and cannot be hidden. |
| PUR-025 | Met | Reference, billed status, expected date and project columns, some hidden by default. |
| PUR-026 | Not met | No split list beside the record (Later, also INV-018). |
| PUR-027 | Not met | Same as PUR-026. |
| PUR-028 | Met | Vendor picker with clear and search. INR only. |
| PUR-029 | Not met | The vendor's open POs are not offered on a new bill (Later). |
| PUR-030 | Partly | Delivery address field, prefilled with the project site. No Organisation/Customer radio. |
| PUR-031 | Met | PO numbers are automatic (PO-0001). No gear. |
| PUR-032 | Not met | No numbering preferences for POs (Quotations has a prefix; Later for POs). |
| PUR-033 | Partly | Reference, date and expected date. No shipment preference. |
| PUR-034 | Partly | Sticky Save draft and Send. Send asks first. |
| PUR-035 | Partly | Add from catalogue and Order from BOQ. No two-pane bulk dialog. |
| PUR-036 | Not met | No bulk dialog (see PUR-035). |
| PUR-037 | Fixed | Edit (now also on sent orders), Email, Print/PDF, Convert to bill and a More menu. |
| PUR-038 – PUR-039 | Not met | No inventory. |
| PUR-040 | Met | Comments and history panel on the PO. |
| PUR-041 | Met | The PO page shows the document. |
| PUR-042 | Met | Linked bills are listed on the PO. |
| PUR-043 | Fixed | More has Expected delivery, Cancel items, Clone, Cancel order, and now Delete on drafts. Received is recorded per delivery. |
| PUR-044 | Met | Expected delivery with date and a required note. |
| PUR-045 | Met | Cancel items with ordered, billed and quantity to cancel. |
| PUR-046 – PUR-055 | Not met | No inventory. Deliveries to site are recorded instead (lines, challan, rejects, photos). |
| PUR-056 | Partly | GST treatment is in the vendor profile, not shown under the name. |
| PUR-057 | Partly | Source of supply. Destination is the firm's state. |
| PUR-058 | Met | Vendor invoice #, PO link, bill date, due date and terms. |
| PUR-059 | Not met | No pre-GST bills (not needed for new firms). |
| PUR-060 | Met | Reverse charge checkbox. |
| PUR-061 | Not met | Rates are tax-exclusive only, with no discount type (Later). |
| PUR-062 | Not met | No bulk update of lines (Later). |
| PUR-063 | Partly | Item, cost head (in place of account), qty, unit, rate, GST, amount. No customer column. |
| PUR-064 | Partly | HSN/SAC under each item. No image or goods/service badge. |
| PUR-065 | Not met | No inventory. |
| PUR-066 | Met | ITC tick per line. |
| PUR-067 | Partly | Remove (×) per line. No drag reorder (Later). |
| PUR-068 | Partly | Add line and Add from catalogue. No landed cost. |
| PUR-069 | Partly | Cost head and ITC sit under the item. No scan item. |
| PUR-070 | Partly | TDS by vendor section on the bill, not per line. |
| PUR-071 | Not met | Billable to a client is on expenses, not on bill lines (Later). |
| PUR-072 | Not met | See PUR-029. |
| PUR-073 | Partly | Subtotal, GST, TDS, round off, total. No bill discount or adjustment (Later). |
| PUR-074 | Not met | TDS is computed, not overridable (Later). |
| PUR-075 | Not met | No ledger. |
| PUR-076 | Not met | No landed cost (No inventory). |
| PUR-077 | Met | Catalogue picker shows INR purchase rates. |
| PUR-078 | Partly | View picker with counts. No search, stars or New view. |
| PUR-079 | Met | Superseded by PUR-174. |
| PUR-080 | Met | Bill date, Bill #, vendor bill #, vendor, project, status, due, total, balance. |
| PUR-081 | Met | Sorting by header with an arrow. |
| PUR-082 | Met | Coloured status text. |
| PUR-083 | Met | "Overdue by N days". |
| PUR-084 – PUR-085 | Met | Superseded by PUR-173. |
| PUR-086 | Met | Bulk payment from the bills list. |
| PUR-087 | Not met | No bills calendar (Later). |
| PUR-088 | Partly | CSV export of the current view. No XLS or password. |
| PUR-089 | Partly | Same as PUR-088. |
| PUR-090 – PUR-091 | Not met | No bill import (Later). |
| PUR-092 | Met | Edit, Record payment, More, attach and Comments & history. |
| PUR-093 | Fixed | What's next strip with a Record payment or Attach button. |
| PUR-094 | Not met | No self-invoice print for reverse charge (Later). |
| PUR-095 | Met | Reverse charge summary by tax component. No self-invoice number. |
| PUR-096 | Partly | Bills have no PDF view, only the data view (Later). |
| PUR-097 | Partly | One attachment per bill (the vendor invoice). |
| PUR-098 | Fixed | Use credits, Expected payment date, Clone, Email, Void and Delete. No recurring, vendor credit from bill or journal. |
| PUR-099 | Fixed | Amount, TDS withheld, date, mode, paid through, reference, note. No attachment. |
| PUR-100 | Fixed | Payments table with Payment #, date, mode, reference, amount, Delete, and each row opens its page. |
| PUR-101 | Met | Use credits with amounts per credit. |
| PUR-102 | Met | Expected payment date with a note. |
| PUR-103 | Not met | No vendor credit from a bill (Later). |
| PUR-104 – PUR-105 | Not met | No ledger. |
| PUR-106 | Not met | No recurring bills (Later). |
| PUR-107 | Met | Comments & history. |
| PUR-108 | Met | Indian grouping everywhere. |
| PUR-109 | Partly | Payments made list. No views (cheques are not tracked). |
| PUR-110 | Partly | Advances are recorded from Advances and credits or a PO, not as a tab. |
| PUR-111 | Not met | PM- numbers are automatic, with no preferences. |
| PUR-112 | Met | Paying too much asks to keep the extra as an advance. |
| PUR-113 | Fixed | Payment page with Edit, Delete and Voucher. No email (Later). |
| PUR-114 | Fixed | Voucher with number, date, reference, paid to, mode, paid through, amount and amount in words. |
| PUR-115 | Not met | No bulk update (Later). |
| PUR-116 | Not met | No mileage (Later). |
| PUR-117 | Partly | Date, cost head, amount, paid through, GST, vendor, invoice #, project, billable. No itemize. |
| PUR-118 | Partly | Receipt upload in the dialog. No drop zone. |
| PUR-119 | Partly | Upload from the device only. |
| PUR-120 – PUR-121 | Not met | No itemize (Later). |
| PUR-122 | Met | Reverse charge and ITC on expenses. |
| PUR-123 – PUR-124 | Not met | No mileage (Later). |
| PUR-125 | Met | Date, #, spent on, cost head, project, vendor, paid through, amount, status. |
| PUR-126 | Met | Unbilled, non-billable and invoiced statuses. |
| PUR-127 | Not met | No itemize. |
| PUR-128 | Partly | Selection with export. No bulk update or print. |
| PUR-129 | Not met | No recurring expenses (Later). |
| PUR-130 | Partly | Vendor credit with amount and date. No lines, GST or bill link (Later). |
| PUR-131 | Partly | Credits are applied from the bill (Use credits), not from the credit. |
| PUR-132 | Partly | Refund with date, mode, reference and amount. No deposit-to account. |
| PUR-133 | Not met | No module settings pages. Approvals sit in Firm settings (Later). |
| PUR-134 | Partly | PO approval above an amount (simple approval only). |
| PUR-135 | Not met | No criteria-based approvals. |
| PUR-136 | Met | Send becomes Submit for approval above the limit. |
| PUR-137 | Met | Pending approval banner with Approve and Reject for owners. |
| PUR-138 – PUR-140 | Not met | Single-level approval only. |
| PUR-141 – PUR-145 | Not met | Procore. The project budget by cost head covers this. |
| PUR-146 – PUR-147 | Partly | TDS sections in the vendor profile. No rates list. |
| PUR-148 | Partly | Vendor link page for a PO. No vendor portal. |
| PUR-149 | Partly | The vendor can view, download and acknowledge (accept) the PO. No decline or comment. |
| PUR-150 – PUR-164 | Not met | Procore. |
| PUR-165 – PUR-172 | Partly | Responsive web on a phone: cards for lists, quick create, expenses with receipt photo. No native app or scanner. |
| PUR-173 | Partly | Bulk bar with Record bulk payment and export. No PDF/print of many. |
| PUR-174 – PUR-175 | Partly | Sorting by column. No ⋯ menu with import or preferences. |
| PUR-176 | Partly | Export current view only. |
| PUR-177 | Partly | Column chooser. No search or drag. |
| PUR-178 | Partly | Pending approval exists for POs, not for bills. |
| PUR-179 | Not met | No unmatched-items check (Later, with PUR-181). |
| PUR-180 | Not met | No "/" shortcut on lists (Later). |
| PUR-181 | Not met | See PUR-179. |
| PUR-182 | Partly | Use credits shows when the vendor has credits. No banner. |
| PUR-183 | Fixed | What's next strip with Record payment. |
| PUR-184 | Not met | No bill approvals. |
| PUR-185 | Partly | A void bill shows its reason and Clone. No convert to draft. |
| PUR-186 | Not met | See PUR-096. |
| PUR-187 | Met | Comments & history tab with a comment box. |
| PUR-188 | Not met | No split list. |
| PUR-189 | Partly | Edit bill saves with history. No Save and approve. |
| PUR-190 | Partly | Vendor link opens the vendor page. |
| PUR-191 | Partly | Save and Cancel. No draft bills or templates. |
| PUR-192 | Not met | See PUR-061. |
| PUR-193 | Not met | See PUR-029. |
| PUR-194 | Met | TDS section and total on the bill. |
| PUR-195 | Partly | One file per bill. |
| PUR-196 | Not met | No custom fields on money records. |
| PUR-197 | Partly | See PUR-174. |
| PUR-198 | Partly | Received shown on the PO, and 25/50/100 per page. No received column. |
| PUR-199 | Partly | Delivery address and date. No terms or reverse charge on POs. |
| PUR-200 | Met | Notes and terms on the PO. No PO attachments. |
| PUR-201 | Partly | Convert to bill is in More. No What's next strip on POs. |
| PUR-202 | Partly | Name, phone, GSTIN, MSME, terms, open orders, credits, overdue, payables. No inactive state. |
| PUR-203 | Not met | Vendors are not marked inactive (Contacts archive instead). |
| PUR-204 | Partly | Owed and credits on the vendor page. No chart. |
| PUR-205 | Met | Vendor without details shows "—". |
| PUR-206 | Not met | No ask-vendor-for-GSTIN email. |
| PUR-207 | Met | Orders, bills, payments and credits tabs on the vendor. |
| PUR-208 | Partly | Terms and TDS. No opening balance or portal access. |
| PUR-209 | Fixed | Payments made list: date, number, vendor, bill, mode, TDS, amount. |
| PUR-210 – PUR-211 | Not met | Payments are made from a bill or by bulk pay, not a standalone vendor payment form. |
| PUR-212 | Not met | No bank integration. |
| PUR-213 | Not met | See PUR-210. |
| PUR-214 | Partly | Payment page without email. |
| PUR-215 | Partly | Expense views: All, Unbilled, Invoiced, Billable, Non-billable. |
| PUR-216 | Not met | No keyboard save shortcuts. |
| PUR-217 | Not met | No mileage. |
| PUR-218 | Partly | Expenses open in their edit dialog. No detail page. |
| PUR-219 | Partly | Credits list with void state. |
| PUR-220 | Partly | Refund and Void on credits. |
| PUR-221 – PUR-223 | Not met | No recurring bills. |
| PUR-224 – PUR-227 | Not met | No bill scanning or inbox (Later). |
| PUR-228 – PUR-231 | Partly | Owed, overdue and MSME tiles, vendor statement. No payables reports set. |
| PUR-232 | Partly | See PUR-137 (POs only). |

## Invoices (INV)

| ID | Status | Note |
|---|---|---|
| INV-001 | Met | Invoice, date, client, project, due, amount, balance, status. |
| INV-002 | Not met | No locations. |
| INV-003 | Met | ₹ with Indian grouping. |
| INV-004 | Met | The number links to the invoice. |
| INV-005 | Met | Coloured status lozenges. |
| INV-006 | Met | "Overdue by N days". |
| INV-007 | Met | "Viewed" marker. |
| INV-008 | Partly | Emailing is logged in history. No envelope icon. |
| INV-009 – INV-010 | Met | Row selection with a bulk bar and count. |
| INV-011 | Met | Clear selection. |
| INV-012 – INV-016 | Partly | Bulk delete of drafts and export only (Later). |
| INV-017 | Partly | E-invoice JSON for selected invoices. No bulk approve. |
| INV-018 – INV-020 | Not met | No split list (Later). |
| INV-021 | Partly | Search box. No "/" shortcut. |
| INV-022 | Met | Names wrap. |
| INV-023 | Partly | Sales register CSV with a date range. |
| INV-024 | Not met | IRN is shown on the invoice, not copyable from the list. |
| INV-025 | Not met | No locations. |
| INV-026 | Met | Comments & history panel. |
| INV-027 | Fixed | Edit, Print, WhatsApp, More (now with Email), Record payment. |
| INV-028 | Met | No reminders on drafts. |
| INV-029 | Partly | Email for issued invoices. No scheduled email. |
| INV-030 | Partly | Print/PDF. No delivery note or packing slip (not needed for services). |
| INV-031 | Met | Record payment and Write off. Razorpay link when keys are set. |
| INV-032 | Partly | Credit note, Clone, Void, Delete draft, recurring from New. No journal or e-way bill. |
| INV-033 | Not met | No custom buttons. |
| INV-034 | Fixed | Edit on every issued state except void, written off and held. |
| INV-035 – INV-036 | Met | Draft strip with Issue. |
| INV-037 – INV-038 | Fixed | What's next strip with Record payment. |
| INV-039 – INV-040 | Partly | Pay online shows when Razorpay keys are set. The bank-details strip shows on drafts. |
| INV-041 | Fixed | "Credits available" strip with Apply. Project money is also applied on issue. |
| INV-042 | Met | Advances and retainers banner with Apply. |
| INV-043 | Met | Unbilled expenses banner with Add (on drafts). |
| INV-044 | Partly | Reminders are sent by hand. No automatic schedule (Later). |
| INV-045 | Met | Approval banner. |
| INV-046 | Met | Invoice preview in the page. |
| INV-047 | Not met | No corner ribbon (status is in the header; Later). |
| INV-048 | Partly | Template choice in settings. |
| INV-049 | Fixed | Paid, TDS and credit notes each counted once, then Balance due. |
| INV-050 – INV-053 | Met | CGST/SGST, IGST, place of supply with code, amount in words. |
| INV-054 | Not met | No timesheets. |
| INV-055 | Met | Units with quantity. |
| INV-056 | Met | Signature area. |
| INV-057 | Fixed | Payments on the invoice show PR- numbers and open their pages. |
| INV-058 | Fixed | History lists draft, issue, payments, edits, emails (old invoices backfilled with created/issued). |
| INV-059 – INV-063 | Not met | No invoice attachments (quotes have them; Later). |
| INV-064 – INV-065 | Met | Clone and Void. |
| INV-066 – INV-069 | Met | Write off with date and reason, and Cancel write-off. |
| INV-070 | Met | Delete for drafts in More. |
| INV-071 | Met | Required fields marked. |
| INV-072 | Met | Client from a project or Contacts. |
| INV-073 | Not met | Single currency. |
| INV-074 | Partly | One address. |
| INV-075 | Met | Client GSTIN field. |
| INV-076 | Fixed | Place of supply now defaults to the site's state (then the client's GSTIN). |
| INV-077 | Not met | No locations. |
| INV-078 – INV-079 | Partly | Automatic numbering per financial year (INV/2026-27/0001). No series choice. |
| INV-080 | Not met | No order number field (Later). |
| INV-081 – INV-083 | Met | Date, terms and due date, with the due date recalculated. |
| INV-084 | Not met | Fixed term list (Later). |
| INV-085 | Not met | No salesperson on invoices. |
| INV-086 | Not met | No subject field. |
| INV-087 | Not met | No custom fields. |
| INV-088 | Not met | No drag reorder (Later). |
| INV-089 | Fixed | Add line and Add from catalogue (shared item table). |
| INV-090 | Partly | Discount % per line. No ₹ switch on invoices (quotes have it). |
| INV-091 | Partly | Subtotal, GST, round off. Transport comes from quotes. No adjustment row (Later). |
| INV-092 | Met | HSN/SAC per line. |
| INV-093 | Partly | Line-level discount only. |
| INV-094 – INV-095 | Partly | Razorpay link. Part payments always allowed. |
| INV-096 – INV-098 | Partly | Reminder on WhatsApp, and Email (to, cc, subject, message). No attachments. |
| INV-099 – INV-100 | Met | WhatsApp share with the link. |
| INV-101 – INV-103 | Partly | Copy link, and links expire. No private links or disable-all. |
| INV-104 | Met | Client page with balance due and Pay online. |
| INV-105 | Not met | No email verification for clients. |
| INV-106 | Met | Overdue shown in red. |
| INV-107 – INV-110 | Met | Payment dialog with the balance prefilled and editable. |
| INV-111 | Met | Bank charges field. |
| INV-112 – INV-114 | Fixed | TDS field that no longer changes the amount; a TDS-only payment works. |
| INV-115 | Met | Date, mode, deposit to, reference. |
| INV-116 | Not met | One date per payment. |
| INV-117 | Not met | No payment attachments. |
| INV-118 | Not met | No SMS. |
| INV-119 | Met | Save and Cancel. |
| INV-120 | Not met | PAN is not asked on the payment. |
| INV-121 | Not met | No card charging. |
| INV-122 | Fixed | Date, Payment #, type, client, invoice, reference, mode, amount, unused. |
| INV-123 | Met | Invoice payment, customer advance, retainer payment. |
| INV-124 | Fixed | View picker with All, Invoice payments, Advances, Retainers. |
| INV-125 | Met | Sorting by header. |
| INV-126 | Partly | Export only. |
| INV-127 – INV-128 | Partly | Column chooser without search or count. |
| INV-129 | Fixed | Receipt page and printable "PAYMENT RECEIPT", with the cash amount and TDS shown apart. |
| INV-130 | Fixed | Edit, Receipt, More (Email, Refund, Delete). |
| INV-131 | Partly | Record advance on Payments received. Invoice payments from the invoice. |
| INV-132 – INV-136 | Not met | No multi-invoice payment form (Later). Project payments settle invoices oldest first instead. |
| INV-137 | Met | Extra money stays as unused (shown in the Unused column). |
| INV-138 | Met | Payment notes are internal. |
| INV-139 – INV-140 | Partly | Advance with "for" text on the receipt. No tax on advances. |
| INV-141 | Fixed | Refund with date, mode, reference and amount, with the refundable amount shown. No account. |
| INV-142 – INV-143 | Met | Retainer invoices (RET/) with a simple table. |
| INV-144 | Partly | Retainers sit in the invoice list. |
| INV-145 | Met | Apply advances and retainers on an invoice. |
| INV-146 | Not met | No tax on retainers to reverse. |
| INV-147 | Met | Quotes can raise a retainer on acceptance. |
| INV-148 – INV-149 | Met | Credit note from an invoice, with a required reason, draft then issued. |
| INV-150 – INV-151 | Partly | A credit note reduces its own invoice only. |
| INV-152 | Partly | Credit notes have Void. No refund. |
| INV-153 – INV-157 | Met | Recurring profiles with child invoices, Create now, next date. |
| INV-158 | Met | Auto-issue or draft. |
| INV-159 – INV-160 | Partly | Remind now (WhatsApp) and Expected payment date. |
| INV-161 – INV-164 | Not met | No automatic reminders (Later). |
| INV-165 | Met | WhatsApp reminders. |
| INV-166 – INV-168 | Partly | E-invoice JSON export and IRN entry. No direct IRP push (needs a GSP). |
| INV-169 | Met | QR, IRN and acknowledgement on the PDF. |
| INV-170 | Partly | Bulk JSON export. No push. |
| INV-171 – INV-173 | Partly | Razorpay checkout when keys are set. No saved cards. |
| INV-174 | Not met | No standalone payment links. |
| INV-175 – INV-176 | Fixed | Portal with balance payable (net of advances), invoices, payments and how to pay. |
| INV-177 | Not met | No shared documents in the portal. |
| INV-178 | Not met | No client statement (Later). |
| INV-179 | Fixed | Ageing in five bands, net of credits, with module tabs. No drill-down or export. |
| INV-180 | Not met | Ageing is not customisable. |
| INV-181 | Met | Payments received list doubles as the report (CSV export). |
| INV-182 | Partly | Average days to get paid tile. |
| INV-183 – INV-187 | Partly | Phone: tiles scroll, view picker, cards. No floating +. |
| INV-188 | Not met | No side-by-side on tablet (Later, with the split list). |
| INV-189 – INV-193 | Partly | Phone invoice page with actions in one row and WhatsApp. No paid badge or bottom bar. |
| INV-194 | Partly | Invoice settings panel. |
| INV-195 | Met | Issued invoices are always editable, with history. |
| INV-196 | Not met | No thank-you notes. |
| INV-197 | Not met | See INV-084. |
| INV-198 – INV-199 | Met | Summary tiles, with Due today in orange. |
| INV-200 | Met | Draft, Pending approval, Issued, Part paid, Paid, Overdue, Void, Written off. |
| INV-201 | Not met | No bank feed icon (no bank feeds). |
| INV-202 – INV-205 | Partly | View picker. No search, favourites or custom views. |
| INV-206 | Met | New: tax invoice, proforma, retainer, recurring. |
| INV-207 – INV-208 | Partly | Column chooser and export. |
| INV-209 | Partly | See INV-012. |
| INV-210 | Met | Headers sort. |
| INV-211 | Met | Part-paid next step. |
| INV-212 | Partly | Pay online with Razorpay keys, UPI on the PDF. |
| INV-213 | Met | Viewed marker. |
| INV-214 | Met | See INV-043. |
| INV-215 | Partly | Share appears once the invoice is issued, so a draft is never shared. |
| INV-216 | Met | Comments & history. |
| INV-217 | Partly | Print/PDF. |
| INV-218 | Partly | New invoice opens from a project or client pick. No gear. |
| INV-219 – INV-220 | Partly | GSTIN and address. No shipping address. |
| INV-221 | Partly | Reverse charge is on quotes and bills, not invoices (Later). |
| INV-222 | Not met | Tax-exclusive only. |
| INV-223 – INV-224 | Fixed | Shared item table with Add from catalogue, qty 1 by default. |
| INV-225 | Met | Unbilled expenses offer. |
| INV-226 | Partly | Notes and terms with defaults from settings. |
| INV-227 | Not met | See INV-059. |
| INV-228 | Partly | See INV-039. |
| INV-229 | Partly | Sticky Save draft and Issue. |
| INV-230 | Partly | Terms list without a tick. |
| INV-231 – INV-232 | Not met | No "received the payment" on the form. |
| INV-233 | Partly | Email dialog prefilled with the client's email. |
| INV-234 | Not met | Single currency. |
| INV-235 | Met | Record payment and Cancel. |
| INV-236 | Fixed | Receipt with the amount received in words. |
| INV-237 | Fixed | Receipt page actions. |
| INV-238 – INV-239 | Not met | See INV-132. |
| INV-240 | Partly | See INV-139. |
| INV-241 – INV-242 | Partly | Retainers in the main list with RET/ numbers. |
| INV-243 – INV-244 | Met | Recurring list with frequency, next date and status. |
| INV-245 | Not met | Fixed rounding to the rupee. |
| INV-246 – INV-247 | Partly | Credit notes sit in the invoice list. |
| INV-248 | Partly | List search per module. |
| INV-249 | Partly | Hide zero-value lines on quotes. No invoice QR toggle (the e-invoice QR prints when there is an IRN). |
| INV-250 – INV-253 | Partly | Invoice settings: approval limit and template. |
| INV-254 | Partly | Razorpay via environment keys. No settings card. |
| INV-255 | Met | See INV-158. |
| INV-256 – INV-257 | Partly | Invoice templates. Receipts have one layout. |
| INV-258 | Met | Project money tab raises invoices for milestones. |
| INV-259 | Not met | No time entries. |
| INV-260 | Met | Billable expenses show Unbilled until invoiced. |
| INV-261 | Not met | No markup on billable costs (Later). |
| INV-262 – INV-263 | Met | Submit for approval above the limit, with owner approve and reject. |
| INV-264 | Partly | Simple approval only. |
| INV-265 – INV-266 | Not met | No ledger. |

## Fixed in this pass beyond the research list (review round 2)

- Editing a paid invoice to a higher total now makes it part paid again in the list, ageing and the portal (API test).
- The printed invoice counts a credit note once (browser test).
- Place of supply follows the site's state (API test).
- An advance on an order now pays that order's open bills (API test).
- A split payment shows once with every invoice it paid.
- Receipts show cash received, with TDS and charges apart.
- The portal no longer lists refunded advances.
- Refund dialog labels and toast.
- Issued invoices show no Save draft when edited.
- The Issue dialog no longer says the invoice can't be edited.
- Convert to bill opens the bill form for the vendor invoice number.
- The quote breadcrumb says Sales.
- Delete on draft POs.
- Payments made has fewer default columns and a Pay bills button.

## Next (Later items worth building, in order)

1. Split list beside the record (PUR-026, INV-018, INV-188).
2. Multi-invoice payment form (INV-132–136, PUR-210).
3. Open POs offered on a new bill, and unmatched items (PUR-029, PUR-072, PUR-181).
4. Automatic payment reminders (INV-161–164).
5. Invoice and payment attachments (INV-059–063, INV-117).
6. Recurring bills and expenses, expense itemize and mileage.
7. Client statement and payables reports (INV-178, PUR-228–231).
8. Discount and adjustment on totals, tax-inclusive rates.
9. Vendor credits with lines and GST.
10. Saved and favourite views on money lists.
