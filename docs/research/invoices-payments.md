# Invoices and payments received: research on the leader

**Prepared:** 20 December 2026. **Module slug:** `invoices-payments`. **Checklist ID prefix:** `INV`.

**Leader:** Zoho Books, India edition (zoho.com/in/books). Zoho Invoice shares the same sales screens but has no IRP e-invoicing, so Zoho Books is the benchmark.

**Scope.** This file covers the screens a firm uses to bill a client and collect money. Those are: the Invoices list and invoice page, the New Invoice form, sending, sharing and printing, recording payments (offline, by card and TDS-only), write-off, void, clone and delete, retainer (advance) invoices, progress invoices raised from a quote, recurring invoices, payment reminders, online payment gateways and payment links, the Payments Received list and its forms (invoice payment, customer advance and refund), credit notes as far as they touch invoices, GST e-invoicing (IRN and QR), the customer portal and public invoice link, customer statements, the receivables reports (aging, payments received, time to get paid), WhatsApp sending, and the Android and iOS apps. Quotes themselves, items, bills and banking belong to other modules and are mentioned only where they feed invoices. The file describes Zoho's real product. It does not describe or design ArchCRM.

**How to read the evidence.** Every screenshot below is an element screenshot of a figure on Zoho's own help pages, or of a store-listing image on the App Store or Google Play. Help-centre figures come from different years, so some show the older red-button interface and some show the current blue interface. Where the two differ, the text says which is which, and the current one is the target. Nothing was signed into. No trial was started. "Figure NN" in the text means the file `img/invoices-payments-NN-*.png`.

---

## 1. Sources checked

All of these were opened on 20 December 2026 with headless Chromium or WebFetch.

| # | URL | What it confirmed |
|---|---|---|
| S1 | https://www.zoho.com/in/books/help/invoice/ | Create-invoice field list in order, invoice types (regular, recurring, retainer), "I have received the payment" split payment, Save as Draft / Save and Send / Save and Send Later scheduling, import (CSV/TSV/XLS, 10 MB, encoding, delimiter, auto-number, map fields, preview), header rows, bulk line-item update, Quick Create. Plan limits per year (Free 1,000 to Elite 1,00,000). |
| S2 | https://www.zoho.com/in/books/help/invoice/other-actions.html | Edit, header rows, Mails / SMS menu, Mark as Sent, Share Invoice Link (visibility, expiry, 90-day default, secure link), customer accept/decline/pay through a public link, verify identity, print, additional charges, discount levels, clone, attach (5 files of 5 MB on this page; the newer popover says 10), void and Convert to Draft, write-off and Cancel Write Off, export fields, bulk update, bulk PDF and ZIP download, SEZ/export endorsement. Figures used: 06–19. |
| S3 | https://www.zoho.com/in/books/help/invoice/record-payment-for-invoice.html | Online payment, gateway selection on the invoice, Charge Customer (gateways that support it), Record Offline Payment, partial payment, TDS-only payment. Figures 20–23. |
| S4 | https://www.zoho.com/in/books/help/invoice/payments-received.html | Payments tab on the invoice, hover pencil/delete on a payment row, Payments Received preferences and custom fields. Figure 24. |
| S5 | https://www.zoho.com/in/books/help/invoice/delete-invoice.html | Delete needs payments removed first, cannot be undone, ••• > Delete > "Delete it". Figure 05. |
| S6 | https://www.zoho.com/in/books/help/invoice/invoice-preferences.html | Invoice preferences (sent-invoice editing, expense receipts, order number source, payment notifications, thank-you note), approvals, fields, buttons. Figure 31. |
| S7 | https://www.zoho.com/in/books/help/invoice/bill-of-supply.html | Bill of Supply from the split arrow next to + New. |
| S8 | https://www.zoho.com/in/books/help/payments-received/ and basic-functions.html, functions.html, manage-payments.html, other-actions.html, preferences.html | Payment types, record and split payment, over/excess payment, Pay full amount, Clear applied amount, Pay in Full, refunds, import, customer advance with GST, apply advance to invoice, notify via SMS, receipt template, filters, custom views, sort, column chooser, refresh, edit/PDF/print/mail/attach/delete, bulk actions, bulk update, export. Figures 33–41, 69. |
| S9 | https://www.zoho.com/in/books/help/retainer-invoice/ and basic-functions.html, functions.html, manage-retainer-invoice.html, preferences.html | Enable retainers (Unearned Revenue account), create, record payment, charge, partial payment, import, apply to invoices, multiple retainers, collect from quote, portal, projects, refund, comments, template, reports, statuses (Draft, Sent, Paid, Drawn, Partially Drawn, Pending Approval, Approved, Void). Figures 26, 42–45, 73, 80. |
| S10 | https://www.zoho.com/in/books/help/recurring-invoice/ and ri-createsend.html, manage-ri.html, ri-details.html | Enable, create profile (Repeat Every, custom), child invoices, generation at 6 AM organisation time, Next Invoice tab, record payment from the profile, Create Invoice manually, Stop and Resume. Figures 46, 47, 75. |
| S11 | https://www.zoho.com/in/books/help/quote/progress-invoice.html, quote/convert-to-inv.html | Progress invoicing from an accepted quote: four options, % or currency toggle, Partially Invoiced status, amount-based variant, Progress Invoice Summary report. Text only; the page's figures did not load, so these items are listed as unevidenced. |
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
| S22 | https://www.zoho.com/in/books/help/settings/customization/custom-views.html | Views dropdown sections (Favorites, Default Filters, user views), search inside the dropdown, New View fields, star to favourite, sharing. Text, plus figures 38 and 44 for the dropdown itself. |
| S23 | https://www.zoho.com/in/books/help/contacts/other-actions.html | Customer Statement tab, period, print/PDF/email, "Attach unpaid invoices list", bulk send statements, Stop all Reminders. Figure 58. |
| S24 | https://www.zoho.com/in/books/help/integrations/whatsapp/integrate-with-whatsapp.html | WhatsApp sending of invoices, receipts, statements and reminders; templates; opt-out. Figures 61, 78. |
| S25 | https://apps.apple.com/in/app/id710446064 | iOS app: listing text and screenshots (invoice detail, dashboard). 4.8 stars from 6.2K ratings in India. Figures 63, 64. |
| S26 | https://play.google.com/store/apps/details?id=com.zoho.books&hl=en_IN&gl=IN | Android app "Zoho Books - GST Accounting": phone and tablet screenshots (tablet invoice list and detail, dashboard, customer portal). Figures 62, 65, 66. |

Not checked: YouTube walkthroughs (not needed once the help figures covered each screen), the Invoice list "Payment Summary" strip in a current screenshot (see section 8), and the in-app invoice templates gallery. Anything marked **unverified** in this file comes from memory of the product and needs a signed-in check.

---

## 2. Screen-by-screen walkthrough (desktop web)

### 2.0 Global frame (shared by every screen in the module)

- **How you get there.** Left sidebar > **Sales** group > **Invoices** (or Retainer Invoices, Recurring Invoices, Payment Links, Payments Received, Credit Notes). Shortcut Shift+I opens Invoices and Shift+R opens Payments Received (S21). URL pattern (unverified): `books.zoho.in/app/<orgId>#/invoices`, `#/invoices/<id>`, `#/invoices/new`, `#/paymentsreceived`.
- **Sidebar.** In the current UI the Sales group lists Customers, Quotes, Retainer Invoices, Sales Orders, Packages, Shipments, Invoices, Payment Links, Payments Received, Recurring Invoices, Sales Returns and Credit Notes. The highlighted Invoices entry shows a small "+" that creates an invoice directly (whether it appears on hover for other entries is unverified). The sidebar collapses with a "<" at its foot.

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

**View picker ("All Invoices ▾").** It has three sections (S22): Favorites (starred), Default Filters (system statuses, which cannot be edited) and user-created views, with a search box at the top and "+ New View" at the bottom. The e-invoicing page names two India-only default filters: "Pushed for e-Invoicing" and "Yet-to-be pushed for e-Invoicing". The full list of default invoice filters is not in a screenshot. From memory (unverified): All, Draft, Locked, Pending Approval, Approved, Customer Viewed, Partially Paid, Unpaid, Overdue, Paid, Void, Debit Note, Write Off. The equivalent dropdowns for Payments Received and Retainer Invoices are evidenced (figures 38, 44) and share the same design.

**Sorting and columns.** Clicking a column header sorts it, and an arrow shows the direction. A second click reverses it (S8, figure 39 shows "DATE ▲" in red). A table icon at the left of the header row opens a column chooser with checkboxes and drag handles. Columns marked ** cannot be unticked (figure 40, documented for Payments Received and Retainer Invoices, and stated by S10 for Recurring Invoices).

**More (⋮ at top right, no selection).** Import Invoices, Export Invoices, Export Current View, Refresh List, preferences (S1, S2, S9). Export opens the modal in figure 19.

![Export modal: Select Module, Select Status, Date Range, Fields in Export File (template), Export As CSV/XLS/XLSX, include PII, password (Zoho help, invoices)](img/invoices-payments-19-invoices-export-dialog.png)

**Summary strip.** The current Invoices list shows a "Payment Summary" strip above the table with Total Outstanding Receivables, Due Today, Due Within 30 Days, Overdue Invoice and Average No. of Days for Getting Paid. This is from memory. No help figure shows it, so it is listed as unevidenced (section 8, U-01).

**States.**
- Empty: not shown in any figure (unverified: an illustration, "It's time to get paid!", and a "New Invoice" button).
- Loading: unverified.
- No results for a filter: unverified.
- Long customer names wrap to two lines in the table (figure 02, "Mr. Manoj Ramasamy").

**Keyboard (S21).** N new invoice · Option+M email selected · Option+D download selected as PDF · Option+I import · Option+E export · Option+A select all · / search · Shift+? shows the shortcut sheet.

### 2.2 Invoice detail page

**Purpose.** Read one invoice, see what to do next and act on it. **Path:** click a row. The page opens in the right pane next to the narrow list.

**Header.** In the newest UI a small grey line "Location: Head Office" (older UI: "Branch: Head Office") sits above the invoice number in large bold type (figures 05, 25). At the top right are "Attach File(s)" (paperclip, with a blue count badge when files exist), "Comments & History", and × to close the pane and return to the full list.

**Action toolbar, left to right (figures 06, 25, 79).** The newest labels are:
- **Edit** (pencil)
- **Send ▾**, or "Mails / SMS ▾" in the older UI. The menu has Send Mail, Send SMS and Send Snail Mail (figure 07). In the newest UI WhatsApp is a step of Send (figure 61).
- **Share** (opens Share Invoice Link)
- **Reminders ▾**: Send Now, Stop Reminders, Expected Payment Date (figure 27). This button only appears once the invoice is sent (figure 08 has none).
- **PDF/Print ▾**: PDF, Print, Print Delivery Note, Print Packing Slip (figure 12)
- **Record Payment ▾**: Record Payment, Charge Customer, Write Off (figure 16)
- **··· / ⋮ (More)**. In the newest UI there may also be custom buttons ("Custom Button 2 ▾") and icons for approval and comments (figure 27).

![Invoice detail toolbar: Edit, Mails / SMS, Share, Reminders, PDF / Print, Record Payment, ••• and the "Record Offline Payment" call to action (Zoho help, invoices)](img/invoices-payments-06-invoice-detail-toolbar.png)

**More menu (figures 05, 13, 15).** Make Recurring · Create Credit Note · Create Debit Note · Add e-Way Bill Details · Clone · Void · (divider) · View Journal · Delete · (divider) · Invoice Preferences · Page Tips. The India edition adds Associate IRN Details once e-invoicing is on (S13). The older menu (figure 73) also had Send Snail Mail, Share Invoice Link, Use Credits, Use Retainers, Mark as Sent, Print Delivery Note and Print Packing Slip, which have since moved to their own buttons.

![Split view: narrow invoice list with statuses, open invoice with toolbar and ••• menu (Make Recurring … Delete, Invoice Preferences, Page Tips), reminder banner, online-gateway card, approvers line and PDF preview with "Sent" ribbon and CGST/SGST columns (Zoho help, delete invoice)](img/invoices-payments-05-invoice-detail-more-menu.png)

**"What's next" banner.** Below the toolbar sits a card that changes with the invoice's state:
- Draft: an envelope icon, "Send the invoice", "Invoice has been created. You can email it to your customer or mark it as sent.", and the buttons **Send Invoice** and **Mark as Sent** (figure 08).
- Sent or overdue, newest UI: "✦ WHAT'S NEXT? Payment is overdue. Send a payment reminder or record payment.", where both phrases are links, plus a blue **Record Payment** button (figure 25). The sent-but-not-due version reads "Record payment for this invoice: If you've received a partial or full payment towards this invoice, you can record it." (figure 27).
- A line about gateways: "Get paid faster by setting up online payment gateways. Set Up Now". In the older UI it read "Get paid faster with online payment gateways", with chips for the enabled gateways (Paytm, WorldPay…), a "Change" link and a **Record Offline Payment** split button (figures 06, 16).
- **Credits Available : ₹7,600.00 >**. The chevron expands an inline apply-credits table (figure 25). The older UI showed a yellow strip with three cells: "Credits Available · Apply Now", "Retainers Available · Apply Now" and "Unbilled Expenses available · Add Now" (figure 26).
- A reminder banner: "Payment Reminder: 13 Nov 2020 · Stop Reminders" (figure 05).
- An approvals line: "APPROVERS: [avatar] View History" (figure 05).

![Newest invoice page: "Location: Head Office", Send / Share / Reminders / PDF/Print / Record Payment, "Credits Available : ₹7,600.00 >", WHAT'S NEXT line and blue Record Payment (Zoho help, credit notes)](img/invoices-payments-25-invoice-credits-available.png)

![Draft invoice banner "Send the invoice" with Send Invoice and Mark as Sent (Zoho help, invoices)](img/invoices-payments-08-invoice-draft-mark-as-sent.png)

**e-Invoice strip (India, e-invoicing on).** A strip under the banner reads "e-Invoice [YET TO BE PUSHED]: Push this invoice to the IRP to generate an IRN", with a card "Push to IRP" and a red **Push to IRP** button (figure 50). After a push, the pill turns green: "[PUSHED] An IRN and a QR code has been generated · Copy IRN" with a **Cancel e-Invoice** button (figure 52). Other strip statuses are Push Initiated, Failed, Cancelled, Marked as Cancelled and Manually Pushed (S13).

**PDF preview.** The body shows the invoice rendered in its template: a coloured corner ribbon with the status (blue "Sent", grey "Draft", green "Paid"), and a **Customize ▾** button at the preview's top right for template actions (figures 50, 80). The preview carries the organisation, GSTIN, Bill To and Ship To, "Place Of Supply: Kerala (32)", the item table with CGST and SGST (or IGST) columns, Sub Total, tax lines, Total, "Payment Made (-) …" in red, Balance Due, "Total In Words" and Authorized Signature (figure 74). With e-invoicing the IRN, Ack No. and Ack Date print in a block at the bottom (figure 79). A toggle "Show PDF View" switches to a field view. The help text documents it for quotes (S11). For invoices it is unverified.

![TAX INVOICE PDF: header grid, Place Of Supply, Task (hours) table and Item (qty with units) table with IGST %, "Total In Words: Indian Rupee Twenty-Four Thousand Four Hundred Eighty-Five Only", Payment Made (-), Balance Due, Authorized Signature (Zoho help, retainers)](img/invoices-payments-74-invoice-pdf-tax-invoice-in-words.png)

![Paid invoice preview: green "Paid" ribbon, Customize ▾, Payment Made (-) 30.00 and Balance Due 0.00 (Zoho help, retainers)](img/invoices-payments-80-invoice-after-retainer-applied.png)

**Payments, comments, history.** In the older UI, tabs above the preview were COMMENTS & HISTORY and PAYMENTS RECEIVED (1). The payments table had DATE, PAYMENT #, REFERENCE#, PAYMENT MODE and AMOUNT, and the payment number was a link (figure 24). Hovering a payment row shows a pencil (edit) and a bin (delete) (S4). The history lists system events with a timestamp, for example "Invoice created from recurring invoice … Email sending failed as no contact persons were associated by Zoho Books", with "+ Add Comment" below (figure 26). In the newest UI, "Comments & History" opens as a side panel from the top-right link (figures 06, 25).

![Payments Received tab on an invoice: Date, Payment #, Reference#, Payment Mode, Amount (Zoho help, older UI)](img/invoices-payments-24-invoice-payments-tab.png)

**Attachments popover (figure 14).** Clicking "Attach File(s)" opens a popover listing each file as a card: PDF icon, name, size, and "Download | Remove | Delete". Below that are the limit text ("You can upload a maximum of 10 files, 5MB each"), three tiles (**Drag & drop**, **Cloud**, **Documents**) and a toggle **Display attachment(s) in client portal and emails**. Remove takes the file off the invoice but keeps it in Documents. Delete erases it (S2).

![Attach File(s) popover: file card with Download / Remove / Delete, limit text, Drag & drop / Cloud / Documents tiles, portal-and-email toggle (Zoho help, invoices)](img/invoices-payments-14-invoice-attach-popover.png)

**Void (figure 15).** More > Void asks for a reason and then "Void it" (S2; the reason dialog is not in a figure). A void invoice drops out of reports. To bring it back, use **Convert to Draft** with a reason.

![More menu with Void highlighted (Zoho help, invoices)](img/invoices-payments-15-invoice-void-menu.png)

**Write Off (figures 16–18).** Record Payment ▾ > Write Off opens an "Invoice Write Off" modal: an inline calendar for the write-off date (future dates greyed out), a required **Reason*** box, and the buttons **Write it off** and **Cancel**. Afterwards the toolbar shows **Cancel Write Off**, which reverses it. The written-off amount goes to the Bad Debt account.

![Record Payment ▾: Record Payment, Charge Customer, Write Off; "Credits Available … Apply Now"; gateway chips; Record Offline Payment split button (Zoho help)](img/invoices-payments-16-invoice-write-off-menu.png)

![Invoice Write Off modal: date calendar, Reason*, Write it off / Cancel (Zoho help)](img/invoices-payments-17-invoice-write-off-confirm.png)

![Written-off invoice toolbar with Cancel Write Off (Zoho help)](img/invoices-payments-18-invoice-cancel-write-off.png)

**Clone (figure 13).** More > Clone opens New Invoice pre-filled from the source.

![More menu with Clone highlighted, preview header "Invoice # INV-000116, Balance Due ₹25,960.00" (Zoho help)](img/invoices-payments-13-invoice-clone-menu.png)

**Delete (figure 05).** More > Delete, then confirm with "Delete it". Delete is blocked while payments are recorded against the invoice, and it cannot be undone (S5).

**Print and PDF (figure 12).** PDF/Print ▾ > PDF downloads the file. Print opens a preview and then the browser print dialog.

![PDF / Print ▾ menu: PDF, Print, Print Delivery Note, Print Packing Slip (Zoho help)](img/invoices-payments-12-invoice-pdf-print-menu.png)

### 2.3 New Invoice form (and Edit)

**Path:** + New on the list, **C then I** from anywhere, the "+" next to Invoices in the sidebar, or Quick Create (S1, S21). The form takes the full page, with a document icon and the title "New Invoice".

**Header band (light grey, figure 04).**
1. **Customer Name*** (red label = required): a searchable dropdown with a blue (newest) or red (older) search button that opens advanced customer search, and a currency pill such as "INR- Indian Rupee". Under the customer you get **BILLING ADDRESS** and **SHIPPING ADDRESS**, each with "New Address" or "CHANGE", the full Indian address with PIN code (figure 46), and "View Customer Details", which opens a side panel (figure 42).
2. **GST Treatment:** "Registered Business - Regular", with a pencil to change it. **GSTIN** with a pencil (figure 04).
3. **Place of Supply***: a state dropdown shown as "[MH] - Maharashtra" (figures 37, 46).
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

**Item table (S1; partly visible in figures 42 and 74).**
- Columns: Item Details · Quantity · Rate · Discount · Tax · Amount, with HSN/SAC under the item name. In the price-list case there is an "Apply Price List" link under Rate. Where stock is tracked, the available quantity shows under Quantity.
- Each row has a drag handle on the left and copy and remove icons on the right (figure 42). A row ⋮ offers **Insert New Header**.
- Below the table: **+ Add New Row ▾**, whose arrow menu has **New Header**, and **Add Items in Bulk**. "Bulk Actions" offers Bulk Update Line Items (project, account) and Show Additional Information.
- Header rows group lines (for example "Carpentry"). Removing a header leaves its lines in place (S2).
- Discount sits at line level or invoice level, depending on settings (figure 32).

**Totals block (S1, S20).** Sub Total · Discount (invoice level) · tax lines (CGST/SGST or IGST, shown separately) · **Shipping Charges**, with "Apply Tax on Shipping Charge" · **Adjustment** (negative to reduce) · TDS/TCS selector (India) · Round Off · **Total ( ₹ )**. With Payment Retention on there is also "Configure Retention" under Total. The TDS/TCS and round-off controls are not in any figure (unverified).

**Footer fields.**
- **Customer Notes** and **Terms & Conditions** text boxes.
- **Attach File(s) to Invoice**.
- The payment options block "Select an online payment option to get paid faster", with card logos and a "⚙ Payment Gateway" link. Each connected gateway is a checkbox tile, for example "Zoho Payments [Recommended]" (figure 54). Under the tiles is a checkbox **Allow customer to make partial payments for this invoice.**
- **I have received the payment**. Ticking it shows a payment table (method, deposit account, "+ Add Split Payment"), and the invoice saves as Paid (S1).

![Invoice form payment options: "Select an online payment option to get paid faster", Zoho Payments tile with "Recommended", "Allow customer to make partial payments for this invoice." (Zoho help, Zoho Payments)](img/invoices-payments-54-invoice-gateway-checkbox.png)

**Save bar (sticky footer).** **Save as Draft** · **Save and Send ▾**, whose arrow has "Save and Send Later" to schedule a send date on a Schedule Mail page · **Cancel**. Shortcuts: Option+S saves and sends, Option+P saves and prints (S21).

**Settings that change this form.**
- Discounts: Settings > General > "Do you give discounts?" with I don't give discounts / At Line Item Level (plus "Discount exclusive of tax" or inclusive) / At Transaction Level (figure 32).
- Additional charges: Shipping Charges and Adjustment are turned on or off in the same place (S2).

![General preference "Do you give discounts?" with At Line Item Level and "Discount exclusive of tax" (Zoho help, invoices)](img/invoices-payments-32-settings-discount-preference.png)

**Validation (S13, S19).** Required labels are red with a *. A pushed e-invoice locks its mandatory fields. An invoice converted from a quote cannot change customer. Default payment terms cannot be deleted.

### 2.4 Sending: email, SMS, snail mail, WhatsApp, link

- **Send Mail** opens an "Email To <customer>" composer: From (?) dropdown, Send To as chips, Cc, Bcc link, Subject pre-filled from the template, and a rich-text toolbar (Normal Text ▾, bold, italic, underline, strike, lists, indent, link, image). The body comes from the email template. Under it are the checkboxes **Attach Customer Statement** and **Attach Invoice PDF**, the PDF chip, and "Attach File(s) ▾" (figure 28 shows the reminder version of the same composer).
- **WhatsApp** (current UI). A stepper at the top reads "✓ Email > WhatsApp". It has Send To* chips, **Message template*** ("Invoice Notification"), Attachment Name ("INV-000001.pdf") and a live phone **Preview** of the bubble with the PDF and text. A note says the real length varies with placeholders. Buttons: Send, Cancel (figure 61).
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

**Path:** Record Payment ▾ > Record Payment, or the **Record Offline Payment** / **Record Payment** call to action (figure 20). The form opens as a full page titled "Payment for INV-000114".

![Record Payment ▾ with Record Payment highlighted and the Record Offline Payment split button (Zoho help)](img/invoices-payments-20-invoice-record-payment-menu.png)

**Older layout (figure 21), single column.**
- Customer Name* is greyed and locked, with "View Customer Details". Payment #* is auto-numbered, with a gear.
- A framed box holds **Amount Received(INR)*** (prefilled with the balance), "PAN: Add PAN", **Bank Charges (if any)**, and **Tax deducted?** with the radios No Tax deducted / Yes, TDS (Income Tax).
- Then **Payment Date***, written out as "Monday, August 17, 2020", **Payment Mode** (Cash ▾), **Deposit To*** (ABN Savings ▾), **Reference#**, **Notes**, **Attach File(s)** (Upload File ▾, "maximum of 5 files, 5MB each"), and the checkbox **Notify via SMS**.
- Buttons: **Record Payment** and **Cancel**.

![Payment for INV-000114: locked customer, Payment #, Amount Received (INR), PAN, Bank Charges, Tax deducted? radios, Payment Date, Mode, Deposit To, Reference#, Notes, attachments, Notify via SMS (Zoho help)](img/invoices-payments-21-invoice-record-payment-form.png)

**Newest layout (figure 22), two columns.**
- A dark pill "Patricia B's Details >" on the right opens the customer panel.
- When **Yes, TDS (Income Tax)** is chosen, two more fields appear: **Amount Withheld*** and **TDS Tax Account*** ("Advance Tax").
- New fields: **Payment Received On** (dd/MM/yyyy) next to Payment Date.
- Buttons: **Save as Draft** · **Save as Paid** (blue) · **Cancel**.
- Entering **0** as Amount Received with only a TDS amount records a TDS-only payment and leaves the invoice Partially Paid (S3).
- Entering less than the balance records a partial payment.

![Newest payment form with "Yes, TDS (Income Tax)": Amount Withheld and TDS Tax Account, Payment Received On, Save as Draft / Save as Paid (Zoho help)](img/invoices-payments-22-invoice-record-tds-only.png)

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

**List (figure 33).** "All Received Payments ▾" view picker, red + New, a refresh icon, and a list/table toggle.
- In the narrow list each card has: customer, amount; date, mode; invoice number, type (Invoice Payment, Retainer Payment or Customer Advance).
- In the full table (figure 39) the columns are DATE · PAYMENT # · REFERENCE NUMBER · CUSTOMER NAME · INVOICE# · MODE · AMOUNT · TYPE · UNUSED AMOUNT. Types and unused amount can be turned on in the column chooser (figure 40).
- The view picker's default filters are All Payments, Retainer Payments and Invoice Payments, plus "+ New Custom View" (figure 38).

![Payments Received split view: list cards with type labels; payment receipt preview with GSTIN, PAYMENT RECEIPT, green Amount Received box (Zoho help)](img/invoices-payments-33-pr-list-and-detail.png)

![All Received Payments ▾: All Payments, Retainer Payments, Invoice Payments, + New Custom View (Zoho help)](img/invoices-payments-38-pr-filter-dropdown.png)

![Payments bulk bar: PDF, Print, Email, Delete, Bulk Update, "4 Payments Received Selected"; sorted DATE column (Zoho help)](img/invoices-payments-39-pr-bulk-actions.png)

![Column chooser with drag handles and mandatory ** columns, Save / Cancel (Zoho help)](img/invoices-payments-40-pr-customize-columns.png)

**Payment detail.** A receipt preview with the organisation, GSTIN, "PAYMENT RECEIPT", Payment Date, Reference Number, Payment Mode and a green "Amount Received Rs.49,000.00" box (figure 33). The toolbar has pencil, PDF, print, mail, paperclip, and Delete, or More ▾ when there is an excess amount, with Refund, Notify via SMS and Delete (figure 69, S8). The template can be changed at the bottom of the receipt.

![Payment receipt toolbar: edit, PDF, print, mail, attach, Delete (Zoho help)](img/invoices-payments-69-pr-detail-toolbar.png)

**Record Payment page (figures 34–36).** Shortcut C then 1.
- Two tabs at the top: **Invoice Payment** | **Customer Advance**.
- Invoice Payment fields: **Customer Name*** · **Amount*** (currency prefix "INR") with **Bank Charges (if any)** next to it and a checkbox **Pay full amount (Rs.178180.00)** under it · **Payment Date*** · **Payment #*** (locked, gear) · **Payment Mode** · **Deposit To*** · **Reference#** · custom fields (for example "Payments Received ID") · **Tax deducted?** with the checkbox "Yes, the customer has deducted tax." and an account dropdown.
- **Unpaid Invoices** table: Date (with "Due Date: …" under it) · Invoice Number · Invoice Amount · Amount Due · **Withholding Tax** (input) · **Payment** (input) · a **Pay in Full** link per row · **Clear applied amount** at the top right · the footnote "**List contains only SENT invoices" · a Total row.
- Summary box (beige): Amount Received · Amount used for payments · Amount Refunded · "⚠ Amount in excess: Rs. 10000.00" in red.
- Footer: **Notes (Internal use. Not visible to customer)** · Attach File(s) · **Notify via SMS** · a thank-you-note option (S8) · Save / Cancel. Excess money is saved as an over-payment (unused amount) on the customer.

![Record Payment: Invoice Payment / Customer Advance tabs, Amount with INR prefix, Bank Charges, Pay full amount, Payment #, Mode, Deposit To, Reference, custom field, Tax deducted (Zoho help)](img/invoices-payments-34-pr-new-header.png)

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
- **Form (figure 42).**
  - Title "Retainer Invoice for <project>" or "New Retainer Invoice".
  - Customer Name* with search and a currency badge, View Customer Details, and BILLING ADDRESS with CHANGE.
  - **Retainer Invoice Number*** ("RET-00018", gear) · Reference# · **Retainer Invoice Date*** · **Project Name** (clearable).
  - A simple table of Description · Tax ("Select a Tax") · Amount. Rows have drag handles and copy and delete icons. Below the table: "+ Add another line", Sub Total and Total.
  - Shipping and adjustment are not offered (S2).
- **Statuses (figure 44).** All, Draft, Pending Approval, Approved, Sent, Paid, Partially Drawn, Drawn, Void.
- **Apply to invoices (figure 43).** The "Apply Retainers from RET-00001" modal shows Balance, then for each open invoice: INVOICE NUMBER, INVOICE DATE, INVOICE AMOUNT, INVOICE BALANCE and AMOUNT (input). The footer shows Amount and "Retainer Amount Available". A note says any tax on the retainer will be reversed. Save / Cancel. An "Invoices Applied" tab lists applications, each with a delete icon (S9).
- **From a quote (figure 45).** The checkbox "Create a retainer invoice for this quote automatically" with "Percentage to be collected [10] %". When the customer accepts the quote, the retainer is created and the customer can pay at once (S9).
- **Refund.** More > Refund. A Refund History tab, statuses Partially Drawn or Drawn.

![Retainer invoice form: number with gear, reference, date, project, Description/Tax/Amount table, + Add another line (Zoho help)](img/invoices-payments-42-retainer-new-form.png)

![Apply Retainers modal: per-invoice amounts, Retainer Amount Available, tax-reversal note (Zoho help)](img/invoices-payments-43-retainer-apply-to-invoices.png)

![All Retainer Invoices ▾ default filters (Zoho help)](img/invoices-payments-44-retainer-status-filter.png)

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

- **New Recurring Invoice (figure 46).**
  - Customer header as on invoices.
  - **Profile Name*** · Order Number · **Repeat Every*** (Week, Month, Year, Custom) · **Start On** · **Ends On**, or the checkbox **Never Expires** · **Payment Terms**.
  - Items, notes and terms as on an invoice. Save / Cancel.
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

![New Recurring Invoice: Profile Name, Repeat Every, Start On, Ends On / Never Expires, Payment Terms (Zoho help)](img/invoices-payments-46-recurring-new-form.png)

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
- **Associate IRN Details** (More). Fetch IRN, which needs a GST portal OTP if the session has expired, or Associate IRN Manually (IRN, Ack No., Ack Date). The latter shows status Manually Pushed, and a delete icon resets it to Yet to be Pushed.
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

![Customer payment page: invoice card with Amount to Pay (Change), Credit Card / Debit Card / Net Banking / Wallet / UPI, auto-charge consent, PROCEED TO PAYMENT (Zoho help, Razorpay)](img/invoices-payments-55-customer-pay-method-page.png)

![New Payment Link form (Zoho help)](img/invoices-payments-53-payment-link-new-form.png)

### 2.14 Customer portal

- **Home (figure 57).** "Hello <name>!"
  - A Balance Summary per currency with Available Credits and Balance Payable ("₹4,720.00 Pay →", "Number of Invoices : 1").
  - Last Payment Made, Pending Approvals (Quotes), My Details (View More), and Shared Documents. Shared Documents has an empty state reading "Documents that are shared between you and <org> will appear here." and an Upload Documents link.
- **Invoices (figure 56).**
  - Tabs **Invoices | Retainer Invoices**, "Show: All Invoices ▾", "Sort By: Date ▾".
  - Columns: Invoice #, Reference#, Date, Total, Status ("Overdue by 48 days" in orange, "Paid" in green).
  - A blue **Pay Now** button on each unpaid row.
- **Paying from the portal (figure 70).** A payment card. Partial amounts are allowed only if the invoice allows them (S17).
- **Other portal features.** Payments Made with receipts, Statements, and a viewed notification back to the business.

![Portal invoices list with Pay Now per unpaid invoice (Zoho help)](img/invoices-payments-56-portal-invoices-list.png)

![Portal home: Balance Summary by currency with Pay →, Last Payment Made, Pending Approvals, Shared Documents empty state (Zoho help)](img/invoices-payments-57-portal-home.png)

![Portal payment card with Amount to Pay (change) and gateway note (Zoho help)](img/invoices-payments-70-portal-pay-invoice-card.png)

### 2.15 Customer statement

The Customer page has a **Statement** tab (figure 58):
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
  - Payment Retention (early access) also appears here.
  - A sticky Save button.
- **Payment Terms (figure 76).** A list with Active status, "+ New Payment Term", and a modal with Term Name* and Due After* [n] Days. The row menu has Edit, Set As Default, Mark as Inactive and Delete. The default term cannot be deleted, and a term in use by a customer cannot be deleted (S19).
- **Reminders.** See 2.6. **Templates** (PDF, email, WhatsApp) live under Customisation.

![Settings > Invoices General tab (Zoho help)](img/invoices-payments-31-settings-invoice-preferences.png)

![New Payment Term modal over the Payment Terms settings list (Zoho help)](img/invoices-payments-76-settings-new-payment-term.png)

---

## 3. Phone and tablet apps

The evidence here is store-listing screenshots (S25, S26). The store images are marketing frames, but they show real app screens. Screens that do not appear in the listings (the invoice form on phone, the record-payment sheet, swipe actions) are marked unverified.

**Navigation pattern.**
- Android uses a hamburger drawer ("≡ Zylker Corp") and a bell, with top tabs **Dashboard | Announcements | Help** on the home screen (figure 65).
- iOS uses an organisation switcher ("Sweets and Restaurant ▾"), a bell and the same three tabs (figure 64).
- Creation happens through **Quick Create** tiles on the dashboard (Invoice, Customer, Expense, Quote on iOS; Customers, Invoices, Expenses, Items on Android) and a black **+** floating button on lists (figure 62).

**Dashboard.**
- Total Receivables with an amount and a ▾ that expands the breakdown, and Total Payables.
- Red-tinted tiles "43 Overdue Invoices >" and "66 Overdue Bills >".
- A Cash Flow chart with "This Fiscal Year ▾".
- INR amounts use Indian grouping, for example "₹5,231.00" (figure 65).

![iPhone dashboard: org switcher, Total Receivables, Overdue Invoices tile, Quick Create Invoice / Customer / Expense / Quote, Cash Flow (App Store)](img/invoices-payments-64-iphone-dashboard-receivables.png)

![Android phone dashboard in INR with Overdue Invoices tile and Quick Create (Google Play)](img/invoices-payments-65-android-phone-dashboard-inr.png)

**Invoice list (Android tablet, figure 62; the phone uses the same list full width).**
- Title "Invoices", a search icon, ··· and a sort icon.
- Segmented tabs **All | Unpaid | Overdue | ▾**, where the ▾ opens more views.
- Each row: customer name and amount, "17 Sep 2024 • INV-000007", "Due: ₹1,120.00", and a coloured status (DUE TODAY blue, PAID green, OVERDUE BY 9 DAYS red).
- A black + FAB at the bottom right.

**Invoice detail.**
- Tablet (figure 62): the right pane has a header with "Invoice", pencil, **WhatsApp**, mail, PDF and ⋮ icons. Below it: number, status pill (PAID), customer link, Balance Due, and a paperclip. Tabs **DETAILS | PAYMENTS (1) | COMMENTS & HISTORY**. The details show Invoice Date, Terms and Due Date, items with HSN/SAC, Sub Total, CGST6 and SGST6, Total, "Payment Made (-) ₹560.00" in red, Balance Due and Template.
- iPhone (figure 63): a back arrow, "Invoice Details" and a history icon. A green success badge "You got fully paid! $1,180.00". A customer card with initials avatar and phone, opening to the customer. A "1 Payment Received >" row. Invoice# and Invoice Date. "Items (2)" with description and qty × rate. Subtotal and Total. A floating **View PDF** pill. A bottom action bar: **Share Invoice Link**, PDF, Print, ···.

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
| Fields | Custom fields per module (Invoices, Payments Received, Retainers): label, data type, PII handling, mandatory, show in PDFs. Fields render inline on forms. | S4 figures (text); custom field visible in figures 04, 34 |
| Views | Custom views with criteria, columns, favourite star, sharing (Only Me, Selected Users & Roles, Everyone), plus search inside the dropdown. | S22; figures 38, 44 |
| Columns | Column chooser with drag reorder and mandatory columns. | Figure 40 |
| Numbering | Transaction series per invoice type and location, with a gear on the number field. | Figure 04 |
| Payment terms | Custom terms (Due After n days, end of month, end of next month), default term, inactive. | Figures 04, 76 |
| Reminders | Manual templates, automated reminders before or after the due date or expected date, recipients, enable toggle, any number of reminders. | Figures 29, 30 |
| Templates | PDF template editor with tabs General, Header & Footer, Transaction Details, Table, Total, Other Details. Signature, bank details, e-invoice QR and IRN, header placeholders. Email and WhatsApp templates. | Figure 51; S13, S24 |
| Discounts and charges | Line-level or transaction-level discount, tax-inclusive or exclusive. Shipping and Adjustment on or off. | Figure 32 |
| Approvals | No Approval, Simple, Multi-Level or Custom approval per module. Pending Approval and Approved statuses. Bulk Submit for Approval and Approve. | Figures 03, 05, 44 |
| Automation | Workflow rules (email alerts, field updates, webhooks, custom functions), custom buttons, validation rules, related lists, record locking. | Figures 27 (Custom Button), 31 (tabs) |
| Recurring behaviour | Draft / send / charge-and-send, apply excess payments and credit notes automatically. | Figure 67 |
| Portal | Attachments visible in portal and emails, partial payments per invoice, portal access per customer. | Figures 14, 54, 66 |

---

## 5. Checklist

Each item is one behaviour a tester can perform in the running product and mark Pass or Fail. The Evidence line cites the leader screenshot that shows it. Items for which no leader screenshot exists are in section 6, not here.

### 5.1 Invoices list
- [ ] **INV-001** Sales > Invoices opens a full-width table with columns Date, Invoice#, Order Number, Customer Name, Status, Due Date, Amount, Balance Due. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-002** A Location column appears when locations are enabled. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-003** Amounts show the ₹ sign, Indian digit grouping and two decimals (₹56,000.00). Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-004** Invoice# is a link that opens the invoice. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-005** Status shows as coloured uppercase text: Draft grey, Paid green, Overdue by N days red, Due Today blue, Pending Approval orange. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`, `img/invoices-payments-05-invoice-detail-more-menu.png`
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
- [ ] **INV-020** The list header has a view picker ("All Invoices ▾"), a + New button with a split arrow, and a toggle back to the full table. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-021** The search box reads "Search in Invoices ( / )" and the "/" key focuses it. Evidence: `img/invoices-payments-01-invoices-list-selected.png`
- [ ] **INV-022** Long customer names wrap to two lines without breaking the row layout. Evidence: `img/invoices-payments-02-invoices-bulk-update.png`
- [ ] **INV-023** Export opens a modal with Status, Date Range From/To, Fields in Export File template, Export As CSV/XLS/XLSX, Include PII and an optional password. Evidence: `img/invoices-payments-19-invoices-export-dialog.png`
- [ ] **INV-024** Under each pushed e-invoice the list offers "Copy IRN", which copies the IRN to the clipboard. Evidence: `img/invoices-payments-01-invoices-list-selected.png`

### 5.2 Invoice page: header, toolbar, menus
- [ ] **INV-025** The invoice page shows the location ("Location: Head Office") above the invoice number. Evidence: `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-026** The top right has Attach File(s), Comments & History, and × to close the pane. Evidence: `img/invoices-payments-06-invoice-detail-toolbar.png`
- [ ] **INV-027** The toolbar order is Edit, Send ▾, Share, Reminders ▾, PDF/Print ▾, Record Payment ▾, More. Evidence: `img/invoices-payments-06-invoice-detail-toolbar.png`, `img/invoices-payments-25-invoice-credits-available.png`
- [ ] **INV-028** A draft invoice's toolbar has no Reminders button. Evidence: `img/invoices-payments-08-invoice-draft-mark-as-sent.png`
- [ ] **INV-029** Send ▾ lists Send Mail, Send SMS, Send Snail Mail. Evidence: `img/invoices-payments-07-invoice-send-dropdown.png`
- [ ] **INV-030** PDF/Print ▾ lists PDF, Print, Print Delivery Note, Print Packing Slip. Evidence: `img/invoices-payments-12-invoice-pdf-print-menu.png`
- [ ] **INV-031** Record Payment ▾ lists Record Payment, Charge Customer, Write Off. Evidence: `img/invoices-payments-16-invoice-write-off-menu.png`
- [ ] **INV-032** More lists Make Recurring, Create Credit Note, Create Debit Note, Add e-Way Bill Details, Clone, Void, View Journal, Delete, Invoice Preferences, Page Tips, separated into groups by dividers. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`
- [ ] **INV-033** Custom buttons configured for invoices appear in the toolbar. Evidence: `img/invoices-payments-27-invoice-reminders-dropdown.png`
- [ ] **INV-034** Edit opens the invoice in the full form with all values filled in. Evidence: `img/invoices-payments-06-invoice-detail-toolbar.png`

### 5.3 Invoice page: next-step banner and preview
- [ ] **INV-035** A draft invoice shows "Send the invoice" with Send Invoice and Mark as Sent buttons. Evidence: `img/invoices-payments-08-invoice-draft-mark-as-sent.png`
- [ ] **INV-036** A draft offers Mark as Sent next to Send Invoice, and once an invoice is sent its toolbar gains Reminders ▾. Evidence: `img/invoices-payments-08-invoice-draft-mark-as-sent.png`, `img/invoices-payments-06-invoice-detail-toolbar.png`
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
- [ ] **INV-064** More > Clone is available on an invoice (S2: opens New Invoice pre-filled from the source). Evidence: `img/invoices-payments-13-invoice-clone-menu.png`
- [ ] **INV-065** Void is in the More menu. Evidence: `img/invoices-payments-15-invoice-void-menu.png`
- [ ] **INV-066** Write Off opens a modal with a date calendar and a required Reason. Evidence: `img/invoices-payments-17-invoice-write-off-confirm.png`
- [ ] **INV-067** The write-off calendar greys out future dates. Evidence: `img/invoices-payments-17-invoice-write-off-confirm.png`
- [ ] **INV-068** After "Write it off" the invoice toolbar shows Cancel Write Off in place of Record Payment and Reminders. Evidence: `img/invoices-payments-18-invoice-cancel-write-off.png`
- [ ] **INV-069** Cancel Write Off is a single toolbar button with a pencil-style icon. Evidence: `img/invoices-payments-18-invoice-cancel-write-off.png`
- [ ] **INV-070** Delete is in the More menu, separated from Clone and Void by a divider. Evidence: `img/invoices-payments-05-invoice-detail-more-menu.png`

### 5.5 New Invoice form
- [ ] **INV-071** Required labels show in red with an asterisk (Customer Name, Place of Supply, Invoice#, Invoice Date). Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-072** Customer Name is a searchable dropdown with a search button for advanced lookup. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-073** Picking a customer shows a currency pill. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`, `img/invoices-payments-46-recurring-new-form.png`
- [ ] **INV-074** Picking a customer shows the billing and shipping addresses, each with a link to change or add one. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`, `img/invoices-payments-46-recurring-new-form.png`
- [ ] **INV-075** Picking a customer shows the GST Treatment and GSTIN, each with a pencil to edit. Evidence: `img/invoices-payments-04-invoice-new-form-terms.png`
- [ ] **INV-076** Place of Supply is a state dropdown in the form "[MH] - Maharashtra". Evidence: `img/invoices-payments-46-recurring-new-form.png`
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
- [ ] **INV-088** Item rows have a drag handle to reorder, and copy and delete icons. Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-089** An "add another line" control adds a row. Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-090** Each row has a Tax dropdown ("Select a Tax"). Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-091** Sub Total and Total ( currency ) show under the item table. Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-092** The item line shows HSN/SAC. Evidence: `img/invoices-payments-62-android-tablet-invoice-list-detail.png`
- [ ] **INV-093** The discount setting offers no discount, line-item level (tax-exclusive or inclusive) or transaction level, and the form follows it. Evidence: `img/invoices-payments-32-settings-discount-preference.png`
- [ ] **INV-094** The payment options block lists connected gateways as checkbox tiles. Evidence: `img/invoices-payments-54-invoice-gateway-checkbox.png`
- [ ] **INV-095** A checkbox allows the customer to make partial payments for this invoice. Evidence: `img/invoices-payments-54-invoice-gateway-checkbox.png`

### 5.6 Sending and sharing
- [ ] **INV-096** Send Mail opens a composer with From, Send To chips, Cc, Bcc, Subject and a rich-text body pre-filled from the template. Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-097** The composer offers "Attach Invoice PDF" and "Attach Customer Statement". Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-098** The composer has Attach File(s) for extra files. Evidence: `img/invoices-payments-28-invoice-reminder-email-compose.png`
- [ ] **INV-099** Send continues to a WhatsApp step with recipient, message template, attachment name and a live phone preview. Evidence: `img/invoices-payments-61-whatsapp-send-invoice.png`
- [ ] **INV-100** The WhatsApp preview shows the PDF bubble and the filled-in template text. Evidence: `img/invoices-payments-61-whatsapp-send-invoice.png`, `img/invoices-payments-78-whatsapp-payment-reminder.png`
- [ ] **INV-101** Share opens "Share Invoice Link" with Visibility (Public, or Private and Secure). Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-102** Link Expiration Date defaults to 90 days ahead and says so. Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-103** The share modal has Generate Link and "Disable All Active Links" buttons. Evidence: `img/invoices-payments-09-invoice-share-link-dialog.png`
- [ ] **INV-104** The public link page shows Balance Due, Invoice # with View Invoice, Due Date, Status and a Pay Now button. Evidence: `img/invoices-payments-10-invoice-public-link-page.png`
- [ ] **INV-105** View Invoice on the public page asks the customer to verify their email before the full PDF shows. Evidence: `img/invoices-payments-11-invoice-public-verify-identity.png`
- [ ] **INV-106** The overdue status on the public page shows in orange. Evidence: `img/invoices-payments-10-invoice-public-link-page.png`

### 5.7 Recording payments
- [ ] **INV-107** Record Payment opens "Payment for <invoice#>" with Customer locked and a link to customer details. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-108** Payment # is auto-numbered, with a gear for numbering settings. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`, `img/invoices-payments-34-pr-new-header.png`
- [ ] **INV-109** Amount Received is prefilled with the balance due. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-110** Amount Received is editable, so a smaller amount can be entered (S3: saved as a partial payment). Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-111** Bank Charges (if any) is a separate field next to Amount Received. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-112** "Tax deducted?" offers No Tax deducted or Yes, TDS (Income Tax). Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-113** Choosing Yes, TDS reveals Amount Withheld* and TDS Tax Account*. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-114** Amount Received 0 with a TDS amount records a TDS-only payment. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-115** Payment Date, Payment Mode, Deposit To, Reference# and Notes are on the form. Deposit To is required. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`, `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-116** Payment Received On can be entered separately from Payment Date. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-117** Attachments are limited to 5 files of 5 MB each, and the hint says so. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-118** The payment form has a "Notify via SMS" checkbox. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-119** The newest form offers Save as Draft and Save as Paid. Evidence: `img/invoices-payments-22-invoice-record-tds-only.png`
- [ ] **INV-120** "PAN: Add PAN" lets the user add the customer's PAN from the payment form. Evidence: `img/invoices-payments-21-invoice-record-payment-form.png`
- [ ] **INV-121** Charge Customer shows the balance due, an editable amount and a required gateway choice, then Proceed. Evidence: `img/invoices-payments-23-invoice-charge-customer.png`

### 5.8 Payments Received module
- [ ] **INV-122** Payments Received lists each payment with customer, amount, date, mode, invoice number and type. Evidence: `img/invoices-payments-33-pr-list-and-detail.png`
- [ ] **INV-123** The type shows as Invoice Payment, Retainer Payment or Customer Advance. Evidence: `img/invoices-payments-33-pr-list-and-detail.png`
- [ ] **INV-124** The view picker offers All Payments, Retainer Payments, Invoice Payments and + New Custom View. Evidence: `img/invoices-payments-38-pr-filter-dropdown.png`
- [ ] **INV-125** Clicking a column header sorts by it, with an arrow showing the direction. Evidence: `img/invoices-payments-39-pr-bulk-actions.png`
- [ ] **INV-126** Selecting payments shows bulk PDF, Print, Email, Delete and Bulk Update with a count. Evidence: `img/invoices-payments-39-pr-bulk-actions.png`
- [ ] **INV-127** The column chooser lists columns with checkboxes and drag handles. Mandatory columns cannot be unticked. Evidence: `img/invoices-payments-40-pr-customize-columns.png`
- [ ] **INV-128** The column chooser can add Type and Unused Amount. Evidence: `img/invoices-payments-40-pr-customize-columns.png`
- [ ] **INV-129** The payment detail shows a receipt with organisation, GSTIN, "PAYMENT RECEIPT", date, reference, mode and a green Amount Received box. Evidence: `img/invoices-payments-33-pr-list-and-detail.png`
- [ ] **INV-130** The receipt toolbar offers Edit, PDF, Print, Email, Attach and Delete. Evidence: `img/invoices-payments-69-pr-detail-toolbar.png`
- [ ] **INV-131** New payment has Invoice Payment and Customer Advance tabs. Evidence: `img/invoices-payments-34-pr-new-header.png`
- [ ] **INV-132** A "Pay full amount (Rs.total)" checkbox under Amount shows the customer's whole outstanding balance. Evidence: `img/invoices-payments-34-pr-new-header.png`
- [ ] **INV-133** The Unpaid Invoices table lists only sent invoices and says so. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-134** Each unpaid invoice row has Withholding Tax and Payment inputs and a Pay in Full link. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-135** A "Clear applied amount" link sits above the Payment column. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-136** The summary box shows Amount Received, Amount used for payments, Amount Refunded and Amount in excess. Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-137** An excess amount shows in red with a warning icon (S8: saved as an over-payment on the customer). Evidence: `img/invoices-payments-35-pr-new-invoice-table.png`
- [ ] **INV-138** Notes on a payment are labelled internal and not visible to the customer. Evidence: `img/invoices-payments-36-pr-new-totals.png`
- [ ] **INV-139** Customer Advance asks for Place of Supply, Description of Supply, Amount and Tax (for example IGST5). Evidence: `img/invoices-payments-37-pr-customer-advance.png`
- [ ] **INV-140** Description of Supply prints on the payment receipt. Evidence: `img/invoices-payments-37-pr-customer-advance.png`
- [ ] **INV-141** Refund asks for Refunded On, Payment Mode, Reference, Amount and From Account, and shows the refundable balance. Evidence: `img/invoices-payments-41-pr-refund-dialog.png`

### 5.9 Retainers, credits and recurring
- [ ] **INV-142** A retainer invoice has its own number series (RET-) with a gear, plus Reference, Date and Project. Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-143** A retainer invoice uses a simple Description / Tax / Amount table. Evidence: `img/invoices-payments-42-retainer-new-form.png`
- [ ] **INV-144** The retainer view picker lists Draft, Pending Approval, Approved, Sent, Paid, Partially Drawn, Drawn, Void. Evidence: `img/invoices-payments-44-retainer-status-filter.png`
- [ ] **INV-145** Apply Retainers lists the customer's open invoices with balance and an amount input each, and shows the retainer amount still available. Evidence: `img/invoices-payments-43-retainer-apply-to-invoices.png`
- [ ] **INV-146** The apply-retainer modal warns that tax on the retainer will be reversed. Evidence: `img/invoices-payments-43-retainer-apply-to-invoices.png`
- [ ] **INV-147** A quote can auto-create a retainer invoice for a set percentage on acceptance. Evidence: `img/invoices-payments-45-quote-auto-retainer-option.png`
- [ ] **INV-148** New Credit Note links to an invoice and requires a Reason. Evidence: `img/invoices-payments-48-credit-note-new-form.png`
- [ ] **INV-149** A credit note saves as Draft or Open. Evidence: `img/invoices-payments-48-credit-note-new-form.png`
- [ ] **INV-150** Apply Credits lists invoices across locations with Credits To Apply and Pay in Full, and shows Remaining Credits. Evidence: `img/invoices-payments-49-credit-note-apply-dialog.png`
- [ ] **INV-151** "Set Applied on Date" adds a per-invoice date for when the credit was applied. Evidence: `img/invoices-payments-49-credit-note-apply-dialog.png`
- [ ] **INV-152** The credit note detail offers Apply To Invoice and More > Refund, Void, View Journal, Delete. Evidence: `img/invoices-payments-81-credit-note-more-refund.png`
- [ ] **INV-153** A recurring profile has Profile Name, Repeat Every, Start On, Ends On or Never Expires, and Payment Terms. Evidence: `img/invoices-payments-46-recurring-new-form.png`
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
- [ ] **INV-163** A reminder can go to me, the customer or both, with From, Cc, Bcc and Subject. Evidence: `img/invoices-payments-30-settings-reminder-edit.png`, `img/invoices-payments-77-settings-reminder-2-edit.png`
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
- [ ] **INV-194** Settings > Invoices has tabs General, Field Customization, Validation Rules, Custom Buttons, Related Lists. Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`
- [ ] **INV-195** "Allow editing of Sent Invoice?" controls whether sent invoices can be edited. Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`
- [ ] **INV-196** "Automate thank you note to customer on receipt of online payment" sends a thank-you on online payment. Evidence: `img/invoices-payments-31-settings-invoice-preferences.png`
- [ ] **INV-197** New Payment Term takes a name and "Due After n Days". Evidence: `img/invoices-payments-76-settings-new-payment-term.png`

**Count:** 197 items, each with at least one leader screenshot.

---

## 6. Unevidenced (needs a signed-in check)

These come from the help text or from memory. No leader screenshot was found. They must not be audited as "matches the leader" until someone checks them signed in.

- **U-01** The Invoices list shows a Payment Summary strip: Total Outstanding Receivables, Due Today, Due Within 30 Days, Overdue Invoice, Average No. of Days for Getting Paid. (Memory.)
- **U-02** The default invoice views: All, Draft, Locked, Pending Approval, Approved, Customer Viewed, Partially Paid, Unpaid, Overdue, Paid, Void, Write Off, plus "Pushed / Yet-to-be pushed for e-Invoicing" (the last two per S13).
- **U-03** The view dropdown has Favorites, Default Filters and user-view sections, a search box, a star to favourite, and + New View (S22 text).
- **U-04** The empty Invoices list shows an illustration and a "New Invoice" call to action. The copy is unknown.
- **U-05** The item table has HSN/SAC, Quantity with available stock, Rate with Apply Price List, Discount % or ₹ per line, Bulk Actions, "+ Add New Row ▾ > New Header", "Add Items in Bulk" (S1 text).
- **U-06** The totals block has Shipping Charges with tax, Adjustment, TDS/TCS selector, Round Off.
- **U-07** "I have received the payment" on the invoice form, with + Add Split Payment, saves the invoice as Paid (S1).
- **U-08** Save and Send ▾ > Save and Send Later schedules the email with a date picker (S1).
- **U-09** Void asks for a reason. Convert to Draft revives a void invoice with a reason (S2).
- **U-10** Delete is blocked while payments exist, and the confirm button is "Delete it" (S5).
- **U-11** Hovering a payment row on the invoice shows edit and delete icons (S4).
- **U-12** Progress invoicing: four Convert to Invoice options, % or ₹ toggle, Partially Invoiced status, Progress Invoice Summary report, amount-based variant (S11).
- **U-13** Payment Retention: Configure Retention on the invoice, Retention Summary, Create Claim Invoice (S20; early access).
- **U-14** Expected Payment Date dialog with "Don't remind about payment until then" (S14).
- **U-15** Bill of Supply from the split arrow on + New (S7).
- **U-16** Import Invoices: CSV/TSV/XLS up to 10 MB, encoding, delimiter, auto-number, map fields, save mapping, preview (S1).
- **U-17** Recurring children generate at 6 AM organisation time. Stop and Resume are in More (S10).
- **U-18** e-invoice cancel dialog: Reason for Cancellation and Remarks. Mark as Cancelled after 24 hours. Associate IRN (fetch with OTP, or manual) (S13).
- **U-19** Payment links: 15-day default expiry, Save and Share, Copy Link, viewed eye icon, send by email or SMS (S16).
- **U-20** Keyboard shortcuts: Shift+I, Shift+R, N, E, M, P, D, C+I, C+1, Option+S, Option+P, Shift+? (S21).
- **U-21** Phone: pull to refresh, swipe actions on rows, long-press multi-select, record-payment screen, dark mode.
- **U-22** Customer Statement email option "Attach unpaid invoices list". Bulk statement send from Customers (S23).
- **U-23** Online payment updates the invoice to Paid automatically, emails the business, and records the gateway fee in a clearing account (S15).
- **U-24** URL patterns for list, record and new pages.
- **U-25** Loading skeletons, error toasts, and Undo after delete. None are documented. Zoho mostly confirms destructive actions with a modal rather than offering Undo.

---

## 7. India and interior/architecture firm notes (adaptations, kept apart from the leader description)

These are not Zoho behaviours. They are what an Indian interior or architecture firm needs on top of, or instead of, the leader pattern.

1. **Milestone billing for projects.** Zoho's progress invoicing from a quote (S11) and retainer-from-quote (figure 45) are the closest leader patterns. Interior firms bill against fixed stages: booking advance (often 10–20%), on site start, on carpentry or production, on handover, plus retention. The builder should model a payment schedule on the quote or project, with stage name, % or ₹, trigger, and the invoice raised. The schedule should show billed, received and pending per stage. Zoho's "Invoice the Remaining Balance Amount" is the final-stage equivalent.
2. **Advances under GST.** Zoho treats a customer advance as taxable (Place of Supply, Tax on the advance, figure 37), and reverses the tax when the retainer is applied (figure 43). The booking advance flow should keep that behaviour.
3. **UPI first.** Clients pay by UPI or NEFT far more than by card. Zoho's payment page already lists UPI (figure 55). Payment Mode on offline payments should offer UPI, NEFT/RTGS/IMPS, Cheque (with cheque number and date) and Cash. The reference field matters for the UTR.
4. **WhatsApp as the main channel.** Zoho's Send already has a WhatsApp step and reminder templates (figures 61, 78), and the tablet app has a WhatsApp icon (figure 62). For these firms WhatsApp should be the default share target, with the public link and Pay Now inside the message.
5. **Amount in words and lakh/crore.** Zoho prints "Indian Rupee … Only" (figure 74) and groups ₹6,87,000.00 (figure 66). Keep both, including crore, for example "Rupees One Crore Twelve Lakh … Only".
6. **GST invoice rules.** A tax invoice must carry the supplier GSTIN, a consecutive serial number unique per financial year (series reset each April), date, recipient name, address and GSTIN for B2B, HSN/SAC, taxable value, rate, and CGST/SGST or IGST by place of supply, plus a signature. Zoho's series per location and its Place of Supply drive this (figure 04). e-Invoicing applies only above ₹5 crore turnover (S13), so most small studios will not need IRN. It should still be available.
7. **TDS deducted by clients.** Corporate clients deduct TDS (194C for works contracts, 194J for professional fees). Zoho's "Yes, TDS (Income Tax)" with Amount Withheld (figure 22) is the pattern to keep.
8. **Hindi and regional names.** Customer names in the list wrap (figure 02). Search should also match transliterated names. This is unverified for Zoho.
9. **Phone-first owners.** The owner checks "who owes me" on the phone. Zoho's dashboard Overdue Invoices tile and All/Unpaid/Overdue tabs (figures 64, 62) are the minimum.

---

## 8. Open questions and unverified items

1. The current Invoices list "Payment Summary" strip (U-01) needs a signed-in screenshot. It is the most visible control on the list and is not in any public figure.
2. The full default view list for invoices (U-02).
3. Whether the newest New Invoice form still has the Accounts Receivable field for all organisations, or only with multiple AR accounts (figure 04 shows it).
4. The exact item-table markup in the newest form: column order, HSN/SAC placement and the TDS/TCS control. No current figure shows the table.
5. Attachment limits conflict: 5 files of 5 MB (S2 text, payments) versus 10 files of 5 MB (figure 14 popover). The newer popover is likely current.
6. Phone gestures and dark mode (U-21) need the apps installed.
7. Progress-invoice popup visuals (U-12). The help page's figures did not render in headless Chromium.
8. Whether the public invoice link shows Accept/Decline buttons for invoices in the India edition (S2 mentions them; figure 10 shows only Pay Now).
