# Quotations (quotes, estimates, proposals): research on the leaders

**Prepared:** 20 December 2026. **Module slug:** `quotations`. **Checklist ID prefix:** `QUO`.

**Leaders.**
1. **Zoho Books, India edition** (zoho.com/in/books), module "Quotes (Formerly Estimates)". This is the benchmark for the quote as a GST transaction: list, filters, the New Quote form, item table, taxes, numbering, statuses, sending, public link and customer portal acceptance, conversion to sales order, invoice, progress invoice, retainer invoice and project, templates and preferences.
2. **PandaDoc** (pandadoc.com), "Quote builder" block inside a document. This is the benchmark for the quote as a sales document a client reads, configures and signs: rich document editor with blocks, quote builder with sections, optional items and client-editable quantity, discounts, taxes and fees at three levels, catalog, content library, variables, recipients and signing order, e-signature, document statuses, recipient analytics, comments, conditional approvals, payments and the phone app.

**Scope.** This file describes what these two products really do on screen, screen by screen, so a builder can build ArchCRM's quotation module from this file alone and a reviewer can audit it item by item. It does not describe or design ArchCRM. Invoices, payments, items master and projects are other modules; they are mentioned only where a quote feeds them. India-specific adaptation (rooms as sections, per sq ft rates, brands, milestones, revisions) is kept separate in section 7 (India notes).

**How the evidence was gathered.**
- **Zoho Books live demo (primary evidence).** Zoho publishes a public demo organisation at `https://www.zoho.com/in/books/accounting-software-demo/` that runs the real Zoho Books web app with sample data and no sign-in. Every Zoho screenshot numbered 01–39 and 48–51 is a headless Chromium capture of that live app (viewport 1440 px wide unless stated, device scale 2). I clicked menus, opened dialogs and typed into fields to see dropdowns, but I never pressed Save, Send, Generate Link or any other committing button. The demo's sample data is random on each load (customer names, amounts and addresses change between screenshots), its view and column titles still say "Estimate" while the module says "Quotes", and its PDF preview is a placeholder image. Those are demo quirks, not product behaviour, and are flagged where they matter.
- **Zoho help centre figures** (40–47) are element screenshots of figures on zoho.com/in/books/help pages.
- **Zoho phone app** (52–54) are element screenshots of phone screenshots in Zoho's own "Accounting on the Go" community post.
- **PandaDoc** (55–92) are element screenshots of figures on support.pandadoc.com articles (real product UI, some with purple instructional arrows added by PandaDoc). PandaDoc has no public no-sign-in demo, so nothing PandaDoc was clicked live.
- Figures 93–113 were added after an independent review (`docs/research/reviews/quotations-review.md`): recaptures from the live demo (scrolled view menu, scrolled column list, search-scope bottom, item and project "no results", general preferences) and new help-centre figures (Zoho Sign, the redesigned Zoho quote page, GST 2.0, PandaDoc's step-based send flow, editing after send, version history, expiration, reminders, payment step). Figures 02, 12, 17, 36, 39 and 86 were replaced with better captures.
- **Figures to read with care.** These are real screens but dated or from another edition, and the captions say so: 40, 42, 43 (older Zoho settings and item-table UI; 40 is the invoice template list); 52, 54 (Zoho phone app, Singapore edition, and 54 is an invoice form); 69 (a classic pricing table being upgraded to the quote builder); 78–80 (older PandaDoc recipient view); 89–92 (PandaDoc phone app as of 2021); 102 (the redesigned quote page as shown for Zoho Billing, which shares the Zoho Finance quote screens).
- **Demo artefacts that are not evidence.** In the demo every list row has an eye icon and a paperclip, and even a Draft shows "Viewed" (Figures 01, 08, 24, 31, 32): this is randomised sample data. Only the tooltip in Figure 11 is used as evidence of the client-viewed signal. The email page's "Attach Xrechnung" checkbox and an "INV-1" attachment (Figure 35) and the "SERVICE" item-type badge under a line (Figure 21) are demo-org settings, noted but not described as standard.
- "Figure NN" in the text means the file `img/quotations-NN-*.png`. Nothing was signed into, no trial started, no form submitted.

---

## 1. Sources checked

All opened on 20 December 2026.

| # | URL | What it confirmed |
|---|---|---|
| S1 | https://www.zoho.com/in/books/accounting-software-demo/#/quotes | Live app: top bar, left nav, list view, view menu with 10 default filters, More Actions menu and submenus, column options, Customize Columns dialog, bulk toolbar, search scope menu, advanced search, viewed tooltip, row layout, split view, tablet layouts. Figures 01–11, 48–50. |
| S2 | https://www.zoho.com/in/books/accounting-software-demo/#/customviews/new?entity_type=estimate | New custom view page: name, favourite, criteria builder, column preference, visibility (Only Me / Only Selected Users & Roles / Everyone). Figure 12. |
| S3 | https://www.zoho.com/in/books/accounting-software-demo/#/quotes/new | Live New Quote form, every field in order; item picker, tax dropdown with GST groups, % / ₹ discount toggle, rate calculator tooltip, Add New Header, additional information row, retainer option, Add Items in Bulk dialog, quote-number preferences dialog, customer side panel. Figures 13–23. |
| S4 | https://www.zoho.com/in/books/accounting-software-demo/#/quotes/1 (and other ids) | Quote details page: toolbar, Mails, PDF/Print, Convert and ••• menus per status, WHAT'S NEXT banner per status, Details/PDF toggle, Activity tab, comments panel, Share Quote Link dialog, Create Project hand-off. Figures 24–34, 36. |
| S5 | https://www.zoho.com/in/books/accounting-software-demo/#/quotes/1/email | Send email page: Template, From, Send To, Cc, Bcc, Subject, Attach Quote PDF, Send / Cancel. Figure 35. |
| S6 | https://www.zoho.com/in/books/accounting-software-demo/#/settings/preferences/quotes | Quote preferences tabs (Preferences, Fields, Buttons, Related Lists) and every option. Figure 37. |
| S7 | https://www.zoho.com/in/books/accounting-software-demo/#/settings/templates?template_group=estimate | Quote Templates list, Choose a Template gallery (All 12, Standard 4, Spreadsheet 1, Premium 3, Universal 4), Template Language. Figures 38–39. |
| S8 | https://www.zoho.com/in/books/accounting-software-demo/#/settings/preferences/branding and /settings/preferences/txnnumbering/autonumbering-series | Appearance DARK PANE / LIGHT PANE and Accent Color; Transaction Number Series table (MODULE, PREFIX, STARTING NUMBER, PREVIEW). Figure 51. |
| S9 | https://www.zoho.com/in/books/help/quote/ | Create-quote field list, header and subtotal rows (subtotal row not in India edition), import (CSV/TSV/XLS, 10 MB, encoding, auto-number, map fields, preview), send email, mark as sent / accepted / declined, draft quotes excluded from reports. |
| S10 | https://www.zoho.com/in/books/help/quote/other-actions.html | Edit, header rows, clone, export (module, status, template, decimal format, CSV/XLS/XLSX, PII, password), export current view (10,000 rows), resize and reset columns, customise columns, refresh, create project, create retainer invoice, share link (Public / Private and Secure, 90-day default, secure link sharing), customer accept/decline via public link with identity check, comments and history, attachments (10 files of 10 MB on this page; the live form says 5 files of 10 MB), print, delete rules, bulk update, bulk PDF, bulk print, bulk delete, rename Estimates to Quotes. Figures 44–45. |
| S11 | https://www.zoho.com/in/books/help/quote/preferences.html | Allow editing of accepted quotes, public-link accept/decline, auto-conversion options, hide zero-value lines, retain fields on conversion, approvals (No Approval, Simple, Multi-Level, Custom), fields, validation rules, record locking, buttons, related lists. |
| S12 | https://www.zoho.com/in/books/help/quote/convert-to-inv.html and convert-to-so.html | Convert menu, quote marked Invoiced, progress popup option, customer name cannot change after conversion. |
| S13 | https://www.zoho.com/in/books/help/quote/progress-invoice.html | Progress invoicing: four options, % or currency toggle, Partially Invoiced status, amount-based variant (early access), Show PDF View toggle, Progress Invoice Summary report. Text only (no figures on the page). |
| S14 | https://www.zoho.com/in/books/help/customer-portal/ | Portal Quotes list with filter, Accept / Decline buttons, comments, notification on view/accept/decline, Zoho Sign. Figures 46–47. |
| S15 | https://www.zoho.com/in/books/help/settings/customization/pdf-templates/customize-pdf-templates.html | Template editor tabs (General, Header & Footer, Transaction Details, Table, Total, Other Details), colour theme. Figures 40–41. |
| S16 | https://www.zoho.com/in/books/help/items/price-list.html | Price list types, markup/markdown, per-item rates, applying on the item table. Figures 42–43. |
| S17 | https://www.zoho.com/in/books/help/transaction-approval/simple-approval.html, multi-level-approval.html, settings/customization/custom-views.html, getting-started/keyboard-shortcuts.html, getting-started/navigating-zoho-books.html | Approval types and flow, custom views, shortcuts (text read; no quote-specific figures). |
| S18 | https://www.zoho.com/in/books/accounting-software/quote-management/ | Marketing page: notification when a customer views or responds, filters by customer/amount/status, quote report. Its images are illustrations, not used as evidence. |
| S19 | https://help.zoho.com/portal/en/community/topic/accounting-on-the-go-series-39-boost-efficiency-with-quick-create-options-in-zoho-books-mobile-app | Phone app dashboard, Quick Create with Customize, "Select any 4 modules" sheet listing Estimates, phone transaction form with SAVE AS DRAFT. Figures 52–54. |
| S20 | https://help.zoho.com/portal/en/community/topic/accounting-on-the-go-series-27-effortless-automation-converting-quotes-to-invoices-with-ease | Phone app path to quote auto-conversion: iOS More > Settings > Module Preferences > Quotes > Auto Conversion; Android side panel > Settings > Preference > Quotes. Text only. |
| S21 | https://www.zoho.com/books/kb/mobile-faq/ | Phone app: tap an estimate > Convert to Invoice; templates cannot be customised in the iOS app (search summary of the page). |
| S22 | https://apps.apple.com/in/app/id710446064 | Zoho Books App Store screenshots (dashboard, invoices, expenses, timesheets); no quote screen among them, so not used as quote evidence. |
| S23 | https://support.pandadoc.com/en/articles/9714713-add-and-set-up-quote-builder | Insert quote builder, Full screen editor, catalog, custom products, search order, reorder (drag, multi-select), delete, undo/redo, columns list, add/reorder/remove/hide/lock columns, rename, dropdown columns, section and grand-total footers, "You'll save", custom footer fields, % or flat, recurring and contract term, CRM import, permissions table. Figures 55–68. |
| S24 | https://support.pandadoc.com/en/articles/9714719-quote-builder-block-enabling-recipient-options | Optional items, quantity editing, pre-select, Customized / Single-item / Multiple-item selection, optional sections, Single-section / Multiple-section selection. Figures 69–70. |
| S25 | https://support.pandadoc.com/en/articles/9714720-quote-builder-block-design-options | Five product layouts, Preferences, Typography, column width drag, header colour, collapse description. Figure 71. |
| S26 | https://support.pandadoc.com/en/articles/14139985-inline-quote-interactivity-and-shortcuts | Spreadsheet-like inline quote: Enter, Tab, Shift+Tab, Escape, arrows, Shift-click range, copy/cut/paste, paste TSV from spreadsheets, Ctrl/Cmd+D duplicate, drag rows and columns, Ctrl/Cmd+Z. Figure 72. |
| S27 | https://support.pandadoc.com/en/articles/9714717-quote-builder-block-working-with-custom-products, 9714716 (bundles), 9714703/9714705/9714706/9714707 (classic pricing table) | Custom products and edit toggles, 500-character titles, auto SKU; bundles; pricing table optional items, discounts and taxes, sections. Text only beyond figures already cited. |
| S28 | https://support.pandadoc.com/en/articles/9714835-manage-your-documents-templates-and-content-library-items | Document list filters (Date, Status, Owner, Recipients, Tags, Amount, Currency, Company), search, row ••• menu, bulk actions, archive and restore (90 days), sort, folders, tags. Figures 73–75. |
| S29 | https://support.pandadoc.com/en/articles/9714842-manually-change-document-status | Status matrix (Draft, Approved, Sent, Viewed, Completed, Waiting for payment, Paid, Expired, Declined), change-status dialog with private notes, attachment, notify. Figures 76–77. |
| S30 | https://support.pandadoc.com/en/articles/9714786-sign-a-pandadoc-recipient-s-guide and 9714662-decline-a-document-customer-perspective | Recipient view: Start, required (red) and optional (grey) fields, Next, comments, signature, Finish, Download, Other actions > Forward / Decline with reason. Figures 78–80. |
| S31 | https://support.pandadoc.com/en/articles/9714822-review-document-analytics and 9714823-document-details | Recipient analytics (times viewed, total time, last view, PDF download, links clicked, per-page time), document details, audit trail, reminders, expiration. Figure 81. |
| S32 | https://support.pandadoc.com/en/articles/16442466-conditional-approvals-with-quotes-new-experience | Submit for approval step, approver, conditions on discounts, totals, margin, columns, AND/OR, approver Approve / Reject. Figures 82–83. |
| S33 | https://support.pandadoc.com/en/articles/9714573-content-builder-blocks-new-experience, 9714599-variables-new-experience, 9714631-content-library, 9714650-add-and-manage-recipients, 9714771-signing-order | Blocks, variables, content library, recipients, signing order with grouping. Figures 84–88. |
| S34 | https://support.pandadoc.com/en/articles/9714663-auto-reminders, 9714665-auto-expirations, 9714817-chat, 9714839-document-auto-numbering-new-experience, 9714741-collecting-payments-with-pandadoc-new-experience, 9714761-pandadoc-payments-recipient-s-guide | Reminders, expiration, chat, auto-numbering, payments. Text read; figures not used. |
| S35 | https://support.pandadoc.com/en/articles/9714630 | PandaDoc phone app: + upload (Camera, Scan, Gallery, Files), Send via email or link, Dashboard with status tiles, Timeline/Notifications, Inbox, approve/reject from For approval, profile options. Figures 89–92. |
| S37 | https://www.zoho.com/in/books/accounting-software-demo/#/settings/preferences (live) | General preferences: "Do you give discounts?" (I don't give discounts / At Line Item Level), additional charges, rounding, salesperson field, "Secure Public Links" identity verification, PDF attachment and encryption. Figures 97–98. |
| S38 | https://www.zoho.com/books/help/integrations/sign-integration.html | Zoho Sign: configure User Signature and Customer Signature for quotes, "Sign the quote" banner, customer "Accept through Signature" dialog (Draw Sign, Type Sign, Upload Image, Sign Color, Sign and Accept). Figures 99–101. Global-edition help page. |
| S39 | https://www.zoho.com/in/books/whats-new.html | Release notes: "Sign and Accept Quotes from Public Links", progress invoices from quotes, TDS on quotes, Estimates-to-Quotes migration, multi-level approval for quotes, quote SMS, header rows, validation rules, prevent changes to invoiced quotes, bulk update, reverse charge, amount in words. Text only. |
| S40 | https://help.zoho.com/portal/en/community/topic/explore-the-redesigned-quotes-module-in-zoho-finance | Redesigned quote details page: Details view default with "Show PDF View" toggle, tabs for associated transactions, activity logs separate from comments, "Submitted by" / "Approved by" and "View Approval Details". Figure 102 (shown in Zoho Billing). |
| S41 | https://www.zoho.com/books/academy/in/taxes-and-compliance/gst-rate-change-2025.html and https://help.zoho.com/portal/en/community/topic/gst-2-0-is-here-stay-compliant-with-zoho-books-17-9-2025 | GST 2.0 from 22 Sep 2025: Merit 5%, Standard 18%, Luxury/sin 40%; Zoho Books rate-update support. Figure 103 (Zoho Academy illustration). |
| S42 | https://www.zoho.com/books/help/integrations/whatsapp-integration.html | WhatsApp sending of transactions with Meta-approved templates and credits. Text only. |
| S43 | https://support.pandadoc.com/en/articles/14729447-a-new-way-of-creating-documents-what-changed-and-where-things-moved | New Experience: step indicator ("Step 1 of 3"), steps such as Pull data from integration, Add recipients, Set up payment, Send to approvers, Send document; Skip on optional steps; draft saved at every step; final step with subject, message, email template, Draft with AI, send by email or share by link; summary page with Download PDF. Figures 104–106. |
| S44 | https://support.pandadoc.com/en/articles/9714684-edit-sent-documents and 9714571-version-history | Editing a sent document erases filled signatures and initials, returns it to Draft and needs resending; recipient sees "This document is in progress"; versions created on edit, send, restore, accepted suggestion; Version history with Restore version (Business/Enterprise). Figures 107–109. |
| S45 | https://support.pandadoc.com/en/articles/14809559-approval-workflow-new-experience | Approval statuses "To approve", then Approved or Rejected; rejected documents are edited and resubmitted; Members cannot approve; approver groups; approve on behalf. Text plus Figure 105. |
| S46 | https://support.pandadoc.com/en/articles/9714665-auto-expirations, 9714663-auto-reminders, 9714741-collecting-payments-with-pandadoc-new-experience | Expiration 60 days by default (fixed on Starter/Free), maximum 3,650 days, warning 1 day before; reminders every 5 days by default, at most 10 per recipient; payment reminders 3 days before, on the day, then 7/14/21/28 days after; payment type One-time (default), Recurring, Installments; due Upon signing (default), Net 7/15/30/60 or custom; gateways Stripe, PayPal, QuickBooks, Square, Authorize.net, Pay by Bank. Figures 110–112. |
| S47 | https://support.pandadoc.com/en/articles/9714765-currency-formatting and 9714839-document-auto-numbering-new-experience | All quote products share the document currency; auto-number sequence name up to 32 characters, start number up to 9 digits. Text only. |
| S36 | https://apps.apple.com/us/app/pandadoc-create-send-docs/id1210645479 | PandaDoc App Store listing (marketing screenshots: Inbox, Dashboard, Audit trail, Comments). Not used as evidence beyond confirming the app exists. |

Unverified (from memory, not seen in any source above) is marked **unverified** wherever it appears.

---

## 2. How the two leaders divide the job

Zoho Books treats a quote as an accounting transaction: a header (customer, GST details, place of supply, numbers, dates, salesperson, project), a flat item table (with optional header rows), a totals block, notes, terms and attachments, with a strict status lifecycle (Draft, Pending Approval, Approved, Sent, Client Viewed, Accepted, Declined, Expired, Partially Invoiced, Invoiced) and conversions into other transactions. Its PDF is produced from a template.

PandaDoc treats a quote as one block inside a designed document. The document carries cover pages, text, images, video, variables and fields; the quote builder block inside it has multiple named sections, per-line recipient options (optional, pre-selected, quantity editable), unlimited discount, tax and fee columns, section footers and a grand-total footer, recurring lines with contract terms, and five visual layouts. The client opens a web page (no account needed), ticks optional items, changes quantities, comments, signs and pays. Statuses follow the document: Draft, To approve, Approved, Rejected, Sent, Viewed, Suggest edits (redlining), Completed, Waiting for payment, Paid, Declined, Expired (S29, S45; "To approve" and "Suggest edits" tiles in Figure 89).

The comparison of what an Indian firm needs from each leader is a proposal and has been moved to section 7 (item 0).

---

## 3. Screen-by-screen walkthrough: Zoho Books

### 3.1 App shell (applies to every quote screen)

**How you get there.** Left navigation > Sales > Quotes. URL pattern in the web app: `#/quotes` (list), `#/quotes/new`, `#/quotes/<id>`, `#/quotes/<id>/email`.

**Top bar (dark, about 48 px tall).** From left: product logo "Books"; a clock icon (recent history); the global search box with placeholder "Search in Quotes ( / )" (the `/` key focuses it) and a small caret on the left that opens a module-scope menu; on the right "This is a Test organization." (demo only), the organisation name "Demo Org", a blue square "+" (quick create), a people icon, a bell (notifications), a gear (settings), the user avatar and an app-switcher grid.

**Search scope menu** (Figures 09 and 96). The caret opens a list of modules with the current one ticked: Customers, Items, Price Lists, Banking, Transaction Rules, Quotes (ticked), Retainer Invoices, Sales Orders, Delivery Challans and further down Vendors, Expenses, Purchase Orders, Bills, Payments Made, Recurring Bills, Vendor Credits, Projects, Timesheet and others. At the bottom: "Advanced Search" with the shortcut "Alt + /" and "Search across Zoho" with "Cmd + /".

![Figure 09. Live demo: the search box's scope menu, with Quotes ticked. Source S1.](img/quotations-09-zoho-search-module-scope-menu.png)
![Figure 96. Live demo: the scope menu scrolled to the bottom: "Advanced Search Alt + /" and "Search across Zoho Cmd + /". Source S1.](img/quotations-96-zoho-search-scope-bottom.png)

**Left navigation (about 220 px wide, light).** Home; Items (expandable); Sales (expanded) with Customers, Quotes, Retainer Invoices, Sales Orders, Invoices, Recurring Invoices, Delivery Challans, Payments Received, Credit Notes, e-Way Bills; Purchases; Time Tracking; Banking; Accountant; Reports; Documents; "Configure Features >" at the bottom and a collapse button. The selected item (Quotes) is a filled blue pill; hovering a module shows a "+" at its right edge that opens that module's New form directly.

**Right rail (about 40 px).** Help (orange "?"), announcements, video tutorials and other app shortcuts, plus a ">" button at the bottom.

![Figure 01. Live demo: the Quotes list ("All Estimates" view) with the shell: dark top bar, left navigation with Sales > Quotes selected, right rail. Source S1.](img/quotations-01-zoho-list-all-estimates.png)

### 3.2 Quotes list

**Purpose.** See all quotes, filter by status, search, sort, select in bulk and open one.

**Header row.** View title as a dropdown ("All Estimates ▾" in the demo; current organisations show "All Quotes"), and on the right a blue "+ New" button and a grey "•••" button with the tooltip "More Actions".

**Table.** About 46 px per row in the default (non-wrapped) density. Columns in order: a column-options icon (sliders) in the header; a select-all checkbox; DATE; ESTIMATE NUMBER (QUOTE# in current organisations); REFERENCE NUMBER; CUSTOMERNAME; STATUS; AMOUNT; and a magnifier icon at the far right of the header (advanced search). Headers that can sort are underlined (DATE, ESTIMATE NUMBER, CUSTOMERNAME, AMOUNT). Each row shows a checkbox, the date as "18 Jul 2026", the quote number as a blue underlined link followed by an eye icon, the reference, the customer, the status in upper-case coloured text, the amount right-aligned with the rupee sign ("₹922.00"), and a paperclip icon at the end of the row.

**Status colours seen live.** DRAFT grey, SENT blue, ACCEPTED green, INVOICED green, EXPIRED grey.

**Eye icon tooltip.** Hovering the eye next to a quote number shows "The customer has viewed this quote on 19 Dec 2026." (Figure 11). This is how "Client Viewed" is surfaced in the list. In the demo every row carries the eye icon (randomised sample data), so only this tooltip is used as evidence; whether the icon is hidden for quotes never viewed is unverified.

![Figure 11. Live demo: hovering the eye icon next to a quote number shows when the customer viewed it. Source S1.](img/quotations-11-zoho-client-viewed-tooltip.png)

**View menu** (Figures 113 and 02). Clicking the view title opens a panel with a search box, a "DEFAULT FILTERS" group (count badge 10) listing All, PendingApproval, Approved, Draft, Sent, Client Viewed, Accepted, Invoiced, Declined, Expired, each with a star icon (the help calls it marking a favourite); a collapsible "CREATED BY ME" group for custom views (count 1 in the demo); and "+ New View" at the bottom. The list scrolls inside the panel: Figure 113 shows the top (All to Invoiced) and Figure 02 the bottom (Approved to Expired, CREATED BY ME, New View).

![Figure 113. Live demo: top of the view menu (All to Invoiced) with search box and stars. Source S1.](img/quotations-113-zoho-view-menu-top-of-list.png)
![Figure 02. Live demo: the same menu scrolled to the bottom: Declined, Expired, the CREATED BY ME group with count 1, and "New View". Source S1.](img/quotations-02-zoho-view-menu-status-filters.png)

**More Actions menu** (Figures 03–05). Sort by ▸ (Created Time, Last Modified Time, Date, Estimate Number, CustomerName, Amount); Import Quotes; Export ▸ (Export Quotes, Export Current View); Preferences; Manage Custom Fields; Refresh List; Reset Column Width. Help S10 adds that Export Current View keeps the list's order and is capped at 10,000 rows, and that the Export Quotes dialog asks for status, export template, decimal format, file format (CSV, XLS, XLSX), whether to include sensitive PII, and an optional file password.

![Figure 03. Live demo: the list's More Actions menu. Source S1.](img/quotations-03-zoho-list-more-actions-menu.png)
![Figure 04. Live demo: Sort by submenu with six sort fields. Source S1.](img/quotations-04-zoho-list-sort-by-submenu.png)
![Figure 05. Live demo: Export submenu with Export Quotes and Export Current View. Source S1.](img/quotations-05-zoho-list-export-submenu.png)

**Column options** (Figures 06, 07, 95). The sliders icon opens "Customize Columns" and "Wrap Text". Customize Columns is a dialog titled "Customize Columns" with a counter ("6 of 13 Selected"), a search box, and a list of columns each with a drag handle; mandatory columns (Date, Estimate Number, CustomerName, Status, Amount) show a lock instead of a checkbox; optional ones (Figure 95 shows the list scrolled) include Reference number, Accepted Date, Additional Discount, Sub Total, Declined Date, Expiry Date, Sales person and any custom fields. Buttons: Save, Cancel. Help S10 adds that column borders can be dragged to resize, with Reset Column Width in More Actions.

![Figure 06. Live demo: the column-options menu with Customize Columns and Wrap Text. Source S1.](img/quotations-06-zoho-list-column-options-menu.png)
![Figure 07. Live demo: Customize Columns dialog with counter, search, drag handles and locked mandatory columns. Source S1.](img/quotations-07-zoho-customize-columns-dialog.png)
![Figure 95. Live demo: Customize Columns scrolled: Accepted Date, Additional Discount, Sub Total, Declined Date, Expiry Date, Sales person and a custom field "Test". Source S1.](img/quotations-95-zoho-customize-columns-scrolled.png)

**Bulk selection** (Figure 08). Ticking rows replaces the list header with a floating toolbar: a PDF icon (download selected quotes as one PDF), a Print icon, "Mark As Sent", "Delete", a count chip ("2 Selected") and "Esc ✕" on the right to clear. Help S10 also lists "Bulk Update" (choose a field, enter a value, Update) in this toolbar for some organisations; it was not shown in the demo.

![Figure 08. Live demo: bulk toolbar after ticking two rows: PDF, Print, Mark As Sent, Delete, "2 Selected", Esc. Source S1.](img/quotations-08-zoho-list-bulk-selection-toolbar.png)

**Advanced search** (Figure 10). The magnifier at the end of the header (or Alt + /) opens a dialog with "Search" (module, Quotes) and "Filter" (All) at the top, then Quote#, Reference#, Date Range (two date inputs), Item Name, Item Description, Total Range (from–to), Customer Name, Project Name, Salesperson, Tax, Address (radio: Billing and Shipping, Billing, Shipping), Attention and Address Line, and Search / Cancel buttons.

![Figure 10. Live demo: Advanced search dialog for quotes. Source S1.](img/quotations-10-zoho-advanced-search-dialog.png)

**New custom view** (Figure 12). Page "New View": Name, "Mark as Favorite" checkbox, "Define the criteria ( if any )" with numbered rows of field + comparator + value and "+ Add Criterion" (rows join with AND/OR), "Columns Preference" with AVAILABLE COLUMNS and SELECTED COLUMNS lists, and "Visibility Preference > Share With": Only Me, Only Selected Users & Roles, Everyone. Save, Cancel. (In the demo the column lists showed invoice columns, a demo-data quirk.)

![Figure 12. Live demo (tall capture): New View page with criteria builder, column preference and Visibility Preference / Share With (Only Me, Only Selected Users & Roles, Everyone). Source S2.](img/quotations-12-zoho-new-custom-view-page.png)

**Empty, loading and no-result states.** The demo always has sample rows, so the empty list was not seen. The Project dropdown on the form showed "NO RESULTS FOUND" with "+ Add New", and the item picker showed "No results found. Try a different keyword." (section 3.3). The list's own empty state copy is **unverified**.

**Split view.** Clicking a quote number opens the details on the right while the list collapses to a narrow column on the left showing, per row: checkbox, customer name, amount, "number • date", status with eye icon and paperclip (Figure 24). The left column header keeps the view title, a blue "+" and "•••".

### 3.3 New Quote form

**How you get there.** "+ New" on the list, the "+" beside Quotes in the left nav, or the quick-create "+" in the top bar. URL `#/quotes/new`. The form is a full page with the title "New Quote" (document icon) and a red "✕" at top right to close.

![Figure 13. Live demo: the whole New Quote form (tall capture), from Customer Name to the sticky footer. Source S3.](img/quotations-13-zoho-new-quote-form-full.png)

**Customer block (grey band).**
- "Customer Name*" (label red because required): searchable dropdown, a blue search button to its right (opens advanced customer search), and a currency chip ("INR") showing the customer's currency.
- After a customer is chosen, a dark tab on the far right reads "<Customer>'s Details >" and opens the customer side panel (Figure 14): customer name with "View in Customers module" link, Details / Activity Log tabs, Outstanding Receivables (₹981) and Unused Credits (₹13) tiles, "View Breakdown", Contact Details (Customer Type, Currency, Payment Terms "Net 15", Website, Portal Status, Customer Language, Tax Rule, Price List, GST Treatment, GSTIN, Tax Preference, Source, Pay via Bank Account), Contact Persons and Address.
- "BILLING ADDRESS ✎" and "SHIPPING ADDRESS ✎" print the two addresses side by side; the pencil edits them for this quote.
- "REMARKS" shows the customer's remarks with "more...".
- "BILLING RECIPIENT GST DETAILS": GST Treatment (for example "Registered Business - Regular") with a pencil, and GSTIN with a pencil. "SHIPPING RECIPIENT GST DETAILS ✎": GSTIN, Business Legal Name.
- "Place of Supply*": dropdown of states (decides CGST+SGST versus IGST).

![Figure 14. Live demo: customer side panel opened from the form, with receivables, credits and GST details. Source S3.](img/quotations-14-zoho-customer-details-side-panel.png)

**Document block.**
- "Quote#*" prefilled from the series ("EST-0000" in the demo) with a gear icon inside the field. The gear opens "Configure Quote Number Preferences" (Figure 15): Associated Series ("Default Transaction Series"), a warning sentence, radio "Continue auto-generating quote numbers" with Prefix ("EST-") and Next Number, or radio "Enter quote numbers manually"; Save.
- "Reference#".
- "Quote Date*" defaults to today ("20 Dec 2026"); "Expiry Date" placeholder "dd MMM yyyy".
- "Salesperson": "Select or Add Salesperson" dropdown (can add a new one inline).
- "Project Name": "Select a project"; the open dropdown has a search box and, with no projects, "NO RESULTS FOUND" and "+ Add New" (Figure 94).
- Checkbox "This transaction is applicable for reverse charge".
- "Select Price List" (appears once price lists are enabled; help S16, Figure 43).

![Figure 15. Live demo: Configure Quote Number Preferences dialog opened from the gear in Quote#. Source S3.](img/quotations-15-zoho-quote-number-preferences-dialog.png)

**Item Table.** Title "Item Table" with "Bulk Actions" (link with a tick icon) at the right; Bulk Actions offers "Show All Additional Information", which reveals a per-row additional line with "Reporting Tags" (Figure 21). Columns: a drag handle per row ("Drag item up or down"), ITEM DETAILS, QUANTITY (default 1.00), RATE (with a small calculator icon whose tooltip says you can type arithmetic with parentheses and + - / *, Figure 19), DISCOUNT (number plus a "%" dropdown that switches to "₹", Figure 18), TAX ("Select a Tax"), AMOUNT. When a row is focused, a "•••" menu and a red "✕" (remove line) appear to the right of the row.

- **Item picker** (Figures 16 and 93). Clicking ITEM DETAILS ("Type or click to select an item.") opens a dropdown listing items: name on line one, "SKU: … Rate: ₹3868.00" on line two, first match highlighted in blue, and "+ Add New Item" at the bottom. Typing filters; with no match it shows "No results found. Try a different keyword." and keeps "+ Add New Item" (Figure 93). Help S9 says a typed name that is not an item stays as a free-text line (unverified on screen).
- **Tax dropdown** (Figure 17). A search box, then groups: "Non-Taxable" with "Out of Scope" and "Non-GST Supply" (each with a one-line explanation), "Tax" (individual rates; the demo shows a random sample rate such as "[15.00%]"), and "Tax Group": GST0 [0%], GST5 [5%], GST12 [12%], GST18 [18%], GST28 [28%]. The group decides the CGST/SGST or IGST split on the PDF according to the place of supply. **The demo organisation still lists the pre-September-2025 groups.** Under GST 2.0 (from 22 Sep 2025, S41, Figure 103) most goods and services are at 5% or 18% with 40% for a narrow set; Zoho shipped a rate-update banner and scheduled rate change, so a current organisation's list depends on which taxes the organisation keeps active. The 12% and 28% groups should not be read as the current main slabs.
- **Row menu and header rows** (Figure 20). "+ Add New Row" has a split caret with "Add New Header"; help S9/S10 says the row "•••" also offers "Insert New Header" below a line, a header is a titled row that groups lines, removing a header keeps its lines, and (outside India) "Insert New Subtotal".
- **Add Items in Bulk** (Figure 23). Dialog: left pane search "Type to search or scan the barcode of the item" and an item list; right pane "Selected Items" count and "Total Quantity"; hint "Click the item names from the left pane to select them"; Add Items / Cancel.

![Figure 16. Live demo: item picker showing name, SKU and rate, and "+ Add New Item". Source S3.](img/quotations-16-zoho-item-picker-dropdown.png)
![Figure 17. Live demo: tax dropdown scrolled to the Tax Group list (GST0, GST5, GST12, GST18, GST28 in the demo organisation, which has not been moved to GST 2.0 slabs). Source S3.](img/quotations-17-zoho-tax-dropdown-gst-groups.png)
![Figure 93. Live demo: item picker with no match: "No results found. Try a different keyword." and "+ Add New Item". Source S3.](img/quotations-93-zoho-item-picker-no-results.png)
![Figure 94. Live demo: Project dropdown with search, "NO RESULTS FOUND" and "+ Add New". Source S3.](img/quotations-94-zoho-project-dropdown-no-results.png)
![Figure 103. Zoho Academy illustration of GST 2.0 slabs: Merit (5%), Standard (18%), Luxury (40%). Source S41.](img/quotations-103-zoho-gst-2-0-slabs-academy.png)
![Figure 18. Live demo: line discount unit toggle (% or ₹). Source S3.](img/quotations-18-zoho-discount-percent-rupee-toggle.png)
![Figure 19. Live demo: rate column calculator tooltip. Source S3.](img/quotations-19-zoho-rate-calculator-tooltip.png)
![Figure 20. Live demo: "+ Add New Row" split menu with "Add New Header". Source S3.](img/quotations-20-zoho-add-row-new-header-menu.png)
![Figure 21. Live demo: Bulk Actions > Show All Additional Information adds a Reporting Tags row under the line; "Select Price List" sits above the table; the green "SERVICE" badge marks the item type (demo setting). Source S3.](img/quotations-21-zoho-additional-info-reporting-tags.png)
![Figure 23. Live demo: Add Items in Bulk dialog with selected items and total quantity. Source S3.](img/quotations-23-zoho-add-items-in-bulk-dialog.png)

**Totals block (right, grey card).** Sub Total; "Shipping Charges" input with "?" help; "Adjustment" (the label itself is an editable text box, then an amount input; help says a negative value reduces the total; "?" help); "Total ( ₹ )" in bold.

**Discount preferences (organisation level, Figure 97).** Settings > General: "Do you give discounts?" with radios "I don't give discounts" and "At Line Item Level" in the demo. The same page has "Select any additional charges you'll like to add" (Adjustments), "Rounding off in Sales Transactions" (No Rounding / round to nearest whole number), "I want to add a field for salesperson", and "Secure Public Links" (Figure 98). Help (settings/preferences.html, cited by the reviewer) adds transaction-level discount and both levels, tax-inclusive or exclusive line discounts, and before-tax or after-tax transaction discounts; What's New adds multi-level discount (Jul 2025), enhanced transaction discounts (Feb 2026) and a Profit Margin column in the item table (Mar 2026). Those options did not appear in the demo and are unevidenced. With transaction discount or TDS/TCS on, the totals block gains a "Discount" line and a TDS/TCS choice (unevidenced).

**Notes, terms, attachments.**
- "Customer Notes" (placeholder "Will be displayed on the quote"); help says a default set in Quote preferences is prefilled here. In the demo the field is empty.
- "Terms & Conditions" (placeholder "Enter the terms and conditions of your business to be displayed in your transaction"); empty in the demo, and the demo's default Terms in preferences is also empty (Figure 37).
- "Attach File(s) to Quote": "Upload File" split button (caret offers other sources; help S10: drag and drop, Cloud such as WorkDrive, Google Drive, Dropbox, OneDrive, and Documents) and the limit "You can upload a maximum of 5 files, 10MB each".
- Checkbox "Create a retainer invoice for this quote automatically (i)". Ticking it shows a notice about retainer numbering, "Percentage to be collected [ ] %", and "Want to get paid faster? Configure payment gateways and receive payments online. Set up Payment Gateway" (Figure 22). The retainer is raised when the customer accepts in the portal.
- "Email Communications": contact-person chips that will receive the quote, "+ Add New", and the warning "No contact persons found." when the customer has none.
- "Additional Fields: Start adding custom fields for your quotes by going to Settings ➜ Sales ➜ Quotes."

![Figure 97. Live demo: Settings > General "Do you give discounts?" with I don't give discounts / At Line Item Level, and Adjustments as an additional charge. Source S37.](img/quotations-97-zoho-general-prefs-discounts.png)
![Figure 98. Live demo: Settings > General "Secure Public Links": require identity verification (registered email or mobile number) before viewing transactions through public links. Source S37.](img/quotations-98-zoho-general-prefs-secure-public-links.png)
![Figure 22. Live demo: retainer option expanded with "Percentage to be collected" and the payment gateway prompt. Source S3.](img/quotations-22-zoho-retainer-invoice-option.png)

**Sticky footer.** "Save as Draft" (grey), "Save and Send" (blue), "Cancel"; on the right "PDF Template: '<name>' Change" to pick the template for this quote. Help S9: a draft is excluded from reports until sent or marked sent.

**Validation and errors.** Required labels are red with "*". The precise inline error copy was not triggered (I did not press Save) and is **unverified**.

### 3.4 Quote details page

**Layout** (Figure 24). Split view: compact list on the left (about 360 px), details on the right. Details header: quote number as title, a speech-bubble button (Comments & History), red "✕" to close back to the full list.

**Toolbar** (left to right): "✎ Edit", "✉ Mails ▾", "Share", "PDF/Print ▾", "Convert ▾" (or a direct "Convert to Invoice" button for some states), and "•••".
- Mails ▾: "Send Email" (Figure 25).
- PDF/Print ▾: "PDF", "Print" (Figure 26).
- Convert ▾: "Convert to Invoice", "Convert to Sales Order" (Figure 27).
- ••• (Figure 28), which changes with status. Seen live:
  - Draft: Mark As Sent, Clone, Delete, Quote Preferences (Figure 31).
  - Sent / Client Viewed / Pending Approval: Mark as Accepted, Mark as Declined, Clone, Delete, Quote Preferences.
  - Expired: Create Project, Mark as Accepted, Mark as Declined, Clone, Delete, Quote Preferences.
  - Accepted / Invoiced: Create Project, Clone, Delete, Quote Preferences.
  Help S10 adds Create Retainer Invoice on accepted quotes, and that a quote with an invoice or retainer invoice cannot be deleted until those are deleted.

![Figure 24. Live demo: quote details in split view, status "Sent", "Viewed" link, WHAT'S NEXT banner with Convert and Create Project, Details/PDF toggle. Source S4.](img/quotations-24-zoho-quote-detail-sent.png)
![Figure 25. Live demo: Mails menu with Send Email. Source S4.](img/quotations-25-zoho-detail-mails-menu.png)
![Figure 26. Live demo: PDF/Print menu with PDF and Print. Source S4.](img/quotations-26-zoho-detail-pdf-print-menu.png)
![Figure 27. Live demo: Convert menu with Convert to Invoice and Convert to Sales Order. Source S4.](img/quotations-27-zoho-detail-convert-menu.png)
![Figure 28. Live demo: ••• menu on an invoiced quote (Create Project, Clone, Delete, Quote Preferences). Source S4.](img/quotations-28-zoho-detail-more-menu.png)

**WHAT'S NEXT banner.** A card under the toolbar with a sparkle icon:
- Draft: "Go ahead and email this quote to your customer or simply mark it as sent." with buttons "Send Quote" (blue) and "Mark As Sent" (Figure 31).
- Sent, Accepted, Expired: "Convert this quote to an invoice or a sales order." with "Convert ▾" (blue) and "Create Project" (or "Create ▾") (Figures 24, 32).
- Invoiced: no banner (Figure 33).

![Figure 31. Live demo: draft quote: WHAT'S NEXT offers Send Quote and Mark As Sent; ••• menu open. Source S4.](img/quotations-31-zoho-quote-detail-draft-whats-next.png)
![Figure 32. Live demo: expired quote with the convert banner. Source S4.](img/quotations-32-zoho-quote-detail-expired.png)
![Figure 33. Live demo: invoiced quote, no banner. Source S4.](img/quotations-33-zoho-quote-detail-invoiced.png)

**Body.** Tabs "Quote Details" and "Activity", plus a segmented "Details | PDF" switch on the right.
- Details: quote number with a status badge (blue "Sent", green "Accepted", green "Invoiced", grey "Draft", grey "Expired"), a "Viewed" link on the right (in the demo it appears on every quote, even drafts, so it cannot be relied on as evidence), "Total : ₹257.00"; a two-column field grid (Quote Number, Quote Date, Creation Date, Salesperson with initial avatar, Expiry Date, Reference Number, PDF Template with gear); "Customer Details" (Name with avatar, Billing Address, Shipping Address); "Items <count>" table with S.NO, ITEM (blue link, description, SKU), QTY (with unit), PRICE, AMOUNT.
- PDF (Figure 34): the rendered quote with a corner ribbon showing the status, and below it "To view additional quote information not displayed in the PDF, switch to the Quote Details View." (The demo renders a placeholder PDF marked SAMPLE.)
- Activity: history of changes; the demo shows "No history found."

![Figure 34. Live demo: PDF view of a quote with status ribbon (demo placeholder content) and the hint to switch back to Details. Source S4.](img/quotations-34-zoho-quote-pdf-view.png)

**Comments & History panel** (Figure 30). Slides in from the right: title "Comments", a small editor with B, I, U, "Add Comment", then "ALL COMMENTS" ("No comments yet."). Help S14: comments can be marked to display in the customer portal, and customer comments come back here.

![Figure 30. Live demo: Comments panel with bold/italic/underline editor, Add Comment and ALL COMMENTS. Source S4.](img/quotations-30-zoho-comments-history-panel.png)

**Share Quote Link dialog** (Figure 29). "Visibility: Public ▾" (other option: "Private & Secure", which sends the customer to the portal), an explanation that anyone with the link can view, print or download, "Link Expiration Date*" prefilled, "Generate Link" and "Disable All Active Links". **Two sources disagree on the default expiry:** the live dialog says "By default, the link is set to expire 90 days from the quote expiry date."; help S10 says the link expires 90 days from the date it is generated. This file treats the live dialog as current. After generating, "Copy Link" (help S10). Secure Link Sharing (help S10, Figure 45) is switched on organisation-wide in Settings > General > Secure Public Links (Figure 98), not in Quote preferences: if the customer record has an email or phone, the link holder must verify it to see the full quote; without verifying they can only Accept or Decline.

![Figure 29. Live demo: Share Quote Link dialog with visibility, expiry and Disable All Active Links. Source S4.](img/quotations-29-zoho-share-quote-link-dialog.png)

**Send email page** (Figure 35). URL `#/quotes/<id>/email`. "Email To <contact>", "Template:" dropdown, From, Send To (chips with initials), Cc, Bcc, Subject, a rich-text body, checkbox "Attach Quote PDF", Send / Cancel. The "Attach Xrechnung" checkbox and "INV-1" attachment in the demo are demo-organisation artefacts (XRechnung is a German e-invoice format). Help S9: extra files via Attachments; after sending, status becomes Sent. Help S42: quotes can also be sent on WhatsApp once the WhatsApp integration is connected, using Meta-approved templates and paid credits (text only). What's New S39 lists quote details by SMS.

![Figure 35. Live demo: the send-quote email page. Source S5.](img/quotations-35-zoho-send-quote-email-page.png)

**Create Project hand-off** (Figure 36). "Create Project" on a quote navigates to `#/timesheet/projects/new?estimate_id=<id>`, the New Project page (Project Name, Project Code, Customer Name, Billing Method, Description, Users, Project Tasks). In the demo nothing is prefilled; help S10 says the customer and the quote's services as tasks are prefilled. The prefill is therefore unevidenced.

![Figure 36. Live demo: New Project page reached from a quote's Create Project button (URL carries estimate_id); the demo leaves the fields empty. Source S4.](img/quotations-36-zoho-create-project-from-quote.png)

**Status lifecycle (Zoho).** Draft → (Pending Approval → Approved when approvals are on) → Sent (email or Mark As Sent) → Client Viewed (customer opened it) → Accepted or Declined (by customer in portal or public link, or manually) → Expired (expiry date passed without response) → Partially Invoiced (progress invoices) → Invoiced. Help S11: accepted quotes are locked unless "Allow editing of accepted quotes" is on, and editing keeps the Accepted status.

**Conversion details (help S12–S13).** Convert to Invoice opens New Invoice prefilled; after saving the quote shows Invoiced. **Convert to Sales Order is only for a quote that the customer accepted or that was marked accepted** (help convert-to-so.html); after conversion the sales order is sent or marked confirmed. With progress invoicing on, a quote already converted to a sales order cannot also be invoiced directly from the quote, and associated price lists must use unit pricing (help S13). With progress invoicing on, Convert to Invoice opens a "Create Progress Invoice" popup: Invoice the entire amount; Invoice a Custom Amount or Percentage (toggle % or currency, then Next); Invoice a custom amount or percentage for each line item; Invoice the Remaining Balance Amount. Each progress invoice marks the quote Partially Invoiced until fully billed; adding items to an invoiced quote returns it to Partially Invoiced. Turning off "Show PDF View" on the quote shows per-line invoiced amount and remaining balance. To change the customer on an invoice converted from a quote, help says to delete the invoice, edit the quote and convert again. What's New S39 also lists "Prevent Changes to Invoiced Quotes" for users without permission.

**Customer signature before acceptance (Zoho Sign, Figures 99–101).** With the Zoho Sign integration (Settings > Integrations), the Configure dialog has a QUOTES group with "User Signature" (a user signs the quote before it is sent) and "Customer Signature" (the customer signs every time they accept). A signed-by-user quote shows a "Sign the quote" banner on its details page. On the public link or portal, Accept opens "Accept through Signature" with tabs Draw Sign, Type Sign, Upload Image, a Sign Color choice, and "Sign and Accept" / "Cancel". What's New S39 lists "Sign and Accept Quotes from Public Links" (the customer must be the contact's email on record). The reviewer cites help saying accepted signed quotes cannot be edited (text only).

![Figure 99. Zoho help (global edition): Configure Zoho Sign Integration with QUOTES > User Signature and Customer Signature. Source S38.](img/quotations-99-zoho-sign-configure-quotes-help.png)
![Figure 101. Zoho help: "Sign the quote" banner on a quote details page, older UI layout. Source S38.](img/quotations-101-zoho-sign-the-quote-banner-help.png)
![Figure 100. Zoho help: customer "Accept through Signature" dialog: Draw Sign, Type Sign, Upload Image, Sign Color, Sign and Accept. Source S38.](img/quotations-100-zoho-sign-accept-through-signature-help.png)

**Approvals (help S11, S17, S40; text only).** When approvals are on, a new quote is submitted for approval and shows Pending Approval; an approver approves it (Approved) before it can be sent. Types: Simple, Multi-Level (up to 10 levels per the reviewer's check of S17) and Custom (criteria-based). The redesigned page shows "Submitted by" while pending, "Approved by" once approved, and "View Approval Details" for the history (S40). The Pending Approval and Approved views exist in the demo's view menu (Figure 113), but the approval screens themselves were not seen.

**Redesigned details page (S40, Figure 102).** Zoho announced a redesigned quote details page across Zoho Finance: Details view by default with a "Show PDF View" toggle (the last choice is remembered), separate tabs for associated transactions (invoices, projects), activity logs and related lists, and comments separated from history. The demo already shows a Details | PDF switch and Quote Details / Activity tabs (Figure 24). Treat the details page items as likely to change.

![Figure 102. Zoho community post: the redesigned quote details page (shown in Zoho Billing, which shares the Zoho Finance quote screens). Source S40.](img/quotations-102-zoho-redesigned-quote-details-community.png)

### 3.5 Customer side: public link and customer portal

- Public link page (Figure 44): organisation name bar, a card with Total, Quote #, "View Quote" link, Date, Status, and Accept / Decline buttons.
- Verify identity (Figure 45): dialog asking for the email address on record, with Verify / Cancel; after verifying the customer sees the full quote and can Accept, Decline or Print.
- Portal Quotes list (Figure 46): left sidebar (Home, Quotes, Sales Orders, Invoices, Payments Made, Projects, Timesheet, Statements), a filter dropdown ("All Quotes") above a table with Quote #, Reference#, Date, Total, Status (Open, Accepted).
- Portal quote page (Figure 47): Back, Accept and Decline buttons, download and more icons, "Enter your comments" box with Add Comment, and the GST quote PDF with "Place Of Supply", HSN/SAC column, CGST and SGST % and amount columns, "Total In Words" in Indian Rupee words ("One Lakh …"), Sub Total, CGST9, SGST9 and Total "₹1,06,200.00" in lakh grouping.

The portal Home page counts the quotes the customer still has to act on (help S14). Help S14 also says a customer who declines can negotiate in comments; the business edits the declined quote and submits it again. Comments become visible in the portal only when marked "Display in portal".

![Figure 44. Zoho help: public quote link with Accept, Decline and View Quote. Source S10.](img/quotations-44-zoho-public-link-accept-decline-help.png)
![Figure 45. Zoho help: Verify your identity dialog before the full quote is shown. Source S10.](img/quotations-45-zoho-public-link-verify-identity-help.png)
![Figure 46. Zoho help: customer portal Quotes list with filter and statuses. Source S14.](img/quotations-46-zoho-portal-quotes-list-help.png)
![Figure 47. Zoho help: portal quote with Accept/Decline, comments, and a GST quote PDF showing HSN/SAC, CGST/SGST split, amount in words and lakh grouping. Source S14.](img/quotations-47-zoho-portal-quote-accept-gst-pdf-help.png)

### 3.6 Quote settings

**Preferences** (Figure 37). Settings > Module Settings > Sales > Quotes, tabs "Preferences", "Fields", "Buttons", "Related Lists". Options seen live: "Allow editing of accepted quotes"; "Allow customers to accept or decline the quotes via platforms like Whatsapp, and public link"; "Automate accepted quotes to invoices conversion" with three radios (Don't convert accepted quotes automatically; Convert accepted quotes to draft invoices; Convert accepted quotes to invoices and email it to the customer); "Zero-Value Line Items: Hide zero-value line items" with explanation; "Select the fields in a quote that you'd like to retain when you convert it into a sales order or invoice" (Customer Notes, Terms & Conditions, Address); default "Terms & Conditions" and "Customer Notes" text areas; Save. Help S11/S13 adds "Allow creation of progress invoice from a quote" (only when auto-conversion is off), "Amount-Based Progress Invoice", approvals (No Approval, Simple, Multi-Level, Custom), validation rules and record locking. Those were not shown in the demo's settings and are unevidenced.

![Figure 37. Live demo: Quotes preferences with editing, public-link acceptance, auto-conversion and zero-value options. Source S6.](img/quotations-37-zoho-quote-preferences-settings.png)

**Templates** (Figures 38–41). Settings > Customization > PDF Templates > Quotes: "Quote Templates" grid with the DEFAULT badge and Edit, "Configure Export File Name", "+ New". "New Template" opens "Choose a Template" with tabs All (12), Standard (4), Spreadsheet (1), Premium (3), Universal (4); hovering a thumbnail shows "Use This", and clicking it opens a small confirm with "Use This" and "Cancel" (Figure 39). The DOM of that confirm also contains a "Template Language" choice that was hidden behind the sticky tabs in the capture, so the language choice is unevidenced. The editor (help S15) has a left rail: General, Header & Footer, Transaction Details, Table, Total, Other Details; Table > Layout sets border, header font size and background, row colours.

![Figure 38. Live demo: Quote Templates list with DEFAULT and New Template tile. Source S7.](img/quotations-38-zoho-quote-pdf-templates-list.png)
![Figure 39. Live demo: Choose a Template gallery with category tabs and the "Use This" / "Cancel" confirm on the first template. Source S7.](img/quotations-39-zoho-template-gallery.png)
![Figure 40. Zoho help, older settings UI: the PDF Templates screen showing the Invoice templates list (module list still says "Estimates"). Shows the structure, not the current look or the quote editor. Source S15.](img/quotations-40-zoho-pdf-template-editor-help.png)
![Figure 41. Zoho help: template editor Table Properties (Labels / Layout). Source S15.](img/quotations-41-zoho-pdf-template-table-props-help.png)

**Price lists** (Figures 42–43). New Price List: Name, Type (Sales / Purchases), Item Rate (Markup or Markdown by a percentage / Enter the rate individually for each item), Percentage, Round Off To, Description. On the item table a "Price List" picker applies it; help S16 (via the reviewer) says the price list is chosen in priority customer, then location, then default, and can be set per line (text only).

![Figure 42. Zoho help, older (pre-redesign) UI with red Save: New Price List form. Source S16.](img/quotations-42-zoho-new-price-list-help.png)
![Figure 43. Zoho help, older item-table UI ("Stock on Hand" under the quantity): price list applied on the item table. The current form shows "Select Price List" above the table (Figure 21). Source S16.](img/quotations-43-zoho-price-list-on-item-table-help.png)

**Number series.** Settings > Customization > Transaction Number Series: table MODULE, PREFIX, STARTING NUMBER, PREVIEW per series (demo blocks editing). Quote numbers can also be switched to manual from the Quote# gear (Figure 15).

**Appearance.** Settings > Branding > Appearance: "DARK PANE" / "LIGHT PANE" for the navigation pane and "Accent Color" (Blue in the demo), applied across Zoho Finance apps and the customer portal (Figure 51). A full dark theme for the content area was not seen and is **unverified**.

![Figure 51. Live demo: Branding page with Appearance Dark pane / Light pane and Accent Color. Source S8.](img/quotations-51-zoho-branding-appearance-dark-pane.png)

### 3.7 Tablet widths (Zoho web)

At 1024 px the left navigation collapses to an icon rail with small labels (Home, Items, Sales, Purchases, Time Tracking, Banking, Accountant, Reports, Documents), the list keeps all columns (amount truncated at the edge), and opening a quote replaces the list with a full-width details page instead of a split view. At 768 px the same rail stays, the demo banner wraps, and the table is cut at the right (STATUS and AMOUNT off-screen), so the list needs horizontal scrolling. Figures 48–50.

![Figure 48. Live demo at 1024 px: icon rail navigation and list. Source S1.](img/quotations-48-zoho-tablet-1024-list.png)
![Figure 49. Live demo at 1024 px: details page full width, no split list. Source S1.](img/quotations-49-zoho-tablet-1024-detail.png)
![Figure 50. Live demo at 768 px: table truncated at the right. Source S1.](img/quotations-50-zoho-tablet-768-list.png)

---

## 3B. Screen-by-screen walkthrough: PandaDoc

### 3B.1 Adding a quote to a document or template

Insert > Quote builder from the top menu, or the green quick-add line between blocks (Figure 55). The block appears in the page with a floating toolbar whose "Full screen" button opens the full quote editor (Figure 56). Only Admin and Manager roles can add the block. Template gallery > Sales has ready quote templates (Figure 57). Products can come from the Catalog: "+ From catalog" opens a picker with search, categories and checkboxes, and an "Add items" button with the selected total (Figure 58). Search order: name, SKU, then description and custom fields; searching a category name lists the category's items.

![Figure 55. PandaDoc help: Insert menu with Quote builder. Source S23.](img/quotations-55-pd-insert-menu-quote-builder.png)
![Figure 56. PandaDoc help: quote builder block in a template with the Full screen button. Source S23.](img/quotations-56-pd-quote-block-full-screen-button.png)
![Figure 57. PandaDoc help: Template gallery with quote templates. Source S23.](img/quotations-57-pd-template-gallery-quotes.png)
![Figure 58. PandaDoc help: catalog picker. Source S23.](img/quotations-58-pd-catalog-picker.png)

### 3B.2 Full-screen quote editor

**Top bar:** quote name ("Quote 1"), tabs "Build" / "Design" (and "Rules" when smart content is on), undo and redo arrows, a gear (quote settings), "Discard", green "Save", "Need help".

**Body:** one card per section (default name "Section name", renameable inline), and a "Grand Total" card on the right. Each section has a selection-mode chip ("CUSTOMIZED SELECTION"), column headers (Price ▾, Quantity ▾, Total ▾) and an add-column icon; each row has a drag area, an expand chevron (bundles show "HIDE PRODUCTS" with child items), product image, name, values and a vertical "⋮" menu; under the rows "+ Product" and "+ From catalog", and "Section total" with a "+" to add footer lines. Below the last section "+ Section". The Grand Total card has "+ Discount", "+ Fee", "+ Tax", "+ More", "Total", and "Show amount saved" (Figure 59).

![Figure 59. PandaDoc help: full-screen editor with sections, bundle rows, Section total and Grand Total adders. Source S23.](img/quotations-59-pd-quote-editor-sections-grand-total.png)

**Rows.** Drag the left area to reorder within or across sections; Cmd/Ctrl-click to select several and drag them together; a green line shows the drop point (Figure 60). Delete with Backspace or the section's "Delete" button, or ⋮ > "Remove item". The row ⋮ menu also holds "RECIPIENT VIEW SETTINGS": Edit quantity, Optional item, Pre-select item for recipient (Figure 61). Optional rows show "OPTIONAL" and "PRE-SELECTED" tags under the name, and the quantity becomes a "− 1 +" stepper.

![Figure 60. PandaDoc help: drag a line item to a new place. Source S23.](img/quotations-60-pd-drag-reorder-line-item.png)
![Figure 61. PandaDoc help: row ⋮ menu with recipient view settings and Remove item; optional rows tagged OPTIONAL / PRE-SELECTED; quantity stepper. Source S23.](img/quotations-61-pd-item-menu-recipient-view-settings.png)

**Columns.** Price, Quantity and Total by default; the add-column icon ("Add column") offers ADD NEW COLUMN: Discount, Fee, Tax, Multiplier, Text, Number, Currency, Contract term, Savings, Price per item, Overall total, and SHOW HIDDEN: SKU, Cost, custom fields (Figure 62). Discount, Tax and Fee can be added any number of times. Column header dropdown: rename, "Show for recipient" toggle, "Remove column", Number format (% or flat), "Lock column" (Members then cannot edit, hide, remove or rename it) (Figures 63–64). Headers drag to reorder except Name and Total. Text/Number/Currency/Contract term columns can be "Show as dropdown" with admin-defined values.

![Figure 62. PandaDoc help: Add column menu. Source S23.](img/quotations-62-pd-add-column-menu.png)
![Figure 63. PandaDoc help: column header menu with Show for recipient. Source S23.](img/quotations-63-pd-column-header-show-for-recipient.png)
![Figure 64. PandaDoc help: Lock column toggle. Source S23.](img/quotations-64-pd-lock-column.png)

**Footers.** Each section footer starts with "Section total"; "+" adds Discount, Fee, Tax, Total quantity, One-time subtotal, Recurring subtotal and Subtotal lines (Figure 65). The quote footer (Grand Total) adds the same across sections. Each discount, fee or tax footer line has a ⋮ menu with a DISPLAY group of two toggles, "Before discount" and "After discount" (show the subtotal before and/or after that line), a "Number format" choice (Percent % or flat amount) and "Remove line" (Figure 66). Lines can be renamed; "You'll save" shows total savings; custom text fields (up to 50 characters) can be added.

![Figure 65. PandaDoc help: section footer "+" menu. Source S23.](img/quotations-65-pd-section-footer-add-line.png)
![Figure 66. PandaDoc help: footer discount line ⋮ menu: DISPLAY "Before discount" / "After discount" toggles, "Number format", "Remove line". Source S23.](img/quotations-66-pd-footer-before-after-subtotal.png)

**Recurring lines.** Catalog products with weekly/monthly/quarterly/annual prices show a Contract term ("Unlimited" until set) (Figure 67); the recipient sees Initial payment and Total contract value under the total (Figure 68), and Stripe can collect the subscription.

![Figure 67. PandaDoc help: setting a contract term on a recurring product. Source S23.](img/quotations-67-pd-recurring-contract-term.png)
![Figure 68. PandaDoc help: recipient view with Section total, Initial payment and Total contract value, and an "Online payment available" notice. Source S23.](img/quotations-68-pd-recipient-view-initial-payment-tcv.png)

**Recipient options.** Section "Recipient options" dropdown: Customized selection (default), Single-item selection, Multiple-item selection (Figure 69). Sections themselves can be optional with Single-section or Multiple-section selection; the recipient ticks a checkbox on each optional section and the total updates (Figure 70). At least one field must be assigned to the recipient for them to interact.

![Figure 69. PandaDoc help: section recipient options. Caution: the block title reads "Pricing Table 1 | Quote" with Description/Price/Qty/Subtotal columns, so this capture is a classic pricing table being upgraded to the quote builder; the menu options are the same. Source S24.](img/quotations-69-pd-section-recipient-options-dropdown.png)
![Figure 70. PandaDoc help: optional sections as the recipient sees them (checkboxes on "Set #1", "Set #2"). Source S24.](img/quotations-70-pd-optional-sections-recipient-view.png)

**Design tab.** Five product layouts per section: Inline table, List view, small cards, big cards, Table (Figure 71); Preferences (card colours, description collapse, grand-total layout, bundle and volume display), Typography (font, size, spacing, colour); table column widths drag on a green guide.

![Figure 71. PandaDoc help: product layout options in the Design tab. Source S25.](img/quotations-71-pd-product-layout-options.png)

**Inline quote (new experience).** Editing on the page like a spreadsheet: Enter edits, Tab / Shift+Tab move, Escape cancels, arrows navigate, Shift-click selects a range (green border), Ctrl/Cmd+C/X/V, paste TSV rows from Excel/Sheets, Ctrl/Cmd+D duplicates rows, Delete clears cells, drag handles move rows and columns with a drop indicator, Ctrl/Cmd+Z undoes a move; Tab on the last cell adds a row (Figure 72).

![Figure 72. PandaDoc help: inline quote row drag handle and drop indicator. Source S26.](img/quotations-72-pd-inline-quote-row-drag.png)

**Custom products.** Gear > "Custom products in quotes" with "Create custom products" and "Edit existing products"; "+ Product" adds a free row (title up to 500 characters, SKU auto-generated); the expand icon on a name opens description, image, pricing model and billing frequency. Changes do not write back to the catalog.

### 3B.3 The document around the quote

- Content blocks: Insert > Content, or the "+" on the page: Text, Image, Video, Table, Quote builder, Page break, Table of contents and others; each block has a gear with Duplicate, Delete and block design (background, margins); blocks drag by a handle (Figure 84).
- Variables: type "[" in a text block or View > All variables (S43); a Variables panel lists document, sender, client and custom variables used as `[Client.Company]`-style tokens that fill from the recipient or CRM (Figure 85).
- Content library: View > Content library opens a right panel (Recent, Featured, search, thumbnails, "Open Content Library") from which saved blocks are inserted (Figure 86). A block's gear menu also has "Add to content library" (S33, text).
- Recipients and roles: "Add recipients" with Signer/Client roles, "Set signing order" toggle, drag to order, group to sign in parallel; CC placement rules (Figures 87–88).

![Figure 84. PandaDoc help: inserting content blocks. Source S33.](img/quotations-84-pd-insert-content-blocks.png)
![Figure 85. PandaDoc help: variables panel. Source S33.](img/quotations-85-pd-variables-panel.png)
![Figure 86. PandaDoc help: View > Content library opens a right panel with Recent / Featured tabs, a search box, item thumbnails to insert, and "Open Content Library". Source S33.](img/quotations-86-pd-content-library-insert.png)
![Figure 87. PandaDoc help: adding recipients. Source S33.](img/quotations-87-pd-add-recipients.png)
![Figure 88. PandaDoc help: Define roles with Set signing order. Source S33.](img/quotations-88-pd-signing-order-toggle.png)

### 3B.4 Documents list and statuses

Documents list (Figure 73): tabs (Recent, All documents, Created by me, Archived, Upcoming renewals, Expiring soon, Shared with me), "Filters" button that reveals chips (Date, Status, Owner, Recipients, Tags, Amount, Currency, Company), a search bar "Search documents", green "+ Document" split button and "New folder". Columns: Name (with recipients under it), Status (small upper-case chip: DRAFT, SENT, VIEWED, EXPIRED), Amount, Modified (with owner avatar). Hovering a row shows a ⋮ menu: Collaborate, Convert to template, Rename, Make a copy, Move, Add tags, Download, Archive, Change status, Transfer ownership, See activity, Extend expiration, Set renewal, Document details (Figure 74). Ticking rows shows bulk Make a copy, Move, Download, Archive (Figure 75). Archived items stay 90 days.

![Figure 73. PandaDoc help: documents list with filter chips. Source S28.](img/quotations-73-pd-documents-list-filters.png)
![Figure 74. PandaDoc help: document row ⋮ menu. Source S28.](img/quotations-74-pd-document-row-menu.png)
![Figure 75. PandaDoc help: bulk actions on selected documents. Source S28.](img/quotations-75-pd-documents-bulk-actions.png)

Manual status change (Figures 76–77): allowed moves per the matrix (Draft, Approved, Sent, Viewed, Completed (Auto), Waiting for payment, Paid, Expired, Declined → Completed, Expired, Paid, Declined), with private notes, an attachment up to 25 MB and an option to notify recipients; recorded in the audit trail.

![Figure 76. PandaDoc help: manual status change matrix. Source S29.](img/quotations-76-pd-manual-status-matrix.png)
![Figure 77. PandaDoc help: change status dialog. Source S29.](img/quotations-77-pd-change-status-dialog.png)

Analytics (Figure 81): recipient ⋮ > Recipient analytics: times viewed, total time, last view, PDF download, links clicked, and per page the share of time, time spent, views and last view. Editing a sent document clears analytics.

![Figure 81. PandaDoc help: sent-document summary page ("Sent" badge, Share via link, Edit document, Convert to template, Review data, dates) with the recipient ⋮ menu: Recipient analytics, Remind recipient, Edit personal details, Replace signer. Source S31.](img/quotations-81-pd-recipient-analytics-menu.png)

Approvals (Figures 82, 83, 105; S32, S45): a "Send to approvers" / Submit for approval step before Send; approver or approver group; ⋯ > Add condition; sources such as All Quotes total discount, a quote's grand total, section column values, margin. Operators as labelled in the UI: Equals, Not equals, "More than", "Less than" for numbers, currency and percentages; Contains, Not contains for text. Conditions for one approver join with AND or OR (Figure 82 shows AND), and only one operator type can be used across that approver's conditions. While waiting the document status is **To approve**; the approver opens it ("Document is waiting for approval") and chooses Approve or Reject with an optional comment; the result is **Approved** (moves to the next step) or **Rejected** (the sender must edit and resubmit). Account owners, Admins and Managers can approve; Members cannot. Conditional approvals are an add-on on Business and included on Enterprise.

![Figure 82. PandaDoc help: conditions panel for a conditional approver. Source S32.](img/quotations-82-pd-approval-conditions-panel.png)
![Figure 83. PandaDoc help: approver view "Document is waiting for approval". Source S32.](img/quotations-83-pd-approver-view-approve-reject.png)

### 3B.5 Recipient (client) view

No account needed. Email "Open the document" or a shared link; a yellow "Start" button jumps to the first field (Figure 78); required fields red, optional grey; "Next" moves on; comments panel on the right notifies the sender (Figure 79); signature dialog with Draw / Type / Upload tabs, "Choose font", three ink colours, a consent sentence, "Cancel" and "Accept and sign" (Figure 80); "Finish" completes; Download PDF; comments can be posted publicly ("Post public comment", Figure 79) or privately; Other actions > Forward, Decline (with reason). Payment apps show "Online payment available" (Figure 68).

![Figure 78. PandaDoc help, older recipient UI: recipient view with the Start button. Source S30.](img/quotations-78-pd-recipient-start-button.png)
![Figure 79. PandaDoc help, older recipient UI: recipient comment panel with a "Post public comment" button, so recipient comments can be public (seen by all parties) or private. Source S30.](img/quotations-79-pd-recipient-comments.png)
![Figure 80. PandaDoc help, older recipient UI: signature dialog. Source S30.](img/quotations-80-pd-recipient-signature-dialog.png)

### 3B.6 New Experience: step-based creation and send (2026)

PandaDoc's November 2026 "New Experience" (S43) replaces the single crowded editor with steps.
- A step indicator at the top ("Step 1 of 3 ▾") opens a list of all steps and lets the user jump to any of them; buttons "Skip" (optional steps) and "Next" (Figure 104). Depending on the template the steps include Pull data from integration, Add recipients (with signing order), Fill form, Set up payment, Send to approvers, Send document. The document preview stays on the left; clicking it opens the full editor (File, Edit, Insert, View, Format menus). The draft is saved at every step.
- Send to approvers step: approver list with avatars, "Email message" box, green "Send on approval" (Figure 105).
- Send document step: "Configure delivery & settings" with FROM, SEND TO, a "Share unique link" box with "Copy link", the email message (subject, message, email template, Draft with AI), and green "Send document" (Figure 106).
- After sending, the document opens to a **summary page** (Figure 81): a "Sent" badge, "Once the document is completed by all signers, you will be able to download a signed copy.", actions "Share via link", "Edit document", "Convert to template", "Review data", the Owner, Created, Folder, Sent and Expiration Date, and RECIPIENTS with a ⋮ per recipient: Recipient analytics, Remind recipient, Edit personal details, Replace signer.

![Figure 104. PandaDoc help: New Experience step indicator opened ("Step 1: Add recipients, Step 2: Fill form, Step 3: Send document") with Skip and Next. Source S43.](img/quotations-104-pd-new-experience-step-indicator.png)
![Figure 105. PandaDoc help: "Send to approvers" step with approver, email message and "Send on approval". Source S43.](img/quotations-105-pd-send-to-approvers-step.png)
![Figure 106. PandaDoc help: final "Configure delivery & settings" step with Share unique link / Copy link and Send document. Source S43.](img/quotations-106-pd-send-document-step-share-link.png)

### 3B.7 Editing after sending, versions and revisions

- A sent document is sealed. Expiration, renewal, reminders and PDF attachment settings can still change; content cannot. Actions > "Edit document" asks for confirmation (Figure 107); editing **erases all signatures and initials already filled**, moves the document back to Draft, clears analytics, and requires resending. A recipient who opens it meanwhile sees "This document is in progress" (Figure 108); after resending they get a new email with the latest version (S44).
- Version history (Business and Enterprise): opened from the cloud icon or File > Version history. A version is saved when a document is edited and closed, when it is sent, when a version is restored, when a suggestion is accepted and when redlining finishes. The right panel lists versions by date and author; "Restore version" restores one (Draft documents only) (Figure 109).
- So PandaDoc does keep a revision chain on screen, but every post-send revision resets signatures and analytics.

![Figure 107. PandaDoc help: "Edit this document?" confirmation on a sent document, older UI layout. Source S44.](img/quotations-107-pd-edit-sent-document-confirm.png)
![Figure 108. PandaDoc help: recipient view while the sender edits: "This document is in progress". Source S44.](img/quotations-108-pd-recipient-document-in-progress.png)
![Figure 109. PandaDoc help: Version history panel with dated versions and "Restore version". Source S44.](img/quotations-109-pd-version-history-restore.png)

### 3B.8 Expiration, reminders, payments, currency and numbering defaults (S46, S47)

| Setting | Default and limits |
|---|---|
| Expiration | 60 days after sending by default; changeable only on Business and Enterprise (fixed at 60 on Starter and Free eSign); maximum 3,650 days; optional warning to signers 1 day before; countdown shown in Documents when under 5 days; set per document or as a workspace default (Figure 110) |
| Auto reminders | On by default, by email every 5 days after sending; at most 10 auto reminders per recipient per document; manual reminders not limited (help text only; Figure 111 shows payment reminders, every 7 days up to 4 times, and the warn-signers option) |
| Payment reminders | 3 days before due date and on the due date (both on by default), then 7, 14, 21 and 28 days after; same pattern per installment; switchable at workspace level (Figure 111) |
| Payment step | Payment type One-time (default), Recurring, Installments; due Upon document signing (default), Net 7, Net 15, Net 30, Net 60 or a custom date; amount from the quote; payer role; gateways Stripe, PayPal, QuickBooks Payments, Square, Authorize.net, plus Pay by Bank (one-time only); Starter has Stripe only (Figure 112) |
| Currency | All products in a quote share the document currency |
| Auto-numbering | Sequence name up to 32 characters, start number up to 9 digits |

![Figure 110. PandaDoc help: Document auto-expiration panel with number of days (set to 90 in this figure; the stated default is 60) and the warn-signers toggle. Source S46.](img/quotations-110-pd-auto-expiration-panel.png)
![Figure 111. PandaDoc help: workspace Document settings with reminder and payment reminder toggles. Source S46.](img/quotations-111-pd-reminder-and-payment-reminder-settings.png)
![Figure 112. PandaDoc help: "Collect payment" step settings. Source S46.](img/quotations-112-pd-collect-payment-step.png)

### 3B.9 Manual status change matrix (transcribed from Figure 76)

| Current status | → Completed | → Expired | → Paid | → Declined |
|---|---|---|---|---|
| Draft | YES | NO | YES | YES |
| Approved | NO | NO | NO | NO |
| Sent | YES | YES | NO | YES |
| Viewed | YES | YES | NO | YES |
| Completed (Auto) | NO | NO | NO | YES |
| Waiting for payment | NO | NO | YES | YES |
| Paid | NO | NO | NO | NO |
| Expired | YES | NO | YES | YES |
| Declined | YES | NO | YES | NO |

Draft, Declined and Expired can move to Paid only if the document contains a payment extension. A manual Completed has no signature certificate. The owner must enable manual status change in Extensions (S29).

### 3B.10 Plan dependencies

What "the leader" offers by default depends on the plan.
- PandaDoc: the quote builder block, recipient analytics, inline quote, version history and changing the expiration period are Business and Enterprise; custom products in quotes are Enterprise; conditional approvals are a paid add-on on Business and included on Enterprise; Starter gets only Stripe for payments; .docx download is Starter and above (S23–S46).
- Zoho Books: approvals, progress invoicing (and its amount-based early-access variant), custom fields, validation rules, record locking, custom buttons and related lists vary by plan; the help pages show an "Available Plans" box that the text extraction did not capture, so the exact plan per feature is unverified.

---

## 4. Phone apps

### 4.1 Zoho Books (iOS and Android)

Evidence is limited to Zoho's own phone screenshots in the "Accounting on the Go" post (S19) and text (S20, S21). The App Store listing screenshots (S22) show dashboards, invoices and expenses but no quote screen.

- Dashboard (Figure 52): organisation switcher at top, Dashboard / Announcements / Help tabs, Total Receivables and Total Payables tiles with overdue counts, a "Quick Create" row of round icons (Customers, Invoice, Bill, Expense) and a "Customize" link.
- Quick Create customise sheet (Figure 53): bottom sheet "Quick Create — Select any 4 modules" with icons and "Suggested Modules" list (Items, Invoice, Estimates, Sales Order, …) and checkmarks; Save.
- Transaction form on phone (Figure 54): back arrow, title ("New Invoice"), "SAVE AS DRAFT" and ⋮ in the header; stacked full-width fields (Customer Name*, Invoice Currency, Branch, Transaction Series, number with gear). The quote form follows the same pattern per S21 (tap an estimate > Convert to Invoice > edit > save) — the quote form itself was not seen and is **unverified**.
- Quote preferences on phone (S20, text): iOS More > Settings > Module Preferences > Quotes > "Auto Conversion" toggle; Android side panel > Settings > Preference > Quotes > "Convert to Invoice".
- Templates cannot be customised in the iOS app (S21).
- Navigation pattern: iOS uses a bottom tab bar with "More"; Android uses a left side panel (S20 text). Swipe actions, pull to refresh and list filters on the phone quote list are **unverified**.

![Figure 52. Zoho Books phone app, Singapore edition (SGD): dashboard with Quick Create and Customize. Source S19.](img/quotations-52-zoho-phone-dashboard-quick-create.png)
![Figure 53. Zoho Books phone app: Quick Create sheet "Select any 4 modules" listing Estimates. Source S19.](img/quotations-53-zoho-phone-quick-create-modules-sheet.png)
![Figure 54. Zoho Books phone app, Singapore edition: New Invoice form (not a quote form) with SAVE AS DRAFT and stacked fields. Source S19.](img/quotations-54-zoho-phone-new-transaction-form.png)

### 4.2 PandaDoc (iOS and Android)

- Dashboard (Figure 89, 2021 UI): profile icon, title "Dashboard", search; "Inbox" card with unread count; "STATUSES" with a period picker ("1 week ▾") and coloured tiles: Draft (grey, count and value "7 for $22,325.42", "today: 3"), Sent (blue, count only), To approve (orange, count only), and further tiles (Viewed, Suggest edits) below.
- Notifications / Timeline (Figure 90): cards such as "<name> created this document", a document card with status dot and date, and a green "All recipients completed this document" card.
- Inbox (Figure 91): TODAY / LAST WEEK groups; rows with document name, "From: <sender>", role chip (CC, To sign, Signed) and time; unviewed rows highlighted.
- Send (Figure 92): "Send document" sheet with FROM, TO chips, "+ Add CC", subject and message.
- Also (S35 text): "+" opens Camera, Scan, Gallery, Files; Send via email or link; For approval > View document > Approve / Reject with a comment; profile: workspace switch, signature, language, PIN code, log out.

![Figure 89. PandaDoc phone app (2021 UI; dates in the screens are 2021): dashboard with Inbox and status tiles (Draft, Sent, To approve, and further tiles including Suggest edits). Source S35.](img/quotations-89-pd-phone-dashboard-statuses.png)
![Figure 90. PandaDoc phone app (2021 UI; dates in the screens are 2021): notifications timeline. Source S35.](img/quotations-90-pd-phone-notifications-timeline.png)
![Figure 91. PandaDoc phone app (2021 UI; dates in the screens are 2021): inbox with role chips. Source S35.](img/quotations-91-pd-phone-inbox.png)
![Figure 92. PandaDoc phone app (2021 UI; dates in the screens are 2021): Send document sheet. Source S35.](img/quotations-92-pd-phone-send-document.png)

What the phones drop versus desktop: Zoho's phone app cannot edit PDF templates; PandaDoc's phone app is for tracking, sending, approving and signing, and App Store reviewers note limited table editing (S36 search summary, **unverified** in the app).

### 4.3 Dark mode

Zoho Books web: only the navigation pane can be dark ("DARK PANE") plus an accent colour (Figure 51); the demo content area was light. PandaDoc: no dark mode was seen in any source (**unverified** either way). Phone app dark themes for both are **unverified**.

---

## 5. Customisation the leaders offer

| Area | Zoho Books | PandaDoc |
|---|---|---|
| Custom fields | Settings > Quotes > Fields; shown under "Additional Fields" on the form and as optional list columns (Figures 07, 13) | Custom product fields as hidden columns; document data fields and tags |
| Views | Ten default status views, custom views with criteria, columns and sharing; favourite star (Figures 02, 12) | List tabs and filter chips; folders; tags (Figure 73) |
| Statuses | Fixed lifecycle; no custom statuses | Fixed document statuses; manual change matrix (Figure 76) |
| Numbering | Transaction number series, prefix, next number, manual override (Figure 15) | Document auto-numbering (S34) |
| Templates | PDF template gallery and editor, per-quote template (Figures 38–41) | Document templates, template gallery, content library, quote designs (Figures 57, 71, 86) |
| Email | Email templates choosable on the send page (Figure 35) | Email templates (legacy saved messages) |
| Approvals | No Approval, Simple, Multi-Level, Custom (S11, text) | Approval workflow, conditional approvals on quote values (Figures 82–83) |
| Automation | Auto-convert accepted quotes; workflow rules, custom buttons, related lists, validation, record locking (S11) | Automations, smart content rules, reminders, expirations (S34) |
| Permissions | Roles in Users & Roles (S17, text) | Role table for the quote builder; column locking (Figure 64) |
| Pricing | Price lists (Figures 42–43) | Catalog, volume pricing, bundles, recurring prices |


### 5.1 Gaps raised by the independent review, ranked, and where each is now covered

| Rank | Gap | Where it is covered now | Evidence |
|---|---|---|---|
| 1 | PandaDoc New Experience step-based send flow and sent summary page | §3B.6 | Figures 104–106, 81 |
| 2 | Editing after sending erases signatures; version history | §3B.7; India note 7 corrected | Figures 107–109 |
| 3 | Zoho customer signature before Accept (Zoho Sign) | §3.4 "Customer signature before acceptance" | Figures 99–101 |
| 4 | Zoho discount preferences | §3.3 "Discount preferences" | Figure 97 (two options in demo); other options text only |
| 5 | Approval state machines (PandaDoc To approve / Approved / Rejected; Zoho Pending Approval / Approved) | §3B.4 Approvals; §3.4 Approvals | Figures 82, 83, 105, 113; Zoho approval screens text only |
| 6 | Zoho conversion preconditions (Sales Order only after acceptance; SO-converted quote not invoiced directly; unit-pricing price lists) | §3.4 Conversion details | Text only (Unevidenced list) |
| 7 | PandaDoc expiration and reminder defaults | §3B.8 | Figures 110–111; numbers from text |
| 8 | PandaDoc payment step | §3B.8 | Figure 112; options from text |
| 9 | Zoho redesigned quote details page | §3.4 "Redesigned details page" | Figure 102 (Zoho Billing) |
| 10 | GST 2.0 rates | §3.3 Tax dropdown; India note 5 | Figures 17 (demo still old groups), 103 |
| 11 | Zoho WhatsApp sending of quotes | §3.4 Send email page | Text only |
| 12 | PandaDoc statuses Rejected and Suggest edits; public vs private comments | §2, §3B.4, §3B.5 | Figures 89, 79; Rejected text only |
| 13 | Zoho "Enable Secure Public Links" lives in general Preferences | §3.4 Share Quote Link; §3.3 | Figure 98 |
| 14 | Zoho portal extras (edit and resubmit declined quote, Home tile) | §3.5 | Text only |
| 15 | Pricing and currency rules (Zoho price-list priority; PandaDoc single currency; PandaDoc auto-numbering limits) | §3.6 Price lists; §3B.8 | Text only |
| 16 | Plan gating | §3B.10 | Text only |

---

## 6. Checklist

Each item is one behaviour a tester performs in a running product and marks **Pass / Fail / Partial / Out of scope**. Every item cites at least one screenshot of the leader's real screen. Items worded for Zoho are tested against the Zoho-style transaction screens; items worded for PandaDoc against the client-facing proposal screens.


### Shell and navigation (Zoho)

- [ ] **QUO-001** Left navigation shows Sales expanded with Quotes between Customers and Retainer Invoices; the current module is a filled pill. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-002** Hovering a Sales sub-item shows a + at its right edge that opens that module's New form. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-003** The top bar search shows the placeholder "Search in Quotes ( / )" while on Quotes, and pressing / focuses it. Evidence: img/quotations-01-zoho-list-all-estimates.png, img/quotations-09-zoho-search-module-scope-menu.png
- [ ] **QUO-004** The search caret opens a module-scope list with the current module ticked and lets the user switch scope. Evidence: img/quotations-09-zoho-search-module-scope-menu.png
- [ ] **QUO-005** The scope list ends with "Advanced Search" (Alt + /) and "Search across Zoho" (Cmd + /). Evidence: img/quotations-96-zoho-search-scope-bottom.png
- [ ] **QUO-006** The top bar has a quick-create +, notifications bell, settings gear and avatar on the right. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-007** At 1024 px and 768 px the left navigation becomes an icon rail with small labels under each icon. Evidence: img/quotations-48-zoho-tablet-1024-list.png, img/quotations-50-zoho-tablet-768-list.png

### Quotes list (Zoho)

- [ ] **QUO-008** The list header shows the current view name as a dropdown, a blue "+ New" and a grey "•••" button that opens the More Actions menu. Evidence: img/quotations-01-zoho-list-all-estimates.png, img/quotations-03-zoho-list-more-actions-menu.png
- [ ] **QUO-009** Default columns are Date, Quote number, Reference number, Customer name, Status, Amount. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-010** Dates display as "18 Jul 2026" (day, short month, year). Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-011** Amounts display right-aligned with the rupee sign and two decimals ("₹922.00"). Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-012** Status displays as upper-case coloured text: Draft grey, Sent blue, Accepted green, Invoiced green, Expired grey. Evidence: img/quotations-01-zoho-list-all-estimates.png, img/quotations-08-zoho-list-bulk-selection-toolbar.png
- [ ] **QUO-013** The quote number is a link that opens the quote; an eye icon follows it. Evidence: img/quotations-01-zoho-list-all-estimates.png, img/quotations-11-zoho-client-viewed-tooltip.png
- [ ] **QUO-014** Hovering the eye icon shows "The customer has viewed this quote on <date>." Evidence: img/quotations-11-zoho-client-viewed-tooltip.png
- [ ] **QUO-015** Each list row ends with a paperclip icon column. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-016** Sortable column headers (Date, Quote number, Customer name, Amount) are underlined; Reference number and Status are not. Evidence: img/quotations-01-zoho-list-all-estimates.png
- [ ] **QUO-017** The view menu lists the default filters All, Pending Approval, Approved, Draft, Sent, Client Viewed, Accepted, Invoiced, Declined, Expired (the list scrolls inside the panel). Evidence: img/quotations-113-zoho-view-menu-top-of-list.png, img/quotations-02-zoho-view-menu-status-filters.png
- [ ] **QUO-018** The view menu has a search box at the top. Evidence: img/quotations-113-zoho-view-menu-top-of-list.png
- [ ] **QUO-019** Each view in the menu has a star icon for marking it as a favourite. Evidence: img/quotations-113-zoho-view-menu-top-of-list.png, img/quotations-02-zoho-view-menu-status-filters.png
- [ ] **QUO-020** The view menu shows a count badge per group (DEFAULT FILTERS 10, CREATED BY ME 1). Evidence: img/quotations-113-zoho-view-menu-top-of-list.png, img/quotations-02-zoho-view-menu-status-filters.png
- [ ] **QUO-021** "+ New View" at the bottom of the view menu opens the New View page. Evidence: img/quotations-02-zoho-view-menu-status-filters.png, img/quotations-12-zoho-new-custom-view-page.png
- [ ] **QUO-022** More Actions contains Sort by, Import Quotes, Export, Preferences, Manage Custom Fields, Refresh List, Reset Column Width. Evidence: img/quotations-03-zoho-list-more-actions-menu.png
- [ ] **QUO-023** Sort by offers Created Time, Last Modified Time, Date, Quote Number, Customer Name, Amount. Evidence: img/quotations-04-zoho-list-sort-by-submenu.png
- [ ] **QUO-024** Export offers Export Quotes and Export Current View. Evidence: img/quotations-05-zoho-list-export-submenu.png
- [ ] **QUO-025** The column-options icon in the table header opens Customize Columns and Wrap Text. Evidence: img/quotations-06-zoho-list-column-options-menu.png
- [ ] **QUO-026** Column options include a Wrap Text choice with its own icon. Evidence: img/quotations-06-zoho-list-column-options-menu.png
- [ ] **QUO-027** Customize Columns shows a "<n> of <total> Selected" counter. Evidence: img/quotations-07-zoho-customize-columns-dialog.png
- [ ] **QUO-028** Customize Columns has a search box above the column list. Evidence: img/quotations-07-zoho-customize-columns-dialog.png
- [ ] **QUO-029** Mandatory columns show a lock instead of a checkbox. Evidence: img/quotations-07-zoho-customize-columns-dialog.png
- [ ] **QUO-030** Each column row in Customize Columns has a drag handle. Evidence: img/quotations-07-zoho-customize-columns-dialog.png
- [ ] **QUO-031** Optional columns include Accepted Date, Declined Date, Expiry Date, Sub Total, Additional Discount, Sales person and custom fields. Evidence: img/quotations-07-zoho-customize-columns-dialog.png, img/quotations-95-zoho-customize-columns-scrolled.png
- [ ] **QUO-032** Ticking a row checkbox replaces the header with a bulk toolbar showing the selected count. Evidence: img/quotations-08-zoho-list-bulk-selection-toolbar.png
- [ ] **QUO-033** The bulk toolbar offers a PDF icon, a Print icon, Mark As Sent and Delete. Evidence: img/quotations-08-zoho-list-bulk-selection-toolbar.png
- [ ] **QUO-034** The bulk toolbar ends with an "Esc ✕" control to clear the selection. Evidence: img/quotations-08-zoho-list-bulk-selection-toolbar.png
- [ ] **QUO-035** The table header has a select-all checkbox left of Date. Evidence: img/quotations-08-zoho-list-bulk-selection-toolbar.png
- [ ] **QUO-036** The magnifier at the end of the table header opens Advanced Search. Evidence: img/quotations-01-zoho-list-all-estimates.png, img/quotations-10-zoho-advanced-search-dialog.png
- [ ] **QUO-037** Advanced Search offers Quote#, Reference#, Date Range, Item Name, Item Description, Total Range, Customer Name, Project Name, Salesperson, Tax and Address fields. Evidence: img/quotations-10-zoho-advanced-search-dialog.png
- [ ] **QUO-038** Advanced Search address filter can target Billing and Shipping, Billing, or Shipping. Evidence: img/quotations-10-zoho-advanced-search-dialog.png
- [ ] **QUO-039** Advanced Search has a Filter dropdown (default All) next to the module selector. Evidence: img/quotations-10-zoho-advanced-search-dialog.png
- [ ] **QUO-040** Clicking a quote opens a split view: compact list on the left, details on the right. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-041** Compact list rows show customer, amount, number • date, status with eye icon and paperclip. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-042** The selected row in the compact list is highlighted. Evidence: img/quotations-24-zoho-quote-detail-sent.png

### Custom views (Zoho)

- [ ] **QUO-043** New View has Name and a "Mark as Favorite" checkbox. Evidence: img/quotations-12-zoho-new-custom-view-page.png
- [ ] **QUO-044** New View criteria rows have field, comparator and value, and "+ Add Criterion" adds rows. Evidence: img/quotations-12-zoho-new-custom-view-page.png
- [ ] **QUO-045** New View shows Available Columns and Selected Columns lists under Columns Preference. Evidence: img/quotations-12-zoho-new-custom-view-page.png
- [ ] **QUO-046** New View sharing offers Only Me, Only Selected Users & Roles, Everyone. Evidence: img/quotations-12-zoho-new-custom-view-page.png
- [ ] **QUO-047** Custom views are grouped under a collapsible CREATED BY ME heading in the view menu. Evidence: img/quotations-02-zoho-view-menu-status-filters.png

### New Quote form: customer block (Zoho)

- [ ] **QUO-048** The form opens as a full page titled "New Quote" with a red ✕ to close. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-049** Customer Name is required (red label with *), searchable, with a search button beside it. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-050** Choosing a customer shows the customer's currency chip (INR) next to the field. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-051** Choosing a customer fills Billing Address and Shipping Address side by side. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-052** Each address has a pencil that edits the address for this quote. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-053** The customer's Remarks show under the addresses with a "more..." link. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-054** Billing recipient GST details show GST Treatment and GSTIN, each editable by pencil. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-055** Shipping recipient GST details show GSTIN and Business Legal Name and are editable. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-056** Place of Supply is required and is a dropdown of states. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-057** A "<Customer>'s Details >" tab opens a side panel with Outstanding Receivables and Unused Credits. Evidence: img/quotations-14-zoho-customer-details-side-panel.png
- [ ] **QUO-058** The customer side panel shows contact details including payment terms, price list, GST treatment and GSTIN. Evidence: img/quotations-14-zoho-customer-details-side-panel.png
- [ ] **QUO-059** The customer side panel has a "View in Customers module" link and Details / Activity Log tabs. Evidence: img/quotations-14-zoho-customer-details-side-panel.png

### New Quote form: document block (Zoho)

- [ ] **QUO-060** Quote# is prefilled from the active number series. Evidence: img/quotations-13-zoho-new-quote-form-full.png, img/quotations-15-zoho-quote-number-preferences-dialog.png
- [ ] **QUO-061** The gear inside Quote# opens Configure Quote Number Preferences. Evidence: img/quotations-15-zoho-quote-number-preferences-dialog.png
- [ ] **QUO-062** Quote number preferences offer auto-generate (Prefix, Next Number) or manual entry. Evidence: img/quotations-15-zoho-quote-number-preferences-dialog.png
- [ ] **QUO-063** Quote number preferences show the associated transaction series. Evidence: img/quotations-15-zoho-quote-number-preferences-dialog.png
- [ ] **QUO-064** Reference# is a free text field. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-065** Quote Date is required and defaults to today. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-066** Expiry Date is optional with the placeholder "dd MMM yyyy". Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-067** Salesperson is a dropdown that also allows adding a new salesperson. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-068** Project Name is a dropdown with search; with no projects it shows "NO RESULTS FOUND" and "+ Add New". Evidence: img/quotations-94-zoho-project-dropdown-no-results.png
- [ ] **QUO-069** A checkbox marks the quote as applicable for reverse charge. Evidence: img/quotations-13-zoho-new-quote-form-full.png

### New Quote form: item table (Zoho)

- [ ] **QUO-070** Item table columns are Item Details, Quantity, Rate, Discount, Tax, Amount. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-071** A new row starts with Quantity 1.00, Rate 0.00, Discount 0 % and Amount 0.00. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-072** Each row has a drag handle to move it up or down. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-073** Clicking Item Details opens a picker listing items with name, SKU and rate. Evidence: img/quotations-16-zoho-item-picker-dropdown.png
- [ ] **QUO-074** The item picker highlights the first match in blue. Evidence: img/quotations-16-zoho-item-picker-dropdown.png
- [ ] **QUO-075** The item picker ends with "+ Add New Item". Evidence: img/quotations-16-zoho-item-picker-dropdown.png
- [ ] **QUO-076** Typing a name with no match shows "No results found. Try a different keyword." and keeps "+ Add New Item". Evidence: img/quotations-93-zoho-item-picker-no-results.png
- [ ] **QUO-077** The Rate field accepts arithmetic (parentheses and + - / *), explained by a calculator-icon tooltip. Evidence: img/quotations-19-zoho-rate-calculator-tooltip.png
- [ ] **QUO-078** The line discount has a unit toggle between % and ₹. Evidence: img/quotations-18-zoho-discount-percent-rupee-toggle.png
- [ ] **QUO-079** The tax dropdown has a search box. Evidence: img/quotations-17-zoho-tax-dropdown-gst-groups.png
- [ ] **QUO-080** The tax dropdown groups Non-Taxable (Out of Scope, Non-GST Supply), Tax (single rates) and Tax Group (in the demo GST0, GST5, GST12, GST18, GST28; a GST 2.0 organisation keeps 0/5/18/40 active). Evidence: img/quotations-17-zoho-tax-dropdown-gst-groups.png, img/quotations-103-zoho-gst-2-0-slabs-academy.png
- [ ] **QUO-081** Non-taxable options show a one-line explanation under the name. Evidence: img/quotations-17-zoho-tax-dropdown-gst-groups.png
- [ ] **QUO-082** A focused row shows a ••• menu and a red ✕ that removes the line. Evidence: img/quotations-17-zoho-tax-dropdown-gst-groups.png, img/quotations-18-zoho-discount-percent-rupee-toggle.png
- [ ] **QUO-083** "+ Add New Row" is a split button with a caret. Evidence: img/quotations-20-zoho-add-row-new-header-menu.png
- [ ] **QUO-084** The caret beside "+ Add New Row" offers "Add New Header" to insert a section heading row. Evidence: img/quotations-20-zoho-add-row-new-header-menu.png
- [ ] **QUO-085** "+ Add Items in Bulk" opens a two-pane dialog to pick many items. Evidence: img/quotations-23-zoho-add-items-in-bulk-dialog.png
- [ ] **QUO-086** Add Items in Bulk has a search that also accepts barcode scans. Evidence: img/quotations-23-zoho-add-items-in-bulk-dialog.png
- [ ] **QUO-087** Add Items in Bulk shows Selected Items count and Total Quantity, with Add Items and Cancel. Evidence: img/quotations-23-zoho-add-items-in-bulk-dialog.png
- [ ] **QUO-088** Bulk Actions > Show All Additional Information shows an extra line under each item with Reporting Tags. Evidence: img/quotations-21-zoho-additional-info-reporting-tags.png
- [ ] **QUO-089** A "Select Price List" selector appears above the item table when price lists are enabled. Evidence: img/quotations-21-zoho-additional-info-reporting-tags.png

### New Quote form: totals, notes, footer (Zoho)

- [ ] **QUO-090** Totals show Sub Total, Shipping Charges, Adjustment and Total (₹). Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-091** Shipping Charges and Adjustment each have a ? help icon. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-092** The Adjustment label is itself editable text. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-093** Customer Notes shows the placeholder "Will be displayed on the quote". Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-094** Terms & Conditions is a large text area with a placeholder; quote preferences hold a default Terms & Conditions box. Evidence: img/quotations-13-zoho-new-quote-form-full.png, img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-095** "Attach File(s) to Quote" has an Upload File split button and states the 5 files, 10 MB each limit. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-096** Ticking "Create a retainer invoice for this quote automatically" reveals "Percentage to be collected" in %. Evidence: img/quotations-22-zoho-retainer-invoice-option.png
- [ ] **QUO-097** The retainer option prompts to set up a payment gateway. Evidence: img/quotations-22-zoho-retainer-invoice-option.png
- [ ] **QUO-098** Email Communications has "+ Add New" for adding a contact person to receive the quote. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-099** With no contact persons, Email Communications warns "No contact persons found." Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-100** The form footer holds Save as Draft (grey), Save and Send (blue) and Cancel. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-101** The footer shows the PDF template in use with a "Change" link. Evidence: img/quotations-13-zoho-new-quote-form-full.png
- [ ] **QUO-102** A note points to Settings > Sales > Quotes for adding custom fields. Evidence: img/quotations-13-zoho-new-quote-form-full.png

### Quote details page (Zoho)

- [ ] **QUO-103** The details header shows the quote number, a comments button and a ✕ that closes the details. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-104** The toolbar shows Edit, Mails, Share, PDF/Print, Convert and •••. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-105** Mails opens a menu with Send Email. Evidence: img/quotations-25-zoho-detail-mails-menu.png
- [ ] **QUO-106** PDF/Print opens a menu with PDF and Print. Evidence: img/quotations-26-zoho-detail-pdf-print-menu.png
- [ ] **QUO-107** Convert opens a menu with Convert to Invoice and Convert to Sales Order. Evidence: img/quotations-27-zoho-detail-convert-menu.png
- [ ] **QUO-108** The ••• menu on a draft shows Mark As Sent, Clone, Delete, Quote Preferences. Evidence: img/quotations-31-zoho-quote-detail-draft-whats-next.png
- [ ] **QUO-109** The ••• menu on an invoiced quote shows Create Project, Clone, Delete, Quote Preferences. Evidence: img/quotations-28-zoho-detail-more-menu.png
- [ ] **QUO-110** A draft shows a WHAT'S NEXT card with "Send Quote" and "Mark As Sent". Evidence: img/quotations-31-zoho-quote-detail-draft-whats-next.png
- [ ] **QUO-111** A sent or expired quote shows a WHAT'S NEXT card with Convert and Create Project. Evidence: img/quotations-24-zoho-quote-detail-sent.png, img/quotations-32-zoho-quote-detail-expired.png
- [ ] **QUO-112** An invoiced quote shows no WHAT'S NEXT card. Evidence: img/quotations-33-zoho-quote-detail-invoiced.png
- [ ] **QUO-113** The body has Quote Details and Activity tabs and a Details / PDF switch. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-114** Details shows the number with a coloured status badge and the Total. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-115** Details shows Quote Number, Quote Date, Creation Date, Salesperson, Expiry Date, Reference Number and PDF Template. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-116** The PDF Template row in Details has a gear icon. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-117** Customer Details shows name with avatar initial and billing and shipping addresses. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-118** The Items table shows S.No, Item (link, description, SKU), Qty with unit, Price, Amount, with an item count in the heading. Evidence: img/quotations-24-zoho-quote-detail-sent.png
- [ ] **QUO-119** The PDF switch shows the rendered quote with a status ribbon in the corner. Evidence: img/quotations-34-zoho-quote-pdf-view.png
- [ ] **QUO-120** The PDF view says to switch to the Details view for information not on the PDF. Evidence: img/quotations-34-zoho-quote-pdf-view.png
- [ ] **QUO-121** The Comments button opens a right panel with a B/I/U editor, Add Comment and ALL COMMENTS. Evidence: img/quotations-30-zoho-comments-history-panel.png
- [ ] **QUO-122** With no comments the panel shows "No comments yet." Evidence: img/quotations-30-zoho-comments-history-panel.png
- [ ] **QUO-123** Share opens "Share Quote Link" with Visibility, Link Expiration Date, Generate Link and Disable All Active Links. Evidence: img/quotations-29-zoho-share-quote-link-dialog.png
- [ ] **QUO-124** The Share dialog states the link expires by default 90 days from the quote expiry date (help says 90 days from generation; the live dialog is treated as current). Evidence: img/quotations-29-zoho-share-quote-link-dialog.png
- [ ] **QUO-125** Send Email opens an email page with Template, From, Send To, Cc, Bcc, Subject, body and Attach Quote PDF. Evidence: img/quotations-35-zoho-send-quote-email-page.png
- [ ] **QUO-126** Recipients on the email page show as chips with initials. Evidence: img/quotations-35-zoho-send-quote-email-page.png
- [ ] **QUO-127** Create Project on a quote opens the New Project page (Project Name, Code, Customer, Billing Method, Users, Project Tasks). Evidence: img/quotations-36-zoho-create-project-from-quote.png

### Customer acceptance (Zoho)

- [ ] **QUO-128** The public link shows total, quote number, date, status and Accept / Decline buttons. Evidence: img/quotations-44-zoho-public-link-accept-decline-help.png
- [ ] **QUO-129** "View Quote" on the public link asks the customer to verify their email before showing the full quote. Evidence: img/quotations-45-zoho-public-link-verify-identity-help.png
- [ ] **QUO-130** The portal lists the customer's quotes with a "Show: All Quotes" filter and a Status column. Evidence: img/quotations-46-zoho-portal-quotes-list-help.png
- [ ] **QUO-131** The portal quote page has Accept, Decline, download and a comment box. Evidence: img/quotations-47-zoho-portal-quote-accept-gst-pdf-help.png
- [ ] **QUO-132** The GST quote PDF shows Place of Supply, HSN/SAC, CGST and SGST rate and amount columns. Evidence: img/quotations-47-zoho-portal-quote-accept-gst-pdf-help.png
- [ ] **QUO-133** The GST quote PDF prints the total in words in Indian Rupees and amounts in lakh grouping. Evidence: img/quotations-47-zoho-portal-quote-accept-gst-pdf-help.png

### Quote settings (Zoho)

- [ ] **QUO-134** Quote settings have tabs Preferences, Fields, Buttons, Related Lists. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-135** "Allow editing of accepted quotes" can be turned on. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-136** "Allow customers to accept or decline the quotes via platforms like Whatsapp, and public link" can be turned on. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-137** Auto-conversion offers: don't convert, convert to draft invoice, convert and email the invoice. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-138** "Hide zero-value line items" hides zero lines from the PDF and portal but not from the edit form. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-139** The user picks which fields (Customer Notes, Terms & Conditions, Address) carry over on conversion. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-140** Default Terms & Conditions and Customer Notes are set in quote preferences. Evidence: img/quotations-37-zoho-quote-preferences-settings.png
- [ ] **QUO-141** Quote templates list marks the DEFAULT template and offers Edit and "+ New". Evidence: img/quotations-38-zoho-quote-pdf-templates-list.png
- [ ] **QUO-142** New Template opens a gallery with category tabs and counts (Standard, Spreadsheet, Premium, Universal). Evidence: img/quotations-39-zoho-template-gallery.png
- [ ] **QUO-143** Choosing "Use This" on a gallery template opens a confirm with Use This and Cancel. Evidence: img/quotations-39-zoho-template-gallery.png
- [ ] **QUO-144** The template editor has General, Header & Footer, Transaction Details, Table, Total, Other Details sections. Evidence: img/quotations-41-zoho-pdf-template-table-props-help.png
- [ ] **QUO-145** Table properties set border, header font size and colours, and row colours. Evidence: img/quotations-41-zoho-pdf-template-table-props-help.png
- [ ] **QUO-146** A price list can mark up or mark down all rates by a percentage, or set per-item rates, with rounding. Evidence: img/quotations-42-zoho-new-price-list-help.png
- [ ] **QUO-147** Branding offers a Dark pane / Light pane choice and an accent colour. Evidence: img/quotations-51-zoho-branding-appearance-dark-pane.png

### Quote builder editor (PandaDoc)

- [ ] **QUO-148** A quote builder block is inserted from Insert > Quote builder. Evidence: img/quotations-55-pd-insert-menu-quote-builder.png
- [ ] **QUO-149** Selecting the block shows a floating toolbar with Full screen. Evidence: img/quotations-56-pd-quote-block-full-screen-button.png
- [ ] **QUO-150** Template gallery offers ready quote templates. Evidence: img/quotations-57-pd-template-gallery-quotes.png
- [ ] **QUO-151** "+ From catalog" opens a catalog picker with search and categories; selected items are added together. Evidence: img/quotations-58-pd-catalog-picker.png
- [ ] **QUO-152** The editor has Build and Design tabs, undo, redo, settings gear, Discard and Save. Evidence: img/quotations-59-pd-quote-editor-sections-grand-total.png
- [ ] **QUO-153** Each section has its own name and Section total. Evidence: img/quotations-59-pd-quote-editor-sections-grand-total.png, img/quotations-61-pd-item-menu-recipient-view-settings.png
- [ ] **QUO-154** A quote can hold several sections (for example Products and Subscriptions), with "+ Section" below the last one. Evidence: img/quotations-61-pd-item-menu-recipient-view-settings.png, img/quotations-59-pd-quote-editor-sections-grand-total.png
- [ ] **QUO-155** "+ Product" adds a free line; "+ From catalog" adds catalog lines. Evidence: img/quotations-59-pd-quote-editor-sections-grand-total.png
- [ ] **QUO-156** Bundle rows expand to show child products with a Hide products toggle. Evidence: img/quotations-59-pd-quote-editor-sections-grand-total.png
- [ ] **QUO-157** Line items can be dragged to a new position with a drop indicator. Evidence: img/quotations-60-pd-drag-reorder-line-item.png
- [ ] **QUO-158** The row ⋮ menu has Edit quantity, Optional item, Pre-select item for recipient and Remove item. Evidence: img/quotations-61-pd-item-menu-recipient-view-settings.png
- [ ] **QUO-159** Optional lines show OPTIONAL and PRE-SELECTED tags. Evidence: img/quotations-61-pd-item-menu-recipient-view-settings.png
- [ ] **QUO-160** Editable quantity shows as a − / + stepper. Evidence: img/quotations-61-pd-item-menu-recipient-view-settings.png
- [ ] **QUO-161** Add column offers Discount, Fee, Tax, Multiplier, Text, Number, Currency, Contract term, Savings, Price per item, Overall total. Evidence: img/quotations-62-pd-add-column-menu.png
- [ ] **QUO-162** Hidden SKU and Cost columns can be shown from Add column (SHOW HIDDEN). Evidence: img/quotations-62-pd-add-column-menu.png
- [ ] **QUO-163** A column header menu has a Show for recipient toggle. Evidence: img/quotations-63-pd-column-header-show-for-recipient.png
- [ ] **QUO-164** A column header menu has a Lock column toggle. Evidence: img/quotations-64-pd-lock-column.png
- [ ] **QUO-165** Section footers add Discount, Fee, Tax, Total quantity and subtotal lines from a + menu. Evidence: img/quotations-65-pd-section-footer-add-line.png
- [ ] **QUO-166** A footer discount line's ⋮ menu has DISPLAY toggles "Before discount" and "After discount", a Number format choice and Remove line. Evidence: img/quotations-66-pd-footer-before-after-subtotal.png
- [ ] **QUO-167** The Grand Total card has + Discount, + Fee, + Tax, + More and Show amount saved. Evidence: img/quotations-59-pd-quote-editor-sections-grand-total.png
- [ ] **QUO-168** Recurring products take a contract term; the recipient sees Initial payment and Total contract value. Evidence: img/quotations-67-pd-recurring-contract-term.png, img/quotations-68-pd-recipient-view-initial-payment-tcv.png
- [ ] **QUO-169** A section's recipient options are Customized, Single-item or Multiple-item selection. Evidence: img/quotations-69-pd-section-recipient-options-dropdown.png
- [ ] **QUO-170** Optional sections show a checkbox to the recipient. Evidence: img/quotations-70-pd-optional-sections-recipient-view.png
- [ ] **QUO-171** Design offers product layout choices shown as thumbnails. Evidence: img/quotations-71-pd-product-layout-options.png
- [ ] **QUO-172** Inline quote rows show a drag handle on hover. Evidence: img/quotations-72-pd-inline-quote-row-drag.png

### Documents, statuses and approvals (PandaDoc)

- [ ] **QUO-173** The documents list has tabs Recent, All documents, Created by me, Archived, Upcoming renewals, Expiring soon, Shared with me. Evidence: img/quotations-73-pd-documents-list-filters.png
- [ ] **QUO-174** Filters reveal chips Date, Status, Owner, Recipients, Tags, Amount, Currency, Company. Evidence: img/quotations-73-pd-documents-list-filters.png
- [ ] **QUO-175** Each document row shows a status chip and the amount. Evidence: img/quotations-73-pd-documents-list-filters.png
- [ ] **QUO-176** The row ⋮ menu includes Rename, Make a copy, Move, Add tags, Download, Archive, Change status, Document details. Evidence: img/quotations-74-pd-document-row-menu.png
- [ ] **QUO-177** Selecting several documents shows bulk actions. Evidence: img/quotations-75-pd-documents-bulk-actions.png
- [ ] **QUO-178** Manual status changes follow a fixed from/to matrix. Evidence: img/quotations-76-pd-manual-status-matrix.png
- [ ] **QUO-179** The change-status dialog takes private notes, an attachment and a notify-recipients option. Evidence: img/quotations-77-pd-change-status-dialog.png
- [ ] **QUO-180** On a sent document, the recipient ⋮ menu offers Recipient analytics, Remind recipient, Edit personal details and Replace signer. Evidence: img/quotations-81-pd-recipient-analytics-menu.png
- [ ] **QUO-181** An approver can be given several conditions on quote values joined by AND, using the UI operator labels such as "More than". Evidence: img/quotations-82-pd-approval-conditions-panel.png
- [ ] **QUO-182** The approver sees "Document is waiting for approval" with Approve and Reject. Evidence: img/quotations-83-pd-approver-view-approve-reject.png
- [ ] **QUO-183** Blocks are inserted from the + handle on the page. Evidence: img/quotations-84-pd-insert-content-blocks.png
- [ ] **QUO-184** A Variables panel lists tokens that fill from recipient and sender data. Evidence: img/quotations-85-pd-variables-panel.png
- [ ] **QUO-185** View > Content library opens a right panel with Recent and Featured tabs, search and item thumbnails. Evidence: img/quotations-86-pd-content-library-insert.png
- [ ] **QUO-186** Recipients are added with roles; signing order is turned on with a toggle and set by dragging. Evidence: img/quotations-87-pd-add-recipients.png, img/quotations-88-pd-signing-order-toggle.png

### Recipient (client) view (PandaDoc)

- [ ] **QUO-187** The recipient view has a Start button that jumps to the first field. Evidence: img/quotations-78-pd-recipient-start-button.png
- [ ] **QUO-188** The recipient can leave comments in a right panel. Evidence: img/quotations-79-pd-recipient-comments.png
- [ ] **QUO-189** The signature dialog offers Draw, Type and Upload with Accept and sign. Evidence: img/quotations-80-pd-recipient-signature-dialog.png
- [ ] **QUO-190** A document with a payment shows "Online payment available" to the recipient. Evidence: img/quotations-68-pd-recipient-view-initial-payment-tcv.png

### Additions after review: Zoho

- [ ] **QUO-191** Settings > General asks "Do you give discounts?" with I don't give discounts / At Line Item Level. Evidence: img/quotations-97-zoho-general-prefs-discounts.png
- [ ] **QUO-192** Settings > General lists Adjustments as an additional charge that can be switched on. Evidence: img/quotations-97-zoho-general-prefs-discounts.png
- [ ] **QUO-193** Settings > General has a Secure Public Links option requiring identity verification by registered email or mobile before public-link PDFs can be viewed. Evidence: img/quotations-98-zoho-general-prefs-secure-public-links.png
- [ ] **QUO-194** Zoho Sign configuration has a QUOTES group with User Signature and Customer Signature checkboxes. Evidence: img/quotations-99-zoho-sign-configure-quotes-help.png
- [ ] **QUO-195** A quote set for user signature shows a "Sign the quote" banner on its details page. Evidence: img/quotations-101-zoho-sign-the-quote-banner-help.png
- [ ] **QUO-196** Customer acceptance with signature opens "Accept through Signature" with Draw Sign, Type Sign and Upload Image tabs. Evidence: img/quotations-100-zoho-sign-accept-through-signature-help.png
- [ ] **QUO-197** The signature dialog has a Sign Color choice and "Sign and Accept" / "Cancel". Evidence: img/quotations-100-zoho-sign-accept-through-signature-help.png
- [ ] **QUO-198** The redesigned quote details page shows transaction, customer and item details in a Details view. Evidence: img/quotations-102-zoho-redesigned-quote-details-community.png
- [ ] **QUO-199** The tax dropdown lists GST groups by rate (the demo organisation still shows GST0 to GST28; GST 2.0 slabs 5/18/40 come from Zoho Academy's illustration, figure 103, and are not yet seen on a product screen). Evidence: img/quotations-17-zoho-tax-dropdown-gst-groups.png
- [ ] **QUO-200** The view menu groups are collapsible (CREATED BY ME has a chevron). Evidence: img/quotations-02-zoho-view-menu-status-filters.png

### Additions after review: PandaDoc

- [ ] **QUO-201** A step indicator ("Step 1 of 3 ▾") opens the list of steps and allows jumping between them. Evidence: img/quotations-104-pd-new-experience-step-indicator.png
- [ ] **QUO-202** Optional steps have a Skip button next to Next. Evidence: img/quotations-104-pd-new-experience-step-indicator.png
- [ ] **QUO-203** The Send to approvers step lists the approver and an email message, with "Send on approval". Evidence: img/quotations-105-pd-send-to-approvers-step.png
- [ ] **QUO-204** The final send step offers "Share unique link" with Copy link and "Send document". Evidence: img/quotations-106-pd-send-document-step-share-link.png
- [ ] **QUO-205** The final send step shows FROM and SEND TO with role labels. Evidence: img/quotations-106-pd-send-document-step-share-link.png
- [ ] **QUO-206** A sent document opens to a summary with Share via link, Edit document, Convert to template and Review data. Evidence: img/quotations-81-pd-recipient-analytics-menu.png
- [ ] **QUO-207** The sent summary shows Owner, Created, Folder, Sent and Expiration Date. Evidence: img/quotations-81-pd-recipient-analytics-menu.png
- [ ] **QUO-208** Editing a sent document asks for confirmation first. Evidence: img/quotations-107-pd-edit-sent-document-confirm.png
- [ ] **QUO-209** A recipient opening a document under edit sees "This document is in progress". Evidence: img/quotations-108-pd-recipient-document-in-progress.png
- [ ] **QUO-210** Version history lists versions by date and author with "Restore version". Evidence: img/quotations-109-pd-version-history-restore.png
- [ ] **QUO-211** The auto-expiration panel sets a number of days and a warn-signers toggle. Evidence: img/quotations-110-pd-auto-expiration-panel.png
- [ ] **QUO-212** Workspace document settings include payment reminders (every 7 days, up to 4 times) and a warn-signers option; auto reminders are text only. Evidence: img/quotations-111-pd-reminder-and-payment-reminder-settings.png
- [ ] **QUO-213** The Collect payment step configures the payment for the document. Evidence: img/quotations-112-pd-collect-payment-step.png
- [ ] **QUO-214** Manual status change follows the transcribed matrix (for example Sent can go to Completed, Expired or Declined but not Paid). Evidence: img/quotations-76-pd-manual-status-matrix.png
- [ ] **QUO-215** A Paid or Approved document cannot be manually moved to any other status. Evidence: img/quotations-76-pd-manual-status-matrix.png
- [ ] **QUO-216** Recipient comments can be posted publicly with "Post public comment". Evidence: img/quotations-79-pd-recipient-comments.png
- [ ] **QUO-217** The phone dashboard shows a To approve tile. Evidence: img/quotations-89-pd-phone-dashboard-statuses.png

### Phone apps

- [ ] **QUO-218** Zoho phone dashboard shows receivables and payables tiles and a Quick Create row. Evidence: img/quotations-52-zoho-phone-dashboard-quick-create.png
- [ ] **QUO-219** Zoho Quick Create can be customised by picking any 4 modules, including Estimates. Evidence: img/quotations-53-zoho-phone-quick-create-modules-sheet.png
- [ ] **QUO-220** Zoho phone forms stack fields full width with SAVE AS DRAFT in the header. Evidence: img/quotations-54-zoho-phone-new-transaction-form.png
- [ ] **QUO-221** PandaDoc phone dashboard shows Inbox with unread count and status tiles for a chosen period (Draft with count and value). Evidence: img/quotations-89-pd-phone-dashboard-statuses.png
- [ ] **QUO-222** PandaDoc phone timeline shows document events with status dots. Evidence: img/quotations-90-pd-phone-notifications-timeline.png
- [ ] **QUO-223** PandaDoc phone inbox groups by Today / Last week and shows role chips (CC, To sign, Signed). Evidence: img/quotations-91-pd-phone-inbox.png
- [ ] **QUO-224** PandaDoc phone Send document shows From, To chips and + Add CC. Evidence: img/quotations-92-pd-phone-send-document.png

### Tablet (Zoho web)

- [ ] **QUO-225** At 1024 px opening a quote shows details full width without the split list. Evidence: img/quotations-49-zoho-tablet-1024-detail.png
- [ ] **QUO-226** At 768 px the list keeps all columns and is cut off at the right edge rather than dropping columns. Evidence: img/quotations-50-zoho-tablet-768-list.png
- [ ] **QUO-227** At 1024 px the list keeps the same columns and header actions as desktop. Evidence: img/quotations-48-zoho-tablet-1024-list.png

### Unevidenced (needs a signed-in check)

These behaviours are documented in help text or seen only partly, but no screenshot of the real screen proves them. They are not counted in the checklist.

- U-01 Zoho Create Project prefilling the customer and the quote's services as tasks (help S10; demo form stays empty, Figure 36).
- U-02 Zoho "Viewed" link and eye icon reflecting real customer views (randomised in the demo; only the tooltip, Figure 11, is evidence).
- U-03 Zoho paperclip icon reflecting actual attachments (shown on every demo row).
- U-04 Zoho / focusing search; switching search scope; view-menu search filtering; column search filtering; live counter update; drag-reordering columns; moving columns between Available and Selected.
- U-05 Zoho Adjustment negative value reducing the total.
- U-06 Zoho Template Language choice in the template gallery confirm (present in the page but hidden in the capture).
- U-07 Zoho Convert to Sales Order available only after the quote is accepted or marked accepted (help convert-to-so.html).
- U-08 Zoho: with progress invoicing on, a quote already converted to a sales order cannot be invoiced directly; price lists must use unit pricing (help S13).
- U-09 Zoho Sign: accepted signed quotes cannot be edited (help, via reviewer).
- U-10 Zoho multi-level approval up to 10 levels; Submitted by / Approved by / View Approval Details (S17, S40).
- U-11 Zoho discount options beyond the demo: transaction level, both levels, tax-inclusive line discount, before/after-tax transaction discount, multi-level discount, Profit Margin column.
- U-12 Zoho WhatsApp sending of quotes with Meta-approved templates and credits (S42); quote details by SMS (S39).
- U-13 Zoho price-list priority customer > location > default and per-line price list (S16).
- U-14 Zoho portal: edit and resubmit a declined quote; Home tile counting quotes to act on; comments shown only when marked Display in portal (S14).
- U-15 Zoho Prevent Changes to Invoiced Quotes permission (S39).
- U-16 PandaDoc approval statuses To approve / Approved / Rejected, resubmission after rejection, Members cannot approve (S45).
- U-17 PandaDoc OR joins and Not contains operator; one operator type per approver (S32).
- U-18 PandaDoc Lock column restricting Members from editing, hiding, removing or renaming (S23).
- U-19 PandaDoc dragging line items across sections; total updating when optional sections are ticked; layouts differing per section.
- U-20 PandaDoc expiration defaults (60 days, 3,650 max, Starter fixed) and reminder defaults (every 5 days, 10 max), payment reminder schedule (3 before, due day, 7/14/21/28 after), payment step options (S46).
- U-21 PandaDoc editing a sent document erases signatures, returns to Draft and clears analytics (S44, text).
- U-22 PandaDoc single document currency and auto-numbering limits (S47).
- U-23 PandaDoc plan gating (§3B.10).
- U-24 PandaDoc recipient needs no account (S30 text).
- U-25 Zoho choosing an item from the picker fills the row's description, rate and default tax.
- U-26 Zoho row amount and totals recalculating live as quantity, rate, discount or tax change.
- U-27 Zoho star in the view menu making that view the default on opening Quotes; clicking a sortable header to sort.
- U-28 Zoho transaction-level discount line in totals and the setting for discount at line or transaction level (help S9 mentions discounts; not enabled in demo).
- U-29 Zoho TDS / TCS radio and tax picker in totals (not enabled in demo).
- U-30 Zoho progress invoice popup with four options, % / currency toggle, Partially Invoiced status, Show PDF View toggle, Progress Invoice Summary report (help S13, text only).
- U-31 Zoho quote approvals: Pending Approval / Approved flow, Submit for Approval, approve button, multi-level and custom approvals (help S11, S17, text only; Pending Approval and Approved views do exist, Figure 02).
- U-32 Zoho Bulk Update dialog (help S10).
- U-33 Zoho Export Quotes dialog fields (status, template, decimal format, CSV/XLS/XLSX, PII, password) (help S10).
- U-34 Zoho Import Quotes three-step import (Configure, Map Fields, Preview) (help S9).
- U-35 Zoho Mark as Accepted / Mark as Declined result (status badge change) and Delete confirmation "OK" dialog.
- U-36 Zoho Clone opening a prefilled New Quote.
- U-37 Zoho Convert to Invoice and Convert to Sales Order resulting forms and the quote then showing Invoiced.
- U-38 Zoho Create Retainer Invoice from an accepted quote.
- U-39 Zoho Activity tab with real history entries (demo shows "No history found.").
- U-40 Zoho resizing list columns by dragging borders, with Save.
- U-41 Zoho list empty state copy and loading skeleton.
- U-42 Zoho inline validation messages on Save with missing required fields.
- U-43 Zoho customer notification when a customer views, accepts or declines (help S14).
- U-44 Zoho Share link Private and Secure option and Copy Link after generating.
- U-45 Zoho phone quote list, quote form, convert-to-invoice flow, swipe actions, filters (S20, S21 text only).
- U-46 Zoho Books keyboard shortcuts beyond / for search (help S17 lists app-wide shortcuts; quote-specific ones not confirmed).
- U-47 PandaDoc inline quote keyboard shortcuts (Enter, Tab, Shift+Tab, Escape, arrows, Ctrl/Cmd+C/X/V/D/Z, paste TSV) (S26 text).
- U-48 PandaDoc custom products toggles and expand-to-edit dialog (S27 text).
- U-49 PandaDoc dropdown columns (S23 text).
- U-50 PandaDoc auto reminders, auto expiration and the recipient decline flow with reason (S30, S34 text).
- U-51 PandaDoc payment collection, installments and Waiting for payment / Paid statuses beyond the status matrix (S34 text).
- U-52 PandaDoc document auto-numbering (S34 text).
- U-53 PandaDoc phone approve/reject flow and profile settings (S35 text).
- U-54 Dark mode of the content area in either product.

---

## 7. India / interior and architecture firm notes (adaptation, not leader behaviour)

These notes say where the leaders' behaviour may need adapting for Indian interior and architecture firms. They are not descriptions of Zoho or PandaDoc. **Every sentence that says what ArchCRM should do is a proposal for the decisions document, not a fact about the leaders**; such sentences are marked "Proposal:".

0. **Proposal: both halves.** An Indian interior or architecture firm needs both halves: Zoho's GST-correct transaction and conversion chain, and PandaDoc's client-facing proposal with rooms as sections, optional items and e-acceptance. (Moved here from section 2.)

1. **Rooms and areas as sections.** Zoho offers only header rows inside one flat table (Figure 20); PandaDoc offers real sections with their own totals and optional sections the client can tick (Figures 59, 70). Interior quotes are read room by room (Living, Master Bedroom, Kitchen, Kids' Room, Puja, Balconies) and work package by package (civil, false ceiling, electrical, painting, modular kitchen, wardrobes, loose furniture). Proposal: use the PandaDoc model (named sections, section totals, optional sections) with Zoho's GST discipline inside each section.
2. **Units and per sq ft rates.** Lines are priced per sq ft, running ft (rft), sq m, nos, set, lump sum (LS) and point (electrical points). Proposal: give the quantity column a unit chooser and, for area items, an optional L × B (× H) calculator; Zoho's rate field already accepts arithmetic (Figure 19), which firms use for "12×10" style entries. Show unit next to quantity as Zoho does in details (Figure 24).
3. **Quality tiers.** Firms present Economy / Standard / Premium (or Good / Better / Best) for the same room. Proposal: follow PandaDoc's Single-section selection (Figures 69, 70): three alternative sections, client picks one, total updates. Zoho has no equivalent.
4. **Brands and specifications per material.** Lines name the brand and grade: UltraTech or ACC cement, Asian Paints Royale or Apcolite, Century Ply or Greenply BWP 710, Hettich or Hafele hardware, Kajaria or Somany tiles, Jaquar or Hindware sanitaryware, Havells or Polycab wiring, Saint-Gobain glass. Proposal: treat brand, model/grade and finish as structured columns that can be hidden from the client (PandaDoc's Show for recipient, Figure 63) and offer a brand dropdown (PandaDoc dropdown columns) so substitutions are tracked.
5. **GST (GST 2.0).** From 22 September 2025 GST has three main slabs: 5% (merit), 18% (standard) and 40% (a narrow set of luxury and sin goods), plus 0% (S41, Figure 103). Most goods and services moved to 5% or 18%; the 12% and 28% slabs were largely removed, and **cement moved from 28% to 18%**, which matters for civil and interior quotes. Special rates 0.25% (rough precious stones) and 3% (gold, silver, jewellery) remain, and some items keep legacy 12%/28% treatment only where notified. Zoho Books shipped a rate-update banner and scheduled rate change for GST 2.0; its demo organisation still shows GST12 and GST28 groups (Figure 17). **ArchCRM firm decision (owner): the firm default tax list is 0 / 5 / 18 / 40%, with 0.25 / 3 / 12 / 28% available as optional rates.** Keep Zoho's model otherwise: place of supply decides CGST+SGST versus IGST; GSTIN and GST treatment on the customer; HSN for goods and SAC for services per line (Figure 47). Interior fit-out as a works contract (SAC 9954) and design/architecture fees (SAC 9983) are generally at 18%; furniture and materials follow their own HSN rates under GST 2.0. Proposal: keep tax per line because supply-only and supply-and-installation lines can carry different rates in one quote. Show the amount in words and Indian grouping (₹1,06,200.00) as Zoho does (Figure 47). Reverse charge applies only to notified B2B cases (Figure 13 checkbox).
6. **Payment milestones.** Indian fit-out quotes carry a payment schedule, for example 10% booking, 40% on site start / material order, 30% on carcass or civil completion, 15% on installation, 5% on handover. Zoho's progress invoicing (custom amount or percentage, Partially Invoiced, remaining balance; S13) and the "Percentage to be collected" retainer on acceptance (Figure 22) are the leader mechanisms; PandaDoc's payment step offers installments with due dates (§3B.8). Proposal: print the schedule on the quote and let it drive the later invoices.
7. **Revisions.** Firms send Rev A, Rev B, Rev C of the same quote after site measurement and client changes. What the leaders do: Zoho has no revision chain; an accepted quote is locked unless "Allow editing of accepted quotes" is on, and edits overwrite the same quote (Activity records history); a new revision is usually a Clone with a new number. PandaDoc keeps a version history with dated versions and "Restore version" (Business/Enterprise, Figure 109), but editing a sent document erases all collected signatures, returns it to Draft and clears analytics (Figures 107–108, §3B.7). Proposal: keep one quote number with a revision suffix, previous revisions read-only and comparable, only the latest revision acceptable, and acceptance/signature tied to a specific revision so a later revision never silently inherits an earlier acceptance.
8. **WhatsApp first.** Zoho already words its public-link preference as accept or decline "via platforms like Whatsapp, and public link" (Figure 37). Proposal: the share flow should produce a short link and a WhatsApp message with the total and expiry, and the client page must work well on a phone with Accept / Decline and comments (Figures 44–47, 78–80).
9. **INR formatting and names.** Lakh/crore grouping everywhere (list amounts, totals, PDF), ₹ symbol, dates as "20 Dec 2026". Proposal: Hindi and regional names must fit in customer and site fields; addresses need site address separate from billing (Zoho's billing/shipping pair maps to billing/site).
10. **Site-based work.** Proposal: the quote header needs a site/project link (Zoho's Project Name, Figure 13), site address, carpet/built-up area and floor; site measurement photos as attachments (Zoho's 5 × 10 MB limit, Figure 13).
11. **Phone-first staff.** Designers create and send quotes from site on a phone. Zoho's phone app puts Estimates in Quick Create (Figure 53); PandaDoc's phone app tracks statuses (Figure 89). Proposal: a phone quote editor must handle sections, units and brands without a wide table: one card per line, section accordions, sticky total.

---

## 8. Open questions and unverified items

1. The demo shows list columns and view names in the old "Estimate" wording (ESTIMATE NUMBER, All Estimates) while the module is "Quotes". Help S10 says organisations created after 31 March 2023 use "Quotes" and older ones can rename; What's New (S39) lists the Estimates-to-Quotes migration (the reviewer dates it 17 June 2024). The checklist uses "Quote" wording.
2. The demo's Quote preferences page has no Approvals or Progress Invoice options, although the help (S11, S13) documents them. Likely plan-dependent; needs a signed-in check on a Professional or higher plan.
3. Attachment limit: the live form says 5 files of 10 MB; help S10 says 10 files of 10 MB. Treat the live form as current.
4. Zoho subtotal rows inside the item table are "supported only in the Global, Canada, and US editions" (help S9); the India edition has header rows only.
5. The empty-state copy of the Zoho quotes list, the loading skeleton, and the error copy for missing required fields were not observed.
6. Zoho phone app quote screens (list, form, details, swipe actions) were not observed; only Quick Create and a phone transaction form were.
7. PandaDoc was not clicked live (no public demo). All PandaDoc evidence is from help-centre figures, some of which show older UI alongside the "new experience". Where an article had both, the new-experience article was used.
8. PandaDoc's pricing table (classic) is being replaced by the quote builder at no cost (S27 list); this file follows the quote builder.
9. Dark mode: Zoho offers only a dark navigation pane in web; no evidence either way for PandaDoc or the phone apps.
10. The demo randomises sample data on every load, so customer names, amounts and statuses differ between figures of the same screen. That is not product behaviour.
11. The demo's PDF preview is a placeholder ("SAMPLE"), so the real default Zoho quote PDF layout is evidenced only by the portal figure (Figure 47).
12. Share-link default expiry: the live dialog says 90 days from the quote expiry date; help says 90 days from link generation. The live dialog is treated as current.
13. The demo organisation's tax groups (GST12, GST28) predate GST 2.0; a current Indian organisation's tax list was not seen.
14. Zoho Sign figures (99–101) come from the global-edition help page; the India edition was not checked separately.
15. Figure 102 shows the redesigned quote page in Zoho Billing; the same redesign is announced for Zoho Finance apps including Books, but the Books version was not seen.
16. PandaDoc phone screens (89–92) are 2021 UI; the current app was not seen.
