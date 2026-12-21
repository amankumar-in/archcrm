# Independent review: `purchase-bills.md`

**Reviewed:** 20 December 2026. **File:** `docs/research/purchase-bills.md` (223 checklist items, 129 screenshots). **Leaders:** Zoho Books India and Procore.

**Method.**
- I opened every cited screenshot (129 unique files) and marked every checklist item. The image work was split across three reviewer passes by item range: PUR-001–075, 076–150 and 151–223.
- I checked 51 claims against vendor help pages on zoho.com/in/books, v2.support.procore.com and support.procore.com.
- I reloaded Zoho's public live demo headless (`#/bills`) to confirm the sidebar, the bills list columns and the view menu. I did not sign in, save or submit anything anywhere.
- No repo file was edited except this review.

## Verdict: usable with corrections

The Zoho Books description is detailed and mostly accurate. The live-demo captures (images 99–141) are strong evidence of the current UI. The file is not yet safe to build from alone, for four reasons:

1. **Old and current UI are both active checklist items, and they contradict each other.** For example:
   - Bills top bar: PUR-079 vs PUR-173/174.
   - Bulk bar: PUR-084/085 vs PUR-173.
   - WHAT'S NEXT shown as a tab (PUR-038/039) vs as a banner (PUR-201).
   - Attachment limit: 5 MB (PUR-097) vs 10 MB (PUR-195).
2. **There is no bill or PO approval screen.** All seven approval images are from Invoices.
3. **India ITC workflows the brief names are missing.** GST input credit reconciliation (GSTR-2B and IMS) is absent, and Section 7 wrongly says Zoho does not handle MSME vendors.
4. **The Procore invoicing description may be the retiring design.** Procore is retiring the legacy commitment-invoicing experience on 12 January 2027. The file never says which experience it describes, and it leaves out commitment change orders, billing periods and invoice statuses.

## Counts per mark (223 items)

| Mark | Count |
|---|---|
| Supported | 180 |
| Partly supported | 42 |
| Not supported | 0 |
| Wrong | 1 |

"Supported" means only that the image shows what the item claims. **About 60 Supported items stand only on 2017–2020 Zoho UI, a customer record, a Zoho Inventory screen or an Invoices screen.** They are listed under Image-level flags below.

## Items not Supported

| Item | Mark | Reason |
|---|---|---|
| PUR-015 | Partly | Both images are **customer** records showing an "Income" chart. No vendor spend chart is shown. |
| PUR-019 | Partly | Cropped behind a dropdown. Only "Unused C…" and "Payment … Receipt" can be read. |
| PUR-021 | Partly | The menu shows All to Received only. Closed, Canceled, Dropshiped, "Billed and Not Received" and "Received and Not Billed" are not visible; they come from DOM text. |
| PUR-023 | Partly | A drag handle shows only on the hovered row, not on every row. |
| PUR-024 | Partly | The \*\* marks are visible. "Cannot be unticked" is behaviour (the help text confirms it, the image does not). |
| PUR-025 | Partly | "Off by default" is not provable. Three of the "optional" columns are ticked in the image. |
| PUR-030 | Partly | A contact name sits next to the pencil, not a delivery address. |
| PUR-034 | Partly | A still image cannot show that the footer is sticky. |
| PUR-044 | Partly | The image shows the expected date, not proof that it is the current value. |
| PUR-047 | Partly | The toggle is shown off on a Zoho Inventory PO and on on a bill. It is never shown switching on one record. |
| PUR-051 | Partly | The column is labelled "USED". The meaning "already received" comes only from the text. |
| PUR-053 | Partly | The split-button arrow is closed, so "Save as Received" is not visible. |
| PUR-061 | Partly | Only the current values show (truncated). The Inclusive and line-level options are not shown. |
| **PUR-078** | **Wrong** | The image list is All, Draft, PendingApproval, Open, **Draft**, Pending, Overdue, Unpaid. The item drops the second Draft. Most of these are demo-generated names (duplicate "Draft", "Pending"), not real Zoho views: the real statuses are in S3. |
| PUR-079 | Partly | Old 2017–19 top bar. The current UI (99, 105, demo reload) has "+ New", ⋯ and a list/calendar toggle, with no gear, "Upload Bill" or "Page Tips". "Upload Bill" only appears once Autoscan is enabled (see gaps). |
| PUR-081 | Partly | A still image cannot show click-to-sort. The red arrow is a help-site annotation. |
| PUR-087 | Partly | The amounts are orange, but nothing labels them as overdue. The help text does: it says the calendar shows overdue bills. |
| PUR-094 | Partly | The "only for RCM bills from unregistered vendors" condition comes from the text (help confirms it). |
| PUR-106 | Partly | The defaults (Week, Never Expires ticked) are not provable from one still. |
| PUR-112 | Partly | The account name is blurred. |
| PUR-122 | Partly | "Makes Invoice# required" is contradicted by the current UI (134): Invoice#\* is already required with reverse charge unticked. Image 57 is old UI. |
| PUR-127 | Partly | That "Split" means itemized comes only from the text. |
| PUR-136 | Partly | The image is an **Invoice** form. Nothing shows "when approvals are on". |
| PUR-143 | Partly | Columns are cut off at "Pro…". The image is a low-resolution greyed illustration. |
| PUR-145 | Partly | Only "Unlock Budget" is shown, not "Lock Budget". |
| PUR-146 | Partly | The header says "Active TDS Rates". Nothing shows "Income TDS". |
| PUR-151 | Partly | Tight crop. Nothing shows that this is the Commitments tool. |
| PUR-155 | Partly | "Import SOV from CSV" sits **below** the Add Line bar, not beside it. |
| PUR-162 | Partly | The menu labels match, but the rows are grey skeletons. Nothing shows that these are subcontractor invoices. |
| PUR-165 | Partly | "Drills in" is behaviour. |
| PUR-171 | Partly | The top-right icon is a frame bracket, not clearly a crop control. |
| PUR-174 | Partly | Context-free crop of the menu (image 101 gives the context). |
| PUR-178 | Partly | PARTIALLY PAID is not in image 99 (it is in 104). |
| PUR-180 | Partly | That "/" is the shortcut comes only from the label. |
| PUR-186 | Partly | Context-free crop. |
| PUR-189 | Partly | The "(approver)" condition is not shown. |
| PUR-190 | Partly | That the side tab opens a summary panel is not shown. |
| PUR-198 | Partly | The RECEIVED header is hidden behind the open menu. |
| PUR-202 | Partly | "Grey = inactive" is unproven. Image 124 marks different vendors INACTIVE than the grey rows in 122, because the demo reshuffles data on each load. |
| PUR-209 | Partly | The last column is cut off at "UNU…". |
| PUR-210 | Partly | "There are no bills for this vendor." shows with *no* vendor selected. "Disabled until" is behaviour. |
| PUR-212 | Partly | "Dismissible" is behaviour. |
| PUR-217 | Partly | Amount is 0.00 with Distance empty, so the calculation is not shown. |

### Image-level flags

- **Wrong product area:**
  - **Approvals (all seven images, 66–72) are Invoices screens:** INV numbers, "Verify and approve the submitted invoice", and an approval named "Invoice total above 10000". No bill, PO or payment approval screen is in evidence. PUR-133–140 describe purchase approvals from sales screens.
  - **03 and 06 are customer records:** Customer Type, Sales tab, Link to Vendor, Configure Client Portal. They are used for vendor items PUR-009, 011–015 and 020. The file says so in prose (3.3) but not in the checklist.
  - **19–22 are Zoho Inventory, not Zoho Books.** S7 says so, but the receive items read as Books behaviour.
  - **76** (TDS line item) may be a sales invoice: "Shipping Charges", "Sub Total (Tax Inclusive)". Unconfirmed.
- **Outdated 2017–2020 UI presented as current behaviour, with no caveat in the checklist:**
  - Vendors and POs: 06–14, 17.
  - Bills: 22, 23, 25, 27–38, 40, 42, 44, 45, 47.
  - Expenses: 56–62.
  - Vendor credits: 64, 65.
  - Budgets and portal: 73, 74, 77.
  - 11 is a UK organisation (£, VAT).
- **Old vs current conflicts:** 40 vs 99/105 (bills top bar), 31 vs 104 (bulk bar), 44/45 vs 43/108 (bill toolbar and More menu), 12/19 vs 118 (WHAT'S NEXT tab vs banner), 57 vs 134 (Invoice# rule).
- **Procore images:**
  - Most (80–83, 85, 88, 90, 91) are the older Lato-font help-article UI with orange callouts. 86–91 have redacted skeleton bars.
  - 84 is a greyed low-resolution illustration.
  - None can be confirmed as the current UI.
- **Phone images:** 93–98 are marketing renders or App Store promo art (9:41 status bars, overlay cards), not captured screens. 93 is internally inconsistent: the payment is dated before the bills it pays.
- **Misleading filenames:**
  - `45-…-void-dialog` shows the More menu.
  - `75-…-tds-new-tax` shows the rates list.
  - `74-…-budget-vs-actuals` shows only the budget header.
- **Demo-data artefacts:**
  - 99 shows duplicate filter names.
  - 141 shows Record Payment on VOID child bills, and an Expired profile showing "Next Bill on".
  - 108/110 show "Review Unmatched Items" on a void bill.
  - 138's ⋯ menu belongs to a **Draft** credit, which is why "Convert to Open" appears. PUR-220 presents it as the general menu.

## Verified-claims sample (51 claims)

✔ = matches the file. ✱ = matches but the file is incomplete or slightly off. ✘ = file is wrong or outdated.

### Zoho Books India

**Bills basics:** https://www.zoho.com/in/books/help/bills/basic-functions.html

| # | Claim | Result |
|---|---|---|
| 1 | Shipping Address, Delivery Address (Locations/Customer), Delivery Recipient GST Details, "is Unregistered Person?" sets URP | ✔ |
| 2 | e-invoicing mandatory for RCM self-invoices from 1 Jan 2027; valid HSN/SAC needed | ✔ |
| 3 | Bill import is CSV/TSV/XLS, 1 MB, with an option to link to POs | ✔ |
| 4 | Shortcuts shift+b and c+b | ✔ |
| 5 | Record Payment has "Tax Deducted" (amount withheld + account) and "Send a Payment Made email notification" | ✔ |
| 6 | TDS on sub total; TCS on total including charges and taxes | ✔ |
| 7 | Choosing payment terms adjusts the due date | ✔ (the file still lists this as unevidenced, U-10) |
| 8 | Lines are Non-Billable by default; Billable needs a Project; default markup is prefilled | ✔ |
| 9 | Record Bulk Payment is under More | ✔ (the current demo shows it directly on the bulk bar, image 104) |

**Bills list:** https://www.zoho.com/in/books/help/bills/manage-bills.html

| # | Claim | Result |
|---|---|---|
| 10 | Statuses Draft, Pending Approval, Open, Overdue, Unpaid, Partially Paid, Paid, Void | ✔ |
| 11 | Mandatory columns (\*\*) cannot be unchecked; columns can be dragged to reorder | ✔ |
| 12 | Calendar view of overdue bills by month, with "This month" | ✔ |
| 13 | Export Current View with password | ✔ (formats and row limits come only from the image) |

**Bill actions:** https://www.zoho.com/in/books/help/bills/other-actions.html

| # | Claim | Result |
|---|---|---|
| 14 | Attachments: 5 files × 5 MB; Cloud; Documents | ✱ Help says 5 MB, but the live demo says **10 MB** (image 115). The file states both without saying which is current. |
| 15 | Void needs a reason ("Void it"); Convert to Draft takes a reason | ✔ |
| 16 | Delete or void is blocked until payments and credits are removed | ✔ |
| 17 | Print Self-Invoice only when the vendor is unregistered, under RCM | ✔ |
| 18 | Export with PII checkbox and password | ✔ |

**Bill functions:** https://www.zoho.com/in/books/help/bills/functions.html

| # | Claim | Result |
|---|---|---|
| 19 | Vendor credit created from a bill is auto-applied and the bill becomes Paid | ✔ |
| 20 | Bill of Entry | ✱ It needs Bills of Entry enabled in GST settings and works only on Open/Overdue bills. The file omits both. |
| 21 | Landed cost allocated by Quantity/Value, only to inventory-tracked items, with Save & Next, Skip, and Add Landed Costs from another bill | ✔ |

**Purchase orders**

| # | Claim | Source | Result |
|---|---|---|---|
| 22 | PO public link with expiry date; Secure Public Links need the vendor's email/phone | https://www.zoho.com/in/books/help/purchase-order/other-actions.html | ✔ |
| 23 | Line subtotals only in Global, Canada and US editions | same page | ✔ |
| 24 | Close-PO rule: "When a Purchase Receive is recorded" / "When a Bill is created" / "When Receives and Bills are recorded" | https://www.zoho.com/in/books/help/purchase-order/preferences.html | ✔ |
| 25 | Vendors can accept/decline POs; custom statuses | same page | ✔ (help says accept/decline is "via Public Links") |
| 26 | PO fields Deliver To (Organization/Customer), Expected Delivery Date, Shipment Preference; Pre GST in + New dropdown | https://www.zoho.com/in/books/help/purchase-order/basic-functions.html | ✔ (the live demo renames these to Delivery Address / Delivery Date; the file records both) |
| 27 | PO import limit 1 MB | same page | ✔ |

**Approvals**

| # | Claim | Source | Result |
|---|---|---|---|
| 28 | Up to 10 approval levels | https://www.zoho.com/in/books/help/transaction-approval/multi-level-approval.html | ✔ |
| 29 | Approvals on POs, Purchase Receives, Bills, Payments Made, Vendor Credits | https://www.zoho.com/in/books/help/transaction-approval/ | ✔ |
| 30 | Resubmit a rejected transaction | same page | ✔ |
| 30a | "Final Approve lets admins bypass remaining levels"; "any level's rejection rejects the whole transaction" | same pages | ✘ Not confirmed: the help gives no detail. Mark both unverified. |

**Payments made**

| # | Claim | Source | Result |
|---|---|---|---|
| 31 | Vendor Advance fields, reverse-charge Tax field, editable TDS, Mark as Paid then Apply to Bills, refund fields | https://www.zoho.com/in/books/help/payments-made/vendor-advance.html | ✔ |
| 32 | Payment statuses Draft / Pending Approval / Approval Rejected / Approved / Paid / Void | same page | ✔ |
| 33 | Apply-to-bill popup, Pay in Full, Clear Applied Amount, excess stored as vendor credits, Save as Draft / Save as Paid | https://www.zoho.com/in/books/help/payments-made/vendor-payments.html | ✔ |

**Vendor portal, TDS, budgets, credits, expenses, documents**

| # | Claim | Source | Result |
|---|---|---|---|
| 34 | Vendor portal Home metrics; accept/decline with reason; invoice upload up to 5 MB | https://www.zoho.com/in/books/help/vendor-portal/ | ✔ |
| 35 | TDS at line or transaction level; "Update TDS" in bulk | https://www.zoho.com/in/books/help/settings/income-tds.html | ✔ |
| 36 | TDS groups only for bills and vendor advances | same page | ✱ The file omits that surcharge exists only inside a group and that groups use Section 393(2) Sl. 17. |
| 37 | Used TDS tax cannot be deleted, only marked inactive | same page | ✔ |
| 38 | Budget periods monthly/quarterly/half-yearly/yearly; prefill; three auto-fill modes; BvA filter, basis, export PDF/XLS/XLSX | https://www.zoho.com/in/books/help/accountant/budgets.html | ✔ |
| 39 | Vendor credit statuses Draft / Pending Approval / Open / Closed / Void | https://www.zoho.com/in/books/help/vendor-credits/manage-credits.html | ✔ |
| 40 | Mileage by distance or odometer | https://www.zoho.com/in/books/help/expense/mileage-expenses.html | ✔ (vehicles are not on this page) |
| 41 | "Upload Bill autoscan… partly from memory" (U-14) | https://www.zoho.com/books/help/documents/documents.html and KB https://www.zoho.com/books/kb/bills/upload-bill-button-not-present.html | ✘ Wrong framing. Autoscan is a documented Documents-module feature: Inbox, per-org inbox email address, scan statuses, "Add to" → Bill/Expense with the document beside a prefilled form. "Upload Bill" appears only after Autoscan is enabled. The file should describe this, not leave it as memory. |

**Live demo reload (S31, 20 Dec 2026)**

| # | Claim | Result |
|---|---|---|
| 42 | Purchases sidebar order Vendors, Expenses, Recurring Expenses, Purchase Orders, Bills, Recurring Bills, Payments Made, Vendor Credits | ✔ |
| 42a | Bills columns DATE … BALANCE DUE | ✔ |
| 42b | View menu (11) | ✔ (also shows a **Documents** module in the sidebar, which the file ignores) |

### Procore

| # | Claim | Source | Result |
|---|---|---|---|
| 43 | Budget formulas (Projected Budget, Committed, Direct, JTD, Pending Cost Changes, Projected Costs, FTC, EAC, Over/Under); negative lines in red | https://v2.support.procore.com/product-manuals/budget-project/tutorials/read-a-budget/ | ✔ |
| 43a | "Revised Budget = Original + modifications + approved COs" | same page | ✱ Procore words it as "Budget Modifications + Approved COs". |
| 44 | Subcontract: no required fields; auto-increment; duplicates rejected; accounting method fixed once lines exist; SOV columns; CSV Add/Replace; Contract Dates; Private on by default + Invoice Contact; Create / Create & Send with DocuSign / Cancel | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/create-subcontracts/ | ✔ (the file omits that Replace is blocked once lines are billed when Always Editable SOV is on, and the cross-project duplicate-number warning) |
| 45 | PO fields Bill To, Ship To, Ship Via, Payment Terms, Delivery Date | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/create-purchase-orders/ | ✱ The file omits **Assigned To**. |
| 46 | Full subcontract and PO status lists | same two pages | ✘ Unverifiable: the help pages truncate the lists. Only Draft, Out for Signature, Approved, Complete (plus PO Processing/Submitted/Partially Received/Received from the budget page) are confirmed. The file's lists are admitted to be from memory. |
| 47 | Direct cost types Invoice/Expense/Payroll; Vendor required for Invoice; Save As Draft / Save & Start Workflow; Pending / Revise and Resubmit / Approved hit the budget; unbudgeted codes in red | https://v2.support.procore.com/product-manuals/direct-costs-project/tutorials/create-a-direct-cost/ | ✔ (omits that **Received Date must fall within the billing period**) |
| 48 | Invite to Bill options; greyed when no invoice contact, SSOV not Approved, or past due date; Not Invited → Invited counts | https://v2.support.procore.com/product-manuals/invoicing-project/tutorials/send-an-invite-to-bill-to-an-invoice-contact/ | ✔ (omits that a **billing period must exist and be Open** first) |
| 49 | Line ✓/✗ with optional reason; Save keeps Under Review; Save & Change Status with Overall Comments; Reasons for Difference on PDF | https://v2.support.procore.com/product-manuals/invoicing-project/tutorials/review-a-subcontractor-invoice-as-an-invoice-administrator/ | ✔ |
| 50 | Commitment settings list (tiers 1/2/3 fixed after first CCO, Always Editable SOV, default accounting methods, retainage, payments, invoices, SSOV) | https://v2.support.procore.com/product-manuals/commitments-project/tutorials/configure-advanced-settings-commitments/ | ✱ The file omits RFQ due days, Field Initiated Change Orders, the Procore Pay Compliance Template, and that Always Editable SOV is not supported with the Subcontractor SOV tab. |
| 51 | Default retainage applies to the first invoice; later invoices inherit the prior % | same page | ✔ (sliding-scale retention overrides it; the file omits this) |

**Outdated or redesign check (2025–2026):**
- Procore's "Modernized Commitment Invoicing" replaces the legacy subcontractor invoice experience. **The legacy experience is discontinued on 12 January 2027.** In the modernized experience the SOV locks while an invoice is Under Review or Approved, and workflows open in a "New Workflows" side panel. Source: https://support.procore.com/products/online/modernized-commitment-invoicing-transition-guide/things-to-know
- The file does not say which experience its invoicing section and images 86/87 show.

## Gaps, ranked by importance

1. **GST input tax credit reconciliation: GSTR-2B reconciliation and IMS.** The brief names "GST input credit" as a leader capability, but the file has only the per-line "Eligible For ITC" flag.
   - GSTR-2B: pull from GSTN; Matched / Partially Matched / Missing in Zoho Books; Accept; Create and Match; export.
   - IMS: Accept / Reject / Pending / No Action on supplier invoices before they enter GSTR-2B; Push to GSTN.
   - https://www.zoho.com/in/books/help/gst/gstr2b-reconcile.html · https://www.zoho.com/in/books/help/gst/ims.html
2. **Procore Modernized Commitment Invoicing.** This is the current experience; the legacy one is retired 12 Jan 2027. Missing: the invoice list and its statuses, SOV locking rules, and the New Workflows panel. Re-capture the invoicing screens on the modernized UI.
   - https://support.procore.com/products/online/modernized-commitment-invoicing-transition-guide/things-to-know
3. **Procore commitment change orders (CCO/PCO).** Missing: tier-dependent flow, commitment must be Approved, schedule impact updating the completion date, revisions, Change Events path. This is central to labour contracts and RA bills, and the file only mentions "expand to change orders".
   - https://v2.support.procore.com/en-ca/product-manuals/commitments-project/tutorials/create-a-commitment-change-order-cco
4. **Procore billing periods and subcontractor invoice statuses.** An Open billing period is required before invites, and Direct Cost Received Date must fall within it. The statuses (Draft, Under Review, Revise and Resubmit, Approved…) are not listed.
   - https://v2.support.procore.com/product-manuals/invoicing-project/tutorials/send-an-invite-to-bill-to-an-invoice-contact/
5. **Zoho Documents inbox and Autoscan to bill/expense.** Missing: the inbox email address, scan statuses, "Add to" Bill with a prefilled form beside the document, matching suggestions, and "Upload Bill" depending on Autoscan. Bills and receipts usually arrive this way.
   - https://www.zoho.com/books/help/documents/documents.html · https://www.zoho.com/books/kb/bills/upload-bill-button-not-present.html
6. **Payments Issued and lien and compliance on Procore commitments.** Missing: Payments Issued tab (Add Payment: invoice, payment #, check #); Procore Pay lien-rights tab, payment requirements and holds.
   - https://support.procore.com/products/online/user-guide/project-level/invoicing/tutorials/add-a-new-payment-to-the-payments-issued-tab-of-a-commitment · https://v2.support.procore.com/product-manuals/procore-pay/tutorials/about-the-lien-rights-tab-on-a-commitment-with-procore-pay
7. **Pay vendors from Zoho Books through connected banking.** Missing: "Pay via ICICI Bank" on a bill, bulk vendor payments, OTP authorisation, the Axis and HSBC equivalents. The demo shows the "partner banks… Set Up Now" hint (image 131), but the file does not describe the flow. Zoho notes new ICICI integrations are temporarily disabled.
   - https://www.zoho.com/in/books/help/online-payments/icicibank-integration.html · https://www.zoho.com/in/books/help/online-payments/axis.html
8. **MSME / Udyam vendor fields and MSME unpaid-bill tracking.** Zoho does cover this (Udyam type and number on the vendor; tracking unpaid MSME bills), so Section 7 #7's statement that Zoho does not is wrong. A "MSME Vendor Bills Unpaid for 40+ Days" bills view appeared in a search summary but was not confirmed on a Zoho page: verify it.
   - https://www.zoho.com/in/books/academy/taxes-and-compliance/msme-45-days-payment-rule.html
9. **Payables reports.** AP ageing, vendor balances, bill and payment details, purchases by vendor, and TDS reports are not covered at all. https://www.zoho.com/in/books/help/reports/ (I did not open this URL; the report list is unverified.)
10. **Smaller field and setting omissions:**
    - Procore PO "Assigned To".
    - Commitment settings: RFQ due days, Field Initiated COs, Compliance Template.
    - Replace-SOV restriction; sliding-scale retention.
    - Zoho Bill of Entry prerequisites; TDS surcharge only inside groups.
    - Sources: the Procore and Zoho URLs in the claims table above.
11. **Bill and PO approval screens.** Only Invoices approval screens are captured. Capture Bills > Settings > Approvals and a pending-approval PO from the demo (image 107 already shows a pending bill).
12. **Purchase receives in Books.** All receive evidence is Zoho Inventory, and the Books demo sidebar shows no Purchase Receives entry. The Books India help URL `/in/books/help/purchase-receives/` returned 404, so confirm whether and where receives exist in Books India.

## Separation of leader description from ArchCRM decisions

- **Mostly good.** Sections 1–6 describe the leaders. India adaptations and build suggestions sit in Section 7, which is clearly labelled "adaptations, not leader description".
- **Section 7 #7 makes a false claim about the leader.** "Zoho does not show this" is wrong: Zoho has MSME/Udyam fields and MSME tracking (gap 8). Correct the leader fact and keep the adaptation.
- **A build judgement sits inside leader description.** The 3.16 note ("Procore's Budget tool (3.20) is the construction-grade model") belongs in Section 7. Its cross-reference is also wrong: the Budget tool is **3.21**.
- **Behaviour taken from images rather than vendor text.** Section 7 #1 and #2 and Section 5 are fine as written.
- **Numbering and housekeeping:**
  - Checklist section 6.19 comes before 6.18.
  - S30 is listed after S31.
  - The header says images 99–141 replace old figures, but the old-figure checklist items were kept alongside the new ones.

## Fixes required before building

1. **Retire or relabel old-UI checklist items wherever a current image exists.** Mark PUR-079, 084, 085, 038, 039 (and 026/027/040–042 from image 11) as "old UI, superseded by PUR-173/174/201…". Keep one source of truth per control.
2. **Fix PUR-078.** List the real Zoho bill views from S3 and note that "Draft ×2" and "Pending" are demo artefacts.
3. **Fix PUR-122.** In the current UI, Invoice#\* is required on an expense regardless of reverse charge.
4. **Resolve the attachment limit.** The current demo says 5 files × 10 MB (bills and payments) and 10 files × 10 MB (POs); help says 5 MB. State the current limit once and update PUR-097 and Section 3.10.
5. **Replace the approval evidence.** Capture a Bills/PO approval settings page and approval screens. Re-tag PUR-133–140 as "Invoices screen, same component". Mark "Final Approve bypasses levels" and "any level rejects all" as unverified.
6. **Add GST input-credit reconciliation (GSTR-2B and IMS)** as a described leader capability with checklist items.
7. **Procore invoicing:** state which experience is described, re-check against Modernized Commitment Invoicing, and add billing periods, invoice statuses and the SOV lock rule.
8. **Add Procore commitment change orders** (tiers, Approved prerequisite, schedule impact) and the Payments Issued tab.
9. **Replace U-14 with the documented Autoscan flow:** Documents Inbox → "Add to" Bill, inbox email, and the Upload Bill prerequisite.
10. **Correct Section 7 #7** (Zoho has MSME/Udyam fields and MSME tracking), move the 3.16 judgement into Section 7 and fix its cross-reference, and flag vendor items that stand on customer screens (PUR-009, 011–015, 020) and receive items that stand on Zoho Inventory screens (PUR-038/039/046–055) in the checklist itself.

Also recommended:
- Add connected-banking vendor payments and payables reports.
- Add Procore PO "Assigned To".
- Re-label the Procore and phone images as help-article or marketing renders rather than live screens.

---

## Re-check, 21 December 2026

**Scope.** One pass over the revised file: 232 items, 134 screenshots, new images 142–146. I did no new web research and used no browser. I opened the five new images, checked every fix from the first review against the revised text, and grepped for leftovers.

### Status of the first review's fixes

| # | Fix | Status | Notes |
|---|---|---|---|
| 1 | Retire or relabel old-UI items | **Fixed** | PUR-026/027, 038–042, 079, 084 and 085 now carry "Old UI, superseded: test against …" notes pointing at the current items. |
| 2 | PUR-078 | **Fixed** | Lists the real views from S3 and calls the "PendingApproval", second "Draft" and "Pending" labels demo artefacts. |
| 3 | PUR-122 | **Fixed** | States that Invoice#\* is required whether or not reverse charge is ticked. |
| 4 | Attachment limit | **Partly** | PUR-097 and §3.10 "Attach" now give the current limits (5 × 10 MB on bills and payments, 10 × 10 MB on POs). Line 267 ("Below the totals") still quotes "5 files, 5MB each" as current, and the S4 source row says 5 × 5 MB without marking it outdated. |
| 5 | Approval evidence | **Partly** | PUR-133–140 are tagged "Invoices screen". PUR-232 adds bill-module evidence (image 107). §3.15 now marks both "Final Approve bypasses levels" and "rejection at any level rejects all" as unverified. Still open: no Bills or PO approval settings page was captured (U-56), and **U-26 still says "any level rejecting rejects all (S13)"**, attributing it to S13, which contradicts §3.15. |
| 6 | GSTR-2B and IMS | **Partly (acceptable)** | §3.26 now describes both from help text, flagged U-46 and U-47. There is no screenshot or main checklist item, but this is honestly labelled. |
| 7 | Procore invoicing experience | **Partly** | §3.28 says the experience is unconfirmed and adds billing periods, statuses and the amount lock. **New error:** it gives invoice statuses "Draft, Under Review, Revise and Resubmit, Approved" as from "reviewer's source". The first review said the opposite: the opened pages did *not* confirm these statuses (only "Under Review" was confirmed, plus "Not Invited"/"Invited" invite counts). Re-label them as unverified. |
| 8 | CCOs and Payments Issued | **Partly (acceptable)** | Covered in §3.28 and U-52/U-53 from text. No screenshots. |
| 9 | Autoscan (U-14) | **Fixed** | §3.24 plus PUR-224–227 with live-demo images 142 and 143. U-14 now covers only the remaining Upload-Bill prerequisite. |
| 10 | MSME, the §3.16 note, flags | **Fixed** | §7 #7 now states the leader fact (MSME checkbox; Zoho records MSME details) and keeps Udyam fields and the 40+ day view unverified (U-49). The §3.16 judgement now points to §7 #11. Vendor items on customer screens and receive items on Zoho Inventory screens are flagged inline. Section numbering is fixed (6.18 before 6.19, 3.24–3.28 added). |

Also added: connected-bank payments (§3.27, U-48), payables reports (§3.25, PUR-228–231), Procore "Assigned To" and settings omissions (§3.28, U-55), and image-status notes for the Procore help illustrations and the Zoho phone marketing renders. All of these address first-review gaps.

### New images and items

| Item | Image | Mark | Note |
|---|---|---|---|
| PUR-224 | 142 | Supported | "Scan in progress", "Unreadable" and "Processed" chips are visible. The Processed row shows amount, vendor, date and Ref #; the amount reads "₹undefined", which is demo data. |
| PUR-225 | 142 | Supported | Configure, Upload File split button, Status filter, INBOXES (Bank Statements), FOLDERS with search and +, and Trash are all visible. |
| PUR-226 | 143 | Supported | File on the left, form on the right, and "Add to ▾" are visible. The form shown is **Record Expense**; no Bill variant is captured. The XLSX icon shown for a .png file is a demo artefact. |
| PUR-227 | 143 | Supported | "Save (alt+s)", "Save and Next (alt+n)", "Skip for Now", Cancel and the "1 of 1" pager are visible. |
| PUR-228 | 144 | Supported | Payables (9) with exactly the nine listed reports. |
| PUR-229 | 145 | Supported | Filters, the five buckets, "Aging Intervals: 4 X 15 Days" and underlined amount links are visible. The Total row is empty, which is a demo artefact. |
| PUR-230 | 145, 146 | Supported | Indian grouping (₹6,19,27,481.00), Export ▾, refresh and "Customize Report Columns" are visible. The TOTAL (FCY) column mixes in a $ amount, which is demo data. |
| PUR-231 | 146 | Supported | Billed Amount, Amount Paid, Closing and Opening Balance, Debit, Credit and a Total row for the date range are visible. |
| PUR-232 | 107 | Supported | Already verified in the first review. |

Nothing new is wrong in the images. The reports pages show "Search in Customers" in the search box, which is a demo quirk; it does not affect the items.

### Counts after revision (232 items)

These counts are estimated, not a fresh full audit:
- **Supported: 189**: the first review's 180 plus the 9 new items.
- **Partly supported: 42**: unchanged. The old-UI items now carry supersession notes instead of being corrected.
- **Wrong: 0**: PUR-078 is fixed.

### Verdict: usable with corrections (minor)

The file is now close to ready to build from. The Zoho side is evidenced by current-UI captures for every main flow, including Documents/Autoscan and payables reports. The Procore and India-statutory additions are honestly marked as text-only.

**Remaining fixes:**
1. §3.28: re-label the Procore invoice statuses (Draft, Under Review, Revise and Resubmit, Approved) as unverified. They were not confirmed by the reviewer's sources, so do not attribute them to them.
2. U-26: drop "any level rejecting rejects all (S13)" or mark it unverified, to match §3.15.
3. Line 267 and the S4 source row: replace "5 files, 5MB each" with the current limit, or mark it as old help text.
4. Before building approvals, GSTR-2B/IMS and Procore CCO/billing-period screens, capture at least one real screen of each (Bills > Settings > Approvals; GST Filing > IMS; a Procore commitment change order). Until then those parts rest on help text only.
