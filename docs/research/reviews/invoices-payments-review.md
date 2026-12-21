# Independent review: `docs/research/invoices-payments.md`

**Reviewed:** 20 December 2026. **Slug:** `invoices-payments`. **Leader:** Zoho Books, India edition.

**Method.**
- I opened all 105 screenshots (`img/invoices-payments-01` to `-117`) and checked all 248 checklist items against the images they cite. I also compared every caption and prose description with its image.
- I checked 62 claims against Zoho's India help centre, the What's New page, the App Store listing and the public live demo. The demo was opened headless with every non-GET request blocked. Only view pickers and one invoice row were opened.
- I compared the file against about 75 Zoho India help pages, taken from the help sitemap, to find gaps.
- I signed into nothing, submitted nothing and edited no repo file. The Google Play page did not render, so the Android listing was not re-checked.

## Verdict: **usable with corrections**

The file is strong:
- 191 of 248 items are fully supported by their images.
- Most of the current-UI claims come from real live-demo captures.
- None of the 62 web-checked claims was invented or plainly wrong.

Six things must be fixed before building:
- **Two checklist items contradict their images.** INV-119 calls a 2025 help-figure form the newest, but the live demo has a different footer. INV-241 lists a Balance column that does not exist.
- **One item cites the wrong figure.** INV-076 cites a form with no Place of Supply field.
- **Old figures are presented as current.** Several older red-button help figures carry checklist items as current behaviour without saying they are old. In some cases the live demo contradicts them: Withholding Tax per row, the narrow-list toggle, Charge Customer.
- **Demo placeholders are read as real state.** The sample receipt PDF and the "Payment Initiated" and "Viewed" markers appear on every invoice, drafts included.
- **2025–2026 changes are missing.** These include payment statuses Draft/Paid/Void, the 30-day e-invoice reporting limit, GST 2.0 rates, the UPI QR on invoices, and payment links over WhatsApp.
- **Project-time and expense billing is a major gap.** These are the most important billing flows for an architecture or interior firm, and the file barely covers them.

## Counts per mark (248 checklist items)

| Mark | Count |
|---|---|
| Supported | 191 |
| Partly supported (the image shows the control; the behaviour or part of the claim comes only from text) | 54 |
| Not supported | 1 |
| Wrong | 2 |

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| INV-003 | Partly | ₹ and two decimals are shown. Indian grouping is not: no amount reaches ₹1,00,000 in figs 01/02, and below that Indian and Western grouping look the same. |
| INV-004 | Partly | Blue link text is shown. That it opens the invoice is behaviour. |
| INV-005 | Partly | Overdue is orange-red (#F76F41), not red. The same line in 2.1 says "red-orange", so the prose and the checklist disagree. APPROVED is grey only in fig 01; it is blue or teal in figs 05 and 91. |
| INV-007 | Partly | The eye icon is shown. Its meaning comes from text. |
| INV-008 | Partly | The envelope icon is shown. Its meaning comes from text. |
| INV-009 | Partly | The shaded rows and the bulk bar are shown. No "before" toolbar is shown. |
| INV-011 | Partly | "Esc ×" is shown. The Esc key behaviour is not. |
| INV-020 | Partly | Only the old fig 05 (red + New) has the ☰ table toggle. The live fig 90 shows "+ ▾" and "···", with no toggle. |
| INV-021 | Partly | The text matches. That "/" focuses the box is behaviour. |
| INV-024 | Partly | "Copy IRN" is shown. Copying to the clipboard is behaviour. |
| INV-037 | Partly | The text matches. That the links work is behaviour. |
| INV-038 | Partly | The open Reminders menu covers the banner. Only "Record payment for t…" is readable, and the not-yet-due state is not visible. |
| INV-041 | Partly | "Credits Available : ₹7,600.00 >" is shown. The expanded apply table is not. |
| INV-048 | Partly | The Customize ▾ button is shown, but never opened. |
| INV-057 | Partly | The columns and the blue link are shown. The link going to the receipt is behaviour. |
| INV-079 | Partly | The gear is shown. That it opens numbering preferences is behaviour. |
| INV-076 | **Not supported** | Fig 113 (recurring, no customer chosen) has no Place of Supply field. "[MH] - Maharashtra" appears only in fig 37, which is the Customer Advance payment form. Fig 04 has the field, but its value is blurred. |
| INV-083 | Partly | Only the end state is shown (22/04/2026 → 31/05/2026). The recalculation comes from text. |
| INV-084 | Partly | Fig 76 shows the New Payment Term modal over Settings › Payment Terms, not over the invoice form. |
| INV-092 | Partly | HSN/SAC appears only in the Android tablet invoice detail (fig 62), not in the web form. |
| INV-093 | Partly | The "tax inclusive" option and "the form follows it" are not shown. |
| INV-096 to INV-098 | Partly | Fig 28 is the payment-reminder composer, not Send Mail. No Send Mail composer figure exists. |
| INV-101 | Partly | Only "Public ▾" is visible. "Private and Secure" is not. |
| INV-107 | Partly | Fig 103 is a full-width form, not "in the right pane". That the pill opens customer details is behaviour. |
| INV-109, INV-110 | Partly | No balance due is visible to compare with the prefilled amount. Editability and partial saving are behaviour. |
| INV-114 | Partly | Only the input state is shown. The TDS-only payment result is not. |
| INV-118 | Partly | The SMS condition comes from text. The figure is the old UI. |
| INV-119 | **Wrong** | Fig 22 (help figure, dated 19/12/2025) shows Save as Draft / Save as Paid. The live demo (Dec 2026) shows Record Payment / Cancel (fig 103) and Save / Cancel (fig 108). Fig 22 is not the newest form. |
| INV-122 | Partly | The Amount and Unused Amount columns are cut off in fig 104. |
| INV-123 | Partly | No "Customer Advance" type is visible. |
| INV-125 | Partly | The sort arrow is shown. Sorting on click is behaviour. |
| INV-128 | Partly | Only Adjustment and CRM Potential Name are visible. Also, fig 88 is the **Invoices** Customize Columns modal, filed under Payments Received; INV-127 has the same problem. |
| INV-137 | Partly | Only the ⚠ icon is red. The excess text is orange like the other rows. |
| INV-140 | Partly | Only the hint text is shown. No receipt shows the description printed. |
| INV-144 | Partly | Void and Created By Me are scrolled out of view in fig 110. |
| INV-147 | Partly | "On acceptance" comes from text. |
| INV-156 | Partly | That Create Invoice produces the tagged child is inferred. |
| INV-163 | Partly | Figs 30 and 77 show only "me". The customer and both options appear in fig 29, which is not cited. |
| INV-171 | Partly | That the amount is editable rests on the "(Change)" link. Pay Now is not shown being used. |
| INV-187, INV-190, INV-193 | Partly | The controls are shown. Their results (creates an invoice, one-tap WhatsApp share, opens payments) are not. |
| INV-200 | Partly | OPEN does not appear in any cited image. It appears in fig 94, which is not cited. |
| INV-201 | Partly | The bank icon appears on every row, Draft and Void included. "Payment Initiated" appears even on a draft (fig 91), so it is not a payment-state indicator. |
| INV-204, INV-210 | Partly | The star and the underlined headers are shown. Favouriting and sorting are behaviour. |
| INV-205 | Partly | CREATED BY ME is collapsed, so no views are listed. |
| INV-213 | Partly | The "Viewed" marker also sits on a never-sent draft (fig 91). It is a demo artefact, not proof of "customer opened". |
| INV-228, INV-229, INV-232, INV-233 | Partly | The condition, the live update, the "before" footer and a filled contact list are not shown. |
| INV-241 | **Wrong** | Fig 117 ends at AMOUNT. There is **no BALANCE column**. The same error is in the prose at line 390. |
| INV-246 | Partly | The last column's header is cut off in fig 116, so "Balance" is unverified (line 656 too). |

## Caption, prose and consistency problems

1. **Section 2.5, lines 283–291.** "Newest layout (figure 22)" is wrong: fig 103 (live demo) is newer. Fig 22 also lacks the TDS/TCS (GST) option and the exchange-rate row, so 2.5 contradicts itself.
2. **Line 200.** Place of Supply "[MH] - Maharashtra (figures 37, 113)" cites the wrong figures. Fig 113 has no such field, and fig 37 is the Customer Advance form.
3. **Lines 144, 161.** Wrong figure citations:
   - The older gateway-chip line cites fig 97, which is live and reads "…or Display a UPI QR code". The chips are in figs 05, 14, 15 and 16.
   - "Comments & History opens as a side panel (figures 97, 25)": neither figure shows that. Fig 94 shows a Comments panel.
4. **Lines 155, 157.** "Place Of Supply: Kerala (32)" is attributed to fig 74, but that cell is blank in fig 74. The Kerala text is from fig 50.
5. **Line 130.** "Reminders only appears once sent (figure 08 has none)": the live sent, partially paid invoice (figs 90, 95–97) has no Reminders button either.
6. **Line 110.** The fig 82 caption lists OVERDUE, which is not visible, and omits APPROVED, which is visible.
7. **Lines 344, 352, and INV-129, INV-236.** The fig 106 receipt is the demo's generic "SAMPLE" PDF (₹400, 04/08/2023, Tamil Nadu). It does not show the selected payment.
8. **Lines 611, 617, 619, and INV-201, INV-213.** "Payment Initiated" and "Viewed" are treated as real state. They also appear on drafts. Section 8 item 1 half-admits this, but the checklist still treats them as real.
9. **Old figures carrying checklist items as current, not marked as old:**
   - fig 05: red + New, "Rs.", "Branch:". It carries INV-018–020, 044, 045, 050 and 070.
   - figs 23, 35, 36, 37, 39, 41, 43, 47, 48, 50, 52, 53, 58, 59, 60, 67, 71, 72, 75.
   - INV-134 (Withholding Tax per row) rests on the 2018 fig 35, and the live fig 108 contradicts it.
   - INV-130 describes the old receipt toolbar (fig 69). The live toolbar is in fig 106.
10. **Non-India store images.** Figs 63 and 64 (App Store) and fig 70 (portal, 2Checkout) are in USD. Fig 58 is an Albanian organisation. The prose quotes "$1,180.00" and the tile counts 43/66 from USD images. "₹5,231.00 shows Indian grouping" (line 680) proves nothing, because a four-digit amount looks the same in both systems; use fig 66 (₹6,87,000.00).
11. **Line 516.** The fig 55 caption says "Razorpay", but nothing in the image shows Razorpay.
12. **Stale statements:**
    - Section 1 says the Payment Summary strip was "Not checked", but it is now evidenced (fig 82).
    - Section 8 item 4 says "No current figure shows the table", but figs 98 and 99 show it.
    - S11 says progress invoicing is unevidenced. The help text itself is fully confirmed, so U-12 can be relabelled "help-text confirmed, no figure".
    - S27 is listed before S26.
13. **Line 56.** The sidebar "Payment Links" item does not appear in the demo's Sales group, and `#/paymentlinks` returns "Page Not Found". The demo's Sales group includes Delivery Challans and e-Way Bills, which the file omits. This needs a signed-in check.
14. **Line 216.** The header-row example "Carpentry" is an interior-firm example, not Zoho's. Zoho uses examples like "Hardware Items" or a project name.

## Verified-claims sample (62 checked)

| # | Claim (file section) | Verdict | Source |
|---|---|---|---|
| 1 | Invoice limits per year: Free 1,000 … Elite/Ultimate 1,00,000 (S1) | Confirmed | https://www.zoho.com/in/books/help/invoice/ |
| 2 | Import CSV/TSV/XLS up to 10 MB | Confirmed | same |
| 3 | Save and Send Later schedules the send | Confirmed | same |
| 4 | "I have received the payment" saves the invoice as Paid | Confirmed. Missed condition: Sales Approval must be off. | same |
| 5 | Share link visibility: Public or Private and Secure | Confirmed | https://www.zoho.com/in/books/help/invoice/other-actions.html |
| 6 | Share link default expiry 90 days | Confirmed | same |
| 7 | Secure link: customer verifies identity | Confirmed (email or phone) | same |
| 8 | Invoice must be Sent before sharing; Copy Link | Confirmed | same |
| 9 | "Disable All Active Links" | Not in help text, only in old fig 09 | same |
| 10 | Customer can Accept, Decline or Pay through the link | Confirmed | same |
| 11 | Attachments 5 files × 5 MB (help text) | Confirmed. The 10-file text exists only in fig 14. | same |
| 12 | Void asks for a reason, then "Void it" | Confirmed | same |
| 13 | Convert to Draft with a reason | Confirmed | same |
| 14 | Write-off posts to Bad Debt; Cancel Write Off reverses it | Confirmed | same |
| 15 | Bulk PDF is one file; ZIP holds separate PDFs | Confirmed | same |
| 16 | Snail mail in the Send menu | Confirmed. Missed: needs purchased credits. | same |
| 17 | Delete blocked while payments exist; "Delete it" | Confirmed | https://www.zoho.com/in/books/help/invoice/delete-invoice.html |
| 18 | TDS-only payment with Amount Received 0 leaves Partially Paid | Confirmed (India and Global editions only) | https://www.zoho.com/in/books/help/invoice/record-payment-for-invoice.html |
| 19 | Charge Customer: Razorpay, Paytm among the gateways | Confirmed (also Authorize.net, PayPal Payflow Pro, PayPal Payments Pro) | same |
| 20 | Several gateways ticked: the last integrated wins | Confirmed | same; https://www.zoho.com/in/books/help/online-payments/razorpay.html |
| 21 | Razorpay webhook events payment.authorized and payment.captured | Confirmed | razorpay.html |
| 22 | 13 India gateways | Confirmed. The help sidebar also lists Axis Bank. | https://www.zoho.com/in/books/help/online-payments/ |
| 23 | Zoho Payments takes UPI, cards and net banking | Confirmed but incomplete: bank transfer (early access), QR scan | https://www.zoho.com/in/books/help/online-payments/zoho-payments.html |
| 24 | Gateway fee goes to a clearing account | Confirmed for Zoho Payments only | same |
| 25 | Recurring invoices generate at 6 AM organisation time | Confirmed (on ri-details.html, not the page S10 cites) | https://www.zoho.com/in/books/help/recurring-invoice/ri-details.html |
| 26 | Stop/Resume in More; Create Invoice; Next Invoice tab | Confirmed | same |
| 27 | Back-dated profile generates only from today | Confirmed | https://www.zoho.com/in/books/help/recurring-invoice/ri-createsend.html |
| 28 | Repeat Every: Week, Month, Year, Custom | Confirmed | same |
| 29 | Payment links expire after 15 days by default | Confirmed | https://www.zoho.com/in/books/help/payment-links/basic-functions.html |
| 30 | Payment link fields; email, SMS, Copy Link; eye icon | Confirmed. WhatsApp sharing (June 2025) is missing. | same |
| 31 | e-invoicing "above ₹5 crore" | Confirmed, but should read "₹5 crore or more" (from 1 Aug 2023) | https://www.zoho.com/in/books/help/e-invoicing/ |
| 32 | The seven e-invoice statuses | Confirmed | https://www.zoho.com/in/books/help/e-invoicing/functions-einvoice.html |
| 33 | Cancel within 24 h with reason and remarks | Confirmed | same |
| 34 | After 24 h, Mark as Cancelled only | Confirmed (also asks for a reason) | same |
| 35 | Pushed / Yet-to-be-pushed filters | Confirmed | same |
| 36 | Associate IRN by fetch or manual entry | Confirmed. Missed: fetch works only within 6 months. | same |
| 37 | Retainers need an Unearned Revenue account | Confirmed | https://www.zoho.com/in/books/help/retainer-invoice/basic-functions.html |
| 38 | Retainer statuses | Confirmed | https://www.zoho.com/in/books/help/retainer-invoice/manage-retainer-invoice.html |
| 39 | Progress invoicing: 4 options, % or ₹ | Confirmed | https://www.zoho.com/in/books/help/quote/progress-invoice.html |
| 40 | Partially Invoiced; amount-based variant early access; summary report | Confirmed | same |
| 41 | Reminders 1, 2 and 3 by default | Confirmed (before, on and after the due date) | https://www.zoho.com/in/books/help/settings/reminders.html |
| 42 | Expected Payment Date; Send Now; Stop Reminders | Confirmed | same |
| 43 | Manual templates for overdue and sent invoices | Confirmed | same |
| 44 | Shift+I, Shift+R, C+I, C+1, Option+S, Option+P | Confirmed | https://www.zoho.com/in/books/help/getting-started/keyboard-shortcuts.html |
| 45 | N, E, M, P, D, Option shortcuts, "/", Shift+? | Confirmed | same |
| 46 | Payment Retention early access | Confirmed. "Retention Summary" is a dropdown on the invoice, not a report. | https://www.zoho.com/in/books/help/payment-retention/ |
| 47 | Payment Retention appears in Settings > Invoices | **Not found** | https://www.zoho.com/in/books/help/invoice/invoice-preferences.html |
| 48 | Invoice preference list | Confirmed. The tab list and the QR/Record Locking toggles are not on this page. | same |
| 49 | The 12 default invoice filters | Confirmed | live demo https://www.zoho.com/in/books/accounting-software-demo/#/invoices |
| 50 | Payments Received default views | Confirmed | live demo #/paymentsreceived |
| 51 | Payment Summary panel | Confirmed | live demo |
| 52 | Partially-paid What's next text and UPI QR hint | Confirmed word for word | live demo |
| 53 | Statement "Attach unpaid invoices list"; bulk send | Confirmed | https://www.zoho.com/in/books/help/contacts/other-actions.html |
| 54 | WhatsApp for invoices, receipts, statements, reminders | Confirmed. Missed: Zoho acts as BSP, needs IM credits, Meta template approval. | https://www.zoho.com/in/books/help/integrations/whatsapp/integrate-with-whatsapp.html |
| 55 | iOS 4.8 stars, 6.2K ratings | Confirmed (version 5.2.15) | https://apps.apple.com/in/app/zoho-books-accounting-app/id710446064 |
| 56 | Tap to Pay; Apple Watch app | Confirmed | same |
| 57 | Aging intervals, Aging By, Show By | Confirmed | https://www.zoho.com/in/books/help/reports/receivables.html |
| 58 | Time to Get Paid bands | Confirmed | https://www.zoho.com/in/books/help/reports/payments-received.html |
| 59 | Bill of Supply from the + New split | Confirmed (must be enabled first) | https://www.zoho.com/in/books/help/invoice/bill-of-supply.html |
| 60 | Custom view sharing options | Confirmed ("Only Selected Users & Roles") | https://www.zoho.com/in/books/help/settings/customization/custom-views.html |
| 61 | Payment term delete rules | Confirmed (the default also cannot be made inactive) | https://www.zoho.com/in/books/help/settings/payment-terms.html |
| 62 | Sidebar has Payment Links | **Not found on demo** | live demo |

**2025–2026 changes the file misses** (source: https://www.zoho.com/in/books/whats-new.html unless noted):
- Payments Received statuses Draft, Paid and Void (25 Sep 2025).
- GST rate rationalisation from 22 Sep 2025 (5% / 18% / 40%).
- e-invoices must be reported within 30 days for turnover over ₹10 crore (https://www.zoho.com/in/books/help/e-invoicing/functions-einvoice.html).
- Payment links shared on WhatsApp (Jun 2025).
- Income TDS recorded without an invoice (Jun 2025).
- Retainer Draw Status column (Apr 2025).
- TDS summary table in invoice PDFs (2026).
- Payment receipt auto-attached to the thank-you email (Nov 2025).
- Terminal and dynamic-QR payments (Jun/Jul 2026).
- Networking: exchanging invoices with connected businesses (Oct 2026).
- Apply Credits from the Credit Notes module (Nov 2025).
- Widgets Pane (Jul 2025).
- UPI QR on invoices: the Invoice QR Code type can be a UPI ID (https://www.zoho.com/in/books/kb/invoices/how-can-i-include-a-qr-code-containing-my-upi-details-on-invoices.html).

I found no 2025–2026 full UI redesign of the invoice screens. The demo matches the file's "current UI".

## Ranked gap list

**High**
1. **Billing project time from timesheets.** Missing: billing methods (Fixed Cost, Project/Task/Staff Hours, Daily Rate); Project > Create Invoice with "Bill up to" and grouping by project, task or user; several projects on one invoice; customer approval of time entries. https://www.zoho.com/in/books/help/projects/functions.html, https://www.zoho.com/in/books/help/projects/other-actions.html, https://www.zoho.com/in/books/help/timesheet-approval/customer-approval.html
2. **Billable expenses and re-billing.** Missing: the billable flag, markup %, Convert to Invoice, and the statuses Unbilled / Invoiced / Reimbursed. https://www.zoho.com/in/books/help/expense/other-actions.html
3. **Invoice approval workflow.** Missing: Simple, Multi-Level (up to 10 levels) and Custom criteria; Save and Submit; Approve, Final Approve, Reject with a reason, Resubmit; the Rejected filter. https://www.zoho.com/in/books/help/transaction-approval/configure-approvals.html, https://www.zoho.com/in/books/help/transaction-approval/transaction-approval-workflow.html
4. **Status lifecycle model.** Missing: what Pending, Client Viewed and Payment Initiated mean, the transitions between statuses, and which actions each status allows. https://www.zoho.com/in/books/help/online-payments/
5. **Payments Received statuses and draft payments** (2025). https://www.zoho.com/in/books/whats-new.html
6. **Transaction locking** (period close per module, with a reason, partial unlock). https://www.zoho.com/in/books/help/accountant/transaction-lock.html
7. **Customer debit notes.** Missing: the form, the mandatory link to an invoice, and the + New entry point. https://www.zoho.com/in/books/kb/invoices/raise-debit-note-for-customer.html
8. **Zoho Payments, UPI QR on invoices, payout and clearing account.** https://www.zoho.com/in/books/help/online-payments/zoho-payments.html, https://www.zoho.com/in/books/kb/invoices/how-can-i-include-a-qr-code-containing-my-upi-details-on-invoices.html
9. **PDF template editor and gallery.** Missing: paper, margins, bank details, invoice QR, signature, template per customer. https://www.zoho.com/in/books/help/settings/customization/pdf-templates/customize-pdf-templates.html
10. **2025–2026 compliance.** Missing: GST 2.0 rates, the 30-day e-invoice limit, and TDS/TCS section renumbering under the Income Tax Act 2025 from 1 Apr 2026 (this also affects section 7's "194C/194J"). https://www.zoho.com/in/books/help/settings/tds-and-tcs-updates.html

**Medium**
11. Record locking configurations. https://www.zoho.com/in/books/help/settings/customization/record-locking.html
12. Multi-currency and exchange gain/loss. https://www.zoho.com/in/books/help/settings/currencies.html
13. Customer credit limit (block or warn). https://www.zoho.com/in/books/help/contacts/credit-limit.html
14. Activity log and audit trail. https://www.zoho.com/in/books/help/reports/activity.html
15. Workflow rules, webhooks and schedules for invoices and payments. https://www.zoho.com/in/books/help/settings/automation/workflow-rules.html
16. Email template editor and placeholders, sender domain (DKIM). https://www.zoho.com/in/books/help/settings/customization/emails/customize-email-templates.html
17. e-Way Bill Part A / Part B, extend and cancel. https://www.zoho.com/in/books/help/e-way-bill/
18. Portal comments, portal preferences and MFA. https://www.zoho.com/in/books/help/customer-portal/preferences.html
19. Late fees: none built in; done only with a custom function. Record that the feature does not exist. https://www.zoho.com/in/books/help/settings/automation-scenarios.html
20. GSTR-1 flow of invoices, notes and advances. https://www.zoho.com/in/books/help/gst/gstr1-filing.html

**Low**
21. Sales Receipts. https://www.zoho.com/in/books/help/sales-receipt/
22. Reporting tags and customer hierarchy. https://www.zoho.com/in/books/help/settings/reporting-tags.html
23. Delivery challan conversion. https://www.zoho.com/in/books/help/delivery-challan/functions.html
24. Digital signature (DSC). https://www.zoho.com/in/books/help/digital-signature/
25. API and MCP server. https://www.zoho.com/books/api/v3/invoices/

## Leader description vs ArchCRM

- Sections 1–6 describe Zoho, not ArchCRM. There are no build instructions in them.
- The one leak is the "Carpentry" header example (line 216).
- Section 7 correctly holds the India and firm notes, apart from the leader description. Its 194C/194J note needs the 2026 renumbering caveat. Its e-invoicing threshold should read "₹5 crore or more", and it should add the 30-day rule.

## Fixes required before building

1. Rewrite 2.5 so fig 103 (live) is the current form. Mark fig 22 as a 2025 help figure, and fix INV-119.
2. Remove BALANCE from the retainer list (INV-241, line 390). Mark the credit-note BALANCE as unverified (INV-246, line 656).
3. Fix INV-076 and line 200: cite a figure that actually shows Place of Supply on an invoice, or move the item to section 6.
4. Label every old red-button or "Rs." figure as older UI where it carries a checklist item. Drop or rewrite INV-134 (Withholding Tax column), which the live fig 108 contradicts. Point INV-130 to the live toolbar in fig 106. Recheck INV-020 against fig 90.
5. Treat the demo's "Payment Initiated" and "Viewed" markers and the sample receipt PDF as placeholders. Rewrite INV-201, INV-213, INV-129, INV-236 and the 2.18 prose accordingly.
6. Fix the wrong citations: line 144 (fig 97), line 161 (figs 97/25, use fig 94), lines 155/157 (Kerala is from fig 50), INV-163 (cite fig 29), INV-096–098 (fig 28 is the reminder composer), INV-200 (cite fig 94 for OPEN), INV-127/128 (fig 88 is the Invoices column chooser).
7. Mark the USD and non-India figures (63, 64, 70, 58) as such. Use fig 66 for Indian grouping.
8. Add the 2025–2026 changes: payment statuses, GST 2.0 rates, the 30-day e-invoice rule, the UPI QR on invoices, WhatsApp payment links, the receipt auto-attach and the Retainer Draw Status column.
9. Add sections for project-time billing, billable expenses, the approval workflow and a full invoice status lifecycle. These are gaps 1–4.
10. Update the stale notes:
    - section 1 "Not checked" and section 8 item 4
    - S10's URL and S11/U-12's status
    - missing conditions: Sales Approval off for "I have received the payment", Fetch IRN within 6 months, Bill of Supply must be enabled, WhatsApp needs credits
    - the unsourced "Payment Retention in Settings > Invoices" (line 582)
    - the sidebar "Payment Links" claim (line 56)
    - the "Carpentry" example

---

## Re-check, 21 December 2026

**Scope.** I made one pass over the revised file: 266 items and 120 screenshots. I checked each fix from the first review against the text and opened all 15 new images (118–132) against their items and captions. I did no new web or browser checks.

### Verdict: **usable with corrections** (minor)

Almost every fix landed. What remains is two wrong figure readings in the new section 2.19, one claim with no image behind it, and a few citation slips. About half an hour of edits makes the file ready to build from.

### Status of the first review's fixes

| # | Fix | Status | Note |
|---|---|---|---|
| 1 | §2.5: figure 103 is the current form; figure 22 relabelled; INV-119 | Fixed | Figure 22 is now a "December 2025 help figure", tied to the Draft/Paid/Void payment statuses. |
| 2 | Retainer list Balance; credit-note Balance | Fixed | INV-241 and line 391 no longer list Balance. INV-246 marks the last column unverified. |
| 3 | INV-076 / line 201 Place of Supply | Fixed | Now cites figure 99 for the empty dropdown and figure 37 for the format only. |
| 4 | Older-UI figures; INV-134, INV-130, INV-020 | Fixed | A new "Older-UI figures" note in the header lists them. INV-134, INV-130 and INV-020 are rewritten around the live figures. |
| 5 | Demo placeholders (Payment Initiated, Viewed, SAMPLE receipt) | Fixed | INV-129, 201, 213 and 236 and the captions now say "placeholder". U-38 added. |
| 6 | Wrong citations (lines 144, 161, 155; INV-096–098, 163, 200, 127/128) | Fixed | |
| 7 | USD and non-India figures; Indian grouping | Fixed | Figures 63, 64 and 58 are flagged, and figure 66 is used for lakh grouping. Figure 70 (2Checkout, USD) is still unlabelled. |
| 8 | 2025–2026 changes | Fixed | There is a What's New paragraph in §2.19, plus U-26 to U-38. The e-invoice ₹5 crore wording and the 30-day rule are corrected in §7. |
| 9 | Gaps: project time, expenses, approvals, lifecycle, locking, debit notes, Zoho Payments, templates | Fixed | §2.19 adds all of them. Debit notes and Zoho Payments are correctly marked unevidenced. |
| 10 | Stale notes and missing conditions | Fixed | Section 1 "Not checked", S10, S11, Sales Approval, Fetch IRN within 6 months, the sidebar Payment Links note, the "Carpentry" example and the TDS renumbering in §7 are all fixed. The unsourced "Payment Retention in Settings > Invoices" line is gone. |

### New images 118–132 against items INV-249 to INV-266

| Item | Mark | Reason |
|---|---|---|
| INV-249, 250, 251, 252, 254, 255, 256 | Supported | Figures 128–132 show these as stated. In INV-254, "2Checkout" appears as the Verifone card ("2Checkout is now Verifone"). |
| INV-253 | **Not supported** | Figure 129's crop ends at "I want to add a field for salesperson". No "Billable Bills and Expenses" account is visible. "Secure Public Links" (line 709) is not visible either. |
| INV-257 | **Not supported** | Figure 127 is the **template gallery** (help figure, US org: Templates list, Standard / Retail templates, Edit and + New). It is not the editor and shows no tabs and no preview. The caption at line 705 and the §2.19 prose are wrong. Figure 51 shows only the Other Details panel. |
| INV-258, 259, 260 | Supported | Figures 119, 118 and 120 are older help UI, and figure 120 is a USD org. They are labelled older UI. |
| INV-261 | Partly | Figure 121 shows the tooltip for a billable **bill** marked up 10% ("Marked up by $0.50"). Markup on an expense is not shown, and the raised rate column is hidden behind the tooltip. |
| INV-262 | **Wrong** | In figure 122, **Save and Submit sits under the Save as Draft split arrow** (the primary button reads "Save as Draft ▴"). Save and Send has its own arrow. The item, the prose at line 679 and the caption at line 681 all say Save and Send. |
| INV-263, 264 | Supported | Figure 124 also shows a "Custom Status" tab. |
| INV-265, 266 | Supported | |

New items: 14 Supported, 1 Partly, 2 Not supported, 1 Wrong.

**Original 248 items.** The rewrites turn about 19 of the earlier non-Supported items into Supported: INV-005, 020, 076, 096–098, 119, 129, 130, 134, 163, 200, 201, 213, 236, 241, 246 and others. About 37 Partly marks remain. These are behaviour that a still image cannot show, such as sorting, focus and links opening, and they are acceptable.

**Approximate totals for 266 items:** about 224 Supported, about 38 Partly, 2 Not supported, 1 Wrong.

### New problems found

1. **INV-262, line 679, caption at line 681:** Save and Submit is in the Save as Draft menu, not the Save and Send menu (figure 122).
2. **INV-257, line 703 prose, caption at line 705:** figure 127 is the template gallery, not the editor. Either find an editor figure or move the tab list to the Unevidenced list.
3. **INV-253, lines 673 and 709:** "Billable Bills and Expenses" and "Secure Public Links" are not in figure 129. Move them to the Unevidenced list, or recapture with the page scrolled down.
4. **Line 59:** it cites figure 128 for Payment Links being listed as a module. That is figure 129.
5. **INV-194 (figure 31, old) and the live figure 128 disagree.** The live Settings > Invoices tabs are Preferences, Fields, Buttons, Related Lists. Help figure 124 shows General, Approvals, Field Customization, Validation Rules, Custom Buttons, Related Lists, Custom Status. Mark INV-194 as the older UI and note that the set of tabs varies by organisation and plan.
6. **Figure 129's "e-Invoice Attachment" is XRechnung (German e-invoicing).** The demo organisation is not a pure India setup, and line 709 lists it without saying so. Note this, and treat demo settings as layout evidence only.
7. **Figures 120, 121, 122 and 127 come from US / USD organisations.** Add them to the non-India note, as was done for figures 63 and 64. Figure 70 (2Checkout, $) still needs that label too.

### Remaining fixes before building
Items 1–7 above. Nothing else from the first review is open.
