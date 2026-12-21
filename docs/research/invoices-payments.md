# Invoices and payments received: research on the leader

**Prepared:** 20 December 2026. **Module slug:** `invoices-payments`. **Checklist ID prefix:** `INV`.

**Leader:** Zoho Books, India edition (zoho.com/in/books). Zoho Invoice shares the same sales screens but has no IRP e-invoicing, so Zoho Books is the benchmark.

**Scope.** This file covers the screens a firm uses to bill a client and collect money. Those are: the Invoices list and invoice page, the New Invoice form, sending, sharing and printing, recording payments (offline, by card and TDS-only), write-off, void, clone and delete, retainer (advance) invoices, progress invoices raised from a quote, recurring invoices, payment reminders, online payment gateways and payment links, the Payments Received list and its forms (invoice payment, customer advance and refund), credit notes as far as they touch invoices, GST e-invoicing (IRN and QR), the customer portal and public invoice link, customer statements, the receivables reports (aging, payments received, time to get paid), WhatsApp sending, and the Android and iOS apps. Quotes themselves, items, bills and banking belong to other modules and are mentioned only where they feed invoices. The file describes Zoho's real product. It does not describe or design ArchCRM.

**Older-UI figures.** These help figures show the pre-2024 interface (red primary buttons, "Rs." or $ amounts, "Mails" or icon toolbars) and are kept only where no current screen exists or for a detail the demo hides. Read the controls they show as older layout, not current: 05, 07, 14–18, 23, 24, 26, 28, 35–37, 39, 41, 43, 45, 47, 48, 50, 52, 53, 58, 59, 60, 67, 69, 71–73, 75, 80, 81. Non-India images: 58 (Albanian organisation), 63 and 64 (US App Store, USD), 70 (USD, 2Checkout), 120, 121, 122 and 127 (US/USD organisations); use them for layout only.

**How to read the evidence.** Figures 82–117 and 128–132 are screenshots of Zoho's public live demo of the current Zoho Books web app (sample data, no sign-in), taken on 20 December 2026 with headless Chromium. While capturing, every non-GET request to Zoho was blocked, and no Save, Send, Record or Generate button was pressed. The demo's sample data is random on each load, so amounts and names differ between figures. Its invoice PDF preview is a "SAMPLE" placeholder, so PDF-content items still rely on help figures. Figures 01–81 and 118–127 are element screenshots of figures on Zoho's own help pages, or of store-listing images on the App Store or Google Play. Help figures that the live demo superseded (old 06, 12, 13, 20, 21, 33, 34, 38, 40, 42, 44, 46) were deleted, and their references were moved to live figures. Help-centre figures come from different years, so some show the older red-button interface and some show the current blue interface. Where the two differ, the text says which is which, and the current one is the target. Nothing was signed into. No trial was started.

---

## 1. Sources checked

All of these were opened on 20 December 2026 with headless Chromium or WebFetch.

| # | URL | What it confirmed |
|---|---|---|
| S1 | https://www.zoho.com/in/books/help/invoice/ | Create-invoice field list in order, invoice types (regular, recurring, retainer), "I have received the payment" split payment, Save as Draft / Save and Send / Save and Send Later scheduling, import (CSV/TSV/XLS, 10 MB, encoding, delimiter, auto-number, map fields, preview), header rows, bulk line-item update, Quick Create. Plan limits per year (Free 1,000 to Elite 1,00,000). |
| S2 | https://www.zoho.com/in/books/help/invoice/other-actions.html | Edit, header rows, Mails / SMS menu, Mark as Sent, Share Invoice Link (visibility, expiry, 90-day default, secure link), customer accept/decline/pay through a public link, verify identity, print, additional charges, discount levels, clone, attach (5 files of 5 MB on this page; the newer popover says 10), void and Convert to Draft, write-off and Cancel Write Off, export fields, bulk update, bulk PDF and ZIP download, SEZ/export endorsement. Help figures used: 07–11, 14–19 (06, 12, 13 replaced by live figures 95, 97). |
| S3 | https://www.zoho.com/in/books/help/invoice/record-payment-for-invoice.html | Online payment, gateway selection on the invoice, Charge Customer (gateways that support it), Record Offline Payment, partial payment, TDS-only payment. Help figures 22, 23; live figures 96, 103. |
| S4 | https://www.zoho.com/in/books/help/invoice/payments-received.html | Payments tab on the invoice, hover pencil/delete on a payment row, Payments Received preferences and custom fields. Figure 24. |
| S5 | https://www.zoho.com/in/books/help/invoice/delete-invoice.html | Delete needs payments removed first, cannot be undone, ••• > Delete > "Delete it". Figure 05. |
| S6 | https://www.zoho.com/in/books/help/invoice/invoice-preferences.html | Invoice preferences (sent-invoice editing, expense receipts, order number source, payment notifications, thank-you note), approvals, fields, buttons. Figure 31. |
| S7 | https://www.zoho.com/in/books/help/invoice/bill-of-supply.html | Bill of Supply from the split arrow next to + New, once enabled in Settings > General. |
| S8 | https://www.zoho.com/in/books/help/payments-received/ and basic-functions.html, functions.html, manage-payments.html, other-actions.html, preferences.html | Payment types, record and split payment, over/excess payment, Pay full amount, Clear applied amount, Pay in Full, refunds, import, customer advance with GST, apply advance to invoice, notify via SMS, receipt template, filters, custom views, sort, column chooser, refresh, edit/PDF/print/mail/attach/delete, bulk actions, bulk update, export. Help figures 35–37, 39, 41, 69; live figures 88, 104–109. |
| S9 | https://www.zoho.com/in/books/help/retainer-invoice/ and basic-functions.html, functions.html, manage-retainer-invoice.html, preferences.html | Enable retainers (Unearned Revenue account), create, record payment, charge, partial payment, import, apply to invoices, multiple retainers, collect from quote, portal, projects, refund, comments, template, reports, statuses (Draft, Sent, Paid, Drawn, Partially Drawn, Pending Approval, Approved, Void). Help figures 26, 43, 45, 73, 80; live figures 110, 111, 117. |
| S10 | https://www.zoho.com/in/books/help/recurring-invoice/ and ri-createsend.html, manage-ri.html, ri-details.html (the 6 AM generation time is on ri-details.html) | Enable, create profile (Repeat Every, custom), child invoices, generation at 6 AM organisation time, Next Invoice tab, record payment from the profile, Create Invoice manually, Stop and Resume. Help figures 47, 75; live figures 112–114. |
| S11 | https://www.zoho.com/in/books/help/quote/progress-invoice.html, quote/convert-to-inv.html | Progress invoicing from an accepted quote: four options, % or currency toggle, Partially Invoiced status, amount-based variant, Progress Invoice Summary report. Help text confirmed in full by the independent review; the page's figures did not load, so these items stay in the Unevidenced list as "help-text confirmed, no figure". |
| S12 | https://www.zoho.com/in/books/help/credit-note/, apply-credits.html, refund-credits.html | Create from an invoice, apply credits from either side, Credit Applied Invoices tab, refund and refund history. Figures 25, 48, 49, 81. |
| S13 | https://www.zoho.com/in/books/help/e-invoicing/, functions-einvoice.html | e-invoicing statuses, mandatory fields, Push to IRP, e-Way Bill choice, Copy IRN, bulk push, JSON export, Fetch IRN, manual IRN, IRN placeholders, cancel within and after 24 hours, preferences for recurring invoices and quotes. Figures 01, 03, 50–52, 67, 68, 79. |
| S14 | https://www.zoho.com/in/books/help/settings/reminders.html | Manual reminders (overdue, sent), automated reminders by due date and by expected payment date, Send Now, Stop Reminders, Expected Payment Date. Figures 27–30, 77. |
| S15 | https://www.zoho.com/in/books/help/online-payments/, razorpay.html, zoho-payments.html | Supported gateways in India, online payment statuses, Razorpay connect and webhook, payment option on the invoice, Pay Now flow with UPI, auto-charge, clearing account, Zoho Payments (UPI, cards, net banking). Figures 54, 55. |
| S16 | https://www.zoho.com/in/books/help/payment-links/, basic-functions.html | Payment links: enable, fields, 15-day default expiry, send by email/SMS, Copy Link, "viewed" eye icon. Figure 53. |
| S17 | https://www.zoho.com/in/books/help/customer-portal/ | Portal home (outstanding, retainers, last payment), Pay Now, partial payment, payments made, statements, viewed notifications. Figures 56, 57, 70. |
| S18 | https://www.zoho.com/in/books/help/reports/receivables.html, reports/payments-received.html | Customer Balance Summary, Aging Summary/Details (intervals, aging by, group by, show by, credit notes), Invoice Details, Retainer Invoice Details, Payments Received, Time to Get Paid, Credit Note Details, Refund History, schedule report, export, print. Figures 59, 60, 71, 72. |
| S19 | https://www.zoho.com/in/books/help/settings/payment-terms.html | Payment terms list, New Payment Term, set default, inactive, delete rules, terms dropdown on the invoice, bulk update of terms. Figures 02, 04, 76. |
| S20 | https://www.zoho.com/in/books/help/payment-retention/ | Payment retention (early access): rate, accounts, Configure Retention on the invoice, retention claim invoice. Text only, unevidenced. |
| S21 | https://www.zoho.com/in/books/help/getting-started/keyboard-shortcuts.html | Keyboard shortcuts (Shift+I, Shift+R, N, E, M, P, D, C+I, C+1, Option+S and others). Text only. |
| S22 | https://www.zoho.com/in/books/help/settings/customization/custom-views.html | Views dropdown sections (Favorites, Default Filters, user views), search inside the dropdown, New View fields, star to favourite, sharing. Text, plus figures 105 and 110 for the dropdown itself. |
| S23 | https://www.zoho.com/in/books/help/contacts/other-actions.html | Customer Statement tab, period, print/PDF/email, "Attach unpaid invoices list", bulk send statements, Stop all Reminders. Figure 58. |
| S24 | https://www.zoho.com/in/books/help/integrations/whatsapp/integrate-with-whatsapp.html | WhatsApp sending of invoices, receipts, statements and reminders; templates; opt-out. Figures 61, 78. |
| S25 | https://apps.apple.com/in/app/id710446064 | iOS app: listing text and screenshots (invoice detail, dashboard). 4.8 stars from 6.2K ratings in India. Figures 63, 64. |
| S26 | https://play.google.com/store/apps/details?id=com.zoho.books&hl=en_IN&gl=IN | Android app "Zoho Books - GST Accounting": phone and tablet screenshots (tablet invoice list and detail, dashboard, customer portal). Figures 62, 65, 66. |
| S28 | https://www.zoho.com/in/books/help/projects/functions.html, expense/other-actions.html, transaction-approval/configure-approvals.html, transaction-approval/transaction-approval-workflow.html, accountant/transaction-lock.html, settings/customization/pdf-templates/customize-pdf-templates.html, settings/tds-and-tcs-updates.html, whats-new.html | Project billing (Bill up to, sort options by billing method, retainers), billable expenses and markup, approval types and workflow, transaction locking, PDF template editor, ITA 2025 TDS renumbering, 2025–2026 changes. Figures 118–127. Live demo settings pages (`#/settings/...`) gave figures 128–132. |
| S27 | https://www.zoho.com/in/books/accounting-software-demo/#/invoices (also #/invoices/<id>, #/invoices/new, #/invoices/<id>/payment, #/paymentsreceived, #/paymentsreceived/new, #/retainerinvoices, #/retainerinvoices/new, #/recurringinvoices, #/recurringinvoices/new, #/creditnotes) | Public live demo of the current Zoho Books web app. Confirmed: the Payment Summary panel, the 12 default invoice views and the picker design, the + New split menu, the list ··· menu, Customize Columns, the bulk bar, detail toolbar menus (Send, PDF/Print, Record Payment, ···), the What's next texts, the UPI QR hint, Share-on-draft confirmation, the Comments panel, the whole New Invoice form (GST details, reverse charge, tax-inclusive switch, include sales orders/challans/unbilled items, I have received the payment, Email Communications, sticky footer), the record-payment forms, and the lists and views for Payments Received, Retainer, Recurring and Credit Notes. Figures 82–117. |

Not checked: YouTube walkthroughs (not needed once the help figures and live demo covered each screen). The Payment Summary strip and the template gallery are now evidenced from the live demo (figures 82, 130). Anything marked **unverified** in this file comes from memory of the product and needs a signed-in check.

---

## 2. Screen-by-screen walkthrough (desktop web)

### 2.0 Global frame (shared by every screen in the module)

- **How you get there.** Left sidebar > **Sales** group > **Invoices** (or Retainer Invoices, Recurring Invoices, Payment Links, Payments Received, Credit Notes). Shortcut Shift+I opens Invoices and Shift+R opens Payments Received (S21). URL pattern (unverified): `books.zoho.in/app/<orgId>#/invoices`, `#/invoices/<id>`, `#/invoices/new`, `#/paymentsreceived`.
- **Sidebar.** In the current UI the Sales group lists Customers, Quotes, Retainer Invoices, Sales Orders, Packages, Shipments, Invoices, Payment Links, Payments Received, Recurring Invoices, Sales Returns and Credit Notes (figure 61, a help figure from an organisation with Payment Links and the Inventory add-on enabled). The live demo's Sales group instead lists Customers, Quotes, Retainer Invoices, Sales Orders, Invoices, Recurring Invoices, Delivery Challans, Payments Received, Credit Notes and e-Way Bills, with no Payment Links (figure 82; `#/paymentlinks` returns Page Not Found, although Settings > General lists Payment Links as an optional module, figure 129). The entries depend on which modules are enabled. Hovering a module shows a small "+" to create one directly (seen on Invoices). The sidebar collapses with a "<" at its foot.

![Sidebar Sales group with the Invoices "+" shortcut, behind the WhatsApp send screen (Zoho help, WhatsApp integration)](img/invoices-payments-61-whatsapp-send-invoice.png)

- **Top bar** (figure 05, older UI): a "+" circle (Quick Create), a recent-history clock, a search box with a module scope dropdown, the organisation switcher ("Zylker ▾"), a users icon, a notification bell with a red count badge, the settings gear, help "?" and the avatar. In the current UI the search box reads "Search in Invoices ( / )". The "/" key focuses it. The bar also has a refresh icon on the left and a green "+" on the right (figure 01).

### 2.1 Invoices list

**Purpose.** Find, filter and act on many invoices. **Path:** Sales > Invoices.

**Layouts.** There are two. With nothing open, the list fills the page as a full-width table (figures 01, 02). When you click an invoice, the list shrinks to a narrow left column of two-line cards and the invoice opens on the right (figure 05). The narrow column keeps its checkboxes, so you can still multi-select.

**Header row (narrow column, figure 05).** "All Invoices ▾" (the view picker), a red **+ New** button with a split arrow (the arrow menu holds "New Bill of Supply" when Bill of Supply is on, S7), and a hamburger icon that switches back to the full table.

**Full table columns (figures 01, 02):** checkbox · DATE · INVOICE# · ORDER NUMBER · CUSTOMER NAME · STATUS · DUE DATE · AMOUNT · BALANCE DUE · LOCATION (when locations are on). Headers are small uppercase grey text. Dates show as dd/mm/yyyy. Amounts show with the ₹ sign, Indian grouping and two decimals ("₹56,000.00"). INVOICE# is a blue link.

- **Status cell.** Coloured uppercase words: DRAFT grey, PAID green, APPROVED grey, PENDING APPROVAL orange, DUE TODAY blue, and "OVERDUE BY 6 DAYS" in red-orange, which wraps to two lines in narrow widths (figures 02, 05).
- **Icons after the invoice number.** An eye means the customer viewed it (portal or link). An envelope means it was emailed. A small document icon shows e-invoice state, and "Copy IRN" appears under the number once an IRN exists (figures 01, 02).

![Invoice list in the current UI with four rows selected: bulk bar, columns, ₹ amounts, DRAFT and APPROVED statuses, "Copy IRN" under pushed invoices (Zoho help, e-invoicing)](img/invoices-payments-01-invoices-list-selected.png)

**Bulk selection.** Ticking a checkbox turns the toolbar into a bulk bar and shades the selected rows light blue. Two versions are documented:
- e-invoicing figure (01): Associate with Sales Orders · PDF icon · Print icon · Send ▾ · Export as E-Way Bill · Bulk Update · ⋮ · "● 4 Invoice(s) Selected".
- Payment-terms figure (02, newest): Bulk Update · Print · Download ▾ · Email icon · Associate with Sales Orders ▾ · Mark As Sent · Mark as Shipped · Undo Shipment · ··· · a round "3" counter with "Selected" · "Esc ×" at the far right to clear the selection.

The ⋮ overflow (figure 03) holds Submit for Approval · Approve · Push to IRP · Export as JSON for E-Invoicing · Delete · Dissociate Sales Orders. Bulk Update opens a "Bulk Update Invoices" popup where you pick one field and its new value. For payment terms it also asks for a reason (S19). The PDF icon downloads one PDF with each invoice on its own page. The ZIP icon downloads a ZIP of separate PDFs (S2).

![Newest bulk bar: Bulk Update, print, download, email, Mark As Sent, Mark as Shipped, "3 Selected", "Esc ×"; status colours PAID / OVERDUE BY n DAYS; viewed (eye) and emailed (envelope) icons (Zoho help, payment terms)](img/invoices-payments-02-invoices-bulk-update.png)

![Bulk ⋮ menu: Submit for Approval, Approve, Push to IRP, Export as JSON for E-Invoicing, Delete, Dissociate Sales Orders (Zoho help, e-invoicing)](img/invoices-payments-03-invoices-more-menu.png)

**Narrow card list (figure 05).** Each card has a checkbox, the customer name in bold with the amount on the right, then "INV-000147 | 12 Nov 2020" on the second line with the status in small caps on the right. The open invoice's card is highlighted.

**View picker ("All Invoices ▾").** Seen on the live demo (figures 83, 84):
- A search box at the top.
- Collapsible sections, each with a count badge: **FAVORITES** (1), **DEFAULT FILTERS** (12), **CREATED BY ME** (3).
- **New View** at the foot.
- Each view row has a star to favourite it.
- The twelve default invoice filters are All, Draft, Pending, PendingApproval, Approved, Client Viewed, Partially Paid, Unpaid, Overdue, Payment Initiated, Paid, Void.
- With e-invoicing on, S13 adds "Pushed for e-Invoicing" and "Yet-to-be pushed for e-Invoicing" (not visible in the demo).
- The Payments Received, Retainer, Recurring and Credit Notes pickers share the design (figures 105, 110, 112, 115).

![Live demo All Invoices ▾ picker: search, FAVORITES 1, DEFAULT FILTERS 12, stars, New View (Zoho Books live demo)](img/invoices-payments-83-live-invoices-views-dropdown.png)

![Live demo picker scrolled: Approved … Void, CREATED BY ME 3, New View (Zoho Books live demo)](img/invoices-payments-84-live-invoices-views-dropdown-scrolled.png)

**Sorting and columns.** Clicking a column header sorts it, and an arrow shows the direction. A second click reverses it (S8, figure 39 shows "DATE ▲" in red). A table icon at the left of the header row opens a column chooser with checkboxes and drag handles. Columns marked ** cannot be unticked (figure 88, documented for Payments Received and Retainer Invoices, and stated by S10 for Recurring Invoices).

**More (⋮ at top right, no selection).** Import Invoices, Export Invoices, Export Current View, Refresh List, preferences (S1, S2, S9). Export opens the modal in figure 19.

![Export modal: Select Module, Select Status, Date Range, Fields in Export File (template), Export As CSV/XLS/XLSX, include PII, password (Zoho help, invoices)](img/invoices-payments-19-invoices-export-dialog.png)

**Payment Summary panel (live demo, figure 82).** A rounded panel headed "PAYMENT SUMMARY" sits between the page header and the table. On the left is an orange circle with a down-left arrow, "Total Outstanding Receivables" and the amount. Then come four metrics separated by dots: **Due Today** (amount in orange), **Due Within 30 Days**, **Overdue Invoice** and **Average No. of Days for Getting Paid** ("0 Days"). It disappears in the narrow split view (figure 90).

![Live demo Invoices list: PAYMENT SUMMARY panel (Total Outstanding Receivables, Due Today, Due Within 30 Days, Overdue Invoice, Average No. of Days for Getting Paid), sortable underlined headers, statuses DRAFT / PARTIALLY PAID / PENDING / PAID / APPROVED / VOID, bank icon after each number (demo artefact) (Zoho Books live demo)](img/invoices-payments-82-live-invoices-list-payment-summary.png)

**States.**
- Empty: not shown in any figure (unverified: an illustration, "It's time to get paid!", and a "New Invoice" button).
- Loading: unverified.
- No results for a filter: unverified.
- Long customer names wrap to two lines in the table (figure 02, "Mr. Manoj Ramasamy").

**Keyboard (S21).** N new invoice · Option+M email selected · Option+D download selected as PDF · Option+I import · Option+E export · Option+A select all · / search · Shift+? shows the shortcut sheet.

### 2.2 Invoice detail page

**Purpose.** Read one invoice, see what to do next and act on it. **Path:** click a row. The page opens in the right pane next to the narrow list.

**Header.** In the newest UI a small grey line "Location: Head Office" (older UI: "Branch: Head Office") sits above the invoice number in large bold type (figures 05, 25). At the top right are "Attach File(s)" (paperclip, with a blue count badge when files exist), "Comments & History", and × to close the pane and return to the full list.

**Action toolbar, left to right (figures 97, 25, 79).** The newest labels are:
- **Edit** (pencil)
- **Send ▾**, or "Mails / SMS ▾" in the older UI. The menu has Send Mail, Send SMS and Send Snail Mail (figure 07). In the newest UI WhatsApp is a step of Send (figure 61).
- **Share** (opens Share Invoice Link)
- **Reminders ▾**: Send Now, Stop Reminders, Expected Payment Date (figure 27). It does not show on drafts (figure 08), and the live demo shows no Reminders button on any invoice, sent or partially paid (figures 90, 95–97), probably a demo limitation; it is evidenced only by help figures.
- **PDF/Print ▾**: PDF, Print, Print Delivery Note, Print Packing Slip (figure 95)
- **Record Payment ▾**: Record Payment, Charge Customer, Write Off (figure 16)
- **··· / ⋮ (More)**. In the newest UI there may also be custom buttons ("Custom Button 2 ▾") and icons for approval and comments (figure 27).

![Live demo, invoice page ··· menu: Make Recurring, Create Credit Note, Add e-Way Bill Details, Clone, View Journal, Delete, Invoice Preferences; toolbar Edit, Send Email, Share, PDF/Print ▾, Record Payment ▾, ··· (Zoho Books live demo)](img/invoices-payments-97-live-invoice-more-menu.png)

**More menu (figures 05, 97, 15).** Make Recurring · Create Credit Note · Create Debit Note · Add e-Way Bill Details · Clone · Void · (divider) · View Journal · Delete · (divider) · Invoice Preferences · Page Tips. The India edition adds Associate IRN Details once e-invoicing is on (S13). The older menu (figure 73) also had Send Snail Mail, Share Invoice Link, Use Credits, Use Retainers, Mark as Sent, Print Delivery Note and Print Packing Slip, which have since moved to their own buttons.

![Split view: narrow invoice list with statuses, open invoice with toolbar and ••• menu (Make Recurring … Delete, Invoice Preferences, Page Tips), reminder banner, online-gateway card, approvers line and PDF preview with "Sent" ribbon and CGST/SGST columns (Zoho help, delete invoice)](img/invoices-payments-05-invoice-detail-more-menu.png)

**"What's next" banner.** Below the toolbar sits a card that changes with the invoice's state:
- Draft: an envelope icon, "Send the invoice", "Invoice has been created. You can email it to your customer or mark it as sent.", and the buttons **Send Invoice** and **Mark as Sent** (figure 08).
- Sent or overdue, newest UI: "✦ WHAT'S NEXT? Payment is overdue. Send a payment reminder or record payment.", where both phrases are links, plus a blue **Record Payment** button (figure 25). The sent-but-not-due version reads "Record payment for this invoice: If you've received a partial or full payment towards this invoice, you can record it." (figure 27).
- A line about gateways: "Get paid faster by setting up online payment gateways. Set Up Now". In the older UI it read "Get paid faster with online payment gateways", with chips for the enabled gateways (Paytm, WorldPay…), a "Change" link and a **Record Offline Payment** split button (figures 05, 14, 15, 16; older UI). The live demo reads "Get paid faster by setting up payment gateways or Display a UPI QR code." (figure 90).
- **Credits Available : ₹7,600.00 >**. The chevron expands an inline apply-credits table (figure 25). The older UI showed a yellow strip with three cells: "Credits Available · Apply Now", "Retainers Available · Apply Now" and "Unbilled Expenses available · Add Now" (figure 26).
- A reminder banner: "Payment Reminder: 13 Nov 2020 · Stop Reminders" (figure 05).
- An approvals line: "APPROVERS: [avatar] View History" (figure 05).

![Newest invoice page: "Location: Head Office", Send / Share / Reminders / PDF/Print / Record Payment, "Credits Available : ₹7,600.00 >", WHAT'S NEXT line and blue Record Payment (Zoho help, credit notes)](img/invoices-payments-25-invoice-credits-available.png)

![Draft invoice banner "Send the invoice" with Send Invoice and Mark as Sent (Zoho help, invoices)](img/invoices-payments-08-invoice-draft-mark-as-sent.png)

**e-Invoice strip (India, e-invoicing on).** A strip under the banner reads "e-Invoice [YET TO BE PUSHED]: Push this invoice to the IRP to generate an IRN", with a card "Push to IRP" and a red **Push to IRP** button (figure 50). After a push, the pill turns green: "[PUSHED] An IRN and a QR code has been generated · Copy IRN" with a **Cancel e-Invoice** button (figure 52). Other strip statuses are Push Initiated, Failed, Cancelled, Marked as Cancelled and Manually Pushed (S13).

**PDF preview.** The body shows the invoice rendered in its template: a coloured corner ribbon with the status (blue "Sent", grey "Draft", green "Paid"), and a **Customize ▾** button at the preview's top right for template actions (figures 50, 80). The preview carries the organisation, GSTIN, Bill To and Ship To, "Place Of Supply: Kerala (32)" (figure 50), the item table with CGST and SGST (or IGST) columns, Sub Total, tax lines, Total, "Payment Made (-) …" in red, Balance Due, "Total In Words" and Authorized Signature (figure 74). With e-invoicing the IRN, Ack No. and Ack Date print in a block at the bottom (figure 79). A toggle "Show PDF View" switches to a field view. The help text documents it for quotes (S11). For invoices it is unverified.

![TAX INVOICE PDF: header grid, Place Of Supply, Task (hours) table and Item (qty with units) table with IGST %, "Total In Words: Indian Rupee Twenty-Four Thousand Four Hundred Eighty-Five Only", Payment Made (-), Balance Due, Authorized Signature (Zoho help, retainers)](img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png)

![Paid invoice preview: green "Paid" ribbon, Customize ▾, Payment Made (-) 30.00 and Balance Due 0.00 (Zoho help, retainers)](img/invoices-payments-80-invoice-after-retainer-applied.png)

**Payments, comments, history.** In the older UI, tabs above the preview were COMMENTS & HISTORY and PAYMENTS RECEIVED (1). The payments table had DATE, PAYMENT #, REFERENCE#, PAYMENT MODE and AMOUNT, and the payment number was a link (figure 24). Hovering a payment row shows a pencil (edit) and a bin (delete) (S4). The history lists system events with a timestamp, for example "Invoice created from recurring invoice … Email sending failed as no contact persons were associated by Zoho Books", with "+ Add Comment" below (figure 26). In the live UI a comments icon at the top right opens a Comments side panel (figure 94).

![Payments Received tab on an invoice: Date, Payment #, Reference#, Payment Mode, Amount (Zoho help, older UI)](img/invoices-payments-24-invoice-payments-tab.png)

**Attachments popover (figure 14).** Clicking "Attach File(s)" opens a popover listing each file as a card: PDF icon, name, size, and "Download | Remove | Delete". Below that are the limit text ("You can upload a maximum of 10 files, 5MB each"), three tiles (**Drag & drop**, **Cloud**, **Documents**) and a toggle **Display attachment(s) in client portal and emails**. Remove takes the file off the invoice but keeps it in Documents. Delete erases it (S2).

![Attach File(s) popover: file card with Download / Remove / Delete, limit text, Drag & drop / Cloud / Documents tiles, portal-and-email toggle (Zoho help, invoices)](img/invoices-payments-14-invoice-attach-popover.png)

**Void (figure 15).** More > Void asks for a reason and then "Void it" (S2; the reason dialog is not in a figure). A void invoice drops out of reports. To bring it back, use **Convert to Draft** with a reason.

![More menu with Void highlighted (Zoho help, invoices)](img/invoices-payments-15-invoice-void-menu.png)

**Write Off (figures 16–18).** Record Payment ▾ > Write Off opens an "Invoice Write Off" modal: an inline calendar for the write-off date (future dates greyed out), a required **Reason*** box, and the buttons **Write it off** and **Cancel**. Afterwards the toolbar shows **Cancel Write Off**, which reverses it. The written-off amount goes to the Bad Debt account.

![Record Payment ▾: Record Payment, Charge Customer, Write Off; "Credits Available … Apply Now"; gateway chips; Record Offline Payment split button (Zoho help)](img/invoices-payments-16-invoice-write-off-menu.png)

![Invoice Write Off modal: date calendar, Reason*, Write it off / Cancel (Zoho help)](img/invoices-payments-17-invoice-write-off-confirm.png)

![Written-off invoice toolbar with Cancel Write Off (Zoho help)](img/invoices-payments-18-invoice-cancel-write-off.png)

**Clone (figure 97).** More > Clone opens New Invoice pre-filled from the source.



**Delete (figure 05).** More > Delete, then confirm with "Delete it". Delete is blocked while payments are recorded against the invoice, and it cannot be undone (S5).

**Print and PDF (figure 95).** PDF/Print ▾ > PDF downloads the file. Print opens a preview and then the browser print dialog.

![Live demo PDF/Print ▾ menu: PDF, Print, Print Delivery Note, Print Packing Slip, each with an icon (Zoho Books live demo)](img/invoices-payments-95-live-invoice-pdf-print-menu.png)

### 2.3 New Invoice form (and Edit)

**Path:** + New on the list, **C then I** from anywhere, the "+" next to Invoices in the sidebar, or Quick Create (S1, S21). The form takes the full page, with a document icon and the title "New Invoice".

**Header band (light grey, figure 04).**
1. **Customer Name*** (red label = required): a searchable dropdown with a blue (newest) or red (older) search button that opens advanced customer search, and a currency pill such as "INR- Indian Rupee". Under the customer you get **BILLING ADDRESS** and **SHIPPING ADDRESS**, each with "New Address" or "CHANGE", the full address with PIN code (figure 99), and a dark "<customer> >" pill at the right that opens the customer details side panel (figure 99).
2. **GST Treatment:** "Registered Business - Regular", with a pencil to change it. **GSTIN** with a pencil (figure 04).
3. **Place of Supply***: a required state dropdown (figure 99 shows it empty after choosing a customer; the "[MH] - Maharashtra" format is from the older Customer Advance figure 37).
4. **Location**: "Head Office", with "Source of Supply" under it (figure 04).

**Body (figure 04).**
5. **Invoice#***: a series dropdown ("Default Transaction Series") plus the number field ("INV-000096"). A gear icon opens numbering settings (auto-generate on or off, prefix, next number).
6. **Order Number**.
7. **Invoice Date*** (dd/mm/yyyy), **Terms** and **Due Date** on one row. Terms is a searchable dropdown: Due end of next month (✓ when selected), Due end of the month, Due on Receipt, Net 15, Net 45, Net 60, Net 90, and **+ New Payment Term** at the foot (figure 04). Picking a term recalculates Due Date. The customer's default term is filled in automatically (S19).
8. **Accounts Receivable** (?) dropdown.
9. **Salesperson**: "Select or Add Salesperson".
10. Custom fields render inline, for example "Attachment custom field" with "Upload File ▾" and the hint "You can upload a file that is 10MB or lesser".
11. **Subject** (i), with the placeholder "Let your customer know what this invoice is for".

![New Invoice: Customer Name with search and currency, billing/shipping address, GST Treatment, GSTIN, Place of Supply, Location, Invoice# series and gear, Order Number, Invoice Date, Terms dropdown (Due end of next month … Net 90, + New Payment Term), Due Date, Accounts Receivable, Salesperson, Subject (Zoho help, payment terms)](img/invoices-payments-04-invoice-new-form-terms.png)

**Item table (S1; partly visible in figures 111 and 74).**
- Columns: Item Details · Quantity · Rate · Discount · Tax · Amount, with HSN/SAC under the item name. In the price-list case there is an "Apply Price List" link under Rate. Where stock is tracked, the available quantity shows under Quantity.
- Each row has a drag handle (⋮⋮) on the left (figure 99). Per S1 a row ⋮ offers **Insert New Header** and rows carry copy and remove icons (unverified in a current figure).
- Below the table: **+ Add New Row ▾**, whose arrow menu has **New Header**, and **Add Items in Bulk**. "Bulk Actions" offers Bulk Update Line Items (project, account) and Show Additional Information.
- Header rows group lines (Zoho's examples: "Maintenance Services", "Hardware Items" or a project name). Removing a header leaves its lines in place (S2).
- Discount sits at line level or invoice level, depending on settings (figure 32).

**Totals block (S1, S20).** Sub Total · Discount (invoice level) · tax lines (CGST/SGST or IGST, shown separately) · **Shipping Charges**, with "Apply Tax on Shipping Charge" · **Adjustment** (negative to reduce) · TDS/TCS selector (India) · Round Off · **Total ( ₹ )**. With Payment Retention on there is also "Configure Retention" under Total. The TDS/TCS and round-off controls are not in any figure (unverified).

**Footer fields.**
- **Customer Notes** and **Terms & Conditions** text boxes.
- **Attach File(s) to Invoice**.
- The payment options block "Select an online payment option to get paid faster", with card logos and a "⚙ Payment Gateway" link. Each connected gateway is a checkbox tile, for example "Zoho Payments [Recommended]" (figure 54). Under the tiles is a checkbox **Allow customer to make partial payments for this invoice.**
- **I have received the payment** (only offered when Sales Approval is off, per S1). Ticking it shows a payment table (method, deposit account, "+ Add Split Payment"), and the invoice saves as Paid (S1).

![Invoice form payment options: "Select an online payment option to get paid faster", Zoho Payments tile with "Recommended", "Allow customer to make partial payments for this invoice." (Zoho help, Zoho Payments)](img/invoices-payments-54-invoice-gateway-checkbox.png)

**Save bar (sticky footer).** **Save as Draft** · **Save and Send ▾**, whose arrow has "Save and Send Later" to schedule a send date on a Schedule Mail page · **Cancel**. Shortcuts: Option+S saves and sends, Option+P saves and prints (S21).

**Settings that change this form.**
- Discounts: Settings > General > "Do you give discounts?" with I don't give discounts / At Line Item Level (plus "Discount exclusive of tax" or inclusive) / At Transaction Level (figure 32).
- Additional charges: Shipping Charges and Adjustment are turned on or off in the same place (S2).

![General preference "Do you give discounts?" with At Line Item Level and "Discount exclusive of tax" (Zoho help, invoices)](img/invoices-payments-32-settings-discount-preference.png)

**Validation (S13, S19).** Required labels are red with a *. A pushed e-invoice locks its mandatory fields. An invoice converted from a quote cannot change customer. Default payment terms cannot be deleted.

### 2.4 Sending: email, SMS, snail mail, WhatsApp, link

- **Send Mail** opens an "Email To <customer>" composer: From (?) dropdown, Send To as chips, Cc, Bcc link, Subject pre-filled from the template, and a rich-text toolbar (Normal Text ▾, bold, italic, underline, strike, lists, indent, link, image). The body comes from the email template. Under it are the checkboxes **Attach Customer Statement** and **Attach Invoice PDF**, the PDF chip, and "Attach File(s) ▾" (figure 28 shows the reminder version of the same composer).
- **WhatsApp** (current UI; Zoho acts as the WhatsApp Business provider, sending needs purchased IM credits and Meta-approved templates, per S24). A stepper at the top reads "✓ Email > WhatsApp". It has Send To* chips, **Message template*** ("Invoice Notification"), Attachment Name ("INV-000001.pdf") and a live phone **Preview** of the bubble with the PDF and text. A note says the real length varies with placeholders. Buttons: Send, Cancel (figure 61).
- **Send SMS** and **Send Snail Mail** come from the same menu (figure 07). Snail mail needs purchased credits.
- **Mark as Sent** moves a draft to Sent without emailing it (figure 08).

![Mails / SMS ▾: Send Mail, Send SMS, Send Snail Mail (Zoho help)](img/invoices-payments-07-invoice-send-dropdown.png)

![WhatsApp step of Send: Send To, Message template, Attachment Name and phone preview (Zoho help, WhatsApp)](img/invoices-payments-61-whatsapp-send-invoice.png)

**Share Invoice Link (figure 09).**
- Modal "Share Invoice Link" with "Visibility: **Public ▾**" (the other option is Private and Secure, which means portal only), the warning that anyone with the link can view, print or download, **Link Expiration Date*** (defaults to 90 days ahead, with an info line saying so), and the buttons **Generate Link** and **Disable All Active Links**.
- After generating, a **Copy Link** button appears (S2). The invoice must be Sent first.

![Share Invoice Link modal: Visibility Public, Link Expiration Date with 90-day default note, Generate Link, Disable All Active Links (Zoho help)](img/invoices-payments-09-invoice-share-link-dialog.png)

**What the customer sees (figures 10, 11).**
- A page with the organisation's coloured header and a centred card: "Balance Due" with the amount, "Invoice #: INV-000013 (View Invoice)", Due Date, Status ("Overdue" in orange), and a full-width **Pay Now** button. The customer can also Accept or Decline (S2).
- "View Invoice" opens **Verify your identity**: an email field, a note explaining why, and **Verify** / **Cancel**. Only after verifying can the customer see and download the full PDF.

![Public invoice link page: Balance Due, Invoice # with (View Invoice), Due Date, Status Overdue, Pay Now (Zoho help)](img/invoices-payments-10-invoice-public-link-page.png)

![Verify your identity modal on the public link (Zoho help)](img/invoices-payments-11-invoice-public-verify-identity.png)

### 2.5 Record payment against one invoice

**Path:** Record Payment ▾ > Record Payment (live menu: Record Payment, Write Off; figure 96), or the **Record Payment** button in the "What's next" line. If an online payment is already in progress, a confirmation "Record Payment? You've already initiated a payment for this invoice … this won't cancel the initial payment, but will record a new payment." appears with **Record New Payment** / Cancel (seen on the demo; not kept as a figure). The form opens in the right pane, titled "Payment for <invoice#>", at `#/invoices/<id>/payment` on the demo.

![Live demo Record Payment ▾: Record Payment, Write Off (Zoho Books live demo)](img/invoices-payments-96-live-invoice-record-payment-menu.png)

**Current layout (live demo, figure 103), two columns.**
- A grey header band holds **Customer Name*** (filled in), with a dark "<customer> >" details pill at the far right, and **Payment #*** ("payment15", gear).
- Then **Amount Received (<currency>)** (prefilled with the balance due), "PAN: Add PAN", and **Bank Charges (if any)** on the right.
- **Tax deducted?** has three radios: No Tax deducted · Yes, TDS/TCS (GST) · Yes, TDS (Income Tax). Choosing income-tax TDS reveals **Amount Withheld*** and **TDS Tax Account*** ("Accounts Payable").
- **Payment Date*** · **Payment Mode** (Cash ▾).
- For a foreign-currency invoice, **Exchange Rate** "(As on 20 Dec 2026) 1 NZD = 642 INR", with a pencil.
- **Payment Received On** (dd MMM yyyy) · **Deposit To*** ("[ 28420 ] Petty Cash") · **Reference#** · **Notes**.
- **Attachments** (Upload File ▾, "maximum of 5 files, 5MB each").
- A sticky footer with **Record Payment** / **Cancel**.
- The older single-column help figure also had "Notify via SMS" (S3).

![Live demo "Payment for Invoice2": customer pill, Payment #, Amount Received, PAN, Bank Charges, three Tax deducted? options with TDS fields, exchange rate, Payment Received On, Deposit To, attachments, Record Payment (Zoho Books live demo)](img/invoices-payments-103-live-record-payment-form-tds.png)

**December 2025 help figure (figure 22).** Older than the live demo (figure 103) and missing its TDS/TCS (GST) option and exchange-rate row, but it shows two things the demo does not:
- Buttons **Save as Draft** · **Save as Paid** (blue) · **Cancel**. These go with the Payments Received statuses Draft, Paid and Void added on 25 Sep 2025 (What's New), with Mark as Paid and Convert to Draft on the payment page; the demo organisation shows only Record Payment / Cancel.
- A TDS-only entry: Amount Received 0 with Amount Withheld filled.
- Entering **0** as Amount Received with only a TDS amount records a TDS-only payment and leaves the invoice Partially Paid (S3).
- Entering less than the balance records a partial payment.

![December 2025 help figure of the payment form with "Yes, TDS (Income Tax)": Amount Withheld and TDS Tax Account, Payment Received On, Save as Draft / Save as Paid (Zoho help; older than figure 103)](img/invoices-payments-22-invoice-record-tds-only.png)

**Charge Customer (figure 23).** This modal is for gateways that can charge a saved card (Razorpay, Paytm among them). It shows "Balance Due: Rs.12,000.00" in orange, "Amount INR [12000] for #INV1-000220", **Select a payment gateway*** and the buttons **Proceed** / **Cancel**. On success an alert appears and the invoice turns Paid. On failure an error asks you to try again (S3).

![Charge Customer modal: Balance Due, amount, gateway dropdown, Proceed (Zoho help)](img/invoices-payments-23-invoice-charge-customer.png)

**Apply credits and retainers from the invoice.**
- The "Credits Available >" chevron, or the older "Apply Now" (figures 25, 26), opens a table with a **CREDITS TO APPLY** input per credit note, and an **Apply Credits** button.
- "Retainers Available · Apply Now", or More > Use Retainers in the older menu (figure 73), opens a split table, then **Apply Retainers**. Applied retainers show as "Payment Made (-)" in the totals (figure 80).

![Older yellow strip: Credits Available / Retainers Available / Unbilled Expenses with Apply Now and Add Now, and a history entry (Zoho help, retainers)](img/invoices-payments-26-invoice-retainers-available.png)

![Older More menu including Use Credits, Use Retainers, Mark as Sent, Make Recurring, Print Delivery Note (Zoho help, retainers)](img/invoices-payments-73-invoice-more-use-retainers.png)

### 2.6 Payment reminders (dunning)

**On the invoice.** Reminders ▾ has three items (figure 27):
- **Send Now** opens the reminder composer (figure 28), with Subject "Payment of 600.00 is outstanding for INV-000062", a body that says the invoice is overdue by 7 days with Invoice#, Dated, Due Date, Amount and an "online payment" link, and the checkboxes **Attach Customer Statement** and **Attach Invoice PDF**.
- **Stop Reminders** turns automated reminders off for this invoice. The banner then reads "Payment Reminder: <date> · Stop Reminders" (figure 05).
- **Expected Payment Date** asks for the date the customer promised and offers "Don't remind about payment until then" (S14).

![Reminders ▾: Send Now, Stop Reminders, Expected Payment Date; Custom Button; "Record payment for this invoice" banner (Zoho help, reminders)](img/invoices-payments-27-invoice-reminders-dropdown.png)

![Reminder email composer: From, Send To, Cc/Bcc, Subject, rich text, Attach Customer Statement, Attach Invoice PDF (Zoho help, reminders)](img/invoices-payments-28-invoice-reminder-email-compose.png)

**Settings > Reminders & Notifications > Reminders > Invoices tab (figures 29, 30, 77).**
- **Manual Reminders**: two editable templates, "Reminder For Overdue Invoices" and "Reminder For Sent Invoices", with Insert Placeholders (S14).
- **Automated Reminders** table with columns NAME · SCHEDULE · STATUS (toggle) · ACTIONS (pencil or ⋮), in two groups:
  - "Reminders Based on Expected Payment Date", for example "Payment Expected: Remind me 0 day(s) After expected payment date".
  - "Reminders Based on Due Date": Reminder - 1, 2 and 3 ship by default, plus your own, for example "Invoice-Reminder: Reminder customer and copy me 5 day(s) After due date".
  - "+ New Reminder" at the bottom.
- The edit modal "Automated Reminders" has: Name · Remind [n] day(s) [before | after] due date · **Enable this reminder** · Remind (me, customer, or both) · From (with a helper text) · Cc · Bcc · Subject ("Payment Reminder") · the body, with placeholders · Delete Reminder.
- At customer level, More > Stop all Reminders and Enable all Reminders (S23).

![Automated Reminders table: expected-date and due-date groups, schedules, toggles, actions, + New Reminder (Zoho help)](img/invoices-payments-29-settings-reminders-automated.png)

![Automated Reminders edit modal: Name, Remind n day(s) before/after due date, Enable this reminder, recipients, From, Cc, Bcc, Subject (Zoho help)](img/invoices-payments-30-settings-reminder-edit.png)

![Reminder - 2 edit modal, same fields (Zoho help)](img/invoices-payments-77-settings-reminder-2-edit.png)

**WhatsApp reminders.** A "Send WhatsApp Message" modal with template "Payment Reminder Notification 1", an attachment and a preview (figure 78).

![Send WhatsApp Message: Payment Reminder Notification 1 template with preview (Zoho help, WhatsApp)](img/invoices-payments-78-whatsapp-payment-reminder.png)

### 2.7 Payments Received list and record-payment page

**List (live demo, figure 104).** "All Received Payments ▾", a blue + New and ···.
- The full table's columns are DATE · BRANCH · PAYMENT # · TYPE · REFERENCE NUMBER · CUSTOMER NAME · INVOICE# · MODE · AMOUNT · UNUSED AMOUNT. Payment numbers are links with a small receipt icon.
- In the split view each card shows: customer and amount; "payment1 · 19 Dec 2026" and the type (Retainer Payment); the mode (Cash, Stripe, Square) (figure 106).
- The view picker's default filters are All Payments, Retainer Payments, Customer Advance and Invoice Payments, plus CREATED BY ME and New View (figure 105).

![Live demo Payments Received list: Branch, Payment #, Type, Reference, Customer, Invoice#, Mode columns (Zoho Books live demo)](img/invoices-payments-104-live-payments-received-list.png)

![Live demo payment detail: split list with type and mode, toolbar Edit / Send Email / PDF/Print / ···, generic SAMPLE receipt PDF (placeholder values, not the selected payment) (Zoho Books live demo)](img/invoices-payments-106-live-payment-receipt-detail.png)

![Live demo All Received Payments ▾: All Payments, Retainer Payments, Customer Advance, Invoice Payments, Created By Me, New View (Zoho Books live demo)](img/invoices-payments-105-live-payments-received-views.png)

![Payments bulk bar: PDF, Print, Email, Delete, Bulk Update, "4 Payments Received Selected"; sorted DATE column (Zoho help)](img/invoices-payments-39-pr-bulk-actions.png)

![Live demo Customize Columns modal: search, "8 of 19 Selected", drag handles, locks on fixed columns, Save / Cancel (Zoho Books live demo)](img/invoices-payments-88-live-customize-columns-modal.png)

**Payment detail (live demo, figure 106).** The demo shows a generic SAMPLE receipt PDF for every payment, so only its layout counts as evidence: a receipt preview with "PAYMENT RECEIPT", Payment Date, Reference Number, Payment Mode, "Amount Received In Words" and a green Amount Received box. The demo also lists (text) More Information (Deposit To, Notes, Transaction ID), a "Payment for" table (Invoice#, Invoice Date, Invoice Amount, Payment Amount) and a Journal tab. In the live UI the toolbar reads Edit · Send Email · PDF/Print ▾ · ···. In the older help figure the toolbar has pencil, PDF, print, mail, paperclip, and Delete, or More ▾ when there is an excess amount, with Refund, Notify via SMS and Delete (figure 69, S8). The template can be changed at the bottom of the receipt.

![Payment receipt toolbar: edit, PDF, print, mail, attach, Delete (Zoho help)](img/invoices-payments-69-pr-detail-toolbar.png)

**Record Payment page (live demo, figures 107–109; older help figures 35, 36).** Shortcut C then 1.
- Two tabs at the top: **Invoice Payment** | **Customer Advance**, with × to close.
- Before a customer is chosen, every field is disabled and the table reads "There are no unpaid invoices associated with this customer." (figure 107).
- Invoice Payment fields: **Customer Name*** (with "PAN: Add PAN" and a details pill) · **Amount Received*** (currency prefix "INR") with a checkbox **Received full amount (₹452218.000)** under it · **Bank Charges (if any)** · **Payment Date*** · **Payment #*** (gear) · **Payment Mode** · **Deposit To*** · **Reference#** · **Tax deducted?** (No Tax deducted / Yes, TDS (Income Tax)). Custom fields render here too (an older figure showed "Payments Received ID").
- **Unpaid Invoices** table, with **Filter by Date Range ▾** and **Clear Applied Amount**:
  - Columns: Date (with "Due Date: …" under it) · Invoice Number (with a "⚠ Payment Initiated" tag when an online payment is pending) · Invoice Amount · Amount Due · **Payment Received On** (date input, prefilled with today) · **Payment** (input).
  - A **Pay in Full** link per row, the footnote "**List contains only SENT invoices" and a Total row.
  - The older help figure had a **Withholding Tax** input column in place of Payment Received On.
- Summary box (beige): Amount Received · Amount used for payments · Amount Refunded · "⚠ Amount in excess: Rs. 10000.00" in red.
- Footer: **Notes (Internal use. Not visible to customer)** · Attach File(s) · **Notify via SMS** · a thank-you-note option (S8) · Save / Cancel. Excess money is saved as an over-payment (unused amount) on the customer.

![Live demo new payment, empty state before a customer is chosen (Zoho Books live demo)](img/invoices-payments-107-live-record-payment-empty.png)

![Live demo Invoice Payment tab: Received full amount, Unpaid Invoices with Filter by Date Range, Payment Received On, Payment Initiated tag, Pay in Full, summary with Amount in Excess (Zoho Books live demo)](img/invoices-payments-108-live-record-payment-invoice-tab.png)

![Live demo Customer Advance tab: GST Treatment, Description of Supply, Amount Received, Tax (Zoho Books live demo)](img/invoices-payments-109-live-record-payment-customer-advance.png)

![Unpaid Invoices split table: Withholding Tax and Payment inputs, Pay in Full per row, Clear applied amount, totals and "Amount in excess" warning (Zoho help)](img/invoices-payments-35-pr-new-invoice-table.png)

![Payment footer: internal Notes, Attach File(s), Notify via SMS (Zoho help)](img/invoices-payments-36-pr-new-totals.png)

**Customer Advance tab (figure 37, GST on advances).**
- Fields: Customer Name* (with a GST treatment link) · **Place Of Supply*** · **Description of Supply** ("Will be displayed on the Payment Receipt") · Amount* · Bank Charges · **Tax** ("IGST5 [5%]") · Payment Date* · Payment #* · Payment Mode · Deposit To* · Reference# · Notes · Attach File(s) · Notify via SMS.
- Then **Apply to Invoice** on the advance's detail page, which opens an "Amount to Credit" table per invoice (S8).

![Customer Advance: Place Of Supply, Description of Supply, Tax IGST5, Payment # and more (Zoho help)](img/invoices-payments-37-pr-customer-advance.png)

**Refund (figure 41).** More > Refund on an advance or excess payment opens: **Refunded On*** · Payment Mode · Reference# · **Description of Supply** ("Will be displayed on the Refund Voucher") · **Amount*** (INR), with "Balance : Rs.1,000.00" beside it · **From Account*** · Description. A partial refund leaves the rest available.

![Refund form: Refunded On, Payment Mode, Reference, Description of Supply, Amount with Balance, From Account (Zoho help)](img/invoices-payments-41-pr-refund-dialog.png)

### 2.8 Retainer invoices (advances billed as a document)

- **Enable.** Settings > General > Retainer Invoices, with an account, which should be Unearned Revenue (S9).
- **List (live demo, figure 117).** Columns DATE · RETAINER INVOICE NUMBER · REFERENCE# · CUSTOMERNAME · PROJECT/ESTIMATE · STATUS · AMOUNT (no Balance column is visible). Since April 2025 a Retainer Draw Status column (Awaiting Payment, Ready to Draw, Partially Drawn, Drawn) can be added (What's New; not in the demo, unevidenced).
- **Form (live demo, figure 111).**
  - Title "New Retainer Invoice".
  - Customer Name* with search, a currency pill and a details pill. BILLING ADDRESS with a pencil.
  - **Retainer Invoice Number*** ("RET-00003", gear) · Reference# · **Retainer Invoice Date*** · **Project Name** ("Select a project").
  - A simple **DESCRIPTION · AMOUNT** table with a drag handle and Add New Row. Then Sub Total, Round Off and Total ( ₹ ).
  - Customer Notes, Terms & Conditions, the payment-gateway hint and Email Communications.
  - The footer has Save as Draft · Save and Send · Cancel, and "PDF Template: '' Change".
  - Shipping and adjustment are not offered (S2).
- **Statuses (live demo, figure 110).** All, PendingApproval, Approved, Draft, Sent, Paid, Partially Drawn, Drawn, Void, plus CREATED BY ME and New View.
- **Apply to invoices (figure 43).** The "Apply Retainers from RET-00001" modal shows Balance, then for each open invoice: INVOICE NUMBER, INVOICE DATE, INVOICE AMOUNT, INVOICE BALANCE and AMOUNT (input). The footer shows Amount and "Retainer Amount Available". A note says any tax on the retainer will be reversed. Save / Cancel. An "Invoices Applied" tab lists applications, each with a delete icon (S9).
- **From a quote (figure 45).** The checkbox "Create a retainer invoice for this quote automatically" with "Percentage to be collected [10] %". When the customer accepts the quote, the retainer is created and the customer can pay at once (S9).
- **Refund.** More > Refund. A Refund History tab, statuses Partially Drawn or Drawn.

![Live demo New Retainer Invoice: RET- number with gear, Reference#, date, Project Name, Description/Amount table, totals, Email Communications, Save as Draft / Save and Send (Zoho Books live demo)](img/invoices-payments-111-live-new-retainer-invoice.png)

![Live demo Retainer Invoices list (Zoho Books live demo)](img/invoices-payments-117-live-retainer-list.png)

![Apply Retainers modal: per-invoice amounts, Retainer Amount Available, tax-reversal note (Zoho help)](img/invoices-payments-43-retainer-apply-to-invoices.png)

![Live demo All Retainer Invoices ▾ default filters (Zoho Books live demo)](img/invoices-payments-110-live-retainer-views.png)

![Quote option: create a retainer invoice automatically, Percentage to be collected, payment gateway tiles (Zoho help)](img/invoices-payments-45-quote-auto-retainer-option.png)

### 2.9 Progress invoices from a quote (milestone billing)

These come from text only (S11). The figures on the help page did not load, so every item here is listed as unevidenced.

- Settings > Quotes > "Allow creation of progress invoice from a quote" turns the feature on. It requires "Don't Convert accepted quotes automatically".
- On an accepted quote, **Convert to Invoice** opens a "Create Progress Invoice" popup with four choices:
  - Invoice the entire amount.
  - Invoice a Custom Amount or Percentage, with a % or ₹ toggle and Next.
  - Invoice a custom amount or percentage for each line item.
  - Invoice the Remaining Balance Amount.
- The quote then reads **Partially Invoiced** until the full amount is billed, then **Invoiced**. Turning off "Show PDF View" on the quote shows invoiced and remaining amounts per item.
- The **Progress Invoice Summary** report (Receivables) lists quote, customer, % invoiced, invoiced amount and remaining.
- Amount-based progress invoicing (early access) applies the % to the rate of service lines instead of the quantity.

### 2.10 Recurring invoices

- **List (live demo, figure 114).** Columns CUSTOMERNAME · PROFILE NAME · FREQUENCY · LAST INVOICE DATE · NEXT INVOICE DATE · STATUS (ACTIVE green, STOPPED orange, EXPIRED grey) · AMOUNT. Views: All, Active, Stopped, Expired (figure 112).
- **New Recurring Invoice (live demo, figure 113).**
  - Customer Name* with search.
  - **Entity type*** (Invoice or Bill Of Supply radios) · **Profile Name*** · Order Number · **Repeat Every*** (Week ▾; Month, Year and Custom per S10) · **Start On** · **Ends On** (dd MMM yyyy), or the ticked **Never Expires** · **Payment Terms** · Salesperson · **Associate Project(s) Hours**, showing "There are no active projects for this customer." when there are none.
  - Select Price List, then an item table as on invoices (Bulk Actions, Add New Row ▾, Add Items in Bulk).
  - Totals with Shipping Charges, an editable Adjustment, and Round Off "(No Rounding)" with a pencil.
  - Customer Notes, Terms & Conditions, the gateway hint.
  - The footer reads "Preferences : Create Invoices as Drafts" (shown as text; not visible in the crop), then Save / Cancel and "PDF Template: '' Change".
- **Profile page (figure 47).**
  - Title "Recurring Profile" with pencil, **Create Invoice** and **More ▾** (Stop, Resume, Clone, Delete).
  - Tabs **Overview | Next Invoice | Recent Activities**.
  - A stats band: Invoice Amount · Next Invoice Date (blue) · Recurring Period.
  - "All Child Invoices ▾" (All, Paid, Unpaid), with "Unpaid Invoices : Rs.59,000.00". Each child row shows a status ("DUE IN 1 DAY", "DRAFT"), a red **Record Payment** button, and "(i) Manually Added" on invoices made with Create Invoice.
  - The left column lists DETAILS: Start, End, Order Number, Payment Terms, Manually Created Invoices.
- **Next Invoice tab (figure 75).** A preview with a green "Active" ribbon and "# Will be generated automatically".
- **Preferences (figure 67).** Three choices:
  - Create Invoices as Drafts.
  - Create, (Push and) Send Invoices, with sub-options "Apply customer's excess payments" and "Apply customer's credit notes".
  - Create, Charge, (Push and) Send Invoices.
  - A banner warns that profile-level preferences override these.
- Children are generated at 6 AM organisation time. A back-dated profile only generates from today forward (S10).

![Live demo New Recurring Invoice: Entity type, Profile Name, Repeat Every, Start On, Ends On / Never Expires, Payment Terms, Associate Project(s) Hours, item table, Round Off (No Rounding) (Zoho Books live demo)](img/invoices-payments-113-live-new-recurring-invoice.png)

![Live demo Recurring Invoices list with Frequency, Last/Next Invoice Date and Active/Stopped/Expired statuses (Zoho Books live demo)](img/invoices-payments-114-live-recurring-list.png)

![Live demo All Recurring Invoices ▾: All, Active, Stopped, Expired (Zoho Books live demo)](img/invoices-payments-112-live-recurring-views.png)

![Recurring Profile: Overview stats, child invoices with Record Payment, Manually Added tag, Create Invoice, More (Zoho help)](img/invoices-payments-47-recurring-profile-detail.png)

![Recurring Profile Next Invoice tab with "Active" ribbon (Zoho help)](img/invoices-payments-75-recurring-next-invoice-tab.png)

![Recurring invoice preferences: drafts / create-push-send / create-charge-push-send with excess-payment and credit-note options (Zoho help, e-invoicing)](img/invoices-payments-67-recurring-preferences-einvoice.png)

### 2.11 Credit notes (as they touch invoices)

- More > **Create Credit Note** on an invoice opens New Credit Note pre-filled (S12).
- **Form (figure 48).** Customer, Place Of Supply*, **Invoice#*** (linked invoice, with "Invoice Date: …" under it), **Reason*** ("Sales Return"), **Credit Note#*** ("CN-00001", gear), Reference#, **Credit Note Date***. Buttons: **Save as Draft** · **Save as Open** · Cancel.
- **Detail (figure 81).** Icons, **Apply To Invoice**, More ▾ (Refund, Void, View Journal, Delete), and a blue "Open" ribbon.
- **Apply Credits to Invoices (figure 49).**
  - A header showing Credit Note# and Available Credits.
  - A toggle **Set Applied on Date**.
  - **Clear Applied Amount**.
  - Columns: INVOICE NUMBER · INVOICE DATE · LOCATION · INVOICE AMOUNT · INVOICE BALANCE · CREDITS APPLIED ON (date) · CREDITS TO APPLY (input, with Pay in Full).
  - The footer shows Credits Applied and Remaining Credits.
  - The status stays Open until all credit is used, then turns Closed.

![New Credit Note linked to an invoice: Invoice#, Reason, Credit Note#, Save as Open (Zoho help)](img/invoices-payments-48-credit-note-new-form.png)

![Apply Credits to Invoices: Set Applied on Date toggle, location column, Credits Applied On, Credits To Apply with Pay in Full, remaining credits (Zoho help)](img/invoices-payments-49-credit-note-apply-dialog.png)

![Credit note detail: Apply To Invoice, More ▾ Refund / Void / View Journal / Delete, "Open" ribbon (Zoho help)](img/invoices-payments-81-credit-note-more-refund.png)

### 2.12 GST e-invoicing (IRN and QR)

- **Push one (figures 50, 68).** **Push to IRP** asks "Push e-Way Bill details along with this invoice?" with two choices: **Push Only Invoice Details →** and **Push Both Invoice & e-Way Bill Details →**. A push must succeed before the invoice can be sent.
- **After the push (figure 52).** The status reads PUSHED, with **Copy IRN** and **Cancel e-Invoice**.
- **Cancel within 24 hours.** Choose a Reason for Cancellation, add Remarks, then Cancel e-Invoice. It is cancelled on the IRP too.
- **After 24 hours.** Only **Mark as Cancelled** is offered, and the IRN must then be cancelled on the GST portal. Either way the invoice becomes Void, and its number cannot be reused (S13).
- **Bulk.** Filter "Yet-to-be pushed for e-Invoicing", select, then ⋮ > Push to IRP (figure 03). If some fail, an error summary is emailed. **Export as JSON for E-Invoicing** is also offered.
- **Associate IRN Details** (More). Fetch IRN (only for transactions pushed within the past 6 months, and not within 24 hours of the push), which needs a GST portal OTP if the session has expired, or Associate IRN Manually (IRN, Ack No., Ack Date). The latter shows status Manually Pushed, and a delete icon resets it to Yet to be Pushed.
- **PDF.** Template editor > Other Details > "e-Invoicing Details": QR Code, IRN, Ack No., Ack Date (figure 51). The block prints at the bottom of the PDF (figure 79). Placeholders such as %IRN% and %EInvoiceQRImg% move it into the header.

![Push to IRP card, "YET TO BE PUSHED" pill, Draft ribbon, Customize ▾, TAX INVOICE with GSTINs and Place Of Supply (Zoho help)](img/invoices-payments-50-einvoice-push-to-irp.png)

![Push prompt: Push Only Invoice Details / Push Both Invoice & e-Way Bill Details (Zoho help)](img/invoices-payments-68-einvoice-push-options.png)

![PUSHED pill, Copy IRN, Cancel e-Invoice (Zoho help)](img/invoices-payments-52-einvoice-pushed-cancel-button.png)

![Template editor Other Details: Terms & Conditions, Signature, e-Invoicing Details checkboxes QR Code / IRN / Ack No. / Ack Date (Zoho help)](img/invoices-payments-51-pdf-template-einvoice-fields.png)

![IRN block printed at the bottom of the invoice PDF (Zoho help)](img/invoices-payments-79-einvoice-irn-block-on-pdf.png)

### 2.13 Online payments and payment links

- **Gateways in India (S15).** Zoho Payments, Razorpay, Paytm, ICICI Bank EazyPay, PayPal, Verifone, Stripe, ICICI Bank, SBI, Yes Bank, Kotak, Standard Chartered and HSBC. You connect them in Settings > Online Payments > Customer Payments > Set Up Now.
- **Razorpay** needs a webhook URL copied from Zoho Books, set for payment.authorized and payment.captured.
- **Per invoice.** Each invoice ticks the gateway(s) to offer (figure 54). If several are ticked, the one integrated last wins.
- **Paying (figure 55).** Pay Now opens a payment page with the invoice card ("Balance Due ₹700.00", "Amount to Pay ₹700.00 (Change)"), method tabs (**Credit Card, Debit Card, Net Banking, Wallet, UPI**), the checkbox "Allow <org> to collect future charges automatically", and **PROCEED TO PAYMENT**.
- **After payment.** The invoice turns Paid, the business gets an email, and a thank-you note with the receipt can go out automatically (figure 31).
- **Payment links (figure 53).** A New Payment Link form for collecting money without an invoice:
  - Fields: Customer Name* · GST TREATMENT (with pencil) and View Customer Details · **Place of Supply*** · **Payment Amount*** (₹) · Tax · **Link Expiration Date*** (default 15 days) · **Description*** ("Tell your customer why you're collecting this payment…").
  - Save, or Save and Share. A short URL and a reference number are generated.
  - Send by email or SMS, or Copy Link. An eye icon shows when it has been viewed.
  - Paid links land in Payments Received.

![Customer payment page: invoice card with Amount to Pay (Change), Credit Card / Debit Card / Net Banking / Wallet / UPI, auto-charge consent, PROCEED TO PAYMENT (Zoho help, from the Razorpay article; the gateway itself is not named in the image)](img/invoices-payments-55-customer-pay-method-page.png)

![New Payment Link form (Zoho help)](img/invoices-payments-53-payment-link-new-form.png)

### 2.14 Customer portal

- **Home (figure 57).** "Hello <name>!"
  - A Balance Summary per currency with Available Credits and Balance Payable ("₹4,720.00 Pay →", "Number of Invoices : 1").
  - Last Payment Made, Pending Approvals (Quotes), My Details (View More), and Shared Documents. Shared Documents has an empty state reading "Documents that are shared between you and <org> will appear here." and an Upload Documents link.
- **Invoices (figure 56).**
  - Tabs **Invoices | Retainer Invoices**, "Show: All Invoices ▾", "Sort By: Date ▾".
  - Columns: Invoice #, Reference#, Date, Total, Status ("Overdue by 48 days" in orange, "Paid" in green).
  - A blue **Pay Now** button on each unpaid row.
- **Paying from the portal (figure 70, a US-dollar organisation paying through 2Checkout).** A payment card. Partial amounts are allowed only if the invoice allows them (S17).
- **Other portal features.** Payments Made with receipts, Statements, and a viewed notification back to the business.

![Portal invoices list with Pay Now per unpaid invoice (Zoho help)](img/invoices-payments-56-portal-invoices-list.png)

![Portal home: Balance Summary by currency with Pay →, Last Payment Made, Pending Approvals, Shared Documents empty state (Zoho help)](img/invoices-payments-57-portal-home.png)

![Portal payment card with Amount to Pay (change) and gateway note (Zoho help)](img/invoices-payments-70-portal-pay-invoice-card.png)

### 2.15 Customer statement

The Customer page has a **Statement** tab (figure 58, an older help figure from an organisation in Albania; layout only):
- A period dropdown ("This Month").
- Print, PDF, Excel and email icons.
- The heading "Customer Statement for <name> From … To …".
- A preview titled "Statement of Accounts", with a Customize button.

Emailing it offers "Attach unpaid invoices list". Bulk Send Customer Statement and Print Customer Statement work from the Customers list (S23).

![Customer Statement tab: period, print/PDF/Excel/email, Statement of Accounts preview (Zoho help)](img/invoices-payments-58-customer-statement-tab.png)

### 2.16 Receivables and payments reports

- **Aging Summary (figure 59).**
  - Title "Aging Summary By Invoice Due Date, As of <date>".
  - Columns: CUSTOMER NAME · CURRENT · 1-15 DAYS · 16-30 DAYS · 31-45 DAYS · > 45 DAYS · TOTAL · FCY.
  - Customer names and amounts are links that drill down.
- **Customize Report (figure 60).**
  - Tabs General | Show / Hide Columns.
  - Fields: As of · Aging By (Invoice Due Date or Invoice Date) · Aging Intervals ("4 intervals of 15 Days") · Group By · Show By (Outstanding Invoice Amount or Invoice Count) · Include Credit Notes · Include Manual Journals.
  - Buttons: Run Report, Cancel.
- **Payments Received (figure 71).**
  - A date range and an **FCY / BCY** toggle.
  - Columns: PAYMENT# · DATE · REFERENCE# · CUSTOMER NAME · PAYMENT METHOD · NOTES · INVOICE# · AMOUNT · UNUSED AMOUNT, with a "Retainer Payment" sub-label and a Total row.
- **Time to Get Paid (figure 72).** The share of each customer's payments in 0-15, 16-30, 31-45 and above 45 days.
- **Other reports (S18).** Customer Balance Summary, Aging Details, Invoice Details, Retainer Invoice Details, Credit Note Details, Refund History and Progress Invoice Summary. Every report has Export As, Print and Schedule Report.

![Aging Summary by invoice due date with drill-down links (Zoho help)](img/invoices-payments-59-report-aging-summary.png)

![Aging Customize Report: As of, Aging By, intervals, Group By, Show By, credit notes and journals (Zoho help)](img/invoices-payments-60-report-aging-customize.png)

![Payments Received report with FCY/BCY toggle and Unused Amount (Zoho help)](img/invoices-payments-71-report-payments-received.png)

![Time to Get Paid report (Zoho help)](img/invoices-payments-72-report-time-to-get-paid.png)

### 2.17 Settings for this module

- **Settings > Sales > Invoices (figure 31).**
  - Header "< Back to All Settings" and "× Close Settings". A left navigation tree with search.
  - Tabs: **General · Field Customization · Validation Rules · Custom Buttons · Related Lists**. Newer accounts also have Approvals and Statuses (S9).
  - General: Allow editing of Sent Invoice? · Associate and display expense receipts in Invoice PDF · Invoice Order Number (Use Sales Order Number or Reference Number).
  - Payments: Get notified when customers pay online · Include payment receipt with the Thank You Note · Automate thank you note on online payment.
  - Toggles: Invoice QR Code (a custom QR on the PDF) and Record Locking.
  - A sticky Save button.
- **Payment Terms (figure 76).** A list with Active status, "+ New Payment Term", and a modal with Term Name* and Due After* [n] Days. The row menu has Edit, Set As Default, Mark as Inactive and Delete. The default term cannot be deleted, and a term in use by a customer cannot be deleted (S19).
- **Reminders.** See 2.6. **Templates** (PDF, email, WhatsApp) live under Customisation.

![Settings > Invoices General tab (Zoho help)](img/invoices-payments-31-settings-invoice-preferences.png)

![New Payment Term modal over the Payment Terms settings list (Zoho help)](img/invoices-payments-76-settings-new-payment-term.png)

### 2.18 Live demo walkthrough (current UI, figures 82–117)

This section adds the current-UI screens not already embedded above.

**List menus.**
- + New's split arrow: New Invoice · New Bill Of Supply · New Recurring Invoice · New Credit Note (figure 85).
- The list ··· menu: Sort by › · Import › · Export › · Preferences · Manage Custom Fields · Online Payments · Refresh List · Reset Column Width (figure 86).
- A sliders icon at the left of the header row: Customize Columns · Wrap Text (figure 87).

![Live demo + New split menu (Zoho Books live demo)](img/invoices-payments-85-live-invoices-new-split-menu.png)

![Live demo list ··· menu (Zoho Books live demo)](img/invoices-payments-86-live-invoices-list-more-menu.png)

![Live demo header settings menu: Customize Columns, Wrap Text (Zoho Books live demo)](img/invoices-payments-87-live-invoices-header-settings-menu.png)

**Bulk bar (figure 89).** Print · Download ▾ · Associate with Sales Orders ▾ · Mark As Sent · Delete · a round count badge with "Selected" · "Esc ×". Selected rows are shaded.

![Live demo bulk bar with two invoices selected (Zoho Books live demo)](img/invoices-payments-89-live-invoices-bulk-bar.png)

**Invoice page.**
- Partially paid (figure 90). "Credits Available: ₹… Apply Now". "✦ WHAT'S NEXT? Invoice has been partially paid. Record payment for it as soon as you receive the full payment. Learn More" with a blue Record Payment button. "Get paid faster by setting up payment gateways or Display a UPI QR code.". Above the preview (demo placeholders that appear on every invoice, drafts included, so not real state), a bank icon with "Payment Initiated" and an eye with "Viewed". Below the preview, "PDF Template : '<name>' Change" and a Journal tab, whose text reads "Journal entries will not be available for Invoices in the Partially Paid state."
- Draft (figure 91). The toolbar reads Edit · Send ▾ · Share · PDF/Print ▾ · Record Payment · ···. The card adds "Unbilled Expenses available: 1 Add Now", and "WHAT'S NEXT? Send this Invoice to your customer or mark it as Sent." with **Send Invoice** and **Mark As Sent**.
- Send ▾ on a draft: Send Email · Schedule Email (figure 92).
- Share on a draft: a confirmation "Mark the invoice as sent and share?" with **Mark as Sent and Share** / Cancel (figure 93).
- The comments icon at the top right opens a **Comments** side panel: a B / I / U editor, Add Comment, ALL COMMENTS, and "No comments yet." (figure 94).

![Live demo partially paid invoice: What's next, UPI QR hint, demo-placeholder Payment Initiated and Viewed markers, split list with statuses (Zoho Books live demo)](img/invoices-payments-90-live-invoice-detail-partially-paid.png)

![Live demo draft invoice: Send ▾, Unbilled Expenses, Send Invoice / Mark As Sent (Zoho Books live demo)](img/invoices-payments-91-live-invoice-detail-draft.png)

![Live demo Send ▾ on a draft: Send Email, Schedule Email (Zoho Books live demo)](img/invoices-payments-92-live-invoice-send-menu-draft.png)

![Live demo Share on a draft: "Mark the invoice as sent and share?" (Zoho Books live demo)](img/invoices-payments-93-live-invoice-share-confirm-draft.png)

![Live demo Comments side panel with empty state (Zoho Books live demo)](img/invoices-payments-94-live-invoice-comments-panel.png)

**New Invoice (figures 98–102).**
- Header: a document icon, "New Invoice", a settings gear and ×.
- Empty: Customer Name* ("Select or add a customer", blue search button) · Invoice#* ("Inv-0000", gear) · Order Number · Invoice Date* · Terms ("Due on Receipt") · Due Date · Salesperson · Select Price List · Item Table (Scan Item, Bulk Actions; columns ITEM DETAILS, QUANTITY, RATE, DISCOUNT with % ▾, TAX (i), AMOUNT) · Add New Row ▾ · Add Items in Bulk · Sub Total.
- After choosing a customer (figure 99):
  - A currency pill and a details pill.
  - BILLING ADDRESS and SHIPPING ADDRESS with pencils, and REMARKS with more….
  - **BILLING RECIPIENT GST DETAILS** (GST Treatment: Registered Business - Regular ✎, GSTIN ✎) and **SHIPPING RECIPIENT GST DETAILS** (GSTIN, Business Legal Name).
  - **Place of Supply*** and the checkbox "This transaction is applicable for reverse charge".
  - An item tax preference "Tax Exclusive ▾" (Tax Exclusive / Tax Inclusive, figure 101).
  - An orange-tinted box "Include 7 Confirmed Sales Orders / Include 7 Open Delivery Challans / Include Unbilled Items: 3 unbilled expenses, 3 unbilled projects".
  - Customer Notes (default "Thanks for your business.").
  - Totals: Sub Total, Shipping Charges (?), an editable "Adjustment" label (?), Round Off, Total ( ₹ ).
  - Terms & Conditions, and Attach File(s) to Invoice ("maximum of 10 files, 10MB each").
  - "Want to get paid faster? … Set up Payment Gateway".
- The Terms dropdown (figure 100) ticks the selected term and ends with "+ New Payment Term".
- Ticking **I have received the payment** (figure 102) shows PAYMENT MODE · DEPOSIT TO · AMOUNT RECEIVED, Add Split Payment, Total (₹) and a red Balance Amount (₹). Below that are **Email Communications** (Add New, "No contact persons found.") and the Additional Fields hint. The footer changes to Save · Save and Print · Cancel.
- The default sticky footer is Save as Draft · Save and Send ▴ · Cancel · Make Recurring · "Total Amount: ₹ 0 / Total Quantity: 0" (figure 98).

![Live demo New Invoice, empty (Zoho Books live demo)](img/invoices-payments-98-live-new-invoice-empty.png)

![Live demo New Invoice with a customer chosen: GST details, Place of Supply, reverse charge, Tax Exclusive, item table, include sales orders/challans/unbilled, totals, notes, terms, attachments (Zoho Books live demo)](img/invoices-payments-99-live-new-invoice-with-customer.png)

![Live demo Terms dropdown with tick and + New Payment Term (Zoho Books live demo)](img/invoices-payments-100-live-new-invoice-terms-dropdown.png)

![Live demo item tax preference: Tax Exclusive / Tax Inclusive (Zoho Books live demo)](img/invoices-payments-101-live-new-invoice-tax-preference.png)

![Live demo "I have received the payment" section, Email Communications, footer Save / Save and Print (Zoho Books live demo)](img/invoices-payments-102-live-new-invoice-payment-received-section.png)

**Credit notes (figures 115, 116).**
- List columns: DATE · CREDIT NOTE# (with an emailed icon) · REFERENCE NUMBER · CUSTOMERNAME · INVOICE# · STATUS · AMOUNT · a last column whose header is cut off (likely Balance, unverified).
- Views: All, Draft, PendingApproval, Open, Approved, Closed, Void.

![Live demo Credit Notes list (Zoho Books live demo)](img/invoices-payments-116-live-credit-notes-list.png)

![Live demo All Credit Notes ▾ views (Zoho Books live demo)](img/invoices-payments-115-live-credit-notes-views.png)

**Not visible in the demo.** Reminders ▾, Void and Create Debit Note in More, Charge Customer, e-invoicing, and the payments tab on the invoice. These are probably hidden by the demo's limits or settings, so they still rely on help figures.

### 2.19 Gaps added after the independent review

**Billing project time (help figures 118, 119).** Projects live under Time Tracking > Projects. The live demo's project list (`#/timesheet/projects`, seen as text) shows billing methods Based on Task Hours, Based on Project Hours, Fixed Cost for Project, Daily Rate Per User and Daily Rate Per Project. On a project, **New Transaction ▾** lists Sales (Create Estimate, Create Invoice, Create Retainer Invoice, Create Recurring Invoice, Create Sales Order, Create Credit Note) and Purchases (Create Expense, Create Recurring Expense, Create Purchase Order, Create Bill, Create Vendor Credits, Create Manual Journal) (figure 119). Create Invoice opens **Project Invoice Information** (figure 118): **Bill up to*** (date, or "Select a date range"), "You can add any of the following to the invoice": All time entries associated with the project, **How to sort data on invoice*** ("Single line for the project", helper "Display the entire project information as a single line item"), **Show in item name*** and **Show in item description** chips, All unbilled expenses associated with the project, All bills associated with the project, Would you like to apply the retainers collected to the invoice, and Add / Cancel. Per the projects help page, the sort options depend on the billing method (Fixed Cost shows only the single line; task and staff hours hide Group by users), several projects can go on one invoice, and customers can approve time entries in the portal before billing (unevidenced: no figure).

![Project Invoice Information: Bill up to, time entries, How to sort data on invoice, item name and description chips, unbilled expenses, bills, apply retainers (Zoho help, older UI)](img/invoices-payments-118-project-invoice-information.png)

![Project New Transaction menu: Sales and Purchases groups (Zoho help, older UI)](img/invoices-payments-119-project-new-transaction-menu.png)

**Billable expenses and markup (help figures 120, 121; live figure 129).** An expense with a customer and the Billable tick can be turned into an invoice with **Convert to Invoice** on the expense page (figure 120); the expense shows "UNBILLED" until invoiced. A markup percentage set on a billable bill or expense raises the invoice line rate, and a tooltip on the line explains the markup (figure 121 shows it for a bill marked up 10%; US organisation). Settings > General also has "Billable Bills and Expenses: Account for tracking billable bills and expenses while invoicing" (seen as page text on the demo; below the crop of figure 129, so unevidenced, U-40). The live invoice form offers "Include Unbilled Items: N unbilled expenses, N unbilled projects" for the chosen customer (figure 99).

![Expense detail with Convert to Invoice and UNBILLED status (Zoho help, older UI, USD organisation)](img/invoices-payments-120-expense-convert-to-invoice.png)

![Invoice line from a billable bill with the "Marked up" tooltip (Zoho help, older UI, US organisation)](img/invoices-payments-121-billable-markup-on-invoice.png)

**Approval workflow (help figures 122–124).** Settings > a sales module > **Approvals** tab: Approval Type **No Approval**, **Simple Approval** ("Any user with approve permission can approve the invoice"), **Multi-Level Approval** (up to 10 levels), and Custom Approval with criteria; approvers listed below (figure 124). On the form, **Save and Submit** sits under the **Save as Draft** split arrow; Save and Send keeps its own arrow (figure 122, US organisation). A submitted invoice shows "Submitted by", "Current Approver", **View Approval Details**, and "WHAT'S NEXT? Verify and approve the submitted invoice." with **Approve** and **Reject** (figure 123). Per the help text, Reject needs a reason, the submitter can **Resubmit**, admins can **Final Approve** in multi-level flows, and lists can be filtered by Draft, Pending Approval, Approved or Rejected (the Rejected filter is not in the demo picker; unevidenced). Live list statuses PENDING APPROVAL and APPROVED and the bulk Submit for Approval / Approve actions are in figures 03 and 82.

![Save and Submit under the Save as Draft split arrow (Zoho help, US organisation)](img/invoices-payments-122-approval-save-and-submit.png)

![Submitted invoice with Approve / Reject and approver line (Zoho help)](img/invoices-payments-123-approval-reject.png)

![Approvals settings: No Approval, Simple Approval, Multi-Level Approval, approvers (Zoho help)](img/invoices-payments-124-approval-type-settings.png)

**Invoice status lifecycle.** Pieced together from the evidenced screens; the meaning of Pending and Payment Initiated is from text (S15) and is not confirmed in the product:
- Draft → (Submit for Approval → Pending Approval → Approved, or Rejected → Resubmit) → Sent/Open (Send, Mark as Sent) → Client Viewed → Partially Paid → Paid.
- Sent/Open past the due date → Overdue. Any unpaid state → Void (with reason) → Convert to Draft. Unpaid → Written off → Cancel Write Off.
- Payment Initiated: an online payment has been started but not settled. Pending: shown in the demo list; meaning not documented (unverified).
- The Record Payment, Reminders, Share and Void actions are hidden on drafts and the write-off state (figures 08, 18).

**Transaction locking (help figures 125, 126).** Accountant > **Transaction Locking**: one row per module (Sales, Purchases, Banking, Accountant) with a padlock and **Lock** link, "Allow transaction locking with negative stock: Configure", and "Lock All Transactions At Once … Switch to Lock All Transactions" (figure 125). Lock opens "Lock - Sales" with **Lock Date*** and **Reason*** (figure 126). Sales locking covers invoices, credit notes, payments, bills of supply, debit notes and retainer invoices; Unlock and Unlock Partially also need a reason (S28).

![Transaction Locking page with per-module Lock links (Zoho help)](img/invoices-payments-125-transaction-locking.png)

![Lock - Sales dialog with Lock Date and Reason (Zoho help)](img/invoices-payments-126-transaction-lock-dialog.png)

**Customer debit notes.** Created from an invoice's More menu with **Create Debit Note** (older help figure 05); the debit note is always tied to an invoice. The live demo's + New split menu has no debit-note entry (figure 85) and `#/debitnotes` does not exist, so the form itself is unevidenced.

**PDF template editor and gallery (help figure 127; live figure 130).** Settings > Customization > **PDF Templates** lists template types (Quotes … Invoices, Credit Notes, Retainer Invoices, Payment Receipts, Retainer Payment Receipts, Customer Statements …), the invoice templates with a DEFAULT badge and Edit, "Configure Export File Name", and a **New Template** tile that opens the gallery (figure 130). Help figure 127 (US organisation) is the template gallery: a Templates list per document type with Standard and Retail templates, Edit and + New. The editor's left tabs (General, Header & Footer, Transaction Details, Table, Total, Other Details) are known from help text and figure 51, which shows only its Other Details panel; the full editor is unevidenced (U-41).

![Live demo PDF Templates page with template types and invoice templates (Zoho Books live demo)](img/invoices-payments-130-live-settings-pdf-templates.png)

![PDF template gallery: Templates list, Standard / Retail templates, Edit, + New (Zoho help, US organisation)](img/invoices-payments-127-pdf-template-gallery-help.png)

**Settings seen on the live demo (figures 128, 129, 131, 132).**
- Settings > Invoices (figure 128): tabs Preferences, Fields, Buttons, Related Lists; Allow editing of Sent Invoice?; expense receipts in PDF; Invoice Order Number; Payments notifications and thank-you options; **Invoice QR Code** (Disabled toggle; since 2025 the QR type can be a UPI ID, per What's New and the UPI-QR KB article; the type selector was not opened); **Zero-Value Line Items: Hide zero-value line items**; Terms & Conditions; Customer Notes; Save.
- Settings > General (figure 129): module switches (Bill Of Supply, Quotes, Sales Orders, Delivery Challans, Purchase Orders, Time Tracking, Retainer Invoices, Recurring Invoice, Recurring Expense, Recurring Bills, Recurring Journals, Credit Note, Payment Links); Default account for receiving Retainer Payments; PDF Attachment options including **"Attach payment receipt PDF to the online Payment Thank-You email notification"** (added Nov 2025); "I would like to encrypt the PDF files that I send"; e-Invoice Attachment; discounts; additional charges; Rounding off in Sales Transactions; salesperson field. Further down (page text only, below the figure's crop; unevidenced): Billable Bills and Expenses account, Secure Public Links. The "e-Invoice Attachment" option attaches an XRechnung file, which is German e-invoicing: the demo organisation is not a pure India setup, so treat demo settings as layout evidence only.
- Settings > Online Payments > Customer Payments (figure 131): gateway cards for Razorpay, Paytm, **Bharat QR** ("receive payment … directly to your bank account … BHIM, PhonePe, Google Pay"), Stripe and 2Checkout, each with Set Up Now, transaction-fee links and "Autocharge is not available" badges; "Can't find the payment gateway you're looking for? Search in Marketplace". Zoho Payments, its payout bank account and clearing-account feeds are evidenced only by help figure S15 text; the demo does not list Zoho Payments (unevidenced).
- Settings > Recurring Invoices (figure 132): Create Invoices as Drafts / Create and Send Invoices / Create, Charge and Send Invoices, On Payment Success (send thank-you with invoice), On Payment Failure (failure email, suspend the profile), Disable automatic saving of card details, apply excess payments and credit notes, and the note that auto-charged customers get no reminders.

![Live demo Settings > Invoices preferences with Invoice QR Code and Zero-Value Line Items (Zoho Books live demo)](img/invoices-payments-128-live-settings-invoices.png)

![Live demo Settings > General: modules incl. Payment Links, receipt PDF on thank-you email, rounding, billable expenses account (Zoho Books live demo)](img/invoices-payments-129-live-settings-general-preferences.png)

![Live demo Settings > Customer Payments: Razorpay, Paytm, Bharat QR, Stripe, 2Checkout (Zoho Books live demo)](img/invoices-payments-131-live-settings-customer-payments.png)

![Live demo Settings > Recurring Invoices preferences (Zoho Books live demo)](img/invoices-payments-132-live-settings-recurring-invoices.png)

**2025–2026 changes (What's New, https://www.zoho.com/in/books/whats-new.html).** Payments Received statuses Draft, Paid and Void with Mark as Paid / Convert to Draft (25 Sep 2025); GST rate rationalisation to 5%, 18% and a 40% slab from 22 Sep 2025 with a bulk update of item and recurring-profile rates; Share Payment Links via WhatsApp (Jun 2025); UPI ID as the Invoice QR Code type; UPI as the default payment mode for new India organisations; Retainer Draw Status column (Apr 2025); payment receipt auto-attached to the thank-you email (Nov 2025, evidenced in figure 129); TDS Summary table in invoice and bill PDFs (2026); terminal and dynamic-QR payments (2026); e-invoices for turnover above ₹10 crore must be reported within 30 days (S13). Only the receipt auto-attach setting has a screenshot; the others are in the Unevidenced list.

---

## 3. Phone and tablet apps

The evidence here is store-listing screenshots (S25, S26). The store images are marketing frames, but they show real app screens. Screens that do not appear in the listings (the invoice form on phone, the record-payment sheet, swipe actions) are marked unverified.

**Navigation pattern.**
- Android uses a hamburger drawer ("≡ Zylker Corp") and a bell, with top tabs **Dashboard | Announcements | Help** on the home screen (figure 65).
- iOS uses an organisation switcher ("Sweets and Restaurant ▾"), a bell and the same three tabs (figure 64).
- Creation happens through **Quick Create** tiles on the dashboard (Invoice, Customer, Expense, Quote on iOS; Customers, Invoices, Expenses, Items on Android) and a black **+** floating button on lists (figure 62).

**Dashboard.**
- Total Receivables with an amount and a ▾ that expands the breakdown, and Total Payables.
- Red-tinted tiles "43 Overdue Invoices >" and "66 Overdue Bills >" (figure 64 is a US App Store image in USD; the Android India image, figure 65, shows "7 Overdue Invoices" in ₹).
- A Cash Flow chart with "This Fiscal Year ▾".
- INR amounts carry the ₹ sign (figure 65). Indian lakh grouping is visible on the Android portal screen, "₹6,87,000.00" (figure 66); four-digit amounts like ₹5,231.00 look the same in both systems.

![iPhone dashboard: org switcher, Total Receivables, Overdue Invoices tile, Quick Create Invoice / Customer / Expense / Quote, Cash Flow (App Store)](img/invoices-payments-64-iphone-dashboard-receivables.png)

![Android phone dashboard in INR with Overdue Invoices tile and Quick Create (Google Play)](img/invoices-payments-65-android-phone-dashboard-inr.png)

**Invoice list (Android tablet, figure 62; the phone uses the same list full width).**
- Title "Invoices", a search icon, ··· and a sort icon.
- Segmented tabs **All | Unpaid | Overdue | ▾**, where the ▾ opens more views.
- Each row: customer name and amount, "17 Sep 2024 • INV-000007", "Due: ₹1,120.00", and a coloured status (DUE TODAY blue, PAID green, OVERDUE BY 9 DAYS red).
- A black + FAB at the bottom right.

**Invoice detail.**
- Tablet (figure 62): the right pane has a header with "Invoice", pencil, **WhatsApp**, mail, PDF and ⋮ icons. Below it: number, status pill (PAID), customer link, Balance Due, and a paperclip. Tabs **DETAILS | PAYMENTS (1) | COMMENTS & HISTORY**. The details show Invoice Date, Terms and Due Date, items with HSN/SAC, Sub Total, CGST6 and SGST6, Total, "Payment Made (-) ₹560.00" in red, Balance Due and Template.
- iPhone (figure 63): a back arrow, "Invoice Details" and a history icon. A green success badge "You got fully paid! $1,180.00" (US App Store image in USD). A customer card with initials avatar and phone, opening to the customer. A "1 Payment Received >" row. Invoice# and Invoice Date. "Items (2)" with description and qty × rate. Subtotal and Total. A floating **View PDF** pill. A bottom action bar: **Share Invoice Link**, PDF, Print, ···.

![Android tablet: invoice list with All / Unpaid / Overdue tabs and statuses; detail with WhatsApp, mail, PDF icons, DETAILS / PAYMENTS / COMMENTS & HISTORY tabs, CGST/SGST and Payment Made (Google Play)](img/invoices-payments-62-android-tablet-invoice-list-detail.png)

![iPhone invoice detail: "You got fully paid!", customer card, payments row, items, View PDF, bottom bar Share Invoice Link / PDF / Print / ··· (App Store)](img/invoices-payments-63-iphone-invoice-detail-paid.png)

**Customer portal on phone (figure 66).** The portal's Balance Summary shows Available Retainers, Outstanding Retainers, Balance Payable "₹6,87,000.00 Pay →" and Outstanding Invoices. The business side has "Allow portal access for this customer".

![Android phone portal: Balance Summary with retainers and Balance Payable in lakh format (Google Play)](img/invoices-payments-66-android-phone-customer-portal.png)

**Dropped or reorganised versus desktop.**
- On desktop, toolbar menus such as Reminders, More and Record Payment carry the actions. On mobile these become icons and a ··· overflow.
- The split list and detail of desktop survives only on tablet.
- Phone does not show the bulk bar (unverified).
- The App Store listing also advertises **Tap to Pay** for Stripe users and an Apple Watch app (S25).

Unverified phone behaviours (from memory, not in the listings):
- Pull to refresh on lists.
- Swipe on a list row for quick actions.
- Record Payment as a full-screen form.
- Long press to multi-select.

**Dark mode.** No store screenshot shows dark mode. The web app has themes, per the help page "change-theme", which was not opened. Unverified.

---

## 4. Customisation the leader offers in this module

| Area | What can be configured | Evidence |
|---|---|---|
| Fields | Custom fields per module (Invoices, Payments Received, Retainers): label, data type, PII handling, mandatory, show in PDFs. Fields render inline on forms. | S4 figures (text); custom field visible in figures 04, 108 |
| Views | Custom views with criteria, columns, favourite star, sharing (Only Me, Selected Users & Roles, Everyone), plus search inside the dropdown. | S22; figures 105, 110 |
| Columns | Column chooser with drag reorder and mandatory columns. | Figure 88 |
| Numbering | Transaction series per invoice type and location, with a gear on the number field. | Figure 04 |
| Payment terms | Custom terms (Due After n days, end of month, end of next month), default term, inactive. | Figures 04, 76 |
| Reminders | Manual templates, automated reminders before or after the due date or expected date, recipients, enable toggle, any number of reminders. | Figures 29, 30 |
| Templates | PDF template editor with tabs General, Header & Footer, Transaction Details, Table, Total, Other Details. Signature, bank details, e-invoice QR and IRN, header placeholders. Email and WhatsApp templates. | Figure 51; S13, S24 |
| Discounts and charges | Line-level or transaction-level discount, tax-inclusive or exclusive. Shipping and Adjustment on or off. | Figure 32 |
| Approvals | No Approval, Simple, Multi-Level or Custom approval per module. Pending Approval and Approved statuses. Bulk Submit for Approval and Approve. | Figures 03, 05, 110 |
| Automation | Workflow rules (email alerts, field updates, webhooks, custom functions), custom buttons, validation rules, related lists, record locking. | Figures 27 (Custom Button), 31 (tabs) |
| Recurring behaviour | Draft / send / charge-and-send, apply excess payments and credit notes automatically. | Figure 67 |
| Portal | Attachments visible in portal and emails, partial payments per invoice, portal access per customer. | Figures 14, 54, 66 |

---

## 5. Checklist

Each item is one behaviour a tester can perform in the running product and mark Pass or Fail. The Evidence line cites the leader screenshot that shows it. Items for which no leader screenshot exists are in section 6, not here.

### 5.1 Invoices list
- [ ] **INV-001** Sales > Invoices opens a full-width table with columns Date, Invoice#, Order Number, Customer Name, Status, Due Date, Amount, Balance Due. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-002** A Location column appears when locations are enabled. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-003** Amounts show the ₹ sign and two decimals in the list (₹56,000.00). Indian lakh grouping (₹6,87,000.00) is shown on the Android portal screen; no web list figure has an amount large enough to show it. Evidence: `img/invoices-payments-01-invoices-list-selected.png`, `img/invoices-payments-66-android-phone-customer-portal.png`
- [ ] **INV-004** Invoice# is a link that opens the invoice. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-005** Status shows as coloured uppercase text: Draft grey, Paid green, Overdue by N days orange-red, Due Today blue, Pending Approval orange, Approved grey or teal depending on the UI version. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`, `img/invoices-payments-05-invoice-detail-more-menu.png`, `img/invoices-payments-91-live-invoice-detail-draft.png`
- [ ] **INV-006** An overdue invoice's status reads "Overdue by N days", where N is the number of days past the due date. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-007** An eye icon after the invoice number shows that the customer viewed the invoice. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-008** An envelope icon after the number shows that the invoice was emailed. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-009** Ticking a row checkbox shades the row and replaces the toolbar with a bulk bar. Evidence: `img/invoices-payments-01-invoices-list-selected.png`, `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-010** The bulk bar shows a live count of selected invoices ("3 Selected"). Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-011** "Esc ×" in the bulk bar, or the Esc key, clears the selection. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-012** The bulk bar offers Mark As Sent for the selected invoices. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-013** The bulk bar offers Bulk Update (one field, for example Payment Terms, set on all selected invoices; popup per S2/S19). Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-014** The bulk bar has a print icon for the selected invoices. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-015** The bulk bar has a PDF/download icon for the selected invoices (S2: one PDF with one invoice per page, or a ZIP). Evidence: `img/invoices-payments-01-invoices-list-selected.png`, `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-016** The bulk bar has a Send ▾ menu for the selected invoices. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-017** The bulk ⋮ menu offers Submit for Approval, Approve, Push to IRP, Export as JSON for E-Invoicing, Delete. Evidence: `img/invoices-payments-03-invoices-more-menu.png`
- [ ] **INV-018** Clicking an invoice turns the list into a narrow column of cards (customer, amount, number | date, status) with the invoice open on the right. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-019** The narrow list keeps its checkboxes for multi-select. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-020** The narrow list header has a view picker ("All Invoices ▾"), a + button with a split arrow and a ··· menu. The older UI (figure 05: red + New, "Rs." amounts) also had a ☰ toggle back to the full table; the live demo has no such toggle. Evidence: `img/invoices-payments-90-live-invoice-detail-partially-paid.png`, `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-021** The search box reads "Search in Invoices ( / )" and the "/" key focuses it. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-022** Long customer names wrap to two lines without breaking the row layout. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-023** Export opens a modal with Status, Date Range From/To, Fields in Export File template, Export As CSV/XLS/XLSX, Include PII and an optional password. Evidence: `img/invoices-payments-19-invoices-export-dialog.png`
- [ ] **INV-024** Under each pushed e-invoice the list offers "Copy IRN", which copies the IRN to the clipboard. Evidence: `img/invoices-payments-01-invoices-list-selected.png`

### 5.2 Invoice page: header, toolbar, menus
- [ ] **INV-025** The invoice page shows the location ("Location: Head Office") above the invoice number. Evidence: `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-026** The top right of the invoice pane has a comments icon and a red × that closes the pane. Evidence: `img/invoices-payments-97-live-invoice-more-menu.png`, `img/invoices-payments-90-live-invoice-detail-partially-paid.png`
- [ ] **INV-027** The toolbar order is Edit, Send (Send Email when already sent), Share, Reminders ▾ (where reminders apply), PDF/Print ▾, Record Payment ▾, ···. Evidence: `img/invoices-payments-97-live-invoice-more-menu.png`, `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-028** A draft invoice's toolbar has no Reminders button. Evidence: `img/invoices-payments-08-invoice-draft-mark-as-sent.png`
- [ ] **INV-029** On a draft, Send ▾ lists Send Email and Schedule Email. On a sent invoice the button is a plain "Send Email". The older help figure lists Send Mail, Send SMS, Send Snail Mail. Evidence: `img/invoices-payments-92-live-invoice-send-menu-draft.png`, `img/invoices-payments-90-live-invoice-detail-partially-paid.png`, `img/invoices-payments-07-invoice-send-dropdown.png`
- [ ] **INV-030** PDF/Print ▾ lists PDF, Print, Print Delivery Note, Print Packing Slip. Evidence: `img/invoices-payments-95-live-invoice-pdf-print-menu.png`
- [ ] **INV-031** Record Payment ▾ lists Record Payment and Write Off, plus Charge Customer when a card-charging gateway is connected. Evidence: `img/invoices-payments-96-live-invoice-record-payment-menu.png`, `img/invoices-payments-16-invoice-write-off-menu.png`
- [ ] **INV-032** More (···) lists Make Recurring, Create Credit Note, Add e-Way Bill Details, Clone | View Journal, Delete | Invoice Preferences, with icons and dividers. Create Debit Note, Void and Page Tips appear in other states and setups. Evidence: `img/invoices-payments-97-live-invoice-more-menu.png`, `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-033** Custom buttons configured for invoices appear in the toolbar. Evidence: `img/invoices-payments-27-invoice-reminders-dropdown.png`
- [ ] **INV-034** Edit is the first toolbar button on every invoice state. Evidence: `img/invoices-payments-97-live-invoice-more-menu.png`, `img/invoices-payments-91-live-invoice-detail-draft.png`

### 5.3 Invoice page: next-step banner and preview
- [ ] **INV-035** A draft invoice shows "Send the invoice" with Send Invoice and Mark as Sent buttons. Evidence: `img/invoices-payments-08-invoice-draft-mark-as-sent.png`
- [ ] **INV-036** A draft's "What's next" line reads "Send this Invoice to your customer or mark it as Sent.", with Send Invoice and Mark As Sent buttons. Evidence: `img/invoices-payments-91-live-invoice-detail-draft.png`, `img/invoices-payments-08-invoice-draft-mark-as-sent.png`
- [ ] **INV-037** An overdue invoice shows "WHAT'S NEXT? Payment is overdue. Send a payment reminder or record payment." with both phrases as working links. Evidence: `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-038** A sent, not-yet-due invoice shows "Record payment for this invoice" with a Record Payment button. Evidence: `img/invoices-payments-27-invoice-reminders-dropdown.png`
- [ ] **INV-039** When no gateway is set up, the banner offers "Get paid faster by setting up online payment gateways. Set Up Now". Evidence: `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-040** When gateways are set up, the banner names the enabled gateways and offers "Change". Evidence: `img/invoices-payments-16-invoice-write-off-menu.png`
- [ ] **INV-041** When the customer has open credit notes, "Credits Available : ₹amount >" shows and the chevron expands an apply table. Evidence: `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-042** When the customer has unused retainers, "Retainers Available · Apply Now" shows. Evidence: `img/invoices-payments-26-invoice-retainers-available.png`
- [ ] **INV-043** When the customer has unbilled expenses, "Unbilled Expenses available · Add Now" shows. Evidence: `img/invoices-payments-26-invoice-retainers-available.png`
- [ ] **INV-044** With an automated reminder pending, a banner shows "Payment Reminder: <date> · Stop Reminders". Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-045** With approvals on, an "APPROVERS" line with avatars and View History shows. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-046** The invoice renders as a PDF preview in the page body. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`, `img/invoices-payments-80-invoice-after-retainer-applied.png`
- [ ] **INV-047** The preview carries a corner ribbon with the status: Draft grey, Sent blue, Paid green. Evidence: `img/invoices-payments-50-einvoice-push-to-irp.png`, `img/invoices-payments-05-invoice-detail-more-menu.png`, `img/invoices-payments-80-invoice-after-retainer-applied.png`
- [ ] **INV-048** A Customize ▾ button on the preview opens template actions. Evidence: `img/invoices-payments-50-einvoice-push-to-irp.png`, `img/invoices-payments-80-invoice-after-retainer-applied.png`
- [ ] **INV-049** The preview shows Payment Made as "(-) amount" in red, followed by Balance Due. Evidence: `img/invoices-payments-80-invoice-after-retainer-applied.png`, `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-050** The PDF shows CGST and SGST as separate columns and totals for intra-state supply. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-051** The PDF shows IGST for inter-state supply. Evidence: `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-052** The PDF shows "Place Of Supply: State (code)". Evidence: `img/invoices-payments-50-einvoice-push-to-irp.png`
- [ ] **INV-053** The PDF prints the total in words in Indian English ("Indian Rupee Twenty-Four Thousand Four Hundred Eighty-Five Only"). Evidence: `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-054** The PDF can carry an hours-based task table and a quantity-based item table in one invoice. Evidence: `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-055** The PDF shows item units (pcs, km) under the quantity. Evidence: `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-056** The PDF has an Authorized Signature area. Evidence: `img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png`
- [ ] **INV-057** The payments list on an invoice shows Date, Payment #, Reference#, Payment Mode, Amount, and the payment number links to the receipt. Evidence: `img/invoices-payments-24-invoice-payments-tab.png`
- [ ] **INV-058** Comments & History lists system events with timestamps and offers "+ Add Comment". Evidence: `img/invoices-payments-26-invoice-retainers-available.png`

### 5.4 Attachments, clone, void, write-off, delete
- [ ] **INV-059** Attach File(s) opens a popover listing files with name, size, and Download, Remove, Delete. Evidence: `img/invoices-payments-14-invoice-attach-popover.png`
- [ ] **INV-060** The attach popover offers Drag & drop, Cloud and Documents as sources. Evidence: `img/invoices-payments-14-invoice-attach-popover.png`
- [ ] **INV-061** The attach popover states the limit ("maximum of 10 files, 5MB each")  Evidence: `img/invoices-payments-14-invoice-attach-popover.png`
- [ ] **INV-062** A toggle "Display attachment(s) in client portal and emails" controls whether the customer sees the files. Evidence: `img/invoices-payments-14-invoice-attach-popover.png`
- [ ] **INV-063** A count badge on the paperclip shows the number of attachments. Evidence: `img/invoices-payments-14-invoice-attach-popover.png`
- [ ] **INV-064** More > Clone is available on an invoice (S2: opens New Invoice pre-filled from the source). Evidence: `img/invoices-payments-97-live-invoice-more-menu.png`
- [ ] **INV-065** Void is in the More menu. Evidence: `img/invoices-payments-15-invoice-void-menu.png`
- [ ] **INV-066** Write Off opens a modal with a date calendar and a required Reason. Evidence: `img/invoices-payments-17-invoice-write-off-confirm.png`
- [ ] **INV-067** The write-off calendar greys out future dates. Evidence: `img/invoices-payments-17-invoice-write-off-confirm.png`
- [ ] **INV-068** After "Write it off" the invoice toolbar shows Cancel Write Off in place of Record Payment and Reminders. Evidence: `img/invoices-payments-18-invoice-cancel-write-off.png`
- [ ] **INV-069** Cancel Write Off is a single toolbar button with a pencil-style icon. Evidence: `img/invoices-payments-18-invoice-cancel-write-off.png`
- [ ] **INV-070** Delete is in the More menu, separated from Clone and Void by a divider. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`

### 5.5 New Invoice form
- [ ] **INV-071** Required labels show in red with an asterisk (Customer Name, Place of Supply, Invoice#, Invoice Date). Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-072** Customer Name is a searchable dropdown with a search button for advanced lookup. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-073** Picking a customer shows a currency pill. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`, `img/invoices-payments-113-live-new-recurring-invoice.png`
- [ ] **INV-074** Picking a customer shows the billing and shipping addresses, each with a link to change or add one. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`, `img/invoices-payments-113-live-new-recurring-invoice.png`
- [ ] **INV-075** Picking a customer shows the GST Treatment and GSTIN, each with a pencil to edit. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-076** Place of Supply* is a required state dropdown on the invoice form, below the GST details. The live demo shows the empty dropdown; the state-code format "[MH] - Maharashtra" is seen on the older Customer Advance form. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`, `img/invoices-payments-37-pr-customer-advance.png`
- [ ] **INV-077** Location and Source of Supply show when locations are on. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-078** Invoice# has a series dropdown and an auto-filled next number. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-079** A gear next to Invoice# opens numbering preferences. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-080** An Order Number field is available. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-081** Invoice Date, Terms and Due Date sit on one row. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-082** The Terms dropdown has a search box and lists Due end of next month, Due end of the month, Due on Receipt, Net 15, Net 45, Net 60, Net 90. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-083** Picking a term recalculates the Due Date (Due end of next month from 22/04/2026 gives 31/05/2026). Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-084** "+ New Payment Term" at the foot of Terms creates a term without leaving the form. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`, `img/invoices-payments-76-settings-new-payment-term.png`
- [ ] **INV-085** Salesperson offers "Select or Add Salesperson". Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-086** Subject has the placeholder "Let your customer know what this invoice is for". Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-087** Custom fields, including a file-upload field with a 10 MB limit hint, render inline. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-088** Item rows have a drag handle (⋮⋮) at the left edge to reorder them. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`, `img/invoices-payments-111-live-new-retainer-invoice.png`
- [ ] **INV-089** "Add New Row" (with a ▾ split arrow) and "Add Items in Bulk" sit under the item table. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-090** Each row has a Discount input with a % ▾ unit switch and a Tax dropdown ("Select a Tax"). Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-091** The totals block shows Sub Total, Shipping Charges (with ? help), an Adjustment row whose label is itself editable, Round Off and Total ( ₹ ). Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-092** The item line shows HSN/SAC. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-093** The discount setting offers no discount, line-item level (tax-exclusive or inclusive) or transaction level, and the form follows it. Evidence: `img/invoices-payments-32-settings-discount-preference.png`
- [ ] **INV-094** The payment options block lists connected gateways as checkbox tiles. Evidence: `img/invoices-payments-54-invoice-gateway-checkbox.png`
- [ ] **INV-095** A checkbox allows the customer to make partial payments for this invoice. Evidence: `img/invoices-payments-54-invoice-gateway-checkbox.png`

### 5.6 Sending and sharing
- [ ] **INV-096** The reminder composer has From, Send To chips, Cc, Bcc, Subject and a rich-text body pre-filled from the template. (No figure of the plain Send Mail composer was found; it is assumed to share this layout.) Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-097** The reminder composer offers "Attach Invoice PDF" and "Attach Customer Statement" checkboxes. Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-098** The reminder composer has Attach File(s) for extra files. Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-099** Send continues to a WhatsApp step with recipient, message template, attachment name and a live phone preview. Evidence: `img/invoices-payments-61-whatsapp-send-invoice.png`
- [ ] **INV-100** The WhatsApp preview shows the PDF bubble and the filled-in template text. Evidence: `img/invoices-payments-61-whatsapp-send-invoice.png`, `img/invoices-payments-78-whatsapp-payment-reminder.png`
- [ ] **INV-101** Share opens "Share Invoice Link" with Visibility (Public, or Private and Secure). Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-102** Link Expiration Date defaults to 90 days ahead and says so. Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-103** The share modal has Generate Link and "Disable All Active Links" buttons. Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-104** The public link page shows Balance Due, Invoice # with View Invoice, Due Date, Status and a Pay Now button. Evidence: `img/invoices-payments-10-invoice-public-link-page.png`
- [ ] **INV-105** View Invoice on the public page asks the customer to verify their email before the full PDF shows. Evidence: `img/invoices-payments-11-invoice-public-verify-identity.png`
- [ ] **INV-106** The overdue status on the public page shows in orange. Evidence: `img/invoices-payments-10-invoice-public-link-page.png`

### 5.7 Recording payments
- [ ] **INV-107** Record Payment opens "Payment for <invoice#>" in the right pane, with the customer filled in and a dark "<customer> >" pill that opens customer details. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-108** Payment # is auto-numbered, with a gear for numbering settings. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`, `img/invoices-payments-108-live-record-payment-invoice-tab.png`
- [ ] **INV-109** Amount Received is prefilled with the balance due. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-110** Amount Received is editable, so a smaller amount can be entered (S3: saved as a partial payment). Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-111** Bank Charges (if any) is a separate field next to Amount Received. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-112** "Tax deducted?" offers No Tax deducted, Yes, TDS/TCS (GST), and Yes, TDS (Income Tax). Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-113** Choosing Yes, TDS reveals Amount Withheld* and TDS Tax Account*. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-114** Amount Received 0 with a TDS amount records a TDS-only payment. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-115** Payment Date, Payment Mode, Deposit To, Reference# and Notes are on the form. Deposit To is required. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`, `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-116** Payment Received On can be entered separately from Payment Date. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-117** Attachments are limited to 5 files of 5 MB each, and the hint says so. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-118** The payment form has a "Notify via SMS" checkbox (when SMS is set up; not shown in the demo). Evidence: `img/invoices-payments-36-pr-new-totals.png`
- [ ] **INV-119** The current invoice-payment form (live demo) ends with Record Payment and Cancel; the standalone Payments Received form ends with Save and Cancel. A December 2025 help figure shows Save as Draft / Save as Paid, which matches the payment statuses Draft/Paid/Void added on 25 Sep 2025; the demo organisation may not show it. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`, `img/invoices-payments-108-live-record-payment-invoice-tab.png`, `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-120** "PAN: Add PAN" lets the user add the customer's PAN from the payment form. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-121** Charge Customer shows the balance due, an editable amount and a required gateway choice, then Proceed. Evidence: `img/invoices-payments-23-invoice-charge-customer.png`

### 5.8 Payments Received module
- [ ] **INV-122** The Payments Received table has columns Date, Branch, Payment #, Type, Reference Number, Customer Name, Invoice#, Mode, Amount, Unused Amount. Evidence: `img/invoices-payments-104-live-payments-received-list.png`
- [ ] **INV-123** Each payment's type shows as Invoice Payment or Retainer Payment (Customer Advance for advances). Evidence: `img/invoices-payments-104-live-payments-received-list.png`, `img/invoices-payments-106-live-payment-receipt-detail.png`
- [ ] **INV-124** The view picker offers All Payments, Retainer Payments, Customer Advance, Invoice Payments, a Created By Me section, and New View. Evidence: `img/invoices-payments-105-live-payments-received-views.png`
- [ ] **INV-125** Clicking a column header sorts by it, with an arrow showing the direction. Evidence: `img/invoices-payments-39-pr-bulk-actions.png`
- [ ] **INV-126** Selecting payments shows bulk PDF, Print, Email, Delete and Bulk Update with a count. Evidence: `img/invoices-payments-39-pr-bulk-actions.png`
- [ ] **INV-127** Customize Columns (shown here for the Invoices list) is a modal with a search box, an "8 of 19 Selected" counter, a drag handle and checkbox per column, a lock icon on columns that cannot be hidden (Date, Invoice#, Status, Amount), and Save / Cancel. Payments Received has the same settings icon at the left of its header row. Evidence: `img/invoices-payments-88-live-customize-columns-modal.png`, `img/invoices-payments-87-live-invoices-header-settings-menu.png`, `img/invoices-payments-104-live-payments-received-list.png`
- [ ] **INV-128** The Invoices column list includes optional fields such as Adjustment and CRM Potential Name (more listed when scrolled: Due Days, Project Name, Sales person, Shipping Charge, custom fields, seen as text). Evidence: `img/invoices-payments-88-live-customize-columns-modal.png`
- [ ] **INV-129** Opening a payment shows a receipt preview area headed "PAYMENT RECEIPT" with Payment Date, Reference Number, Payment Mode, an "Amount Received In Words" row and a green Amount Received box. In the demo this preview is a generic SAMPLE PDF, so its values do not belong to the selected payment. Evidence: `img/invoices-payments-106-live-payment-receipt-detail.png`
- [ ] **INV-130** The current payment-detail toolbar shows Edit, Send Email, PDF/Print ▾ and ···. The older UI (2019 help figure) had icon buttons Edit, PDF, Print, Email, Attach and Delete. Evidence: `img/invoices-payments-106-live-payment-receipt-detail.png`, `img/invoices-payments-69-pr-detail-toolbar.png`
- [ ] **INV-131** New payment has Invoice Payment and Customer Advance tabs. Evidence: `img/invoices-payments-108-live-record-payment-invoice-tab.png`
- [ ] **INV-132** A "Received full amount (₹total)" checkbox under Amount Received shows the customer's whole outstanding balance. Evidence: `img/invoices-payments-108-live-record-payment-invoice-tab.png`
- [ ] **INV-133** The Unpaid Invoices table lists only sent invoices and says so. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-134** Each unpaid invoice row has a Payment Received On date and a Payment input with a Pay in Full link. Older UI (2018 help figure, "Rs."): a Withholding Tax input per row instead of the date; the live demo has no such column. Evidence: `img/invoices-payments-108-live-record-payment-invoice-tab.png`, `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-135** A "Clear applied amount" link sits above the Payment column. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-136** The summary box shows Amount Received, Amount used for payments, Amount Refunded and Amount in excess. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-137** An excess amount shows in red with a warning icon (S8: saved as an over-payment on the customer). Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-138** Notes on a payment are labelled internal and not visible to the customer. Evidence: `img/invoices-payments-36-pr-new-totals.png`
- [ ] **INV-139** Customer Advance asks for Place of Supply, Description of Supply, Amount and Tax (for example IGST5). Evidence: `img/invoices-payments-37-pr-customer-advance.png`
- [ ] **INV-140** Description of Supply prints on the payment receipt. Evidence: `img/invoices-payments-37-pr-customer-advance.png`
- [ ] **INV-141** Refund asks for Refunded On, Payment Mode, Reference, Amount and From Account, and shows the refundable balance. Evidence: `img/invoices-payments-41-pr-refund-dialog.png`

### 5.9 Retainers, credits and recurring
- [ ] **INV-142** A retainer invoice has its own number series (RET-) with a gear, plus Reference, Date and Project. Evidence: `img/invoices-payments-111-live-new-retainer-invoice.png`
- [ ] **INV-143** A retainer invoice uses a simple Description / Amount table with Add New Row, Sub Total, Round Off and Total ( ₹ ). Evidence: `img/invoices-payments-111-live-new-retainer-invoice.png`
- [ ] **INV-144** The retainer view picker lists All, PendingApproval, Approved, Draft, Sent, Paid, Partially Drawn, Drawn, Void, plus Created By Me and New View. Evidence: `img/invoices-payments-110-live-retainer-views.png`
- [ ] **INV-145** Apply Retainers lists the customer's open invoices with balance and an amount input each, and shows the retainer amount still available. Evidence: `img/invoices-payments-43-retainer-apply-to-invoices.png`
- [ ] **INV-146** The apply-retainer modal warns that tax on the retainer will be reversed. Evidence: `img/invoices-payments-43-retainer-apply-to-invoices.png`
- [ ] **INV-147** A quote can auto-create a retainer invoice for a set percentage on acceptance. Evidence: `img/invoices-payments-45-quote-auto-retainer-option.png`
- [ ] **INV-148** New Credit Note links to an invoice and requires a Reason. Evidence: `img/invoices-payments-48-credit-note-new-form.png`
- [ ] **INV-149** A credit note saves as Draft or Open. Evidence: `img/invoices-payments-48-credit-note-new-form.png`
- [ ] **INV-150** Apply Credits lists invoices across locations with Credits To Apply and Pay in Full, and shows Remaining Credits. Evidence: `img/invoices-payments-49-credit-note-apply-dialog.png`
- [ ] **INV-151** "Set Applied on Date" adds a per-invoice date for when the credit was applied. Evidence: `img/invoices-payments-49-credit-note-apply-dialog.png`
- [ ] **INV-152** The credit note detail offers Apply To Invoice and More > Refund, Void, View Journal, Delete. Evidence: `img/invoices-payments-81-credit-note-more-refund.png`
- [ ] **INV-153** A recurring profile has Entity type (Invoice or Bill Of Supply), Profile Name, Order Number, Repeat Every, Start On, Ends On or Never Expires, Payment Terms, Salesperson and Associate Project(s) Hours. Evidence: `img/invoices-payments-113-live-new-recurring-invoice.png`
- [ ] **INV-154** The recurring profile page shows Invoice Amount, Next Invoice Date and Recurring Period. Evidence: `img/invoices-payments-47-recurring-profile-detail.png`
- [ ] **INV-155** The profile lists child invoices with status and a Record Payment button on each. Evidence: `img/invoices-payments-47-recurring-profile-detail.png`
- [ ] **INV-156** Create Invoice on a profile makes an extra child, tagged "Manually Added". Evidence: `img/invoices-payments-47-recurring-profile-detail.png`
- [ ] **INV-157** The Next Invoice tab previews the coming invoice with "Will be generated automatically". Evidence: `img/invoices-payments-75-recurring-next-invoice-tab.png`
- [ ] **INV-158** Recurring preferences choose between drafts, auto-send and charge-and-send, and can auto-apply excess payments and credit notes. Evidence: `img/invoices-payments-67-recurring-preferences-einvoice.png`

### 5.10 Reminders
- [ ] **INV-159** Reminders ▾ offers Send Now, Stop Reminders and Expected Payment Date. Evidence: `img/invoices-payments-27-invoice-reminders-dropdown.png`
- [ ] **INV-160** Send Now opens a pre-filled reminder email stating the days overdue, invoice number, due date and amount. Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-161** The automated reminders list groups reminders by expected payment date and by due date, with an on/off toggle each. Evidence: `img/invoices-payments-29-settings-reminders-automated.png`
- [ ] **INV-162** A reminder can fire N days before or after the due date. Evidence: `img/invoices-payments-30-settings-reminder-edit.png`
- [ ] **INV-163** A reminder can go to me, the customer, or the customer with a copy to me, with From, Cc, Bcc and Subject. Evidence: `img/invoices-payments-29-settings-reminders-automated.png`, `img/invoices-payments-30-settings-reminder-edit.png`, `img/invoices-payments-77-settings-reminder-2-edit.png`
- [ ] **INV-164** "+ New Reminder" adds more automated reminders beyond the default three. Evidence: `img/invoices-payments-29-settings-reminders-automated.png`
- [ ] **INV-165** Payment reminders can be sent on WhatsApp from a reminder template. Evidence: `img/invoices-payments-78-whatsapp-payment-reminder.png`

### 5.11 e-Invoicing (India)
- [ ] **INV-166** A draft e-invoice shows "YET TO BE PUSHED" and a Push to IRP button. Evidence: `img/invoices-payments-50-einvoice-push-to-irp.png`
- [ ] **INV-167** Push to IRP asks whether to push invoice details only or invoice plus e-Way Bill. Evidence: `img/invoices-payments-68-einvoice-push-options.png`
- [ ] **INV-168** A pushed invoice shows "PUSHED", Copy IRN and Cancel e-Invoice. Evidence: `img/invoices-payments-52-einvoice-pushed-cancel-button.png`
- [ ] **INV-169** The PDF template can print QR Code, IRN, Ack No. and Ack Date. Evidence: `img/invoices-payments-51-pdf-template-einvoice-fields.png`, `img/invoices-payments-79-einvoice-irn-block-on-pdf.png`
- [ ] **INV-170** Bulk Push to IRP and Export as JSON for E-Invoicing work on selected invoices. Evidence: `img/invoices-payments-03-invoices-more-menu.png`

### 5.12 Online payment, links, portal, statement, reports
- [ ] **INV-171** Pay Now opens a payment page with Balance Due and an editable Amount to Pay. Evidence: `img/invoices-payments-55-customer-pay-method-page.png`, `img/invoices-payments-70-portal-pay-invoice-card.png`
- [ ] **INV-172** The payment page offers Credit Card, Debit Card, Net Banking, Wallet and UPI. Evidence: `img/invoices-payments-55-customer-pay-method-page.png`
- [ ] **INV-173** The customer can consent to automatic future charges with a checkbox. Evidence: `img/invoices-payments-55-customer-pay-method-page.png`
- [ ] **INV-174** New Payment Link takes customer, place of supply, amount, tax, expiry and a required description. Evidence: `img/invoices-payments-53-payment-link-new-form.png`
- [ ] **INV-175** The portal Invoices list shows status and a Pay Now button per unpaid invoice, with Invoices and Retainer Invoices tabs. Evidence: `img/invoices-payments-56-portal-invoices-list.png`
- [ ] **INV-176** The portal home shows Balance Payable per currency with a Pay link and the number of invoices. Evidence: `img/invoices-payments-57-portal-home.png`
- [ ] **INV-177** The portal's Shared Documents shows an empty state message when nothing is shared. Evidence: `img/invoices-payments-57-portal-home.png`
- [ ] **INV-178** The customer Statement tab generates a Statement of Accounts for a chosen period, with print, PDF, Excel and email. Evidence: `img/invoices-payments-58-customer-statement-tab.png`
- [ ] **INV-179** Aging Summary buckets balances into Current, 1-15, 16-30, 31-45 and >45 days per customer, with drill-down links. Evidence: `img/invoices-payments-59-report-aging-summary.png`
- [ ] **INV-180** Aging can be customised by Aging By, number and length of intervals, Group By, Show By and inclusion of credit notes. Evidence: `img/invoices-payments-60-report-aging-customize.png`
- [ ] **INV-181** The Payments Received report lists payment, date, reference, customer, method, invoice, amount and unused amount, with an FCY/BCY toggle. Evidence: `img/invoices-payments-71-report-payments-received.png`
- [ ] **INV-182** Time to Get Paid shows per-customer percentages in four day bands. Evidence: `img/invoices-payments-72-report-time-to-get-paid.png`

### 5.13 Phone and tablet
- [ ] **INV-183** The phone dashboard shows Total Receivables and an Overdue Invoices count tile with a chevron. Evidence: `img/invoices-payments-64-iphone-dashboard-receivables.png`, `img/invoices-payments-65-android-phone-dashboard-inr.png`
- [ ] **INV-184** Quick Create on the phone dashboard has an Invoice tile. Evidence: `img/invoices-payments-64-iphone-dashboard-receivables.png`
- [ ] **INV-185** The mobile invoice list has All, Unpaid and Overdue tabs plus a dropdown for more views. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-186** Mobile rows show customer, amount, date • number, Due amount and a coloured status. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-187** A + floating button on the mobile list creates an invoice. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-188** On tablet the list and the invoice show side by side. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-189** The mobile invoice has Details, Payments (count) and Comments & History tabs. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-190** The mobile invoice header has a one-tap WhatsApp share. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-191** A fully paid invoice on iPhone shows a success badge "You got fully paid!" with the amount. Evidence: `img/invoices-payments-63-iphone-invoice-detail-paid.png`
- [ ] **INV-192** The iPhone invoice has a bottom bar with Share Invoice Link, PDF, Print and more, and a floating View PDF button. Evidence: `img/invoices-payments-63-iphone-invoice-detail-paid.png`
- [ ] **INV-193** The iPhone invoice shows "N Payment Received >", which opens the payments. Evidence: `img/invoices-payments-63-iphone-invoice-detail-paid.png`

### 5.14 Settings
- [ ] **INV-194** Settings > Invoices tabs vary by organisation and plan: the live demo shows Preferences, Fields, Buttons, Related Lists; help figures show General, Field Customization, Validation Rules, Custom Buttons, Related Lists (older UI, figure 31) and General, Approvals, Field Customization, Validation Rules, Custom Buttons, Related Lists, Custom Status (figure 124). Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`, `img/invoices-payments-128-live-settings-invoices.png`, `img/invoices-payments-124-approval-type-settings.png`
- [ ] **INV-195** "Allow editing of Sent Invoice?" controls whether sent invoices can be edited. Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`
- [ ] **INV-196** "Automate thank you note to customer on receipt of online payment" sends a thank-you on online payment. Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`
- [ ] **INV-197** New Payment Term takes a name and "Due After n Days". Evidence: `img/invoices-payments-76-settings-new-payment-term.png`

### 5.15 Current UI confirmed on the live demo (added after the help-centre pass)
- [ ] **INV-198** A "PAYMENT SUMMARY" panel above the invoice table shows Total Outstanding Receivables (with an orange arrow icon), Due Today, Due Within 30 Days, Overdue Invoice and Average No. of Days for Getting Paid. Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`
- [ ] **INV-199** Due Today is shown in orange in the summary panel. Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`
- [ ] **INV-200** The invoice list shows statuses Draft, Pending, Pending Approval, Approved, Open, Partially Paid, Paid, Overdue and Void as coloured uppercase text. Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`, `img/invoices-payments-94-live-invoice-comments-panel.png`, `img/invoices-payments-89-live-invoices-bulk-bar.png`, `img/invoices-payments-90-live-invoice-detail-partially-paid.png`
- [ ] **INV-201** A small bank icon follows every invoice number in the live demo list, on every row including Draft and Void. Its meaning could not be confirmed: the demo marks every invoice "Payment Initiated", drafts included, so treat it as a demo artefact, not a payment-state indicator. Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`, `img/invoices-payments-91-live-invoice-detail-draft.png`
- [ ] **INV-202** The view picker opens with a search box, then FAVORITES and DEFAULT FILTERS sections, each collapsible and showing a count badge. Evidence: `img/invoices-payments-83-live-invoices-views-dropdown.png`
- [ ] **INV-203** Default invoice filters are All, Draft, Pending, PendingApproval, Approved, Client Viewed, Partially Paid, Unpaid, Overdue, Payment Initiated, Paid, Void. Evidence: `img/invoices-payments-83-live-invoices-views-dropdown.png`, `img/invoices-payments-84-live-invoices-views-dropdown-scrolled.png`
- [ ] **INV-204** Each view in the picker has a star to mark it as a favourite. Evidence: `img/invoices-payments-83-live-invoices-views-dropdown.png`
- [ ] **INV-205** A "CREATED BY ME" section lists the user's own views, and "New View" sits at the foot of the picker. Evidence: `img/invoices-payments-84-live-invoices-views-dropdown-scrolled.png`
- [ ] **INV-206** The + New split arrow lists New Invoice, New Bill Of Supply, New Recurring Invoice, New Credit Note. Evidence: `img/invoices-payments-85-live-invoices-new-split-menu.png`
- [ ] **INV-207** The list ··· menu lists Sort by ›, Import ›, Export ›, Preferences, Manage Custom Fields, Online Payments, Refresh List, Reset Column Width. Evidence: `img/invoices-payments-86-live-invoices-list-more-menu.png`
- [ ] **INV-208** A settings icon at the left of the table header offers Customize Columns and Wrap Text. Evidence: `img/invoices-payments-87-live-invoices-header-settings-menu.png`
- [ ] **INV-209** The live bulk bar shows print, download ▾, Associate with Sales Orders ▾, Mark As Sent, Delete, a round count badge with "Selected", and "Esc ×". Evidence: `img/invoices-payments-89-live-invoices-bulk-bar.png`
- [ ] **INV-210** Column headers are underlined links that sort the list. Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`
- [ ] **INV-211** On a partially paid invoice the "What's next" line reads "Invoice has been partially paid. Record payment for it as soon as you receive the full payment. Learn More" with a Record Payment button. Evidence: `img/invoices-payments-90-live-invoice-detail-partially-paid.png`
- [ ] **INV-212** The gateway hint reads "Get paid faster by setting up payment gateways or Display a UPI QR code.", where both phrases are links. Evidence: `img/invoices-payments-90-live-invoice-detail-partially-paid.png`
- [ ] **INV-213** A "Viewed" link with an eye icon can sit above the PDF preview. In the demo it appears even on a never-sent draft, so it is a placeholder there; per S17 the real marker means the customer opened the invoice. Evidence: `img/invoices-payments-90-live-invoice-detail-partially-paid.png`, `img/invoices-payments-91-live-invoice-detail-draft.png`
- [ ] **INV-214** A draft shows "Unbilled Expenses available: 1 Add Now" under Credits Available when the customer has unbilled expenses. Evidence: `img/invoices-payments-91-live-invoice-detail-draft.png`
- [ ] **INV-215** Share on a draft first asks "Mark the invoice as sent and share?" with "Mark as Sent and Share" and Cancel. Evidence: `img/invoices-payments-93-live-invoice-share-confirm-draft.png`
- [ ] **INV-216** The comments icon opens a Comments side panel with a bold/italic/underline editor, an Add Comment button, an ALL COMMENTS list and the empty text "No comments yet.". Evidence: `img/invoices-payments-94-live-invoice-comments-panel.png`
- [ ] **INV-217** The live PDF/Print ▾ menu shows an icon next to each of PDF, Print, Print Delivery Note, Print Packing Slip. Evidence: `img/invoices-payments-95-live-invoice-pdf-print-menu.png`
- [ ] **INV-218** New Invoice has a settings gear and a × in its header, and opens with Customer Name focused. Evidence: `img/invoices-payments-98-live-new-invoice-empty.png`
- [ ] **INV-219** Choosing a customer shows a currency pill, a dark "<customer> >" details pill at the right, billing and shipping addresses with pencil icons, and REMARKS with "more...". Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-220** Choosing a customer shows BILLING RECIPIENT GST DETAILS (GST Treatment, GSTIN, each with a pencil) and SHIPPING RECIPIENT GST DETAILS (GSTIN, Business Legal Name). Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-221** The form has a checkbox "This transaction is applicable for reverse charge". Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-222** An Item Tax Preference selector above the item table switches between Tax Exclusive and Tax Inclusive. Evidence: `img/invoices-payments-101-live-new-invoice-tax-preference.png`, `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-223** The item table header carries "Scan Item" and "Bulk Actions" links. Its columns are ITEM DETAILS, QUANTITY, RATE (with a price-list icon), DISCOUNT, TAX (i), AMOUNT. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`, `img/invoices-payments-98-live-new-invoice-empty.png`
- [ ] **INV-224** The empty item row reads "Type or click to select an item." with quantity defaulting to 1.00. Evidence: `img/invoices-payments-98-live-new-invoice-empty.png`
- [ ] **INV-225** Under the table, an orange-tinted box offers "Include N Confirmed Sales Orders", "Include N Open Delivery Challans" and "Include Unbilled Items" (unbilled expenses, unbilled projects) for the chosen customer. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-226** Customer Notes defaults to "Thanks for your business." with the helper "Will be displayed on the invoice". Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-227** Attach File(s) to Invoice allows "a maximum of 10 files, 10MB each". Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-228** "Want to get paid faster? Configure payment gateways and receive payments online. Set up Payment Gateway" shows when no gateway is connected. Evidence: `img/invoices-payments-99-live-new-invoice-with-customer.png`
- [ ] **INV-229** The sticky footer has Save as Draft, Save and Send with a ▴ split arrow, Cancel, a "Make Recurring" link, and a live "Total Amount / Total Quantity" readout. Evidence: `img/invoices-payments-98-live-new-invoice-empty.png`
- [ ] **INV-230** The Terms dropdown marks the selected term with a tick and ends with "+ New Payment Term". Evidence: `img/invoices-payments-100-live-new-invoice-terms-dropdown.png`
- [ ] **INV-231** Ticking "I have received the payment" adds a table of PAYMENT MODE, DEPOSIT TO, AMOUNT RECEIVED with "Add Split Payment", "Total (₹)" and a red "Balance Amount (₹)". Evidence: `img/invoices-payments-102-live-new-invoice-payment-received-section.png`
- [ ] **INV-232** With "I have received the payment" ticked, the footer buttons change to Save, Save and Print, Cancel. Evidence: `img/invoices-payments-102-live-new-invoice-payment-received-section.png`
- [ ] **INV-233** An "Email Communications" block lists contact persons to email, with "Add New" and the warning "No contact persons found." when there are none. Evidence: `img/invoices-payments-102-live-new-invoice-payment-received-section.png`, `img/invoices-payments-111-live-new-retainer-invoice.png`
- [ ] **INV-234** For a foreign-currency invoice the payment form shows the exchange rate "(As on <date>) 1 NZD = 642 INR" with a pencil to edit it. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-235** The live invoice-payment form ends with Record Payment and Cancel buttons. Evidence: `img/invoices-payments-103-live-record-payment-form-tds.png`
- [ ] **INV-236** The receipt template has an "Amount Received In Words" row (in the demo it reads "Indian Rupee Four Hundred Only" on the generic SAMPLE receipt, not on the selected payment). Evidence: `img/invoices-payments-106-live-payment-receipt-detail.png`
- [ ] **INV-237** The payment detail toolbar shows Edit, Send Email, PDF/Print ▾ and ···. Evidence: `img/invoices-payments-106-live-payment-receipt-detail.png`
- [ ] **INV-238** New payment before a customer is chosen shows every field disabled and the empty-state line "There are no unpaid invoices associated with this customer.". Evidence: `img/invoices-payments-107-live-record-payment-empty.png`
- [ ] **INV-239** The Unpaid Invoices table has a "Filter by Date Range" control, a PAYMENT RECEIVED ON date per invoice, a "Payment Initiated" warning tag under invoices with pending online payments, and a "Clear Applied Amount" link. Evidence: `img/invoices-payments-108-live-record-payment-invoice-tab.png`
- [ ] **INV-240** The Customer Advance tab shows the customer's GST Treatment with a pencil, Description of Supply (printed on the receipt) and a Tax dropdown. Evidence: `img/invoices-payments-109-live-record-payment-customer-advance.png`
- [ ] **INV-241** The Retainer Invoices list has columns Date, Retainer Invoice Number, Reference#, CustomerName, Project/Estimate, Status, Amount. Evidence: `img/invoices-payments-117-live-retainer-list.png`
- [ ] **INV-242** New Retainer Invoice has Retainer Invoice Number (RET-00003, gear), Reference#, Retainer Invoice Date and Project Name ("Select a project"). Evidence: `img/invoices-payments-111-live-new-retainer-invoice.png`
- [ ] **INV-243** The Recurring Invoices list has columns CustomerName, Profile Name, Frequency, Last Invoice Date, Next Invoice Date, Status (Active, Stopped, Expired), Amount. Evidence: `img/invoices-payments-114-live-recurring-list.png`
- [ ] **INV-244** Recurring views are All, Active, Stopped, Expired. Evidence: `img/invoices-payments-112-live-recurring-views.png`
- [ ] **INV-245** New Recurring Invoice shows Round Off "(No Rounding)" with a pencil to change the rounding. Evidence: `img/invoices-payments-113-live-new-recurring-invoice.png`
- [ ] **INV-246** The Credit Notes list has columns Date, Credit Note#, Reference Number, CustomerName, Invoice#, Status, Amount, then a further column whose header is cut off (unverified, likely Balance). Evidence: `img/invoices-payments-116-live-credit-notes-list.png`
- [ ] **INV-247** Credit note views are All, Draft, PendingApproval, Open, Approved, Closed, Void. Evidence: `img/invoices-payments-115-live-credit-notes-views.png`
- [ ] **INV-248** The top-bar search reads "Search in <module> ( / )" and follows the current module (Invoices, Payments Received, Recurring Invoices, Credit Notes, Retainer Invoices). Evidence: `img/invoices-payments-82-live-invoices-list-payment-summary.png`, `img/invoices-payments-104-live-payments-received-list.png`, `img/invoices-payments-114-live-recurring-list.png`, `img/invoices-payments-116-live-credit-notes-list.png`, `img/invoices-payments-117-live-retainer-list.png`

### 5.16 Items added after the independent review
- [ ] **INV-249** Settings > Invoices (live) has an Invoice QR Code toggle and a "Hide zero-value line items" option for the PDF and portal. Evidence: `img/invoices-payments-128-live-settings-invoices.png`
- [ ] **INV-250** Settings > General (live) lists Payment Links, Retainer Invoices, Recurring Invoice, Bill Of Supply and Credit Note as switchable modules. Evidence: `img/invoices-payments-129-live-settings-general-preferences.png`
- [ ] **INV-251** Settings > General (live) has "Attach payment receipt PDF to the online Payment Thank-You email notification". Evidence: `img/invoices-payments-129-live-settings-general-preferences.png`
- [ ] **INV-252** Settings > General (live) has Rounding off in Sales Transactions (No Rounding or round to the nearest whole number). Evidence: `img/invoices-payments-129-live-settings-general-preferences.png`
- [ ] **INV-253** Settings > General (live) has PDF Attachment options: attach the PDF with the link when emailing invoices and quotes, and encrypt the PDFs sent. Evidence: `img/invoices-payments-129-live-settings-general-preferences.png`
- [ ] **INV-254** Settings > Customer Payments (live) lists Razorpay, Paytm, Bharat QR, Stripe and 2Checkout cards, each with Set Up Now, and a Marketplace search link. Evidence: `img/invoices-payments-131-live-settings-customer-payments.png`
- [ ] **INV-255** Recurring invoice settings (live) offer drafts, create-and-send, or create-charge-and-send, with payment success and failure emails and a suspend-on-failure option. Evidence: `img/invoices-payments-132-live-settings-recurring-invoices.png`
- [ ] **INV-256** PDF Templates (live) lists templates per document type, including Payment Receipts and Customer Statements, with a DEFAULT badge and a New Template tile. Evidence: `img/invoices-payments-130-live-settings-pdf-templates.png`
- [ ] **INV-257** The PDF Templates help figure shows a Templates list per document type with Standard and Retail templates, Edit on hover and + New. (US organisation; the editor's tabs are listed in U-41.) Evidence: `img/invoices-payments-127-pdf-template-gallery-help.png`
- [ ] **INV-258** A project's New Transaction menu offers Create Invoice, Create Retainer Invoice and Create Recurring Invoice alongside purchase transactions. Evidence: `img/invoices-payments-119-project-new-transaction-menu.png`
- [ ] **INV-259** Project Create Invoice asks for Bill up to, which time entries to add, how to sort data on the invoice, item name and description fields, unbilled expenses, bills, and whether to apply collected retainers. Evidence: `img/invoices-payments-118-project-invoice-information.png`
- [ ] **INV-260** A billable expense has Convert to Invoice on its detail page and shows UNBILLED until invoiced. Evidence: `img/invoices-payments-120-expense-convert-to-invoice.png`
- [ ] **INV-261** A markup percentage on a billable bill raises the invoice line rate, with a tooltip "Marked up by …" on the line (shown for a bill; markup on an expense is per the help text only). Evidence: `img/invoices-payments-121-billable-markup-on-invoice.png`
- [ ] **INV-262** When approvals are on, Save and Submit sits under the Save as Draft split arrow (Save and Send keeps its own arrow). Evidence: `img/invoices-payments-122-approval-save-and-submit.png`
- [ ] **INV-263** A submitted invoice shows the submitter, the current approver, View Approval Details, and Approve / Reject buttons. Evidence: `img/invoices-payments-123-approval-reject.png`
- [ ] **INV-264** Approvals settings offer No Approval, Simple Approval and Multi-Level Approval and list the approvers. Evidence: `img/invoices-payments-124-approval-type-settings.png`
- [ ] **INV-265** Transaction Locking lists Sales, Purchases, Banking and Accountant with a Lock link each, plus Lock All Transactions At Once. Evidence: `img/invoices-payments-125-transaction-locking.png`
- [ ] **INV-266** Locking a module asks for a Lock Date and a required Reason. Evidence: `img/invoices-payments-126-transaction-lock-dialog.png`

**Count:** 266 items, each with at least one leader screenshot.

---

## 6. Unevidenced (needs a signed-in check)

These come from the help text or from memory. No leader screenshot was found. They must not be audited as "matches the leader" until someone checks them signed in.

- **U-02** The e-invoicing default filters "Pushed for e-Invoicing" and "Yet-to-be pushed for e-Invoicing" (S13). The demo organisation has e-invoicing off, so these were not visible. The rest of the filter list is now evidenced (INV-203).
- **U-04** The empty Invoices list shows an illustration and a "New Invoice" call to action. The copy is unknown.
- **U-05** The contents of the "Add New Row ▾" menu (New Header) and of the Bulk Actions menu (Bulk Update Line Items, Show All Additional Information, seen as text only). HSN/SAC and available stock on a filled item row. The table itself is now evidenced (INV-223, INV-224).
- **U-06** A TDS/TCS selector in the invoice totals block. It was not visible in the demo organisation. Shipping, Adjustment and Round Off are now evidenced (INV-091).
- **U-07** Saving with "I have received the payment" ticked marks the invoice Paid (S1). The section itself is now evidenced (INV-231, INV-232); the result of saving was not tested, because nothing was saved.
- **U-08** The contents of the Save and Send ▴ menu on the form and the Schedule Email date picker (S1). The Schedule Email entry itself is evidenced (INV-029).
- **U-09** Void asks for a reason. Convert to Draft revives a void invoice with a reason (S2).
- **U-10** Delete is blocked while payments exist, and the confirm button is "Delete it" (S5).
- **U-11** Hovering a payment row on the invoice shows edit and delete icons (S4).
- **U-12** (help-text confirmed, no figure) Progress invoicing: four Convert to Invoice options, % or ₹ toggle, Partially Invoiced status, Progress Invoice Summary report, amount-based variant (S11).
- **U-13** Payment Retention: Configure Retention on the invoice, Retention Summary, Create Claim Invoice (S20; early access).
- **U-14** Expected Payment Date dialog with "Don't remind about payment until then" (S14).
- **U-16** Import Invoices: CSV/TSV/XLS up to 10 MB, encoding, delimiter, auto-number, map fields, save mapping, preview (S1).
- **U-17** Recurring children generate at 6 AM organisation time. Stop and Resume are in More (S10).
- **U-18** e-invoice cancel dialog: Reason for Cancellation and Remarks. Mark as Cancelled after 24 hours. Associate IRN (fetch with OTP, or manual) (S13).
- **U-19** Payment links: 15-day default expiry, Save and Share, Copy Link, viewed eye icon, send by email or SMS (S16).
- **U-20** Keyboard shortcuts: Shift+I, Shift+R, N, E, M, P, D, C+I, C+1, Option+S, Option+P, Shift+? (S21).
- **U-21** Phone: pull to refresh, swipe actions on rows, long-press multi-select, record-payment screen, dark mode.
- **U-22** Customer Statement email option "Attach unpaid invoices list". Bulk statement send from Customers (S23).
- **U-23** Online payment updates the invoice to Paid automatically, emails the business, and records the gateway fee in a clearing account (S15).
- **U-24** URL patterns in the real (signed-in) app. The live demo uses hash routes `#/invoices`, `#/invoices/<id>`, `#/invoices/new`, `#/invoices/<id>/payment`, `#/paymentsreceived`, `#/paymentsreceived/new`, `#/retainerinvoices/new`, `#/recurringinvoices/new`, seen in the address bar, not in a screenshot.
- **U-25** Loading skeletons, error toasts, and Undo after delete. None are documented. Zoho mostly confirms destructive actions with a modal rather than offering Undo.

- **U-26** Payments Received statuses Draft, Paid and Void with Mark as Paid and Convert to Draft (What's New, 25 Sep 2025); only the Save as Draft / Save as Paid buttons are seen (figure 22).
- **U-27** GST 2.0 rates 5%, 18% and 40% from 22 Sep 2025, with a bulk rate update for items and recurring profiles (What's New).
- **U-28** e-invoices must be reported to the IRP within 30 days of the document date for turnover above ₹10 crore (S13).
- **U-29** Invoice QR Code type "UPI ID" printing a UPI QR on the invoice PDF (What's New; KB article on UPI QR). The toggle is seen (figure 128) but not the type selector.
- **U-30** Payment links shared on WhatsApp (What's New, Jun 2025).
- **U-31** Retainer Draw Status column: Awaiting Payment, Ready to Draw, Partially Drawn, Drawn (What's New, Apr 2025).
- **U-32** TDS Summary table in invoice PDFs (What's New, 2026); income TDS recorded without an invoice (Jun 2025).
- **U-33** Customer debit note form, always linked to an invoice (KB); only the More > Create Debit Note entry is seen (figure 05).
- **U-34** Zoho Payments: account setup, payout bank account, clearing-account bank feeds, UPI/QR collection (S15 text).
- **U-35** Approval details: Reject reason dialog, Resubmit, Final Approve, the Rejected list filter, up to 10 approval levels, custom criteria (S28 text).
- **U-36** Customer approval of time entries in the portal before billing; several projects on one invoice; billing-method-dependent sort options (S28 text).
- **U-37** Unlock and Unlock Partially for locked periods, each with a reason (S28 text).
- **U-38** Meaning of the demo statuses "Pending" and "Payment Initiated" and the bank icon in the list.
- **U-39** Late fees: no built-in late-fee feature found; only via custom functions (review note, not checked).
- **U-40** "Billable Bills and Expenses" account and "Secure Public Links" in Settings > General (demo page text, below figure 129's crop).
- **U-41** The PDF template editor's full layout: live preview with tabs General, Header & Footer, Transaction Details, Table, Total, Other Details (help text; only the Other Details panel is in figure 51).

---

## 7. India and interior/architecture firm notes (adaptations, kept apart from the leader description)

These are not Zoho behaviours. They are what an Indian interior or architecture firm needs on top of, or instead of, the leader pattern.

1. **Milestone billing for projects.** Zoho's progress invoicing from a quote (S11) and retainer-from-quote (figure 45) are the closest leader patterns. Interior firms bill against fixed stages: booking advance (often 10–20%), on site start, on carpentry or production, on handover, plus retention. The builder should model a payment schedule on the quote or project, with stage name, % or ₹, trigger, and the invoice raised. The schedule should show billed, received and pending per stage. Zoho's "Invoice the Remaining Balance Amount" is the final-stage equivalent.
2. **Advances under GST.** Zoho treats a customer advance as taxable (Place of Supply, Tax on the advance, figure 37), and reverses the tax when the retainer is applied (figure 43). The booking advance flow should keep that behaviour.
3. **UPI first.** Clients pay by UPI or NEFT far more than by card. Zoho's payment page already lists UPI (figure 55). Payment Mode on offline payments should offer UPI, NEFT/RTGS/IMPS, Cheque (with cheque number and date) and Cash. The reference field matters for the UTR.
4. **WhatsApp as the main channel.** Zoho's Send already has a WhatsApp step and reminder templates (figures 61, 78), and the tablet app has a WhatsApp icon (figure 62). For these firms WhatsApp should be the default share target, with the public link and Pay Now inside the message.
5. **Amount in words and lakh/crore.** Zoho prints "Indian Rupee … Only" (figure 74) and groups ₹6,87,000.00 (figure 66). Keep both, including crore, for example "Rupees One Crore Twelve Lakh … Only".
6. **GST invoice rules.** A tax invoice must carry the supplier GSTIN, a consecutive serial number unique per financial year (series reset each April), date, recipient name, address and GSTIN for B2B, HSN/SAC, taxable value, rate, and CGST/SGST or IGST by place of supply, plus a signature. Zoho's series per location and its Place of Supply drive this (figure 04). e-Invoicing is mandatory for an aggregate turnover of ₹5 crore or more (from 1 August 2023, S13), and organisations above ₹10 crore must report e-invoices within 30 days of the document date, so most small studios will not need IRN. It should still be available.
7. **TDS deducted by clients.** Corporate clients deduct TDS on contract and professional fees (sections 194C and 194J under the 1961 Act; from 1 April 2026 the Income Tax Act, 2025 renumbers these under section 393(1), and Zoho Books ships an "Update TDS and TCS Rates" flow that end-dates old rates on 31 March 2026 and creates new ones; split sections such as 194C and 194J(b) need manual review, per https://www.zoho.com/in/books/help/settings/tds-and-tcs-updates.html). Zoho's "Yes, TDS (Income Tax)" with Amount Withheld (figure 22) is the pattern to keep.
8. **Hindi and regional names.** Customer names in the list wrap (figure 02). Search should also match transliterated names. This is unverified for Zoho.
9. **Phone-first owners.** The owner checks "who owes me" on the phone. Zoho's dashboard Overdue Invoices tile and All/Unpaid/Overdue tabs (figures 64, 62) are the minimum.

---

## 8. Open questions and unverified items

1. The live demo's data is random on every load, and some states contradict each other (for example "Cancel Write Off" on an overdue invoice, and "Payment Initiated" on nearly every invoice). Treat the demo as evidence of controls and layout, not of business rules.
2. The demo hides the Reminders button and some menu items (Void, Create Debit Note, Charge Customer), probably because of the demo's limits. Those items still rely on help figures.
3. Whether the newest New Invoice form still has the Accounts Receivable field for all organisations, or only with multiple AR accounts (figure 04 shows it).
4. The item table is shown empty in figures 98–99; HSN/SAC placement on a filled row and the TDS/TCS control in the totals are still unverified.
5. Attachment limits conflict: 5 files of 5 MB (S2 text, payments) versus 10 files of 5 MB (figure 14 popover). The newer popover is likely current.
6. Phone gestures and dark mode (U-21) need the apps installed.
7. Progress-invoice popup visuals (U-12). The help page's figures did not render in headless Chromium.
8. Whether the public invoice link shows Accept/Decline buttons for invoices in the India edition (S2 mentions them; figure 10 shows only Pay Now).
