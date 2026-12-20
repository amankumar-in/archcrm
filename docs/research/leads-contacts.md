# Leads and Contacts (with Companies): research on the leading products

**Prepared:** 20 December 2026; revised the same day after independent review (`reviews/leads-contacts-review.md`). **Module slug:** `leads-contacts`. **Checklist ID prefix:** `LDC`.

**Leaders studied:** HubSpot Smart CRM / Sales Hub (Contacts, Companies and the Leads object, the sales workspace "Prospects" tab, record pages, duplicates manager, import and export, HubSpot mobile app) and Salesforce Sales Cloud Lightning Experience (Leads list views, Kanban, Lead Intelligence View, lead record page with Path, highlights and Activity composer, Convert Lead, duplicate and matching rules, Salesforce mobile app).

**Scope.** This file describes what the two leaders really ship for capturing, listing, filtering, working and converting leads, and for keeping the people (contacts) and organisations (companies or accounts) behind those leads. It covers index pages (table and board), saved views, filters, bulk actions, import and export, the create panel, the record page and its activity timeline, associations, the lead pipeline and lead stage automation, duplicate detection and merge, the settings that shape these screens, and the phone apps. It does not describe ArchCRM. Deals/opportunities, quotes, tasks and calendars are separate modules and appear here only where they touch a lead or contact (conversion, association cards, activity logging). Section 7 holds the few changes an Indian interior or architecture firm needs; everything before it describes the leaders as they are.

**How to read the evidence.** Every screenshot in `img/` is an element screenshot of a figure on the vendor's own help page (HubSpot Knowledge Base, Salesforce Trailhead) or of the vendor's App Store listing, taken on 20 December 2026 with headless Chromium. Some HubSpot figures are frames of animated GIFs; the frame captured is the one described in the caption. Five images are enlarged crops of a vendor figure (named `...-zoom` in the scratch set; marked "close-up" in captions). Names, e-mail addresses and data shown inside the screenshots are the vendors' fictional demo data.

---

## 1. Sources checked

All of these were opened on 20 December 2026. "Text" means the article text was read in full; "Figures" means its UI figures were captured.

| # | Source (URL) | Used for | What it confirmed |
|---|---|---|---|
| S1 | https://knowledge.hubspot.com/records/manage-leads | Text, figures | Leads index (CRM > Leads), sales workspace Prospects tab, preset views (Open leads, Target Accounts, Recent Activity, Not in Sequence, All), board icon, + Create view, Save view, bulk Edit / Assign / Delete / Enroll in a sequence, Super Admin needed to change stage or owner after Qualified/Disqualified, unowned leads hidden from workspace |
| S2 | https://knowledge.hubspot.com/records/create-leads | Text, figures | Leads object must be activated in Data Model; a lead needs a primary contact or company; create from contacts index (bulk "Create leads"), from leads index ("Create Lead" panel with Contact/Company switch, Lead Name, Lead Pipeline Stage, Lead Type, Lead Label), from workspace, from workflows |
| S3 | https://knowledge.hubspot.com/records/view-a-lead-record | Text, figures | Lead preview panel: activity icons (note, email, call, task, meeting), automatic stage moves New → Attempting → Connected, Qualified/Disqualified manual, "About this lead" actions, Lead stage tracker (Owner, Lead type, Stage, Schedule next activity, Last/Next activity), Previous activities (5 before lead creation), Recent communications (3), Recent/Upcoming activities, Review associations, Playbooks; removing the primary association deletes the lead |
| S4 | https://knowledge.hubspot.com/prospecting/manage-leads-using-the-hubspot-mobile-app | Text, figures | Mobile: menu > Leads, create icon, Pipeline dropdown, saved view tabs, Add views, board/list toggle, property filters, Sorted by, Lead overview with Lead information and Recent communications |
| S5 | https://knowledge.hubspot.com/records/create-and-manage-saved-views | Text, figures | + add view (view type: board, gantt…), name + confirm, edit columns dialog (checkbox, drag to reorder, X, Apply), Save; sharing Private / Team / Everyone / Custom; up to 5 tabs pinned, 6th auto-closes; drag tab to leftmost = default; clone view |
| S6 | https://knowledge.hubspot.com/records/view-and-filter-records | Text, figures | Index navigation, Preview on hover, inline association expand, column ⋮ "Filter by this column", quick filters, All filters panel (AND within group, OR between groups, clone group, delete), associated-object filter, 2 million association limit, Save / clone to new view |
| S7 | https://knowledge.hubspot.com/records/customize-quick-filters | Text, figures | Add/edit quick filter icons, up to 10 custom quick filters, only Super Admin or view creator can save them; unsaved quick filters are personal |
| S8 | https://knowledge.hubspot.com/records/bulk-edit-records | Text, figures | Select page / "Select all N records", Assign, Edit (Property to update; Append / Replace / Remove for multi-select), Delete (restorable, type the count), Create tasks, Add to static segment (100 at a time), Enroll in sequence, More; cell selection (drag, Shift-click, Cmd/Ctrl+C, edit icon); inline association bulk edit |
| S9 | https://knowledge.hubspot.com/records/manage-records-in-board-view | Text | Board inline edit, note/task quick actions on cards, hover activity pop-up, Cmd/Ctrl-click multi-select, Select all, bulk Edit/Delete on board, Sort by property or Manual (drag vertically, shared with others on the same view) |
| S10 | https://knowledge.hubspot.com/object-settings/select-properties-to-show-on-records-in-board-view | Text, figures | Board settings: Board group property, "No [property] lane" switch, lane values add/reorder/remove, lane summaries (beta, up to 3 metrics, abbreviate currency), Card settings (Show properties as, Show empty properties, Combine associations, Show quick actions, Show activity), Card contents (beta, up to 15 items), lane ⋮ (Rename, Edit color), drag lanes, collapse lane |
| S11 | https://knowledge.hubspot.com/records/create-records-on-the-updated-index-page (redirect from /records/create-contacts) | Text, figures | Add [object] ▾ > Create new; contact panel requires First+Last name or Email before other fields unlock; marketing-contact checkbox; board "+ [record]" at lane foot pre-fills pipeline and stage; associate during create; "Add timeline activity" checkbox |
| S12 | https://knowledge.hubspot.com/object-settings/set-up-fields-seen-when-manually-creating-records | Text, figures | Create form editor: add properties, make required (asterisk icon), add/require associations and labels, reorder, remove, Reset (type account number), conditional logic (controlling property, option, dependent properties, Required checkbox) |
| S13 | https://knowledge.hubspot.com/records/work-with-records | Text, figures | Classic record: left sidebar (highlight section, Actions menu items, activity icons, property cards), middle column tabs (About, Activities, Catch-up, Revenue, Intelligence), timeline controls (Collapse all, tabs, filters, Search activities, Actions: pin, history, copy link, delete), right sidebar association cards and attachments, record customisation (sections, side-by-side cards) |
| S14 | https://knowledge.hubspot.com/records/understand-the-default-record-layout | Text, figures | Universal record page (beta): header (up to 5 properties, avatar, two activity buttons + more, Actions, record tag, pagination "4 of 25", breadcrumbs, View classic experience), main workspace tabs, right sidebar tabs (Details, Attachments), Edit Card panel (up to 6 properties, filters, up to 5 quick filters, sort), List/Chips display, show/hide side panel, edit mode (+ Section, + Card, + Sidebar card, tabs, undo/redo, Publish and Exit) |
| S15 | https://knowledge.hubspot.com/object-settings/customize-records | Text, figures | Record layout editor (cards, sections, tabs, property list cards, clone/reset view, team assignment) |
| S16 | https://knowledge.hubspot.com/records/manually-log-activities-on-records | Text, figures | Activity types and icons (Email, Note, Call, Meeting, Task, WhatsApp, Log email/call/meeting/LinkedIn/WhatsApp/SMS/postal mail), fields (date, time, outcome, direction, type, attendees, follow-up task), default call outcomes and meeting outcomes; mobile logging (Follow up task switch, attach, outcome, type, duration) |
| S17 | https://knowledge.hubspot.com/records/filter-activities-on-a-record-timeline | Text | Activities tab filters (per user, per object), Filters button, Activity dropdown, team filter, search fields, Recent/Upcoming activity cards, Allbound timeline, activity History panel |
| S18 | https://knowledge.hubspot.com/records/associate-records | Text, figures | + Add on association card (Create new tab / existing search with filters), primary company, association labels, inline association table, association history (object type filter, View details), edit associations menu (Preview, Set/Remove as primary), Review associations bulk remove |
| S19 | https://knowledge.hubspot.com/records/manage-duplicate-records | Text, figures | Duplicates manager: default rule properties, daily scan, Edit columns, Filter (Owner, Create date, Similarity, Last activity date, Discovered date, Lifecycle stage), Review pair, Set properties to review, Merge and review next / Reject and review next, bulk merge criteria (Most recent engagement, Oldest engagement, Created first, Created last, Most recently updated), custom rules (2 per object, 9 properties), undo reject within 14 days, merge history, merge criteria rules, audit log |
| S20 | https://knowledge.hubspot.com/records/merge-records | Text, figures | Actions > Merge, choose secondary record, choose values, cannot unmerge, Merged [record] IDs property, merge history filter/export, 250-merge limit, what is kept |
| S21 | https://knowledge.hubspot.com/records/use-lifecycle-stages | Text, figures | Lifecycle stages (Subscriber, Lead, MQL, SQL, Opportunity, Customer, Evangelist, Other), forward-only automatic moves, Date entered/exited, Latest/Cumulative time in stage, Lead Status options (New, Open, In Progress, Open Deal, Unqualified, Attempted to Contact, Connected, Bad Timing) |
| S22 | https://knowledge.hubspot.com/properties/hubspots-default-lead-properties | Text | Full lead property list (Lead Name, Lead Owner, Lead Pipeline, Lead Pipeline Stage, Lead type, Lead Label, Disqualification Reason, Lead Disqualification Note, Call Count, Email Count, First Outreach Date, Time to First Touch, Owner Assigned Date, Record Source, Source lifecycle stage, Primary Associated Object Name…) |
| S23 | https://knowledge.hubspot.com/object-settings/set-up-lead-pipeline-automation | Text, figures | Two fixed progressions (to Attempting, to Connected), create a lead on lifecycle stage, create a follow-up lead on disqualification reason, stage-triggered workflow actions, manual move back stops automation |
| S24 | https://knowledge.hubspot.com/object-settings/set-default-index-page-views | Text, figures | All views / Default views / Recently deleted; More menu (Rename, Delete, Manage Sharing, Clone, Create Segment, Create Report, Export); Standard Views list; default view tabs for new users |
| S25 | https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app | Text, figures | Mobile menu, list filters and Reset, Sorted by, Add views, board swipe, global search (iOS tab, Android bar), create sheet (business card scan, QR, device import for contacts), edit/delete, offline note |
| S26 | https://knowledge.hubspot.com/import-and-export/import-records-for-a-single-object | Text, figures | Import wizard (Create and update / Create only / Update only, upload or paste, language, mapping with key icon, create property, Don't import column, Don't overwrite, duplicate check beta with merge rules and Winning record rows, consent checkbox, segment, date/number format) |
| S27 | https://knowledge.hubspot.com/import-and-export/export-records | Text, figures | View settings > Export, Export view dialog (format, name, language, Customize options), e-mailed link valid 30 days, limits |
| S28 | https://knowledge.hubspot.com/prospecting/configure-the-sales-workspace-settings | Text | Show Companies / Leads / Deals tabs, exclude users or teams |
| S29 | https://knowledge.hubspot.com/prospecting/review-sales-activity-in-the-sales-workspace | Text | Its banner says the page covers the **old** sales workspace and that on 27 April 2026 all accounts moved to the updated workspace by default; Super Admins can switch versions |
| S38 | https://knowledge.hubspot.com/sales-workspace/manage-sales-activities-in-the-updated-sales-workspace | Text, figures | Updated (current default) workspace: Summary tab with draggable, collapsible cards (Tasks card, Suggested tasks, schedule preview, Follow up on meetings), Companies / Leads / Deals tabs built on index tables (filters, Advanced filters, Edit columns), Tasks tab with saved views, Schedule tab (Day/Week/Month, Key filter, Upcoming meetings, Follow-up opportunities), activity Feed and Insights in the right-hand panel, optional Dashboard tab; no "View as user" (managers use shared saved views); Super Admin switch "Enable the new Sales Workspace" |
| S39 | https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules | Text, figures | Pipeline rules incl. "Require a deal to be created" when a lead is Qualified (Sales Hub Pro+), stage restrictions, editing access, deal approval (Enterprise), bypass rules, no bulk stage edit while rules are on |
| S40 | https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows | Text, figures | Rotate record to owner action; lead/deal/ticket distribution Load balanced / Round robin / Random; Assign to available users only; seat requirements; lead-owner sync must be off |
| S41 | https://help.salesforce.com/s/articleView?id=sales.customize_leadrules.htm&type=5 | Text | Lead assignment rules: entries assign to users or queues; one active rule; applies to manual, Web-to-Lead and import |
| S42 | https://help.salesforce.com/s/articleView?id=sales.setting_up_queues.htm&type=5 | Text | Queues: label, members, objects, notifications, Grant Access Using Hierarchies |
| S43 | https://knowledge.hubspot.com/forms/use-non-hubspot-forms | Text, figures | Non-HubSpot forms capture: settings switches, notification recipients, marketing-contact switch, field mapping by internal name |
| S44 | https://knowledge.hubspot.com/forms/create-and-edit-forms | Figures (headings read) | Form editor field options, required field, multi-step, progress bar, conditional logic, thank-you/redirect, styling, preview, embed |
| S45 | https://help.salesforce.com/s/articleView?id=sales.setting_up_web-to-lead.htm&type=5 | Text | Web-to-Lead: 500 leads/day, reCAPTCHA, default lead creator, response template, form generator (fields, return URL), generated HTML |
| S46 | https://help.salesforce.com/s/articleView?id=sales.creating_auto-response_rules.htm&type=5 | Text | Lead auto-response rules: one active, ordered entries, up to 25 filter criteria or formula, From/reply-to, template, default template fallback |
| S47 | https://knowledge.hubspot.com/one-to-one-email/send-and-reply-to-one-to-one-emails | Text, figures | One-to-one e-mail composer, associations picker |
| S48 | https://knowledge.hubspot.com/tasks/create-tasks | Text, figures | Create task panel, docked task composer on records, follow-up task from an e-mail |
| S49 | https://knowledge.hubspot.com/calling/make-calls-in-the-hubspot-browser | Text, figures | Call from record (Call from number, device: browser / phone / app), call from index phone link, Log Call dialog after hang-up |
| S50 | https://knowledge.hubspot.com/properties/restrict-view-edit-access-for-properties | Text, figures | Property view/edit access (Enterprise), hidden-value icon, edit-denied message |
| S51 | https://knowledge.hubspot.com/privacy-and-consent/how-do-i-perform-a-gdpr-delete-in-hubspot | Text, figures | Restorable vs permanent delete dialog, permission, e-mail blocklist, re-add routes, 30-day purge, single-record only |
| S52 | https://knowledge.hubspot.com/records/restore-deleted-records | Text, figures | Restore records page: 90 days, filters by date/workflow, 10,000 cap, export deleted, e-mail clash blocks restore |
| S53 | https://help.salesforce.com/s/articleView?id=sales.leads_convert.htm&type=5 | Text | Convert permissions, irreversible, converted lead hidden from search without "View and Edit Converted Leads", up to 20 matching opportunities, optional follow-up task, duplicate warning |
| S54 | https://knowledge.hubspot.com/records/view-record-property-history | Text, figures | Property history icon and panel, filters, Restore for UI/import/workflow changes |
| S55 | https://knowledge.hubspot.com/records/preview-a-record | Text, figures | Preview icon on rows, preview panel, autosave, leads preview-only (no View record) |
| S56 | https://knowledge.hubspot.com/scoring/build-lead-scores | Text, figures | Fit / engagement / combined scores for contacts, companies, deals; groups, decay, preview, test |
| S57 | https://knowledge.hubspot.com/sequences/enroll-contacts-in-a-sequence | Text, figures | Contacts only, one sequence at a time, bulk up to 50, daily send limit, enrol dialog |
| S58 | https://knowledge.hubspot.com/object-settings/automatically-create-and-associate-companies-with-contacts | Text, figures | Domain-based company create/associate, retroactive prompt, freemail rules, exclusions |
| S59 | https://knowledge.hubspot.com/object-settings/create-and-customize-lifecycle-stages | Figures | Lifecycle stage settings table |
| S60 | https://help.salesforce.com/s/articleView?id=sales.customize_mapleads.htm&type=5 | Text | Map Lead Fields for conversion |
| S30 | https://trailhead.salesforce.com/content/learn/modules/leads_opportunities_lightning_experience/create-and-convert-leads-lightning | Text, figures | Lead record tabs (Activity, Details, Chatter, Related), Lead Intelligence View metrics (Total, No activity, Idle, No upcoming, Overdue, Due today, Upcoming), New Lead form, Convert Lead (account, contact, opportunity, Record Owner, Converted Status, "Don't create an opportunity upon conversion") |
| S31 | https://trailhead.salesforce.com/content/learn/modules/leads_opportunities_lightning_experience/visualize-success-with-path-and-kanban | Text, figures | Path (Mark Status as Complete, Mark as Current Status, up to 5 key fields and 1,000 characters guidance per step), Kanban (Select list display, drag between columns, ▾ card menu Edit/Delete/Change Owner, charts, filters, Kanban Settings Summarize By / Group By) |
| S32 | https://trailhead.salesforce.com/content/learn/modules/lead-record-step-by-step/work-with-a-lead-record | Text, figures | Pencil inline edit, Edit button, New Task in activity, Mark Status as Complete, Mark as Current Status |
| S33 | https://trailhead.salesforce.com/content/learn/modules/sales_admin_duplicate_management/sales_admin_duplicate_management_unit_2 | Text, figures | Matching rules (Exact / Fuzzy methods, Match Blank Fields), duplicate rules (Allow/Block on create and edit, Alert text, Report), up to 3 matching rules per duplicate rule, 5 active matching rules per object |
| S34 | https://trailhead.salesforce.com/content/learn/modules/lex_salesforce1_basics/lex_salesforce1_basics_getting_started | Text, figures | Salesforce mobile: navigation menu, first four items become the bottom navigation bar, App Launcher, Edit navigation, action bar (3–4 actions + more), swipe left on list rows for actions, profile menu |
| S35 | https://apps.apple.com/us/app/hubspot/id1107711722 | Figures | HubSpot iPhone screenshots (contact record with Activity / Associations / About / Attachments tabs, floating tab bar) |
| S36 | https://apps.apple.com/us/app/salesforce/id404249815 | Figures | Salesforce iPhone screenshots (record action bar, Path with "Mark Stage as Complete", bottom nav with Leads) |
| S37 | Search results only (not opened): help.salesforce.com leads_convert.htm; admin.salesforce.com "Deal with duplicates" blog; Salesforce Ben split view guide | Text snippets | Converted lead not searchable without "View and Edit Converted Leads"; Potential Duplicates component can show card, toast, or both; Split View lists records left with detail right. These points are marked unverified where used. |

Added in the revision (S38–S60): the updated sales workspace, pipeline rules, owner rotation, forms, Salesforce assignment rules, queues, Web-to-Lead, auto-response, Map Lead Fields and conversion permissions (help.salesforce.com rendered in headless Chromium after a 15-second wait; its pages had no capturable figures, so Salesforce routing and capture are text-only), desktop composers, permissions, delete/restore, property history, preview, lead scoring, sequences and company auto-association. Not reached: a public screenshot of the updated workspace's Leads tab, a Salesforce lead Kanban grouped by Lead Status, and the HubSpot disqualify-reason screen.

---

## 2. Concepts the builder must get right first

These are facts about the leaders' data model that every screen below depends on.

1. **Contacts, companies and leads are three different things in HubSpot.** A contact is a person; a company is an organisation; a *lead* is a separate record that represents one sales-qualification effort and must always hang off a primary contact or company (S2). One contact can have several open leads (for example one per product line). Removing the association with the lead's primary contact deletes the lead (S3); additional associations can be removed safely.
2. **The contact also carries its own status fields.** `Lifecycle stage` (Subscriber → Lead → MQL → SQL → Opportunity → Customer → Evangelist, plus Other) and `Lead status` (New, Open, In Progress, Open Deal, Unqualified, Attempted to Contact, Connected, Bad Timing) live on the contact and company (S21). They are separate from the lead object's `Lead pipeline stage`. Automatic lifecycle changes only move forward.
3. **The lead object has a pipeline.** Default stages: New, Attempting, Connected, Qualified, Disqualified (S1, S3). New → Attempting and Attempting → Connected happen automatically from outreach and replies; Qualified and Disqualified are always set by a person (the two automatic progressions cannot be modified and run on the default lead pipeline only, S23); once a lead is Qualified or Disqualified only a Super Admin can change its stage or owner (S1). Leads also carry `Lead type` (for example New Business, Re-attempting, Upsell), `Lead label` (shown as coloured dots; Cold, Warm and Hot appear in figure 38, but the KB only says labels are editable, so these defaults are figure-only), `Disqualification reason` and a disqualification note (S22, figure 38).
4. **Salesforce works the other way round.** A Salesforce Lead is a standalone record holding person and company fields together (First/Last Name, Company, Title, Email, Phone, Lead Source, Lead Status, Rating, Industry, address) and is *converted* into an Account, a Contact and optionally an Opportunity (S30). After conversion the lead is locked and normally no longer searchable (search snippet, unverified).
5. **Both leaders identify duplicates by rules, not by one key.** HubSpot auto-deduplicates contacts on e-mail and companies on domain, and its duplicates manager compares name, e-mail, IP country, phone, postal code and company name (S19). Salesforce uses matching rules (exact or fuzzy per field) plus duplicate rules that allow with an alert or block (S33).

---

## 3. Screen-by-screen walkthrough

### 3.1 Contacts / Companies / Leads index page (table view)

**Purpose and path.** The list of every record of one object. HubSpot: top navigation CRM > Contacts (or Companies, or Leads; on some accounts under More > CRM). Each object has its own index; the object name in the page title is a dropdown that switches to related index pages such as activity types (S6, S17). Salesforce: the Leads tab in the Sales app opens the Leads list view (figure 72).

**Desktop layout by region (HubSpot, figures 1, 2, 3, 11).**

- **Page title row.** Object name with a dropdown caret ("Contacts ▾"), and under it the record count ("4 records") (figure 2). Right side: "Data Quality" link, an "Actions ▾" menu, an "Import" button and a dark primary "Create contact" button (figure 2). On other accounts the primary button reads "Add contacts ▾" / "Add deals ▾" and opens a menu whose first item is "Create new" (figures 4, 11; S11). A vertical "⋮" icon button sits to its left and opens "Manage duplicates" among other items (S19).
- **View tab strip.** One tab per open saved view ("All contacts", "My contacts", "Unassigned contacts", "Prospecting Agent contacts" in figure 1; user-made tabs in figures 2 and 3). The active tab is filled; tabs the user opened carry an "×" to close (figure 2). At the end: "+ Add view (5/50)" and an "All Views" link (figures 2, 3); the 50-view cap is printed in the UI but not stated in KB text (figure-only). In the newer layout the tab strip shows a small icon in each tab and a bare "+" (figure 1).
- **Toolbar row.** On the left a list/board view toggle (two square icon buttons, figure 2) or a single view-type button with a caret (figure 4). Then a search box labelled "Search ( / )" whose label shows that the "/" key focuses it (figures 1, 11), a "Filter" button that turns tinted and shows a count when filters are applied ("Filter (1)", figure 11), and "Sort by" (figure 1). On the right: pipeline dropdown for objects with pipelines, view-type icons, and a gear "view settings" icon with a blue dot when the view has unsaved changes (figure 11). Undo, clone and save icon buttons appear at the right end of the filter row once the view is modified (figures 2, 3).
- **Quick filter row.** One pill per quick-filter property: "Contact owner ▾", "Create date ▾", "Last activity date ▾", "Lead status ▾" for contacts (figure 1); "Deal owner ▾", "Create date ▾", "Last activity date ▾", "Close date ▾" for deals (figure 11). An applied filter turns into a filled chip with its count and an "×" ("Lifecycle stage (1) ▾ ×", figure 3). Then "Clear all", a round "+" (add quick filter) and a round pencil (edit quick filters), then "All filters" / "Advanced filters" which shows the count of advanced filters and an "×" ("All filters (1) ×") (figures 1, 3, 9, 10).
- **Table.** Header checkbox, then columns. Each column header shows its label, sort arrows and a "⋮" menu button (figures 12, 13). Rows: checkbox, an expand chevron for inline associations, a round avatar with initials (or the HubSpot sprocket or company logo), the record name as a coloured underlined link, then values; e-mail and domain values carry an external-link icon (figures 1, 3, 12). The name column can be frozen (figure 1 menu). A "+" at the right end of the header adds a column (figure 11).
- **Above-table buttons (some layouts).** "Export" and "Edit columns" buttons sit above the right side of the table (figure 3).
- **Footer.** "‹ Prev 1 2 3 Next ›" pagination and a page-size menu ("50 per page ▾", "100 per page ▾") (figures 1, 2, 11, 14).

![Contacts index page with the column "⋮" menu open, showing Sort ascending, Sort descending, Filter by this column, Set up smart property, View column insights, Add conditional highlighting, Freeze column, Add column and Remove column; quick filter pills and All filters above. Source: HubSpot KB S6.](img/leads-contacts-01-contacts-index-column-menu.png)

![Contacts index with four rows selected: the bulk bar reads "4 contacts selected" with Enrich records, Fill smart properties, Assign, Share, More ▾ and a close ×; page header shows "Contacts ▾ / 4 records", Data Quality, Actions ▾, Import, Create contact, and view tabs with "+ Add view (5/50)". Source: HubSpot KB S18.](img/leads-contacts-02-contacts-index-header-bulkbar.png)

![Contacts index with an applied quick filter chip "Lifecycle stage (1) ▾ ×", Clear all, the round + and pencil quick-filter buttons, Advanced filters, and Export / Edit columns buttons above the table. Source: HubSpot KB S21.](img/leads-contacts-03-contacts-index-quick-filter-chip.png)

![Index header controls in icon form: "⋮" button, dark "Add contacts ▾" button, then search, filter, sort, view-type (table icon with caret) and settings gear icons. Source: HubSpot KB S11.](img/leads-contacts-04-index-toolbar-icons.png)

**Column menu (figure 1).** Clicking "⋮" on a column header opens: Sort ascending; Sort descending; Filter by this column (opens a value picker; press Enter to apply; the filter clears on refresh unless saved, S6); Set up smart property (disabled when not available); View column insights; Add conditional highlighting; Freeze column; Add column; Remove column.

**Row interactions.** Hovering a row shows a "Preview" button that opens the record in a right-side preview panel; clicking the name opens the full record (S6). The row chevron expands a nested table of associated records of a chosen object ("Associated Companies (1) ▾") with its own search, "+ Add quick filter", and its own bulk bar (figure 14).

**Selection and bulk actions (figures 2, 12, 13).** Ticking rows replaces the toolbar with a selection bar: "N contacts selected", then actions. For contacts the bar shows Enrich records, Fill smart properties (disabled without data), Assign, Share, Edit, Delete, Create tasks, Enroll in sequence and "+ Create leads" (figure 13); narrower screens collapse later actions into "More ▾" (figure 2). The header checkbox selects the current page; a button then offers "Select all 185 companies" (figure 12). Actions (S8):

- **Assign** opens a dialog to pick an owner, then "Assign".
- **Edit** opens a dialog with "Property to update"; for multi-select properties the user chooses Append to current value(s), Replace current value(s), or Remove from current value(s); then "Update".
- **Delete** is restorable; the dialog asks the user to type the number of records before "Delete"; it needs Bulk delete permission.
- **Create tasks** opens a right panel and creates one task per selected record on the current page only.
- **Add to static segment** (100 at a time), **Enroll in workflow** (100 at a time), **Enroll in sequence**, legal basis, subscriptions, set as marketing / non-marketing (contacts, under More).
- **Create leads** (contacts) opens a right panel to choose Lead Pipeline, Lead pipeline stage, Lead Type and Lead Label for one new lead per contact (S2).

**Cell selection (S8).** In table view the user can click-drag or Shift-click across cells to select a range, copy with Cmd/Ctrl+C or the copy icon, and, if the cells are in one column, click an edit icon to update them through the same "Property to update" dialog.

![Bulk selection header: "100 companies selected" with a "Select all 185 companies" button and "Enrich records"; header checkbox ticked; column headers with sort arrows and "⋮". Source: HubSpot KB S8.](img/leads-contacts-12-select-all-records.png)

![Bulk bar on the contacts index with "2 contacts selected" and actions Enrich records, Fill smart properties (disabled), Assign, Share, Edit, Delete, Create tasks, Enroll in sequence and "+ Create leads". Source: HubSpot KB S2.](img/leads-contacts-13-contacts-bulk-create-leads.png)

![A contact row expanded to show a nested "Associated Companies (1)" table with its own search, "+ Add quick filter", and a nested bulk bar (1 company selected: Enrich records, Fill smart properties, Assign, Share, Edit, Delete, More); quick filter chips "Lead status (1)" and "Contact owner (5)" above; "100 per page". Source: HubSpot KB S8.](img/leads-contacts-14-inline-associated-records.png)

**States.** No vendor figure shows the empty index or a no-results state; see Unevidenced list. Loading uses skeleton rows in the product (unverified).

**Salesforce equivalent (figures 72–76).** The Leads list view header shows the object icon, "Leads" over the list view name with a caret ("All - Leads ▾") and a pin icon to make the view the default. Right-side buttons: Open in Quip, New, Intelligence View, Import, Add to Campaign and an overflow caret. Under that: "N item selected" status text, "Search this list...", and an icon group: List View Controls (gear ▾), Select list display (▾), Refresh, Edit (inline edit pencil), Charts, Filters. Columns have a ▾ header menu; the sorted column shows an arrow ("Name ↑"). Rows show a row number, checkbox, linked name, click-to-dial phone icon, a Source icon and a row-level ▾ action menu (figure 72). "Select list display" offers Table, Kanban and Split View (figure 73, an Opportunities list). The Filters panel (figure 74, also an Opportunities list) slides in from the right with "Filter by Owner", "Matching these filters" rows, "Add Filter", "Remove All", "Filter Logic" and an inline editor of Field / Operator / Value with "Done" (figure 74).

![Salesforce "All - Leads" list view with header buttons (Open in Quip, New, Intelligence View, Import, Add to Campaign), list controls, sortable columns with ▾ menus, click-to-dial phones and row action menus. Source: Trailhead S30.](img/leads-contacts-72-sf-leads-list-view.png)

![**Opportunity screen, not Leads.** Salesforce list header with the "Select list display" menu open: Table (checked), Kanban, Split View; neighbouring gear, refresh, pencil, chart and filter icons. Source: Trailhead S31.](img/leads-contacts-73-sf-list-display-menu.png)

![**Opportunity screen, not Leads.** Salesforce list view Filters panel: Filter by Owner, Matching these filters, Add Filter, Remove All, Filter Logic, and a Field / Operator / Value editor with Done. Source: Trailhead S31.](img/leads-contacts-74-sf-list-filters-panel.png)

**Lead Intelligence View (Salesforce, figures 75, 76).** Opened from the "Intelligence View" button on the Leads home; "List View" returns (S30). A coloured band at the top shows clickable metric tiles: Total Leads, No Activity, Idle, No Upcoming, Overdue, Due Today, Upcoming (definitions: no completed activities; past activity but none completed in 30 days; recent activity but nothing scheduled; overdue activities; due today; due in the next 30 days). Filters "Created [Last Month ▾]" and "Owner [Me ▾]" sit on the band. Below, a table (Name, a bookmark column, Title, Company, Lead Status, Lead Source, Last Activity, Actions with e-mail and call icons) and bulk buttons Add to Campaign, Change Status, Change Owner, Send List Email, Assign Label (these buttons are figure-only; the Trailhead text does not list them). The status line reads "22 items • Filtered by Created Date, Me, Total Leads".

![Salesforce Lead Intelligence View with metric band, filters, bulk buttons (Add to Campaign, Change Status, Change Owner, Send List Email, Assign Label) and a lead table with per-row e-mail and call actions. Source: Trailhead S30.](img/leads-contacts-75-sf-lead-intelligence-view.png)

![Close-up of the Intelligence View metric band: Total Leads 22, No Activity 22, Idle 0, No Upcoming 0, Overdue 0, Due Today 0, Upcoming 0, with Created and Owner filters. Source: enlarged crop of the Trailhead S30 figure.](img/leads-contacts-76-sf-intelligence-kpis.png)

### 3.2 Saved views: open, create, share, clone, manage

**Add view popover (figures 5, 6).** The "+" at the end of the tab strip opens a popover titled "Create new view" with tiles Table, Board, Report, Calendar, Gantt (view types offered depend on the object), and below them "Add existing view ›" and an "All views ↗" link. Picking a type asks for a name with a confirm tick (S5).

**Tab behaviour (S5).** Up to five opened views stay pinned as tabs; opening a sixth closes the oldest automatically. Dragging a tab to the leftmost position makes it the user's default view. Clicking a tab's "×" hides it (it can be reopened from Add view).

**Saving.** Changing filters or columns on a view marks it modified; the bottom-right offers "Save" and a "clone to new view" icon (S5, S6). Filter changes made by a user who is not the owner are kept for that user only (S5).

**Sharing (S5).** Gear (view settings) > Manage sharing: Private (only you and Super Admins), Team, Everyone, Custom (chosen teams or users).

**All views page (figure 7; S24).** Tabs "All views", "Default views", "Recently deleted". Search views, filters by object ("Contacts ▾ ×"), "Owner ▾", "Last used ▾", "Clear All". Table columns Object, View Name, Owner. Hovering a row shows Preview, Share and "More ▾" with Rename, Delete, Manage Sharing, Clone, Create Segment (badged "new"), Create Report, Export. Footer "Views: 6". Deleted views stay in "Recently deleted" for 90 days (S24). Deleted views can be restored from "Recently deleted".

**Default view tabs (figure 8; S24).** Super Admins pick which views new users see as tabs. Left: "Standard Views" checklist (All contacts, Marketing contacts, My contacts, My recently assigned contacts, My uncontacted, Needs email follow-up, Needs next action, Unassigned contacts) and "Custom Views" checklist with a search box. Right: a live preview of the tab strip.

![The "+" add-view popover: "Create new view" with Table, Board, Report, Calendar and Gantt tiles, "Add existing view" and "All views". Close-up crop of a frame from the HubSpot KB S5 animation.](img/leads-contacts-05-add-view-popover.png)

![Deals board saved view: add-view popover open, coloured stage pills with counts, cards with amount/dates/owner, an activity chip ("No upcoming", "3 years ago"), card icon row, lane totals and weighted amounts at the foot, and a status bar "276 deals in view" with refresh and Export. Source: frame of HubSpot KB S5 animation.](img/leads-contacts-06-deals-board-saved-view.png)

![All views manager: All views / Default views / Recently deleted tabs, search and filters, and a row's More menu with Rename, Delete, Manage Sharing, Clone, Create Segment, Create Report, Export. Source: HubSpot KB S24.](img/leads-contacts-07-all-saved-views-more-menu.png)

![Default views editor: Standard Views and Custom Views checklists on the left and a preview of the resulting tab strip on the right. Source: HubSpot KB S24.](img/leads-contacts-08-default-view-tabs.png)

### 3.3 Filters: quick filters, column filter, All filters panel

**Quick filters (figures 9, 10; S7).** The round "+" adds a property as a new quick-filter pill (up to ten custom ones). The pencil opens an editor where each pill's property can be swapped, more added ("Add quick filter"), any removed, or all removed ("Delete all quick filters"), then "Done". Only Super Admins or the view's creator can save quick filters to the view; otherwise they are personal.

**All filters panel (figure 11; S6).** "All filters" opens a right panel titled "All filters" with an "×". Top part: quick filters ("+ Add filter"). Then "AND" and the "Advanced filters" heading. Filters live inside group cards ("Group 1") with clone and delete icons; each filter row reads as a sentence ("Deal stage is any of Closed Won … or Closed Lost …") with its own "×". "+ Add filter" adds to the group (AND); "or" then "+ Add filter group" starts a new group (OR). A separate "Association" section ("Filter by associated object", "+ Add filter"; figure 102) filters by one associated object's properties, optionally narrowed by association label (not available above two million associations). Closing the panel applies filters; the view must be saved to keep them.

![Quick filter row showing "Lead status ▾", "Clear all", the round + (add quick filter, highlighted) and pencil buttons, and "All filters (1) ×". Source: HubSpot KB S7.](img/leads-contacts-09-quick-filter-add.png)

![Same quick filter row with the pencil (edit quick filters) highlighted. Source: HubSpot KB S7.](img/leads-contacts-10-quick-filter-edit.png)

![All filters panel on the contacts index: Quick filters listed as rows ("Contact owner Add a value" … with delete icons) and "+ Add quick filter", then AND and an "Association — Filter by associated object — + Add filter" section; the footer bar shows "880 contacts", refresh, Export, Reset and Publish. Source: frame of HubSpot KB S6 animation.](img/leads-contacts-102-all-filters-association-section.png)

![Deals index with the All filters panel open: + Add filter, AND, Advanced filters, Group 1 with clone/delete, a filter sentence, + Add filter and "or + Add filter group"; the toolbar shows "Search ( / )", "Filter (1)", "Sort by" and an "All filters (1) ×" chip; pagination "50 per page". Source: HubSpot KB S6.](img/leads-contacts-11-all-filters-panel.png)

### 3.4 Board view (objects with pipelines, including leads)

**Purpose.** Records as cards in lanes by pipeline stage (or any single-select property). Objects with pipelines (leads, deals, tickets, custom objects) get a board grouped by stage (S9). Board views can also be saved for other objects grouped by a single-select property (S10); the contacts "All views" list in figure 7 includes a "New board view".

**Toggle and pipeline (figure 19).** A pipeline dropdown ("Sales Dashboard Pipeline ▾"), a board icon (selected), a table icon, the settings gear, and a collapse "^" button.

**Lanes (figures 6, 18, 38).** Lane header: stage name in a coloured pill plus a count badge ("Qualified To Buy" 1). On the leads board lane headers read "New 1", "Attempting 2", "Connected 1", "Qualified 0", "Disqualified 0", each with a "‹" collapse control (figure 38). Lane foot: "+ Deal" (or "+ [object]") button that opens the create panel with pipeline and stage pre-filled (figure 18; S11). Optional lane summaries at the foot or top (up to three metrics such as total amount and weighted amount; figure 6; S10). Lane ⋮ menu: Rename stage, Edit stage color; lanes can be dragged to reorder and collapsed (S10).

**Cards (figures 6, 18, 38).** Record name link, then up to 15 display items: properties with icons (amount, dates, owner avatar), association chips, and a divider. On lead cards: Company, Lead Type, Created date, the label dot (Cold blue, Warm yellow, Hot red in figure 38; default label values are figure-only) and chips for the associated company and contact (figure 38). Card footer: quick-action icons (preview, AI, e-mail, note/task) and an activity chip showing the last or next activity; hovering the chip opens a pop-up of previous and one upcoming activity with "View details" and "View all activity" (S9).

**Interactions (S9).** Drag a card to another lane to change stage (drop target is the lane). Hover a property on a card and click the pencil to edit it inline. Cmd/Ctrl-click cards to multi-select; "Select all N" at the top; then Edit or Delete in bulk. "Sort by" sorts each lane by a property, or "Manual" lets users drag cards vertically within a lane; manual order is shared by everyone on that saved view.

**Board settings (figure 20; S10).** Gear > Board settings: Board group property, "No [property] lane" switch, which values appear as lanes (add, drag to order, remove). Card settings: "Show properties as", "Show empty properties", "Combine associations", "Show quick actions", "Show activity". Card contents (beta): "+ Add ▾" list of draggable items with "×" (Open since, Create Date, Close Date, Amount, Deal owner, Associations ▾ with object picker, Deal Tags, Quotes).

![A board lane headed by a "Qualified To Buy" pill and count, one card (name, amount, date, owner, date, footer icons) and a "+ Deal" button at the lane foot. Source: HubSpot KB S11.](img/leads-contacts-18-board-lane-add-record.png)

![Pipeline dropdown next to the board-view icon (selected), table icon, settings gear and collapse button. Source: HubSpot KB S10.](img/leads-contacts-19-board-view-toggle.png)

![Board "Card contents" panel: "+ Add ▾" and draggable rows Open since, Create Date, Close Date, Amount, Deal owner, Associations (Companies, Contacts), Deal Tags, Quotes, each removable. Source: HubSpot KB S10.](img/leads-contacts-20-board-card-contents.png)

**Salesforce Kanban (figures 85–89; S31).** All Trailhead Kanban figures show **Opportunities**, not Leads. A Leads list view offers the same Kanban display (grouped by Lead Status by default), but no lead Kanban screenshot was found (U-29). Chosen from "Select list display". Columns are a blue chevron bar with stage name and count ("Proposal/Quote (1)"); under each header the column total in green ("$23,000"). Cards show linked name, related account, score and stage, with a ▾ menu (Edit, Delete, Change Owner). Drag a card into another column to change stage; the dragged card is drawn tilted with a shadow (figure 86). A warning triangle on a card flags records that need attention (figure 87). Kanban Settings: "Summarize By" (a currency field) and required "Group By" (figure 88). A details panel on the right shows the selected record's fields, Key Fields and Guidance for Success (figure 89). Record-type tabs can split the board ("CHANNEL (PARTNER) (1)", figure 85); the header shows "1 item • Sorted by Last Activity • Updated a few seconds ago".

![**Opportunity screen, not Leads.** Salesforce Kanban of All Opportunities: chevron stage bar with counts, green column total, a card with ▾ menu, record-type tabs and status line. Source: Trailhead S31.](img/leads-contacts-85-sf-kanban.png)

![**Opportunity screen, not Leads.** Salesforce Kanban drag: a card being dragged from Proposal/Quote toward the next column, drawn tilted with a shadow, with an orange arrow showing the move. Source: Trailhead S31.](img/leads-contacts-86-sf-kanban-drag.png)

![**Opportunity screen, not Leads.** Salesforce Kanban columns with totals and cards; warning-triangle icons on cards that need attention. Source: Trailhead S31.](img/leads-contacts-87-sf-kanban-alerts.png)

![**Opportunity screen, not Leads.** Salesforce "Kanban Settings" dialog: Summarize By (Annual Contract Value) and required Group By (Type), Cancel and Save. Source: Trailhead S31.](img/leads-contacts-88-sf-kanban-settings.png)

![**Opportunity screen, not Leads.** Salesforce list header with the details-panel toggle active and a "Details" side panel showing the selected record, Key Fields and Guidance for Success. Source: Trailhead S31.](img/leads-contacts-89-sf-kanban-details-panel.png)

### 3.5 View settings and export

**View settings panel (figure 15; S5, S27).** The gear opens "View settings" with sections. *Table* (collapsible): "Edit columns" with a keyboard shortcut shown as ⌘⇧L and a blue dot when changed, "Table settings ›" (zebra striping and similar). *Data*: "Filters ›" (blue dot when set), "Sort by ›", "Show metrics". *Sharing*: "Copy link to view", "Manage sharing", "Export" (shortcut ⌘⇧X). The full settings also include Name, view type, sort order and Delete (S5).

**Edit columns dialog (S5).** Checkbox list of properties and associations, a "Selected columns" list where items are dragged to reorder or removed with "×", then "Apply".

**Export view dialog (figure 16; S27).** Title "Export view" with "×". "Send to": the file is posted to the Notifications Center and listed in Export Audit; "Not getting our emails?" link. "Prepare your export file": "Exporting: My contacts 881 rows in 1 file", "Export name", "File format" (CSV, XLS, XLSX), "Language of column headers". "Data included in export" summary bullets. "Customize" (expandable): "Include all email addresses"; properties radio (Properties and associations in your view / All properties on records / All properties and all associations on records, with a "May result in slower exports" note); associations options (Include associated record name; up to 1,000 associated records per column, or all, which is CSV-only). Buttons "Export" and "Cancel". The download link arrives by e-mail and expires after 30 days; 300 exports per rolling 24 hours, three at a time (S27).

![View settings panel: Table (Edit columns ⌘⇧L, Table settings), Data (Filters, Sort by, Show metrics), Sharing (Copy link to view, Manage sharing, Export ⌘⇧X). Source: HubSpot KB S27.](img/leads-contacts-15-view-settings-panel.png)

![Export view dialog: Send to note, export name, file format, header language, data summary, Customize options with radios and checkboxes, Export and Cancel buttons. Source: HubSpot KB S27.](img/leads-contacts-16-export-view-dialog.png)

### 3.6 Import wizard

**Path.** Index page "Import" button, or Data Management > Import > "Import data" > "Advanced imports (all objects)" (S26). A lighter "quick import" exists for contacts only.

**Steps (figure 53).** A four-step progress line: Type ✓ — Upload — Map — Details. *Upload your files* page: links to file requirements and to how duplicates are detected; "Choose how to import Contacts" dropdown (Create and update Contacts / Create new Contacts only / Update existing Contacts only); "Contacts file" with links "View import property requirements", "Download example file", "Sheet Builder"; a dashed drop zone ("Drag and drop or choose a file … All .csv, .xlsx, and .xls file types are supported. You can also paste directly from your spreadsheet."); "Same-object associations" checkbox; "Select the language of the column headers in your file" dropdown.

**Map (figure 54).** Table with columns: Column Header From File, Preview Information (three sample values), Mapped (green tick), Import As (object or "Choose how to import ▾"), HubSpot Property (searchable dropdown, "Choose or create a property"). The Import As menu lists object properties, Association label and "Don't import column". Rows can be edited with "Edit column values". The unique identifier row shows a key icon (Record ID, Email for contacts, Company domain name for companies). Options: create a new property inline, "Don't overwrite" per column, "Don't import data in unmapped columns" (S26).

**Duplicate check (beta; figures 55, 56).** Only for accounts opted into the Duplicate Management at Import beta (Data Hub Professional/Enterprise), when importing a single file for one object (contacts or companies), in Create and update mode, under 20,000 rows; it does not check duplicates inside the file itself: "Check for duplicates" shows "Duplicate groups (17)", the default detection rule and default merge rule ("Most complete record wins"; alternatives "HubSpot always wins", "CSV always wins") with "Change merge rule". Each group shows a "Winning record" row and child rows from "HubSpot" and "CSV (row 3)"; bulk actions Approve merges, Mark as not duplicates, Remove from import; per-row Actions include Preview the merge and Undo (S26).

**Details.** Import name, a required consent checkbox (contacts expect to hear from you; not a purchased list), optional create-a-segment, marketing status, date and number formats, then "Finish import", which opens a status timeline with an estimated completion time (S26).

![Import "Upload your files" step with the Type–Upload–Map–Details stepper, Create and update Contacts dropdown, file links, drag-and-drop zone with "paste directly from your spreadsheet", same-object association checkbox and header language. Source: HubSpot KB S26.](img/leads-contacts-53-import-upload.png)

![Import mapping table: Column Header From File, Preview Information, Mapped ticks, Import As dropdown (Deal properties, Task properties, Association label, Don't import column) and HubSpot Property, plus an "Edit column values" button. Source: frame of HubSpot KB S26 animation.](img/leads-contacts-54-import-map-columns.png)

![Import duplicate check: "Duplicate groups (17)", default detection rule fields, default merge rule "Most complete record wins" and "Change merge rule". Source: HubSpot KB S26.](img/leads-contacts-55-import-duplicate-rule.png)

![Import duplicate group: a "Winning record" row with checkbox and chevron, and child rows from "HubSpot" and "CSV (row 3)". Source: HubSpot KB S26.](img/leads-contacts-56-import-duplicate-rows.png)

### 3.7 Create record panel (contact, company, lead) and its settings

**Contact create panel (figure 17; S11).** A right-side panel "Create Contact" with "×". Top-right link "Edit this form ↗" (admins). Fields in order: Email, First name, Last name, Contact owner (dropdown defaulting to the current user), Phone number, Postal code, Company name; then "Allow your team to market to this Contact" with a checkbox "Set this contact as a marketing contact" and an info icon. The other fields stay locked until First name and Last name, or Email, are filled. Footer: "Create" (primary), "Create and add another", "Cancel". HubSpot recommends e-mail because it uses e-mail for deduplication and to auto-associate the company (S11).

**Lead create panel (S2).** "Create Lead" opens a panel with a choice of "Contact" or "Company" lead, a dropdown to pick the existing record, "Lead Name", "Lead Pipeline Stage", "Lead Type", "Lead Label" and "Create Lead". If lead-owner sync is on, users only see contacts or companies they own.

**From a board lane.** "+ [record]" pre-fills pipeline and stage; the panel has an "Associate [record] with" section and an "Add timeline activity" checkbox that copies existing activities from the associated record (S11).

**Create form editor (figures 57–59; S12).** Settings > Objects > [object] > "Customize the 'Create [object]' form". Full-screen editor with a dark header ("Edit Contact form", "Back", "Preview", "Reset", "Save", "Save and close"), a left icon rail (properties, associations, conditional logic), a left panel "Add properties" with search, a hint that e-mail, first name or last name must be required, and collapsible property groups with checkboxes (locked defaults shown greyed and ticked). The right side previews the form. Hovering a field shows a small toolbar: asterisk ("Make required"), conditional logic, delete; fields have drag handles. Conditional logic panel: "+Add logic", rules listed per controlling property ("Buying Role (1)" "…is Blocker, then show: Employment …") with edit and delete; in the preview a callout under the controlling field reads "If Buying Role is equal to Blocker, then show: Employment Role Edit" and a "Hide conditional properties" toggle. Reset asks the admin to type the account number.

![Create Contact right panel: Edit this form link; Email, First name, Last name, Contact owner, Phone number, Postal code, Company name; marketing-contact checkbox; Create, Create and add another, Cancel. Source: HubSpot KB S11.](img/leads-contacts-17-create-contact-panel.png)

![Create form editor "Edit Contact form": icon rail, "Add properties" panel with search, required-field hint and property group checkboxes, and the Create Contact preview with Email* and First name*. Source: HubSpot KB S12.](img/leads-contacts-57-create-form-editor.png)

![Field hover toolbar in the create form editor with the asterisk "Make required" tooltip, conditional-logic and delete icons; drag handles on fields. Source: HubSpot KB S12.](img/leads-contacts-58-create-form-make-required.png)

![Conditional logic in the create form editor: "+Add logic", a rule under "Buying Role (1)" with edit/delete, and a preview callout "If Buying Role is equal to Blocker, then show: Employment Role" with "Hide conditional properties". Source: HubSpot KB S12.](img/leads-contacts-59-create-form-conditional-logic.png)

**Salesforce New Lead (figure 77; S30).** A centred modal "New Lead" with "* = Required Information". Section "Lead Information" in two columns: Lead Owner (current user, read-only), Phone; Name group (Salutation dropdown, First Name, *Last Name), Mobile; *Company, Fax; Title, Email; Lead Source (picklist "--None--"), Website; Industry, *Lead Status ("Open - Not Contacted"); Annual Revenue, Rating; No. of Employees. Then "Address Information". Footer: Cancel, Save & New, Save. Edited fields are tinted and show a small undo arrow to revert that field.

![Salesforce New Lead modal: Lead Information fields in two columns with required markers, picklists, tinted edited fields with revert arrows, Address Information, and Cancel / Save & New / Save. Source: Trailhead S30.](img/leads-contacts-77-sf-new-lead-form.png)

### 3.8 Contact and company record page (classic three-column layout)

**Path.** Click a record name anywhere. URL pattern (HubSpot): `/contacts/<portalId>/record/0-1/<recordId>` for contacts, `0-2` for companies (from memory, unverified). The layout has a left sidebar, a middle column with tabs, and a right sidebar (S13; figure 21).

**Left sidebar (figures 21, 22, 23).**

- Top line: "‹ Contacts" back link to the index (keeps the view) and "Actions ▾".
- Highlight block: round avatar (initials or logo), record name, secondary properties (job title and company; e-mail as a link with an external-link icon and a copy icon). Hover the block and click the pencil to edit these display properties.
- Activity buttons: a row of round icon buttons with labels under them: Note, Email, Call, Task, Meeting, More (figures 22, 41); deals show Email, Call, Meeting, Task, Log SMS, More (figure 30). The order can be customised; More lists the rest (WhatsApp, Log email, Log call, Log meeting, Log LinkedIn, Log WhatsApp, Log SMS, Log postal mail) (S16).
- Property cards: "Key information" / "About this contact" / "Information", each collapsible with "Actions ▾" and a gear. Each property shows a small grey label over its value; hover a value and click the pencil to edit inline (figure 22: Contact owner, Lead Status "Attempted to contact", Lifecycle Stage "Other", Last Contacted "--").
- Actions menu (figure 23): Follow; View all properties; View property history; View association history; Summarize (AI); Search in Google ↗; Send opt-in email; Opt out of email; Restore activity ↗ (deleted engagements within 90 days); View record access; Merge; Clone; Delete; Export contact data.

**Middle column (figures 21, 24, 25).** Tabs (default set varies by plan): About, Activities, Catch-up, Revenue, Intelligence, More ▾, and "⚙ Customize" for admins. A ">>" button collapses the right sidebar to widen the middle (figure 21).

- *About tab (figure 25)*: an AI "record summary" card (generation date, refresh, numbered source chips, thumbs up/down, copy, "+ Ask a question"), a "Contact profile" property card in two columns with a gear, a collapsible "Enrollments" section, and "Communication subscriptions".
- *Activities tab (figure 24)*: sub-tabs "All activities", "Notes", "Emails", and "More ▾" (Calls, Tasks, Meetings) — in wider layouts all appear inline (Activity, Notes, Emails, Calls, Tasks, Meetings; figure 21). A "Search activities" field, filter dropdowns "Activity ▾", "All time ▾", "Activity assigned to ▾" (plus a Filters button for type-specific filters such as call outcome, S17), and "Collapse all ▾" (Expand all / Collapse all). The type tab shows a create button ("Create Note" on the Notes tab, figure 21). Entries are grouped under month headings ("March 2026"). Each entry is a card with an expand chevron, a bold title ("Note by …", "Logged email by …", "Deal Activity", "Contact Activity"), a timestamp, and a body preview; system entries read as sentences with links ("… moved Fine Wines - New Deal to Closed Lost. View details"). Hovering an entry shows Actions: pin, history, copy link, delete (S13); a pinned activity stays at the top. Search covers e-mail subject, task subject and body, note body, call body and meeting body.

**Right sidebar (figures 21, 26, 27, 28).** One collapsible card per associated object: header "Companies (1)" / "Deals (6)" with "+ Add" and a gear. Company items show a "Primary" tag, name link, domain with copy icon, phone, and "Add association label". Deal items show name link, Record ID, Close date and an inline-editable stage dropdown ("Deal Stage: Closed won ▾"). Cards show up to a few items then a "View associated Deals ↗" link. Inside a card: a search icon and "Sort by: Deal Stage ▾ Descending ▾" (figure 27). Empty cards show an illustration and a one-line purpose ("Track the customer requests associated with this record.") (figure 28). An "Attachments" card has "Add ▾", "Recently uploaded" files with "×", and "View all attachments" (figure 26). Users may reorder sidebar cards for themselves (S13).

![Classic contact record: left sidebar with breadcrumb, Actions, avatar, name, e-mail, activity buttons and property cards; middle Overview/Activities tabs with search, Collapse all, type sub-tabs, "Create Note" and a note entry; right sidebar cards (record summary, Listings, Leads, Companies with Primary tag, Deals). Source: HubSpot KB S15.](img/leads-contacts-21-contact-record-classic.png)

![Left sidebar close-up: "‹ Contacts" and Actions, name, title, e-mail with copy, Note/Email/Call/Task/Meeting/More buttons, and a "Key information" card with Contact owner, Lead Status, Lifecycle Stage, Last Contacted. Source: HubSpot KB S13.](img/leads-contacts-22-record-left-sidebar.png)

![Record Actions menu open: Follow, View all properties, View property history, View association history, Summarize, Search in Google, Send opt-in email, Opt out of email, Restore activity, View record access, Merge, Clone, Delete, Export contact data; "About this contact" properties visible on the left. Source: HubSpot KB S20.](img/leads-contacts-23-record-actions-menu.png)

![Activities tab: All activities / Notes / Emails / More (Calls, Tasks, Meetings) dropdown, Search activities, Activity / All time / Activity assigned to filters, a month heading and timeline entries (Note, Logged email, Deal Activity, Contact Activity with "View details"). Source: HubSpot KB S13.](img/leads-contacts-24-activity-timeline-tabs.png)

![About tab: AI record summary card with sources and "Ask a question", Contact profile property card, Enrollments section and Communication subscriptions. Source: HubSpot KB S13.](img/leads-contacts-25-record-about-tab.png)

![Right sidebar: Companies card with "Primary" tag, domain, phone, "Add association label" and "View all associated Companies"; collapsed Deals (4) and Tickets (0) cards with + Add and gear; Attachments card with Add ▾ and a recent file. Source: HubSpot KB S13.](img/leads-contacts-26-record-right-sidebar.png)

![Deals association card: + Add, gear, search, "Sort by: Deal Stage ▾ Descending ▾", items with Record ID, Close Date and an inline stage dropdown, "Add association label", "View associated Deals". Source: frame of HubSpot KB S13 animation.](img/leads-contacts-27-association-card-sort.png)

![Right sidebar association cards with "+ Add" links; the empty Tickets (0) card shows an illustration and "Track the customer requests associated with this record."; Payment Links uses "Add ▾". Source: frame of HubSpot KB S18 animation.](img/leads-contacts-28-association-cards-empty-state.png)

![Deal record left sidebar with activity buttons Email, Call, Meeting, Task, Log SMS, More (Email highlighted). Source: HubSpot KB S16.](img/leads-contacts-30-record-activity-buttons.png)

**Logging an activity (S16).** Clicking an activity button opens a compose window (a docked pop-up over the record). Fields by type: date and time of the activity (for logs), rich-text body with formatting and insert options, associations (add or remove records the activity is linked to), call outcome (defaults: Busy, Connected, Left live message, Left voicemail, Meeting booked, No answer, Wrong number), call direction (Outbound/Inbound), call type, meeting outcome (Scheduled, Completed, Rescheduled, No show, Canceled), meeting type, attendees, contacts called, and a "Task follow up" option that creates a follow-up task due in a chosen number of days. Buttons "Log activity" or "Save note". The entry appears at the top of the timeline. Edited logged activities keep a History panel (S17).

### 3.9 Universal record page (HubSpot's newer two-column record, private beta)

**Header (figures 31, 32, 33).** Breadcrumb ("All contacts /"); right side "View classic experience", pagination arrows with "4 of 25" to step through the records of the view you came from, "Actions ▾", and a show/hide side-panel icon. Below: avatar and name; buttons "+" (more activities), "Email" and a filled "Call" (two configurable activity buttons via "+ > Reorder activity buttons"). A subline of up to five properties separated by dots, starting with a record-type tag ("Contact"), then job title, e-mail link, and lifecycle stage as a tag ("Customer"). Hover and click the pencil to edit values in a pop-up (saves when clicking outside); click the gear to open "Edit Page Header Properties for Contact" (choose and reorder up to five properties, "Add properties (5/8) ▾", drag handles, "×", "Show labels", "Show empty properties", "Save changes").

**Main workspace.** Tabs Overview (AI Summary and Health sections), Activities (same timeline; quick filters by type; search icon; ⋮ on an entry with view all properties, history, copy link, share, delete; pin icon), Revenue, Intelligence (S14).

**Right sidebar (figures 34, 35).** Tabs "Details", "Attachments", "Extensions". "Key information" card with "Actions ▾" (properties incl. lifecycle stage as a tag); association cards ("Companies (… + Add …"). The gear on an association card opens "Edit Card": card title, internal name, "Added to: 13 views", object type, "Add properties (3/6) ▾" (up to six), base filters ("Manage filters", "+ Add filter"), up to five quick filters, "Sort by". The "…" on a card switches display between "List" and "Chips". The side panel can be hidden for a full-width workspace.

**Edit mode (S14).** Actions > "Customize page": choose which view (layout) to edit, give teams access ("+"), "+ Section", "+ Card", "+ Sidebar card" (right panel tabs New card / My cards / App cards), new tabs with "+", undo/redo, "Publish and Exit" (with "Publish" in its menu), and "×" to exit with an "Exit without saving" confirmation.

![Universal record header: breadcrumb, View classic experience, "4 of 25" pagination, Actions, panel toggle, name with +, Email and Call buttons, and a subline of Contact tag, job title, e-mail and a "Customer" lifecycle tag. Source: HubSpot KB S14.](img/leads-contacts-31-universal-record-header.png)

![Same header with "Actions ▾" highlighted. Source: HubSpot KB S14.](img/leads-contacts-32-universal-record-actions.png)

![Edit Page Header Properties for Contact: "You can add up to 5 properties", Add properties (5/8) ▾, draggable rows First Name, Last Name, Job Title, Email, Lifecycle Stage with remove ×. Source: HubSpot KB S14.](img/leads-contacts-33-edit-header-properties.png)

![Universal right sidebar: Details / Attachments / Extensions tabs, Key information card (Contact owner, Phone Number, City, Lifecycle Stage tag "Customer", Lead Status, Last Contacted) and a Companies card header. Source: HubSpot KB S14.](img/leads-contacts-34-universal-right-sidebar.png)

![Edit Card panel for an association card: Added to 13 views, Card title, internal name, Object Type, Add properties (3/6) ▾ and draggable property rows. Source: HubSpot KB S14.](img/leads-contacts-35-edit-association-card.png)

**Record layout editor (classic; figure 60; S13, S15).** Settings > Objects > [object] > Record customization. "Edit layout | Settings" tabs; the record's tabs with "+" (add tab) and a reorder icon; "New section" blocks with a drag handle, pencil to rename and "×"; an empty section reads "Start customizing this section by adding a card." with an "Add card" button; hovering between cards shows "+" and a side-by-side layout icon. Up to 50 cards per layout across all columns, and at most 5 record tabs (S15). Property list cards hold up to 24 properties according to a search snippet of S15; the fetched KB text does not state this (unverified).

![Record layout editor: Edit layout / Settings tabs, record tabs About / Activities / More with + and reorder, an empty "New section" with "Start customizing this section by adding a card." and "Add card", and the insert/side-by-side toolbar. Source: HubSpot KB S15.](img/leads-contacts-60-record-editor-new-section.png)

### 3.10 Associations: add, label, primary, history, review

- **Add (S18; figure 28).** "+ Add" on an association card opens a right panel with two tabs: "Create new" (property fields, "Create" or "Create and add another") and the existing-record search with checkboxes and filters (owner, create date, last activity date). For companies a second step lets the user "Set as [record]'s primary company" or replace the current primary. A further step adds association labels ("+ Add association label"). Save.
- **Edit (S18).** Hover an associated record > "…" > Preview, Set as primary / Remove as primary (companies), edit labels, Remove association.
- **Association history (figure 29).** Actions > View association history opens a panel "[Record] - Association History" with "Object type [All types ▾]" and rows showing the associated record, association type, a coloured status pill (Object deleted, Label changed, Created), source (user, Record Delete, HubSpot Processing, CRM UI) and date; hovering a row shows "View details".
- **Review associations (S13, S18).** Actions > Review associations: a table of current associations filterable by object or label, with bulk remove.

![Association History panel for a deal: Object type filter, rows with status pills (Object deleted, Label changed, Created), source and date, and a "View details" button on hover; the deal's left sidebar is visible behind. Source: HubSpot KB S18.](img/leads-contacts-29-association-history.png)

### 3.11 The Leads object: leads index, sales workspace, lead preview

**Activation (figure 46; S2).** Super Admin: Data Management > Data Model > "Edit Data Model"; on the Leads card click "Activate object" and confirm. Until then no lead screens exist.

**Leads index (S1).** CRM > Leads. Same index anatomy as 3.1 (filters, "Advanced filters", "Edit columns", lead name opens the record). Bulk: Edit (Property to update), Assign (dialog "Lead owner" > "Update"), Delete (type the count). "Create Lead" top right.

**Sales workspace, current version (default for all accounts since 27 April 2026; S29, S38).** Sales > Sales Workspace. Tabs: Summary, Companies, Leads, Deals, Tasks, Schedule, and an optional Dashboard tab; Feed and Insights are tabs in the right-hand panel (Super Admins choose which record tabs appear and who sees them, S28).

- **Summary tab (figures 98, 99).** Cards that can be dragged to reorder and collapsed by clicking the card name. The **Tasks** card has filter tabs All tasks / Due today / Overdue / Due tomorrow, "Create task", "Start tasks" and "View all ↗", and category tiles with counts (All tasks, High priority, To-dos, Calls, Emails, LinkedIn); clicking a count starts working through only those tasks. A Suggested tasks card, a day schedule preview on the right and a "Follow up on meetings" card complete the tab. The right panel has Schedule / Insights / Feed tabs; the **Feed** lists activity grouped by day ("Yesterday") with a "Filters" popover (Activity type, Sequence enrollment; Apply / Cancel).
- **Leads tab.** A standard CRM index table of leads: quick filters at the top, "Advanced filters", "Edit columns", and the lead name opens the record (S38). It therefore behaves like section 3.1 (figures 1–3, 11, 102). No public screenshot of this tab was found; a signed-in check should confirm its default columns and whether it offers a board view (U-28).
- **Opening a lead.** Leads are preview-only: clicking the name opens the right-side panel described below; there is no full lead record page and no "View record" button (S55).
- **Managers.** The updated workspace has no "View as [user]" switch; managers build shared saved views of their reps' data, and Super Admins can log in as another user or switch the whole account back to the old workspace (Settings > Tools > Sales Workspace > Others > "Enable the new Sales Workspace") (S38).

![Updated sales workspace Summary tab, Tasks card: drag handle and collapse chevron, filter tabs All tasks / Due today / Overdue / Due tomorrow, Create task, Start tasks, View all, and category tiles with counts (All tasks 6, High priority 0, To-dos 5, Calls 0, Emails 1, LinkedIn 0). Source: HubSpot KB S38.](img/leads-contacts-98-workspace-summary-tasks-card.png)

![Updated sales workspace right panel: Schedule / Insights / Feed tabs, "Activity feed" grouped by day, and the Filters popover with Activity type and Sequence enrollment dropdowns, Apply and Cancel. Source: HubSpot KB S38.](img/leads-contacts-99-workspace-activity-feed-filters.png)

**Legacy sales workspace: Prospects tab (default before 27 April 2026; still available when a Super Admin switches back; figures 36–40; S1).** Top: "Sales" title with a user switcher ("Jillian M ▾") for managers who may view the workspace as another user, and tabs Summary, Prospects, Deals, Tasks, Schedule, Dashboard. Left panel "Prospects" (collapsible) with object links "Companies" and "Leads", a list of preset views with counts (Open leads 4, Target Accounts 0, Recent Activity 0, Not In Sequence 4, All 4), "+ Create view" and a collapsible "Saved views" list (a saved view "New Business 4" in figure 40). Main area: view title ("Open leads"), a list/board toggle (tooltip "View your Leads on a board"), "Lead pipeline ▾", quick filters "Lead stage ▾", "Lead Label ▾", "Company ▾" / "Primary Associated Company Obje… ▾", "Lead Type ▾", "Advanced filters", a reset icon, "Save view"; top right "Learn more", "Actions ▾" (includes "View all leads" for managers) and "Create lead". "Search leads" box and "Edit columns" (table) or "Board options ▾" (board).

- **Table (figures 36, 37).** Columns Lead (sortable; avatar initial + name link), Lead Type (with info icon), Lead Label (coloured dot + Cold/Warm/Hot), Company (link), Stage. The Stage cell shows a stage icon, stage name, time in stage ("for 8 minutes") and a caret to change stage inline. A "Start all" button sits at the right of the toolbar in figure 36 (legacy only; action not described).
- **Board (figures 38, 39).** Lanes per lead stage with counts; cards as described in 3.4. The lead pipeline board (lanes New … Disqualified) is a property of the lead pipeline and also appears on the CRM > Leads index board (S1, S10).
- **Create view (figure 39).** "+ Create view" asks for a name, then the user sets filters and clicks "Save view".
- Only leads with an owner appear in the workspace; unowned leads still show on the leads index and on the associated record (S1).

![**Legacy workspace.** Sales workspace Prospects tab, table of Open leads: Sales header with user switcher, tabs, Prospects panel with preset views and counts, toolbar (Lead pipeline, Lead stage, Lead Label, Company, Lead Type, Advanced filters, Save view, Start all), Learn more / Actions / Create lead, Edit columns, and columns Lead, Lead Type, Lead Label, Company, Stage. Source: HubSpot KB S1.](img/leads-contacts-36-leads-workspace-table.png)

![**Legacy workspace.** Close-up of the leads table: label dots (Cold, Warm, Hot), company links, and Stage cells with icon, stage name, "for N minutes" and a caret. Source: enlarged crop of the HubSpot KB S1 figure.](img/leads-contacts-37-leads-table-stage-cell.png)

![**Legacy workspace.** Leads board in the sales workspace: lanes New 1, Attempting 2, Connected 1, Qualified 0, Disqualified 0 with collapse controls; lead cards with Company, Lead Type, Created, Cold/Warm/Hot dot and company/contact chips; "Board options ▾", "Search leads", the board toggle tooltip "View your Leads on a board". Source: HubSpot KB S1.](img/leads-contacts-38-leads-board.png)

![**Legacy workspace.** Close-up of the Prospects panel: Companies, Leads, preset views with counts (Open leads 4, Target Accounts 0, Recent Activity 0, Not In Sequence 4, All 4), highlighted "+ Create view" and "Saved views"; a lead card in the New lane. Source: HubSpot KB S1.](img/leads-contacts-39-leads-preset-views.png)

![**Legacy workspace.** Saved leads view "New Business" with filters panel (AND, Group 1 "Lead Pipeline is any of Lead pipeline", Edit filters) and a table of leads with Lead Type and Lead Label. Source: frame of HubSpot KB S1 animation.](img/leads-contacts-40-leads-saved-view-filters.png)

**Lead preview panel (figures 41–43; S3, S55).** In both workspace versions and on the leads index, clicking a lead name opens a right panel (the "lead summary"). Header: company logo, lead name, "Contact: [name] | [company]" links, e-mail with copy icon, "×" close; round buttons Note, Email, Call, Task, Meeting, More. Sections:

- **Lead stage tracker** (collapsible): "Owner: [name] ▾", "Lead type: New Business ▾", "Stage: New ▾ (Lead pipeline) for 3 minutes", "Created on [date time]", a segmented progress bar (figure 42 shows four segments for the five-stage default pipeline, so the closed stages appear to share the last segment; current stage outlined), "LAST ACTIVITY" (or "--") and "NEXT ACTIVITY" with a "Schedule ▾" button when nothing is scheduled.
- **Recent communications**: the three latest communications, each expandable with a right/down arrow; call and meeting entries have "Outcome: Select an outcome ▾" to set the outcome in place.
- **Previous activities**: the last five activities on the associated contact or company from before the lead existed.
- **Recent activities / Upcoming activities**: three each, with search, "Filter by ▾" (activity-type checkboxes), Expand all / Collapse all, and inline editing of an expanded activity.
- **About this lead**: properties with hover-pencil edit; "Actions" > Customize Properties, View all properties, View property history.
- **Associations** per object (Contacts, Companies…); top-right Actions > "Review associations" opens a dialog with "Expand all rows".
- **Playbooks**: guided question scripts.

![Lead preview header: logo, lead name, "Contact: Philip J. Fry | Planet Express", e-mail with copy, close ×, and round buttons Note, Email, Call, Task, Meeting, More. Source: HubSpot KB S3.](img/leads-contacts-41-lead-preview-header.png)

![Lead stage tracker card: Owner ▾, Lead type: New Business ▾, Stage: New ▾ (Lead pipeline) for 3 minutes, Created on, segmented progress bar, LAST ACTIVITY "--", NEXT ACTIVITY "Schedule ▾". Source: HubSpot KB S3.](img/leads-contacts-42-lead-stage-tracker.png)

![Expanded "logged a call" entry in the lead panel with "Outcome: Select an outcome ▾" and the call notes. Source: HubSpot KB S3.](img/leads-contacts-43-lead-activity-outcome.png)

**Automatic stage movement (figure 44; S3, S23).** Two built-in rules, shown in Settings > Objects > Leads > Pipelines > Automate under "Lead stage progression" with an on/off switch and pencil each: "Move lead to the next stage / Lead stage: Attempting" when "A user completes outreach on a lead" (e-mail sent or logged, call made or logged, SMS/LinkedIn/WhatsApp logged); "Move lead to the next stage / Lead stage: Connected" when "A lead connects with the user" (reply to an e-mail, call logged as Connected, meeting booked and logged as Completed). If a user moves a lead back by hand, automation will not move it forward again. These two progressions cannot be modified and apply to the default lead pipeline only (S23). Other templated automations: create a lead when a contact reaches chosen lifecycle stages; create a follow-up lead when chosen disqualification reasons are picked. Stage-based workflow actions (create task, send e-mail, delay, branch…) can be added per stage.

**Lead settings (figure 45; S2, S23).** "Lead ownership": "Sync lead owner with contact or company owner" (keeps the lead owner equal to the associated record's owner) and "Sync lead activities with lead owner" (only the lead owner's activities copy across). "Creating leads": "Customize the 'Create lead' form" and "Create a lead for follow-up" (makes a follow-up lead required for chosen disqualification reasons).

![Lead stage progression table: two rows (to Attempting on outreach, to Connected on reply / Connected call / Completed meeting), each with an on switch and edit pencil. Source: HubSpot KB S23.](img/leads-contacts-44-lead-stage-automation.png)

![Lead settings: Lead ownership switches (Sync lead owner with contact or company owner; Sync lead activities with lead owner) and Creating leads (Customize the 'Create lead' form link; Create a lead for follow-up switch). Source: HubSpot KB S23.](img/leads-contacts-45-lead-settings-ownership.png)

![Data Model Builder with the Leads object card and an "Activate object" button. Source: HubSpot KB S2.](img/leads-contacts-46-activate-leads-object.png)

**Lead properties worth reproducing (S22).** Lead Name, Lead Owner, Owner Assigned Date, Lead Pipeline, Lead Pipeline Stage, Pipeline Stage Category (open/closed), Lead type, Lead Label, Disqualification Reason, Lead Disqualification Note, Record Source, Source lifecycle stage, First Outreach Date, Time to First Touch, Call Count, Email Count, Meeting Count, Outreach activity count, Last Activity Date, Primary Associated Contact/Company, Primary contact enrolled in sequence, Associated deals (only one deal per lead), Open deal amount, Closed won deal amount. Engagement-derived properties stop updating once a lead is Qualified or Disqualified (S3).

### 3.12 Duplicates manager and merge

**Path.** Contacts or Companies index > "⋮" > "Manage duplicates" (S19). Requires data-quality access and edit rights on all records of that object.

**Duplicates list.** Left: rule list ("HubSpot model (default)", "Custom rule", "+ Add new rule"); object tabs "Contacts (114)", "Companies (6)", "Alerts" (figure 50). Table of candidate pairs with "Last checked for duplicates on [date]", "Edit columns", "Filter" (Owner, Create date, Similarity score, Last activity date, Discovered date, Lifecycle stage), checkboxes for bulk Review or Reject, and "Review" per pair. Default contact comparison: first name, last name, e-mail, IP country, phone, postal code, company name; companies: domain, name, country, phone, industry. Scanned on creation and at least daily.

**Review a pair (figure 47).** Modal "Merge duplicate records" > "Customize your record merge" with "Set properties to review". Two record cards (radio to choose which record survives; name, e-mail, View record link, Create date). "Customize properties": per property row two tiles with radio buttons; the chosen value is outlined. An arrow leads to a live merged-record preview card. Expandable "What happens when I merge contact records?". Buttons "Merge and review next", "Reject and review next", "Review next".

**Bulk merge (figure 48).** Panel "Merge duplicate records": "You are about to do 50 merges. Which records would you like to keep?", "Merge criteria" dropdown (Most recent engagement, Oldest engagement, Created first, Created last, Most recently updated), the warning "Once you merge records, this can't be undone." with consequences, "Merge all", "Cancel".

**Custom rule review (figure 49).** Full-screen "Merge review for [name]" with "Exit", "Reject group", "Merge"; "Duplicates detected by: Custom rule"; "Merged by: Oldest engagement ▾"; "3 records will be merged"; a table of records × properties where clicking a cell picks that value (green outline and tick); per-record "Reject"; "Merged record preview" on the right.

**Custom rules (figure 50).** "Create custom rule": Name rule*, Select properties* (chips, up to nine), "View duplicates". Up to two custom rules per object; exact, case-insensitive matches; empty values ignored; a warning if a rule matches over 10% of records and the average group size is over three.

**Other duplicate tools (S19).** View history (rejected and merged pairs; undo a rejection within 14 days, only if neither record was changed in the meantime); duplicate merge rules (criteria chain such as property condition, most associated objects, most activities, highest fill rate, tie-breaker; property overrides; exclusion rules); audit log.

**Manual merge from a record (figures 23, 51, 52; S20).** Actions > Merge opens the same modal with "Select a record to merge into [name]" (search for the second record), "Customize properties", "View merged record preview"; "Merge" is disabled until a second record is picked. Merges cannot be undone; a merge is refused once the two records together have been in 250 merges (S20); the surviving record lists absorbed IDs in "Merged Contact IDs" (searchable in "All properties", with Details showing who merged and when). All associations and timeline activities of both records end up on the surviving one.

![Review pair modal: two record cards with radios, per-property tiles with radios, merged preview card, "What happens when I merge contact records?" and buttons Merge and review next / Reject and review next / Review next. Source: HubSpot KB S19.](img/leads-contacts-47-duplicates-review-pair.png)

![Bulk merge panel: "You are about to do 50 merges", Merge criteria "Most recent engagement", the irreversible-merge warning and bullet list, Merge all / Cancel. Source: HubSpot KB S19.](img/leads-contacts-48-duplicates-bulk-merge.png)

![Custom-rule merge review: Exit / Reject group / Merge, Duplicates detected by Custom rule, Merged by Oldest engagement, "3 records will be merged" table with a chosen cell outlined and ticked, per-row Reject, Merged record preview. Source: HubSpot KB S19.](img/leads-contacts-49-duplicates-merge-review-group.png)

![Create custom rule: Contacts (114) / Companies (6) / Alerts tabs, rule list with "+ Add new rule", Name rule and Select properties chips, "View duplicates". Source: HubSpot KB S19.](img/leads-contacts-50-duplicates-custom-rule.png)

![Merge dialog opened from a record: "Select a record to merge into Leslie" with a "Select contact" card, Customize properties, merged preview; Merge disabled, Cancel. Source: frame of HubSpot KB S20 animation.](img/leads-contacts-51-merge-dialog.png)

![All properties page searched for "Merged Contact IDs", with "Hide blank properties" and the property value listing two absorbed record IDs. Source: HubSpot KB S20.](img/leads-contacts-52-merged-contact-ids.png)

### 3.13 Salesforce lead record page

**Layout (figures 78–83; S30–S32).** A highlights panel across the top: object icon, "Lead" label and name; action buttons "+ Follow", "Convert", "Edit", "New Case" (or org-specific actions such as "Send to Slack") and an overflow ▾; under the name, key fields (Title, Company, Phone with click-to-dial and a count ▾ for multiple phones, Email link, Source). Below it the **Path**: chevron steps (completed steps green with a tick, current step dark blue, later steps grey: "Working - Contacted", "Closed - Not Converted", "Converted"), a collapse toggle on the left, and a "✓ Mark Status as Complete" button on the right. Clicking a different step changes the button to "Mark as Current Status". Expanding the Path shows "Key Fields" (up to five per step, each with a pencil; "Edit") and "Guidance for Success" (up to 1,000 characters of rich text per step). Below the Path the page splits into a wide left column with tabs **Activity**, **Details**, **Chatter**, and a right **Related** column.

- **Activity tab (figure 80).** Composer buttons each with a ▾: "Log a Call", "New Task", "New Event", "Email". Right side: "Filters: All time • All activities • All types" and a gear, then "Refresh • Expand All • View All". Timeline groups: "Upcoming & Overdue" (events and tasks; tasks have a completion checkbox; each row has an expand chevron, coloured type icon, linked subject, a one-line description such as "You have an upcoming task", a date and a ▾ menu), a "View More" button, then month groups ("October • 2024 — This Month") of past activities, ending with "No more past activities to load."
- **Details tab.** All fields; each field shows a pencil on hover for inline edit (figure 82); "Edit" opens the full form.
- **Chatter tab.** Team posts and files about the lead (S30).
- **Related column (figure 81).** A "Potential duplicates" card (here: "We found no potential duplicates of this Lead." with a note that no duplicate rules are active) and related lists such as "Campaign History (0)".

![Salesforce lead record: Lead "Jeremy Chew" with Follow / Send to Slack / Slack Alerts, highlights (Company, Title, Phone, Email, Source), Path with completed, Working (current), Qualified, Converted and "Mark Status as Complete", expanded Key Fields with pencils and Guidance for Success. Source: Trailhead S31.](img/leads-contacts-78-sf-lead-path-key-fields.png)

![Close-up of a lead highlights panel and Path: Follow, Convert, Edit, New Case; Title, Company, Phone (2) ▾, Email; Path steps and "Mark Status as Complete". Source: enlarged crop of the Trailhead S30 figure.](img/leads-contacts-79-sf-lead-highlights-path.png)

![Close-up of the lead Activity tab: Activity / Details / Chatter tabs; Log a Call, New Task, New Event, Email buttons with menus; Filters line, Refresh / Expand All / View All; Upcoming & Overdue (event, task with checkbox), View More, October 2024 group with a logged call, "No more past activities to load." Source: enlarged crop of the Trailhead S30 figure.](img/leads-contacts-80-sf-activity-composer-timeline.png)

![Close-up of the Related column: potential-duplicates card ("We found no potential duplicates of this Lead.") and Campaign History (0). Source: enlarged crop of the Trailhead S30 figure.](img/leads-contacts-81-sf-potential-duplicates-card.png)

![Salesforce field with the pencil inline-edit icon on hover ("Description"). Source: Trailhead S32.](img/leads-contacts-82-sf-inline-edit-pencil.png)

![Path end showing the "Converted" step and the "✓ Mark Status as Complete" button. Source: Trailhead S32.](img/leads-contacts-83-sf-mark-status-complete.png)

**Path setup (figure 90; S31).** Setup > Path Settings > New Path: name, object, record type, picklist; "Step 2: Select Fields and Provide Guidance for Each Step in the Path" with a tab per picklist value, "Fields" ("+ Add/Update Fields") and a "Guidance for Success" rich-text editor with a remaining-character counter; Back / Next; then activate.

![**Not a lead picklist:** the step tabs (Running, Complete, Initializing, Paused, Processing, Error) belong to another object; the mechanism is the same for Lead Status. Path setup step 2: tabs per status value, Fields with "+ Add/Update Fields", Guidance for Success rich-text editor with character counter, Back / Next. Source: Trailhead S31.](img/leads-contacts-90-sf-path-setup.png)

### 3.14 Salesforce Convert Lead dialog

**Trigger.** "Convert" button in the highlights panel, or clicking the "Converted" Path step and then "Select Converted Status" (S30, S31).

**Layout (figure 84).** Modal "Convert Lead" with three collapsible sections, each a choice between two radio options separated by "- OR -":

- **Account:** "Create New Account" (text box pre-filled from the lead's Company) or "Choose Existing Account" (search box; shows matches or "No active duplicate rule").
- **Contact:** "Create New Contact" (pre-filled with the lead's name) or "Choose Existing Contact".
- **Opportunity:** "Create New Opportunity" with required "Opportunity Name" and a checkbox "Don't create an opportunity upon conversion", or "Choose Existing Opportunity" ("0 Opportunity Matches").

Below: required "Record Owner" (user lookup with "×") and required "Converted Status" (picklist, e.g. "Closed - Converted"). Buttons "Cancel" and "Convert". Conversion copies the lead's fields and moves all its activities to the new account, contact and opportunity (S30, search snippet). With person accounts and no company, the lead becomes a person account (S30).

![Salesforce Convert Lead modal: Account, Contact and Opportunity sections each with Create New vs Choose Existing radios, Opportunity Name, "Don't create an opportunity upon conversion", Record Owner, Converted Status, Cancel and Convert. Source: Trailhead S30.](img/leads-contacts-84-sf-convert-lead.png)

### 3.15 Salesforce duplicate and matching rules

**Matching rule (figure 93; S33).** Setup screen "Rule Details" (Object, Rule Name, Unique Name, Description) and "Matching Criteria": rows of Field + Matching Method (Exact, Fuzzy: First Name, Fuzzy: Street, etc.) + "Match Blank Fields" checkbox, joined by AND, with "Add Filter Logic…". Up to five active matching rules per object.

**Duplicate rule (figures 91, 92).** "Actions": "Action On Create" and "Action On Edit" each Allow or Block; when Allow, checkboxes "Alert" and "Report"; "Alert Text" shown to the user (default wording asks them to use the existing record). Detail page shows Record-Level Security (enforce or bypass sharing rules), the matching rules used (up to three) with "Mapped" status, Active checkbox, and order ("2 of 2 [Reorder]"). On the record page the Potential Duplicates component shows matches (figure 81); when a rule blocks, the save is refused with the alert text and a link to view duplicates (search snippet, unverified).

![Duplicate rule Actions block: Action On Create = Block, Action On Edit = Block, Alert Text. Source: Trailhead S33.](img/leads-contacts-91-sf-duplicate-rule-actions.png)

![Duplicate rule detail page: Edit / Delete / Clone / Activate, rule name and description, object, record-level security, actions on create and edit with Alert/Report checkboxes, alert text, matching rule with criteria, order. Source: Trailhead S33.](img/leads-contacts-92-sf-duplicate-rule-detail.png)

![Matching rule setup: Rule Details and Matching Criteria table with Field, Matching Method (Exact, Fuzzy: First Name, Fuzzy: Street) and Match Blank Fields. Source: Trailhead S33.](img/leads-contacts-93-sf-matching-rule.png)

### 3.16 Qualifying a HubSpot lead: the deal handoff and disqualification

HubSpot has no "Convert" dialog. A lead is worked to Qualified or Disqualified, and the deal is a separate record linked to the lead.

- **One deal per lead.** The default lead property "Associated deals" notes that only one deal can be associated with a lead; "Open deal amount" and "Closed won deal amount" read from that deal (S22).
- **Pipeline rules can force the handoff (S39; figures 103–105).** Data Management > Data Model > [object] > Pipelines > Rules. The Rules page lists each rule as a row with a description and an on/off switch: "Limit [object] creation to specific stages", "Restrict [objects] from skipping stages", "Restrict [objects] from moving backwards", "Control [object] editing access" (pick stages and who may edit: only Super Admins, or chosen users and teams). Deals add "Add approval process for deals" (Sales Hub Enterprise). Lead pipelines add **"Require a deal to be created"**: the user must create a deal when the lead stage becomes Qualified (Sales Hub Professional or Enterprise). A blue note at the top states that Super Admins, users with permission to edit property settings, and pipeline automations bypass the rules (figure 103). Rules apply on desktop, in the mobile app and through APIs that pass a user ID; while rules are on for a pipeline, its stage cannot be bulk edited. Workflows and API calls bypass all rules except deal approval.
- **What the user sees.** A stage that a rule forbids is greyed in the stage dropdown with the line "This choice isn't allowed because of pipeline rules" (figure 105). Skipping is still allowed into a closed stage; the pipeline rules article names these "Qualified or Unqualified" for leads (S39).
- **Disqualification.** The lead carries a "Disqualification Reason" dropdown (editable option list) and a free-text "Lead Disqualification Note" (S22). Admins can make a follow-up lead required for chosen reasons ("Create a lead for follow-up", figure 45; S23). The screen where a rep picks the reason when moving a lead to Disqualified was not captured (U-26).

![Pipeline Rules settings (shown here on the Projects object; the same page serves leads): left settings menu with Pipelines > Rules selected, a note that Super Admins, users who can edit property settings, and pipeline automations bypass the rules, and rule rows Limit creation to specific stages, Restrict skipping stages, Restrict moving backwards, Control editing access, each with a switch. Source: frame of HubSpot KB S39 animation.](img/leads-contacts-103-pipeline-rules-settings.png)

![Deal pipeline rules: "Control deal editing access" switched on for "First stage, Second stage, Third stage, and 3 more" with an edit pencil, and "Add approval process for deals" with the "Pending approval" stage. Source: HubSpot KB S39.](img/leads-contacts-104-pipeline-rules-edit-access.png)

![Deal record stage dropdown under pipeline rules: First stage and Second stage available; Third stage and Fourth stage greyed with "This choice isn't allowed because of pipeline rules". Source: HubSpot KB S39.](img/leads-contacts-105-pipeline-rules-blocked-stage.png)

### 3.17 Lead routing and assignment

**HubSpot: Rotate record to owner (S40; figures 106, 107).** A workflow action (Workflows > + > CRM > "Rotate record to owner"). Fields for contacts and most objects: "HubSpot user property" (default the owner property), "Overwrite if [object] has an existing owner", "Rotate between" Specific users or Teams (with a hint that teams evenly distribute records as they enter the workflow), "Rotate among default team members only". For leads, deals and tickets the panel changes: "Owner property" (Lead Owner), "Lead assignment" (Specific users and teams; or the record's owner with a fallback; or No one), "Distribution" (Load balanced, Round robin, Random), and "Assignment configurations": "Overwrite any existing lead owner" and "Assign to available users only" (users set to Away are skipped; if everyone is away the lead stays unassigned). Assignees need paid Sales or Service seats; inactive or seatless users appear greyed or with a red border and are skipped. Lead rotation needs Sales Hub Professional or Enterprise, and the "Sync lead owner with contact or company owner" setting must be off.

![Rotate record to owner action (contact workflow): HubSpot user property "Contact owner", "Overwrite if contact has an existing owner", Rotate between Specific users / Teams (Teams chosen, "LATAM Sales"), the even-distribution hint, and "Rotate among default team members only"; Cancel and Save. Source: HubSpot KB S40.](img/leads-contacts-106-rotate-record-to-owner.png)

![Rotate record to owner for leads: Edit action / Leads in action tabs, Owner property "Lead Owner", Lead assignment "Specific users and teams" with two users, Distribution "Random", "Overwrite any existing lead owner", and "Assign to available users only — Leads will be unassigned if all users are away". Source: HubSpot KB S40.](img/leads-contacts-107-rotate-lead-owner-distribution.png)

**Salesforce: lead assignment rules and queues (S41, S42; text only).** Setup > Lead Assignment Rules. A rule holds ordered rule entries (criteria or formula → assign to a user or a queue); entries are checked top-down and the first match wins. Only one lead assignment rule is active at a time. Rules can assign leads created manually, through Web-to-Lead, or through the Data Import Wizard. A queue (Setup > Queues) has a label (also its list view name), members (users, roles, groups, territories), objects it holds (Lead), and who is e-mailed when records arrive; queue members take ownership from the queue's list view. Leads owned by a queue show the queue name as owner, as "GeneralQueue" does in the Owner Alias column of figure 72. Round robin across queue members is not native (community answers point to Flow or apps; unverified).

### 3.18 Lead capture: forms, Web-to-Lead and auto-response

**HubSpot forms (S43, S44; figures 108, 109).** HubSpot forms create or update a contact on submission (keyed on e-mail; S11). The form editor shows a left "Edit field" panel (Field type, Label with rich text, Placeholder text, Help text, Default value, Hidden field, Required field switch) beside a live preview where required fields show an asterisk (figure 109). Forms support multi-step layouts, a progress bar, conditional logic, a thank-you message or redirect, styling, language settings, device previews, and embed or share options (S44). **Non-HubSpot forms:** Settings > Forms > "Non-HubSpot Forms" tab: "Collect data from website forms" switch with notification recipients, and "Set contacts from non-HubSpot forms as marketing contacts" switch (figure 108). Fields map to properties by matching the property's internal name (S43).

![Forms settings, Non-HubSpot Forms tab: "Collect data from website forms" switched ON with a notification recipient, and "Set contacts from non-HubSpot forms as marketing contacts" switched ON. Source: HubSpot KB S43.](img/leads-contacts-108-non-hubspot-forms-settings.png)

![HubSpot form editor: "Edit field" panel (Field type, Label, Placeholder text, Help text, Default value, Hidden field, Required field switched on) and the form preview with Email*, First Name*, Industry* and a Submit button. Source: HubSpot KB S44.](img/leads-contacts-109-form-editor-field-options.png)

**Salesforce Web-to-Lead (S45; text only).** Setup > Web-to-Lead > Edit: enable, "Require reCAPTCHA Verification" (on by default), default lead creator, default response template. "Create Web-to-Lead Form": choose fields (Campaign, Lead Currency, multi-select picklists, Lead Record Type, form language), a return URL, optional reCAPTCHA widget and server fallback, then "Generate" produces HTML to paste on the website. Up to 500 leads per day. **Auto-response rules (S46):** Setup > Lead Auto-Response Rules; one active rule; ordered entries with criteria (up to 25 filters) or a formula, From name and address, reply-to, and e-mail template; first match wins, otherwise the default template from Web-to-Lead settings; responses appear in the lead's activity history.

### 3.19 Desktop activity composers (e-mail, task, call)

**E-mail (figures 110, 111; S47).** The Email button on a record opens a docked compose window at the bottom right with a drag handle, collapse "⌄", expand and close. Toolbar row: Templates, Sequences, Documents, Meetings ▾, Quotes ▾. Then "To" (recipient chips with ×), "From" (user and address with a dropdown), "Cc" and "Bcc" links, "Subject", body. Bottom toolbar: bold, italic, underline, clear formatting, More ▾, link, image, Insert ▾, attachment, and an "Associated with N records" picker that opens a two-pane list (object categories with counts on the left, "Search current associations" and checkboxes per company/contact on the right). The footer has a "Send" split button and a checkbox "Create a [To-do ▾] task to follow up [In 2 weeks (Oct 22) ▾]" whose menu offers In 1 week, In 2 weeks, In 1 month, In 3 months, In 6 months and Custom Date.

**Task (figures 112, 113; S48).** On a record, the Task button opens a docked "Task" window: title field ("Enter your task"), Activity date preset ("In 1 week (Oct 15)") and time, "Send reminder", "Set to repeat", Task Type (To-do), Priority, Queue, Activity assigned to, a notes area with formatting, "Associated with 3 records", and "Create". From index pages and the tasks tool, a right panel "Create task" asks for Task Title*, Task Type*, Priority*, Associate with records, Assigned to, Queue, with Create / Create and add another / Cancel.

**Call (figures 114–116; S49).** The Call button opens a popover listing each associated contact with "Call +1 … (Phone Number)" and "+ Add phone number", then "Call from: [name – number] ›" (submenu of HubSpot Calling and external numbers, the chosen one ticked), "Device: Browser ›" (browser, registered phone, or HubSpot app push), and "Open call options". On the contacts index a phone number is a link that opens the calling window with a dial pad and the contact's name. After hang-up a Log Call dialog asks for outcome and type (S49, S16); that desktop dialog and the desktop Log meeting form were not captured (U-27).

![E-mail compose window: Templates / Sequences / Documents / Meetings / Quotes toolbar, To chip, From, Cc / Bcc, Subject, formatting toolbar, and the open "Associated with 2 records" picker with object counts, search and company/contact checkboxes. Source: HubSpot KB S47.](img/leads-contacts-110-email-composer-associations.png)

![E-mail compose footer: Send split button and "Create a To-do task to follow up In 2 weeks (Oct 22)" with its menu In 1 week, In 2 weeks, In 1 month, In 3 months, In 6 months, Custom Date. Source: HubSpot KB S48.](img/leads-contacts-111-email-follow-up-task.png)

![Contact record with the docked Task composer open: title, Activity date "In 1 week (Oct 15)" and time, Send reminder, Set to repeat, Task Type, Priority, Queue, Activity assigned to, notes toolbar, "Associated with 3 records", Create. Source: frame of HubSpot KB S48 animation.](img/leads-contacts-112-task-composer-on-record.png)

![Create task right panel: Task Title*, Task Type* (Call), Priority* (None), Associate with records, Assigned to, Queue, Create / Create and add another / Cancel. Source: frame of HubSpot KB S48 animation.](img/leads-contacts-113-create-task-panel.png)

![Call popover from a record: contacts with "Call +1 … (Phone Number)" and "+ Add phone number", "Call from: Jessica Geist - Office", "Device: Browser", "Open call options". Source: HubSpot KB S49.](img/leads-contacts-114-call-from-record-popover.png)

![Call from submenu: HubSpot Calling list with an external number and the user's HubSpot number (ticked). Source: HubSpot KB S49.](img/leads-contacts-115-call-from-number-device.png)

![Contacts index with a phone number clicked and the HubSpot calling window open (number field, contact link, dial pad). Source: HubSpot KB S49.](img/leads-contacts-116-call-from-index-dialer.png)

### 3.20 Permissions, visibility, delete, restore and privacy

- **Record access.** Users get view/edit rights per object (everything, team-owned, or owned only) through permission sets (S12, S13; detail unverified). The record Actions menu has "View record access", which lists who can view or edit the record (figure 23; Professional or Enterprise). Bulk delete, import and export are separate permissions (S8, S26, S27). Changing a closed lead's stage or owner needs Super Admin (S1).
- **Property access (Enterprise; S50; figures 119, 120).** Settings > Properties > More > Manage access: "Private to super admins only", "Allow everyone to view and edit", "Allow everyone to view", or "Assign to users and teams" with Teams / Users tabs and per-row access "View and edit", "View only", "No access". Users without view access see a crossed-eye icon instead of the value and cannot open views filtered on that property; users without edit access see a "You do not have the permissions…" message on hover. HubSpot warns this is not a full security control (API and imports can still set values).
- **Delete (S51; figure 117).** Actions > Delete opens "Delete Contact?" with two radios: "Restorable delete" (can be restored for up to 90 days) and "Permanent delete" (cannot be added back and cannot be undone), an optional "Send confirmation email" recipient, and a red "Delete Contact" button. Permanent delete is one record at a time, needs its own permission, and blocklists the e-mail so it cannot be re-added through the UI or import; a later form submission, inbound e-mail to a team inbox, or API call creates a fresh record with no history. Purge can take up to 30 days.
- **Restore (S52; figure 118).** Index ⋮ > "Restore records" opens a page per object with a workflow filter ("No filter ▾"), a date range up to 90 days back, search, and a table of Name, Deleted By (user, bulk action or workflow) and Time Deleted; "Select all records in this date range", "Restore" (type the count), and "Export" of deleted records. Up to 10,000 records are shown; a contact cannot be restored while an active contact holds the same e-mail.
- **Salesforce.** Converting a lead needs Create and Edit on leads, accounts and contacts plus "Convert Leads"; conversion cannot be reversed; converted leads are hidden from search unless the user has "View and Edit Converted Leads" (S53). Record visibility follows sharing settings, role hierarchy and queues (S42).

![Delete Contact dialog: Restorable delete (restore for up to 90 days) and Permanent delete (selected; cannot be added back or undone), Send confirmation email recipient, red Delete Contact and Cancel. Source: HubSpot KB S51.](img/leads-contacts-117-delete-contact-dialog.png)

![Restore Contacts page: workflow filter menu (No filter, a workflow), date range 07/01/2025 to 09/29/2025, Restore and Search; table with Name, Deleted By (CRM UI Bulk Action, Workflow) and Time Deleted; "All 6 records on this page are selected. Select all records in this date range." Source: HubSpot KB S52.](img/leads-contacts-118-restore-deleted-records.png)

![Manage property access: Private to super admins only / Allow everyone to view and edit / Allow everyone to view / Assign to users and teams (selected), Teams and Users tabs, team rows with access dropdown View and edit / View only / No access. Source: HubSpot KB S50.](img/leads-contacts-119-property-access-wizard.png)

![All Properties panel searched for "coffee": the restricted property shows a crossed-eye icon instead of its value; "Copy search results", "Hide blank properties", "Contact information 2 of 128 properties". Source: HubSpot KB S50.](img/leads-contacts-120-property-hidden-icon.png)

### 3.21 Other features a builder would otherwise miss

- **Property history (S54; figures 121, 122).** Hovering a property on the record shows a clock icon with tooltip "View property history" (with copy and "…" icons). Actions > View property history opens "[Record] - Property history": search, "Manage properties", filters Property / Source / Date, a sortable table Property, Changed to, Date, Source (e.g. "CRM UI by [user]"). Per the help text (not visible in figure 122, which shows only the panel's intro about restoring), rows changed by the CRM UI, an import or a workflow offer "Restore".
- **Record preview (S55; figures 100, 101).** On table rows a preview icon appears beside the name; on boards clicking the card opens it; for leads clicking the name opens it. The panel shows avatar, name, title, e-mail, activity buttons, collapsible sections (Key information, Recent activities, Upcoming activities, association cards with + Add) and a "View record" button. Edits autosave. Leads are preview-only: they have no "View record".
- **Lead scoring (Professional/Enterprise; contact scores need Marketing Hub, deal scores Sales Hub; S56; figures 123–125).** Scores for contacts, companies or deals: fit (properties), engagement (events) or combined. The editor has groups ("+ Add event group", "+ Add property group", "+ Add property criteria", "+ Add object", association settings), optional decay ("Decay scores ON, reduce by 50% every 1 month"), inclusion lists, and a header with the score name, "Score is OFF", "Review and turn on", tabs Contacts / Settings, "Preview distribution" and "Test a contact". Salesforce's Einstein Scoring appears as a popover in figure 86 (score and Top Positives) but was not researched.
- **Sequences (Sales Hub Professional/Enterprise; S57; figures 126, 127).** Contacts only; one sequence per contact at a time; bulk enrolment up to 50 contacts with the "Bulk enroll sequences" permission; daily send limit shown in the dialog ("Daily email limit: 0 of 500"). The enrol dialog lists contacts with "Missing information" flags, highlights missing personalisation tokens, previews each step, and ends with "Enroll 2 of 3 contacts". Bulk "Enroll in sequence" sits under More in the index bulk bar.
- **Company auto-association (S58; figures 128, 129).** Settings > Objects > Companies > Automation: "Create and associate Companies with Contacts" (match the e-mail domain to the company domain; create the company if missing; "Exclude a domain out of automatic association"). Turning it on asks whether to create companies for existing contacts retroactively. Freemail addresses (gmail.com etc.) are matched only through the Website URL property; existing different associations are not overwritten.
- **Lifecycle stage settings (S59; figure 130).** A table of stages with drag handles, a "Used In" record count per stage, Edit / Delete on hover and "+ Add stage" for custom stages.
- **Salesforce Map Lead Fields (S60; text only).** Object Manager > Lead > Fields > "Map Lead Fields": each custom lead field maps to a custom account, contact or opportunity field (in Lightning one lead field can map to all three). Standard fields map automatically. This decides what carries into the client and project records at conversion.
- **Mobile capture and offline (S25; text only).** The HubSpot app creates contacts from a business-card scan, a QR scan or the phone's contacts; records cannot be edited offline without offline mode. The App Store screenshot (figure 67) also shows a "Mobile Notetaker" with a Record button for in-person meetings. Salesforce mobile offline (Briefcase) was not researched (U-30).

![Hovering "Deal owner" in the About card shows the "View property history" tooltip and icon; the property history panel (Search, Source All, Date All, CHANGED TO) is open on the right. Source: HubSpot KB S54.](img/leads-contacts-121-property-history-hover.png)

![Property history panel "Olivia Reynolds - Property history": Search, Manage properties, filters Property / Source / Date, table Property, Changed to, Date, Source "CRM UI by". Source: HubSpot KB S54.](img/leads-contacts-122-property-history-panel.png)

![Contacts table row with the preview icon highlighted beside the name, under the quick filter row. Source: HubSpot KB S55.](img/leads-contacts-100-index-row-preview-icon.png)

![Contact preview panel: avatar, name, job title, e-mail with copy, Note / Email / Call / Task / Meeting / More, collapsible Key information, Recent activities, Upcoming activities, Companies (1), Deals (0), Tickets (0) with + Add, and a "View record" button. Source: HubSpot KB S55.](img/leads-contacts-101-record-preview-panel.png)

![Lead score editor header: "CTA engagement score" with pencil, "Score is OFF", "Review and turn on", Contacts / Settings tabs, "Preview distribution" and "Test a contact". Source: HubSpot KB S56.](img/leads-contacts-123-lead-score-header.png)

![Lead score groups: association settings, a property criterion, "+ Add property criteria", "+ Add object", and "+ Add event group" / "+ Add property group". Source: HubSpot KB S56.](img/leads-contacts-124-lead-score-groups.png)

![Lead score decay: "Decay scores ON, reduce by 50% every 1 month". Source: HubSpot KB S56.](img/leads-contacts-125-lead-score-decay.png)

![Contacts bulk bar with More open: Review Associations, Create tasks, Enroll in sequence (highlighted), Create leads, Enroll to agent. Source: HubSpot KB S57.](img/leads-contacts-126-bulk-more-enroll-sequence.png)

![Enroll contacts in sequence dialog: contact list with a "Missing information" flag, "Update missing information for this contact" with the token highlighted, step preview, From, "Daily email limit: 0 of 500", "Enroll 2 of 3 contacts". Source: HubSpot KB S57.](img/leads-contacts-127-sequence-enroll-dialog.png)

![Companies automation setting: "Create and associate Companies with Contacts" checked, with "Exclude a domain out of automatic association". Source: HubSpot KB S58.](img/leads-contacts-128-auto-associate-companies.png)

![Dialog "Do you want to retroactively create company records for your existing contacts?" with Yes / No. Source: HubSpot KB S58.](img/leads-contacts-129-auto-associate-retroactive.png)

![Lifecycle stage settings table: stages with drag handles and "Used In" counts, Edit / Delete on the hovered row, a custom stage, "+ Add stage". Source: HubSpot KB S59.](img/leads-contacts-130-lifecycle-stage-settings.png)

### 3.22 Plan tiers and beta status (conditions a builder should not drop)

| Feature | Tier / status (source) |
|---|---|
| Leads object, lead pipelines, sales workspace | Sales Hub Professional/Enterprise; Sales seat (S1, S2) |
| Require a deal on Qualified; rotate leads or deals | Sales Hub Professional/Enterprise (S39, S40) |
| Deal approval process | Sales Hub Enterprise (S39) |
| Conditional logic and association labels on create form; required properties | Professional/Enterprise; required fields Starter+ (S12) |
| Duplicates manager (individual, 10,000 pairs) | Professional/Enterprise (S19) |
| Bulk duplicates, custom duplicate rules (2 per object, 9 properties) | Data Hub Professional/Enterprise (S19) |
| Import duplicate check | Beta (opt-in), Data Hub Professional/Enterprise, one file, one object (contacts or companies), Create-and-update mode, under 20,000 rows (S26) |
| Lane summaries, board card contents | Beta ("CRM Views: Auto-Save & Collaborative Sharing") (S10) |
| Universal record page | Private beta (S14) |
| Property access restrictions | Enterprise (S50) |
| Lead scoring | Professional/Enterprise (S56) |
| Sequences | Sales Hub Professional/Enterprise (S57) |
| Team-specific record views; Revenue and Intelligence tabs | Professional/Enterprise (S13) |
| Salesforce Web-to-Lead | 500 leads per day (S45) |

---

## 4. Phone apps

### 4.1 HubSpot mobile app (iOS and Android)

**Navigation (figures 61–71).** The newest iOS build uses a floating bottom tab bar: Home, Contacts, Deals, Tasks, with a separate round Search button at the right (figures 62, 67); an older layout shows Home, Contacts, Tasks, Dashboards, Search (figures 63, 64). Other objects (Companies, Leads, Tickets…) are reached from the hamburger menu at the top left of Home (figure 71; S4, S25). The Home header shows the menu icon, a microphone, a bell, "+" (create) and "⋮", above a dated greeting and suggested actions (figure 71). A floating "Breeze Assistant" pill sits above the tab bar on list screens (figures 63, 64). On Android the search screen has an "Ask | Search" toggle at the top (figure 70); on iOS search is a tab.

**Lists (figures 61, 63, 64).** Title with back arrow, a "Pipeline" pill (for objects with pipelines) and "+". Saved-view tabs ("All leads", "My companies") and "Add Views (1/5)" (up to five views; the cap is figure-only, not in KB text). A grey "Search" box. Horizontally scrolling filter chips ("Lead Owner (1) ▾", "Lead stage ▾", "Lead Label ▾"; applied chips are darker and show a count), and "Reset" to clear all (figure 64). A note "Some filters are not visible on mobile ▾" when the desktop view uses filters the app cannot show (figure 61). A results line ("3 results", "140 results") and "Sorted by Object create date/time ↑" which opens the sort picker (tap again to flip direction); a layout icon at the right. Records are grouped under date headings ("This year", "Older") as cards showing the name and the view's properties as label: value lines. Board view (toggle icon) shows one stage at a time and the user swipes sideways between stages (S25). Desktop saved views sync, including board card layout and the first twenty table columns; customised quick filters do not sync (S25).

**Lead overview (figure 62; S4).** Back, "Lead Overview", the lead name row with "›" (tap for the full record with activity and associations). Round buttons Call, Email (greyed in the figure, presumably because the lead has no e-mail address; inferred), Sequences, Meeting (these buttons are figure-only; the KB text does not list them). "Lead information" card: lead name, created date, label chip ("Warm"), pipeline name, a stage dropdown ("Research/Intent ▾") over a segmented progress bar, "In Lead stage Since 58 minutes ago", "Lead owner ▾", "Lead Type ▾". "Recent communications" below.

**Record (figures 66, 67).** Header: back, name, "Contact | [job title]", "⋮" (contains Delete). Round buttons Call, Email, Text, More. Tabs Activity, Associations, About (and Attachments). Activity tab: "Filter Activity (18/18) ▾", an orange "Summarize Contact" AI button, round buttons "Add Note", "Create Task", "Log Activity", then "Upcoming" cards (task card with date chip, "To-do" chip, a round complete control, "⋮" and a comment count). About tab: tap a property to edit; "View all properties" at the bottom (S25). Associations tab: add companies, contacts, deals and others (S25).

**Create (figure 65; S25).** "+" opens a full-height sheet "Cancel | Create [Object] | Save" with stacked fields (floating labels, dropdown carets). For contacts the app also offers import from the phone's contacts, business-card scan and QR-code scan. Required associations are enforced.

**Log activity (figures 68, 69; S16).** "Log Activity" offers Call, Email, Meeting, SMS, WhatsApp message, LinkedIn message, Postal mail. Log Call sheet: "Cancel | Log Call | Save", a banner offering to dictate notes with the AI assistant ("Log with Breeze Assistant"), a notes field, camera, attachment and @-mention icons, a "Follow up task" switch, "+ Call Outcome", "Date / time", and "Associated with" chips removable with "×" plus a round "+". Log Meeting adds "+ Meeting Outcome" and "Duration ▾".

**Offline.** Records cannot be edited or deleted without a connection unless offline mode is set up (S25).

![HubSpot iOS Leads list: Pipeline pill and +, All leads / Add Views (1/5) tabs, Search, filter chips, "Some filters are not visible on mobile", "3 results" with highlighted "Sorted by Object create date/time ↑", and a lead card under "Older". Source: HubSpot KB S4.](img/leads-contacts-61-phone-leads-list.png)

![HubSpot iOS Lead Overview: Call / Email / Sequences / Meeting buttons and the Lead information card with Warm chip, pipeline, stage dropdown, segmented progress, time in stage, Lead owner and Lead Type; floating tab bar. Source: HubSpot KB S4.](img/leads-contacts-62-phone-lead-overview.png)

![HubSpot iOS Companies list: All companies / My companies / Add Views (2/5), Search, filter chips, "140 results / Sorted by Create Date", "This year" group, record cards, Breeze Assistant pill and bottom tabs Home, Contacts, Tasks, Dashboards, Search. Source: HubSpot KB S25.](img/leads-contacts-63-phone-companies-list.png)

![HubSpot iOS Tickets list with the Pipeline button, an applied "Ticket owner (1)" chip and the "Reset" chip highlighted, results/sort line and grouped cards. Source: HubSpot KB S25.](img/leads-contacts-64-phone-list-filters-reset.png)

![HubSpot iOS create sheet "Cancel | Create Company | Save" with stacked fields and dropdowns. Source: HubSpot KB S25.](img/leads-contacts-65-phone-create-record.png)

![HubSpot iOS contact record: Call / Email / Text / More, Activity / Associations / About tabs, Filter Activity (18/18), Summarize Contact, Add Note / Create Task / Log Activity, an Upcoming task card. Source: HubSpot KB S16.](img/leads-contacts-66-phone-record-activity.png)

![HubSpot iPhone App Store screenshot of a contact record: photo, Call / Email / Text / More, Activity / Associations / About / Attachments tabs, Filter Activity, Summarize Contact, upcoming meeting and task cards, floating AI button and floating tab bar with Search. Source: App Store S35 (crop).](img/leads-contacts-67-phone-contact-record-appstore.png)

![HubSpot Log Call sheet: Cancel / Log Call / Save, "Log with Breeze Assistant", notes, camera / attach / @ icons, Follow up task switch, "+ Call Outcome", Date / time, Associated with chips and +. Source: HubSpot KB S16.](img/leads-contacts-68-phone-log-call.png)

![HubSpot Log Meeting sheet: notes, Follow up task switch, "+ Meeting Outcome", "Duration 15 minutes ▾", Date, Associated with chips. Source: HubSpot KB S16.](img/leads-contacts-69-phone-log-meeting.png)

![HubSpot Android search screen with the "Ask | Search" toggle, assistant greeting, suggestion chips and "Ask Breeze Assistant anything…" input; an "Offline" label. Source: HubSpot KB S25.](img/leads-contacts-70-phone-search-ask.png)

![HubSpot mobile Home header: hamburger menu (arrow), microphone, bell, +, ⋮, and the dated greeting with suggested actions. Source: HubSpot KB S25.](img/leads-contacts-71-phone-home-header.png)

### 4.2 Salesforce mobile app

**Navigation (figures 94, 95; S34).** A bottom navigation bar holds the first four items of the app's navigation menu plus "Menu" (for example Chatter, Accounts, Contacts, Leads, Menu; or Home, Contacts, Opportunities, Accounts, Menu). "Menu" opens a full list: App Launcher, All Items, the current app name with "Edit", and every navigation item with an icon and "›"; an assistant bar "How can I help?" with a microphone sits above the tabs. "Edit" opens "Edit Navigation" with drag handles; changes sync with desktop. The App Launcher switches between apps.

**Lists and actions (figure 96).** List screens have an action bar (Filter, Sort, New, Add to an Action…); swiping left on a row reveals round action buttons for that record without opening it. Record pages have an action bar of three or four actions (Post, Log a Call, New Task, More) with the rest under More.

**Record (figures 96, 97; both show Opportunity records, the lead record page uses the same pattern with Lead Status on the Path).** Header with object icon, type label and name; highlights fields; Path as chevrons with "Stage: …" and a full-width "✓ Mark Stage as Complete" (or Status) button; "Details ›"; a "This record was updated. 40m ago" feed line; "Recent Activity". Top-right icons for share, favourite, search and notifications.

![Salesforce mobile Menu for "Sales Cloud Mobile": first four items highlighted and mirrored in the bottom bar (Home, Contacts, Opportunities, Accounts, Menu); more items Leads, Campaigns, Tasks, Events; "How can I help?" bar. Source: Trailhead S34.](img/leads-contacts-94-sf-phone-nav-bar.png)

![Salesforce mobile Menu with the Sales app "Edit" button highlighted, and the Edit Navigation screen with drag handles; bottom bar Chatter, Accounts, Contacts, Leads, Menu. Source: Trailhead S34.](img/leads-contacts-95-sf-phone-menu-edit-nav.png)

![**Opportunity screen, not Leads.** Salesforce mobile: (1) record action bar Post / Log a Call / New Task / More on an opportunity with Path chips; (2) list view action bar Filter / Sort / New and a row swiped left showing round action buttons. Source: Trailhead S34.](img/leads-contacts-96-sf-phone-action-bar-swipe.png)

![**Opportunity screen, not Leads.** Salesforce iPhone App Store screenshot of a record: action bar (Log a Call, New Task, New Event, More), highlights, Path with "Mark Stage as Complete", Details, update line, Recent Activity, bottom nav including Leads. Source: App Store S36 (crop).](img/leads-contacts-97-sf-phone-record-path.png)

### 4.3 What the phone apps drop or reorganise (both leaders)

- No bulk selection or bulk edit on lists (no evidence of a selection mode in any figure; HubSpot KB describes none). Unverified as an absolute.
- Filters become horizontal chips; advanced filter groups are not editable; some desktop filters are hidden with a notice (figure 61).
- Board view shows one lane at a time with sideways swipe (S25), instead of all lanes.
- Record page collapses the three columns into tabs (Activity / Associations / About / Attachments) (figures 66, 67).
- Create and log screens are full-height sheets with Cancel / Save in the header (figures 65, 68).
- Calling, texting and e-mail are first-class buttons on the record (figures 66, 67).

### 4.4 Tablet and dark mode

- HubSpot's App Store listing says "Designed for iPad" (S35 header, visible in the App Store capture used for figure 67). No iPad screenshots were captured; tablet layout is unverified.
- No dark-mode screenshots of either product were found on the sources checked. HubSpot's KB pages offer a "High Contrast" toggle for the help site, not the product. Dark mode behaviour is unverified for both leaders.

---

## 5. Customisation the leaders offer in this module

| Area | HubSpot | Salesforce |
|---|---|---|
| Fields | Custom properties of many types in groups; property history; conditional logic on create forms; required fields (S12, S22) | Custom fields; page layouts; record types; picklist values per record type (S30, S31) |
| Create form | Per-object create panel editor: add, require, reorder, conditional logic, required associations and labels, reset (figures 57–59) | Page layout drives the New Lead form (figure 77) |
| Record page | Layout editor: tabs, sections, cards, side-by-side, team-specific views, header properties (up to 5), association card properties (up to 6), quick filters, sort (figures 33, 35, 60) | Lightning App Builder record pages; highlights panel actions; Related lists (unverified detail) |
| Views | Saved views per user/team/everyone; default view tabs for new users; quick filters per view; board settings and card contents; lane summaries (figures 7, 8, 20) | List views with sharing; Kanban settings (Group By, Summarize By); Split View; Intelligence View (figures 73, 75, 88) |
| Pipelines and statuses | Lead pipelines with stages; lifecycle stages; lead status options; lead types, labels, disqualification reasons editable (S21, S22) | Lead Status picklist with converted status values; Path per record type with key fields and guidance (figure 90) |
| Automation | Lead stage progression rules; create lead on lifecycle stage; follow-up lead on disqualification; stage-triggered workflow actions; workflows "Create record" (figures 44, 45) | Lead assignment rules, auto-response rules, Flow (unevidenced; see section 6) |
| Duplicates | Default rule plus up to two custom rules per object; merge criteria rules; import duplicate check (figures 50, 55) | Matching rules (exact/fuzzy) and duplicate rules (allow with alert/report, or block) (figures 91–93) |
| Permissions | View/edit permissions per object; bulk delete, export, import; customise record layout; property-level view/edit access (Enterprise); restorable vs permanent delete; Super Admin needed to change closed leads (section 3.20; S1, S12, S50, S51) | Profiles/permission sets; sharing; queues; "Convert Leads" and "View and Edit Converted Leads" (S42, S53) |
| Capture | Forms create contacts; chat; e-mail extension; integrations (S11) | Web-to-Lead form; import wizard (S30) |

---
## 6. Checklist

Each item is one behaviour a tester performs in the running product and marks Pass / Fail / Partial / Out of scope. "Evidence" names the leader screenshot that shows the behaviour. Where the screenshot shows the control but the behaviour comes from the help text, the source ID is added. Items marked **(SF)** come from Salesforce; the rest from HubSpot. IDs are stable: the revision reworded some items, retired four (LDC-021, 052, 078, 091; their behaviour moved to the text-verified list in 6.21), rewrote LDC-144 to 152 for the current sales workspace, and added LDC-217 to LDC-260.

### 6.1 Index page: header, tabs and toolbar

- [ ] **LDC-001** The index title shows the object name with a dropdown caret and the total record count beneath it ("Contacts ▾ / 4 records"). Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-002** The header has an Import button, an Actions menu and a primary create button on the right. Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-003** The primary button can be a split "Add [object] ▾" whose menu offers "Create new" (S11). Evidence: img/leads-contacts-04-index-toolbar-icons.png
- [ ] **LDC-004** A "⋮" icon button next to the create button opens more object actions, including "Manage duplicates" (S19). Evidence: img/leads-contacts-04-index-toolbar-icons.png
- [ ] **LDC-005** Each open saved view appears as a tab; the active tab is visually filled. Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-006** User-opened tabs show an "×" that hides the tab without deleting the view. Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png
- [ ] **LDC-007** The tab strip ends with "+ Add view (n/50)" and an "All Views" link. Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png
- [ ] **LDC-008** Clicking "+" opens a "Create new view" popover with view-type tiles (Table, Board, Report, Calendar, Gantt) and "Add existing view". Evidence: img/leads-contacts-05-add-view-popover.png
- [ ] **LDC-009** A list/board toggle (two icon buttons) switches the current view between table and board. Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png, img/leads-contacts-19-board-view-toggle.png
- [ ] **LDC-010** The search box label shows the "/" keyboard shortcut ("Search ( / )"); pressing "/" focuses the box (meaning inferred from the label). Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-011** The Filter button shows a tinted state and a count once filters apply ("Filter (1)"). Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-012** A "Sort by" button sets the view's sort property and direction. Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-013** The view-settings gear shows a blue dot when the view has unsaved changes. Evidence: img/leads-contacts-11-all-filters-panel.png, img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-014** Undo, clone-to-new-view and save icons appear at the right of the filter row once the view is changed. Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png
- [ ] **LDC-015** For objects with pipelines a pipeline dropdown sits in the toolbar and filters the view to one pipeline or "All pipelines". Evidence: img/leads-contacts-19-board-view-toggle.png, img/leads-contacts-36-leads-workspace-table.png

### 6.2 Index page: quick filters and advanced filters

- [ ] **LDC-016** Default quick filters for contacts are Contact owner, Create date, Last activity date and Lead status, each a pill with a caret. Evidence: img/leads-contacts-01-contacts-index-column-menu.png
- [ ] **LDC-017** Applying a quick filter turns its pill into a filled chip showing the count of selected values and an "×" that clears it. Evidence: img/leads-contacts-03-contacts-index-quick-filter-chip.png, img/leads-contacts-14-inline-associated-records.png
- [ ] **LDC-018** "Clear all" removes every quick filter value at once. Evidence: img/leads-contacts-03-contacts-index-quick-filter-chip.png, img/leads-contacts-09-quick-filter-add.png
- [ ] **LDC-019** The round "+" adds another property as a quick filter (up to ten custom ones) (S7). Evidence: img/leads-contacts-09-quick-filter-add.png
- [ ] **LDC-020** The round pencil opens a quick-filter editor to swap, add, remove one, or delete all quick filters, closed with "Done" (S7). Evidence: img/leads-contacts-10-quick-filter-edit.png
- **LDC-021** retired in the revision: no screenshot shows it; moved to T-03 in section 6.21.
- [ ] **LDC-022** "All filters" opens a right panel titled "All filters" with a close "×". Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-023** Advanced filters sit in group cards; "+ Add filter" inside a group adds an AND condition. Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-024** "or" + "+ Add filter group" adds a new OR group. Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-025** Each group card has clone and delete icons; each filter row has its own "×". Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-026** Each filter row reads as a sentence ("Deal stage is any of …"). Evidence: img/leads-contacts-11-all-filters-panel.png, img/leads-contacts-40-leads-saved-view-filters.png
- [ ] **LDC-027** The chip "All filters (n) ×" in the filter row shows the number of advanced filters and clears them. Evidence: img/leads-contacts-09-quick-filter-add.png, img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-028** The number of applied advanced filters shows both on the Filter button ("Filter (1)") and on the "All filters (1)" chip. Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-029** Filter changes apply immediately but are lost on refresh unless the view is saved; Save and clone-to-new-view are offered (S6). Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png

### 6.3 Index page: table

- [ ] **LDC-030** Each column header shows sort arrows and a "⋮" menu button. Evidence: img/leads-contacts-12-select-all-records.png, img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-031** The column menu offers Sort ascending, Sort descending, Filter by this column, View column insights, Add conditional highlighting, Freeze column, Add column and Remove column. Evidence: img/leads-contacts-01-contacts-index-column-menu.png
- [ ] **LDC-032** "Filter by this column" opens a value picker; Enter applies the filter to the view. Evidence: img/leads-contacts-01-contacts-index-column-menu.png
- [ ] **LDC-033** "Freeze column" keeps that column visible while scrolling sideways. Evidence: img/leads-contacts-01-contacts-index-column-menu.png
- [ ] **LDC-034** The sorted column shows a direction arrow in its header. Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png
- [ ] **LDC-035** Rows show a checkbox, an expand chevron, an initials avatar (or logo) and the record name as a link. Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png
- [ ] **LDC-036** E-mail and website values show an external-link icon that opens the address. Evidence: img/leads-contacts-01-contacts-index-column-menu.png
- [ ] **LDC-037** When a contact has no photo the avatar shows the contact's initials in a grey circle. Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-12-select-all-records.png
- [ ] **LDC-038** The row chevron expands a nested table of associated records of a chosen object with its own search, quick filter and bulk bar. Evidence: img/leads-contacts-14-inline-associated-records.png
- [ ] **LDC-039** A "+" at the right end of the header row adds a column. Evidence: img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-040** "Edit columns" opens a dialog where columns are ticked, dragged to reorder, removed with "×" and applied with "Apply" (S5). Evidence: img/leads-contacts-03-contacts-index-quick-filter-chip.png, img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-041** Pagination shows "‹ Prev 1 2 3 Next ›" and a page-size menu (e.g. 50 or 100 per page). Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-11-all-filters-panel.png, img/leads-contacts-14-inline-associated-records.png
- [ ] **LDC-042** The nested associated-records table has its own column headers and a "+" to add columns, separate from the outer table. Evidence: img/leads-contacts-14-inline-associated-records.png

### 6.4 Index page: selection and bulk actions

- [ ] **LDC-043** Ticking any row replaces the toolbar with a selection bar showing "N [objects] selected" and a close "×". Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png, img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-044** The header checkbox selects the current page; a "Select all N [objects]" button then selects the whole view. Evidence: img/leads-contacts-12-select-all-records.png
- [ ] **LDC-045** Contact bulk actions include Assign, Share, Edit, Delete, Create tasks, Enroll in sequence and Create leads, with overflow under "More ▾". Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png, img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-046** Bulk Assign opens a dialog to pick a new owner (S8). Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-047** Bulk Edit asks for "Property to update" and a value; for multi-select it offers Append, Replace or Remove (S8). Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-048** Bulk Delete requires typing the number of records and is restorable (S8). Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-049** Bulk "Create leads" opens a panel to set Lead Pipeline, stage, Lead Type and Lead Label, then creates one lead per contact (S2). Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-050** Bulk actions that cannot run on the selection are shown disabled rather than hidden ("Fill smart properties" greyed). Evidence: img/leads-contacts-13-contacts-bulk-create-leads.png
- [ ] **LDC-051** The nested associated-records table supports its own selection and bulk actions (Assign, Edit, Delete). Evidence: img/leads-contacts-14-inline-associated-records.png

### 6.5 Saved views

- **LDC-052** retired in the revision: no screenshot shows it; moved to T-04 in section 6.21.
- [ ] **LDC-053** New views are private by default; Manage sharing offers Private, Team, Everyone and Custom (S5). Evidence: img/leads-contacts-07-all-saved-views-more-menu.png, img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-054** Opening a sixth view tab automatically closes the oldest of five (S5). Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-055** Dragging a tab to the leftmost position makes it the user's default view (S5). Evidence: img/leads-contacts-02-contacts-index-header-bulkbar.png
- [ ] **LDC-056** The All views page has tabs All views, Default views and Recently deleted. Evidence: img/leads-contacts-07-all-saved-views-more-menu.png
- [ ] **LDC-057** All views can be searched and filtered by object, owner and last used, with "Clear All". Evidence: img/leads-contacts-07-all-saved-views-more-menu.png
- [ ] **LDC-058** Row actions on All views: Preview, Share, and More (Rename, Delete, Manage Sharing, Clone, Create Segment, Create Report, Export). Evidence: img/leads-contacts-07-all-saved-views-more-menu.png
- [ ] **LDC-059** A deleted view can be restored from "Recently deleted" within 90 days (S24). Evidence: img/leads-contacts-07-all-saved-views-more-menu.png
- [ ] **LDC-060** Admins choose default view tabs for new users from Standard Views and Custom Views lists with a live tab preview. Evidence: img/leads-contacts-08-default-view-tabs.png
- [ ] **LDC-061** Standard contact views include All, My, My recently assigned, My uncontacted, Needs email follow-up, Needs next action and Unassigned contacts. Evidence: img/leads-contacts-08-default-view-tabs.png

### 6.6 View settings and export

- [ ] **LDC-062** The view settings panel groups Table (Edit columns, Table settings), Data (Filters, Sort by, Show metrics) and Sharing (Copy link to view, Manage sharing, Export). Evidence: img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-063** Edit columns has the keyboard shortcut Cmd+Shift+L; Export has Cmd+Shift+X. Evidence: img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-064** Changed settings show a blue dot beside the item (Edit columns, Filters). Evidence: img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-065** "Copy link to view" copies a URL that opens the same view for users who have access (S5). Evidence: img/leads-contacts-15-view-settings-panel.png
- [ ] **LDC-066** The Export dialog shows the view name and row count ("My contacts 881 rows in 1 file"). Evidence: img/leads-contacts-16-export-view-dialog.png
- [ ] **LDC-067** Export offers a File format dropdown (CSV shown; XLS and XLSX per S27), an export name and column-header language. Evidence: img/leads-contacts-16-export-view-dialog.png
- [ ] **LDC-068** Export "Customize" offers view properties only / all properties / all properties and associations, with a slower-export warning. Evidence: img/leads-contacts-16-export-view-dialog.png
- [ ] **LDC-069** Export can include all e-mail addresses and the associated record names (up to 1,000 or all). Evidence: img/leads-contacts-16-export-view-dialog.png
- [ ] **LDC-070** The finished export is delivered by notification and e-mail with a download link; past exports are listed in an export audit (S27). Evidence: img/leads-contacts-16-export-view-dialog.png

### 6.7 Import

- [ ] **LDC-071** The import wizard shows a four-step progress line: Type, Upload, Map, Details. Evidence: img/leads-contacts-53-import-upload.png
- [ ] **LDC-072** The user chooses Create and update, Create new only, or Update existing only (S26). Evidence: img/leads-contacts-53-import-upload.png
- [ ] **LDC-073** The upload zone accepts drag and drop or file choice of .csv, .xlsx and .xls, and offers paste from a spreadsheet. Evidence: img/leads-contacts-53-import-upload.png
- [ ] **LDC-074** Links to property requirements and a downloadable example file are shown on the upload step. Evidence: img/leads-contacts-53-import-upload.png
- [ ] **LDC-075** The user picks the language of the file's column headers to improve auto-mapping. Evidence: img/leads-contacts-53-import-upload.png
- [ ] **LDC-076** The mapping table shows each file column, three preview values, a Mapped tick, Import As and the CRM property. Evidence: img/leads-contacts-54-import-map-columns.png
- [ ] **LDC-077** A column can be set to "Don't import column" or mapped to a new property created inline (S26). Evidence: img/leads-contacts-54-import-map-columns.png
- **LDC-078** retired in the revision: no screenshot shows it; moved to T-05 in section 6.21.
- [ ] **LDC-079** Before import the file can be checked against the CRM for duplicates, grouped with a winning record (S26). Evidence: img/leads-contacts-55-import-duplicate-rule.png, img/leads-contacts-56-import-duplicate-rows.png
- [ ] **LDC-080** The duplicate merge rule can be changed between Most complete record wins, CRM always wins and file always wins (S26). Evidence: img/leads-contacts-55-import-duplicate-rule.png
- [ ] **LDC-081** Each duplicate group shows the winning values and the CRM and file rows beneath it, with the file row number. Evidence: img/leads-contacts-56-import-duplicate-rows.png

### 6.8 Board view

- [ ] **LDC-082** Lane headers show the stage name in a coloured pill and the record count. Evidence: img/leads-contacts-18-board-lane-add-record.png, img/leads-contacts-06-deals-board-saved-view.png
- [ ] **LDC-083** Each lane foot has "+ [object]" which opens the create panel with pipeline and stage pre-filled (S11). Evidence: img/leads-contacts-18-board-lane-add-record.png
- [ ] **LDC-084** Cards show the record name link, chosen properties with icons, owner avatar and association chips. Evidence: img/leads-contacts-18-board-lane-add-record.png, img/leads-contacts-38-leads-board.png
- [ ] **LDC-085** Card footers show quick-action icons and an activity chip with the last or next activity. Evidence: img/leads-contacts-06-deals-board-saved-view.png, img/leads-contacts-18-board-lane-add-record.png
- [ ] **LDC-086** Dragging a card into another lane changes its stage (behaviour from S9; the screenshot shows the board it acts on). Evidence: img/leads-contacts-06-deals-board-saved-view.png
- [ ] **LDC-087** Lane footers can show up to three summary metrics such as total and weighted amount (S10). Evidence: img/leads-contacts-06-deals-board-saved-view.png
- [ ] **LDC-088** Lanes can be collapsed from the header control. Evidence: img/leads-contacts-38-leads-board.png
- [ ] **LDC-089** Card contents are configured in a panel: "+ Add", drag to reorder, "×" to remove, association item with object picker. Evidence: img/leads-contacts-20-board-card-contents.png
- [ ] **LDC-090** The board status bar shows the number of records in view and an Export button. Evidence: img/leads-contacts-06-deals-board-saved-view.png
- **LDC-091** retired in the revision: no screenshot shows it; moved to T-06 in section 6.21.
- [ ] **LDC-092** "Sort by" orders cards in each lane by a property, or "Manual" allows vertical drag within a lane (S9). Evidence: img/leads-contacts-06-deals-board-saved-view.png

### 6.9 Create record panel and create form settings

- [ ] **LDC-093** "Create" opens a right-side panel titled "Create [Object]" with a close "×". Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-094** The contact panel lists Email, First name, Last name, Contact owner, Phone number, Postal code and Company name by default. Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-095** Contact owner defaults to the current user. Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-096** Other fields stay locked until First and Last name, or Email, are entered (S11). Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-097** The panel footer has Create, "Create and add another" and Cancel. Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-098** Admins see an "Edit this form" link in the panel that opens the create form editor. Evidence: img/leads-contacts-17-create-contact-panel.png
- [ ] **LDC-099** The create form editor lets admins tick properties from grouped, searchable lists to add them. Evidence: img/leads-contacts-57-create-form-editor.png
- [ ] **LDC-100** Hovering a field in the editor offers Make required (asterisk), conditional logic and delete. Evidence: img/leads-contacts-58-create-form-make-required.png
- [ ] **LDC-101** Fields in the editor can be reordered by drag handle. Evidence: img/leads-contacts-58-create-form-make-required.png
- [ ] **LDC-102** Conditional logic shows extra fields (optionally required) when a controlling dropdown has a chosen value. Evidence: img/leads-contacts-59-create-form-conditional-logic.png
- [ ] **LDC-103** The editor header offers Back, Preview, Reset, Save and Save and close. Evidence: img/leads-contacts-59-create-form-conditional-logic.png
- [ ] **LDC-104** (SF) The New Lead form marks required fields with a red asterisk and a "* = Required Information" legend. Evidence: img/leads-contacts-77-sf-new-lead-form.png
- [ ] **LDC-105** (SF) The New Lead form defaults Lead Owner to the current user and Lead Status to the first status. Evidence: img/leads-contacts-77-sf-new-lead-form.png
- [ ] **LDC-106** (SF) Edited fields in the form are tinted and show a revert arrow. Evidence: img/leads-contacts-77-sf-new-lead-form.png
- [ ] **LDC-107** (SF) The form footer offers Cancel, Save & New and Save. Evidence: img/leads-contacts-77-sf-new-lead-form.png

### 6.10 Record page: header and left sidebar

- [ ] **LDC-108** The record has a back link to the index ("‹ Contacts") above the record name. Evidence: img/leads-contacts-22-record-left-sidebar.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-109** The highlight block shows avatar, name, job title and company, and e-mail with a copy icon. Evidence: img/leads-contacts-22-record-left-sidebar.png
- [ ] **LDC-110** Round labelled activity buttons (Note, Email, Call, Task, Meeting, More) sit under the name. Evidence: img/leads-contacts-22-record-left-sidebar.png, img/leads-contacts-41-lead-preview-header.png
- [ ] **LDC-111** Property cards show grey labels over values; hovering a value shows a pencil for inline edit. Evidence: img/leads-contacts-22-record-left-sidebar.png
- [ ] **LDC-112** Property cards are collapsible and have an Actions menu and a gear. Evidence: img/leads-contacts-21-contact-record-classic.png, img/leads-contacts-22-record-left-sidebar.png
- [ ] **LDC-113** The Actions menu lists Follow, View all properties, View property history, View association history, Search in Google, Restore activity, View record access, Merge, Clone, Delete and Export contact data. Evidence: img/leads-contacts-23-record-actions-menu.png
- [ ] **LDC-114** "Restore activity" lists activities deleted in the last 90 days and restores them (S13). Evidence: img/leads-contacts-23-record-actions-menu.png
- [ ] **LDC-115** (Universal page) The header shows breadcrumb, "n of N" pagination arrows through the originating view, Actions and a side-panel toggle. Evidence: img/leads-contacts-31-universal-record-header.png
- [ ] **LDC-116** (Universal page) The header shows a record-type tag and up to five properties separated by dots, lifecycle stage as a tag. Evidence: img/leads-contacts-31-universal-record-header.png
- [ ] **LDC-117** (Universal page) Two configurable activity buttons plus "+" for more appear in the header. Evidence: img/leads-contacts-31-universal-record-header.png
- [ ] **LDC-118** (Universal page) Admins choose and reorder header properties in a dialog limited to five. Evidence: img/leads-contacts-33-edit-header-properties.png

### 6.11 Record page: middle column and timeline

- [ ] **LDC-119** The middle column has tabs (Overview/About, Activities, More) and a Customize control for admins. Evidence: img/leads-contacts-21-contact-record-classic.png, img/leads-contacts-24-activity-timeline-tabs.png, img/leads-contacts-25-record-about-tab.png
- [ ] **LDC-120** The Activities tab has type sub-tabs: All activities, Notes, Emails, Calls, Tasks, Meetings (overflow in "More ▾" when narrow). Evidence: img/leads-contacts-24-activity-timeline-tabs.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-121** A type sub-tab shows a create button for that type ("Create Note"). Evidence: img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-122** "Search activities" searches subjects and bodies of e-mails, notes, calls, tasks and meetings (S13). Evidence: img/leads-contacts-24-activity-timeline-tabs.png
- [ ] **LDC-123** Timeline filters: Activity type, date range ("All time") and "Activity assigned to". Evidence: img/leads-contacts-24-activity-timeline-tabs.png
- [ ] **LDC-124** "Collapse all ▾" expands or collapses every entry. Evidence: img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-125** Entries are grouped under month headings, newest first. Evidence: img/leads-contacts-24-activity-timeline-tabs.png
- [ ] **LDC-126** Each entry shows type and author ("Note by …"), timestamp, and a body preview with an expand chevron. Evidence: img/leads-contacts-24-activity-timeline-tabs.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-127** System entries describe changes as sentences with links and "View details" (stage changes, lifecycle changes). Evidence: img/leads-contacts-24-activity-timeline-tabs.png
- [ ] **LDC-128** System entries ("Deal Activity", "Contact Activity") show a type icon beside the title; user-made notes and logged e-mails show none. Evidence: img/leads-contacts-24-activity-timeline-tabs.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-129** Logging a call offers outcomes Busy, Connected, Left live message, Left voicemail, Meeting booked, No answer, Wrong number (S16). Evidence: img/leads-contacts-43-lead-activity-outcome.png
- [ ] **LDC-130** Logged activities can create a follow-up task due after a chosen interval (S16). Evidence: img/leads-contacts-68-phone-log-call.png
- [ ] **LDC-131** The About tab shows an AI summary with cited sources and feedback buttons, plus property cards and sections. Evidence: img/leads-contacts-25-record-about-tab.png
- [ ] **LDC-132** The right sidebar can be collapsed with a ">>" button to widen the middle column. Evidence: img/leads-contacts-21-contact-record-classic.png

### 6.12 Record page: right sidebar and associations

- [ ] **LDC-133** Each associated object has a collapsible card with a count, "+ Add" and a gear. Evidence: img/leads-contacts-26-record-right-sidebar.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-134** The primary company carries a "Primary" tag. Evidence: img/leads-contacts-26-record-right-sidebar.png, img/leads-contacts-21-contact-record-classic.png
- [ ] **LDC-135** Association items show key properties and allow inline edit of a stage dropdown. Evidence: img/leads-contacts-27-association-card-sort.png
- [ ] **LDC-136** Association cards can be searched and sorted ("Sort by: Deal Stage ▾ Descending ▾"). Evidence: img/leads-contacts-27-association-card-sort.png
- [ ] **LDC-137** Each association item has "Add association label". Evidence: img/leads-contacts-26-record-right-sidebar.png, img/leads-contacts-27-association-card-sort.png
- [ ] **LDC-138** Cards end with "View associated [objects]" which opens the full list. Evidence: img/leads-contacts-26-record-right-sidebar.png, img/leads-contacts-27-association-card-sort.png
- [ ] **LDC-139** An empty association card shows an illustration and a one-line description of what to add. Evidence: img/leads-contacts-28-association-cards-empty-state.png
- [ ] **LDC-140** Attachments card offers "Add ▾", lists recent files with remove "×" and "View all attachments". Evidence: img/leads-contacts-26-record-right-sidebar.png
- [ ] **LDC-141** Admins edit an association card's title, up to six properties, filters, quick filters and sort. Evidence: img/leads-contacts-35-edit-association-card.png
- [ ] **LDC-142** Association history lists created, deleted and relabelled associations with source and date, filterable by object type. Evidence: img/leads-contacts-29-association-history.png

### 6.13 Leads object, workspace and lead panel

- [ ] **LDC-143** The leads object must be activated by an admin before any lead screen appears. Evidence: img/leads-contacts-46-activate-leads-object.png
- [ ] **LDC-144** (Current workspace) The Summary tab's Tasks card has filter tabs All tasks, Due today, Overdue, Due tomorrow and category tiles with counts (All tasks, High priority, To-dos, Calls, Emails, LinkedIn). Evidence: img/leads-contacts-98-workspace-summary-tasks-card.png
- [ ] **LDC-145** (Current workspace) The Tasks card offers Create task, Start tasks and View all; clicking a category count starts working through only those tasks (S38). Evidence: img/leads-contacts-98-workspace-summary-tasks-card.png
- [ ] **LDC-146** (Current workspace) Summary cards have a drag handle to reorder and a chevron to collapse. Evidence: img/leads-contacts-98-workspace-summary-tasks-card.png
- [ ] **LDC-147** (Current workspace) The right panel has Schedule, Insights and Feed tabs; the activity feed is grouped by day and filtered by Activity type and Sequence enrollment (Apply / Cancel). Evidence: img/leads-contacts-99-workspace-activity-feed-filters.png
- [ ] **LDC-148** (Current workspace) The Leads tab is a standard index table with quick filters, Advanced filters and Edit columns (S38); the evidence shows the shared index component, since no public Leads-tab screenshot exists (U-28). Evidence: img/leads-contacts-01-contacts-index-column-menu.png, img/leads-contacts-03-contacts-index-quick-filter-chip.png, img/leads-contacts-11-all-filters-panel.png
- [ ] **LDC-149** Clicking a lead name opens a side preview panel; leads have no full record page and no "View record" button, unlike other objects (S55). Evidence: img/leads-contacts-41-lead-preview-header.png, img/leads-contacts-101-record-preview-panel.png
- [ ] **LDC-150** The record preview panel has activity buttons at the top, collapsible sections, association cards with + Add, and (non-lead objects) a "View record" button. Evidence: img/leads-contacts-101-record-preview-panel.png
- [ ] **LDC-151** Hovering an index row shows a preview icon beside the record name that opens the preview panel. Evidence: img/leads-contacts-100-index-row-preview-icon.png
- [ ] **LDC-152** (Legacy workspace) The old Prospects tab lists preset lead views with counts (Open leads, Target Accounts, Recent Activity, Not In Sequence, All) and a manager user switcher ("Jillian M ▾"). Evidence: img/leads-contacts-39-leads-preset-views.png, img/leads-contacts-36-leads-workspace-table.png
- [ ] **LDC-153** Clicking a lead opens a side panel with name, linked contact and company, e-mail copy and activity buttons. Evidence: img/leads-contacts-41-lead-preview-header.png
- [ ] **LDC-154** The Lead stage tracker shows Owner, Lead type and Stage dropdowns with time in stage and created date. Evidence: img/leads-contacts-42-lead-stage-tracker.png
- [ ] **LDC-155** A segmented progress bar shows the lead's position in the pipeline. Evidence: img/leads-contacts-42-lead-stage-tracker.png, img/leads-contacts-62-phone-lead-overview.png
- [ ] **LDC-156** The tracker shows Last activity and Next activity, with "Schedule ▾" when nothing is scheduled. Evidence: img/leads-contacts-42-lead-stage-tracker.png
- [ ] **LDC-157** Recent communications allow setting a call or meeting outcome in place ("Select an outcome ▾"). Evidence: img/leads-contacts-43-lead-activity-outcome.png
- [ ] **LDC-158** Sending or logging outreach moves a New lead to Attempting automatically. Evidence: img/leads-contacts-44-lead-stage-automation.png
- [ ] **LDC-159** A reply, a call logged as Connected, or a completed meeting moves the lead to Connected automatically. Evidence: img/leads-contacts-44-lead-stage-automation.png
- [ ] **LDC-160** Only Attempting and Connected have automatic progression rules; there is no automatic rule into Qualified or Disqualified. Evidence: img/leads-contacts-44-lead-stage-automation.png
- [ ] **LDC-161** Each progression row shows an on/off switch and an edit pencil in settings (the KB says the two default progressions cannot be modified and apply only to the default pipeline, S23). Evidence: img/leads-contacts-44-lead-stage-automation.png
- [ ] **LDC-162** "Sync lead owner with contact or company owner" keeps lead owner equal to the associated record's owner. Evidence: img/leads-contacts-45-lead-settings-ownership.png
- [ ] **LDC-163** "Create a lead for follow-up" requires a follow-up lead when chosen disqualification reasons are picked. Evidence: img/leads-contacts-45-lead-settings-ownership.png
- [ ] **LDC-164** The contact sidebar shows Lead Status and Lifecycle Stage as editable properties. Evidence: img/leads-contacts-22-record-left-sidebar.png, img/leads-contacts-34-universal-right-sidebar.png

### 6.14 Duplicates and merge

- [ ] **LDC-165** The duplicates tool lists candidate pairs per rule, with object tabs showing counts. Evidence: img/leads-contacts-50-duplicates-custom-rule.png
- [ ] **LDC-166** Reviewing a pair shows both records side by side with a radio per property row and a live merged preview. Evidence: img/leads-contacts-47-duplicates-review-pair.png
- [ ] **LDC-167** "Set properties to review" changes which properties are compared. Evidence: img/leads-contacts-47-duplicates-review-pair.png, img/leads-contacts-49-duplicates-merge-review-group.png
- [ ] **LDC-168** Review buttons: Merge and review next, Reject and review next, Review next. Evidence: img/leads-contacts-47-duplicates-review-pair.png
- [ ] **LDC-169** Bulk merge states the number of merges and asks for merge criteria (most recent engagement and four others). Evidence: img/leads-contacts-48-duplicates-bulk-merge.png
- [ ] **LDC-170** The merge confirmation states plainly that merges cannot be undone. Evidence: img/leads-contacts-48-duplicates-bulk-merge.png
- [ ] **LDC-171** Group review lets the user pick each surviving value by clicking a cell (green outline and tick) and reject individual records. Evidence: img/leads-contacts-49-duplicates-merge-review-group.png
- [ ] **LDC-172** Admins create a custom duplicate rule by naming it and choosing up to nine properties. Evidence: img/leads-contacts-50-duplicates-custom-rule.png
- [ ] **LDC-173** Record Actions > Merge opens a dialog that searches for the second record; Merge stays disabled until one is picked. Evidence: img/leads-contacts-51-merge-dialog.png, img/leads-contacts-23-record-actions-menu.png
- [ ] **LDC-174** After a merge the surviving record lists absorbed record IDs in a searchable property. Evidence: img/leads-contacts-52-merged-contact-ids.png
- [ ] **LDC-175** (SF) A record page shows a potential-duplicates card with the result of active duplicate rules. Evidence: img/leads-contacts-81-sf-potential-duplicates-card.png
- [ ] **LDC-176** (SF) A duplicate rule can block or allow on create and on edit, and shows configurable alert text. Evidence: img/leads-contacts-91-sf-duplicate-rule-actions.png, img/leads-contacts-92-sf-duplicate-rule-detail.png
- [ ] **LDC-177** (SF) Matching rules compare chosen fields by Exact or Fuzzy method, with an option to match blank fields. Evidence: img/leads-contacts-93-sf-matching-rule.png

### 6.15 Salesforce lead record, Path and conversion

- [ ] **LDC-178** (SF) The highlights panel shows key lead fields (Title, Company, Phone, Email, Source) and actions (Follow, Convert, Edit). Evidence: img/leads-contacts-79-sf-lead-highlights-path.png, img/leads-contacts-78-sf-lead-path-key-fields.png
- [ ] **LDC-179** (SF) Phone in the highlights panel is click-to-dial and shows a count menu when there are several phones. Evidence: img/leads-contacts-79-sf-lead-highlights-path.png
- [ ] **LDC-180** (SF) Path shows completed steps green with a tick, the current step highlighted, and later steps grey. Evidence: img/leads-contacts-78-sf-lead-path-key-fields.png, img/leads-contacts-79-sf-lead-highlights-path.png
- [ ] **LDC-181** (SF) "Mark Status as Complete" moves the lead to the next status. Evidence: img/leads-contacts-83-sf-mark-status-complete.png, img/leads-contacts-78-sf-lead-path-key-fields.png
- [ ] **LDC-182** (SF) Expanding Path shows editable Key Fields and Guidance for Success for the current status. Evidence: img/leads-contacts-78-sf-lead-path-key-fields.png
- [ ] **LDC-183** (SF) Path admin setup selects key fields and guidance text per status value. Evidence: img/leads-contacts-90-sf-path-setup.png
- [ ] **LDC-184** (SF) The Activity composer offers Log a Call, New Task, New Event and Email. Evidence: img/leads-contacts-80-sf-activity-composer-timeline.png
- [ ] **LDC-185** (SF) The activity timeline shows "Upcoming & Overdue" first, then past activities grouped by month, ending with "No more past activities to load." Evidence: img/leads-contacts-80-sf-activity-composer-timeline.png
- [ ] **LDC-186** (SF) Tasks in the timeline have a completion checkbox. Evidence: img/leads-contacts-80-sf-activity-composer-timeline.png
- [ ] **LDC-187** (SF) Fields show a pencil on hover for inline edit. Evidence: img/leads-contacts-82-sf-inline-edit-pencil.png
- [ ] **LDC-188** (SF) Convert Lead offers Create New or Choose Existing for Account, Contact and Opportunity. Evidence: img/leads-contacts-84-sf-convert-lead.png
- [ ] **LDC-189** (SF) Convert pre-fills new account and contact names from the lead and requires an Opportunity Name unless "Don't create an opportunity upon conversion" is ticked. Evidence: img/leads-contacts-84-sf-convert-lead.png
- [ ] **LDC-190** (SF) Convert requires Record Owner and Converted Status. Evidence: img/leads-contacts-84-sf-convert-lead.png
- [ ] **LDC-191** (SF) The Lead Intelligence View shows activity metric tiles (Total, No activity, Idle, No upcoming, Overdue, Due today, Upcoming) that filter the table. Evidence: img/leads-contacts-76-sf-intelligence-kpis.png, img/leads-contacts-75-sf-lead-intelligence-view.png
- [ ] **LDC-192** (SF) The Intelligence View offers bulk Add to Campaign, Change Status, Change Owner, Send List Email and Assign Label. Evidence: img/leads-contacts-75-sf-lead-intelligence-view.png

### 6.16 Salesforce list views and Kanban (Opportunity examples)

The Salesforce figures cited here show Opportunities; the same list controls exist on Leads, where Kanban groups by Lead Status (not captured, U-29).

- [ ] **LDC-193** (SF) Kanban columns show the total of a chosen currency field; Kanban Settings choose Summarize By and Group By. Evidence: img/leads-contacts-85-sf-kanban.png, img/leads-contacts-88-sf-kanban-settings.png
- [ ] **LDC-194** (SF) A dragged Kanban card is drawn tilted with a shadow while moving between columns. Evidence: img/leads-contacts-86-sf-kanban-drag.png
- [ ] **LDC-195** (SF) Some Kanban cards show a warning-triangle icon (Trailhead does not explain it; "needs attention" is our reading). Evidence: img/leads-contacts-87-sf-kanban-alerts.png
- [ ] **LDC-196** (SF) "Select list display" switches a list between Table, Kanban and Split View. Evidence: img/leads-contacts-73-sf-list-display-menu.png

### 6.17 Phone app

- [ ] **LDC-197** The phone app has a bottom tab bar with Home, Contacts, Deals (or Dashboards), Tasks and Search. Evidence: img/leads-contacts-62-phone-lead-overview.png, img/leads-contacts-63-phone-companies-list.png
- [ ] **LDC-198** Other objects such as Leads and Companies are reached from the hamburger menu on Home. Evidence: img/leads-contacts-71-phone-home-header.png
- [ ] **LDC-199** Phone lists show saved-view tabs and "Add Views (n/5)". Evidence: img/leads-contacts-61-phone-leads-list.png, img/leads-contacts-63-phone-companies-list.png
- [ ] **LDC-200** Phone lists have a search box and horizontally scrolling filter chips; applied chips show a count. Evidence: img/leads-contacts-61-phone-leads-list.png, img/leads-contacts-63-phone-companies-list.png
- [ ] **LDC-201** A "Reset" chip clears all phone filters. Evidence: img/leads-contacts-64-phone-list-filters-reset.png
- [ ] **LDC-202** When the view uses filters the phone cannot show, a notice "Some filters are not visible on mobile" appears. Evidence: img/leads-contacts-61-phone-leads-list.png
- [ ] **LDC-203** Phone lists show the result count and the current sort; tapping the sort line changes it. Evidence: img/leads-contacts-61-phone-leads-list.png, img/leads-contacts-63-phone-companies-list.png
- [ ] **LDC-204** Phone list records appear as cards grouped under date headings with label: value lines. Evidence: img/leads-contacts-61-phone-leads-list.png, img/leads-contacts-63-phone-companies-list.png
- [ ] **LDC-205** A "Pipeline" button switches pipeline on phone lists of pipeline objects. Evidence: img/leads-contacts-61-phone-leads-list.png, img/leads-contacts-64-phone-list-filters-reset.png
- [ ] **LDC-206** The phone Lead Overview shows Call, Email, Sequences and Meeting buttons; Email is disabled without an address. Evidence: img/leads-contacts-62-phone-lead-overview.png
- [ ] **LDC-207** The phone Lead Overview allows changing stage, owner and lead type from dropdowns and shows time in stage. Evidence: img/leads-contacts-62-phone-lead-overview.png
- [ ] **LDC-208** The phone record shows Call, Email, Text and More buttons and tabs Activity, Associations, About (and Attachments). Evidence: img/leads-contacts-66-phone-record-activity.png, img/leads-contacts-67-phone-contact-record-appstore.png
- [ ] **LDC-209** The phone Activity tab offers Add Note, Create Task and Log Activity, and a "Filter Activity (n/n)" control. Evidence: img/leads-contacts-66-phone-record-activity.png
- [ ] **LDC-210** Phone create screens are full-height sheets with Cancel and Save in the header. Evidence: img/leads-contacts-65-phone-create-record.png
- [ ] **LDC-211** Phone Log Call offers call outcome, date/time, follow-up task switch, attachments, @mentions and association chips. Evidence: img/leads-contacts-68-phone-log-call.png
- [ ] **LDC-212** Phone Log Meeting offers meeting outcome and duration. Evidence: img/leads-contacts-69-phone-log-meeting.png
- [ ] **LDC-213** Phone upcoming task cards can be completed with a round check control. Evidence: img/leads-contacts-66-phone-record-activity.png
- [ ] **LDC-214** (SF) The phone bottom bar mirrors the first four navigation items plus Menu; users reorder via Edit Navigation. Evidence: img/leads-contacts-94-sf-phone-nav-bar.png, img/leads-contacts-95-sf-phone-menu-edit-nav.png
- [ ] **LDC-215** (SF) Swiping left on a phone list row reveals record actions without opening it. Evidence: img/leads-contacts-96-sf-phone-action-bar-swipe.png
- [ ] **LDC-216** (SF) The phone record page has an action bar (three or four actions plus More) and a Path with a full-width "Mark … as Complete" button. Evidence: img/leads-contacts-97-sf-phone-record-path.png, img/leads-contacts-96-sf-phone-action-bar-swipe.png

### 6.18 Leads: legacy workspace and lead board

- [ ] **LDC-217** (Legacy workspace) The leads table shows Lead, Lead Type, Lead Label, Company and Stage columns. Evidence: img/leads-contacts-36-leads-workspace-table.png
- [ ] **LDC-218** Lead Label shows a coloured dot with the label name (Cold, Warm, Hot in the figure; default values are figure-only). Evidence: img/leads-contacts-37-leads-table-stage-cell.png, img/leads-contacts-38-leads-board.png
- [ ] **LDC-219** (Legacy workspace) The Stage cell shows the stage, time in stage ("for 8 minutes") and a caret to change it inline. Evidence: img/leads-contacts-37-leads-table-stage-cell.png
- [ ] **LDC-220** The lead pipeline board has lanes New, Attempting, Connected, Qualified, Disqualified with counts. Evidence: img/leads-contacts-38-leads-board.png
- [ ] **LDC-221** Lead cards show Company, Lead Type, Created date, the label dot and chips for the associated company and contact. Evidence: img/leads-contacts-38-leads-board.png

### 6.19 Index filters (additions)

- [ ] **LDC-222** The All filters panel lists quick filters as rows ("Add a value", delete icon) with "+ Add quick filter". Evidence: img/leads-contacts-102-all-filters-association-section.png
- [ ] **LDC-223** The All filters panel has an "Association" section, "Filter by associated object", with "+ Add filter". Evidence: img/leads-contacts-102-all-filters-association-section.png
- [ ] **LDC-224** When a view is changed the index footer shows the record count ("880 contacts"), refresh, Export, Reset and Publish. Evidence: img/leads-contacts-102-all-filters-association-section.png

### 6.20 Qualify handoff, routing, capture, composers, permissions and other gaps

- [ ] **LDC-225** The pipeline Rules page lists Limit creation to specific stages, Restrict skipping stages, Restrict moving backwards and Control editing access, each with a switch. Evidence: img/leads-contacts-103-pipeline-rules-settings.png
- [ ] **LDC-226** The Rules page states that Super Admins, users who can edit property settings, and pipeline automations bypass the rules. Evidence: img/leads-contacts-103-pipeline-rules-settings.png
- [ ] **LDC-227** "Control editing access" shows the selected stages and an edit pencil; deals also have "Add approval process for deals". Evidence: img/leads-contacts-104-pipeline-rules-edit-access.png
- [ ] **LDC-228** Stages blocked by pipeline rules are greyed in the stage dropdown with "This choice isn't allowed because of pipeline rules". Evidence: img/leads-contacts-105-pipeline-rules-blocked-stage.png
- [ ] **LDC-229** The Rotate record to owner action offers a user property, "Overwrite if [object] has an existing owner", Rotate between Specific users or Teams, and "Rotate among default team members only". Evidence: img/leads-contacts-106-rotate-record-to-owner.png
- [ ] **LDC-230** Lead rotation offers Lead assignment (specific users and teams), a Distribution type (Random shown; Round robin and Load balanced per S40), "Overwrite any existing lead owner" and "Assign to available users only". Evidence: img/leads-contacts-107-rotate-lead-owner-distribution.png
- [ ] **LDC-231** With "Assign to available users only", leads stay unassigned when every user in the pool is Away. Evidence: img/leads-contacts-107-rotate-lead-owner-distribution.png
- [ ] **LDC-232** (SF) A lead can be owned by a queue; the list's Owner Alias shows the queue name ("GeneralQueue"). Evidence: img/leads-contacts-72-sf-leads-list-view.png
- [ ] **LDC-233** Forms settings has a Non-HubSpot Forms tab with "Collect data from website forms" (on/off) and notification recipients. Evidence: img/leads-contacts-108-non-hubspot-forms-settings.png
- [ ] **LDC-234** A separate switch sets contacts from non-HubSpot forms as marketing contacts. Evidence: img/leads-contacts-108-non-hubspot-forms-settings.png
- [ ] **LDC-235** The form editor's Edit field panel offers Field type, Label, Placeholder text, Help text, Default value, Hidden field and Required field; required fields show an asterisk in the preview. Evidence: img/leads-contacts-109-form-editor-field-options.png
- [ ] **LDC-236** The e-mail composer is a docked window with Templates, Sequences, Documents, Meetings and Quotes tools, To chips, From dropdown, Cc/Bcc and Subject. Evidence: img/leads-contacts-110-email-composer-associations.png
- [ ] **LDC-237** The e-mail body toolbar has bold, italic, underline, clear formatting, More, link, image, Insert and attachment. Evidence: img/leads-contacts-110-email-composer-associations.png
- [ ] **LDC-238** An "Associated with N records" picker lists object categories with counts, a search box and per-record checkboxes. Evidence: img/leads-contacts-110-email-composer-associations.png, img/leads-contacts-112-task-composer-on-record.png
- [ ] **LDC-239** The e-mail footer has a Send split button and a "Create a [type] task to follow up [interval]" checkbox with presets In 1 week to In 6 months and Custom Date. Evidence: img/leads-contacts-111-email-follow-up-task.png
- [ ] **LDC-240** The task composer on a record has title, activity date preset and time, Send reminder, Set to repeat, Task Type, Priority, Queue, Activity assigned to, notes and associations, then Create. Evidence: img/leads-contacts-112-task-composer-on-record.png
- [ ] **LDC-241** The Create task panel asks for Task Title*, Task Type*, Priority*, associations, Assigned to and Queue, with Create, Create and add another, Cancel. Evidence: img/leads-contacts-113-create-task-panel.png
- [ ] **LDC-242** The Call button lists each associated contact's numbers ("Call +1 …") with "+ Add phone number", plus "Call from", "Device" and "Open call options". Evidence: img/leads-contacts-114-call-from-record-popover.png
- [ ] **LDC-243** "Call from" opens a list of HubSpot Calling and external numbers with the chosen one ticked. Evidence: img/leads-contacts-115-call-from-number-device.png
- [ ] **LDC-244** Clicking a phone number on the contacts index opens a calling window with a dial pad and the contact link. Evidence: img/leads-contacts-116-call-from-index-dialer.png
- [ ] **LDC-245** Deleting a contact asks to choose Restorable delete (up to 90 days) or Permanent delete (cannot be re-added or undone), with an optional confirmation-email recipient. Evidence: img/leads-contacts-117-delete-contact-dialog.png
- [ ] **LDC-246** The Restore records page filters deleted records by workflow and date range and shows Name, Deleted By and Time Deleted, with select-all-in-range and Restore. Evidence: img/leads-contacts-118-restore-deleted-records.png
- [ ] **LDC-247** Property access offers Private to super admins only, Allow everyone to view and edit, Allow everyone to view, or Assign to users and teams. Evidence: img/leads-contacts-119-property-access-wizard.png
- [ ] **LDC-248** Per team or user, property access is View and edit, View only or No access. Evidence: img/leads-contacts-119-property-access-wizard.png
- [ ] **LDC-249** A property the user cannot view shows a crossed-eye icon instead of its value. Evidence: img/leads-contacts-120-property-hidden-icon.png
- [ ] **LDC-250** The All properties panel offers search, "Copy search results", "Hide blank properties" and groups with counts ("2 of 128 properties"). Evidence: img/leads-contacts-120-property-hidden-icon.png
- [ ] **LDC-251** Hovering a property shows a "View property history" icon. Evidence: img/leads-contacts-121-property-history-hover.png
- [ ] **LDC-252** The property history panel has search, Manage properties, Property/Source/Date filters and sortable Property, Changed to, Date and Source columns. Evidence: img/leads-contacts-122-property-history-panel.png
- [ ] **LDC-253** A lead score has a header with name, on/off state, "Review and turn on", Contacts and Settings tabs, Preview distribution and Test a contact. Evidence: img/leads-contacts-123-lead-score-header.png
- [ ] **LDC-254** Lead scores are built from event groups and property groups, with "+ Add property criteria" and "+ Add object". Evidence: img/leads-contacts-124-lead-score-groups.png
- [ ] **LDC-255** Lead scores can decay by a chosen percentage every chosen period. Evidence: img/leads-contacts-125-lead-score-decay.png
- [ ] **LDC-256** The contacts bulk bar's More menu includes Review Associations, Create tasks, Enroll in sequence, Create leads and Enroll to agent. Evidence: img/leads-contacts-126-bulk-more-enroll-sequence.png
- [ ] **LDC-257** The sequence enrol dialog flags contacts with missing information, shows the daily e-mail limit and enrols "N of M contacts". Evidence: img/leads-contacts-127-sequence-enroll-dialog.png
- [ ] **LDC-258** The Companies automation setting "Create and associate Companies with Contacts" has an "Exclude a domain" link. Evidence: img/leads-contacts-128-auto-associate-companies.png
- [ ] **LDC-259** Turning on company auto-association asks whether to create companies for existing contacts retroactively (Yes / No). Evidence: img/leads-contacts-129-auto-associate-retroactive.png
- [ ] **LDC-260** Lifecycle stage settings list stages with drag handles, "Used In" counts, Edit/Delete on hover and "+ Add stage". Evidence: img/leads-contacts-130-lifecycle-stage-settings.png

### 6.21 Unevidenced and text-verified items (not counted in the checklist)

These behaviours come from vendor help text, search snippets or memory, without a screenshot that shows them. They are not counted in the checklist above.

- U-01 Exact empty-state copy and illustration of an index with no records, and of a filter with no results (both leaders).
- U-02 Skeleton loading rows on index pages and timeline.
- U-03 Toast with Undo after bulk delete or stage change (HubSpot), and Salesforce's success toast "Lead "…" was saved."
- U-04 HubSpot keyboard shortcuts beyond "/" for search and the two view-settings shortcuts (for example, record pagination keys).
- U-05 Board drag visuals in HubSpot (card lift, drop placeholder).
- U-06 HubSpot board hover pop-up of previous and upcoming activity (described in S9).
- U-07 Salesforce Split View layout (list on the left, record on the right) beyond the menu entry.
- U-08 Salesforce lead assignment rule screens (rule list, entry editor, "Assign using active assignment rule" checkbox). Behaviour is text-verified (T-09); no screenshot.
- U-09 Salesforce Web-to-Lead and auto-response setup screens. Behaviour is text-verified (T-11, T-12); no screenshot.
- U-10 Salesforce block message at save time when a duplicate rule blocks ("View Duplicates" link) and toast/card alert options of the Potential Duplicates component.
- U-11 Converted-lead read-only view in Salesforce. Behaviour is text-verified (T-14); no screenshot.
- U-12 (Resolved in the revision: owner rotation is now evidenced by LDC-229 to LDC-231.)
- U-13 Form-submission entries on the contact timeline (form capture itself is now evidenced by LDC-233 to LDC-235).
- U-14 HubSpot mobile: business-card scan, QR scan and phone-contacts import screens (described in S25, not captured).
- U-15 HubSpot mobile offline mode screens.
- U-16 iPad layouts of both apps; dark mode in both products.
- U-17 Salesforce Chatter tab content and Related list actions on the lead.
- U-18 HubSpot "Start all" button on the leads workspace table (visible in figure 36, action not described).
- U-19 Record URL patterns (`/contacts/<portal>/record/0-1/<id>`; Salesforce `/lightning/r/Lead/<id>/view`).
- U-20 Screen-reader labels, focus order and visible focus rings on these screens.
- U-24 Hiding or disabling bulk actions for users without bulk-delete or edit permission (S1, S8).
- U-26 The screen where a rep picks a Disqualification Reason when moving a lead to Disqualified, and the "create a deal" prompt on Qualified.
- U-27 Desktop Log Call and Log meeting dialogs (fields are listed from S16 and S49; only the phone versions are captured).
- U-28 The current (post-April-2026) sales workspace Leads tab: default columns, board availability, empty state.
- U-29 A Salesforce Leads Kanban grouped by Lead Status, and Split View on Leads.
- U-30 Mobile business-card and QR scanning screens, HubSpot offline mode, HubSpot Mobile Notetaker flow, Salesforce Briefcase offline.
- U-31 Record-level access settings (own / team / all) in HubSpot permission sets.

**Text-verified (vendor text confirms the behaviour; no screenshot shows it).** A tester can check these, but the evidence is text only.

- T-01 Cell range selection in the table (drag or Shift-click), copy with Cmd/Ctrl+C, edit a single-column range (S8; was U-23).
- T-02 Timeline entry actions: pin, history, copy link, delete; a pinned entry stays at the top (S13; was U-25).
- T-03 Quick filters saved to a view by its creator or a Super Admin show for everyone; others' quick-filter changes stay personal (S7; was LDC-021).
- T-04 A new view is named in place and confirmed with a tick (S5; was LDC-052).
- T-05 The import unique-identifier column (Record ID, e-mail, company domain) shows a key icon (S26; was LDC-078).
- T-06 Cmd/Ctrl-click selects several board cards for bulk Edit or Delete; "Select all N" on the board (S9; was LDC-091).
- T-07 After Qualified or Disqualified only a Super Admin can change a lead's stage or owner (S1).
- T-08 A lead pipeline rule can require creating a deal when the lead reaches Qualified (Sales Hub Pro+; S39).
- T-09 (SF) Lead assignment rules: ordered entries, first match assigns to a user or queue, one active rule, applies to manual, Web-to-Lead and import (S41).
- T-10 (SF) Queues: label, members, objects, notification setting; members take records from the queue list view (S42).
- T-11 (SF) Web-to-Lead setup and form generator, reCAPTCHA, return URL, 500 leads per day (S45).
- T-12 (SF) Lead auto-response rules: one active, ordered entries, template per entry, default template fallback (S46).
- T-13 (SF) Map Lead Fields maps custom lead fields to account, contact and opportunity fields at conversion (S60).
- T-14 (SF) Conversion is irreversible; converted leads are hidden from search without "View and Edit Converted Leads"; up to 20 matching opportunities are offered (S53).
- T-15 The current HubSpot workspace has no "View as user"; managers use shared saved views (S38).
- T-16 Permanent delete blocklists the e-mail; only a form, inbound team-inbox e-mail or API can re-create the contact, with no history (S51).
- T-17 Sequences: contacts only, one sequence at a time, bulk up to 50 with permission (S57).
- T-18 Company auto-association skips freemail domains unless Website URL matches and never overrides an existing different association (S58).

---

## 7. India / interior-and-architecture-firm notes

These are the only places where the leaders' behaviour needs adapting for an Indian interior design or architecture firm. They are kept apart from the leader description on purpose; nothing here is something HubSpot or Salesforce does today.

1. **Phone number is the identity, not e-mail.** HubSpot's *automatic* create-time deduplication keys on e-mail (contacts) and domain (companies), and its create panel unlocks on name or e-mail (LDC-096). Its duplicates manager does also compare phone, name and company (figure 55, S19), and Salesforce matching rules can use any field (figure 93), but neither treats phone as the primary key. Indian leads from Meta/Instagram lead ads, IndiaMART, JustDial, Houzz, walk-ins and WhatsApp very often arrive with only a name and a mobile number. The create panel must unlock on a mobile number alone, automatic deduplication must match on the normalised mobile number (strip +91, spaces, leading 0) first, and import must allow the mobile number as the unique identifier the way HubSpot allows e-mail (T-05).
2. **WhatsApp is the main channel.** HubSpot already treats WhatsApp as a loggable activity and shows a WhatsApp action only when the contact has a WhatsApp number (S16). For Indian firms the WhatsApp button belongs in the first activity positions on desktop and phone (LDC-110, LDC-208), and a WhatsApp message sent or logged must count as outreach for the New → Attempting rule and a reply as Connected (LDC-158, LDC-159).
3. **Lead source list.** The leaders' default sources (Web, Phone Inquiry, Partner Referral, Purchased List in figure 75) should be replaced by: Meta lead ad (Facebook/Instagram), IndiaMART, JustDial, Houzz, Google Ads, website form, WhatsApp, walk-in / site board, referral (client, architect, builder), exhibition. Lead-ad and marketplace leads arrive in bursts, so shared saved views such as "New today, not yet called" (built like HubSpot's saved views, section 3.2, and the current workspace's task categories, LDC-144) matter more than fixed presets.
4. **Requirement fields on the lead.** Indian residential and commercial interior leads are qualified on property type (apartment, villa, independent house, office, shop, restaurant), configuration (1/2/3/4 BHK, or carpet area in sq ft), site location (locality, city, PIN code), possession status (under construction / ready / occupied), budget, scope (full home, modular kitchen and wardrobes only, renovation), and expected start. These belong on the lead create form with conditional logic like HubSpot's (LDC-102): for example, BHK only when property type is residential.
5. **Money formatting.** Budget and any amount summaries (board lane totals, LDC-087; Salesforce column totals, LDC-193) must show INR with Indian grouping (₹12,50,000) and short forms in lakh and crore (₹12.5 L, ₹1.2 Cr) where HubSpot abbreviates to "$2K" (S10).
6. **Names.** Many leads give a single name or include honorifics ("Sharma ji", "Mrs. Gupta"); a required Last name (Salesforce, LDC-104) or a First+Last pair (HubSpot) blocks entry. Allow one name field to be enough, and support Hindi and other Indian scripts in names and search.
7. **Phone-first users.** Site supervisors and designers work from phones on site. The phone list chip filters, swipe actions (LDC-215) and one-tap Call/WhatsApp from the lead overview (LDC-206) matter more than desktop bulk tools; logging a call outcome right after a call (LDC-211) should be reachable in two taps.
8. **Company vs. individual.** Most residential clients are individuals with no company; Salesforce handles this with person accounts at conversion (S30). The conversion step for an individual homeowner should create a contact (and a project/deal) without forcing a company, while architects, builders and corporate clients still map to companies.
9. **GST.** A GSTIN field belongs on the company record (and on individual clients who need a GST invoice), validated as 15 characters with state code; it is not a lead field.
10. **Site-based work.** The site address on the lead is the project location, which may differ from the client's residence; keep both, and carry the site address into the deal/project at conversion (Salesforce standard fields map automatically and custom lead fields map through "Map Lead Fields" to account, contact and opportunity fields, section 3.21, S60; HubSpot links the lead to one deal, section 3.16).


## 7A. ArchCRM build decisions (project decisions, not leader facts)

These record choices made for ArchCRM. They are not descriptions of HubSpot or Salesforce.

1. **Record page layout: match HubSpot's classic three-column record page** (decided 20 December 2026). Left properties sidebar, middle activity timeline with tabs, right associations sidebar, as in figures 21–30 and section 3.8. Salesforce's lead record follows the same three-column pattern (figures 78–81). HubSpot's universal record page (section 3.9) is documented for completeness only.

---

## 8. Open questions and unverified items

1. **Record layout.** Settled as a project decision; see section 7A.
2. **Sales workspace version.** On 27 April 2026 HubSpot made the updated sales workspace the default for all accounts (S29, S38). Section 3.11 now describes it first; the Prospects-tab screenshots (figures 36–40) are labelled legacy. The updated workspace's Leads tab itself has no public screenshot (U-28).
3. **Empty, loading and error states.** No vendor figure shows an empty index, a no-results filter state, skeleton loading or an error banner for these screens; only an empty association card (figure 28) and the Salesforce "No more past activities to load." line (figure 80). A signed-in check is needed (U-01, U-02).
4. **Motion.** Only the Salesforce Kanban drag ghost is evidenced (figure 86). Panel slide-in direction (right) is evident from layout; durations and Undo toasts are unverified (U-03, U-05).
5. **Dark mode and tablet.** Not evidenced for either leader (U-16).
6. **Lead assignment and capture.** HubSpot rotation and forms are now evidenced (sections 3.17, 3.18). Salesforce assignment rules, queues, Web-to-Lead and auto-response are text-verified only (T-09 to T-12). Section 7 point 3 assumes ad-platform and marketplace integrations that neither leader ships for India out of the box.
7. **Salesforce Split View** appears in the display menu (figure 73) but its layout was not captured (U-07).
8. **Plan tiers ignored.** Items were included if any paid tier of the leader offers them (for example, lead pipelines need Sales Hub Professional; custom duplicate rules need Data Hub Professional).
9. **Keyboard.** Only three shortcuts are evidenced: "/" for search, Cmd+Shift+L for Edit columns, Cmd+Shift+X for Export (figures 1, 15). Others are unverified (U-04).
10. **Accessibility** (focus order, labels, contrast) was not assessable from screenshots (U-20).
