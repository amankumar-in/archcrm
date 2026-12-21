# Leads and Contacts: self-audit against docs/research/leads-contacts.md

21 Dec 2026, by the builder, before independent review. Each checklist item is marked **Met**, **Partly**, **Not met** or **N/A** (does not apply to an Indian interior or architecture firm, with the reason).
"How checked" says whether I saw it on screen (local and live, often by the browser check script `web/e2e/leads-regressions.mjs`) or only read the code.

**Totals:** 63 met, 82 partly, 94 not met, 17 not applicable, of 256.

**Biggest gaps:** an All views page and view sharing, a create-form editor, record-level customisation (header properties, card settings, association labels), an in-app e-mail composer and calling, lead scoring, pipeline rules for leads, property-level access, XLSX import and export, a generic bulk edit for leads and contacts.

| Item | Status | How checked | Requirement | Note |
|---|---|---|---|---|
| LDC-001 | Partly | screen | The index title shows the object name with a dropdown caret and the total record count beneath it ("Contacts ▾… | Title with the record count under it; no dropdown caret on the title. |
| LDC-002 | Partly | screen | The header has an Import button, an Actions menu and a primary create button on the right. | Import and a primary create button; the Actions menu is the ⋮ menu. |
| LDC-003 | Not met | code | The primary button can be a split "Add [object] ▾" whose menu offers "Create new" (S11). | Plain create button, not a split "Add ▾". |
| LDC-004 | Met | screen | A "⋮" icon button next to the create button opens more object actions, including "Manage duplicates" (S19). | ⋮ holds Manage duplicates and Restore deleted on Leads and Contacts. |
| LDC-005 | Met | screen | Each open saved view appears as a tab; the active tab is visually filled. |  |
| LDC-006 | Not met | code | User-opened tabs show an "×" that hides the tab without deleting the view. | View tabs cannot be hidden with ×. |
| LDC-007 | Partly | screen | The tab strip ends with "+ Add view (n/50)" and an "All Views" link. | "+" adds a view; no "(n/50)" or All Views link. |
| LDC-008 | Not met | code | Clicking "+" opens a "Create new view" popover with view-type tiles (Table, Board, Report, Calendar, Gantt) an… | No Create new view popover with view types. |
| LDC-009 | Met | screen | A list/board toggle (two icon buttons) switches the current view between table and board. | Table / Board switch on Leads. |
| LDC-010 | Partly | screen | The search box label shows the "/" keyboard shortcut ("Search ( / )"); pressing "/" focuses the box (meaning i… | "/" focuses the global search, not the list search. |
| LDC-011 | Met | screen | The Filter button shows a tinted state and a count once filters apply ("Filter (1)"). | "All filters (n)" shows the count and a selected state. |
| LDC-012 | Met | screen | A "Sort by" button sets the view's sort property and direction. |  |
| LDC-013 | Not met | code | The view-settings gear shows a blue dot when the view has unsaved changes. | No blue dot; the footer shows Reset and Save view instead. |
| LDC-014 | Partly | screen | Undo, clone-to-new-view and save icons appear at the right of the filter row once the view is changed. | Reset and Save view in the footer; no clone-to-new-view icon. |
| LDC-015 | N/A | code | For objects with pipelines a pipeline dropdown sits in the toolbar and filters the view to one pipeline or "Al… | Leads use statuses, not pipelines. |
| LDC-016 | Met | screen | Default quick filters for contacts are Contact owner, Create date, Last activity date and Lead status, each a … | Owner, Added, Status, Source, Priority on Leads; Owner, Lifecycle, Tags, City, Last activity on Contacts. |
| LDC-017 | Met | screen | Applying a quick filter turns its pill into a filled chip showing the count of selected values and an "×" that… |  |
| LDC-018 | Met | screen | "Clear all" removes every quick filter value at once. |  |
| LDC-019 | Not met | code | The round "+" adds another property as a quick filter (up to ten custom ones) (S7). | Quick filters are fixed per list. |
| LDC-020 | Not met | code | The round pencil opens a quick-filter editor to swap, add, remove one, or delete all quick filters, closed wit… |  |
| LDC-022 | Met | screen | "All filters" opens a right panel titled "All filters" with a close "×". | Browser check. |
| LDC-023 | Met | screen | Advanced filters sit in group cards; "+ Add filter" inside a group adds an AND condition. |  |
| LDC-024 | Met | screen | "or" + "+ Add filter group" adds a new OR group. |  |
| LDC-025 | Met | screen | Each group card has clone and delete icons; each filter row has its own "×". |  |
| LDC-026 | Met | screen | Each filter row reads as a sentence ("Deal stage is any of …"). |  |
| LDC-027 | Partly | screen | The chip "All filters (n) ×" in the filter row shows the number of advanced filters and clears them. | The count is on the "All filters (n)" button; the separate chip was merged into it in the design pass. |
| LDC-028 | Partly | screen | The number of applied advanced filters shows both on the Filter button ("Filter (1)") and on the "All filters … | One place, not two. |
| LDC-029 | Met | screen | Filter changes apply immediately but are lost on refresh unless the view is saved; Save and clone-to-new-view … |  |
| LDC-030 | Met | screen | Each column header shows sort arrows and a "⋮" menu button. |  |
| LDC-031 | Partly | screen | The column menu offers Sort ascending, Sort descending, Filter by this column, View column insights, Add condi… | Sort ascending/descending, Filter by this column, Move left/right, Hide; no insights, highlighting, freeze or add column. |
| LDC-032 | Partly | screen | "Filter by this column" opens a value picker; Enter applies the filter to the view. | Opens the All filters panel with that column. |
| LDC-033 | Not met | code | "Freeze column" keeps that column visible while scrolling sideways. | No freeze column. |
| LDC-034 | Met | screen | The sorted column shows a direction arrow in its header. |  |
| LDC-035 | Partly | screen | Rows show a checkbox, an expand chevron, an initials avatar (or logo) and the record name as a link. | Contacts: checkbox, chevron, avatar, link. Leads: no avatar or expand. |
| LDC-036 | Not met | code | E-mail and website values show an external-link icon that opens the address. |  |
| LDC-037 | Met | screen | When a contact has no photo the avatar shows the contact's initials in a grey circle. |  |
| LDC-038 | Partly | screen | The row chevron expands a nested table of associated records of a chosen object with its own search, quick fil… | Contacts expand to their linked records; no nested search, filters or bulk bar. |
| LDC-039 | Partly | screen | A "+" at the right end of the header row adds a column. | Columns are added from the gear; the header "+" was removed in the design pass. |
| LDC-040 | Partly | screen | "Edit columns" opens a dialog where columns are ticked, dragged to reorder, removed with "×" and applied with … | Column menu with ticks and move; not a dialog with drag and Apply. |
| LDC-041 | Met | screen | Pagination shows "‹ Prev 1 2 3 Next ›" and a page-size menu (e.g. 50 or 100 per page). |  |
| LDC-042 | Not met | code | The nested associated-records table has its own column headers and a "+" to add columns, separate from the out… |  |
| LDC-043 | Met | screen | Ticking any row replaces the toolbar with a selection bar showing "N [objects] selected" and a close "×". |  |
| LDC-044 | Met | screen | The header checkbox selects the current page; a "Select all N [objects]" button then selects the whole view. |  |
| LDC-045 | Partly | screen | Contact bulk actions include Assign, Share, Edit, Delete, Create tasks, Enroll in sequence and Create leads, w… | Assign, status, priority, Create tasks, Archive, Export; no share, edit, sequences or create leads. |
| LDC-046 | Met | screen | Bulk Assign opens a dialog to pick a new owner (S8). |  |
| LDC-047 | Not met | code | Bulk Edit asks for "Property to update" and a value; for multi-select it offers Append, Replace or Remove (S8)… | No generic bulk edit on Leads/Contacts (Pipeline has one). |
| LDC-048 | Partly | screen | Bulk Delete requires typing the number of records and is restorable (S8). | Archive asks first and is restorable for 90 days; no typing the count. |
| LDC-049 | Not met | code | Bulk "Create leads" opens a panel to set Lead Pipeline, stage, Lead Type and Lead Label, then creates one lead… |  |
| LDC-050 | Not met | code | Bulk actions that cannot run on the selection are shown disabled rather than hidden ("Fill smart properties" g… |  |
| LDC-051 | Not met | code | The nested associated-records table supports its own selection and bulk actions (Assign, Edit, Delete). |  |
| LDC-053 | Partly | code | New views are private by default; Manage sharing offers Private, Team, Everyone and Custom (S5). | Saved views are personal; no sharing choices. |
| LDC-054 | Not met | code | Opening a sixth view tab automatically closes the oldest of five (S5). |  |
| LDC-055 | Not met | code | Dragging a tab to the leftmost position makes it the user's default view (S5). |  |
| LDC-056 | Not met | code | The All views page has tabs All views, Default views and Recently deleted. | No All views page or admin default views. |
| LDC-057 | Not met | code | All views can be searched and filtered by object, owner and last used, with "Clear All". | No All views page or admin default views. |
| LDC-058 | Not met | code | Row actions on All views: Preview, Share, and More (Rename, Delete, Manage Sharing, Clone, Create Segment, Cre… | No All views page or admin default views. |
| LDC-059 | Not met | code | A deleted view can be restored from "Recently deleted" within 90 days (S24). | No All views page or admin default views. |
| LDC-060 | Not met | code | Admins choose default view tabs for new users from Standard Views and Custom Views lists with a live tab previ… | No All views page or admin default views. |
| LDC-061 | Partly | screen | Standard contact views include All, My, My recently assigned, My uncontacted, Needs email follow-up, Needs nex… | My, Unassigned, Clients, Vendors, Lost on Contacts; All, open, mine, not contacted, overdue, hot on Leads. |
| LDC-062 | Partly | screen | The view settings panel groups Table (Edit columns, Table settings), Data (Filters, Sort by, Show metrics) and… | Columns, filters and sort exist but not as one settings panel. |
| LDC-063 | Not met | code | Edit columns has the keyboard shortcut Cmd+Shift+L; Export has Cmd+Shift+X. |  |
| LDC-064 | Partly | screen | Changed settings show a blue dot beside the item (Edit columns, Filters). |  |
| LDC-065 | Not met | code | "Copy link to view" copies a URL that opens the same view for users who have access (S5). |  |
| LDC-066 | Met | screen | The Export dialog shows the view name and row count ("My contacts 881 rows in 1 file"). | Export view dialog with view name and row count (browser check). |
| LDC-067 | Partly | screen | Export offers a File format dropdown (CSV shown; XLS and XLSX per S27), an export name and column-header langu… | CSV only; no XLS/XLSX or header language. |
| LDC-068 | Partly | screen | Export "Customize" offers view properties only / all properties / all properties and associations, with a slow… | View columns or all columns; no associations option. |
| LDC-069 | Not met | code | Export can include all e-mail addresses and the associated record names (up to 1,000 or all). |  |
| LDC-070 | Not met | code | The finished export is delivered by notification and e-mail with a download link; past exports are listed in a… | The file downloads at once; no e-mailed link or export audit. |
| LDC-071 | Met | screen | The import wizard shows a four-step progress line: Type, Upload, Map, Details. | Browser check. |
| LDC-072 | Met | screen | The user chooses Create and update, Create new only, or Update existing only (S26). | API test. |
| LDC-073 | Partly | screen | The upload zone accepts drag and drop or file choice of .csv, .xlsx and .xls, and offers paste from a spreadsh… | Drag and drop or choose CSV, or paste; no .xlsx/.xls. |
| LDC-074 | Partly | screen | Links to property requirements and a downloadable example file are shown on the upload step. | Example file; no property requirements link. |
| LDC-075 | Not met | code | The user picks the language of the file's column headers to improve auto-mapping. |  |
| LDC-076 | Met | screen | The mapping table shows each file column, three preview values, a Mapped tick, Import As and the CRM property. | Browser check. |
| LDC-077 | Partly | screen | A column can be set to "Don't import column" or mapped to a new property created inline (S26). | "Don't import column"; no inline new property. |
| LDC-079 | Met | screen | Before import the file can be checked against the CRM for duplicates, grouped with a winning record (S26). | Browser check. |
| LDC-080 | Met | screen | The duplicate merge rule can be changed between Most complete record wins, CRM always wins and file always win… |  |
| LDC-081 | Met | screen | Each duplicate group shows the winning values and the CRM and file rows beneath it, with the file row number. |  |
| LDC-082 | Met | screen | Lane headers show the stage name in a coloured pill and the record count. |  |
| LDC-083 | Partly | screen | Each lane foot has "+ [object]" which opens the create panel with pipeline and stage pre-filled (S11). | "+ Lead" opens the create panel; the status is not pre-filled. |
| LDC-084 | Partly | screen | Cards show the record name link, chosen properties with icons, owner avatar and association chips. | Name, requirement, phone, place, owner, date; no association chips. |
| LDC-085 | Not met | code | Card footers show quick-action icons and an activity chip with the last or next activity. |  |
| LDC-086 | Met | screen | Dragging a card into another lane changes its stage (behaviour from S9; the screenshot shows the board it acts… |  |
| LDC-087 | Not met | code | Lane footers can show up to three summary metrics such as total and weighted amount (S10). | No lane totals. |
| LDC-088 | Not met | code | Lanes can be collapsed from the header control. |  |
| LDC-089 | Not met | code | Card contents are configured in a panel: "+ Add", drag to reorder, "×" to remove, association item with object… | Lead cards are not configurable (deal cards are). |
| LDC-090 | Partly | screen | The board status bar shows the number of records in view and an Export button. | Count shown; no Export on the board. |
| LDC-092 | Not met | code | "Sort by" orders cards in each lane by a property, or "Manual" allows vertical drag within a lane (S9). |  |
| LDC-093 | Partly | screen | "Create" opens a right-side panel titled "Create [Object]" with a close "×". | Leads: right panel "Create lead". Contacts: a page. |
| LDC-094 | Partly | screen | The contact panel lists Email, First name, Last name, Contact owner, Phone number, Postal code and Company nam… | Name, phone, e-mail, source, requirement; India fields. |
| LDC-095 | Met | screen | Contact owner defaults to the current user. |  |
| LDC-096 | Not met | code | Other fields stay locked until First and Last name, or Email, are entered (S11). |  |
| LDC-097 | Partly | screen | The panel footer has Create, "Create and add another" and Cancel. | Leads have Create, Create and add another, Cancel; Contacts use a page. |
| LDC-098 | Not met | code | Admins see an "Edit this form" link in the panel that opens the create form editor. | No create-form editor. |
| LDC-099 | Not met | code | The create form editor lets admins tick properties from grouped, searchable lists to add them. | No create-form editor. |
| LDC-100 | Not met | code | Hovering a field in the editor offers Make required (asterisk), conditional logic and delete. | No create-form editor. |
| LDC-101 | Not met | code | Fields in the editor can be reordered by drag handle. | No create-form editor. |
| LDC-102 | Not met | code | Conditional logic shows extra fields (optionally required) when a controlling dropdown has a chosen value. | No create-form editor. |
| LDC-103 | Not met | code | The editor header offers Back, Preview, Reset, Save and Save and close. | No create-form editor. |
| LDC-104 | Met | screen | (SF) The New Lead form marks required fields with a red asterisk and a "* = Required Information" legend. |  |
| LDC-105 | Met | screen | (SF) The New Lead form defaults Lead Owner to the current user and Lead Status to the first status. |  |
| LDC-106 | Not met | code | (SF) Edited fields in the form are tinted and show a revert arrow. |  |
| LDC-107 | Met | screen | (SF) The form footer offers Cancel, Save & New and Save. | Create and add another. |
| LDC-108 | Met | screen | The record has a back link to the index ("‹ Contacts") above the record name. |  |
| LDC-109 | Met | screen | The highlight block shows avatar, name, job title and company, and e-mail with a copy icon. |  |
| LDC-110 | Met | screen | Round labelled activity buttons (Note, Email, Call, Task, Meeting, More) sit under the name. | Note, Call, WhatsApp, Email, Task, Visit and More on leads; Note, Call, WhatsApp, Email, Task, Log call on contacts. |
| LDC-111 | Partly | screen | Property cards show grey labels over values; hovering a value shows a pencil for inline edit. | Grey labels beside values (one layout for every record, design audit S1); editing is in the stage card or the edit page, no hover pencil. |
| LDC-112 | Partly | screen | Property cards are collapsible and have an Actions menu and a gear. | Cards collapse; no Actions menu or gear per card. |
| LDC-113 | Partly | screen | The Actions menu lists Follow, View all properties, View property history, View association history, Search in… | View all properties, View property history, Search in Google, Merge; no follow, association history or restore activity. |
| LDC-114 | Not met | code | "Restore activity" lists activities deleted in the last 90 days and restores them (S13). |  |
| LDC-115 | Not met | code | (Universal page) The header shows breadcrumb, "n of N" pagination arrows through the originating view, Actions… |  |
| LDC-116 | Not met | code | (Universal page) The header shows a record-type tag and up to five properties separated by dots, lifecycle sta… | The classic three-column record was chosen. |
| LDC-117 | N/A | code | (Universal page) Two configurable activity buttons plus "+" for more appear in the header. | Universal page not used. |
| LDC-118 | Not met | code | (Universal page) Admins choose and reorder header properties in a dialog limited to five. |  |
| LDC-119 | Partly | screen | The middle column has tabs (Overview/About, Activities, More) and a Customize control for admins. |  |
| LDC-120 | Partly | screen | The Activities tab has type sub-tabs: All activities, Notes, Emails, Calls, Tasks, Meetings (overflow in "More… | Lead timeline filter: All, Calls, Notes, Visits, Emails. |
| LDC-121 | Partly | screen | A type sub-tab shows a create button for that type ("Create Note"). | The composer above the timeline. |
| LDC-122 | Not met | code | "Search activities" searches subjects and bodies of e-mails, notes, calls, tasks and meetings (S13). |  |
| LDC-123 | Not met | code | Timeline filters: Activity type, date range ("All time") and "Activity assigned to". |  |
| LDC-124 | Not met | code | "Collapse all ▾" expands or collapses every entry. |  |
| LDC-125 | Met | screen | Entries are grouped under month headings, newest first. |  |
| LDC-126 | Met | screen | Each entry shows type and author ("Note by …"), timestamp, and a body preview with an expand chevron. |  |
| LDC-127 | Partly | screen | System entries describe changes as sentences with links and "View details" (stage changes, lifecycle changes). | Plain sentences, no "View details". |
| LDC-128 | Partly | screen | System entries ("Deal Activity", "Contact Activity") show a type icon beside the title; user-made notes and lo… |  |
| LDC-129 | Met | screen | Logging a call offers outcomes Busy, Connected, Left live message, Left voicemail, Meeting booked, No answer, … | Connected, No answer, Busy, Switched off, Asked to call back, Wrong number (Indian calling). |
| LDC-130 | Partly | screen | Logged activities can create a follow-up task due after a chosen interval (S16). | A next follow-up date is set with the log, not a task interval. |
| LDC-131 | Not met | code | The About tab shows an AI summary with cited sources and feedback buttons, plus property cards and sections. | No AI summary. |
| LDC-132 | Met | screen | The right sidebar can be collapsed with a ">>" button to widen the middle column. |  |
| LDC-133 | Partly | screen | Each associated object has a collapsible card with a count, "+ Add" and a gear. | Count and "+ Add"; no gear. |
| LDC-134 | Not met | code | The primary company carries a "Primary" tag. |  |
| LDC-135 | Partly | screen | Association items show key properties and allow inline edit of a stage dropdown. |  |
| LDC-136 | Not met | code | Association cards can be searched and sorted ("Sort by: Deal Stage ▾ Descending ▾"). |  |
| LDC-137 | Not met | code | Each association item has "Add association label". |  |
| LDC-138 | Partly | screen | Cards end with "View associated [objects]" which opens the full list. |  |
| LDC-139 | Partly | screen | An empty association card shows an illustration and a one-line description of what to add. | One-line text, no illustration. |
| LDC-140 | Partly | screen | Attachments card offers "Add ▾", lists recent files with remove "×" and "View all attachments". | Files tab on leads; no attachments card. |
| LDC-141 | Not met | code | Admins edit an association card's title, up to six properties, filters, quick filters and sort. |  |
| LDC-142 | Not met | code | Association history lists created, deleted and relabelled associations with source and date, filterable by obj… |  |
| LDC-143 | N/A | code | The leads object must be activated by an admin before any lead screen appears. | Leads are always on. |
| LDC-144 | N/A | code | (Current workspace) The Summary tab's Tasks card has filter tabs All tasks, Due today, Overdue, Due tomorrow a… | HubSpot sales workspace; My work covers it. |
| LDC-145 | N/A | code | (Current workspace) The Tasks card offers Create task, Start tasks and View all; clicking a category count sta… | HubSpot sales workspace; My work covers it. |
| LDC-146 | N/A | code | (Current workspace) Summary cards have a drag handle to reorder and a chevron to collapse. | HubSpot sales workspace; My work covers it. |
| LDC-147 | N/A | code | (Current workspace) The right panel has Schedule, Insights and Feed tabs; the activity feed is grouped by day … | HubSpot sales workspace; My work covers it. |
| LDC-148 | N/A | code | (Current workspace) The Leads tab is a standard index table with quick filters, Advanced filters and Edit colu… | HubSpot sales workspace; My work covers it. |
| LDC-149 | N/A | code | Clicking a lead name opens a side preview panel; leads have no full record page and no "View record" button, u… | Leads have a full record page by design (Lead → Deal → Project spine). |
| LDC-150 | Partly | screen | The record preview panel has activity buttons at the top, collapsible sections, association cards with + Add, … |  |
| LDC-151 | Not met | code | Hovering an index row shows a preview icon beside the record name that opens the preview panel. |  |
| LDC-152 | N/A | code | (Legacy workspace) The old Prospects tab lists preset lead views with counts (Open leads, Target Accounts, Rec… | Legacy workspace. |
| LDC-153 | N/A | code | Clicking a lead opens a side panel with name, linked contact and company, e-mail copy and activity buttons. | Full page instead of a side panel. |
| LDC-154 | Met | screen | The Lead stage tracker shows Owner, Lead type and Stage dropdowns with time in stage and created date. | Owner, status, priority, time in status, added. |
| LDC-155 | Met | screen | A segmented progress bar shows the lead's position in the pipeline. |  |
| LDC-156 | Met | screen | The tracker shows Last activity and Next activity, with "Schedule ▾" when nothing is scheduled. |  |
| LDC-157 | Not met | code | Recent communications allow setting a call or meeting outcome in place ("Select an outcome ▾"). |  |
| LDC-158 | Met | code | Sending or logging outreach moves a New lead to Attempting automatically. | Call, WhatsApp or e-mail moves New to Attempting. |
| LDC-159 | Partly | code | A reply, a call logged as Connected, or a completed meeting moves the lead to Connected automatically. | A meeting moves to Contacted; a reply cannot be detected (no inbox). |
| LDC-160 | Met | code | Only Attempting and Connected have automatic progression rules; there is no automatic rule into Qualified or D… |  |
| LDC-161 | Not met | code | Each progression row shows an on/off switch and an edit pencil in settings (the KB says the two default progre… |  |
| LDC-162 | Not met | code | "Sync lead owner with contact or company owner" keeps lead owner equal to the associated record's owner. |  |
| LDC-163 | Not met | code | "Create a lead for follow-up" requires a follow-up lead when chosen disqualification reasons are picked. |  |
| LDC-164 | Partly | screen | The contact sidebar shows Lead Status and Lifecycle Stage as editable properties. | Lifecycle shown as a tag. |
| LDC-165 | Met | screen | The duplicates tool lists candidate pairs per rule, with object tabs showing counts. | Contacts (n) and History tabs (browser check). |
| LDC-166 | Met | screen | Reviewing a pair shows both records side by side with a radio per property row and a live merged preview. | Browser check. |
| LDC-167 | Met | screen | "Set properties to review" changes which properties are compared. |  |
| LDC-168 | Met | screen | Review buttons: Merge and review next, Reject and review next, Review next. |  |
| LDC-169 | Met | screen | Bulk merge states the number of merges and asks for merge criteria (most recent engagement and four others). |  |
| LDC-170 | Met | screen | The merge confirmation states plainly that merges cannot be undone. |  |
| LDC-171 | Partly | screen | Group review lets the user pick each surviving value by clicking a cell (green outline and tick) and reject in… | Pairs only, not groups of three or more. |
| LDC-172 | Not met | code | Admins create a custom duplicate rule by naming it and choosing up to nine properties. | Rules are fixed: phone, e-mail, name and city. |
| LDC-173 | Met | screen | Record Actions > Merge opens a dialog that searches for the second record; Merge stays disabled until one is p… |  |
| LDC-174 | Met | screen | After a merge the surviving record lists absorbed record IDs in a searchable property. | Merged contact IDs, searchable (browser check). |
| LDC-175 | Not met | code | (SF) A record page shows a potential-duplicates card with the result of active duplicate rules. |  |
| LDC-176 | Partly | screen | (SF) A duplicate rule can block or allow on create and on edit, and shows configurable alert text. | Create warns on a duplicate phone and offers to continue. |
| LDC-177 | Not met | code | (SF) Matching rules compare chosen fields by Exact or Fuzzy method, with an option to match blank fields. |  |
| LDC-178 | Partly | screen | (SF) The highlights panel shows key lead fields (Title, Company, Phone, Email, Source) and actions (Follow, Co… |  |
| LDC-179 | Met | screen | (SF) Phone in the highlights panel is click-to-dial and shows a count menu when there are several phones. |  |
| LDC-180 | Met | screen | (SF) Path shows completed steps green with a tick, the current step highlighted, and later steps grey. | Segmented bar on the stage card. |
| LDC-181 | Not met | code | (SF) "Mark Status as Complete" moves the lead to the next status. |  |
| LDC-182 | Not met | code | (SF) Expanding Path shows editable Key Fields and Guidance for Success for the current status. |  |
| LDC-183 | Not met | code | (SF) Path admin setup selects key fields and guidance text per status value. |  |
| LDC-184 | Met | screen | (SF) The Activity composer offers Log a Call, New Task, New Event and Email. |  |
| LDC-185 | Partly | screen | (SF) The activity timeline shows "Upcoming & Overdue" first, then past activities grouped by month, ending wit… | Upcoming shows in Focus/schedule, past by month. |
| LDC-186 | Not met | code | (SF) Tasks in the timeline have a completion checkbox. |  |
| LDC-187 | Not met | code | (SF) Fields show a pencil on hover for inline edit. |  |
| LDC-188 | Partly | screen | (SF) Convert Lead offers Create New or Choose Existing for Account, Contact and Opportunity. | Convert creates the deal; the contact is matched or created automatically. |
| LDC-189 | Partly | screen | (SF) Convert pre-fills new account and contact names from the lead and requires an Opportunity Name unless "Do… |  |
| LDC-190 | Partly | screen | (SF) Convert requires Record Owner and Converted Status. |  |
| LDC-191 | Not met | code | (SF) The Lead Intelligence View shows activity metric tiles (Total, No activity, Idle, No upcoming, Overdue, D… |  |
| LDC-192 | Partly | screen | (SF) The Intelligence View offers bulk Add to Campaign, Change Status, Change Owner, Send List Email and Assig… |  |
| LDC-193 | Not met | code | (SF) Kanban columns show the total of a chosen currency field; Kanban Settings choose Summarize By and Group B… |  |
| LDC-194 | Partly | screen | (SF) A dragged Kanban card is drawn tilted with a shadow while moving between columns. |  |
| LDC-195 | N/A | code | (SF) Some Kanban cards show a warning-triangle icon (Trailhead does not explain it; "needs attention" is our r… |  |
| LDC-196 | Partly | screen | (SF) "Select list display" switches a list between Table, Kanban and Split View. | Table and Board. |
| LDC-197 | N/A | screen | The phone app has a bottom tab bar with Home, Contacts, Deals (or Dashboards), Tasks and Search. | The app's own bottom tabs. |
| LDC-198 | N/A | screen | Other objects such as Leads and Companies are reached from the hamburger menu on Home. |  |
| LDC-199 | Partly | screen | Phone lists show saved-view tabs and "Add Views (n/5)". | Type chips; no Add Views. |
| LDC-200 | Met | screen | Phone lists have a search box and horizontally scrolling filter chips; applied chips show a count. |  |
| LDC-201 | Partly | screen | A "Reset" chip clears all phone filters. |  |
| LDC-202 | Not met | code | When the view uses filters the phone cannot show, a notice "Some filters are not visible on mobile" appears. |  |
| LDC-203 | Met | screen | Phone lists show the result count and the current sort; tapping the sort line changes it. |  |
| LDC-204 | Met | screen | Phone list records appear as cards grouped under date headings with label: value lines. |  |
| LDC-205 | N/A | code | A "Pipeline" button switches pipeline on phone lists of pipeline objects. |  |
| LDC-206 | Partly | screen | The phone Lead Overview shows Call, Email, Sequences and Meeting buttons; Email is disabled without an address… |  |
| LDC-207 | Partly | screen | The phone Lead Overview allows changing stage, owner and lead type from dropdowns and shows time in stage. |  |
| LDC-208 | Met | screen | The phone record shows Call, Email, Text and More buttons and tabs Activity, Associations, About (and Attachme… | Activity, Associations, About; the record sections are a menu (one tab level). |
| LDC-209 | Partly | screen | The phone Activity tab offers Add Note, Create Task and Log Activity, and a "Filter Activity (n/n)" control. |  |
| LDC-210 | Partly | screen | Phone create screens are full-height sheets with Cancel and Save in the header. | Bottom sheets with Save. |
| LDC-211 | Partly | screen | Phone Log Call offers call outcome, date/time, follow-up task switch, attachments, @mentions and association c… | Outcome chips and next follow-up, reachable in two taps from the swipe; no attachments or @mentions. |
| LDC-212 | Not met | code | Phone Log Meeting offers meeting outcome and duration. |  |
| LDC-213 | Partly | code | Phone upcoming task cards can be completed with a round check control. |  |
| LDC-214 | N/A | code | (SF) The phone bottom bar mirrors the first four navigation items plus Menu; users reorder via Edit Navigation… |  |
| LDC-215 | Met | screen | (SF) Swiping left on a phone list row reveals record actions without opening it. | Browser check. |
| LDC-216 | Partly | screen | (SF) The phone record page has an action bar (three or four actions plus More) and a Path with a full-width "M… |  |
| LDC-217 | Partly | screen | (Legacy workspace) The leads table shows Lead, Lead Type, Lead Label, Company and Stage columns. |  |
| LDC-218 | Partly | screen | Lead Label shows a coloured dot with the label name (Cold, Warm, Hot in the figure; default values are figure-… | Priority (Hot/Warm/Cold) as a dot on cards. |
| LDC-219 | Not met | code | (Legacy workspace) The Stage cell shows the stage, time in stage ("for 8 minutes") and a caret to change it in… |  |
| LDC-220 | Met | screen | The lead pipeline board has lanes New, Attempting, Connected, Qualified, Disqualified with counts. |  |
| LDC-221 | Partly | screen | Lead cards show Company, Lead Type, Created date, the label dot and chips for the associated company and conta… |  |
| LDC-222 | Not met | code | The All filters panel lists quick filters as rows ("Add a value", delete icon) with "+ Add quick filter". |  |
| LDC-223 | Not met | code | The All filters panel has an "Association" section, "Filter by associated object", with "+ Add filter". |  |
| LDC-224 | Partly | screen | When a view is changed the index footer shows the record count ("880 contacts"), refresh, Export, Reset and Pu… | Count, Export, Reset and Save view in one footer. |
| LDC-225 | Not met | code | The pipeline Rules page lists Limit creation to specific stages, Restrict skipping stages, Restrict moving bac… | No pipeline rules. |
| LDC-226 | Not met | code | The Rules page states that Super Admins, users who can edit property settings, and pipeline automations bypass… | No pipeline rules. |
| LDC-227 | Not met | code | "Control editing access" shows the selected stages and an edit pencil; deals also have "Add approval process f… | No pipeline rules. |
| LDC-228 | Not met | code | Stages blocked by pipeline rules are greyed in the stage dropdown with "This choice isn't allowed because of p… | No pipeline rules. |
| LDC-229 | Partly | code | The Rotate record to owner action offers a user property, "Overwrite if [object] has an existing owner", Rotat… | Lead assignment settings rotate among chosen users. |
| LDC-230 | Partly | code | Lead rotation offers Lead assignment (specific users and teams), a Distribution type (Random shown; Round robi… |  |
| LDC-231 | Not met | code | With "Assign to available users only", leads stay unassigned when every user in the pool is Away. |  |
| LDC-232 | Not met | code | (SF) A lead can be owned by a queue; the list's Owner Alias shows the queue name ("GeneralQueue"). |  |
| LDC-233 | Partly | code | Forms settings has a Non-HubSpot Forms tab with "Collect data from website forms" (on/off) and notification re… | Lead capture forms in Settings. |
| LDC-234 | N/A | code | A separate switch sets contacts from non-HubSpot forms as marketing contacts. |  |
| LDC-235 | Partly | code | The form editor's Edit field panel offers Field type, Label, Placeholder text, Help text, Default value, Hidde… |  |
| LDC-236 | Not met | code | The e-mail composer is a docked window with Templates, Sequences, Documents, Meetings and Quotes tools, To chi… | No in-app e-mail composer. |
| LDC-237 | Not met | code | The e-mail body toolbar has bold, italic, underline, clear formatting, More, link, image, Insert and attachmen… | No in-app e-mail composer. |
| LDC-238 | Not met | code | An "Associated with N records" picker lists object categories with counts, a search box and per-record checkbo… | No in-app e-mail composer. |
| LDC-239 | Not met | code | The e-mail footer has a Send split button and a "Create a [type] task to follow up [interval]" checkbox with p… | No in-app e-mail composer. |
| LDC-240 | Partly | screen | The task composer on a record has title, activity date preset and time, Send reminder, Set to repeat, Task Typ… | Task composer on the record: title, due date and time. |
| LDC-241 | Partly | screen | The Create task panel asks for Task Title*, Task Type*, Priority*, associations, Assigned to and Queue, with C… |  |
| LDC-242 | Partly | screen | The Call button lists each associated contact's numbers ("Call +1 …") with "+ Add phone number", plus "Call fr… | Call dials the phone; no call-from choices. |
| LDC-243 | Not met | code | "Call from" opens a list of HubSpot Calling and external numbers with the chosen one ticked. |  |
| LDC-244 | Not met | code | Clicking a phone number on the contacts index opens a calling window with a dial pad and the contact link. |  |
| LDC-245 | Partly | screen | Deleting a contact asks to choose Restorable delete (up to 90 days) or Permanent delete (cannot be re-added or… | Archive (restorable 90 days) or owner-only permanent delete; no confirmation e-mail. |
| LDC-246 | Partly | screen | The Restore records page filters deleted records by workflow and date range and shows Name, Deleted By and Tim… | Restore deleted: name, deleted by, time, select all (browser check); no workflow or date filters. |
| LDC-247 | Not met | code | Property access offers Private to super admins only, Allow everyone to view and edit, Allow everyone to view, … | No property-level access or All properties panel. |
| LDC-248 | Not met | code | Per team or user, property access is View and edit, View only or No access. | No property-level access or All properties panel. |
| LDC-249 | Not met | code | A property the user cannot view shows a crossed-eye icon instead of its value. | No property-level access or All properties panel. |
| LDC-250 | Not met | code | The All properties panel offers search, "Copy search results", "Hide blank properties" and groups with counts … | No property-level access or All properties panel. |
| LDC-251 | Partly | screen | Hovering a property shows a "View property history" icon. | "View property history" in the record menu, not a hover icon. |
| LDC-252 | Partly | screen | The property history panel has search, Manage properties, Property/Source/Date filters and sortable Property, … | Search, property filter, property / changed to / date / source; Restore (browser check). No date or source filters. |
| LDC-253 | Not met | code | A lead score has a header with name, on/off state, "Review and turn on", Contacts and Settings tabs, Preview d… | Lead score is a field, not a scoring builder. |
| LDC-254 | Not met | code | Lead scores are built from event groups and property groups, with "+ Add property criteria" and "+ Add object"… | Lead score is a field, not a scoring builder. |
| LDC-255 | Not met | code | Lead scores can decay by a chosen percentage every chosen period. | Lead score is a field, not a scoring builder. |
| LDC-256 | Partly | screen | The contacts bulk bar's More menu includes Review Associations, Create tasks, Enroll in sequence, Create leads… | Create tasks (browser check). |
| LDC-257 | Not met | code | The sequence enrol dialog flags contacts with missing information, shows the daily e-mail limit and enrols "N … |  |
| LDC-258 | Not met | code | The Companies automation setting "Create and associate Companies with Contacts" has an "Exclude a domain" link… |  |
| LDC-259 | Not met | code | Turning on company auto-association asks whether to create companies for existing contacts retroactively (Yes … |  |
| LDC-260 | Not met | code | Lifecycle stage settings list stages with drag handles, "Used In" counts, Edit/Delete on hover and "+ Add stag… |  |
