# Quotations: every research item, checked (21 Dec 2026)

This covers the 227 items in `quotations.md`, checked against the money-modules build.

**Status key:**
- **Met**: works as described, or ArchCRM's equivalent does the same job.
- **Fixed**: missing before this pass and fixed now.
- **Partly**: the note says what is missing.
- **Not met**: not built, with the reason.

**Reasons for "Not met":**
- **PandaDoc doc**: belongs to PandaDoc's free-form document editor (blocks, variables, signing order, version history). ArchCRM keeps one structured quotation, as Zoho does.
- **No ledger**, **Single currency**: same as in Purchase and Invoices.
- **Later**: worth building, and listed under Next.

| ID | Status | Note |
|---|---|---|
| QUO-001 | Met | Quotations sit under Sales in the side menu. |
| QUO-002 | Partly | Create menu in the top bar, not a + on hover. |
| QUO-003 | Partly | Global search and a list search box, no "/" shortcut (Later). |
| QUO-004 – QUO-005 | Partly | Global search covers leads, projects, quotes, invoices and POs in one box. No scope list or advanced search. |
| QUO-006 | Met | Create, notifications, help and profile in the top bar. |
| QUO-007 | Met | Tablet icon rail with labels. |
| QUO-008 | Fixed | View picker (shared with the money lists) and New. The ⋯ menu is the column chooser and export. |
| QUO-009 | Met | Date, number, title, client, status, amount, plus optional columns. |
| QUO-010 – QUO-011 | Met | "21 Dec 2026", right-aligned ₹ with two decimals. |
| QUO-012 | Met | Coloured status lozenges: Draft, Pending approval, Approved, Sent, Viewed, Accepted, Invoiced, Declined, Expired. |
| QUO-013 – QUO-014 | Met | The number links to the quote, with an eye marker and "Viewed" tooltip. |
| QUO-015 | Met | Clip marker when the quote has files. |
| QUO-016 | Met | Sortable headers. |
| QUO-017 | Met | Views: All, Pending approval, Approved, Draft, Sent, Client viewed, Accepted, Invoiced, Declined, Expired, Older versions. |
| QUO-018 – QUO-021 | Not met | No view search, favourites, groups or custom views on this list (Later; CRM lists have saved views). |
| QUO-022 – QUO-024 | Partly | Sorting by header and CSV export of the view. No import or preferences in the menu (Preferences are in Firm settings). |
| QUO-025 – QUO-030 | Partly | Column chooser with fixed columns. No search, counter, drag or wrap text. |
| QUO-031 | Partly | Optional valid-until and created-by columns. No accepted/declined date columns. |
| QUO-032 – QUO-035 | Met | Select-all, bulk bar with a count, Mark as sent and Delete drafts, and clear. No bulk PDF or print. |
| QUO-036 – QUO-039 | Not met | No advanced search (Later). |
| QUO-040 – QUO-042 | Not met | No split list (Later, same as Invoices). |
| QUO-043 – QUO-047 | Not met | No custom views here (Later). |
| QUO-048 | Met | New quotation opens the full document at once (Aman's no-wizard rule). |
| QUO-049 | Met | Required client name, picked from deals, projects or contacts. |
| QUO-050 | Not met | Single currency. |
| QUO-051 – QUO-052 | Partly | Billing address and site address, editable per quote. |
| QUO-053 | Not met | No contact remarks on the quote. |
| QUO-054 | Partly | Client GSTIN in Billing details. No GST treatment. |
| QUO-055 | Not met | No shipping GST details (the site is the delivery point). |
| QUO-056 | Met | Place of supply, a required state dropdown. |
| QUO-057 – QUO-059 | Partly | "Open project" or contact link. No side panel with receivables. |
| QUO-060 – QUO-062 | Met | Number from the firm's prefix and next number (Settings > Quotations). |
| QUO-063 | Not met | One series. |
| QUO-064 – QUO-066 | Met | Reference, quote date (today), valid until (from the default validity). |
| QUO-067 | Met | Salesperson picker from the team. |
| QUO-068 | Met | Project link from the deal or project. |
| QUO-069 | Met | Reverse charge checkbox. |
| QUO-070 – QUO-071 | Met | Item, qty, unit, rate, discount, GST, amount. New rows start at qty 1. |
| QUO-072 | Met | Drag handle on each row. |
| QUO-073 – QUO-076 | Met | Type to search the catalogue (material, brand, rate). Free text stays when nothing matches. |
| QUO-077 | Met | Rate and quantity take arithmetic ("12*8+4"), worked out on leaving the field. |
| QUO-078 | Met | Line discount switches between % and ₹. |
| QUO-079 – QUO-081 | Partly | GST rate dropdown (0, 5, 18, 40, plus older rates when set). No search or non-taxable notes. |
| QUO-082 | Met | Row ⋯ menu (description, size, optional, client sets quantity, remove). |
| QUO-083 – QUO-084 | Met | Add new row, Add section heading (rooms) and Add area × rate. |
| QUO-085 – QUO-087 | Partly | Start from template adds a room's set of lines. No two-pane bulk picker. |
| QUO-088 | Not met | No reporting tags. |
| QUO-089 | Partly | Tiers (Economy, Standard, Premium) act as price lists. |
| QUO-090 – QUO-091 | Met | Subtotal, discount, transport and handling (with its own GST), adjustment, round off, total. |
| QUO-092 | Not met | The adjustment label is fixed (Later). |
| QUO-093 – QUO-094 | Met | Notes for the client and terms, with defaults from settings. |
| QUO-095 | Met | Files: up to 5 files of 10 MB, each shareable with the client. |
| QUO-096 | Met | Booking advance % raises a retainer invoice on acceptance. |
| QUO-097 | Partly | Pay online appears when Razorpay keys are set, with no prompt to set it up. |
| QUO-098 – QUO-099 | Partly | Email dialog to the client's email, with Cc. No contact-person list. |
| QUO-100 | Met | Sticky Save draft, Email, and Save and mark as sent. |
| QUO-101 | Partly | Template is set in settings (classic, modern, compact, with an accent), not per quote. |
| QUO-102 | Not met | No custom fields. |
| QUO-103 | Met | Number header and Comments & activity. |
| QUO-104 – QUO-107 | Met | Edit (or revise), Email, Share on WhatsApp, Copy client link, Print/PDF, Convert to invoice. |
| QUO-108 – QUO-109 | Met | More: Mark as sent, Clone, Delete draft, Link expiry, Disable link. Convert to project is from the deal's booking. |
| QUO-110 – QUO-112 | Met | What's next strip with Send and Mark as sent, then Convert. Nothing after invoicing. |
| QUO-113 | Partly | Sent quotes show the PDF view with files, activity and pictures beside it. No Details/PDF switch (Later). |
| QUO-114 – QUO-118 | Partly | The PDF view carries all of these. No separate details view. |
| QUO-119 | Not met | No status ribbon (Later). |
| QUO-120 | Not met | See QUO-113. |
| QUO-121 – QUO-122 | Met | Comments and history panel with an empty state. |
| QUO-123 – QUO-124 | Met | Copy link, expiry (valid until + 90 days by default) and Disable link. |
| QUO-125 – QUO-126 | Partly | Email with to, cc, subject and message carrying the link. No from, bcc or attached PDF. |
| QUO-127 | Partly | Projects are made on booking from the deal. |
| QUO-128 | Met | Client page: total, number, date, status, Accept and Decline. |
| QUO-129 | Not met | No email verification for clients (Later). |
| QUO-130 | Partly | The client portal lists invoices and projects, not quotes (Later). |
| QUO-131 | Met | Accept, Decline, Download and Ask a question on the client page. |
| QUO-132 – QUO-133 | Met | Place of supply, HSN/SAC, CGST/SGST, amount in words, lakh grouping. |
| QUO-134 | Partly | One Quotations panel in Firm settings. |
| QUO-135 – QUO-138 | Met | Edit accepted quotes, client accept or decline, auto invoice on acceptance, hide zero lines (client view and print). |
| QUO-139 | Partly | Notes, terms and address carry over to the invoice. Not a choice. |
| QUO-140 | Met | Default notes and terms in settings. |
| QUO-141 – QUO-145 | Partly | Three print layouts with an accent colour. No template editor or gallery (Later). |
| QUO-146 | Partly | Tiers carry package rates per sq ft. No % markup lists. |
| QUO-147 | Partly | Accent colour. |
| QUO-148 – QUO-149 | Not met | PandaDoc doc. |
| QUO-150 | Met | Start from template (room templates by work type and tier). |
| QUO-151 | Met | Catalogue picker with categories and search. |
| QUO-152 | Not met | PandaDoc doc. |
| QUO-153 – QUO-154 | Met | Room sections with their own totals and a room summary. |
| QUO-155 | Met | Free lines and catalogue lines. |
| QUO-156 | Not met | No bundles (packages are rates per sq ft). |
| QUO-157 | Met | Drag to reorder. |
| QUO-158 – QUO-160 | Met | Optional items, client-chosen items and quantity steppers on the client page. |
| QUO-161 – QUO-166 | Not met | PandaDoc doc (custom columns, section footers). |
| QUO-167 | Partly | Quote-level discount, transport and adjustment. No "amount saved". |
| QUO-168 | Not met | No subscriptions. |
| QUO-169 – QUO-170 | Partly | Optional lines per item. No single or multiple choice per section (Later). |
| QUO-171 – QUO-172 | Partly | Print layouts. Drag on hover. |
| QUO-173 – QUO-180 | Not met | PandaDoc doc library. Quotes are listed by status instead. |
| QUO-181 – QUO-182 | Partly | Owner approval above a total or discount limit, with Approve and Send back. No AND conditions. |
| QUO-183 – QUO-187 | Not met | PandaDoc doc. |
| QUO-188 | Met | Client comments and questions on the client page. |
| QUO-189 | Partly | Accept with the client's name and a drawn signature. No typed or uploaded signature. |
| QUO-190 | Partly | Pay the booking advance online when Razorpay is set. |
| QUO-191 – QUO-192 | Met | Line discount, quote discount and adjustment are always on. |
| QUO-193 | Not met | See QUO-129. |
| QUO-194 – QUO-197 | Partly | Client signs when accepting (name and drawn signature, dated). No firm-side signature or colour choice. |
| QUO-198 | Partly | See QUO-113. |
| QUO-199 | Met | GST rates by slab. |
| QUO-200 | Not met | See QUO-018. |
| QUO-201 – QUO-205 | Not met | No send wizard (Aman ruled out wizards). Send is one dialog. |
| QUO-206 – QUO-207 | Partly | The sent quote shows status, dates, owner and expiry. |
| QUO-208 | Met | Editing a sent quote makes a revision (v2) after asking. |
| QUO-209 | Met | The client sees the latest version and a "newer version" note. |
| QUO-210 | Met | Versions are kept (Older versions view). No restore. |
| QUO-211 | Partly | Link expiry date. No warning to the client before expiry. |
| QUO-212 – QUO-213 | Not met | No automatic quote reminders (Later). |
| QUO-214 – QUO-215 | Met | Status changes are fixed by the flow: an accepted or invoiced quote cannot be moved back. |
| QUO-216 | Met | Client comments show in the quote's activity. |
| QUO-217 | Partly | Pending approval view, and an approval notification to owners. |
| QUO-218 – QUO-220 | Partly | Phone home tiles and quick create. Forms stack full width. |
| QUO-221 – QUO-224 | Partly | Notifications and activity. No PandaDoc inbox. |
| QUO-225 | Met | Quotes open full width. |
| QUO-226 – QUO-227 | Met | Lists keep their columns and scroll sideways with an edge shadow. |

## Fixed in this pass

- The quote list uses the shared view picker.
- The firm's quote prefix is used everywhere, including the client page.
- The Quotations panel is in Firm settings.
- Pictures (renders, 360° views and site photos) show on the quotation.
- Breadcrumbs say Sales.

## Next (Later)

1. Split list.
2. Details/PDF switch with a status ribbon.
3. Editable adjustment label.
4. Quote reminders.
5. Quotes in the client portal.
6. Template editor.
7. Single or multiple choice per room section.
