# ArchCRM: gaps per module against the category leader

This is the build checklist. A module counts as done only when a studio could use it all day instead of the leading product. Status: ✅ built and live · 🔨 in progress · ⬜ not started.

Order of work: Tasks → Leads and Contacts → Pipeline → Reports → Invoices and payments → Calendar → Projects → Quotations → Documents → Purchase → Mobile.

## Tasks (benchmark: Jira, Trello, Asana)
| Feature | Status |
|---|---|
| Boards with columns per status, configurable per firm (To do, In progress, Client review, Done, plus custom) | ✅ |
| Drag and drop cards between columns and to reorder in a column | ✅ |
| Card shows title, key (T-123), assignee avatar, due date (red when late), priority, labels, checklist count, comment count, attachments count | ✅ |
| Quick add at the foot of each column | ✅ |
| Card detail panel: description, status, assignee, reporter, due, priority, labels, linked lead/deal/project, checklist (subtasks), comments with @mentions, attachments, activity history | ✅ |
| Labels with colours (trade: carpentry, electrical, civil…; room) | ✅ |
| Filters: assignee, label, priority, due (overdue, this week), project; search | ✅ |
| Views: Board, List (sortable table), Calendar | ✅ |
| Project boards (per project) and a firm-wide "My work" board | ✅ |
| Watchers and notifications when assigned, mentioned or a watched task changes | ⬜ |
| Recurring tasks | ⬜ |
| Dependencies (blocked by) and a timeline | ⬜ |

## Leads (benchmark: HubSpot, Zoho CRM, LeadSquared)
| Feature | Status |
|---|---|
| Lead capture: Meta and Google lead ads, IndiaMART, portals, website forms, email parsing, assignment rules | ✅ (lead capture work) |
| Dense table with checkboxes; bulk assign, change status, priority, delete | ✅ (bulk add task still to do) |
| Saved views ("All open leads", "My hot leads", custom) | ✅ |
| Filter chips: source, status, owner, city, priority, created, follow-up; more filters | ✅ |
| Choose columns (kept per browser) | ✅ (drag to reorder still to do) |
| Import from Excel/CSV with column mapping and duplicate check; export to CSV/Excel | ✅ (CSV; .xlsx still to do) |
| Pagination with page size | ✅ |
| Custom fields | ⬜ |
| Lead score and first-response timer | ⬜ |
| Call and WhatsApp logging from the record | partly (manual call log) |

## Contacts (benchmark: HubSpot, Zoho)
| Feature | Status |
|---|---|
| Companies, and people under a company | ⬜ |
| Relationships (client, architect, vendor, consultant, referrer) | partly (types) |
| Merge duplicates | ⬜ |
| One timeline across leads, deals, projects, quotes, documents and payments | ⬜ |

## Pipeline (benchmark: Pipedrive, HubSpot deals)
| Feature | Status |
|---|---|
| Board, List and Forecast views | ✅ |
| Search and filters: owner, source, expected close | ✅ |
| Column header with count, total and a value bar; "+ Add deal" per column | ✅ |
| Compact card: client, "3BHK interior · Baner", amount, next activity, owner avatar | ✅ |
| Edit stages and probabilities | ✅ |
| Drag to Booked / Lost drop zones (asks for advance or reason); several pipelines | ✅ |
| Idle-deal warning (no activity in N days) | ⬜ |
| Won/lost reasons and reports | partly (reasons) |

## Dashboard and Reports (benchmark: HubSpot reports, Zoho Analytics)
| Feature | Status |
|---|---|
| Dashboard: rupee KPIs, pipeline by stage, Today timeline, new leads | ✅ |
| Reports: lead funnel, lead sources, response time, won and lost with reasons, team performance, site visits, collections and ageing, project margin | ✅ |
| Date ranges (incl. Indian financial year), person and pipeline filters, compare with previous period, CSV export, print | ✅ |
| Custom report builder and saved dashboards | ⬜ |
| Scheduled email of reports | ⬜ |
| Ad spend per source (cost per lead, cost per booking) | ⬜ (needs Meta/Google spend sync) |

## Invoices and payments (benchmark: Zoho Books, Razorpay)
| Feature | Status |
|---|---|
| GST tax invoices and proforma invoices, CGST/SGST or IGST by place of supply, GST by rate, amount in words | ✅ |
| Gap-free numbering per financial year on issue (INV/2026-27/0001, PI/…) | ✅ |
| Invoice from a project payment step (split by GST rate from the accepted quotation), from a quotation, or blank | ✅ |
| Part payments; project invoices update the project's payments and reports | ✅ |
| Void with reason (number stays used); proforma to tax invoice | ✅ |
| Client link and WhatsApp send; overdue reminders; UPI QR and pay link on the invoice | ✅ |
| Sales register CSV (GSTR-1 style) for the accountant | ✅ |
| Credit notes against issued invoices (own CN/FY number, in the sales register as negative) | ✅ |
| TDS deducted by the client recorded on payments | ✅ |
| Client picker from Contacts; project fills the client | ✅ |
| Debit notes | ⬜ |
| Online payment gateway (Razorpay payment links, auto reconcile) | ⬜ (needs Razorpay keys) |
| E-invoicing (IRN, QR from IRP) for firms above ₹5 Cr turnover | ⬜ |
| Recurring invoices (retainers, AMC) | ⬜ |
| Tally XML export | ⬜ |
| Email invoices with PDF | ⬜ (needs mail provider key) |

## Calendar (benchmark: Google Calendar, Calendly)
| Feature | Status |
|---|---|
| Month, week (hour grid), agenda; repeats; reminders; client invite | ✅ |
| Drag to reschedule in day, week and month views (meetings, visits, tasks, follow-ups; one day of a repeating meeting) | ✅ |
| Resize by dragging the bottom edge | ⬜ |
| Team view: everyone side by side for a day | ✅ |
| Day view | ✅ |
| Private .ics feed to subscribe from Google Calendar or Outlook (one way) | ✅ |
| Google Calendar two-way sync | ⬜ (needs Google OAuth app) |
| Booking link for clients | ⬜ |
| Left panel with "Show" legend and Upcoming (approved layout) | ✅ |

## Projects (benchmark: Procore, Buildertrend, Houzz Pro)
| Feature | Status |
|---|---|
| Stages, payment schedule, daily reports with workers and photos | ✅ |
| Task board per project | 🔨 (with Tasks) |
| Timeline (Gantt) | ⬜ |
| Snag list with photos and sign-off | ⬜ |
| Budget vs actual cost; change orders | ⬜ |
| Site photo gallery by room and date | ⬜ |
| Client portal: quotes, drawings, approvals, payments, progress | ⬜ |

## Quotations (benchmark: Zoho Books estimates, PandaDoc)
| Feature | Status |
|---|---|
| Room-wise BOQ with GST, versions, item library, client link | ✅ |
| E-signature on acceptance and view tracking | ⬜ |
| Optional items the client can tick | ⬜ |
| Templates per job type | ⬜ |
| Convert to invoice | ⬜ |
| Backlog (Aman, 2026-12-20): quality tiers (premium / standard / economy) with per sq ft rates, kinds of work (construction, design, interiors), and brand lists per material (cement: UltraTech, ACC…; TMT: Tata Tiscon, JSW…) with rates. Firms keep their own item and brand catalogue, start from a base quotation template and change only what they need. Ship with common Indian construction and interior items and brands. | ⬜ |

## Documents (benchmark: PandaDoc, Procore drawings)
| Feature | Status |
|---|---|
| Revisions, client approval with phone check, history | ✅ |
| Folders, bulk upload | ⬜ |
| Mark-up and comments on drawings; compare revisions | ⬜ |
| Approval certificate PDF | ⬜ |

## Purchase (benchmark: Zoho Inventory, Tally)
| Feature | Status |
|---|---|
| Purchase orders with GST, deliveries per line | ✅ |
| Purchase requests from site with approval | ⬜ |
| Vendor rate comparison | ⬜ |
| Vendor bills and payments | ⬜ |
| Material ledger per project | ⬜ |
