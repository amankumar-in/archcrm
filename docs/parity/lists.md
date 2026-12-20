# List screens: parity with HubSpot index pages and Zoho Books lists

Inventory source: HubSpot Knowledge Base ("View and filter records", "Bulk edit records") and the reviewer's control checklists (outside-review.md, "Re-score by control checklist"). ✓ = built, ½ = weaker version, ✗ = not built yet.

All lists below share one table component (`web/src/components/DataTable.tsx`), so a control built once is on every list. Leads keeps its own server-side table (it can hold thousands of rows) with the same controls.

| Leader control | Contacts | Leads | Deals list | Tasks list | Quotations | Invoices | Purchase | Projects | Documents | Site visits |
|---|---|---|---|---|---|---|---|---|---|---|
| Search | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ½ (range + person) |
| Saved view tabs, save / update / delete your own | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Quick filters | ✓ type | ✓ 8 | ✓ owner, source, booking | ✓ assignee, label, priority, date | ✗ | ✓ status tabs | ✓ status tabs | ✓ status tabs | ✓ type, status | ✓ range, person |
| Filter builder on any column, match all or any | ✓ | ½ (More filters, no any) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Filter count and Clear all | ✓ | ½ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Sort by any column | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Edit columns | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Row checkboxes, select page, select all N | ✓ | ½ (page only) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Bulk actions | ✓ owner, type, delete | ✓ assign, status, priority, delete | ✓ owner, stage | ✓ status, assignee, priority, delete | ✓ delete drafts | ✓ delete drafts | export | export | ✓ delete | export |
| Export (all or selected) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Pagination and rows per page | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hover row actions | ✓ call, WhatsApp | ✗ | ✗ | ✗ | ✓ print | ✓ print | ✓ print | ✗ | ✗ | ✓ call, directions |
| Import | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Inline edit in the table | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Preview side panel | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Period filter (this month, quarter) | via filter builder "in the last N days" | ✓ added | via builder | ✓ date | via builder | via builder | via builder | via builder | via builder | ✓ range |

Not matching yet (gaps that keep these screens below the leader): inline edit, preview panel, import on lists other than Leads, bulk email or WhatsApp, invoice bulk reminders and print.
