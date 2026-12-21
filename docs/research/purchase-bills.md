# Purchase and bills: research on the leaders' real screens

**Prepared:** 20 December 2026. **Module slug:** `purchase-bills`. **Checklist ID prefix:** `PUR`.

**Leaders studied:**

1. **Zoho Books, India edition** (primary leader for the accounting side): Vendors, Purchase Orders, Purchase Receives, Bills (GST input tax credit, reverse charge, TDS, TCS, landed cost), Recurring Bills, Payments Made (bill payments and vendor advances), Expenses (with receipts and mileage), Recurring Expenses, Vendor Credits, transaction approvals, Budgets and budget vs actuals, vendor portal, phone app.
2. **Procore** (primary leader for the construction side): Commitments tool (purchase orders and subcontracts with a schedule of values), Invoicing tool (subcontractor invoices, "Invite to Bill", retainage), Budget tool (budget codes, the "Procore Standard Budget" view, lock budget), Direct Costs tool, iOS app.

**Scope.** This file describes what these two products really do in the purchase-to-pay part of a business: who you buy from (vendors), what you order (purchase orders, subcontracts), what arrives on site (purchase receives), what the vendor charges (bills, subcontractor invoices), what you pay (payments made, advances), what you spend without a purchase order (expenses, direct costs), what the vendor gives back (vendor credits, refunds), who signs off (approvals), and how the spend compares with the plan (budgets, budget vs actuals). It walks through each screen, lists every control the sources show, and ends with a checklist in which every item cites a screenshot of the leader's real screen. It does not describe ArchCRM. India-specific adaptations are kept in section 7, apart from the description of the leaders.

**Important caveat about screenshot age.** Update (20–21 December 2026): images numbered 99–146 were captured from Zoho's public live demo of the current web app (S31) and replace the old help figures where the demo shows the same screen. Old-UI figures still cited are kept only where the demo does not show that screen or state; checklist items standing on old UI that the current UI contradicts are marked "Old UI, superseded", and items standing on customer, Zoho Inventory or Invoices screens are flagged in place. Zoho's help centre mixes three generations of screenshots: the 2017–2019 "red button" UI (most bill, PO, expense and vendor-credit figures), a 2022 UI (purchase receives), and the 2024–2026 "blue button" UI (approvals, payments made, TDS, the self-invoice bill page). The current product uses the blue UI. Where the old UI is the only evidence, the behaviour (fields, menus, dialogs) is still described in the current help text, but colours, button order and exact placement may have changed. Each caption says which generation it is.

---

## 1. Sources checked

All URLs below were opened on 20 December 2026 with a headless browser (no sign-in). Screenshots are element captures of figures on these pages, or of the vendor's own public app-store and marketing images.

| # | Source (URL) | What it confirmed |
|---|---|---|
| S1 | https://www.zoho.com/in/books/help/bills/basic-functions.html | New Bill fields (Vendor Name, Shipping Address, Source/Destination of Supply, Delivery Address, Delivery Recipient GST Details, Bill#, Order Number, Bill Date, Due Date, Payment Terms), tax-inclusive/exclusive, header rows, Bulk Update Line Items, + Add Landed Cost, Add items in bulk, TDS/TCS, billable customer + project + markup, include open POs, Display Journal, Record Payment fields, Record Bulk Payment, Payments Made tab, Import Bills (1 MB, CSV/TSV/XLS, link to POs), shortcuts shift+b and c+b |
| S2 | https://www.zoho.com/in/books/help/bills/functions.html | Use Credits, Create Invoice from bill (markup), delete applied credits, Expected Payment Date, Create Vendor Credits (auto-applies, bill becomes Paid), Customize template, Bill of Entry, landed costs (enable, allocate by Quantity/Value, Skip, Save & Next, allocate from another bill) |
| S3 | https://www.zoho.com/in/books/help/bills/manage-bills.html | Bill statuses (Draft, Pending Approval, Open, Overdue, Unpaid, Partially Paid, Paid, Void), All Bills filter, custom views, column sort, Table icon column chooser (mandatory columns marked \*\*), Calendar view with "This month", Export Current View with password, Refresh List |
| S4 | https://www.zoho.com/in/books/help/bills/other-actions.html | Edit (pencil), header rows (remove header keeps lines), PDF, Print, Print Self-Invoice for unregistered vendor under RCM, Attach (help text says 5 files × 5 MB, now outdated: current limit 5 × 10 MB, §3.10; Drag & Drop, Cloud, Documents), Clone, Make Recurring, Void with reason ("Void it"), Convert to Draft to reactivate, Delete (payments/credits must be removed first), Export Bills with PII checkbox and password |
| S5 | https://www.zoho.com/in/books/help/bills/preferences.html | Bill settings tabs: Approvals, Fields (Notes "Show in all PDFs"), Validation Rules, Buttons, Related Lists |
| S6 | https://www.zoho.com/in/books/help/purchase-order/ and /basic-functions.html, /functions.html, /manage-po.html, /other-actions.html, /preferences.html | Enable POs, New PO fields (Vendor Name, Deliver To Organization/Customer, Purchase Order#, Reference#, Date, Expected Delivery Date, Shipment Preference), Save as Draft / Save and Send, Pre-GST PO, auto-number gear popup, bulk add, PO from vendor page, Convert to Bill, Cancel Items (not service items; status becomes Closed), Reopen Cancelled Items, Expected Delivery Date (logged in history), Mark as Cancelled (Open only, cannot reopen), comments (internal), Customize template, statuses (Draft, Open, Closed, Cancelled, Partially Billed, Billed), filters, column chooser, export, email, share public link with expiry and secure verification, headers/subtotals as line items, PO close rule (receive / bill / both), Allow vendors to accept/decline, Custom Status |
| S7 | https://www.zoho.com/inventory/help/purchase-orders/purchase-receive.html | Receive button on PO, New Purchase Receive (Purchase Receive#, Received Date, Quantity to receive, Select or Scan items, serial/batch), Save as In Transit / Save as Received, receive billed vs unbilled items, Convert to Bill from the Receives tab, edit, export, delete (Zoho Inventory help; Zoho Books shares this module when inventory is on) |
| S8 | https://www.zoho.com/in/books/kb/bills/why-recurring.html | Recurring Bills must be enabled in Settings > General; then appears under Purchases |
| S9 | https://www.zoho.com/en-in/erp/help/purchases/recurring-bills/create-recurring-bills.html | Recurring bill profile fields (Profile Name, Repeat Every, Starts On, Ends On, Never Expires, Accounts Payable, Payment Terms), child bills, manual child bill, bulk update (Zoho ERP India help, same engine as Books; used for detail only) |
| S10 | https://www.zoho.com/in/books/help/payments-made/ and /vendor-payments.html, /vendor-advance.html, /payments-made-operations/*.html, /preferences.html | Bill payment and vendor advance statuses (Draft, Pending Approval, Approval Rejected, Approved, Paid, Void), Bill Payment and Vendor Advance tabs, payment number preferences, "apply to bill?" prompt, Pay in Full, Clear Applied Amount, excess payment popup, refunds, reverse charge and TDS on advances, Apply to Bills, bulk update, bulk submit for approval, bulk delete, Edit, Upload Files, Payment History, Void with reason, View Journal, Delete, PDF/Print, Email, filters (Draft, Paid, Void, check filters, Advance Payments, Bill Payments), custom view builder, Customize Columns (lock icon) |
| S11 | https://www.zoho.com/in/books/help/expense/ and /basic-functions.html, /manage-expenses.html, /mileage-expenses.html, /other-actions.html, /preferences.html | New Expense fields (Date, Employee, Expense Account, Itemize, Amount, Paid Through, Vendor, GST Treatment, Reverse Charge, Tax, Invoice#, Customer + Billable + Project + markup, Attach Receipt, Reporting Tags), Save / Save & New, shortcuts shift+x, c+x, alt+s, statuses (Non-Billable, Unbilled, Invoiced, Reimbursed), Record Mileage (distance or odometer, vehicle, rate), Make Recurring, Convert to Invoice, Clone, Print, bulk Print Receipt / Delete / Bulk Update, Export (25 MB import limit), preferences (Associate employees, mileage account, unit, rates by date, vehicles) |
| S12 | https://www.zoho.com/in/books/help/vendor-credits/ and /basic-functions.html, /functions.html, /manage-credits.html, /other-actions.html | New Vendor Credits fields, statuses (Draft, Pending Approval, Open, Closed, Void), Apply to Bills (split across bills), Refund (partial allowed), Refund History, Import Refunds, comments, void/Convert to Draft, export of credits or refunds |
| S13 | https://www.zoho.com/in/books/help/transaction-approval/ and /configure-approvals.html, /simple-approval.html, /multi-level-approval.html, /custom-approval.html, /transaction-approval-workflow.html | Approvals available for Purchase Orders, Purchase Receives, Bills, Payments Made, Vendor Credits; No/Simple/Multi-Level (up to 10 levels, drag to reorder)/Custom (criteria, auto approve/reject, priority drag); preferences (approve own transactions, notify approvers, notify submitter); Save and Submit, Submit for Approval, Approve, bulk Approve, My Approvals, Final Approve, Reject with reason, Resubmit, filter by approval status, View Approval Details |
| S14 | https://www.zoho.com/in/books/help/accountant/budgets.html | Budgets: New Budget fields (Name, Fiscal Year, Budget Period, Income/Expense accounts, optional asset/liability/equity, reporting tag), Pre-fill from Previous Years' Actuals, auto-fill (fixed, adjust by amount, adjust by percentage), View Budget Vs Actuals, Customise Report (filter, basis, period, from/to), export, print, edit, clone, download, delete |
| S15 | https://www.zoho.com/in/books/help/contacts/ and /other-actions.html | New Vendor fields (Primary Contact, Company Name, Display Name, Email, Phone, GST Treatment, Place of Supply, PAN with Validate, Tax Preference, Currency, Opening Balance, Payment Terms, portal, Documents, addresses, contact persons up to 500, custom fields, reporting tags, remarks), import with duplicate handling, filters and custom views, additional addresses with their own GSTIN, TDS certificates, merge, recent activity timeline, Mark as Inactive, attach, Statement tab, Mails tab, Comments tab |
| S16 | https://www.zoho.com/in/books/help/settings/income-tds.html | TDS at line-item or transaction level, New TDS Tax fields (Tax Name, Rate, Applicable Income Tax Act, Section, accounts, higher rate, applicable period), TDS surcharge, cess, TDS groups (bills and vendor advances only), override TDS amount, cannot delete a used tax |
| S17 | https://www.zoho.com/in/books/help/vendor-portal/ | Vendor portal: Home (Outstanding Bills, Available Credits, Last Payment Received), view POs, Accept/Decline PO with reason, upload invoices to be converted to bills, payments, statements, comments |
| S18 | https://www.zoho.com/in/books/help/getting-started/keyboard-shortcuts.html | Shortcuts: shift+b Bills, shift+x Expenses, shift+p Purchase Orders, shift+5 Vendors, shift+m Payments Made; c+b new bill, c+x new expense, c+5 new vendor, c+m new vendor payment; N new; E edit, M mail, P print, D PDF; option+S save and send |
| S19 | https://www.zoho.com/in/books/accounting-mobile-apps/ | Phone images: Payments Made detail (Android), expense detail with "Tap to attach receipt" (iOS), Record Expense widget, document scanner |
| S20 | https://apps.apple.com/in/app/id710446064 | App Store listing "Accounting App - Zoho Books": phone screenshots (dashboard with Total Payables and Overdue Bills; expense detail), description says bills, recurring bills and vendor credits are in the app |
| S21 | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/about-the-commitments-tool/ | Commitments Contracts tab: recycle bin, export CSV/PDF, Create, search, filters, sort, overflow menu, grouping, Table Settings, expand to change orders, inline status change, grand totals |
| S22 | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/create-purchase-orders/ and /create-subcontracts/ | Create menu (Subcontract, Purchase Order), General Information (Contract #, Contract Company, Title, Status, Executed, Default Retainage, Description, Sign with DocuSign), attachments, accounting method (Amount Based vs Unit/Quantity), SOV add line / import CSV (add or replace), Inclusions & Exclusions, Contract Dates, Contract Privacy, Create / Create & Send with DocuSign / Cancel, duplicate numbers not allowed |
| S23 | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/manage-rows-and-columns-in-the-commitments-tool/ | Table Settings (row height, column toggles, Select All, Reset to Default), drag columns, sort, group by, pin left/right, autosize, hide column |
| S24 | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/configure-advanced-settings-commitments/ | Commitment settings: private by default, enable POs/subcontracts, change order tiers (1/2/3), always-editable SOV, default distributions, default accounting method per type, default retainage, enable comments/financial markup/payments/invoices, show cost codes on invoice PDFs, Subcontractor SOV tab |
| S25 | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/add-a-subcontractor-sov-to-a-commitment/ and /enable-retainage-on-a-purchase-order-or-subcontract/ | Subcontractor SOV with "Remaining To Allocate", Send SSOV Notification dialog, retainage settings and accounting-method lock |
| S26 | https://v2.support.procore.com/product-manuals/invoicing-project/tutorials/send-an-invite-to-bill-to-an-invoice-contact/, /review-a-subcontractor-invoice-as-an-invoice-administrator/, /set-or-release-retainage-on-a-subcontractor-invoice/ | Invite to Bill options (Work and Materials, Retainage Release, Work, Materials & Retainage), invite email with Yes/No, line-item approve/reject with reason, Save / Save & Change Status, set and release retainage by amount or percent |
| S27 | https://v2.support.procore.com/product-manuals/budget-project/tutorials/read-a-budget/, /lock-a-budget/, /add-a-budget-line-item/ | Procore Standard Budget columns and formulas, negative values in red, lock/unlock budget, Create > Budget Line Item |
| S28 | https://v2.support.procore.com/product-manuals/direct-costs-project/tutorials/create-a-direct-cost/ | Direct cost types (Expense, Invoice, Payroll), fields, Add Group, Add Line, auto-calculate vs override amount, Save As Draft / Save & Start Workflow, statuses that hit the budget |
| S29 | https://v2.support.procore.com/product-manuals/commitments-ios/tutorials (create PO, view POs and subcontracts, respond to workflow) | iOS: quick create (+), PO fields on phone, offline creation, Purchase Orders / Subcontracts tabs, General / Schedule of Values / Change Orders subtabs, workflow banner, Respond (Approved, Reject, Return) with attachments |
| S30 | https://apps.apple.com/us/app/procore/id374930542 | App exists; its store screenshots show field tools, not commitments (not used as evidence) |
| S31 | https://www.zoho.com/in/books/accounting-software-demo/ (hash routes #/bills, #/bills/new, #/purchaseorders, #/purchaseorders/new, #/vendors, #/vendors/new, #/paymentsmade, #/paymentsmade/new, #/expenses, #/expenses/new, #/vendorcredits, #/vendorcredits/new, #/recurringbills, #/recurringbills/new) | Public live demo of the current Zoho Books India web app with generated sample data, no sign-in. Confirmed current list pages, view menus, ⋯ menus (Sort by, Import, Export submenus), Customize Columns modal, bulk bar, bill details states (overdue, pending approval, void), Review Unmatched Items, Credits Available, Comments & History panel, Edit/New Bill forms, PO, vendor, payment, expense, vendor credit and recurring bill screens. Nothing was saved, sent or recorded. |
| S32 | https://www.zoho.com/in/books/help/documents/documents.html | Documents module, Autoscan, inbox statuses, inbox email address, clearing the inbox, add-on pricing (India ₹499/month) |
| S33 | https://www.zoho.com/in/books/kb/bills/upload-bill-button-not-present.html | "Upload Bill" appears on Bills only after Autoscan is enabled |
| S34 | https://www.zoho.com/in/books/help/gst/gstr2b-reconcile.html | GSTR-2B fetch, reconciliation tabs and actions, regenerate, QRMP rule |
| S35 | https://www.zoho.com/in/books/academy/taxes-and-compliance/msme-45-days-payment-rule.html | MSME 45-day rule (Section 43B(h)); Zoho Books records MSME details and shows outstanding payments to MSME vendors |
| S35b | https://www.zoho.com/in/books/help/gst/ims.html | Invoice Management System: pull, actions, review tabs, push to GSTN |
| S36 | https://www.zoho.com/in/books/help/items/advanced-inventory.html | Zoho Inventory add-on extends Books inventory features (context for purchase receives) |
| S37 | https://www.zoho.com/in/books/help/online-payments/icicibank-integration.html | Pay vendors via ICICI Bank from bills: fields, transfer types, OTP, bulk and advance payments |

Not reachable: support.procore.com (old site) returned HTTP 403 to the headless browser; the v2 site states the old one is obsolete. No YouTube walkthrough was used, so no motion (animation timing) is evidenced from video; motion notes are marked unverified.

---

## 2. How the purchase-to-pay flow fits together in the leaders

**Zoho Books.** Purchases is a left-sidebar group with these children (current UI, see `img/purchase-bills-01-zb-vendor-new-form.png`): Vendors, Expenses, Recurring Expenses, Purchase Orders, Bills, Recurring Bills, Payments Made, Vendor Credits. Purchase Receives appears under Purchases when inventory tracking is on. The normal chain is Vendor → Purchase Order → (Purchase Receive and/or Bill, "in any sequence") → Payment Made, with Vendor Credits and Vendor Advances applied against bills. Expenses are the no-PO path (with receipts). Every transaction posts a journal you can display at the bottom of its page. Budgets live under Accountant and compare account-level budgets with actuals.

**Procore.** Work is project-based. The project's Commitments tool holds purchase orders and subcontracts; each has a schedule of values (SOV) whose lines carry a budget code. Subcontractors bill against the SOV through the Invoicing tool, period by period, with retainage withheld. The Budget tool shows, per budget code, the original budget, approved changes, committed costs (from commitments), direct costs (from the Direct Costs tool), job-to-date costs and forecasts. Direct costs are the no-commitment path.

---

## 3. Screen-by-screen walkthrough

### 3.1 Zoho Books: Vendors list

**Purpose and path.** Purchases > Vendors (shortcut shift+5; new vendor c+5). URL pattern in the web app is `/app/<org-id>#/contacts?filter_by=...` (unverified; not visible in screenshots).

**Layout.** Standard Zoho list page: view selector at top left ("All Vendors ▾"), "+ New" and a More (☰ / ⋯) menu at top right, table below with checkboxes, a Table icon to choose columns at the left of the header row. When a record is opened, the list collapses into a narrow left column and the record opens on the right (split view; see the PO split view in `img/purchase-bills-11-zb-po-detail-view.png`, which uses the same pattern).

**View selector.** "All Vendors ▾" opens a dropdown with a search box, a collapsible DEFAULT FILTERS group with a count badge (6), the views All vendors, Active Vendors, CRM Vendors, Duplicate Vendors, Inactive Vendors, Vendors - Reorder Items (each with a favourite star), a collapsible CREATED BY ME group with its own count, and "+ New View" at the bottom (live demo, `img/purchase-bills-123-zb-live-vendors-filter.png`).

![Live demo, current UI (sample data is generated by the demo): "All Vendors" view menu with search, DEFAULT FILTERS (6) All vendors, Active Vendors, CRM Vendors, Duplicate Vendors, Inactive Vendors, Vendors - Reorder Items, each with a star; CREATED BY ME (1); "New View". Behind it the vendor list columns COMPANY NAME, EMAIL, WORK PHONE, PAYABLES, UNUSED CREDITS. Source S31.](img/purchase-bills-123-zb-live-vendors-filter.png)

**More menu (list).** Import Vendors (choose "Vendors" or "Vendor's Contact Persons"), export, refresh (S15). Import supports CSV/TSV/XLS up to 25 MB, duplicate handling (Skip Duplicates or Overwrite Vendors), character encoding, delimiter, field mapping with saved selections, preview.

**Search.** On transaction forms the vendor picker matches name, vendor number or company name, needs at least 3 characters, and keywords can be in any order (S15).

### 3.2 Zoho Books: New Vendor form

![New Vendor form, current UI: Prefill from GST portal banner, Primary Contact, Company Name, Display Name, Email, Phone and Mobile with +91, Vendor Language, tabs Other Details / Address / Contact Persons / Bank Details / Custom Fields / Reporting Tags / Remarks; GST Treatment, GSTIN/UIN with "Get Taxpayer details", Source of Supply, PAN with Validate, MSME Registered. Also shows the Purchases sidebar. Source S15.](img/purchase-bills-01-zb-vendor-new-form.png)

**Header.** Title "New Vendor". A blue banner: "Prefill Vendor details from the GST portal using the Vendor's GSTIN. Prefill >".

**Top fields (in order).** Primary Contact (Salutation dropdown, first name, last name), Company Name, Display Name\* (red label = required; dropdown that offers combinations of the names), Email Address (envelope icon), Phone (country code "+91" dropdown + work phone, then a second "+91" + Mobile), Vendor Language (default English). Info (i) icons sit next to several labels.

**Tabs.** Other Details (default), Address, Contact Persons, Bank Details, Custom Fields, Reporting Tags, Remarks.

**Other Details tab.** GST Treatment\* (e.g., "Registered Business - Regular"), GSTIN / UIN\* with a "Get Taxpayer details" link, Source of Supply\* (e.g., "[TN] - Tamil Nadu"), PAN with a "Validate" link (checks PAN validity and Aadhaar linking, S15), "MSME Registered?" checkbox ("This vendor is MSME registered"). Help text also lists Tax Preference (Taxable / Tax Exempt), Currency, Opening Balance, Payment Terms, Enable Portal, Portal Language, Documents (Upload File).

**Address tab.** Billing Address and Shipping Address, with "Copy billing address" (S15). Country/Region required when GST is on.

**Contact Persons tab.** Up to 500 persons, "+ Add Contact Person" (S15).

**Save.** Save / Cancel at the bottom (not in the crop; S15 says "Click Save").

### 3.3 Zoho Books: Vendor details page

The vendor page shares its layout with the customer page. Screens captured are of customers (`Zylker`, `Customer`), so labels that are customer-specific ("Sales" tab) differ on vendors; the vendor tab list from S6/S13/S15 is Overview, Comments, Transactions, Mails, Statement (plus Related Lists and integrations).

![Contact details page, 2022 UI (customer record): header buttons Edit, attach (paperclip), New Transaction ▾, More ▾, close X; tabs Overview, Comments, Transactions, Related Lists, Mails, Statement, Zoho CRM; left column "Add Additional Address" and OTHER DETAILS (Customer Type, Default Currency INR, Payment Terms, Portal Status "Enabled (1 of 2 Contacts)", Portal Language, GST Treatment, GSTIN, PAN); Additional Address popover with Tax Information dropdown and "Manage Tax Informations". Source S15.](img/purchase-bills-03-zb-vendor-additional-gstin.png)

**Header.** Display name (large) at left. Right: "Edit", paperclip (attach files to the vendor), "New Transaction ▾" (primary colour), "More ▾", close "X" (returns to full list).

**New Transaction menu (vendor).** Section heading PURCHASES: Bill, Bill Payment, Expense, Recurring Bill, Recurring Expense, Purchase Order, Vendor Credits, Journals (`img/purchase-bills-07-zb-vendor-new-transaction-po.png`, old UI). Choosing one opens the create form with the vendor prefilled.

![Vendor page "New Transaction" menu, old UI: PURCHASES heading with Bill, Bill Payment, Expense, Recurring Bill, Recurring Expense, Purchase Order, Vendor Credits, Journals. Source S6.](img/purchase-bills-07-zb-vendor-new-transaction-po.png)

**More menu (contact).** Captured on a customer (`img/purchase-bills-06-zb-vendor-more-menu-inactive.png`, old UI): Associate Templates, Stop all Reminders, Email Contact | Configure Client Portal, Clone, Link to Vendor, Merge Contacts | Mark as Inactive | Delete. Groups are separated by dividers. For vendors, S15 and S17 add "TDS Certificates", "Configure Vendor Portal", "Merge Customers/Vendors", "Enable all Reminders" (toggle state of Stop all Reminders).

![Contact More menu, old UI (customer record): Associate Templates, Stop all Reminders, Email Contact, Configure Client Portal, Clone, Link to Vendor, Merge Contacts, Mark as Inactive, Delete. Source S15.](img/purchase-bills-06-zb-vendor-more-menu-inactive.png)

**Overview tab.** Left column: address block, "Add Additional Address" link, collapsible OTHER DETAILS (chevron) with currency, payment terms, portal status (with a gear on hover to configure portal, S17), portal language, GST treatment, GSTIN, PAN. Right column: an Income/expense chart with period selector ("Last 6 Months ▾") and basis ("Accrual ▾"), and a recent-activity timeline at the bottom right (S15). For a vendor the summary shows payables and unused credits (partly visible in `img/purchase-bills-07-zb-vendor-new-transaction-po.png`: "Unused C…", "Payment … Receipt").

**Additional addresses with their own GSTIN.** The Additional Address popover has Attention, Country / Region, Tax Information (searchable dropdown listing GSTINs with state, plus "Manage Tax Informations" which opens "Add New Tax Information": enter GSTIN/UIN and the Place of Supply fills automatically), street lines. Choosing that address on a transaction makes the transaction use that GSTIN (S15).

**Statement tab.** Period dropdown ("This Month"), "Filter By: All ▾", icons for Print, PDF and Excel, a primary "Send Email" button, a heading "Vendor Statement For <name>" with the date range, and the statement preview below (live demo, `img/purchase-bills-126-zb-live-vendor-statement.png`; the demo fills the preview with a sample bill).

![Live demo vendor Statement tab: "This Month", "Filter By: All", print, PDF and Excel icons, "Send Email", "Vendor Statement For …" with date range (the demo shows raw ISO timestamps and a sample bill in the preview). Source S31.](img/purchase-bills-126-zb-live-vendor-statement.png)

**TDS Certificates.** More > TDS Certificates > Add New opens "Create TDS Certificate" with Vendor\*, Certificate Number\*, Certificate Type\* (e.g., "Nil or Lower Deduction"), Start Date\*, End Date\*, Issue Date, Upload Certificate ("You can upload a file that is 1MB or lesser"), TDS Tax\* (TDS SECTION + TDS RATES pickers, e.g., "Section 393(1) Sl7" and "Dividend [10%]"), Notes, Save / Cancel (`img/purchase-bills-04-zb-vendor-tds-certificate.png`, current UI). The TDS Tax picker becomes available only after End Date and Certificate Type are set (S15). Certificates can be edited, marked inactive or deleted.

!["Create TDS Certificate" form for a vendor, current UI: Vendor, Certificate Number, Certificate Type "Nil or Lower Deduction", Start/End/Issue dates, Upload Certificate (1 MB), TDS Tax section + rate, Notes, Save/Cancel. Source S15.](img/purchase-bills-04-zb-vendor-tds-certificate.png)

**Mails, Comments tabs.** Mails lists emails sent to the contact; Comments allows internal comments that the contact never sees (S15).

### 3.4 Zoho Books: Purchase Orders list

**Path.** Purchases > Purchase Orders (shift+p). Must be enabled in Settings > General (S6).

![Live demo "All Purchase Orders" view menu: search box, DEFAULT FILTERS (13): All, PendingApproval, Approved, Draft, Open, Billed, Partially Billed, Received, then (scrolling) Closed, Canceled, Dropshiped, Billed and Not Received, Received and Not Billed; "New View". Behind it the list shows a RECEIVED column, an attachment icon per row, "Total Count: View", "50 per page" and "1 - 12" pager. Source S31.](img/purchase-bills-116-zb-live-po-filter.png)

**Columns and column chooser.** Clicking the Table icon at the left of the header row opens a checklist of columns with drag handles (⋮⋮) to reorder: DATE\*\*, PURCHASE ORDER#\*\*, REFERENCE#, VENDOR NAME\*\*, STATUS\*\*, BILLED STATUS, AMOUNT\*\*, EXPECTED DELIVERY DATE, COMPANY NAME (unchecked by default), then Save / Cancel (`img/purchase-bills-17-zb-po-rearrange-columns.png`). Columns marked \*\* are mandatory and their checkbox cannot be cleared (S3, S6).

![PO list column chooser, old UI: table icon, checkboxes with \*\* on mandatory columns, drag handle, Save/Cancel. Source S6.](img/purchase-bills-17-zb-po-rearrange-columns.png)

**Sorting.** Click a column header to sort; an arrow shows direction; click again to reverse (S6).

**More menu (list).** Import Purchase Orders (CSV/TSV/XLS, max 1 MB, option to auto-generate PO numbers on import), Export Purchase Orders, Export Current View (CSV/XLS/XLSX + password), Refresh List (S6).

**"+ New" split button.** The dropdown beside "+ New" offers "Create Purchase Order (Pre GST)" for transactions dated before 1 July 2017 (S6).

**Split view.** When a PO is open, the left column shows "All Purchase Orders ▾", "+ New" and a ☰ menu, then compact rows: vendor name, PO number (link), date, amount, status in colour (OPEN, CLOSED) (`img/purchase-bills-11-zb-po-detail-view.png`, old UI, UK sample in £).

### 3.5 Zoho Books: New Purchase Order

![New Purchase Order form, old UI: Vendor Name\* with search button and currency badge, "Open Purchase Orders" link, BILLING ADDRESS with CHANGE, Deliver To\* Organization/Customer radio with "Change destination to deliver", Purchase Order#\* with gear, Reference#, Date, Expected Delivery Date, Shipment Preference; footer Save as Draft, Save and Send, Cancel. Source S6.](img/purchase-bills-08-zb-po-create-form.png)

**Fields in order.** Vendor Name\* (searchable dropdown with clear "×", a search-magnifier button that opens an advanced vendor search, and a currency badge such as "USD"/"INR"), "Open Purchase Orders" link (shows the vendor's open POs), Billing Address with "CHANGE", Deliver To\* (radio: Organization or Customer; shows the address, a pencil to edit, "Change destination to deliver"), Purchase Order#\* (auto number with a gear icon), Reference#, Date, Expected Delivery Date, Shipment Preference (dropdown "Choose the shipment preference or type to add"). Below (not in crop): item table, totals, Notes, Terms & Conditions, attachments (S6).

**PO number gear.** Opens "Purchase Order#" dialog: "Your purchase order numbers are set on auto-generate mode to save your time. Are you sure about changing this setting?" with radios "Continue auto-generating purchase order numbers" (Prefix "PO-", Next Number "00003") or "I will add them manually each time", Save / Cancel (`img/purchase-bills-09-zb-po-number-preferences.png`).

!["Purchase Order#" numbering dialog, old UI: continue auto-generating (Prefix PO-, Next Number) or add manually; Save/Cancel. Source S6.](img/purchase-bills-09-zb-po-number-preferences.png)

**Item table.** Same item table as bills (section 3.8): item, account, quantity, rate, tax, amount; header rows ("Insert New Header") and, outside India, subtotal rows (S6 says line-item subtotals are supported only in Global, Canada and US editions).

**Add Items in Bulk.** A two-pane dialog: left, "Type to search or scan the barcode of the item" with rows showing item name, Purchase Rate, Stock on Hand, and a green tick on selected items; right, "Selected Items (n)" with − qty + steppers; footer Add Items / Cancel (`img/purchase-bills-10-zb-po-bulk-add-items.png`).

!["Add Items in Bulk" dialog, old UI: search/scan box, items with Purchase Rate and Stock on Hand, green ticks, Selected Items (3) with quantity steppers, Add Items/Cancel. Source S6.](img/purchase-bills-10-zb-po-bulk-add-items.png)

**Footer.** Save as Draft, Save and Send (primary), Cancel. With approvals on, the Save as Draft dropdown also has "Save and Submit" (S13; see the same footer on invoices in `img/purchase-bills-67-zb-approval-save-submit.png`).

![Create-form footer with approvals on (invoice form): Save as Draft menu open with "Save and Submit". Source S13.](img/purchase-bills-67-zb-approval-save-submit.png)

### 3.6 Zoho Books: Purchase Order details page

![PO split view, old UI: left list; right header PO-00005 with pencil, PDF, print, email, paperclip, More ▾, close; history entries (created, marked as open, converted to Bill 21 "View the bill"), "+ Add Comment", "Bill Status: BILLED", PDF preview with green "Closed" ribbon and Customize ▾. Source S6.](img/purchase-bills-11-zb-po-detail-view.png)

**Header toolbar (old UI).** Pencil (edit, key E), PDF (key D), Print (key P), Email (key M), paperclip (attach), primary action ("Convert to Bill"; with inventory also "Receive"), More ▾, close X.

![PO header with Convert to Bill highlighted twice: in the toolbar and in the "WHAT'S NEXT" card "Complete Your Purchase — You can create bills and receives (in any sequence) with this order to complete your purchase." Tabs WHAT'S NEXT, COMMENTS & HISTORY, BILLS. Old UI. Source S6.](img/purchase-bills-12-zb-po-convert-to-bill.png)

**Tabs under the header.** WHAT'S NEXT (a hint card with the next step and a ⋮ menu to dismiss), COMMENTS & HISTORY (timeline + "+ Add Comment"; comments are internal), BILLS (bills created from this PO), RECEIVES (when inventory is on; `img/purchase-bills-19-zi-receive-button.png`).

**More menu.** Current UI (live demo, Open PO): Expected Delivery Date, Cancel Items, Clone | Delete | Mark as Received (`img/purchase-bills-118-zb-live-po-detail-more.png`). The 2019 help figure showed Convert to Bill, Expected Delivery Date, Mark as Cancelled, Clone, Delete; S6 adds Reopen Cancelled Items.

![Live demo Open PO: toolbar Edit, Send Email, PDF/Print ▾, Convert to Bill, ⋯ (open: Expected Delivery Date, Cancel Items, Clone, Delete, Mark as Received); "Submitted by" chip; WHAT'S NEXT "Convert this to a bill…" with Convert to Bill; Show PDF View toggle; split list with vendor, PO number, date, amount, status, attachment icon. Source S31.](img/purchase-bills-118-zb-live-po-detail-more.png)

**Expected Delivery Date dialog.** Shows the current value ("Expected delivery date - 19/09/2019"), a month calendar with « » navigation, Notes\* (required), Save / Cancel (`img/purchase-bills-14-zb-po-expected-delivery-dialog.png`). The change is logged in Comments & History, where it can be deleted with a delete icon and confirmation (S6).

!["Expected Delivery Date" dialog on a PO, old UI: current date line, month calendar, required Notes, Save/Cancel. Source S6.](img/purchase-bills-14-zb-po-expected-delivery-dialog.png)

**Cancel Items dialog.** "Choose the items and the quantity to be canceled", table ITEM DETAILS, QUANTITY ORDERED, BILLED, QUANTITY TO CANCEL (input), remove (⊗) per row, Save / Cancel (`img/purchase-bills-13-zb-po-cancel-items-dialog.png`). After saving, the PO status becomes Closed. In a Partially Billed PO only unbilled items can be cancelled; service items cannot be cancelled ("No items are available for cancellation") (S6).

!["Cancel Items" dialog on a PO, old UI: ITEM DETAILS, QUANTITY ORDERED, BILLED, QUANTITY TO CANCEL, remove icons, Save/Cancel. Source S6.](img/purchase-bills-13-zb-po-cancel-items-dialog.png)

**Mark as Cancelled.** Only Open POs; confirmation (Yes, then Proceed); a cancelled PO cannot be reopened (S6).

**Email.** Current UI has a "Send Email" text button in the toolbar (`img/purchase-bills-119-zb-live-po-detail.png`); the old UI used an envelope icon. Below the PDF preview: "PDF Template: '' Change".

![Live demo Open PO with Show PDF View on: blue "Open" ribbon, "Customize ▾" on the preview, "PDF Template: … Change" under it; toolbar Edit, Send Email, PDF/Print ▾, Convert to Bill, ⋯; comment icon and close at top right. Source S31.](img/purchase-bills-119-zb-live-po-detail.png)

**Share link.** "Share" opens a popup: Visibility = Public, Link Expiration Date, Generate Link, Copy Link. Secure public links require the vendor to verify with the email or phone on the vendor record (S6). Not captured.

**PDF preview.** The PO renders as its PDF template with a status ribbon (green "Closed", blue "Open") and a "Customize ▾" button at the top right of the preview to change template (S6).

**PO statuses.** Draft, Open (sent/marked issued), Partially Billed, Billed, Received, Closed, Cancelled; with approvals also Pending Approval and Approved; the live view list also has Dropshiped, "Billed and Not Received" and "Received and Not Billed" (`img/purchase-bills-116-zb-live-po-filter.png`, DOM text); custom statuses can be added in settings (S6).

### 3.7 Zoho Books / Inventory: Purchase Receives

![PO header (2022 UI) with "Branch: Head Office", toolbar pencil, PDF, print, email, paperclip, Receive (highlighted), Convert to Bill, More; tabs WHAT'S NEXT, COMMENTS & HISTORY, BILLS, RECEIVES; WHAT'S NEXT card with Receive and Convert to Bill; "Show PDF View" toggle. Source S7.](img/purchase-bills-19-zi-receive-button.png)

**Path.** From a PO: Receive. A Purchase Receives list also exists under Purchases (S7: "Go to the Purchase Receives module under Purchases").

![New Purchase Receive form: Purchase Receive#\* PR-00003 with gear, Received Date\*, banner "You can also select or scan the items to be included from the purchase order. Select or Scan items", table ITEMS & DESCRIPTION, ORDERED, USED, QUANTITY TO RECEIVE with remove icon, Notes (For Internal Use), footer split button "Save as In Transit ▴" and Cancel. Source S7.](img/purchase-bills-20-zi-receive-form.png)

**Fields.** Purchase Receive#\* (auto with gear), Received Date\*, a hint with "Select or Scan items" (scan barcodes or pick items; each scan increases the quantity), item table (ordered, already received/used, quantity to receive), serial/batch entry when advanced tracking is on ("Add Serial Number" / "Add Batch Number"), Notes (For Internal Use).

**Save options.** "Save as In Transit" (goods dispatched but not yet arrived) or, from the arrow, "Save as Received" (S7).

**Billed vs unbilled.** If the PO is partly billed, radios "Receive Unbilled items" / "Receive Billed items" appear; billed items are grouped under "Bill# - 453423 (1 Items)" with "Remove Bill" (`img/purchase-bills-21-zi-receive-billed-unbilled.png`).

![New Purchase Receive on a partly billed PO (2022 UI): "Receive Unbilled items" / "Receive Billed items" radios, items grouped under Bill# with "Remove Bill". Source S7.](img/purchase-bills-21-zi-receive-billed-unbilled.png)

**Receives tab on the PO.** RECEIVES (count), BILLS, COMMENTS & HISTORY; columns PURCHASE RECEIVE#, RECEIVED ON, BILL#, and per row "Convert to Bill" and a delete (bin) icon (`img/purchase-bills-22-zi-receive-convert-to-bill.png`). Converting opens a New Bill prefilled from the receive, so you bill only what arrived.

![PO RECEIVES tab: PURCHASE RECEIVE#, RECEIVED ON, BILL#, "Convert to Bill" link and delete icon per receive. Source S7.](img/purchase-bills-22-zi-receive-convert-to-bill.png)

**PO closing rule.** Settings > Purchase Orders: close the PO "When a Purchase Receive is recorded", "When a Bill is created", or "When Receives and Bills are recorded" (S6).

**Approvals.** Purchase Receives can have approvals (S13).

**Do purchase receives exist in Zoho Books India?** Settled as: only with inventory tracking and the Zoho Inventory add-on. The PO close rule and the approvals list both name Purchase Receives (S6, S13), and Books help says the add-on extends Books inventory features (S36); but the live Books demo sidebar has no Purchase Receives entry and `/in/books/help/purchase-receives/` returns 404. All receive screenshots (19–22) are Zoho Inventory screens.

### 3.8 Zoho Books: New Bill

**Path.** Purchases > Bills > "+ New" (c+b), or PO > Convert to Bill, or Receive > Convert to Bill, or vendor > New Transaction > Bill.

![New Bill header, old UI, India: Vendor Name\* with search and INR badge, GST treatment link "Registered Business - Regular", Source Of Supply\*, Destination Of Supply\*, Bill#\*, Order Number, Bill Date\* with "To create transaction dated before 01-07-2017, click here", Due Date, Payment Terms "Due on Receipt", checkbox "This transaction is applicable for reverse charge". Source S1.](img/purchase-bills-23-zb-bill-new-header.png)

**Header fields in order.** Vendor Name\* (picker, search button, currency badge), the vendor's GST treatment shown as a link under the name (click to change), Source Of Supply\* (from the vendor's GSTIN; read-only-looking), Destination Of Supply\*, Bill#\* (the vendor's invoice number, typed), Order Number, Bill Date\*, pre-GST link, Due Date, Payment Terms (changing terms recalculates Due Date: "Net 15" = 15 days after bill date), "This transaction is applicable for reverse charge" checkbox. The current help (S1) adds: Shipping Address (from vendor, "New Address"), Delivery Address (Locations or Customer), Delivery Recipient GST Details (edit icon; GSTIN and legal name; "is Unregistered Person?" sets GSTIN to URP). From 1 January 2027 e-invoicing is mandatory for RCM self-invoices from unregistered vendors and imports of services, so these address and HSN details must be filled (S1).

![Bill item table, current UI: "Item Rates Are: Tax Exclusive", "Discount Type: At transaction level", "Bulk Update Line Items"; columns ITEM DETAILS, ACCOUNT, QUANTITY, RATE, TAX, CUSTOMER DETAILS, AMOUNT; rows with image placeholder, description box, GOODS/SERVICE badge, "HSN Code: Update" / "SAC: Update", Stock on Hand under quantity, tax "IGST [18%]" with "Eligible For ITC ✎", "Select Customer"; drag handles at row start; ⋯ and ⊗ per row; "Add another line ▾" and "+ Add Landed Cost". Source S1.](img/purchase-bills-24-zb-bill-item-table.png)

**Item table.** Above it: "Item Rates Are" (Tax Exclusive / Tax Inclusive) and "Discount Type" (At transaction level / At line item level), and "⚙ Bulk Update Line Items" (set reporting tags for all lines at once). Columns: ITEM DETAILS (item picker, image thumbnail, description, GOODS or SERVICE badge, HSN Code or SAC with "Update ✎"), ACCOUNT (e.g., Inventory Asset, Cost of Goods Sold), QUANTITY (with "Stock on Hand" for tracked items), RATE, TAX (dropdown, and below it "Eligible For ITC ✎" to mark input tax credit eligibility), CUSTOMER DETAILS ("Select Customer"; for billable expenses), AMOUNT. Each row has a drag handle (⋮⋮) on the left to reorder, and on the right a ⋯ menu (associate reporting tags, clone line, "Insert New Header") and a remove ⊗. Footer: "Add another line" split button (dropdown: "+ Add items in bulk", "New Header") and "+ Add Landed Cost (i)".

![Newer item table variant (current UI, from TDS help): "Item Table" header with "Scan Item" and "Bulk Actions"; columns ITEM DETAILS, QUANTITY, RATE (with calculator icon), TAX, TDS, AMOUNT; per-row sub-bar "Select an account", "Select a project", "Reporting Tags"; TDS dropdown open with search, TDS group, rates (Commission or Brokerage [2%], Dividend [10%], …), "+ New TDS Tax" and note "To view or manage TDS, go to Settings > Direct Taxes > TDS Rates"; "Add New Row ▾" and "Add Items in Bulk". Source S16.](img/purchase-bills-76-zb-tds-line-item.png)

**Line-level TDS (current UI).** When TDS is set to "At Line Item Level" in Settings > Direct Taxes, the item table gains a TDS column; selected lines can get a rate in bulk with "Update TDS"; the row has a sub-bar for account, project and reporting tags; the header has "Scan Item" (barcode) and "Bulk Actions" (S16).

**Billable to customer.** Choosing a customer in CUSTOMER DETAILS shows "Non-Billable ✎"; the pencil opens "Billing preferences": Billable checkbox, Project Name dropdown, "Mark up by (i)" with %, Update / Cancel (`img/purchase-bills-27-zb-bill-billable-customer.png`). A default markup can be set in settings and is prefilled (S1). Billable lines later appear as unbilled items when invoicing that customer, and the bill's More menu gets "Create Invoice".

!["Billing preferences" popover on a bill line, old UI: Customer Details "Non-Billable ✎", Billable checkbox, Project Name, "Mark up by" %, Update/Cancel. Source S1.](img/purchase-bills-27-zb-bill-billable-customer.png)

**Include open POs.** Below Item Details, a purchase-order option opens "Open Purchase Orders": checkbox list with PURCHASE ORDER DETAILS (number and Reference#), DATE, AMOUNT, Add / Cancel (`img/purchase-bills-28-zb-bill-include-open-po.png`); several POs can be pulled into one bill (S1).

!["Open Purchase Orders" dialog on a bill, old UI: checkbox list of the vendor's open POs with Reference#, date and amount; Add/Cancel. Source S1.](img/purchase-bills-28-zb-bill-include-open-po.png)

**Add Items in Bulk (bills, India).** Same two-pane dialog with "Purchase Rate: Rs.…" and Stock on Hand (`img/purchase-bills-25-zb-bill-add-items-bulk.png`).

!["Add Items in Bulk" on a bill (India sample, INR purchase rates and Stock on Hand). Source S1.](img/purchase-bills-25-zb-bill-add-items-bulk.png)

![Bill totals, India: Sub Total; Discount with % dropdown and "Apply after tax" link; Discount Account\* with hint; IGST [18%]; editable "Adjustment" label and amount with (?) help; radio TDS / TCS with rate dropdown (e.g., "Reduced TCS Rate for COVID 0.075%") and amount with edit pencil; Total (₹). Source S1.](img/purchase-bills-26-zb-bill-totals-tds-tcs.png)

**Totals block.** Sub Total; Discount (number + %/₹ toggle; "Apply after tax"/"Apply before tax" link); Discount Account\* (required when discount is used; "You can create a new account with type as Expense or Other Expense."); tax lines (IGST, or CGST + SGST); Adjustment (label itself is editable, amount can be negative, help icon); TDS or TCS radio with rate picker; the computed TDS/TCS amount has a pencil to override; Total (₹). TDS applies on the Sub Total; TCS on the total including charges and taxes (S1).

**Below the totals.** Notes, attachments (older help text says "5 files, 5MB each"; current limit is 5 files × 10 MB on bills, see §3.10), PDF template choice, then "Save as Draft" and "Save as Open"; with approvals, "Save and Submit"; with landed costs, "Save as Open and Apply Landed Costs" (S1, S2, S13).

**Landed cost allocation.** After "Save as Open and Apply Landed Costs" (or later via "Allocate Landed Costs"), the "Allocate Landed Cost" dialog shows Charge, Amount, Allocation Method\* (Quantity / Value), "Balance: Rs. 0.00", a table ITEM DETAILS, AMOUNT (qty × rate), CHARGE (RS.) editable, Save / Cancel (`img/purchase-bills-38-zb-bill-landed-cost-allocation.png`). With several landed costs, "Save & Next" and "Skip" step through them. Landed costs can be allocated only to inventory-tracked items, and can come from another bill (More > Add Landed Costs) (S2).

!["Allocate Landed Cost" dialog, old UI: Charge, Amount, Allocation Method Quantity/Value, Balance, per-item Charge inputs. Source S2.](img/purchase-bills-38-zb-bill-landed-cost-allocation.png)

**Pre-GST bill.** The "click here" link under Bill Date creates a bill dated before 1 July 2017 (old tax regime) (`img/purchase-bills-23-zb-bill-new-header.png`).

### 3.9 Zoho Books: Bills list

![Bills list, old UI: "All Bills ▾"; top right "Upload Bill ▾", "+ New ▾", gear, list/split/calendar view toggles, "Page Tips"; columns DATE, BILL#, REFERENCE NUMBER, VENDOR NAME, STATUS (OVERDUE in orange, PARTIALLY PAID and PAID in green), DUE DATE, AMOUNT (sorted, arrow), BALANCE DUE, search icon; Table icon at far left of header. Source S3.](img/purchase-bills-40-zb-bills-sort-columns.png)

**Top bar.** View selector "All Bills ▾" (left). Right: "Upload Bill ▾" (upload a vendor invoice file; Zoho autoscans it into a bill draft; the dropdown offers more upload sources; behaviour partly unverified), "+ New ▾", gear (module settings), view toggles (☰ list, split list, calendar), "Page Tips". The More (⋯) menu holds Import Bills, Export Bills, Export Current View, Refresh List (S1, S3, S4).

**Columns.** DATE, BILL#, REFERENCE NUMBER, VENDOR NAME, STATUS, DUE DATE, AMOUNT, BALANCE DUE; a search (magnifier) icon at the end of the header row opens column search. Status text is coloured: "OVERDUE" orange, "PAID"/"PARTIALLY PAID" green. In other captures the status reads "OVERDUE BY 1 DAY", "OVERDUE BY 4 DAYS" (`img/purchase-bills-31-zb-bills-bulk-select-more.png`).

![Bills list with three rows selected, old UI: bulk bar "Link to existing Purchase Order", PDF, print, More ▾ (Record Bulk Payment, Bulk Update, Bulk Delete), "3 Bill(s) Selected"; statuses "OVERDUE BY n DAYS". Source S1.](img/purchase-bills-31-zb-bills-bulk-select-more.png)

![Live demo "All Bills" view menu: search box, DEFAULT FILTERS (11) with stars: All, Draft, PendingApproval, Open, Draft, Pending, Overdue, Unpaid (the list scrolls to Partially Paid, Paid, Void per the page text); "New View". The list behind shows statuses OPEN, PAID, DRAFT, VOID, OVERDUE, PENDING APPROVAL and APPROVAL OVERDUE and an orange warning icon after each bill number. Source S31.](img/purchase-bills-99-zb-live-bills-filter.png)

**Multi-select and bulk actions.** Ticking rows replaces the header with a bulk bar: "Link to existing Purchase Order", PDF, Print, "More ▾" (Record Bulk Payment, Bulk Update, Bulk Delete) and a count "3 Bill(s) Selected"; selected rows are shaded (`img/purchase-bills-31-zb-bills-bulk-select-more.png`). With approvals, bulk "Approve" appears (S13).

**Record Bulk Payment.** Header: Paid Through\*, Payment Mode. "Transaction Details" with a running "Total: ₹223.50". One block per vendor: vendor name, Payment Date\*, Reference#, Payment Amount, "Hide Bills ⌄ / Show Bills ›" toggle that expands a sub-table (BILL DATE, DUE DATE, BILL#, BILL AMOUNT, AMOUNT DUE, checkbox per bill). Save / Cancel (`img/purchase-bills-32-zb-bills-record-bulk-payment.png`). Payments can be for one or several vendors (S1).

!["Record Bulk Payment" screen, old UI: Paid Through, Payment Mode, running Total, a block per vendor with Payment Date, Reference#, Payment Amount and Hide/Show Bills. Source S1.](img/purchase-bills-32-zb-bills-record-bulk-payment.png)

**Calendar view.** The second view toggle switches to "Bills" > "Bills Summary (?)": month tabs (Nov 2017 … Mar 2018 in the demo), a calendar icon for a year/month picker, a Sun–Sat month grid with overdue amounts in orange on their due dates ("Rs.767,255.00"), today shaded; hovering the first toggle shows the tooltip "List View" (`img/purchase-bills-105-zb-live-bills-calendar.png`). "This month" returns to the current month (S3).

![Live demo Bills calendar view: "Bills Summary" with month tabs and picker icon, overdue amounts on due dates, tooltip "List View" on the list toggle, "+ New" and ⋯. Source S31.](img/purchase-bills-105-zb-live-bills-calendar.png)

**Export Current View.** Dialog: "Only the current view with its visible columns will be exported…", Export As\* CSV / XLS / XLSX, "Password to protect the file", note that only the first 10,000 rows export ("Backup Your Data" link), Export / Cancel (`img/purchase-bills-42-zb-bills-export-current-view.png`).

!["Export Current View" dialog: CSV/XLS/XLSX, password, 10,000-row note with "Backup Your Data". Source S3.](img/purchase-bills-42-zb-bills-export-current-view.png)

**Export Bills (full).** Select Module\* (Bills), All Bills / Specific Period, Fields in Export File (template, "+ Add New"), Export As\*, "Include Sensitive Personally Identifiable Information (PII) while exporting.", password, note "first 25,000 rows", Export / Cancel (`img/purchase-bills-47-zb-bills-export-dialog.png`).

!["Export" dialog for Bills: Select Module, All Bills / Specific Period, Fields in Export File, format, PII checkbox, password, 25,000-row note. Source S4.](img/purchase-bills-47-zb-bills-export-dialog.png)

**Import Bills.** More > Import Bills: Choose File (CSV/TSV/XLS, 1 MB), sample file link, "Link bills to its corresponding Purchase Orders" checkbox, encoding, delimiter, Next; "Map Fields" page shows "Your Selected File: sample_bills.csv", "The best match to each field on the selected file have been auto-selected.", rows ZOHO BOOKS FIELD → IMPORTED FILE HEADERS (Bill Number\*, PurchaseOrder, Bill Date\* with date format, Due Date, Bill Status, TDS Percent, TDS Account, GST Treatment, GSTIN, Currency Code, Exchange Rate…), "Save these selections…", Next; Preview; Import (`img/purchase-bills-34-zb-bills-import-map-fields.png`).

![Bill import "Map Fields" step: selected file name, auto-matched fields, Bill Number\*, Bill Date\* with date format, TDS, GST Treatment, GSTIN, currency fields. Source S1.](img/purchase-bills-34-zb-bills-import-map-fields.png)

**Bill statuses.** Draft, Pending Approval, Open, Overdue, Unpaid, Partially Paid, Paid, Void (S3); approval adds Approved/Rejected filters (S13).

### 3.10 Zoho Books: Bill details page

**Old toolbar.** Bill number at left; right: pencil (Edit), PDF, Print, paperclip, "Record Payment ▾" (primary split button), "More ▾", close X (`img/purchase-bills-44-zb-bill-attach-files.png`).

![Bill attach popover, old UI: "maximum of 5 files, 5MB each", Drag & drop, Cloud, Documents. Source S4.](img/purchase-bills-44-zb-bill-attach-files.png)

**Current toolbar.** Top line: "Location:" and bill number at left; "Upload files" and "Comments & History" links at right, close X. Second line: "✎ Edit", "PDF ▾" (Print, Print Self-Invoice), "Record Payment ▾", "⋮" (more), and at the far right a checklist icon and a chat icon. A "✦ WHAT'S NEXT" banner suggests the next step (e.g., "…is overdue. You can record the payment for this bill if paid." with a "Record Payment" button). A "Show PDF View" toggle switches between the PDF preview and the data view (`img/purchase-bills-43-zb-bill-print-self-invoice.png`).

![Bill details, current UI, reverse-charge bill: PDF dropdown open with "Print" and "Print Self-Invoice"; WHAT'S NEXT banner with Record Payment; "Reverse Charge Summary" table (CGST2.5 (2.5%) ₹2,750.00, SGST2.5 (2.5%) ₹2,750.00, Total ₹5,500.00); "Self Invoice Number 5"; Show PDF View toggle on; PDF preview with orange "Overdue" ribbon and "Balance Due ₹1,10,000.00". Source S4.](img/purchase-bills-43-zb-bill-print-self-invoice.png)

**Reverse charge.** For a reverse-charge bill the page shows a "Reverse Charge Summary" (rate and tax amount per component, total) and a "Self Invoice Number" (with info icon). For an unregistered vendor, PDF ▾ > "Print Self-Invoice" prints the self-invoice the buyer must raise under RCM (S4).

**More menu (old UI).** Use Credits, Void, Expected Payment Date | Clone, Make Recurring, Create Vendor Credits, View Journal | Delete (`img/purchase-bills-45-zb-bill-void-dialog.png`). S2/S4 add Create Invoice (when billable lines exist), Create Bill of Entry (imports), Add Landed Costs, Allocate Landed Costs (button).

![Bill More menu, old UI: Use Credits, Void (highlighted), Expected Payment Date, Clone, Make Recurring, Create Vendor Credits, View Journal, Delete. Source S4.](img/purchase-bills-45-zb-bill-void-dialog.png)

**Attach.** Attachment limit, stated once for the whole file: the current UI allows 5 files of 10 MB each on bills and payments and 10 files of 10 MB each on purchase orders (live demo, `img/purchase-bills-115-zb-live-bill-new-attachments.png`, `img/purchase-bills-121-zb-live-po-new-items.png`); the 2019 help figure and S4 text say 5 MB, which is outdated. The old paperclip popover had three tiles: Drag & drop, Cloud, Documents (`img/purchase-bills-44-zb-bill-attach-files.png`).

**Record Payment (single bill).** Dialog "Payment for 13": Payment Made\* (INR; defaults to the balance; partial allowed), Payment Date\*, Payment Mode (Cash…), Paid Through\* (e.g., Petty Cash), Reference#, Notes, Attach File(s) ("You can upload a maximum of 5 files, 5MB each"), Save / Cancel (`img/purchase-bills-30-zb-bill-record-payment.png`). The current help adds "Tax Deducted" (Amount Withheld + Tax Account) and "Send a Payment Made email notification" (S1).

!["Payment for 13" dialog (record payment on one bill), old UI: Payment Made (INR), Payment Date, Payment Mode, Paid Through, Reference#, Notes, Attach File(s). Source S1.](img/purchase-bills-30-zb-bill-record-payment.png)

**Payments Made tab.** Shows "PAYMENTS MADE (1)" next to COMMENTS & HISTORY; columns DATE, PAYMENT #, REFERENCE#, PAYMENT MODE, AMOUNT; hovering a row reveals edit ✎ and delete 🗑 icons (`img/purchase-bills-33-zb-bill-payments-made-tab.png`). A Credits Applied tab appears when credits were used; hover a row to delete it (S2).

![Bill "PAYMENTS MADE (1)" tab, old UI: date, payment #, reference, mode, amount, with edit and delete icons. Source S1.](img/purchase-bills-33-zb-bill-payments-made-tab.png)

**Use Credits.** "Apply credits for 13": "Bill Balance Rs.38,285.00"; table CREDIT TYPE, DATE, AMOUNT AND TDS, AVAILABLE BALANCE, AMOUNT APPLIED (input, "Pay in Full" link), TDS APPLIED; TOTAL; "Total Amount Applied: (Amount Applied + TDS Applied)"; "Final Bill Balance"; Save / Cancel (`img/purchase-bills-35-zb-bill-use-credits.png`).

!["Apply credits for 13" (Use Credits on a bill), old UI: Bill Balance, credits with available balance, Amount Applied with "Pay in Full", TDS Applied, Final Bill Balance. Source S2.](img/purchase-bills-35-zb-bill-use-credits.png)

**Expected Payment Date.** Calendar + Notes\* + Save / Cancel; logged in Comments & History and deletable there (`img/purchase-bills-36-zb-bill-expected-payment-date.png`).

!["Expected Payment Date" dialog on a bill, old UI: calendar, required Notes, Save/Cancel. Source S2.](img/purchase-bills-36-zb-bill-expected-payment-date.png)

**Create Vendor Credits from a bill.** Warning dialog: "On creating a credit for this vendor, the credit amount will be applied to this bill. Do you want to continue?" with "Do not show this again" and Proceed / Cancel (`img/purchase-bills-37-zb-bill-create-vendor-credit-confirm.png`). The credit copies all items; once saved it is applied and the bill becomes Paid; any excess stays as credit balance (S2).

![Confirmation when creating a vendor credit from a bill: warning icon, message, "Do not show this again", Proceed/Cancel. Source S2.](img/purchase-bills-37-zb-bill-create-vendor-credit-confirm.png)

**Void / reactivate / delete.** Void asks for a reason ("Void it"); a voided bill drops out of reports; "Convert to Draft" (with reason) reactivates it; payments and applied credits must be deleted first before voiding or deleting (S4).

**Journal.** At the bottom, "Display Journal ▾" expands the posting: ACCOUNT, DEBIT, CREDIT; e.g., Accounts Payable, Other Expenses, TDS Payable, Inventory Asset, "Reverse Charge Tax Input but not due", "Output IGST"; footer "Amount is displayed in your base currency INR" and totals (`img/purchase-bills-29-zb-bill-journal.png`).

!["Display Journal" at the bottom of a bill, old UI: Accounts Payable, Other Expenses, TDS Payable, Inventory Asset, Reverse Charge Tax Input but not due, Output IGST; base currency INR note. Source S1.](img/purchase-bills-29-zb-bill-journal.png)

**Make Recurring.** Opens "New Recurring Bill" prefilled with the bill. Current UI (live demo): vendor block (billing address with edit, remarks, GST Treatment ✎, GSTIN ✎), Source of Supply\*, Destination of Supply\*, Profile Name\*, Repeat Every\* (default Week), Start On, Ends On with "Never Expires" (checked by default), then the item table; footer Save / Cancel (`img/purchase-bills-140-zb-live-recurring-bill-new.png`). New Bill also has a "Make Recurring" link in its footer (`img/purchase-bills-113-zb-live-bill-new-header.png`).

![Live demo "New Recurring Bill": Vendor Name with search and INR badge, vendor side panel tab, billing address, remarks, GST Treatment and GSTIN with edit pencils, Source/Destination of Supply, Profile Name\*, Repeat Every\* "Week", Start On, Ends On, Never Expires (checked), Save/Cancel. Source S31.](img/purchase-bills-140-zb-live-recurring-bill-new.png)

**Comments & History.** Internal comments and an audit trail (created, sent, converted, payment recorded, expected date) with user and timestamp (`img/purchase-bills-11-zb-po-detail-view.png` shows the same component on a PO).

### 3.11 Zoho Books: Recurring Bills

Enabled in Settings > General (S8). The profile form is shown in `img/purchase-bills-140-zb-live-recurring-bill-new.png`. Profile fields: Vendor Name, Profile Name, Repeat Every (weekly, monthly, custom…), Starts On, Ends On / Never Expires, Accounts Payable, Payment Terms, item table, discount, adjustments, notes (S9). The live list shows per profile: vendor, amount, frequency (Weekly/Monthly/Yearly), status ACTIVE (green) / STOPPED (red) / EXPIRED (grey) and "Next Bill on <date>"; the view menu offers All, Active, Stopped, Expired (DOM text). The profile page has a pencil, "Create Bill", "More ▾" and close; tabs Overview and Recent Activities; a summary strip Bill Amount, Next Bill Date, Recurring Period; DETAILS (Profile Status badge, Start Date, End Date, Payment Terms); and "All Child Bills ▾" listing each generated bill with its status and a "Record Payment" button (`img/purchase-bills-141-zb-live-recurring-bill-detail.png`).

### 3.12 Zoho Books: Payments Made

**Path.** Purchases > Payments Made (shift+m; new c+m).

**List view menu.** "All Payments ▾": All Payments, Draft, Paid, Void, Paid via Check, To Be Printed Checks, Uncleared Checks, Cleared Checks, Void Checks, each with a star to favourite; "+ New Custom View" at the bottom (`img/purchase-bills-54-zb-pm-new-custom-view.png`, current UI). S10 also lists Advance Payments and Bill Payments filters.

!["All Payments" view menu, current UI: payment and cheque filters with favourite stars, "New Custom View". Source S10.](img/purchase-bills-54-zb-pm-new-custom-view.png)

**Custom view builder.** Name, Mark as Favorite, criteria rows (field, comparator, value; "+ Add Criterion"), CRITERIA PATTERN (e.g., "1 AND 2"), Columns Preference (drag from AVAILABLE COLUMNS to SELECTED COLUMNS), Visibility (Only Me / Only Selected Users & Roles / Everyone) (S10).

**Customize Columns.** "Customize ▾ > Customize Columns" popup; locked columns show a lock icon (S10).

**New payment form.** Two tabs at top: "Bill Payment" and "Vendor Advance". In the current UI every field below Vendor Name stays greyed until a vendor is chosen, and the bills table shows "There are no bills for this vendor." (`img/purchase-bills-131-zb-live-pm-new-bill-payment.png`).

![Live demo new Bill Payment: tabs Bill Payment / Vendor Advance, Vendor Name\* "Select Vendor", greyed Payment #\* (gear), Payment Made\*, hint "Initiate payments for your bills directly from Zoho Books by integrating with one of our partner banks. Set Up Now", Payment Date\*, Payment Mode, Paid Through\*, Reference#, "Clear Applied Amount", bill table columns Date, Bill#, Bill Amount, Amount Due, Payment Made on (i), Payment; empty text "There are no bills for this vendor."; Save/Cancel disabled. Source S31.](img/purchase-bills-131-zb-live-pm-new-bill-payment.png)

- Bill Payment fields: Vendor Name, Branch, Location, Payment# (gear → "Configure Payment Number Preferences": "Auto-generate payment numbers" with Prefix and Next Number, or "Add payment number manually for this payment"; Save / Cancel; `img/purchase-bills-50-zb-pm-payment-number-prefs.png`), Payment Made (on entry a popup asks whether to apply the amount to bills: Yes applies, No keeps the extra as excess), Payment Date, Payment Mode ("+ Configure Payment Mode"), Paid Through, unpaid bills table with a Payments column per bill, "Pay in Full", "Clear Applied Amount", Notes (internal), Attachments (S10).
- Save as Draft / Save as Paid. If the amount exceeds the bills, the "Excess Payment" dialog says the excess will be stored as vendor credits and names the account; "Continue to Save" / Cancel (`img/purchase-bills-51-zb-pm-excess-payment.png`).
- Vendor Advance fields: Vendor Name, Destination of Supply, Branch, Location, Payment#, Description of Supply (printed on the payment voucher), Payment Made, exchange rate (editable), Reverse Charge (shows Tax field), TDS (reason and %, editable amount), Payment Date, Payment Mode, Paid Through, Deposit To, Reference#, Notes, Upload File (S10).

!["Excess Payment" confirmation, current UI: excess stored as vendor credits, "Continue to Save"/Cancel. Source S10.](img/purchase-bills-51-zb-pm-excess-payment.png)

!["Configure Payment Number Preferences" dialog, current UI. Source S10.](img/purchase-bills-50-zb-pm-payment-number-prefs.png)

**Payment details page.** Header: payment number; right "Upload files" and "Payment History" (opens a right pane with the action history), close X. Toolbar: "✎ Edit", "✉ Email", "PDF/Print ▾", "⋮" (Void, View Journal, Refund, Delete). Preview: "PAYMENTS MADE" voucher with green "Paid" ribbon, Payment#, Payment Date, Reference Number, Paid To, Payment Mode, Paid Through and a green "Amount Paid" box (`img/purchase-bills-52-zb-pm-detail.png`). Vendor advances also show "Apply to Bills" (and "Mark as Paid" if draft) (S10).

![Payment made details, current UI: Edit, Email, PDF/Print ▾, ⋮; Upload files, Payment History; voucher with Paid ribbon and Amount Paid box. Source S10.](img/purchase-bills-52-zb-pm-detail.png)

**Bulk actions.** Select rows → "Bulk Update" (dialog "Bulk Update Vendor Payment": field dropdown + value, note "All the selected vendor payment will be updated with the new information and you cannot undo this action.", Update / Cancel; `img/purchase-bills-53-zb-pm-bulk-update.png`), "Submit for Approval", More > "Bulk Delete" (not for payments with refunds) (S10).

!["Bulk Update Vendor Payment" dialog, current UI: field dropdown, value box, no-undo note, Update/Cancel. Source S10.](img/purchase-bills-53-zb-pm-bulk-update.png)

**Refunds.** More > Refund on a payment or advance: Amount (prefilled with balance), Refunded On, Payment Mode, Exchange Rate, Description of Supply, To Account, Description; Refund History tab with hover edit/delete (S10).

**Statuses.** Draft, Pending Approval, Approval Rejected, Approved, Paid, Void (S10).

### 3.13 Zoho Books: Expenses

**Path.** Purchases > Expenses (shift+x; new c+x).

![Live demo "Record Expense": tabs Record Expense / Record Mileage; Date\*, Expense Account\* with "Itemize", Amount\* with INR picker, Paid Through\*, Expense Type\* Goods/Services, SAC, Vendor with search, GST Treatment\*, Source of Supply\*, Destination of Supply\*, Reverse Charge checkbox, Invoice#\*, Notes (Max. 500 characters); receipt zone "Drag or Drop your Receipts — Maximum file size allowed is 10MB — Upload your Files ▾"; footer "Save (Opt+S)", "Save and New (Opt+N)", Cancel. Source S31.](img/purchase-bills-134-zb-live-expense-new.png)

**Record Expense fields.** Date\*, Employee (if enabled), Expense Account\*, Expense Type\* (Goods / Services), HSN or SAC, "Itemize" (split into lines), Amount\* (currency picker + amount; tax inclusive/exclusive), Paid Through\*, Vendor, GST Treatment\*, Vendor GSTIN\* + Validate, Destination/Place Of Supply\*, Reverse Charge, Tax, Invoice#, Notes, Customer Name + Billable + Projects + markup, Reporting Tags. Right side: a large receipt drop zone (S11).

**Itemize.** Switches to a table ("< Back to single expense view"): EXPENSE ACCOUNT\* (with Goods/Services chip and SAC Update), NOTES, TAX (with "Eligible For ITC ✎"), AMOUNT\*; row ⋯ menu: Change Order, Remove, Associate Tags (`img/purchase-bills-56-zb-expense-itemize.png`).

![Itemized expense, old UI: Expense Account with Services chip and SAC, Notes, Tax with "Eligible For ITC", Amount; row menu Change Order, Remove, Associate Tags. Source S11.](img/purchase-bills-56-zb-expense-itemize.png)

**Reverse charge in expenses.** "Is this transaction applicable for reverse charge?" checkbox; Tax\* then shows "Reverse Charge" and "Eligible For ITC ✎"; Invoice#\* becomes required; Notes (`img/purchase-bills-57-zb-expense-reverse-charge.png`).

![Expense reverse charge block, old UI: "Is this transaction applicable for reverse charge?", Tax with "Reverse Charge" and "Eligible For ITC", Invoice#\*, Notes. Source S11.](img/purchase-bills-57-zb-expense-reverse-charge.png)

**Attach Receipt.** Dropdown: Attach from Desktop, Attach from Cloud, Attach from Documents; bin icon removes the receipt (`img/purchase-bills-58-zb-expense-attach-receipt.png`).

![Expense receipt drop zone, old UI: "Attach Receipt ▾" menu (Desktop, Cloud, Documents) and delete icon. Source S11.](img/purchase-bills-58-zb-expense-attach-receipt.png)

**Record Mileage.** Date\*, Employee, Vehicle, "Calculate mileage using\*" Distance travelled / Odometer reading, Distance\* with unit "Kilometer(s)" and "Rate per km = Rs.10.00 Change", Amount\* (computed, read-only), Paid Through\* (e.g., Employee Reimbursements), Vendor, Invoice#, Notes, Customer Name + Billable, Projects (`img/purchase-bills-59-zb-expense-mileage.png`).

!["Record Mileage" tab, old UI: Employee, Vehicle, Distance travelled/Odometer, Distance in km with rate, computed Amount, Paid Through, Vendor, Customer + Billable, Projects. Source S11.](img/purchase-bills-59-zb-expense-mileage.png)

**Save.** "Save" (alt/option+s) or "Save & New" (S11).

**Expenses list.** Columns DATE, EXPENSE ACCOUNT (link; "Split" for itemized), REFERENCE#, VENDOR NAME, PAID THROUGH, CUSTOMER NAME, STATUS (UNBILLED grey, NON-BILLABLE dark, INVOICED red) (`img/purchase-bills-60-zb-expense-status-list.png`). Status "Reimbursed" also exists (S11). Filters via "All Expenses ▾".

![Expenses list, old UI: Date, Expense Account, Reference#, Vendor, Paid Through, Customer, Status (UNBILLED, NON-BILLABLE, INVOICED). Source S11.](img/purchase-bills-60-zb-expense-status-list.png)

**Bulk bar.** Bin (delete), "Print Receipt", "Bulk Update", count "2 Expense(s) Selected" (`img/purchase-bills-61-zb-expense-bulk-actions.png`).

![Expenses bulk bar, old UI: delete, Print Receipt, Bulk Update, "2 Expense(s) Selected". Source S11.](img/purchase-bills-61-zb-expense-bulk-actions.png)

**Expense details.** Toolbar pencil, "Make Recurring", print, More ▾ (Clone, View Journal, Delete), close; "Convert to Invoice" when billable (S11). Make Recurring opens inline: Profile Name\*, Repeat Every\* (e.g., Week), Start On, Ends On, Never Expires, "Associate Tags", Save / Cancel (`img/purchase-bills-62-zb-expense-recurring-profile.png`).

![Make Recurring on an expense, old UI: Profile Name, Repeat Every (Week), Start On, Ends On, Never Expires, Associate Tags. Source S11.](img/purchase-bills-62-zb-expense-recurring-profile.png)

**Preferences.** Associate employees to expenses; Default Mileage Account; Default Unit (km/mile); mileage rates by start date; Vehicles tab ("+ New Vehicle"); Fields; Buttons (S11).

### 3.14 Zoho Books: Vendor Credits

**New Vendor Credits.** Current UI (live demo): Vendor Name\* (search, INR badge, vendor side panel), billing address, remarks with "more…", GST Treatment ✎ and GSTIN ✎, Source of Supply\*, Destination of Supply\*, Bill# (dropdown, links the credit to a bill), Bill Type, Credit Note#\* (gear); footer Save as Draft / Save as Open / Cancel (`img/purchase-bills-139-zb-live-vc-new.png`). The 2019 help also lists Order Number and Vendor Credit Date (S12).

![Live demo "New Vendor Credits": vendor block with GST details, Source/Destination of Supply, Bill#, Bill Type, Credit Note#\* with gear, Save as Draft / Save as Open / Cancel. Source S31.](img/purchase-bills-139-zb-live-vc-new.png)

**Apply to Bills.** "Apply credits from 10": "Balance: 1,755.00"; columns Bill#, Bill Date, Bill Amount, Bill Balance, Amount to credit (input); footer "Amount to credit" and "Remaining credits"; Save / Cancel (`img/purchase-bills-64-zb-vc-apply-to-bills.png`). When fully used, status becomes Closed (S12).

!["Apply credits from 10" (vendor credit to bills), old UI: balance, bill table with Amount to credit inputs, Remaining credits. Source S12.](img/purchase-bills-64-zb-vc-apply-to-bills.png)

**Refund.** "Refund (2)": Refunded On\*, Payment Mode, Reference#, Amount\* (INR) with "Balance: 40095", Deposit To\*, Description, Save / Cancel (`img/purchase-bills-65-zb-vc-refund.png`). Partial refunds allowed; Refund History tab lists them (S12).

![Vendor credit "Refund (2)" form, old UI: Refunded On, Payment Mode, Reference#, Amount with Balance, Deposit To, Description. Source S12.](img/purchase-bills-65-zb-vc-refund.png)

**Other actions.** Edit, PDF, Print, attach, Clone, Void (reason; "Void it"), Convert to Draft, Delete ("Delete it"), comments, export credits or refunds, import credits and refunds (S12).

**Statuses.** Draft, Pending Approval, Open, Closed, Void (S12).

### 3.15 Zoho Books: Transaction approvals

**Settings.** Settings > (module, e.g., Bills or Purchase Orders) > Approvals tab. The module settings page has tabs General, Approvals, Field Customization, Validation Rules, Custom Buttons, Related Lists, Custom Status (`img/purchase-bills-66-zb-approvals-type.png` shows these on Invoices; purchase modules use the same page, S5, S6). "Approval Type" cards: No Approval, Simple Approval, Multi-Level Approval (and Custom Approval per S13); below, "Approvers" with avatars and emails.

![Module settings Approvals tab (shown on Invoices; purchase modules use the same page), current UI: tabs, Approval Type cards, Approvers. Source S13.](img/purchase-bills-66-zb-approvals-type.png)

**Custom approval.** "New Custom Approval": Approval Name\*, Description (max 500 characters), "Define the criteria (if any)" rows (field, comparator, value, + and bin), "Add Criterion", Approvals: Configure Approval Flow / Auto Approve / Auto Reject, then level rows ("Choose an Approver manually" + user) (`img/purchase-bills-72-zb-custom-approval.png`). Several custom approvals are ordered by drag-and-drop priority (S13).

!["New Custom Approval" page: name, description, criteria (Total >= 100000), Add Criterion, Configure Approval Flow / Auto Approve / Auto Reject, approver level. Source S13.](img/purchase-bills-72-zb-custom-approval.png)

**Submit.** On create: Save as Draft dropdown > "Save and Submit" (`img/purchase-bills-67-zb-approval-save-submit.png`, invoice form). On a draft: "Submit for Approval" (S13).

**Approve / Final Approve / Reject.** The details page shows "Submitted by:" (avatar chip), "Current Approver:" (multi-level), "View Approval Details", a WHAT'S NEXT banner "Verify and approve the submitted …" with Approve and Reject buttons, and an "Approve ▾" toolbar button whose menu has Approve, Final Approve, Reject (that Final Approve lets admins bypass remaining levels is unverified: the help gives no detail) (`img/purchase-bills-68-zb-approval-approve.png`, `img/purchase-bills-69-zb-approval-final-approve.png`, `img/purchase-bills-70-zb-approval-reject.png`). Reject asks for a reason; a rejected transaction can be corrected and "Resubmit" (S13). That a rejection at any level rejects the whole multi-level transaction is unverified (the help gives no detail). A bill awaiting approval shows the same Approve split button and Approve/Reject banner as the Invoices screens (`img/purchase-bills-107-zb-live-bill-detail-pending-approval.png`); no bill or PO approval settings page was captured (U-56).

![Reject button in the WHAT'S NEXT banner of a submitted transaction (multi-level, with Current Approver). Source S13.](img/purchase-bills-70-zb-approval-reject.png)

!["Approve ▾" menu with Approve, Final Approve, Reject; Current Approver and View Approval Details. Source S13.](img/purchase-bills-69-zb-approval-final-approve.png)

![Submitted transaction awaiting approval (invoice): Submitted by chip, WHAT'S NEXT banner with Approve/Reject, "Approve ▾" in toolbar. Source S13.](img/purchase-bills-68-zb-approval-approve.png)

**Approval Details panel.** "Submitted by [user] on 05/03/2024", then one card per approver with name, email, "✓ Approved on: 05/03/2024" (green) (`img/purchase-bills-71-zb-approval-history.png`).

!["Approval Details" panel: submitter and date, approver card "Approved on". Source S13.](img/purchase-bills-71-zb-approval-history.png)

**Bulk approve.** Select transactions and click Approve; for multi-level, first switch the view to "My Approvals" (S13).

### 3.16 Zoho Books: Budgets and budget vs actuals

![Budgets empty state, old UI: sidebar Accountant > Budgets; heading "Budgets", "+ New Budget" top right; centred "Budget your business finance. Stay on top of your expenses." and "Create budgets for the various activities of your business, compare them with the actuals, and see how your business is performing." with "CREATE BUDGET" button. Source S14.](img/purchase-bills-73-zb-budget-new.png)

**Path.** Accountant > Budgets.

**Empty state.** Headline "Budget your business finance. Stay on top of your expenses.", body text, "CREATE BUDGET" button; "+ New Budget" also in the top bar (`img/purchase-bills-73-zb-budget-new.png`).

**New Budget.** Name, Fiscal Year, Budget Period (Monthly, Quarterly, Half-yearly, Yearly), Income Accounts, Expense Accounts, optional "Include Assets, Liability, and Equity Accounts in Budget", optional "Create this budget for a specific reporting tag". Then a grid of accounts × periods with "Pre-fill from Previous Years' Actuals" and per-row auto-fill (fixed amount, adjust by amount, adjust by percentage; negative values allowed to decrease) (S14).

**Budget page.** Title (e.g., "2019-2020"), FISCAL YEAR and BUDGET PERIOD summary, toolbar pencil, PDF, print, "View Budget vs Actuals" (primary), More ▾, close (`img/purchase-bills-74-zb-budget-vs-actuals.png`).

![Budget details header, old UI: Fiscal Year, Budget Period, edit/PDF/print, "View Budget vs Actuals", More. Source S14.](img/purchase-bills-74-zb-budget-vs-actuals.png)

**Budget vs Actuals report.** Customise Report (budget, filter: All Accounts / Accounts with Transactions / Budget Accounts / either; basis Accrual or Cash; period; From/To), Export As (PDF, XLS, XLSX), Print (S14).

**Note.** Zoho budgets are per ledger account (and optionally per reporting tag), not per project cost code. (The build judgement this raises is in section 7, #11.)

### 3.17 Zoho Books: TDS settings

**Settings > Direct Taxes > Income TDS Rates.** List "Active TDS Rates ▾" with columns TAX NAME, RATE (%), TAX TYPE (e.g., "Section 393(1) Sl7"), STATUS (Active); top right "+ New TDS Tax ▾" (dropdown: New TDS Surcharge, New TDS Cess), "+ TDS Group Tax", ⋯ (import/export) (`img/purchase-bills-75-zb-tds-new-tax.png`). New TDS Tax fields: Tax Name, Rate (%), Applicable Income Tax Act, Section, TDS Payable / Receivable accounts, "This is a Higher TDS Rate" + reason, Applicable Period. A used tax cannot be deleted, only made inactive; "View Associated Transactions" on hover (S16). Note the section numbers shown are the renumbered sections of the new Income-tax Act ("Section 393…"), not the old "194C" style names, although tax names keep the old numbers (e.g., "194A (10%)-TDS-94A").

!["Active TDS Rates" list, current UI: tax name, rate, section (Section 393…), status; "+ New TDS Tax ▾", "+ TDS Group Tax", ⋯. Source S16.](img/purchase-bills-75-zb-tds-new-tax.png)

### 3.18 Zoho Books: Vendor portal

![Vendor portal PO page: left nav (vendor avatar, Home, Purchase Orders, Invoices, Payments Received, Statements, Change Password, Log Out); top "< Back", "Accept" (primary), "Decline", download, print; comment box with "Add Comment"; PO preview with "Open" ribbon. Source S17.](img/purchase-bills-77-zb-vendor-portal-accept-po.png)

Vendors invited from the vendor page (More > Configure Vendor Portal, the gear next to Portal Status, or "Invite to Portal") get a portal with Home (Outstanding Bills, Available Credits, Last Payment Received, account details), Purchase Orders (filter All, Billed, Partially Billed, Cancelled; Accept / Decline with reason when enabled in preferences), Invoices (upload invoice images/PDFs, max 5 MB, which the buyer verifies and converts to bills), Payments Received, Statements, comments (S17).

### 3.19 Procore: Commitments tool (purchase orders and subcontracts)

**Path.** Project > Commitments > Contracts tab (also a Recycle Bin tab). Top right: "Export ▾" (CSV, PDF) and "+ Create ▾" with "Subcontract" and "Purchase Order" (`img/purchase-bills-78-pc-commitments-create-po.png`). Under the buttons, a "Select a column to group" bar (group by Contract Company, Status, etc.).

![Procore Commitments toolbar: "Export ▾" and "+ Create ▾" open with Subcontract and Purchase Order; "Select a column to group" below. Source S22.](img/purchase-bills-78-pc-commitments-create-po.png)

**Contracts table (from S21, S23; list screenshot not captured).** Search (magnifier expands), filters, column sort (blue arrow), column overflow menu (pin left/right/no pin, autosize this/all, hide, sort ascending/descending/none, group), drag to rearrange, Table Settings pane (row height, column toggles, Select All, Reset to Default; "#" and "Contract Company" cannot be hidden), expand arrow to show a contract's change orders, inline status change by clicking the status bubble, Contract Company link to the directory, grand totals row.

**Create Subcontract / Purchase Order.** "General Information" card: "Sign with DocuSign" checkbox (?), Contract # (auto-incremented from the last one, e.g., "SC--028"; duplicates rejected), Contract Company (select), Title, Status (badge, default "Draft"), Executed\* checkbox, Default Retainage (%), Description (rich-text toolbar: bold, italic, underline, strike, align, lists, indent, cut/copy/paste, font size, colour, highlight, link, undo/redo) (`img/purchase-bills-79-pc-subcontract-general.png`). No fields are required; clicking Create with nothing filled saves a Draft (S22). Purchase orders add Bill To, Ship To, Ship Via, Payment Terms, Delivery Date (S29).

![Procore subcontract "General Information": Sign with DocuSign, Contract #, Contract Company, Title, Status Draft, Executed, Default Retainage %, rich-text Description. Source S22.](img/purchase-bills-79-pc-subcontract-general.png)

**Schedule of Values card.** Columns #, Change Event Line Item, Budget Code (?), Description, Tax Code, Amount; empty state illustration (speech bubble with question marks and screws), "You Have No Line Items Yet", "Add Line"; footer "Add Line" and "Total: $0.00" (`img/purchase-bills-80-pc-subcontract-sov.png`). Budget code: search an existing code or "Create Budget Code". Amount-based lines: Budget Code, Description, Amount, Billed to Date, Amount Remaining. Unit/quantity lines: Budget Code, Description, Qty, UOM, Unit Cost (4 decimals), Amount (computed) (S22). "Import SOV from CSV" (blank or prefilled template; Add Additional Line Items or Replace Existing Line Items) (`img/purchase-bills-81-pc-sov-import-csv.png`). The accounting method can be changed only before any line exists; afterwards settings show "The Accounting Method of this Contract cannot be changed because it has one or more Line Items" (`img/purchase-bills-90-pc-retainage-unit-qty.png`).

![Procore commitment advanced settings: "Enable Completed Work Retainage"; Accounting Method Unit/Quantity Based, locked once lines exist. Source S25.](img/purchase-bills-90-pc-retainage-unit-qty.png)

![Procore "Import SOV from CSV" button under the SOV. Source S22.](img/purchase-bills-81-pc-sov-import-csv.png)

![Procore Schedule of Values empty state: columns, illustration, "You Have No Line Items Yet", Add Line, Total $0.00. Source S22.](img/purchase-bills-80-pc-subcontract-sov.png)

**Inclusions & Exclusions.** Two rich-text boxes (`img/purchase-bills-82-pc-inclusions-exclusions.png`).

![Procore "Inclusions & Exclusions" rich-text boxes. Source S22.](img/purchase-bills-82-pc-inclusions-exclusions.png)

**Contract Dates.** Start Date, Estimated Completion Date, Actual Completion Date, Signed Contract Received Date (date pickers) (`img/purchase-bills-83-pc-contract-dates.png`; the orange "^" is the help site's scroll-to-top button, not Procore).

![Procore "Contract Dates" card (the orange ^ is the help site's scroll-to-top button). Source S22.](img/purchase-bills-83-pc-contract-dates.png)

**Contract Privacy.** "Private" checkbox (on by default), select users who can see it, Invoice Contact (S22).

**Save.** Create / Create & Send with DocuSign / Cancel (S22).

**Retainage and invoice settings on a commitment.** Advanced Settings: INVOICE section "Enable Completed Work Retainage", "Enable Stored Material Retainage"; SCHEDULE OF VALUES "Accounting Method: Unit/Quantity Based" or "Amount Based" (`img/purchase-bills-90-pc-retainage-unit-qty.png`, `img/purchase-bills-91-pc-retainage-amount-based.png`).

![Procore commitment advanced settings: completed work and stored material retainage; Accounting Method Amount Based, locked. Source S25.](img/purchase-bills-91-pc-retainage-amount-based.png)

**Subcontractor SOV.** A "Subcontractor SOV" tab where the sub breaks each line into finer lines with drag handles (≡), "+ Add Line", and a "Remaining To Allocate" figure that must reach $0.00 (`img/purchase-bills-88-pc-subcontractor-sov-remaining.png`). "Send SSOV Notification?" dialog: "Please add at least one invoice contact in order to send this notification.", Invoice Contacts\*, Cancel / "Add & Send" (`img/purchase-bills-89-pc-sov-send-notification.png`).

![Procore "Send SSOV Notification?" dialog requiring an invoice contact; Cancel / Add & Send. Source S25.](img/purchase-bills-89-pc-sov-send-notification.png)

![Procore Subcontractor SOV tab: drag handles, line amounts, "+ Add Line", "Remaining To Allocate: $0.00". Source S25.](img/purchase-bills-88-pc-subcontractor-sov-remaining.png)

**Statuses (from S22, S27, S29).** Subcontract: Draft, Out for Bid, Out for Signature, Approved, Complete, Terminated, Void. Purchase order: Draft, Processing, Submitted, Partially Received, Received, Approved, Closed, Void. Change orders and invoices need Approved or Complete. Exact full lists are from memory except those named in S27/S29 (unverified beyond those).

**Settings.** S24: contracts private by default, enable POs, enable subcontracts, change order tiers (1/2/3; fixed after first CCO), allow Standard users to create CCOs/PCOs, always-editable SOV, default distributions (commitment, CCO, PCO, RFQ, invoice), default accounting method per type, default retainage %, enable comments, completed work retainage, financial markup, payments, invoices, show cost codes on invoice PDFs, stored material retainage, Subcontractor SOV.

### 3.20 Procore: Invoicing tool (subcontractor invoices)

**Invite to Bill.** Invoicing > Subcontractor tab; select rows (checkboxes; header checkbox selects all); "Send Invites ▾": Work and Materials, Retainage Release, "Work, Materials & Retainage" (`img/purchase-bills-86-pc-invite-to-bill-options.png`). Button is greyed when the commitment has no invoice contact, its SSOV is not approved, or the billing period's due date has passed. After sending, a success banner appears and counts move from "Not Invited" to "Invited" (S26).

![Procore Invoicing, Subcontractor tab: rows selected, "Send Invites ▾" with Work and Materials, Retainage Release, Work, Materials & Retainage. Source S26.](img/purchase-bills-86-pc-invite-to-bill-options.png)

**Invite email.** Project name header, "DO NOT FORWARD THIS EMAIL…", "You have been invited to bill this period by … for the billing period 12/01/24 - 12/31/24", Invoice Details (Commitment, Invoice Type, Billing Period, Invited By, Due Date), "Do you want to bill this period?" Yes / No buttons (`img/purchase-bills-87-pc-invite-to-bill-email.png`).

![Procore "Invite to Bill" email: invoice details and "Do you want to bill this period?" Yes/No. Source S26.](img/purchase-bills-87-pc-invite-to-bill-email.png)

**Review (from S26, not captured).** Open the invoice > Schedule of Values > Edit; per line, grey ✓ to approve (turns green) or grey ✗ to reject (turns red, opens "Reason (Optional)" + Add); Save keeps Under Review, "Save & Change Status" opens a status window with Overall Comments. Rejection reasons print in a "Reasons for Difference" table on the PDF.

**Retainage on invoices (S26).** Enter "Work Retainage this Period ($)" or "(%)", the other is computed; release by entering "Total Retainage Released"; a banner shows the total retainage being released. A new invoice inherits the previous invoice's retainage %.

### 3.21 Procore: Budget tool

![Procore Budget tool, "Procore Standard Budget" view (data blurred by Procore): View dropdown, filter dropdowns, fullscreen icon; columns Description, Original Budget Amount, Approved COs, Revised Budget, Pending Budget Changes, Projected Budget, Committed Costs, Direct Costs, Job to Date Costs, Pending Cost Changes, Projected Costs, Forecast To Complete, Estimated Cost at Completion, Pro(jected Over/Under); "Report Grand Total" row. Source S27.](img/purchase-bills-84-pc-budget-standard-view.png)

**Columns and formulas (S27).** Revised Budget = Original + budget modifications + approved COs; Projected Budget = Revised + Pending Budget Changes; Committed Costs = approved/complete subcontracts, approved POs and approved COs; Direct Costs = direct costs in Pending, Revise and Resubmit, Approved; Job to Date Costs = Direct Costs + Subcontractor Invoices; Pending Cost Changes = subcontracts Out for Signature, POs Processing/Submitted/Partially Received/Received, pending COs; Projected Costs = Committed + Direct + Pending Cost Changes; Forecast to Complete = Projected Budget − Projected Costs; Estimated Cost at Completion = Projected Costs + Forecast to Complete; Projected Over/Under = Projected Budget − Estimated Cost at Completion. A line is shown in red when a calculated value is negative.

**Toolbar.** "+ Create ▾" (Budget Line Item…), "Unlock Budget" / "Lock Budget", "Export ▾", "⋮" (`img/purchase-bills-92-pc-budget-add-line-item.png`). Locking freezes Original Budget; later changes go through change orders or budget modifications (S27).

![Procore Budget toolbar: "+ Create ▾" with Budget Line Item, "Unlock Budget", "Export ▾", ⋮. Source S27.](img/purchase-bills-92-pc-budget-add-line-item.png)

### 3.22 Procore: Direct Costs tool

"+ Create ▾": Create Direct Cost, Import Direct Costs; "Export ▾" beside it (`img/purchase-bills-85-pc-direct-cost-create.png`). Form (S28): Type (Expense, Invoice, Payroll), Date, Vendor (from the company directory; required for Invoice), Employee, Terms, Description, Received Date, Paid Date, Attachments, Currency, Exchange Rate; line table with "Add Group" and "Add Line": Budget Code, calculator/override toggle, Description, Qty, UOM, Unit Cost, Amount. Save As Draft or Save & Start Workflow. Once not Draft, the amount appears in the budget's Direct Costs column; unbudgeted codes are highlighted on the budget (S28).

![Procore Direct Costs "+ Create ▾": Create Direct Cost, Import Direct Costs. Source S28.](img/purchase-bills-85-pc-direct-cost-create.png)

---

### 3.23 Zoho Books live demo: current UI observations (December 2026)

**What this is.** Zoho runs a public demo of the real current web app at https://www.zoho.com/in/books/accounting-software-demo/ (S31). Every screen carries a "DEMO ACCOUNT" banner, the organization is "Demo Org" ("This is a Test organization."), and the sample data is generated on each load: names are random, amounts have odd extra decimals (₹956.00193) and bill numbers repeat. Ignore the data; the layout, labels, menus and states are the product's. Nothing was saved, sent or recorded. Every finding here was captured on 20 December 2026.

**Global chrome (all purchase screens).** Dark top bar: Books logo, recent-history clock icon, search "Search in <Module> ( / )" (the "/" key focuses it) with a scope dropdown on the magnifier, organization name, a blue "+" quick-create button, people icon, bell, gear, avatar, app grid. Left sidebar with expandable groups (Items, Sales, Purchases, Time Tracking, Accountant), "Configure Features >" at the bottom and a collapse "⇤" button. A thin right rail holds help, what's-new, video and other icons. List pages have the view title with ▾ at left and, at right, view toggles (list / calendar on Bills), "+ New", ⋯ "More Actions" and (Bills only) a sparkle "View Billing Insights" button (it returned an error in the demo, not captured).

**Bills list and its menus.**

![Bills list with two rows ticked: the header is replaced by a bulk bar with PDF and Print icons, "Record Bulk Payment", "Link to existing Purchase Order", "Delete", a count chip "2 Selected" and "Esc ×" to clear; selected rows are shaded. Statuses OPEN, PAID, PENDING APPROVAL, VOID, PARTIALLY PAID, APPROVAL OVERDUE, OVERDUE, DRAFT; a warning icon follows each bill number. Source S31.](img/purchase-bills-104-zb-live-bills-bulk-bar.png)

![Close-up of the Bills list ⋯ menu: Sort by ›, Import ›, Export ›, Preferences, Refresh List. Source S31.](img/purchase-bills-100-zb-live-bills-more-menu.png)

![Bills ⋯ > Sort by submenu: Created Time (selected), Date, Bill#, Vendor Name, Due Date, Amount, Balance Due. Source S31.](img/purchase-bills-101-zb-live-bills-sort-submenu.png)

![Bills ⋯ > Export submenu: Export Bills, Export Current View, Export Bill of Entry. Source S31.](img/purchase-bills-102-zb-live-bills-export-submenu.png)

!["Customize Columns" modal opened from the column icon at the left of the header: search box, "8 of 10 Selected", drag handles on every row, lock icons on mandatory columns (Date, Bill#, Vendor Name, Status, Amount), checkboxes on optional ones (Reference Number, Due Date, Balance Due, and custom fields such as "ddd", "wdfd"), Save / Cancel. Source S31.](img/purchase-bills-103-zb-live-bills-customize-columns.png)

The column icon itself opens a small menu "Customize Columns" / "Wrap Text" (page text; not captured as an image).

**Bill details (current UI).**

![Overdue bill in split view: list column (vendor, bill number, date, amount, status per row; blue "+" and ⋯ above); header bill number with comments icon and red close ×; toolbar Edit, PDF/Print ▾, Record Payment, ⋯; orange "Review Unmatched Items" banner ("1 items not associated with purchase orders. View Item Details ›"); "Submitted by" chip; card "Credits Available: ₹117.00 Apply Now"; "✦ WHAT'S NEXT? Payment for this bill is overdue. Apply available credits or record the payment for bill if paid already." with Record Payment and Apply Credits; Show PDF View toggle; demo PDF stamped SAMPLE. Source S31.](img/purchase-bills-106-zb-live-bill-detail-overdue.png)

![Bill awaiting approval: toolbar Edit, PDF/Print ▾, "Approve" split button (▾), Record Payment, ⋯; WHAT'S NEXT "Verify and approve the submitted Bill. Learn More" with Approve and Reject; Credits Available with Apply Now; Review Unmatched Items banner. Source S31.](img/purchase-bills-107-zb-live-bill-detail-pending-approval.png)

![Voided bill: toolbar PDF/Print ▾, "Convert to Draft", ⋯ open with Clone, Make Recurring, View Purchase Orders, View Journal, Delete; no Edit or Record Payment on a void bill. Source S31.](img/purchase-bills-108-zb-live-bill-void-more-menu.png)

![Close-up of the PDF/Print dropdown on a bill: PDF, Print. Source S31.](img/purchase-bills-109-zb-live-bill-pdfprint-menu.png)

!["Comments & History" side panel opened from the comment icon: rich-text box with B, I, U, "Add Comment" button, ALL COMMENTS heading and empty state "No comments yet."; close × at top right. Source S31.](img/purchase-bills-110-zb-live-bill-comments-panel.png)

!["Items not associated with purchase orders" dialog (from View Item Details): "The following items in this bill are not associated with purchase orders:", table ITEM DETAILS (item and account), QUANTITY, RATE, AMOUNT, Cancel. Source S31.](img/purchase-bills-111-zb-live-bill-unmatched-items.png)

!["Edit Bill" (current UI): Vendor Name with search and INR badge, a dark vendor side-panel tab ("John Smith Custome… ›"), BILLING ADDRESS with edit pencil, REMARKS, GST Treatment ✎, GSTIN ✎, Source of Supply\*, Destination of Supply\*, Bill#\*, "Files attached (1)", Order Number, Bill Date\*; sticky footer Save, "Save and Approve", Cancel, and "PDF Template: … Change". Source S31.](img/purchase-bills-112-zb-live-bill-edit.png)

**New Bill (current UI).**

!["New Bill" header: Vendor Name\* with search and INR badge, vendor side-panel tab, billing address with edit, remarks, GST Treatment and GSTIN with edit pencils, Source of Supply\* (empty), Destination of Supply\* "[TN] - Tamil Nadu", Bill#\*, "Files attached (1)", Order Number, Bill Date\*; footer Save as Draft, Save as Open, Cancel, "PDF Template: 'alias' Change" and a "Make Recurring" link. Source S31.](img/purchase-bills-113-zb-live-bill-new-header.png)

![New Bill, middle: Due Date, Payment Terms, reverse-charge checkbox; selectors "Tax Exclusive ▾", "At Transaction Level ▾", "Select Price List ▾"; Item Table with "Bulk Actions", columns ITEM DETAILS, ACCOUNT, QUANTITY, RATE (calculator icon), CUSTOMER DETAILS, AMOUNT, drag handle on the row; "Add New Row ▾"; a highlighted strip "Include 12 Open Purchase Orders"; totals Sub Total, Discount (%), TDS "Select a Tax", Total (₹). Source S31.](img/purchase-bills-114-zb-live-bill-new-items-totals.png)

![New Bill, bottom: "Attach File(s) to Bill" with Upload File ▾ and a count chip, "You can upload a maximum of 5 files, 10MB each", checkbox "Display attachments in vendor portal and emails", and the hint "Additional Fields: Start adding custom fields … by going to Settings ➡ Purchases ➡ Bills." Source S31.](img/purchase-bills-115-zb-live-bill-new-attachments.png)

**Purchase orders (current UI).**

![Purchase Orders list with ⋯ open: Sort by ›, Import Purchase Orders, Export ›, Preferences, Manage Custom Fields, Refresh List. Columns DATE, PURCHASE ORDER#, REFERENCE#, VENDOR NAME, STATUS (PARTIALLY BILLED, DRAFT, PENDING APPROVAL, CANCELLED, CLOSED), AMOUNT, RECEIVED (dot), attachment icon; pager "50 per page", "1 - 12"; "Total Count: View". Source S31.](img/purchase-bills-117-zb-live-po-list-more.png)

!["New Purchase Order": Vendor Name\* "Select a Vendor" with search, Delivery Address\* Organization/Customer with the organization address, edit pencil and "Change destination to deliver", Purchase Order#\* PO-00001 with gear, Reference#, Date, Delivery Date, Payment Terms "Due on Receipt", Shipment Preference, reverse-charge checkbox; footer Save as Draft, Save and Send, Cancel, PDF Template Change. Source S31.](img/purchase-bills-120-zb-live-po-new-header.png)

![New PO, lower part: "At Transaction Level ▾", Item Table with Bulk Actions (ITEM DETAILS, ACCOUNT, QUANTITY, RATE, AMOUNT), "Add New Row ▾", "Add Items in Bulk", Sub Total, Discount %, Total; Notes "Will be displayed on purchase order"; Terms & Conditions; "Attach File(s) to Purchase Order" (10 files, 10MB each); Additional Fields hint. Source S31.](img/purchase-bills-121-zb-live-po-new-items.png)

**Vendors (current UI).**

![Vendors list: columns NAME, COMPANY NAME, EMAIL, WORK PHONE, PAYABLES, UNUSED CREDITS, a search icon at the end; inactive vendors are shown in grey, active ones in bold. Source S31.](img/purchase-bills-122-zb-live-vendors-list.png)

![Vendor details, Overview tab of an inactive vendor: header "Mark as Active", paperclip, "Delete", close; tabs Overview, Comments, Transactions, Mails, Statement; split list rows show amount and an INACTIVE tag; left card "There is no primary contact information. Add New", collapsible REMARKS and ADDRESS (billing and shipping with edit pencils); right "You can request your contact to directly update the GSTIN by sending an email. Send email", Payment due period (Net 60), Payables table (CURRENCY, OUTSTANDING PAYABLES, UNUSED CREDITS, TOTAL (INR)), Expenses chart with "Last 6 Months ▾" and "Accrual ▾". Source S31.](img/purchase-bills-124-zb-live-vendor-overview.png)

![Vendor Transactions tab: "Go to transactions ▾", a collapsible "Bills" section with "Status: All ▾" filter, columns DATE (sortable), BILL#, ORDER NUMBER, VENDOR NAME, AMOUNT, BALANCE DUE, STATUS (Paid, Pending Approval, Open, Overdue, Approval Overdue). Source S31.](img/purchase-bills-125-zb-live-vendor-transactions.png)

!["New Vendor" (live): Prefill from GST portal banner, Primary Contact (Salutation, First Name, Last Name), Company Name, Display Name\* "Select or type to add", Email Address, Phone (Work Phone, Mobile), Vendor Language; tabs Other Details, Address, Contact Persons, Bank Details, Custom Fields, Reporting Tags, Remarks; GST Treatment\*, Source of Supply\*, PAN, Currency (Indian Rupee), Opening Balance (INR); Save / Cancel. Source S31.](img/purchase-bills-127-zb-live-vendor-new.png)

![New Vendor, Other Details continued: Payment Terms "Due on Receipt", Price List, "Enable Portal? Allow portal access for this vendor", Documents "Upload File ▾" (5 files, 10MB each), "Add more details" link. Source S31.](img/purchase-bills-128-zb-live-vendor-new-other-details.png)

**Payments Made (current UI).**

![Payments Made list: columns DATE, PAYMENT #, REFERENCE# (with a bank icon), VENDOR NAME, BILL#, MODE (e.g., YES Bank, Check, ICICI Bank), AMOUNT, UNU(SED AMOUNT, cut off). Source S31.](img/purchase-bills-129-zb-live-pm-list.png)

![Payment made details: toolbar "Send Email" and ⋯; split list rows show vendor, amount, date and mode with an attachment icon; voucher preview "PAYMENTS MADE" with Payment#, Payment Date, Reference Number, Paid To, Place Of Supply, Payment Mode and an "Amount Paid" box. Source S31.](img/purchase-bills-130-zb-live-pm-detail.png)

![New Bill Payment, lower part: Total, a summary box Amount Paid, Amount used for Payments, Amount Refunded, "⚠ Amount in Excess"; "Notes (Internal use. Not visible to vendor)"; Attachments Upload File (5 files, 10MB each); Additional Fields hint; Save/Cancel disabled until a vendor is chosen. Source S31.](img/purchase-bills-132-zb-live-pm-new-summary.png)

**Expenses (current UI).**

![Expenses view menu: DEFAULT FILTERS (8) All, Unbilled, Invoiced, Reimbursed, Billable, Non-Billable, With Receipts, Without Receipts, "New View". (The view title behind reads "Receipts Inbox"; columns DATE, …, VENDOR NAME, PAID THROUGH, CUSTOMERNAME, STATUS.) Source S31.](img/purchase-bills-133-zb-live-expenses-filter.png)

!["Record Mileage" tab (live): Date\*, Employee, "Calculate mileage using\*" Distance travelled / Odometer reading, Distance\* in Kilometer(s) with "Rate per km = ₹100 Change", Amount\* (INR, computed), Paid Through\*, SAC, Vendor, GST Treatment\*, Source/Destination of Supply\*, Invoice#\*; receipt drop zone; Save (Opt+S), Save and New (Opt+N), Cancel. Source S31.](img/purchase-bills-135-zb-live-expense-mileage.png)

!["Expense Details": toolbar Edit, Make Recurring, PDF/Print ▾, ⋯ (Clone per page text); Show PDF View toggle (off); Expense Amount in red with date, account tag, Exchange Rate, Tax, Tax Amount (Exclusive); receipt drop zone; "Journal" tab with "Journal entries will not be available for Expenses in the state." Source S31.](img/purchase-bills-136-zb-live-expense-detail.png)

**Vendor credits (current UI).**

![Vendor Credits view menu: DEFAULT FILTERS (6) All, Draft, Pending Approval, Open, Closed, Void, CREATED BY ME (1), New View; list columns include REFERENCE NUMBER, VENDOR NAME, STATUS (CLOSED, OPEN, VOID), AMOUNT, BALANCE and an attachment icon. Source S31.](img/purchase-bills-137-zb-live-vc-filter.png)

![Vendor credit details: toolbar Edit, PDF/Print ▾, "Apply to Bills", ⋯ open with Refund, Void, Clone, Convert to Open, View Journal, Delete; preview "VENDOR CREDITS" with "Credits Remaining". Source S31.](img/purchase-bills-138-zb-live-vc-detail-more.png)

**Recurring bills (current UI).**

![Recurring bill profile: list rows with vendor, amount, frequency, status (EXPIRED, ACTIVE, STOPPED) and "Next Bill on 11 Jun 2027"; header pencil, "Create Bill", "More ▾", close; tabs Overview and Recent Activities; Bill Amount, Next Bill Date, Recurring Period; DETAILS Profile Status "Expired" badge, Start Date, End Date, Payment Terms; "All Child Bills ▾" with each child bill's number, date, amount, status and a "Record Payment" button. Source S31.](img/purchase-bills-141-zb-live-recurring-bill-detail.png)

### 3.24 Zoho Books: Documents inbox and Autoscan (how bills and receipts arrive)

The Documents module (sidebar "Documents") holds an Inbox of uploaded or emailed files. On first entry Zoho asks to enable Autoscan; each file is then read automatically and shows a status: "Scan in progress", "Processed" (date, amount, vendor and reference captured) or "Unreadable" (S32). Files arrive by Upload File (computer or cloud apps), from the phone apps, or by email to a unique organization inbox address ("Send your document(s) to…", with "Choose your own"). Opening a document shows the transaction form beside it ("Add to" Bill or Expense), prefilled from the scan; once added to or matched with a transaction, or moved to a folder, it leaves the Inbox. The "Upload Bill" button on the Bills list appears only after Autoscan is enabled (S33). Autoscan is included up to a quota, then an add-on (India ₹499/month) (S32).

![Live demo Documents > Files: left nav All Documents, INBOXES (Bank Statements), FOLDERS with search and +, Trash; top "Configure", "Upload File ▾", ⋮; "Filter By: Status: All"; rows with file name and status chip "Scan in progress" (blue), "Unreadable" (orange) or "Processed" (green, with captured amount, vendor, date, Ref #), UPLOADED BY (email), UPLOADED ON. Source S31.](img/purchase-bills-142-zb-live-documents-inbox.png)

![Live demo: a document opened from the inbox. Left: the file ("image1.png", "1 of 1" pager, Download). Right: "Record Expense" form with an "Add to ▾" switcher at top right; footer "Save (alt+s)", "Save and Next (alt+n)", "Skip for Now", Cancel. Source S31.](img/purchase-bills-143-zb-live-documents-add-to-expense.png)

### 3.25 Zoho Books: Payables reports

Reports > Reports Center > Payables lists Vendor Balance Summary, AP Aging Summary, AP Aging Details, Bill Details, Vendor Credit Details, Payments Made, Refund History, Purchase Order Details, Purchase Orders by Vendor. "Purchases and Expenses" holds Purchases by Vendor, Purchases by Item, Expense Details, Expenses by Category, Expenses by Customer, Expenses by Project, Expenses by Employee (live demo page text). TDS reports were not checked (U-57).

![Live demo Reports Center, Payables category (9): Vendor Balance Summary, AP Aging Summary, AP Aging Details, Bill Details, Vendor Credit Details, Payments Made, Refund History, Purchase Order Details, Purchase Orders by Vendor, each with a favourite star and "System Generated". Source S31.](img/purchase-bills-144-zb-live-reports-payables.png)

![Live demo "AP Aging Summary By Bill Due Date": Filters As of Today, Aging By Bill Due Date, Entities, More Filters, Run Report; Group By, Show By "Outstanding Bill Amount", Aging Intervals "4 X 15 Days", Customize Report Columns; columns VENDOR NAME, TOTAL (FCY), CURRENT, 1-15, 16-30, 31-45, > 45 DAYS, TOTAL with amounts as links; Export ▾ and refresh. Amounts use Indian grouping (₹6,19,27,481.00). Source S31.](img/purchase-bills-145-zb-live-ap-aging-summary.png)

![Live demo "Vendor Balance Summary" for a date range: VENDOR NAME, BILLED AMOUNT, AMOUNT PAID, CLOSING BALANCE, OPENING BALANCE, DEBIT, CREDIT, OPENING BALANCE (FCY)…, Total row; Customize Report Columns (19). Source S31.](img/purchase-bills-146-zb-live-vendor-balance-summary.png)

### 3.26 Zoho Books India: GST input-credit reconciliation (GSTR-2B and IMS)

Described from help text only; no screenshot captured (U-46, U-47).

- **GSTR-2B reconciliation (S34).** Needs API access enabled on the GST portal. GST Filing > month > View Summary > GSTR-2B > "Fetch Summary" (OTP from the portal if the session expired). Invoices are sorted into Missing in GSTN ("Add to GSTN"), Missing in Zoho Books ("Create and Match"), Partially Matched ("Accept" or "Modify and Match"), Matched and Reconciled. GSTR-2B can be regenerated when IMS actions change after the 14th; QRMP taxpayers generate it only in the quarter's last month.
- **Invoice Management System (S35b).** GST Filing > View Returns > IMS Dashboard > IMS Inward Supplies > "Pull From GSTN". Each supplier invoice is Accepted (enters GSTR-2B), Rejected, Pending (stays in IMS) or No Action (deemed accepted). Review tabs: Matched (accept or pending only), Partially Matched (accept, reject, pending), Missing in Zoho Books (reject or pending only), Reviewed ("Reset Reconciliation"). "Push to GSTN" sends actions to the portal (Ready to be Pushed, Pushed, Failed Transactions). Actions can change until GSTR-3B is filed.

### 3.27 Zoho Books India: paying vendors from the bank

From help text (S37): with the ICICI Bank integration (India edition, corporate current account, MFA, user-level), a bill gets "Pay via ICICI Bank": Balance Due, Amount (full or part), From Account, To Account, Transaction Type (ICICI Fund Transfer, IMPS, NEFT, RTGS), then OTP. Bulk bill payments, vendor advances and GST payments are also supported; vendor bank accounts are added from the vendor's More menu with IFSC validation (U-48). The live demo shows only the entry point, the hint "Initiate payments for your bills directly from Zoho Books by integrating with one of our partner banks. Set Up Now" (`img/purchase-bills-131-zb-live-pm-new-bill-payment.png`). The reviewer notes new ICICI integrations are temporarily disabled (not verified).

### 3.28 Procore: scope of the invoicing description, and gaps

- **Which experience.** The invoicing tutorials used (S26) are v2 help articles; this file does not establish whether their figures show the legacy or the "Modernized Commitment Invoicing" experience. Per the reviewer's source (https://support.procore.com/products/online/modernized-commitment-invoicing-transition-guide/things-to-know, blocked to my headless browser), the legacy experience is discontinued on 12 January 2027; in the modernized one the SOV locks while an invoice is Under Review or Approved, and workflows open in a "New Workflows" side panel. Treat images 86–91 as help-article illustrations of unconfirmed experience.
- **Billing periods.** An invoice administrator must create a billing period and it must be Open before "Invite to Bill"; invites cannot be sent after the period's due date; a direct cost's Received Date must fall inside the billing period (S26, S28; U-50).
- **Invoice statuses and amount locking.** Only "Under Review" is confirmed by the reviewer's sources; Draft, Revise and Resubmit and Approved are unverified. SOV and amounts lock while Under Review or Approved in the modernized experience (U-51).
- **Commitment change orders.** 1, 2 or 3 tiers, fixed after the first CCO; the commitment must be Approved or Complete; CCOs can be created from Change Events; schedule impact can update the completion date (S24, S22; U-52).
- **Payments Issued.** Optional tab ("Enable Payments") recording payments against invoices (U-53).
- **Lien rights and compliance.** Procore Pay lien-rights tab, payment requirements and holds; "Compliance Template" setting (S24; U-54).
- **PO "Assigned To".** Reported on the create-PO tutorial (U-55).
- **Other omissions noted by the reviewer:** Replace-SOV blocked once lines are billed with Always Editable SOV on; cross-project duplicate contract-number warning; sliding-scale retention overriding default retainage; RFQ due days and Field Initiated Change Orders settings (S24).

**Image status.** Procore images 78–92 are help-article illustrations (older UI, orange callouts, some redacted skeleton rows); none is confirmed as the current UI. Zoho phone images 93–98 are marketing renders and App Store promo art, not captured screens.

---

## 4. Phone app

### 4.1 Zoho Books phone app (iOS and Android)

**Evidence.** Vendor marketing images and App Store screenshots only (S19, S20). No signed-in walkthrough was possible.

![Zoho Books iOS dashboard (App Store screenshot): org switcher "Sweets and Restaurant ▾", bell; tabs Dashboard, Announcements (red dot), Help; tiles Total Receivables, Total Payables ($29,832.00 ▾), "43 Overdue Invoices >", "66 Overdue Bills >"; "Quick Create" row Invoice, Customer, Expense, Quote; Cash Flow chart "This Fiscal Year ▾". Source S20.](img/purchase-bills-98-zb-phone-appstore-home.png)

**Home.** Dashboard with Total Payables and an "Overdue Bills" tile that drills into the overdue bills list; Quick Create row includes Expense (not Bill) (`img/purchase-bills-98-zb-phone-appstore-home.png`).

![Zoho Books iOS expense detail (marketing image): back button, "Office Supplies", "NON-BILLABLE", amount in red "104.00", date "02 Feb 2026", dashed "Tap to attach receipt" tile; segmented control "Expense Details | History"; sections Paid Through (Petty Cash), Tax (Tax [4.00%], Tax Amount 4.00 (Exclusive)), Notes ("No notes entered."); floating "Edit" and "More Options" pills at the bottom. Source S19.](img/purchase-bills-94-zb-phone-office-supplies.png)

**Expense detail (iOS).** Title, status caps, amount, date, receipt tile, segmented "Expense Details / History", sections with small icons, floating bottom pills "Edit" and "More Options" (`img/purchase-bills-94-zb-phone-office-supplies.png`). The App Store image shows the same layout for a mileage expense ("Fuel/Mileage Expenses", "REIMBURSED", Paid Through Employee Reimbursements, Rate per mile, Vendor, Location, Customer) (`img/purchase-bills-97-zb-phone-appstore-expense.png`).

![Zoho Books iOS expense detail (App Store image): Fuel/Mileage Expenses, REIMBURSED, amount, Tap to attach receipt, Expense Details/History, Paid Through, Vendor, Location, Customer. Source S20.](img/purchase-bills-97-zb-phone-appstore-expense.png)

![Zoho Books Android Payments Made detail (marketing image): top bar back, "Payments Made", pencil, envelope, ⋮; vendor "Michael Thomson", Amount Paid, Payment Date, Payment Mode, paperclip button; tabs DETAILS / PAYMENT HISTORY; Bill Details list (bill name link, Bill Date, Bill Amount, Payment Amount); More Information: Paid Through "net banking". Source S19.](img/purchase-bills-93-zb-phone-payables-android.png)

**Payments Made detail (Android).** Material top app bar with edit, email and overflow; header card; tabs DETAILS / PAYMENT HISTORY; list of bills the payment covers (`img/purchase-bills-93-zb-phone-payables-android.png`).

**Record Expense widget (home-screen / quick capture).** Dark card with yellow header "Record Expense", big AMOUNT, date chip "19 Mar ›", account chip "Petty Cash ›", "Attachments (1)", "VIEW / UPLOAD YOUR RECEIPTS" (`img/purchase-bills-95-zb-phone-record-expense-widget.png`). The App Store listing and Zoho's community posts describe iOS lock-screen receipt capture (iOS 18 Locked Camera Capture) (search summary only; unverified).

![Zoho Books "Record Expense" quick-capture widget (dark): amount, date chip, Petty Cash chip, Attachments, view/upload receipts. Source S19.](img/purchase-bills-95-zb-phone-record-expense-widget.png)

**Document scanner.** Full-screen camera with corner guides, close X, crop and flash icons, and modes "Quick Scan", "Single", "Multipage" with a shutter button (`img/purchase-bills-96-zb-phone-scan-and-save.png`; the sample scanned is a business card, but the same scanner feeds Documents > Inbox from which bills and expenses are created, per Zoho community posts, unverified).

![Zoho Books phone document scanner: corner guides, close, crop, flash, Quick Scan / Single / Multipage, shutter (sample is a business card). Source S19.](img/purchase-bills-96-zb-phone-scan-and-save.png)

**What the phone app covers (from S20 text).** Bills ("create and record purchase bills, convert them to recurring bills, while managing vendor credits") and expenses; purchase orders and receives on phone are not confirmed by any captured screen (unverified).

**Dark mode.** The widget image is dark; whether the full app has a dark theme was not captured (unverified).

### 4.2 Procore iOS app (Commitments)

Evidence is text only (S29); no phone screenshot of Commitments was found.

- Create: quick create "+" on the project Tools screen > Purchase Order, or Commitments > "+". Fields: Title, Status (default Draft), Private toggle, Executed toggle, Contract Company, Bill To, Ship To, Default Retainage, Description, Delivery Date, Payment Terms, Ship Via, Add Attachment; Save. Works offline and syncs later.
- View: Purchase Orders / Subcontracts tabs; a commitment has subtabs General (expand/collapse description, inclusions, exclusions), Schedule of Values, Change Orders; attachments at the top.
- Workflow: a banner shows the workflow status and due date; "View Details"; "Respond" (Approved, Reject, Return; optional Attach Files; Submit).

Procore's iPad app is described by reviewers as a full-screen version of the iPhone app (S30 search summary; unverified).

---

## 5. Customisation the leaders offer in this module

**Zoho Books (per module: Vendors, Purchase Orders, Purchase Receives, Bills, Payments Made, Expenses, Vendor Credits).**

- Custom fields with data types; Notes field can be shown in PDFs (S5).
- Validation rules (S5, S6).
- Custom buttons and links (Deluge scripts or URLs) (S5, S6, S10).
- Related lists from the app or third-party services (S5).
- Custom statuses for purchase orders (S6, settings tab "Custom Status" visible on `img/purchase-bills-66-zb-approvals-type.png`).
- Approvals: none / simple / multi-level (10 levels) / custom with criteria, priority, auto approve/reject (S13).
- Custom views with criteria, pattern, columns and visibility; favourites (S10).
- Column chooser with drag reorder; mandatory columns locked (S3, S6, S10).
- PDF templates per module, chosen per transaction; "Customize" from the preview (S2, S6).
- Email templates; payment-made email notification (S1, S15).
- Numbering: prefix + next number, auto or manual, per transaction type (S6, S10).
- PO close rule; vendors may accept/decline POs; terms and notes defaults (S6).
- Workflow rules (email alerts, in-app notifications, field updates, webhooks, custom functions) and schedules (S1 nav links; not studied in detail).
- Reporting tags on lines and transactions; budgets by reporting tag (S1, S14).
- Keyboard shortcuts are customisable (S18).

**Procore.**

- Commitment settings listed in 3.19 (S24).
- Configurable fieldsets and custom fields (Procore admin decides which fields show and which are required) (S22 notes).
- Budget views: create, duplicate, assign views; calculated and source columns; forecasting views (S27 tutorial list).
- Custom workflow templates for commitments and subcontractor invoices (S29, tutorial list).
- Terminology dictionaries for GC, owner or specialty contractor (S26).

---

## 6. Checklist

Every item cites at least one screenshot of the leader's real screen. "ZB" = Zoho Books, "PC" = Procore. Result columns for the auditor: Pass / Fail / Partial / Out of scope.

### 6.1 Vendors

- [ ] **PUR-001** The Purchases sidebar group lists Vendors, Expenses, Recurring Expenses, Purchase Orders, Bills, Recurring Bills, Payments Made, Vendor Credits, in that order, and the selected "Vendors" entry shows a "+" to create a vendor. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-002** The New Vendor form shows a banner offering to prefill vendor details from the GST portal using the GSTIN, with a "Prefill" link. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-003** Primary Contact has a Salutation dropdown plus first-name and last-name boxes. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-004** Display Name is required (red label with asterisk) and is a dropdown. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-005** Phone has two inputs (work and mobile), each with a country-code selector defaulting to +91. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-006** The vendor form has tabs Other Details, Address, Contact Persons, Bank Details, Custom Fields, Reporting Tags, Remarks, with Other Details open by default. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-007** Other Details has GST Treatment\*, GSTIN / UIN\* with a "Get Taxpayer details" link, Source of Supply\* shown as "[state code] - State", PAN with "Validate", and an "MSME Registered?" checkbox. Evidence: img/purchase-bills-01-zb-vendor-new-form.png
- [ ] **PUR-008** The vendors view selector opens a dropdown with a search box, a DEFAULT FILTERS group with a count badge, the views All vendors, Active Vendors, CRM Vendors, Duplicate Vendors, Inactive Vendors, Vendors - Reorder Items, and "+ New View" at the bottom. Evidence: img/purchase-bills-123-zb-live-vendors-filter.png
- [ ] **PUR-009** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* The vendor details header shows Edit, an attach (paperclip) button, a primary "New Transaction ▾", "More ▾" and a close X. Evidence: img/purchase-bills-03-zb-vendor-additional-gstin.png, img/purchase-bills-07-zb-vendor-new-transaction-po.png
- [ ] **PUR-010** New Transaction on a vendor lists, under a PURCHASES heading: Bill, Bill Payment, Expense, Recurring Bill, Recurring Expense, Purchase Order, Vendor Credits, Journals. Evidence: img/purchase-bills-07-zb-vendor-new-transaction-po.png
- [ ] **PUR-011** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* The contact details page has tabs including Overview, Comments, Transactions, Mails, Statement. Evidence: img/purchase-bills-03-zb-vendor-additional-gstin.png
- [ ] **PUR-012** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* The Overview left column has a collapsible OTHER DETAILS section with currency, payment terms, portal status ("Enabled (1 of 2 Contacts)"), portal language, GST treatment, GSTIN and PAN. Evidence: img/purchase-bills-03-zb-vendor-additional-gstin.png
- [ ] **PUR-013** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* "Add Additional Address" opens a popover with Attention, Country / Region and a Tax Information dropdown that lists GSTINs with their state and offers "Manage Tax Informations". Evidence: img/purchase-bills-03-zb-vendor-additional-gstin.png
- [ ] **PUR-014** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* The More menu on a contact groups actions with dividers and ends with "Mark as Inactive" and "Delete". Evidence: img/purchase-bills-06-zb-vendor-more-menu-inactive.png
- [ ] **PUR-015** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* The Overview shows an income/spend chart with a period selector and an Accrual/Cash basis selector. Evidence: img/purchase-bills-03-zb-vendor-additional-gstin.png, img/purchase-bills-06-zb-vendor-more-menu-inactive.png
- [ ] **PUR-016** The vendor Statement tab has a period dropdown ("This Month"), "Filter By: All", Print, PDF and Excel icons, a "Send Email" button and a "Vendor Statement For <name>" preview with the date range. Evidence: img/purchase-bills-126-zb-live-vendor-statement.png
- [ ] **PUR-017** "Create TDS Certificate" has Vendor\*, Certificate Number\*, Certificate Type\*, Start Date\*, End Date\*, Issue Date, Upload Certificate (1 MB limit text), TDS Tax\* (section + rate pickers), Notes, Save and Cancel. Evidence: img/purchase-bills-04-zb-vendor-tds-certificate.png
- [ ] **PUR-018** Dates in the TDS certificate form use dd/MM/yyyy. Evidence: img/purchase-bills-04-zb-vendor-tds-certificate.png
- [ ] **PUR-019** The vendor page shows unused credits and payment terms in its summary area. Evidence: img/purchase-bills-07-zb-vendor-new-transaction-po.png
- [ ] **PUR-020** *[Evidence is a customer record (shared contacts component); confirm on a vendor.]* Empty billing/shipping address shows "No Billing Address - Add new address" inline links. Evidence: img/purchase-bills-06-zb-vendor-more-menu-inactive.png

### 6.2 Purchase orders: list

- [ ] **PUR-021** The PO view selector lists All, PendingApproval, Approved, Draft, Open, Billed, Partially Billed, Received (and further Closed, Canceled, Dropshiped, Billed and Not Received, Received and Not Billed) under DEFAULT FILTERS with a count badge. Evidence: img/purchase-bills-116-zb-live-po-filter.png
- [ ] **PUR-022** Every view in the view menu has a favourite star, and user-created views sit in a collapsible "CREATED BY ME" group with a count. Evidence: img/purchase-bills-123-zb-live-vendors-filter.png, img/purchase-bills-137-zb-live-vc-filter.png
- [ ] **PUR-023** The column chooser opens from a table icon at the left of the header row, lists columns as checkboxes, and each row has a drag handle to reorder. Evidence: img/purchase-bills-17-zb-po-rearrange-columns.png
- [ ] **PUR-024** Mandatory columns (DATE, PURCHASE ORDER#, VENDOR NAME, STATUS, AMOUNT) are marked with \*\* and cannot be unticked. Evidence: img/purchase-bills-17-zb-po-rearrange-columns.png
- [ ] **PUR-025** Optional PO columns include REFERENCE#, BILLED STATUS, EXPECTED DELIVERY DATE and COMPANY NAME (off by default). Evidence: img/purchase-bills-17-zb-po-rearrange-columns.png
- [ ] **PUR-026** *[Old UI, superseded: test against image 106 (current split list) instead; keep only if the current product still shows this.]* Opening a PO collapses the list into a left column showing vendor, PO number link, date, amount and coloured status per row, with "+ New" and a menu above. Evidence: img/purchase-bills-11-zb-po-detail-view.png
- [ ] **PUR-027** *[Old UI, superseded: test against image 106 (selected row shaded) instead; keep only if the current product still shows this.]* The selected row stays highlighted in the collapsed list. Evidence: img/purchase-bills-11-zb-po-detail-view.png

### 6.3 Purchase orders: create

- [ ] **PUR-028** New Purchase Order shows Vendor Name\* with a clear (×) control, a search button and a currency badge. Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-029** After choosing a vendor, an "Open Purchase Orders" link and the vendor's billing address with "CHANGE" appear under the vendor. Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-030** Deliver To\* is a radio choice Organization / Customer, shows the delivery address with an edit pencil and a "Change destination to deliver" link. Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-031** Purchase Order#\* is auto-filled (e.g., PO-00006) with a gear icon beside it. Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-032** The gear opens a dialog to keep auto-generating (Prefix, Next Number) or switch to manual numbering, with Save and Cancel. Evidence: img/purchase-bills-09-zb-po-number-preferences.png
- [ ] **PUR-033** PO header fields include Reference#, Date, Expected Delivery Date and Shipment Preference (type-to-add dropdown). Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-034** The PO footer is sticky and offers Save as Draft, Save and Send (primary) and Cancel. Evidence: img/purchase-bills-08-zb-po-create-form.png
- [ ] **PUR-035** "Add Items in Bulk" opens a two-pane dialog: searchable/scannable item list on the left with purchase rate and stock on hand; selected items with quantity steppers on the right; selected count badge. Evidence: img/purchase-bills-10-zb-po-bulk-add-items.png
- [ ] **PUR-036** Selecting an item in the bulk dialog shows a green tick on its row. Evidence: img/purchase-bills-10-zb-po-bulk-add-items.png, img/purchase-bills-25-zb-bill-add-items-bulk.png

### 6.4 Purchase orders: details and actions

- [ ] **PUR-037** The PO details toolbar (current UI) has Edit, Send Email, "PDF/Print ▾", "Convert to Bill" and ⋯, with a comments icon and close at the top right. Evidence: img/purchase-bills-119-zb-live-po-detail.png, img/purchase-bills-118-zb-live-po-detail-more.png
- [ ] **PUR-038** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* *[Old UI, superseded: test against PUR-201 (WHAT'S NEXT is now a banner, not a tab) instead; keep only if the current product still shows this.]* A "WHAT'S NEXT" tab shows a "Complete Your Purchase" card explaining that bills and receives can be created in any sequence, with action buttons. Evidence: img/purchase-bills-12-zb-po-convert-to-bill.png, img/purchase-bills-19-zi-receive-button.png
- [ ] **PUR-039** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* *[Old UI, superseded: test against PUR-201 and image 118 instead; keep only if the current product still shows this.]* PO details have tabs COMMENTS & HISTORY and BILLS (and RECEIVES when inventory is on). Evidence: img/purchase-bills-12-zb-po-convert-to-bill.png, img/purchase-bills-19-zi-receive-button.png
- [ ] **PUR-040** *[Old UI, superseded: test against PUR-188 (Comments & History side panel) instead; keep only if the current product still shows this.]* The history timeline lists events with date-time, an icon, the text and the user (e.g., "Purchase order converted to Bill 21 View the bill by …"), plus "+ Add Comment". Evidence: img/purchase-bills-11-zb-po-detail-view.png
- [ ] **PUR-041** *[Old UI, superseded: test against PUR-037 and image 119 instead; keep only if the current product still shows this.]* The PO preview renders the PDF template with a coloured status ribbon (Open blue, Closed green) and a "Customize ▾" button. Evidence: img/purchase-bills-11-zb-po-detail-view.png, img/purchase-bills-119-zb-live-po-detail.png
- [ ] **PUR-042** *[Old UI, superseded: test against image 118 instead; keep only if the current product still shows this.]* The PO page shows the linked bill status ("Bill Status: BILLED"). Evidence: img/purchase-bills-11-zb-po-detail-view.png
- [ ] **PUR-043** More on an Open PO lists Expected Delivery Date, Cancel Items, Clone, Delete and Mark as Received. Evidence: img/purchase-bills-118-zb-live-po-detail-more.png
- [ ] **PUR-044** Expected Delivery Date opens a calendar dialog showing the current date, with required Notes and Save/Cancel. Evidence: img/purchase-bills-14-zb-po-expected-delivery-dialog.png
- [ ] **PUR-045** Cancel Items shows ITEM DETAILS, QUANTITY ORDERED, BILLED and an editable QUANTITY TO CANCEL per line, with a remove icon per line. Evidence: img/purchase-bills-13-zb-po-cancel-items-dialog.png
- [ ] **PUR-046** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* A branch label ("Branch: Head Office") appears above the PO number when branches are enabled. Evidence: img/purchase-bills-19-zi-receive-button.png
- [ ] **PUR-047** A "Show PDF View" toggle switches the details page between PDF preview and data view. Evidence: img/purchase-bills-19-zi-receive-button.png, img/purchase-bills-43-zb-bill-print-self-invoice.png

### 6.5 Purchase receives (goods receipt)

- [ ] **PUR-048** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* An issued PO shows a "Receive" button in the toolbar and in the WHAT'S NEXT card. Evidence: img/purchase-bills-19-zi-receive-button.png
- [ ] **PUR-049** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* New Purchase Receive has Purchase Receive#\* (auto, gear) and Received Date\*. Evidence: img/purchase-bills-20-zi-receive-form.png
- [ ] **PUR-050** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* The receive form shows a hint with a "Select or Scan items" link to pick or barcode-scan items from the PO. Evidence: img/purchase-bills-20-zi-receive-form.png
- [ ] **PUR-051** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* The receive table shows ORDERED, already received (USED) and an editable QUANTITY TO RECEIVE per item, with a remove icon. Evidence: img/purchase-bills-20-zi-receive-form.png
- [ ] **PUR-052** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* The receive form has "Notes (For Internal Use)". Evidence: img/purchase-bills-20-zi-receive-form.png
- [ ] **PUR-053** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* The save button is a split button "Save as In Transit" whose arrow offers "Save as Received". Evidence: img/purchase-bills-20-zi-receive-form.png
- [ ] **PUR-054** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* On a partly billed PO, radios "Receive Unbilled items" / "Receive Billed items" appear; billed items are grouped under their bill number with "Remove Bill". Evidence: img/purchase-bills-21-zi-receive-billed-unbilled.png
- [ ] **PUR-055** *[Evidence is a Zoho Inventory screen; in Zoho Books India this applies only with inventory and the Zoho Inventory add-on (see 3.7).]* The PO's RECEIVES tab shows a count and lists PURCHASE RECEIVE#, RECEIVED ON, BILL#, with "Convert to Bill" and a delete icon per row. Evidence: img/purchase-bills-22-zi-receive-convert-to-bill.png

### 6.6 Bills: create

- [ ] **PUR-056** New Bill shows the vendor's GST treatment as a link under the vendor name. Evidence: img/purchase-bills-23-zb-bill-new-header.png
- [ ] **PUR-057** New Bill has Source Of Supply\* and Destination Of Supply\* as state dropdowns ("[AR] - Arunachal Pradesh"). Evidence: img/purchase-bills-23-zb-bill-new-header.png
- [ ] **PUR-058** New Bill has Bill#\* (typed vendor invoice number), Order Number, Bill Date\*, Due Date and Payment Terms. Evidence: img/purchase-bills-23-zb-bill-new-header.png
- [ ] **PUR-059** Under Bill Date a link creates a pre-GST transaction (dated before 01-07-2017). Evidence: img/purchase-bills-23-zb-bill-new-header.png
- [ ] **PUR-060** A checkbox "This transaction is applicable for reverse charge" is on the bill header. Evidence: img/purchase-bills-23-zb-bill-new-header.png
- [ ] **PUR-061** Above the item table: "Item Rates Are" (Tax Exclusive/Inclusive) and "Discount Type" (transaction or line level) selectors. Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-062** "Bulk Update Line Items" sits at the top right of the item table. Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-063** Item table columns are ITEM DETAILS, ACCOUNT, QUANTITY, RATE, TAX, CUSTOMER DETAILS, AMOUNT. Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-064** Each line shows an image placeholder, a description box, a GOODS or SERVICE badge and "HSN Code: Update ✎" or "SAC: Update ✎". Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-065** For stock items the quantity cell shows "Stock on Hand" beneath the quantity. Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-066** Under each line's tax an "Eligible For ITC ✎" label can be edited to set input tax credit eligibility. Evidence: img/purchase-bills-24-zb-bill-item-table.png, img/purchase-bills-56-zb-expense-itemize.png
- [ ] **PUR-067** Each line has a drag handle on the left for reordering and ⋯ / ⊗ controls on the right. Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-068** Under the table: "Add another line" split button and "+ Add Landed Cost (i)". Evidence: img/purchase-bills-24-zb-bill-item-table.png
- [ ] **PUR-069** The newer item table offers "Scan Item" and "Bulk Actions" in its header and a per-line sub-bar for account, project and reporting tags. Evidence: img/purchase-bills-76-zb-tds-line-item.png
- [ ] **PUR-070** With line-level TDS, a TDS column appears; its dropdown has search, rates grouped under "TDS", "+ New TDS Tax" and a note pointing to Settings > Direct Taxes. Evidence: img/purchase-bills-76-zb-tds-line-item.png
- [ ] **PUR-071** Choosing a customer on a line shows "Non-Billable ✎"; the pencil opens "Billing preferences" with Billable, Project Name and "Mark up by %" and Update/Cancel. Evidence: img/purchase-bills-27-zb-bill-billable-customer.png
- [ ] **PUR-072** "Open Purchase Orders" dialog lists the vendor's open POs with checkboxes, number + Reference#, date and amount; Add pulls them into the bill. Evidence: img/purchase-bills-28-zb-bill-include-open-po.png
- [ ] **PUR-073** The totals block shows Sub Total, Discount with %/amount toggle and "Apply after tax", Discount Account\*, tax lines, editable Adjustment label and amount, TDS/TCS radio with rate, and Total (₹). Evidence: img/purchase-bills-26-zb-bill-totals-tds-tcs.png
- [ ] **PUR-074** The computed TDS/TCS amount has an edit pencil to override it. Evidence: img/purchase-bills-26-zb-bill-totals-tds-tcs.png
- [ ] **PUR-075** Discount Account shows a hint that a new account of type Expense or Other Expense can be created. Evidence: img/purchase-bills-26-zb-bill-totals-tds-tcs.png
- [ ] **PUR-076** Allocate Landed Cost dialog: Charge, Amount, Allocation Method\* (Quantity/Value), running Balance, item table with editable CHARGE per item, Save/Cancel. Evidence: img/purchase-bills-38-zb-bill-landed-cost-allocation.png
- [ ] **PUR-077** Bulk-add dialog on bills shows INR purchase rates ("Rs.45,000.00"). Evidence: img/purchase-bills-25-zb-bill-add-items-bulk.png

### 6.7 Bills: list

- [ ] **PUR-078** The bills view selector has a search box, a DEFAULT FILTERS group with a count, a star on each view and "New View". The real bill views are All, Draft, Pending Approval, Open, Overdue, Unpaid, Partially Paid, Paid, Void (S3); in image 99 the labels "PendingApproval", a second "Draft" and "Pending" are demo-generated artefacts, not real views. Evidence: img/purchase-bills-99-zb-live-bills-filter.png
- [ ] **PUR-079** *[Old UI, superseded: test against PUR-174 and image 99 (current top bar: list/calendar toggle, + New, ⋯, insights; no gear, Upload Bill or Page Tips) instead; keep only if the current product still shows this.]* The bills top bar has "Upload Bill ▾", "+ New ▾", a settings gear, list/split/calendar view toggles and "Page Tips". Evidence: img/purchase-bills-40-zb-bills-sort-columns.png
- [ ] **PUR-080** Bill list columns are DATE, BILL#, REFERENCE NUMBER, VENDOR NAME, STATUS, DUE DATE, AMOUNT, BALANCE DUE, with a search icon at the end of the header. Evidence: img/purchase-bills-40-zb-bills-sort-columns.png
- [ ] **PUR-081** Clicking a column header sorts by it and shows an arrow; the sorted header is highlighted. Evidence: img/purchase-bills-40-zb-bills-sort-columns.png
- [ ] **PUR-082** Status is coloured text: OVERDUE orange, PAID and PARTIALLY PAID green. Evidence: img/purchase-bills-40-zb-bills-sort-columns.png
- [ ] **PUR-083** Overdue bills show how late they are ("OVERDUE BY 2 DAYS"). Evidence: img/purchase-bills-31-zb-bills-bulk-select-more.png
- [ ] **PUR-084** *[Old UI, superseded: test against PUR-173 instead; keep only if the current product still shows this.]* Selecting rows shows a bulk bar with "Link to existing Purchase Order", PDF, Print, "More ▾" and "n Bill(s) Selected". Evidence: img/purchase-bills-31-zb-bills-bulk-select-more.png
- [ ] **PUR-085** *[Old UI, superseded: test against PUR-173 (Record Bulk Payment and Delete are now direct buttons; Bulk Update not shown) instead; keep only if the current product still shows this.]* Bulk More lists Record Bulk Payment, Bulk Update, Bulk Delete. Evidence: img/purchase-bills-31-zb-bills-bulk-select-more.png
- [ ] **PUR-086** Record Bulk Payment has Paid Through\*, Payment Mode, a running Total, and one block per vendor with Payment Date\*, Reference#, Payment Amount and a Show/Hide Bills toggle revealing a selectable bill table. Evidence: img/purchase-bills-32-zb-bills-record-bulk-payment.png
- [ ] **PUR-087** Calendar view ("Bills Summary") shows month tabs, a month-picker icon and a month grid with overdue amounts on their due dates; the list toggle shows a "List View" tooltip. Evidence: img/purchase-bills-105-zb-live-bills-calendar.png
- [ ] **PUR-088** Export Current View offers CSV, XLS, XLSX, a password field and a 10,000-row limit note with a backup link. Evidence: img/purchase-bills-42-zb-bills-export-current-view.png
- [ ] **PUR-089** Export Bills offers module, All/Specific Period, field template, format, a PII checkbox and a password, with a 25,000-row note. Evidence: img/purchase-bills-47-zb-bills-export-dialog.png
- [ ] **PUR-090** Import Map Fields shows the selected file name, auto-matched fields, required fields in red, and date-format pickers for date fields. Evidence: img/purchase-bills-34-zb-bills-import-map-fields.png
- [ ] **PUR-091** Bill import can map TDS Percent, TDS Account, GST Treatment and GSTIN. Evidence: img/purchase-bills-34-zb-bills-import-map-fields.png

### 6.8 Bills: details and actions

- [ ] **PUR-092** Current bill toolbar: Edit, "PDF ▾", "Record Payment ▾", "⋮"; header links "Upload files" and "Comments & History"; close X. Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png
- [ ] **PUR-093** A "WHAT'S NEXT" banner suggests the next action (record payment for an overdue bill) with a button. Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png
- [ ] **PUR-094** PDF ▾ offers Print and "Print Self-Invoice" for reverse-charge bills from unregistered vendors. Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png
- [ ] **PUR-095** A reverse-charge bill shows a "Reverse Charge Summary" table by tax component and a "Self Invoice Number". Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png
- [ ] **PUR-096** The bill PDF shows a status ribbon (Open blue, Overdue orange) and Balance Due. Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png, img/purchase-bills-44-zb-bill-attach-files.png
- [ ] **PUR-097** The attach control on a bill offers local upload, Cloud and Documents. Current limit (live demo): 5 files of 10 MB each on bills and payments, 10 files of 10 MB on purchase orders; the older help figure (5 MB) is outdated. Evidence: img/purchase-bills-115-zb-live-bill-new-attachments.png, img/purchase-bills-121-zb-live-po-new-items.png, img/purchase-bills-44-zb-bill-attach-files.png
- [ ] **PUR-098** Bill More lists Use Credits, Void, Expected Payment Date, Clone, Make Recurring, Create Vendor Credits, View Journal, Delete (with dividers). Evidence: img/purchase-bills-45-zb-bill-void-dialog.png
- [ ] **PUR-099** Record Payment for a bill: Payment Made\* (currency shown), Payment Date\*, Payment Mode, Paid Through\*, Reference#, Notes, Attach File(s), Save/Cancel; dialog title "Payment for <bill#>". Evidence: img/purchase-bills-30-zb-bill-record-payment.png
- [ ] **PUR-100** The Payments Made tab on a bill shows a count, DATE, PAYMENT #, REFERENCE#, PAYMENT MODE, AMOUNT, and edit/delete icons on the row. Evidence: img/purchase-bills-33-zb-bill-payments-made-tab.png
- [ ] **PUR-101** Use Credits dialog shows Bill Balance, credits with available balance, editable Amount Applied with "Pay in Full", TDS Applied, totals and Final Bill Balance. Evidence: img/purchase-bills-35-zb-bill-use-credits.png
- [ ] **PUR-102** Expected Payment Date dialog has a calendar, required Notes and Save/Cancel. Evidence: img/purchase-bills-36-zb-bill-expected-payment-date.png
- [ ] **PUR-103** Create Vendor Credits from a bill warns that the credit will be applied to this bill, with "Do not show this again", Proceed and Cancel. Evidence: img/purchase-bills-37-zb-bill-create-vendor-credit-confirm.png
- [ ] **PUR-104** "Display Journal ▾" expands a debit/credit table with base-currency note and totals. Evidence: img/purchase-bills-29-zb-bill-journal.png
- [ ] **PUR-105** A reverse-charge bill's journal includes "Reverse Charge Tax Input but not due" and output tax lines; a TDS bill includes "TDS Payable". Evidence: img/purchase-bills-29-zb-bill-journal.png
- [ ] **PUR-106** "New Recurring Bill" has Vendor Name\*, Source/Destination of Supply\*, Profile Name\*, Repeat Every\* (default Week), Start On, Ends On and Never Expires (checked by default). Evidence: img/purchase-bills-140-zb-live-recurring-bill-new.png
- [ ] **PUR-107** The current bill page has a checklist icon and a chat icon at the right end of the toolbar. Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png
- [ ] **PUR-108** INR amounts on the current bill page use Indian digit grouping (₹1,10,000.00). Evidence: img/purchase-bills-43-zb-bill-print-self-invoice.png

### 6.9 Payments made and advances

- [ ] **PUR-109** "All Payments ▾" lists All Payments, Draft, Paid, Void, Paid via Check, To Be Printed Checks, Uncleared Checks, Cleared Checks, Void Checks, each with a favourite star, and "+ New Custom View". Evidence: img/purchase-bills-54-zb-pm-new-custom-view.png
- [ ] **PUR-110** The new payment screen has tabs "Bill Payment" and "Vendor Advance". Evidence: img/purchase-bills-131-zb-live-pm-new-bill-payment.png
- [ ] **PUR-111** "Configure Payment Number Preferences" offers auto-generate (Prefix, Next Number) or manual for this payment. Evidence: img/purchase-bills-50-zb-pm-payment-number-prefs.png
- [ ] **PUR-112** Overpaying shows an "Excess Payment" dialog explaining the excess is stored as vendor credit and naming the account, with "Continue to Save" and Cancel. Evidence: img/purchase-bills-51-zb-pm-excess-payment.png
- [ ] **PUR-113** Payment details toolbar: Edit, Email, "PDF/Print ▾", ⋮; header links "Upload files" and "Payment History". Evidence: img/purchase-bills-52-zb-pm-detail.png
- [ ] **PUR-114** The payment voucher shows Payment#, Payment Date, Reference Number, Paid To, Payment Mode, Paid Through and a green "Amount Paid" box with a "Paid" ribbon. Evidence: img/purchase-bills-52-zb-pm-detail.png
- [ ] **PUR-115** "Bulk Update Vendor Payment" has a field dropdown, a value box, a no-undo warning, and Update/Cancel. Evidence: img/purchase-bills-53-zb-pm-bulk-update.png

### 6.10 Expenses

- [ ] **PUR-116** New expense screen has tabs "Record Expense" and "Record Mileage". Evidence: img/purchase-bills-134-zb-live-expense-new.png
- [ ] **PUR-117** Record Expense has Date\*, Expense Account\* with "Itemize", Amount\* with currency picker, Paid Through\*, Expense Type\* (Goods/Services), SAC, Vendor with search, GST Treatment\*, Source of Supply\*, Destination of Supply\*, a reverse-charge checkbox, Invoice#\* and Notes. Evidence: img/purchase-bills-134-zb-live-expense-new.png
- [ ] **PUR-118** A receipt drop zone sits on the right of the expense form ("Drag or Drop your Receipts", 10 MB limit, "Upload your Files ▾"); the older UI offered "Attach Receipt ▾" with a delete icon. Evidence: img/purchase-bills-134-zb-live-expense-new.png, img/purchase-bills-58-zb-expense-attach-receipt.png
- [ ] **PUR-119** Attach Receipt offers Attach from Desktop, Attach from Cloud, Attach from Documents. Evidence: img/purchase-bills-58-zb-expense-attach-receipt.png
- [ ] **PUR-120** Itemize turns the expense into a table (Expense Account, Notes, Tax, Amount) with "< Back to single expense view". Evidence: img/purchase-bills-56-zb-expense-itemize.png
- [ ] **PUR-121** Each itemized line's ⋯ menu has Change Order, Remove, Associate Tags. Evidence: img/purchase-bills-56-zb-expense-itemize.png
- [ ] **PUR-122** Ticking reverse charge on an expense shows "Reverse Charge" and "Eligible For ITC" under the tax. In the current UI Invoice#\* is required on an expense whether or not reverse charge is ticked. Evidence: img/purchase-bills-57-zb-expense-reverse-charge.png, img/purchase-bills-134-zb-live-expense-new.png
- [ ] **PUR-123** Record Mileage has Employee, Vehicle, Distance travelled / Odometer reading, Distance with unit, the rate ("Rate per km = Rs.10.00 Change") and a read-only computed Amount. Evidence: img/purchase-bills-59-zb-expense-mileage.png
- [ ] **PUR-124** Mileage expenses can be billable to a customer and linked to a project. Evidence: img/purchase-bills-59-zb-expense-mileage.png
- [ ] **PUR-125** Expense list columns: DATE, EXPENSE ACCOUNT, REFERENCE#, VENDOR NAME, PAID THROUGH, CUSTOMER NAME, STATUS. Evidence: img/purchase-bills-60-zb-expense-status-list.png
- [ ] **PUR-126** Expense status values UNBILLED, NON-BILLABLE and INVOICED are shown in distinct colours. Evidence: img/purchase-bills-60-zb-expense-status-list.png
- [ ] **PUR-127** Itemized expenses show "Split" as the account in the list. Evidence: img/purchase-bills-60-zb-expense-status-list.png
- [ ] **PUR-128** Selecting expenses shows delete, "Print Receipt", "Bulk Update" and "n Expense(s) Selected". Evidence: img/purchase-bills-61-zb-expense-bulk-actions.png
- [ ] **PUR-129** Make Recurring on an expense opens inline profile fields: Profile Name\*, Repeat Every\*, Start On, Ends On, Never Expires, Associate Tags. Evidence: img/purchase-bills-62-zb-expense-recurring-profile.png

### 6.11 Vendor credits

- [ ] **PUR-130** New Vendor Credits has Vendor Name\*, GST treatment and GSTIN with edit pencils, Source/Destination of Supply\*, Bill#, Bill Type and Credit Note#\* with a gear, and Save as Draft / Save as Open / Cancel. Evidence: img/purchase-bills-139-zb-live-vc-new.png
- [ ] **PUR-131** Apply credits shows the credit balance, a bill table (Bill#, Bill Date, Bill Amount, Bill Balance, Amount to credit) and running "Remaining credits". Evidence: img/purchase-bills-64-zb-vc-apply-to-bills.png
- [ ] **PUR-132** Refund on a vendor credit has Refunded On\*, Payment Mode, Reference#, Amount\* with remaining balance shown, Deposit To\*, Description. Evidence: img/purchase-bills-65-zb-vc-refund.png

### 6.12 Approvals

- [ ] **PUR-133** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* Module settings have tabs General, Approvals, Field Customization, Validation Rules, Custom Buttons, Related Lists, Custom Status. Evidence: img/purchase-bills-66-zb-approvals-type.png
- [ ] **PUR-134** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* Approval Type is chosen from cards (No Approval, Simple Approval, Multi-Level Approval) each with a one-line explanation; approvers are listed with avatar and email. Evidence: img/purchase-bills-66-zb-approvals-type.png
- [ ] **PUR-135** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* New Custom Approval has a name, description (500 chars), criteria rows with field, operator and value, "Add Criterion", and a choice of Configure Approval Flow / Auto Approve / Auto Reject. Evidence: img/purchase-bills-72-zb-custom-approval.png
- [ ] **PUR-136** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* The Save as Draft split button offers "Save and Submit" when approvals are on. Evidence: img/purchase-bills-67-zb-approval-save-submit.png
- [ ] **PUR-137** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* A submitted transaction shows "Submitted by" with the user chip and a WHAT'S NEXT banner with Approve and Reject buttons. Evidence: img/purchase-bills-68-zb-approval-approve.png, img/purchase-bills-107-zb-live-bill-detail-pending-approval.png (bill)
- [ ] **PUR-138** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* Multi-level shows "Current Approver" and "View Approval Details". Evidence: img/purchase-bills-69-zb-approval-final-approve.png, img/purchase-bills-70-zb-approval-reject.png
- [ ] **PUR-139** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* The "Approve ▾" toolbar menu offers Approve, Final Approve and Reject. Evidence: img/purchase-bills-69-zb-approval-final-approve.png
- [ ] **PUR-140** *[Evidence is an Invoices screen; Zoho uses the same approval component on Bills, POs, Payments Made and Vendor Credits (S13).]* Approval Details lists submitter and date, then a card per approver with "Approved on" and a green tick. Evidence: img/purchase-bills-71-zb-approval-history.png

### 6.13 Budgets

- [ ] **PUR-141** The Budgets empty state shows the headline, a body sentence and a "CREATE BUDGET" button, plus "+ New Budget" in the top bar. Evidence: img/purchase-bills-73-zb-budget-new.png
- [ ] **PUR-142** A budget page shows Fiscal Year and Budget Period, edit/PDF/print icons, a primary "View Budget vs Actuals" and More. Evidence: img/purchase-bills-74-zb-budget-vs-actuals.png
- [ ] **PUR-143** PC: The budget grid has the Procore Standard Budget columns from Original Budget Amount to Projected Over/Under and a "Report Grand Total" row. Evidence: img/purchase-bills-84-pc-budget-standard-view.png
- [ ] **PUR-144** PC: A View dropdown above the budget grid selects the budget view ("Procore Standard Budget"). Evidence: img/purchase-bills-84-pc-budget-standard-view.png
- [ ] **PUR-145** PC: Budget toolbar has "+ Create ▾" (Budget Line Item), "Unlock Budget"/"Lock Budget", "Export ▾" and ⋮. Evidence: img/purchase-bills-92-pc-budget-add-line-item.png

### 6.14 TDS settings

- [ ] **PUR-146** Income TDS Rates list shows TAX NAME, RATE (%), TAX TYPE (section) and STATUS, with "+ New TDS Tax ▾", "+ TDS Group Tax" and a ⋯ menu. Evidence: img/purchase-bills-75-zb-tds-new-tax.png
- [ ] **PUR-147** The TDS list has a status view selector ("Active TDS Rates ▾"). Evidence: img/purchase-bills-75-zb-tds-new-tax.png

### 6.15 Vendor portal

- [ ] **PUR-148** The vendor portal nav has Home, Purchase Orders, Invoices, Payments Received, Statements, Change Password, Log Out. Evidence: img/purchase-bills-77-zb-vendor-portal-accept-po.png
- [ ] **PUR-149** A vendor sees Accept and Decline on an open PO, plus download, print and a comment box. Evidence: img/purchase-bills-77-zb-vendor-portal-accept-po.png

### 6.16 Procore commitments, invoicing, direct costs

- [ ] **PUR-150** "+ Create ▾" in Commitments offers Subcontract and Purchase Order; "Export ▾" sits beside it. Evidence: img/purchase-bills-78-pc-commitments-create-po.png
- [ ] **PUR-151** A "Select a column to group" control sits under the Commitments toolbar. Evidence: img/purchase-bills-78-pc-commitments-create-po.png
- [ ] **PUR-152** General Information has Sign with DocuSign, Contract #, Contract Company, Title, Status badge (Draft), Executed\*, Default Retainage (%) and a rich-text Description. Evidence: img/purchase-bills-79-pc-subcontract-general.png
- [ ] **PUR-153** The Schedule of Values has columns #, Change Event Line Item, Budget Code, Description, Tax Code, Amount and a Total. Evidence: img/purchase-bills-80-pc-subcontract-sov.png
- [ ] **PUR-154** An empty SOV shows an illustration, "You Have No Line Items Yet" and "Add Line". Evidence: img/purchase-bills-80-pc-subcontract-sov.png
- [ ] **PUR-155** "Import SOV from CSV" sits under the SOV next to Add Line. Evidence: img/purchase-bills-81-pc-sov-import-csv.png
- [ ] **PUR-156** Inclusions and Exclusions are two rich-text boxes. Evidence: img/purchase-bills-82-pc-inclusions-exclusions.png
- [ ] **PUR-157** Contract Dates has Start, Estimated Completion, Actual Completion and Signed Contract Received dates. Evidence: img/purchase-bills-83-pc-contract-dates.png
- [ ] **PUR-158** After lines exist, the accounting method is locked with the message that it cannot be changed because the contract has line items. Evidence: img/purchase-bills-90-pc-retainage-unit-qty.png, img/purchase-bills-91-pc-retainage-amount-based.png
- [ ] **PUR-159** Commitment settings have "Enable Completed Work Retainage" and "Enable Stored Material Retainage". Evidence: img/purchase-bills-91-pc-retainage-amount-based.png
- [ ] **PUR-160** The Subcontractor SOV tab shows line drag handles, "+ Add Line", the contract amount and "Remaining To Allocate". Evidence: img/purchase-bills-88-pc-subcontractor-sov-remaining.png
- [ ] **PUR-161** "Send SSOV Notification?" requires at least one invoice contact and offers Cancel and "Add & Send". Evidence: img/purchase-bills-89-pc-sov-send-notification.png
- [ ] **PUR-162** "Send Invites ▾" on selected subcontractor invoices offers Work and Materials, Retainage Release, and Work, Materials & Retainage. Evidence: img/purchase-bills-86-pc-invite-to-bill-options.png
- [ ] **PUR-163** The Invite to Bill email shows commitment, invoice type, billing period, inviter and due date, and asks "Do you want to bill this period?" with Yes and No. Evidence: img/purchase-bills-87-pc-invite-to-bill-email.png
- [ ] **PUR-164** "+ Create ▾" in Direct Costs offers Create Direct Cost and Import Direct Costs. Evidence: img/purchase-bills-85-pc-direct-cost-create.png

### 6.17 Phone

- [ ] **PUR-165** The phone dashboard shows Total Payables and an "Overdue Bills" count tile that drills in. Evidence: img/purchase-bills-98-zb-phone-appstore-home.png
- [ ] **PUR-166** The phone Quick Create row includes Expense. Evidence: img/purchase-bills-98-zb-phone-appstore-home.png
- [ ] **PUR-167** The phone expense detail shows title, billable status, amount, date, a "Tap to attach receipt" tile and a segmented "Expense Details / History" control. Evidence: img/purchase-bills-94-zb-phone-office-supplies.png, img/purchase-bills-97-zb-phone-appstore-expense.png
- [ ] **PUR-168** The phone expense detail has floating bottom actions "Edit" and "More Options". Evidence: img/purchase-bills-94-zb-phone-office-supplies.png
- [ ] **PUR-169** The phone Payments Made detail has edit, email and overflow actions in the top bar, tabs DETAILS / PAYMENT HISTORY and a list of covered bills. Evidence: img/purchase-bills-93-zb-phone-payables-android.png
- [ ] **PUR-170** A Record Expense quick-capture widget shows amount, date chip, account chip and receipt upload. Evidence: img/purchase-bills-95-zb-phone-record-expense-widget.png
- [ ] **PUR-171** The phone document scanner offers Quick Scan, Single and Multipage modes with flash and crop controls. Evidence: img/purchase-bills-96-zb-phone-scan-and-save.png
- [ ] **PUR-172** The phone dashboard has an organisation switcher and a notifications bell. Evidence: img/purchase-bills-98-zb-phone-appstore-home.png

### 6.18 Current UI (Zoho Books live demo)

Evidence from the public live demo (S31); sample data is generated by the demo.

*Bills list*

- [ ] **PUR-173** The bulk bar on Bills shows PDF, Print, "Record Bulk Payment", "Link to existing Purchase Order", "Delete", an "n Selected" chip and "Esc ×". Evidence: img/purchase-bills-104-zb-live-bills-bulk-bar.png
- [ ] **PUR-174** The Bills ⋯ menu has Sort by ›, Import ›, Export ›, Preferences, Refresh List. Evidence: img/purchase-bills-100-zb-live-bills-more-menu.png
- [ ] **PUR-175** Sort by offers Created Time, Date, Bill#, Vendor Name, Due Date, Amount, Balance Due, with the current choice highlighted. Evidence: img/purchase-bills-101-zb-live-bills-sort-submenu.png
- [ ] **PUR-176** Export offers Export Bills, Export Current View and Export Bill of Entry. Evidence: img/purchase-bills-102-zb-live-bills-export-submenu.png
- [ ] **PUR-177** Customize Columns is a modal with search, "n of m Selected", drag handles, lock icons on mandatory columns, checkboxes for optional and custom-field columns, and Save/Cancel. Evidence: img/purchase-bills-103-zb-live-bills-customize-columns.png
- [ ] **PUR-178** The bill status set includes APPROVAL OVERDUE (orange) in addition to Draft, Pending Approval, Open, Overdue, Partially Paid, Paid and Void. Evidence: img/purchase-bills-99-zb-live-bills-filter.png
- [ ] **PUR-179** An orange warning icon follows the bill number in the list and split list; every sampled bill with it showed the "Review Unmatched Items" banner in details (the link between the two is inferred, not stated by the product). Evidence: img/purchase-bills-104-zb-live-bills-bulk-bar.png, img/purchase-bills-106-zb-live-bill-detail-overdue.png
- [ ] **PUR-180** The list search box reads "Search in Bills ( / )" and pressing "/" is the documented shortcut to focus it. Evidence: img/purchase-bills-99-zb-live-bills-filter.png
*Bill details*

- [ ] **PUR-181** A bill with items not on any PO shows a "Review Unmatched Items" banner; "View Item Details" opens a dialog listing those items with quantity, rate and amount. Evidence: img/purchase-bills-106-zb-live-bill-detail-overdue.png, img/purchase-bills-111-zb-live-bill-unmatched-items.png
- [ ] **PUR-182** When the vendor has credits, the bill shows "Credits Available: ₹… Apply Now". Evidence: img/purchase-bills-106-zb-live-bill-detail-overdue.png
- [ ] **PUR-183** For an overdue bill, WHAT'S NEXT offers Record Payment and Apply Credits; for a bill awaiting approval it offers Approve and Reject. Evidence: img/purchase-bills-106-zb-live-bill-detail-overdue.png, img/purchase-bills-107-zb-live-bill-detail-pending-approval.png
- [ ] **PUR-184** A bill awaiting approval shows an "Approve" split button between PDF/Print and Record Payment. Evidence: img/purchase-bills-107-zb-live-bill-detail-pending-approval.png
- [ ] **PUR-185** A void bill shows only PDF/Print, "Convert to Draft" and ⋯ (Clone, Make Recurring, View Purchase Orders, View Journal, Delete). Evidence: img/purchase-bills-108-zb-live-bill-void-more-menu.png
- [ ] **PUR-186** PDF/Print on a bill opens a menu with PDF and Print. Evidence: img/purchase-bills-109-zb-live-bill-pdfprint-menu.png
- [ ] **PUR-187** The comments icon opens a "Comments & History" side panel with a B/I/U comment box, "Add Comment", and the empty state "No comments yet.". Evidence: img/purchase-bills-110-zb-live-bill-comments-panel.png
- [ ] **PUR-188** The details list column shows vendor, bill number, date, amount and coloured status per row, with "+" and ⋯ above. Evidence: img/purchase-bills-106-zb-live-bill-detail-overdue.png
- [ ] **PUR-189** "Edit Bill" saves with Save, "Save and Approve" (approver) or Cancel, and shows "Files attached (n)". Evidence: img/purchase-bills-112-zb-live-bill-edit.png
*New bill*

- [ ] **PUR-190** Vendor GST Treatment and GSTIN show under the vendor with edit pencils, and a dark side tab opens the vendor's summary panel. Evidence: img/purchase-bills-113-zb-live-bill-new-header.png, img/purchase-bills-112-zb-live-bill-edit.png
- [ ] **PUR-191** New Bill's footer has Save as Draft, Save as Open, Cancel, "PDF Template: … Change" and a "Make Recurring" link. Evidence: img/purchase-bills-113-zb-live-bill-new-header.png
- [ ] **PUR-192** Above the item table: Tax Exclusive/Inclusive, At Transaction Level, and "Select Price List" selectors; "Bulk Actions" sits on the table header. Evidence: img/purchase-bills-114-zb-live-bill-new-items-totals.png
- [ ] **PUR-193** After choosing a vendor with open POs, a strip "Include n Open Purchase Orders" appears under the item table. Evidence: img/purchase-bills-114-zb-live-bill-new-items-totals.png
- [ ] **PUR-194** The bill totals include a TDS "Select a Tax" picker and "Total ( ₹ )". Evidence: img/purchase-bills-114-zb-live-bill-new-items-totals.png
- [ ] **PUR-195** Bill attachments allow 5 files of 10 MB with a "Display attachments in vendor portal and emails" checkbox. Evidence: img/purchase-bills-115-zb-live-bill-new-attachments.png
- [ ] **PUR-196** Each form ends with an "Additional Fields" hint pointing to Settings ➡ Purchases ➡ <module> for custom fields. Evidence: img/purchase-bills-115-zb-live-bill-new-attachments.png, img/purchase-bills-121-zb-live-po-new-items.png
*Purchase orders*

- [ ] **PUR-197** The PO list ⋯ menu has Sort by, Import Purchase Orders, Export, Preferences, Manage Custom Fields, Refresh List. Evidence: img/purchase-bills-117-zb-live-po-list-more.png
- [ ] **PUR-198** The PO list has a RECEIVED column and an attachment icon per row, a "50 per page" selector, a "1 - 12" pager and "Total Count: View". Evidence: img/purchase-bills-117-zb-live-po-list-more.png
- [ ] **PUR-199** New Purchase Order has Delivery Address\* (Organization/Customer), Delivery Date, Payment Terms and a reverse-charge checkbox. Evidence: img/purchase-bills-120-zb-live-po-new-header.png
- [ ] **PUR-200** The PO form has Notes ("Will be displayed on purchase order"), Terms & Conditions and attachments of up to 10 files, 10 MB each. Evidence: img/purchase-bills-121-zb-live-po-new-items.png
- [ ] **PUR-201** An Open PO shows WHAT'S NEXT "Convert this to a bill…" with a Convert to Bill button. Evidence: img/purchase-bills-118-zb-live-po-detail-more.png
*Vendors*

- [ ] **PUR-202** The vendor list columns are NAME, COMPANY NAME, EMAIL, WORK PHONE, PAYABLES, UNUSED CREDITS; inactive vendors render in grey. Evidence: img/purchase-bills-122-zb-live-vendors-list.png
- [ ] **PUR-203** An inactive vendor's header shows "Mark as Active", attach and "Delete"; its list row shows an INACTIVE tag. Evidence: img/purchase-bills-124-zb-live-vendor-overview.png
- [ ] **PUR-204** The vendor Overview shows a Payables table by currency (outstanding payables, unused credits, total) and an Expenses chart with period and basis selectors. Evidence: img/purchase-bills-124-zb-live-vendor-overview.png
- [ ] **PUR-205** A vendor without a primary contact shows "There is no primary contact information. Add New". Evidence: img/purchase-bills-124-zb-live-vendor-overview.png
- [ ] **PUR-206** The vendor Overview offers "Send email" to ask the vendor to update their GSTIN themselves. Evidence: img/purchase-bills-124-zb-live-vendor-overview.png
- [ ] **PUR-207** The vendor Transactions tab has "Go to transactions ▾" and per-module sections (e.g., Bills) with a "Status: All" filter. Evidence: img/purchase-bills-125-zb-live-vendor-transactions.png
- [ ] **PUR-208** New Vendor's Other Details include Currency, Opening Balance, Payment Terms, Price List, "Allow portal access for this vendor", Documents upload and "Add more details". Evidence: img/purchase-bills-127-zb-live-vendor-new.png, img/purchase-bills-128-zb-live-vendor-new-other-details.png
*Payments made*

- [ ] **PUR-209** The Payments Made list columns are DATE, PAYMENT #, REFERENCE#, VENDOR NAME, BILL#, MODE, AMOUNT (and unused amount). Evidence: img/purchase-bills-129-zb-live-pm-list.png
- [ ] **PUR-210** The new Bill Payment form keeps every field disabled until a vendor is chosen and shows "There are no bills for this vendor." when none exist. Evidence: img/purchase-bills-131-zb-live-pm-new-bill-payment.png
- [ ] **PUR-211** The bill payment table has a "Payment Made on" column and a "Clear Applied Amount" link. Evidence: img/purchase-bills-131-zb-live-pm-new-bill-payment.png
- [ ] **PUR-212** A hint offers to "Initiate payments … by integrating with one of our partner banks. Set Up Now", dismissible with ×. Evidence: img/purchase-bills-131-zb-live-pm-new-bill-payment.png
- [ ] **PUR-213** The payment form shows a summary of Amount Paid, Amount used for Payments, Amount Refunded and Amount in Excess, and internal Notes "Not visible to vendor". Evidence: img/purchase-bills-132-zb-live-pm-new-summary.png
- [ ] **PUR-214** The payment detail toolbar has "Send Email" and ⋯; the list column rows show the payment mode. Evidence: img/purchase-bills-130-zb-live-pm-detail.png
*Expenses*

- [ ] **PUR-215** The expenses view menu offers All, Unbilled, Invoiced, Reimbursed, Billable, Non-Billable, With Receipts, Without Receipts. Evidence: img/purchase-bills-133-zb-live-expenses-filter.png
- [ ] **PUR-216** Expense forms show keyboard hints on the buttons: "Save (Opt+S)" and "Save and New (Opt+N)". Evidence: img/purchase-bills-134-zb-live-expense-new.png, img/purchase-bills-135-zb-live-expense-mileage.png
- [ ] **PUR-217** Record Mileage shows the rate under Distance ("Rate per km = ₹100 Change") and computes Amount. Evidence: img/purchase-bills-135-zb-live-expense-mileage.png
- [ ] **PUR-218** Expense Details has Edit, Make Recurring, PDF/Print ▾ and ⋯, a receipt drop zone and a Journal tab. Evidence: img/purchase-bills-136-zb-live-expense-detail.png
*Vendor credits*

- [ ] **PUR-219** The vendor credit view menu offers All, Draft, Pending Approval, Open, Closed, Void. Evidence: img/purchase-bills-137-zb-live-vc-filter.png
- [ ] **PUR-220** Vendor credit details have Edit, PDF/Print, "Apply to Bills" and ⋯ (Refund, Void, Clone, Convert to Open, View Journal, Delete). Evidence: img/purchase-bills-138-zb-live-vc-detail-more.png
*Recurring bills*

- [ ] **PUR-221** Recurring bill rows show frequency, status (Active, Stopped, Expired) and "Next Bill on <date>". Evidence: img/purchase-bills-141-zb-live-recurring-bill-detail.png
- [ ] **PUR-222** The recurring profile page has pencil, "Create Bill" and "More ▾", tabs Overview / Recent Activities, and a strip Bill Amount / Next Bill Date / Recurring Period. Evidence: img/purchase-bills-141-zb-live-recurring-bill-detail.png
- [ ] **PUR-223** "All Child Bills" lists bills generated by the profile, each with its status and a "Record Payment" button. Evidence: img/purchase-bills-141-zb-live-recurring-bill-detail.png


*Documents, reports and bill approval (added after review)*

- [ ] **PUR-224** The Documents Files view lists each file with a status chip "Scan in progress", "Unreadable" or "Processed"; processed files show captured amount, vendor, date and reference. Evidence: img/purchase-bills-142-zb-live-documents-inbox.png
- [ ] **PUR-225** Documents has "Configure", an "Upload File ▾" split button, a Status filter, INBOXES (Bank Statements), FOLDERS with search and +, and Trash. Evidence: img/purchase-bills-142-zb-live-documents-inbox.png
- [ ] **PUR-226** Opening an inbox document shows the file on the left and a transaction form on the right with an "Add to ▾" switcher. Evidence: img/purchase-bills-143-zb-live-documents-add-to-expense.png
- [ ] **PUR-227** The document-to-transaction form offers "Save (alt+s)", "Save and Next (alt+n)", "Skip for Now" and Cancel, with a "1 of n" document pager. Evidence: img/purchase-bills-143-zb-live-documents-add-to-expense.png
- [ ] **PUR-228** Reports Center has a Payables category with Vendor Balance Summary, AP Aging Summary, AP Aging Details, Bill Details, Vendor Credit Details, Payments Made, Refund History, Purchase Order Details and Purchase Orders by Vendor. Evidence: img/purchase-bills-144-zb-live-reports-payables.png
- [ ] **PUR-229** AP Aging Summary has filters (As of, Aging By bill due date, Entities, More Filters), aging buckets Current, 1-15, 16-30, 31-45, > 45 days with an "Aging Intervals" control, and amounts shown as drill-down links. Evidence: img/purchase-bills-145-zb-live-ap-aging-summary.png
- [ ] **PUR-230** Payables reports show INR with Indian digit grouping and offer Export ▾, refresh and "Customize Report Columns". Evidence: img/purchase-bills-145-zb-live-ap-aging-summary.png, img/purchase-bills-146-zb-live-vendor-balance-summary.png
- [ ] **PUR-231** Vendor Balance Summary shows billed amount, amount paid, opening and closing balance, debit and credit per vendor for a date range, with a Total row. Evidence: img/purchase-bills-146-zb-live-vendor-balance-summary.png
- [ ] **PUR-232** A bill awaiting approval shows 'Submitted by', an 'Approve' split button and a WHAT'S NEXT banner with Approve and Reject (bill-module evidence for the approval flow). Evidence: img/purchase-bills-107-zb-live-bill-detail-pending-approval.png

### 6.19 Unevidenced (needs a signed-in check)

These come from help-centre text (sources cited) but no screenshot shows them. They are not counted in the main checklist.

- U-01 Vendor import with duplicate handling (Skip / Overwrite) and contact-person import (S15).
- U-02 Vendor merge, Stop all Reminders / Enable all Reminders for vendors (S15).
- U-03 Vendor search needs ≥3 characters and matches keywords in any order (S15).
- U-04 PO share link: Visibility Public, Link Expiration Date, Generate Link, Copy Link, secure verification by email/phone (S6).
- U-05 PO close rule setting (receive / bill / both) and "Allow vendors to accept or decline" setting (S6).
- U-06 Cancelled PO cannot be reopened; only Open POs can be cancelled; service items cannot be cancelled ("No items are available for cancellation") (S6).
- U-07 Reopen Cancelled Items (S6).
- U-08 Header rows ("Insert New Header") and removing a header keeps its lines (S1, S4, S6).
- U-09 Delivery Address, Delivery Recipient GST Details with "is Unregistered Person?" → URP; e-invoicing for RCM self-invoices from 1 January 2027 (S1).
- U-10 Payment Terms change recalculates Due Date (S1).
- U-11 Bill void requires a reason; delete/void blocked while payments or credits exist (S4). ("Convert to Draft" on a void bill is now evidenced: PUR-185.)
- U-12 Bill of Entry for imports (S2).
- U-13 Create Invoice from billable bill lines with markup (S2).
- U-14 "Upload Bill" on the Bills list appears only after Autoscan is enabled in Documents (S33); organization inbox email address with "Choose your own" (S32). (Inbox statuses and the document-beside-form flow are now evidenced: PUR-224 to PUR-227.)
- U-15 Record Payment "Tax Deducted" (Amount Withheld + Tax Account) and "Send a Payment Made email notification" (S1).
- U-16 Payment entry popup asking whether to apply the amount to bills; "Pay in Full" (S10). ("Clear Applied Amount" is now evidenced: PUR-211.)
- U-17 Vendor advance with reverse charge and TDS; Apply to Bills; Mark as Paid (S10).
- U-18 Refunds on payments and advances; Refund History with hover edit/delete (S10).
- U-19 Bulk Submit for Approval and Bulk Delete on payments (S10).
- U-20 Custom view builder fields (criteria pattern, columns preference, visibility) (S10).
- U-21 Expense Employee field and "Manage Employees" (S11).
- U-22 Expense preferences: default mileage account, unit, mileage rates by date, vehicles (S11).
- U-23 Convert expense to invoice with markup (S11).
- U-24 Vendor credit void reason dialog and Convert to Draft; import refunds (S12). (The menu with Refund, Void, Convert to Open, Delete is now evidenced: PUR-220.)
- U-25 Multi-level approval up to 10 levels with drag reorder; custom approval priority drag (S13).
- U-26 Resubmit a rejected transaction; reject requires a reason (S13). Whether a rejection at any level rejects the whole transaction is unverified (§3.15).
- U-27 Bulk approve via "My Approvals" view (S13).
- U-28 Approval preferences: approve own transactions, notify approvers (three options), notify submitter (S13).
- U-29 Budget creation grid, pre-fill from previous years, auto-fill methods; Customise Report options (S14).
- U-30 TDS at line or transaction level setting; TDS surcharge, cess, groups; cannot delete a used tax (S16).
- U-31 Keyboard shortcuts: shift+b, shift+x, shift+p, shift+5, shift+m; c+b, c+x, c+5, c+m; E, M, P, D (S1, S11, S18). ("/" search, Opt+S and Opt+N are now evidenced: PUR-180, PUR-216.)
- U-32 Vendor portal home metrics and invoice upload converted to bills (S17).
- U-33 PC: Commitments table features: search, filters, overflow menu (pin, autosize, hide, sort), Table Settings, inline status change, grand totals, expand change orders, Recycle Bin (S21, S23).
- U-34 PC: Contract number auto-increments; duplicates rejected; Create with no data saves a Draft (S22).
- U-35 PC: Unit/quantity SOV lines with Qty, UOM, Unit Cost to 4 decimals (S22).
- U-36 PC: SOV CSV import "Add Additional Line Items" vs "Replace Existing Line Items" (S22).
- U-37 PC: Contract privacy (Private on by default, user list, invoice contact) (S22).
- U-38 PC: Create & Send with DocuSign (S22).
- U-39 PC: Invoice review per line (✓/✗ with reason), Save & Change Status, Reasons for Difference on PDF (S26).
- U-40 PC: Retainage set by $ or %, release via Total Retainage Released; new invoice inherits prior % (S26).
- U-41 PC: Budget formulas; negative values in red; lock freezes Original Budget (S27).
- U-42 PC: Direct cost form fields, Add Group, calculator/override toggle, Save & Start Workflow (S28).
- U-43 PC iOS: create PO offline; Purchase Orders / Subcontracts tabs; General / SOV / Change Orders subtabs; Respond with Approved/Reject/Return (S29).
- U-44 Motion: split-view slide-in, toasts, skeletons and loading states were not observed in any source.
- U-46 GSTR-2B: Fetch Summary (OTP), tabs Missing in GSTN / Missing in Zoho Books / Partially Matched / Matched / Reconciled with Add to GSTN, Create and Match, Accept, Modify and Match; Regenerate (S34).
- U-47 IMS: Pull From GSTN; Accept / Reject / Pending / No Action; review tabs and allowed actions; Reset Reconciliation; Push to GSTN (S35b).
- U-48 Pay via ICICI Bank on a bill (Amount, From/To Account, ICICI Fund Transfer/IMPS/NEFT/RTGS, OTP); bulk and advance payments; vendor bank account with IFSC validation (S37).
- U-49 MSME/Udyam type and number on the vendor; MSME unpaid-bills view (reviewer report).
- U-50 Procore billing periods: must exist and be Open before Invite to Bill; due date blocks invites; direct cost Received Date inside the period (S26, S28).
- U-51 Procore subcontractor invoice statuses and SOV/amount lock while Under Review or Approved (Modernized Commitment Invoicing; reviewer's source).
- U-52 Procore commitment change orders: tiers, Approved prerequisite, from Change Events, schedule impact.
- U-53 Procore Payments Issued tab on a commitment.
- U-54 Procore Pay lien rights tab, payment requirements and holds; Compliance Template.
- U-55 Procore PO "Assigned To" field.
- U-56 Zoho Bills / Purchase Orders > Approvals settings pages (not captured).
- U-57 Zoho TDS reports for payables.
- U-45 Recurring bill stop/resume actions (S9, partly memory). (Child bills list and "Create Bill" are now evidenced: PUR-222, PUR-223.)

---

## 7. India / construction-firm notes (adaptations, not leader description)

These are where the leaders' behaviour needs adapting for Indian interior and architecture firms. Zoho Books India already covers most statutory items, so the leader behaviour can be copied closely.

1. **Money format.** Zoho's current UI shows INR with Indian grouping (₹1,10,000.00, `img/purchase-bills-43-zb-bill-print-self-invoice.png`), but several older screens show Western grouping (280,121.00, `img/purchase-bills-26-zb-bill-totals-tds-tcs.png`). Use lakh/crore grouping everywhere, including totals and exports, and allow "₹12.5 L" style compact values on phone tiles.
2. **GSTIN.** Copy Zoho's GSTIN flows: prefill vendor from the GST portal, "Get Taxpayer details", state derived from the first two digits, per-address GSTIN for vendors with branches in several states (`img/purchase-bills-01-zb-vendor-new-form.png`, `img/purchase-bills-03-zb-vendor-additional-gstin.png`). Intra-state = CGST + SGST, inter-state = IGST, decided by Source vs Destination of Supply.
3. **HSN / SAC.** Every line should carry HSN (goods: tiles, laminates, hardware, sanitaryware) or SAC (services: carpentry labour, civil work, design). Zoho shows "HSN Code: Update" on each line (`img/purchase-bills-24-zb-bill-item-table.png`). E-invoicing from 1 January 2027 requires valid HSN/SAC on RCM self-invoices (S1).
4. **Input tax credit.** "Eligible For ITC" per line matters: many interior-fit-out inputs that become immovable property are blocked credits under GST law. Expose the ITC flag on every purchase line and expense line, as Zoho does.
5. **Reverse charge.** Unregistered labour contractors and some services (e.g., goods transport agencies) trigger RCM. Copy Zoho's reverse-charge checkbox, Reverse Charge Summary and "Print Self-Invoice" (`img/purchase-bills-43-zb-bill-print-self-invoice.png`, `img/purchase-bills-57-zb-expense-reverse-charge.png`).
6. **TDS on contractors.** Labour and work contractors are the main TDS case (historically section 194C: 1% individual/HUF, 2% others, with thresholds). Zoho now labels sections by the renumbered Income-tax Act ("Section 393…", `img/purchase-bills-75-zb-tds-new-tax.png`, `img/purchase-bills-04-zb-vendor-tds-certificate.png`); show both the old familiar name ("194C") and the new section. Support lower-deduction certificates per vendor (`img/purchase-bills-04-zb-vendor-tds-certificate.png`). The rates and thresholds above are from memory; confirm with a tax advisor.
7. **MSME vendors.** Leader fact: Zoho captures "MSME Registered? This vendor is MSME registered" on the vendor (`img/purchase-bills-01-zb-vendor-new-form.png`), and Zoho's Academy article on the 45-day rule (S35) says Zoho Books records MSME details and gives an overview of outstanding payments to MSME vendors. The reviewer also reports Udyam type and number fields and an MSME unpaid-bills view; I have not seen those screens (U-49). Adaptation: under Section 43B(h) payments to MSME vendors are due within 45 days (15 without a written agreement); show the 43B(h) due date and flag MSME bills nearing it on the bills list and in AP ageing.
8. **Site delivery receiving.** On Indian sites the supervisor, not the accountant, receives material. Model the purchase receive (`img/purchase-bills-20-zi-receive-form.png`) as a phone-first flow for the supervisor: pick the PO, tick quantities, photograph the delivery challan and material, record the vehicle number, and save as Received. Zoho's receive is desktop-shaped; Procore's mobile app handles commitments offline (S29), which suits sites with poor signal.
9. **E-way bill.** Material moved over ₹50,000 needs an e-way bill; the vendor normally generates it. Capture the vendor's e-way bill number and vehicle on the receive or bill (Zoho has an e-way bill module for sales, S1 nav; not studied).
10. **Material brands and specs.** Interior POs specify brand, series, finish and size (e.g., a laminate brand and shade code). Zoho's item description box (`img/purchase-bills-24-zb-bill-item-table.png`) holds this as free text; a builder may add structured brand/finish fields via custom fields (Zoho supports custom fields, S5).
11. **Project-wise purchase.** Zoho's budgets are per ledger account, so for cost-head budgets per project the model to copy is Procore's Budget tool (3.21). Zoho links bill lines and expenses to a customer and project for billing (`img/purchase-bills-27-zb-bill-billable-customer.png`, `img/purchase-bills-59-zb-expense-mileage.png`) but its budgets are by ledger account. For firms that track profit per project, adopt Procore's model: every PO/subcontract line and direct cost carries a budget code (cost head such as "Civil", "Carpentry", "Electrical", "False ceiling"), and the project budget shows committed vs actual vs forecast per head (`img/purchase-bills-84-pc-budget-standard-view.png`).
12. **Labour contracts.** Carpenters, painters and civil contractors are paid in running bills against measured work with retention. This is Procore's subcontract + schedule of values + periodic invoice + retainage model (`img/purchase-bills-79-pc-subcontract-general.png`, `img/purchase-bills-80-pc-subcontract-sov.png`, `img/purchase-bills-86-pc-invite-to-bill-options.png`). Indian practice calls these "RA bills" (running account bills) and retention is often 5–10% released after the defects period (practice note, unverified).
13. **Advances.** Vendors commonly ask for 30–50% advance on POs for custom furniture and stone. Zoho's Vendor Advance with GST and TDS (S10) fits; show the advance against the PO and auto-apply it when the bill arrives.
14. **WhatsApp.** Indian vendors receive POs and remittance advice on WhatsApp more than email. Zoho has a WhatsApp integration in its nav (S1 links) but the captured screens only show email. Offer "Share PO on WhatsApp" next to Email (adaptation).
15. **Approvals by amount.** Owners of small firms approve any purchase above a threshold. Zoho's custom approval with "Total >= 100000" (`img/purchase-bills-72-zb-custom-approval.png`) maps directly; set the default threshold in lakh terms.
16. **Hindi and regional names.** Vendor display names and items may be in Hindi or mixed script; search must match Devanagari and transliterated names (adaptation).
17. **Petty cash on site.** Site supervisors spend petty cash daily (transport, tea, small hardware). Zoho's phone expense with receipt photo and "Paid Through: Petty Cash" (`img/purchase-bills-94-zb-phone-office-supplies.png`, `img/purchase-bills-95-zb-phone-record-expense-widget.png`) is the right pattern; add a per-site petty-cash account and a reimbursement flow.

---

## 8. Open questions and unverified items

1. **Current UI versus old screenshots.** Most bill, PO, expense and vendor-credit figures are 2017–2019 UI. The current blue UI moves actions into "PDF ▾", "Record Payment ▾" and "⋮" with "Upload files" and "Comments & History" in the header (`img/purchase-bills-43-zb-bill-print-self-invoice.png`). A signed-in check should confirm the current PO and expense toolbars.
2. **Vendor-specific list filters and vendor details tabs.** Captured screens are customer records sharing the component. Confirm the vendor filter list and whether the vendor page has a "Purchases" tab in place of "Sales".
3. **Procore Commitments list screen.** No screenshot of the Contracts table itself was captured (only the Create menu). Columns, status bubble colours and grouping UI need a check against a Procore demo.
4. **Procore commitment status lists.** Only partly confirmed (S27, S29).
5. **Phone coverage of POs and receives in Zoho Books.** Not confirmed by any screen.
6. **Motion and loading states.** No evidence for transitions, skeletons, toasts with Undo, or optimistic updates in either product; none should be assumed.
7. **Dark mode.** Neither product's dark theme was captured for these modules.
8. **Tablet.** Zoho Books has an iPad app (App Store lists iPad); no screens captured. Procore iPad reportedly mirrors the phone layout (review comment).
9. **TDS rates and sections.** The renumbered sections (Section 393…) seen in Zoho reflect the new Income-tax Act; mapping to 194C and current rates must be confirmed with a tax professional before building defaults.
10. **Upload Bill autoscan.** The "Upload Bill" button is visible but its flow (OCR to draft bill) was not documented in the pages opened.
11. **Procore help site.** The old support.procore.com returned 403 to the headless browser; all Procore content here is from v2.support.procore.com.
