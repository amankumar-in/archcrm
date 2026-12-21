# Projects, daily reports, snags (punch list) and RFIs: how the leaders do it

**Prepared:** 20 December 2026. **Module slug:** `projects`. **Checklist ID prefix:** `PRJ`.

**Leaders:** Procore (primary leader for the project home, Daily Log, Punch List, RFIs, Observations and the field app) and Buildertrend (primary leader for the residential job model: Jobs list, job details, Schedule/Gantt, Daily Logs with client sharing, To-Do's used as punch lists, Warranty and the client portal).

**Scope.** This file describes what the two leaders really ship for running a project after it is won: the list of projects, the project home page, the daily site report, the snag (punch) list, requests for information (RFIs), and the project schedule, plus the warranty stage and the phone app the site supervisor uses. Change orders, submittals, selections and observations are covered only where they meet these screens (the "related items" links, the menus, the quick-create lists); they belong to other modules. Every statement about the leaders is backed by a screenshot in `docs/research/img/` or by a help-centre page listed under "Sources checked". Statements that come from memory are marked **unverified**. Nothing in sections 1 to 5 or 7 describes ArchCRM; Indian adaptations are kept apart in section 6.

**Evidence quality note.** Procore's current help centre (v2.support.procore.com) shows many of its figures as grey wireframes rather than real screens. Where only a wireframe exists the caption says "wireframe". The real Procore screens in this file come from Procore's own product pages, its App Store listing, and frames of recent public YouTube walkthroughs recorded inside Procore (Building Better, June 2026 data visible on screen). Buildertrend's help centre shows real screens.

---

## 1. Sources checked

All pages below were opened on 20 December 2026 with a headless browser (no sign-in). "Confirmed" lists what the page established.

### Procore help centre (v2.support.procore.com; the old support.procore.com now redirects here)

| Page | Confirmed |
|---|---|
| https://v2.support.procore.com/product-manuals/home-project/tutorials/about-the-project-home-page | Legacy Project Home sections: Project Message, Project Team, Project Dates, Project Overview (bar chart overdue / next 7 days / >7 days), My Open Items, Recently Changed Items, Today's Schedule, Project Milestones, My Dashboards, Project Address, Project Weather, Project Links; Project Overview replaces Project Home, Project Home sunsets in 2027; "Introducing Hubs" banner with Manage Settings toggles |
| …/home-project/tutorials/configure-advanced-settings-project-home | Project Home Settings page (weather, today's schedule, milestones checkboxes, persistent message editor), Project Dates, Permissions Table |
| …/home-project/tutorials/view-my-open-items-from-the-project-overview-in-the-projects-home-page | Open Items card with My Open Items / All Open Items and Group by |
| …/home-project/tutorials/search-for-items-within-a-project-using-procore-search | Header search box "Search Project" with Ctrl K hint |
| …/home-project/tutorials/add-modify-or-remove-project-links-on-the-project-home-page, …/view-recently-changed-items-on-a-project, …/show-or-hide-project-weather-on-the-project-home-page, …/add-favorites-to-the-project-tools-menu | Project links (+New, empty state), recently changed items, weather toggle, favourites in the Project Tools menu |
| https://v2.support.procore.com/product-manuals/daily-log-project/tutorials/daily-log-types | All 20 log types (the help page lists 20), which are on by default, List / Calendar / Change History tabs |
| …/daily-log-project/tutorials/view-a-daily-log-in-the-list-view | Anchor navigation menu on the left, collapsible sections, sticky toolbar (date, filters, segment), single date or date range, Reports dropdown |
| …/daily-log-project/tutorials/view-daily-logs-in-the-calendar-view | Calendar colours (blue current, green+check complete, yellow pending, grey approved), date picker, Go To Today, View Day, right side panel, Total Hours hover on People icon, no future dates |
| …/daily-log-project/tutorials/mark-a-daily-log-as-complete | Accuracy checkbox, Complete vs Complete & Distribute, banner "who completed and when", Re-Open Day, needs one entry other than weather/photos, pending entries must be approved first |
| …/daily-log-project/tutorials/create-manpower-entries, …/create-observed-weather-entries, …/create-delivery-entries, …/create-equipment-entries, …/create-note-entries, …/create-visitor-entries, …/create-inspection-entries, …/create-safety-violation-entries, …/create-accident-entries, …/create-quantity-entries, …/create-timecard-entries, …/create-delay-entries, …/create-daily-construction-report-entries | Field lists for each log section (Company, Workers, Hours, Total Hours read-only, Location, Trade, Cost Code, Comments, Attachments, etc.) |
| …/daily-log-project/tutorials/configure-daily-log-advanced-settings | General tab (Show Created By, Missing Companies banner, Default Distribution, Project Segments), Log Types tab (toggle and drag to reorder, Configure per log, Collaborator Entry, delay categories, manpower default hours, zero on copy, manpower categories with colours, hide weather data), Permissions tab |
| …/daily-log-project/tutorials/copy-a-daily-log, …/approve-or-reject-daily-log-entries, …/create-pending-entries-for-missing-companies, …/create-and-manage-daily-log-segments, …/email-daily-log, …/export-a-daily-log-as-pdf, …/re-open-a-daily-log, …/view-pending-daily-log-entries, …/add-a-related-item-to-a-daily-log-entry, …/upload-photos-to-the-daily-log, …/enter-logs-for-a-previous-day, …/view-daily-log-change-history, …/search-for-and-filter-the-daily-log | Copy, approve/reject, missing companies, segments, email, PDF, reopen, pending, related items, photo upload dialog, date picker, change history, filters |
| https://v2.support.procore.com/product-manuals/punch-list-project/tutorials/create-a-punch-list-item | Every create field (Category, Template, Title, Number, Punch Manager, Assignee, Final Approver, Location, Type, Due Date, Priority Low/Medium/High, Distribution List, Trade, Reference, Cost Impact, Schedule Impact, Cost Code, Private, Description, Assets, Attachments), Save / Save and Create New, Send All Items banner |
| …/punch-list-project/tutorials/navigate-the-modernized-punch-list-view | Configure gear (row height Small/Medium/Large, column toggles), Filters panel, Search, sort with Shift-click multi-sort, bulk Edit, Views panel (Personal / Project / Company views, copy link, Edit/Delete) |
| …/punch-list-project/tutorials/perform-bulk-actions-on-punch-list-items | Bulk Edit fields, bulk Delete to Recycle Bin, Retrieve, bulk Close, bulk Reopen |
| …/punch-list-project/tutorials/view-all-punch-list-items, …/search-and-filter-the-punch-list, …/send-punch-list-items-to-assignees, …/respond-to-a-punch-list-item, …/close-a-punch-list-item, …/view-the-punch-list-dashboard, …/configure-advanced-settings-punch-list, …/create-a-project-level-punch-item-template, …/view-change-history-of-a-single-punch-list-item | My Items / All Items tabs, overdue in red, searchable fields, yellow "Unsent" banners with Send All Items / Send Only My Items, yellow response banner, Close button, dashboard charts, settings, templates, change history |
| https://v2.support.procore.com/faq-what-is-the-punch-list-work-flow/ | Roles (Punch Item Manager, Final Approver), the 9 statuses, 4 assignee responses, overdue rule, Activity Feed, workflow diagram |
| https://v2.support.procore.com/product-manuals/rfi-project/tutorials/create-an-rfi | RFI fields by permission level, required fields for Open, no duplicate numbers, Create a Draft / Create as Open / Send for Review, Secure Link 90 days |
| …/rfi-project/tutorials/respond-to-an-rfi, …/choose-an-official-response-for-an-rfi, …/close-an-rfi, …/shift-the-ball-in-court-on-an-rfi, …/forward-an-rfi-for-review, …/view-rfis, …/search-for-and-filter-rfis, …/configure-advanced-settings-rfis, …/revise-an-rfi, …/draft-an-rfi-with-ai, …/create-a-change-event-from-an-rfi, …/create-and-view-an-rfi-report, …/export-an-rfi | Email reply, Add response, Mark Official, Close RFI, Return to Assignee's/RFI Manager's Court, Forward for Review, visibility matrix, searchable fields, settings, revisions, AI draft, change event, reports, export |
| https://v2.support.procore.com/faq-what-is-a-draft-rfi/, …/faq-what-is-the-rfi-manager-role/, …/faq-how-do-i-mark-an-assignee-as-a-required-responder-on-an-rfi/ | Draft and Closed-Draft, RFI Manager role, required responders |
| https://v2.support.procore.com/product-manuals/daily-log-ios/tutorials (and the pages under it), …/punch-list-ios/tutorials, …/rfis-ios/tutorials | iOS: quick create icon, log types, calendar with Review Pending, Complete Day / Reopen Day, Quick Capture punch by voice (60 s max, Review [#] Items, Send to Punch), Fix Errors / Next Field, QR location scan, photo markup |

### Procore product pages, App Store and video

| Source | Confirmed |
|---|---|
| https://www.procore.com/project-management/rfis | Real RFI detail screen (desktop and phone), RFI Agent chat (legacy Agent Builder agent) |
| https://www.procore.com/quality-safety/punch-list | Real Project Overview screen with Open Items and Insights |
| https://www.procore.com/project-management | Real phone RFI list, portfolio health table, Scheduling Gantt |
| https://www.procore.com/quality-safety | Real Observations list with mobile Create Observation; Inspections |
| https://apps.apple.com/us/app/procore/id374930542 (iPhone and iPad screenshots) | Daily Log types grid, punch items on a map, Quick Capture by voice, My Open Items, RFI official response, drawings markup, "Offline Sync" and "Dark Mode" called out, iPad layouts |
| YouTube "Procore Explore: Exploring the New Project Home" (Building Better, id InP6Rv31Chs), frame at 1:09 | Company Home projects table: Search, More Filters, Active filter, filter chips, group-by select, Configure, columns, Create Project, Reports, Export |
| YouTube "RFIs in Procore - Your Complete Guide…" (Building Better, id zZzU9VeGrD4, about 5 months old), frames at 6:06, 9:50, 10:49, 13:30, 17:10, 19:03, 22:44, 28:01 | RFI Emails matrix, configurable fieldset, Draft RFI pin on a drawing, create form with Save as Draft / Save as Open, open RFI with empty Responses and "Return to RFI Manager's Court", closed RFI with OFFICIAL RESPONSE tag, Create Revision, tabs |
| YouTube "Procore: Daily Log" (PH University, id AdmHg5d__Ow, about 1 year old), frames at 4:06, 5:39, 10:09, 13:09, 16:09, 20:40 | Daily Log list with inline entry rows, company dropdown, delay types, accuracy acknowledgement, weather snapshot details, "Daily Log Completed" banner, phone Daily Log section list, Project Overview empty states; URL patterns |
| YouTube "Procore: Photos & Punch List Tools" (PH University, id rokbByRunzo), frames at 9:28, 10:20, 13:09, 15:00, 18:39 | New Punch List Item form, punch item Work Required banner and loading skeleton, phone Punch List empty state and list with Ball in Court and status pills |
| YouTube "Complete Buildertrend Tutorial - Project Management" (Income Digs, id yVyec2-JWZs), frames at 3:10, 5:30 | Buildertrend schedule calendar with phase-coloured bars and "+ n more", Gantt with phases, dependencies, today line and bar hover card |

### Buildertrend help centre and App Store

| Source | Confirmed |
|---|---|
| https://buildertrend.com/help-article/job-management/ | New Job (From scratch / Your templates), job fields (Title, Prefix, Type, Contract type, Job group, Status Presale/Open/Warranty/Closed, Contract price, Project managers, Square feet, Permit number, Lot info, Address with required Zip code, projected/actual dates, Schedule color, Work Days, notes for internal and subs, custom fields), Jobs List columns and saved views, restore deleted jobs, Job Price Summary, client invite with Pending/Active status |
| https://buildertrend.com/help-article/daily-logs-overview/ | Daily Log fields (Job, Date, Title, Tags, Attachments with Create New Doc, Notes, Weather from Aeris by job ZIP, Weather Notes, Permissions Internal/Subs/Client/Private, Notify Users, Custom fields), Publish, dashboard with unread comments/files/to-do's/reactions, edit pencil, read receipts and reactions |
| https://buildertrend.com/help-article/daily-logs-on-mobile/ | Bottom tab Daily Logs, + to add, Close Draft vs Save, device-only drafts, no future dates, Share toggle, voice-to-text, Quick Add menu, multi-photo pick, related To-Do's and comments |
| https://buildertrend.com/help-article/schedule-overview/ | Work days, workday exceptions, Calendar / List / Gantt, New Schedule Item, click or drag across days to create, import from template, notes by audience, files with viewing permissions, schedule history, predecessors FS/SS by dragging circles, lag/lead, baseline, online/offline mode, notify + shift reason, print/export, copy to template |
| https://buildertrend.com/help-article/to-dos-overview/ | To-Do fields, checklist with drag handles and per-item assignee, due date linked to schedule item (n days before/after), related items, created from daily log or schedule item; note that Tasks replace To-Do's on 6 May 2026 |
| https://buildertrend.com/help-article/warranty-overview/ | Claim fields, Service Coordinator, Classification, Show client, Follow-up date, service appointments (log completed / schedule), client feedback, builder override |
| https://buildertrend.com/help-article/change-order-overview/ | Change orders article (the slug `change-orders-overview` tried first returns "We can't find this page"); change orders belong to the financial module and are not described here |
| https://buildertrend.com/help-article/tasks-overview/ | Tasks (replaced To-Do's on 6 May 2026): All tasks / My tasks / custom tabs, Punch list tab for accounts created before 11 Nov 2026, inline subtasks, task panel, Link to Schedule, bulk edit, private or shared custom tabs, filters, watchers, comments with @mentions, subs and clients as assignees, tasks in Client Updates |
| https://buildertrend.com/help-article/messaging-overview/ | Buildertrend RFIs under Messaging: + RFI, select job, fields (Title, ID #, Assignee, Viewers, Due Date, Reminder, Related, Question, Attachments), Save then Send, Approve a response or Mark Complete, subs submit RFIs from their portal |
| https://buildertrend.com/help-article/client-updates-overview/, https://buildertrend.com/help-article/client-portal-faqs/, https://buildertrend.com/help-article/navigating-the-client-portal/ | Opened only; not studied in detail (owner asked to limit time on public pages). See section 2.13 and the Unevidenced list |
| https://apps.apple.com/us/app/buildertrend/id504370616 (iPhone and iPad screenshots) | Daily Log Details, To-Do Details with OVERDUE banner and checklist, Home summary, Schedule Gantt, Time Clock, iPad split views |

---
## 2. Screen-by-screen walkthrough

The walkthrough follows the order a firm meets the screens: the list of projects, the project home, the tools menu, then each project tool. For each screen the Procore behaviour comes first and the Buildertrend behaviour second, because the two products split the work differently: Procore treats a project as a container of many separate tools, Buildertrend treats a job as one record with a "Project Management" menu of features.

### 2.1 Company list of projects (Procore "Company Home / Portfolio")

**Purpose and path.** The first screen after sign-in for a company user. It lists every project the user can see. Reached from the company name in the header ("Company Tools > Portfolio" or "Home"). Company-home URL not captured (**unverified**); project pages seen in the videos use `app.procore.com/<id>/project/...` and `us02.procore.com/webclients/host/companies/<company_id>/projects/<project_id>/tools/<tool>`.

**Layout (desktop).**
- Top bar (black, full width, about 56 px): company logo; a two-line "project picker" button showing company name over "Select a Project"; a "Company Tools / Portfolio" dropdown; a star "Favorites" area followed by favourite tools as plain links (Timecard, Bid Board, Cost Catalog, Portfolio, Admin, Directory, Timesheets); at the right an "Apps / Select an App" dropdown, help (?), conversations, notifications bell and avatar initials.
- Page header: gear icon, page title "Home", and at the right an orange **+ Create Project** button, a **Reports** dropdown and an **Export** dropdown. A narrow right rail carries an "Insights" icon.
- Toolbar: a **Search** box with magnifier, a **More Filters** button, a status dropdown defaulting to **Active**, removable filter chips (for example "Program: Building Better Sample Projects ×"), and at the right a **Select a column to group** dropdown and a **Configure** button.
- Body: a dense table. Columns seen: Project Name, Number (sortable, arrow shows sort direction), Stage (coloured pill such as "01 - Open", "002 - Preconstruction", "2 - Opportunity", "003 - Construction", "3 - In Progress", "4 - Support"), State, Start Date and Completion Date (each with a "?" help icon), Project Type, Region, Program, Department, Client, and a pinned **Actions** column with "+ Notes". Each header has a kebab menu. Horizontal scroll bar at the bottom; numbers are links.
- Left filter drawer ("Filters", "Clear All Filters", close ×) opens from More Filters with one field per project attribute: Stage, City, State, Country, Start Date range, Completion Date range, Project Type, Region, Program (chip input), Parent Project, Office, Timezone, Department, County, Warranty Start/End Date ranges, Total Value, Bid Type, Owner Type, Actual Start Date, Projected Finish Date, Use Tax Codes.

![Procore company projects table with stage pills, filters, group-by and Configure](img/projects-01-procore-company-projects-list.png)
*Procore Company Home projects table. Proves the toolbar (Search, More Filters, Active, filter chip, group-by, Configure), the column set with Stage pills, Create Project / Reports / Export, and "+ Notes" actions. Source: YouTube InP6Rv31Chs at 1:09.*

![Procore portfolio health table](img/projects-45-procore-portfolio-health-table.png)
*Marketing composite (mock data). Procore company-level project health table: a health score ring per project (72, 67, 58, 45, coloured green to red), schedule progress bar, and a money column (over/under, negative values in brackets). Source: procore.com/project-management.*

**Interactions.** Typing in Search filters the table. The group-by select groups rows by a chosen column. Configure opens column show/hide (same pattern as the Punch List Configure panel, section 2.8). Clicking a project name or number opens that project's home. "+ Notes" adds a note to the project row (a toast "Your note was successfully added" with a close × appears at the bottom of the screen in the same video, frame 0:53, not saved as a separate screenshot; treat the toast copy as **unverified**).

**States.** Empty and loading states for this table were not visible in any public source (**unverified**).

### 2.2 Buildertrend Jobs menu, Jobs List and job record

**Purpose and path.** Buildertrend keeps a left "Jobs" panel open on every job screen: a blue **New Job** button, a "Jobs" dropdown with a filter-count badge "(1)" and a sort icon, a search box, then one card per job. The selected job card shows a coloured dot, job name, status pill (for example "Open"), client name, address, "Job running total: $38,633…", and three small icons at the right edge (Info, message envelope, client portal house). The list footer reads "All 19 Open Jobs". The top navigation has **Sales**, **Jobs**, **Project Management**, **Files**, **Messaging** and **Financial** menus.

The **Jobs** menu contains: Summary, Job Info, Job Price Summary, Jobs List, Jobs Map, New Job From Scratch, New Job From Template.

![Buildertrend Jobs menu over the job panel](img/projects-46-buildertrend-jobs-menu.png)
*Buildertrend Jobs menu items and the job card with Info icon. Source: buildertrend.com/help-article/job-management.*

**New Job.** Clicking New Job opens a small modal "New Job — How would you like to set up your new Job?" with two large tiles: **From scratch** (plus icon) and **Your templates** (copy icon).

![Buildertrend New Job modal](img/projects-47-buildertrend-new-job-modal.png)
*New Job modal with "From scratch" and "Your templates". Source: job-management help article.*

**Job details form (Job Info).** Tabs across the top: Job details, Clients, Internal users, Subs/vendors, Advanced settings, Accounting, Builder's risk insurance. The Job details tab has sections:
- Job information: **Title*** with a **Prefix** (info icon; the prefix is attached to financial, RFI and warranty numbers, for example "BUR" makes bill numbers "BUR-"), **Type*** with a "Manage" link, **Contract type*** radio (Fixed price: "You will set the contract price for the client"; Open book: price from actual costs plus markup), **Job group** with Add / Edit links, **Status** (Open by default; options Presale, Open, Warranty, Closed), **Contract price** ($ 0.00), **Project managers**, **Square feet**, **Permit number**, **Lot info**.
- Address: Street address, City, State, **Zip code*** (required because it drives daily-log weather and tax), info icon.
- Schedule: Projected start, Actual start, Projected completion, Actual completion, checkbox "Update actual dates based on Schedule", **Schedule color** (named colour such as "Sky"), **Work days*** as removable chips (Monday × Tuesday × …).
- Notes: Notes for internal users, Notes for subs/vendors, collapsible **Custom fields (4)**.

![Buildertrend job info: title, prefix, type, contract type, job group](img/projects-48-buildertrend-job-info-title-type-contract.png)
*Job information block. Source: job-management help article.*

![Buildertrend job info: address, schedule, work days](img/projects-49-buildertrend-job-info-address-schedule-workdays.png)
*Address with required Zip code, projected/actual dates, schedule colour and work-day chips. Source: job-management help article.*

**Jobs List.** A full-width table with customisable columns (Job Color, Job Name, Street Address, City, State, Zip Code, Project Manager, Clients, Client Phone, Client Email, Job Status, Schedule Status and more). A **Manage Saved Views** dialog lets the user pick columns for the current view, save "Your Saved Views" (empty state: "You have no saved views… Add a new saved view") and see "Shared Saved Views" created by other internal users, with a default "Standard View". The Jobs filter panel offers Saved Filters, Groups, and **Job Status** multi-select (Select All, Presale, Open, Warranty, Closed), with **Update Results**, **Reset Filters** and **Save Filter**; the header reads "1 FILTER APPLIED clear". An "Only Show Deleted" filter lists deleted jobs, each with a **Restore** button.

![Buildertrend jobs filter with job status](img/projects-50-buildertrend-jobs-filter-status.png)
*Jobs filter: Job Status options Presale / Open / Warranty / Closed, Update Results, Reset Filters, Save Filter. Source: job-management help article.*

![Buildertrend Manage Saved Views dialog on the Jobs List](img/projects-51-buildertrend-jobs-list-saved-views.png)
*Jobs List with Manage Saved Views: current columns, empty "Your Saved Views", shared views. Source: job-management help article.*

**New job from template.** The "New Job From Template" dialog asks for New Job Name, Job group, Job Type, Projected Start Date, Contract Type, then **Source Template** and a checklist "Items to Import (17)": Schedule Items (39), Document Folders, Include Files, Video Folders, Photo Folders, To-Do (26), Invoices, Selections (47) with Reset Approved Choices / Apply Pending Line Item Updates, Purchase Orders, Bills, Estimate Line Items, Bid Packages; then collapsible Project Managers (1), New Subs/Vendors (3), Workdays (5).

![Buildertrend template import checklist](img/projects-54-buildertrend-job-from-template-import.png)
*Template Import with per-feature checkboxes and counts. Source: job-management help article.*

**Inviting the client.** Saving a client contact with an email address prompts "Send invite to client — Are you ready to invite Mira Smith to view this job?" with **Not now** and **Send invite**. The client card then shows a **Pending** badge with **Resend Invite**; it turns **Active** once the client creates a login.

![Buildertrend send invite prompt](img/projects-52-buildertrend-send-invite-client.png)
*Client invite confirmation. Source: job-management help article.*

![Buildertrend client card Pending with Resend Invite](img/projects-53-buildertrend-client-pending-resend.png)
*Client status Pending with Resend Invite. Source: job-management help article.*

**Closing a job.** Status is changed to Closed in Job details and saved; closed jobs leave the default Jobs menu and are found by filter; setting Open again reopens the job (help article; no screenshot beyond the status filter above).

### 2.3 Project home (Procore "Project Overview", replacing the legacy "Project Home")

**Purpose and path.** The landing page of a single project. Reached by picking a project in the header project picker or clicking a project in the company list. Procore has two versions: the new **Project Overview**, the default for new customers since 21 Apr 2026 and for all customers since 21 Jul 2026, and the legacy **Project Home** (retired, sunset in 2027). Build against Project Overview: its current screens are img/projects-03 and 99 (real) and 02 (marketing composite of the hub cards). A company admin switches between them from an "Introducing Hubs: Your Homepage Has a New Look" banner with **Manage Settings**, which opens two toggles: "Procore Home — Turns Procore Home on or off for your company" and "Project Overview — Turns Project Overview on or off for all projects at once", each with **Learn More**.

![Procore Hubs banner with Manage Settings toggles](img/projects-11-procore-hubs-banner-toggles.png)
*"Introducing Hubs" banner with Procore Home and Project Overview toggles, from the opt-in period before full release on 21 Jul 2026 (whether the toggle still exists is unverified). Source: about-the-project-home-page help article.*

**New Project Overview, layout.**
- Header bar: "Menu" (hamburger) at the far left, PROCORE logo, project picker (company name above project name, with thumbnail), a central **Search or Ask a Question** box with a Procore AI spark icon and "Ctrl K" hint, Apps selector, help, conversations, notifications, avatar, company logo.
- Project banner: project photo thumbnail, project name with an info icon, a **stage pill dropdown** ("COURSE OF CONSTRUCTION ▾"), address as a link with map pin, a weather chip (current 87°F, high/low 91°/64°), "+ Project Links" and link chips (Site Logistic Plans, Latest Drawings, EarthCam Link with external-link icon). At the right an orange **+ Quick Create ▾** split button and a kebab.
- Right rail icons: Ask (AI), Conversations, Kickoff.
- **Open Items** card: subtitle "View all of the open items in this project that require your action."; segmented control **My Open Items | All Open Items**; **Group by: Due Date ▾**; collapsible groups **Overdue (3)**, **Due Today (2)**, **Due Soon (10)**. Each item row: tool icon and tool name (Observation, RFIs, Submittals), bold "#number - title", a red due date with alert icon when overdue, a status pill at the right (READY FOR REVIEW, OPEN, IN PROGRESS) and a grey "View Observation" / "View RFI" / "View Submittal" button.
- **Insights** card: "View actionable insights to help increase productivity and reduce risk." with a widget "Your Project's RFI Response Time", a "Quick Insight" callout comparing the project to the industry, a horizontal bar chart "Average days to complete RFIs" for Project / Company / Industry, "Default days to respond: 7 days", link "Assignees with longest response times", and **Go to Report** / **View All RFIs** buttons. Widgets carry a kebab menu.

![Procore Project Overview with Open Items grouped by due date and an RFI insight](img/projects-03-procore-project-overview-open-items-insights.png)
*Marketing composite (mock data). Project Overview: banner with stage pill, weather and project links; Open Items with My/All toggle and Overdue/Due Today/Due Soon groups; Insights widget. Source: procore.com/quality-safety/punch-list.*

**Hub variant with "My Work" side navigation.** A newer layout shows a dark left navigation titled **My Work** with Edit at the top: Account Home, Overview, Team, Company Documents, Conversations (count badge 9); a **Favorites** group (Change Events, Punch List, Daily Log, Observations, Drawings); a **More Tools** group (Action Plans, Announcements, Commitments, Coordination Issues, Correspondence, Crews, Directory…). The body titled **Project Overview** with gear and filter icons has cards: Project Information (address, "7 Project Links", "6 Team Members"), **Bookmarks** (bookmarked items with Open / Overdue pills and kebab), **My Open Items** with counts (Overdue 120, Due today, Next 7 days, each with a coloured dot and chevron), **Recents** (drawings, RFIs, submittals recently opened), **Conversations** and **Photos**. The phone version shows the user's profile card with a QR code, "Safety ID — Emergency Contacts", and a "My Account" list (Home with badge, Team, Company Documents with NEW tag).

![Procore Project Overview hub with My Work navigation and phone profile](img/projects-02-procore-project-overview-hub-mywork.png)
*Marketing composite (mock data). Project Overview hub: My Work navigation with Favorites and More Tools groups, Bookmarks, My Open Items counts, Recents, Conversations, Photos; phone profile with Safety ID. Source: procore.com/project-management/rfis (bento image).*

**Legacy Project Home (retired 21 Jul 2026, sunset 2027), layout and sections.** Kept for reference; build against Project Overview above. A single scrolling column of collapsible sections with orange rules and a right sidebar (address, weather, links). Sections in order: Project Message (rich text banner, for example "Welcome to the Home page for the Lakefront Expansion Project…"), **Project Team** table (Role, Name, Email, Office, Mobile), **Project Dates** (Name, Date), **Project Overview** bar chart, **My Open Items**, **Recently Changed Items**, **Today's Schedule** (ID, Task Name, Resource, Start, Finish, % Complete bar), **Project Milestones**, **My Dashboards**, **Project Address**, **Project Weather**, **Project Links**.

![Procore legacy Project Home layout](img/projects-04-procore-legacy-project-home-layout.png)
*Legacy Project Home: tables and the coloured bar chart in one column with a right sidebar. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article (simplified figure).*

The **Project Overview** section is a table: tool name as a link (RFIs, Inspections, Observations, Punch List, Meetings), a stacked bar per tool coloured red for **Overdue**, yellow for **Next 7 Days**, green for **> 7 Days** (legend at the top), and **Total Open** count at the right.

![Procore project overview bar chart per tool](img/projects-05-procore-project-overview-bar-chart.png)
*Per-tool open-item bars with Overdue / Next 7 Days / > 7 Days legend and Total Open. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article.*

**My Open Items** (legacy) is a table with Item Type icon and name, Details link ("#3: Clarify OSHA Training Requirements"), Status and Due Date.

![Procore legacy My Open Items table](img/projects-06-procore-my-open-items-table.png)
*My Open Items with item type, details link, status, due date. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article.*

![Procore Open Items card with Group by Due Date](img/projects-09-procore-open-items-card-groupby.png)
*Open Items card: "My open items / All open items", "Group by: Due Date", item rows with Open pill and View button (help-centre figure, item text blurred by Procore). Source: view-my-open-items help article.*

![Procore Project Team section](img/projects-12-procore-project-team-section.png)
*Project Team table (Role, Name, Email, Office, Mobile). **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article.*

![Procore Project Address section](img/projects-13-procore-project-address-section.png)
*Project Address block in the sidebar. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article.*

**Empty state.** Project Links with no links shows the heading "PROJECT LINKS", an orange **+ New** link at the right and the centred text "No links to display."

![Procore Project Links empty state](img/projects-07-procore-project-links-empty.png)
*Empty state "No links to display." with + New. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: about-the-project-home-page help article.*

![Procore Project Overview empty states: no project message and no open items](img/projects-99-procore-project-overview-empty-open-items.png)
*Project Overview for a new project: grey camera placeholder instead of a photo, "Set Stage ▾" in place of a stage pill, weather 45°F with high/low, "+ Project Links". **Project Message** empty state: "Add a Persistent Project Message — Adding a project message is a great way to ensure the team is aware of critical project information or updates." with an orange **Add Message** button. **Open Items** empty state: illustration of an open file box, heading "You Have No Open Items", body "When items are created for each tool in this project, they'll show up here grouped by due date. Once there are open items, you can view and open them here." URL ends /tools/projecthome. Source: YouTube AdmHg5d__Ow at 20:40.*

**Settings.** "Project Home Settings" (Admin) has checkboxes "Show current weather conditions", "Show today's schedule", "Show project milestones", a "Persistent project message" with Title and a rich-text editor, "Public notes (visible to non-admins)" and an **Update** button; a right sidebar links Project Home Settings, Project Dates and Permissions Table.

![Procore Project Home Settings](img/projects-08-procore-project-home-settings.png)
*Project Home Settings: weather / schedule / milestones checkboxes, persistent message editor, Update. **Legacy Project Home** (replaced by Project Overview for all customers on 21 Jul 2026). Source: configure-advanced-settings-project-home help article.*

**Permissions.** Read Only can view; linked items need permission on their own tool (help article).

### 2.4 Project tools menu and global search (Procore)

The header carries a **Project Tools** dropdown showing the current tool (for example "Project Tools / RFIs"), then the search box ("Search Project", Ctrl K), then the **Favorites** star followed by favourite tools as plain links (in the RFI video: Admin, Documents, Drawings, Observations, More ▾). Users add tools to Favorites from the Project Tools menu (help article "Add Favorites to the Project Tools Menu"). The search box searches items across the project's tools.

![Procore header with Project Tools dropdown, search and favourites](img/projects-10-procore-header-project-tools-search.png)
*Header: project picker, Project Tools dropdown, "Search Project" with Ctrl K and ×, Favorites star. Source: search-for-items help article.*

**Quick Create.** The orange **+ Quick Create** button on the project banner (2.3) and the + icon on the phone app open a list of item types to create without first opening the tool (Procore help: "Tap the quick create icon and select Manpower Entry / Punch Item"). The full menu list on web was not visible in a public screenshot (**unverified** beyond the button itself).

### 2.5 Buildertrend "Project Management" menu

For a selected job, the **Project Management** menu lists: Schedule, Daily Logs, To-Do's, Change Orders, Selections, Warranties, Time Clock, Specifications, Client Updates. Each opens a page titled with the job name above the feature name (for example "Burrow - Home Build / Daily Logs").

![Buildertrend Project Management menu](img/projects-55-buildertrend-pm-menu.png)
*Project Management menu items for a job. Source: daily-logs-overview help article.*

### 2.6 Daily report (Procore "Daily Log")

**Purpose.** One record per project per day (optionally per "segment" such as a shift, crew or area) that holds everything that happened on site: weather, people, equipment, deliveries, visitors, delays, notes, photos and more. Each kind of record is a **log section** ("log type"). The day is finally **completed** (locked) and optionally emailed to a default distribution list.

**Path and URL.** Project Tools > Daily Log. URL pattern seen in the browser bar: `…/projects/<project_id>/tools/dailylog/list?date=2025-10-16&sort=-created_at` (the selected date is in the query string).

**Tabs.** **List** (default), **Calendar**, **Change History** (in the 2021 UI Change History was a collapsible section inside List). Section headers also show a summary such as "0 Workers | 0 Total Hours".

**The 20 log sections** (asterisk = on by default for a new project, per the "Daily Log Types" help page): Observed Weather Conditions*, Manpower*, Notes*, Timecards*, Equipment*, Visitors*, Phone Calls*, Inspections*, Deliveries*, Scheduled Work*, Daily Construction Report, Safety Violations*, Plan Revisions, Accidents*, Quantities*, Productivity*, Dumpster*, Waste*, Photos*, Delays. Admins switch sections on or off and drag them into a different order in settings (2.6.6).

#### 2.6.1 List view (one day)

**Layout.**
- Header: gear icon (settings, Admin only), title "Daily Log", tabs List / Calendar / Change History. Header buttons seen in the change-history figure: **Export ▾**, **Reports ▾**, **Email**, **Copy**.
- Left **anchor navigation menu** listing the log sections; clicking one scrolls to it (help article "View a Daily Log in the List View").
- **Sticky toolbar** above the first section: search box, **Add Filter ▾**, a segment selector (when segments exist), and the date control: **<** and **>** arrows around a date field ("Mon Oct 8, 2018 ▾"). The date field opens a popover with a **Single Day | Date Range** toggle, a typed date field with ×, and a month calendar; future dates are greyed. Choosing a date reloads the page for that date.
- Weather snapshot strip at the top: one weather icon per time slot for the day (cloud, partly sunny, sun) taken from the weather service; below it the Observed Weather Conditions section.
- Body: one card per log section with a chevron to collapse/expand and a section title. Each section is a **spreadsheet-like table**: header row with a select-all checkbox and a "?" help icon, column headers (required ones marked with a red asterisk), saved rows, and **an always-present blank entry row at the bottom** for adding a new entry inline (search dropdowns, number steppers with + and −, time pickers split into hour and minute selects, "Add comment" text box, **Attach File(s)** button, and an orange **Create** button at the right end of the row).
- Footer: a checkbox "I, <user name>, acknowledge that the information in this report is accurate." then **Complete** and **Complete & Distribute** (the latter only when a default distribution exists).

![Procore daily log date picker with Single Day and Date Range](img/projects-14-procore-dailylog-date-picker-single-range.png)
*2018 help figure (current styling not captured; the 2021 figure adds a Today button). Date control: < > arrows, "Mon Oct 8, 2018 ▾", Single Day / Date Range toggle, month calendar with today highlighted, future dates greyed. Source: enter-logs-for-a-previous-day help article.*

![Procore daily log list with inline Manpower entry row and company dropdown](img/projects-90-procore-dailylog-list-inline-manpower-company.png)
*List view of one day: Manpower (Company, Workers*, Hours*, Total Hours, Location, Comments, Attachments) with the inline entry row (steppers 11 × 8 = 88), the company search dropdown listing directory companies, Delays, Deliveries (Time*, Delivery From, Tracking Number, Contents, Comments), Visitors (Visitor, Start*, End*, Comments), and the accuracy acknowledgement at the bottom. Source: YouTube AdmHg5d__Ow at 4:06.*

![Procore delay type dropdown](img/projects-91-procore-dailylog-delay-types-dropdown.png)
*Saved Manpower row ("No Company", 11, 8, 88) and saved Delays row ("Safety Event", 8:05 AM to 10:05 AM, Duration 2, comment "fallen pipe - safety standown"); the Delay Type dropdown lists Existing Conditions, Material, Non-Conformance, Owner Directive, Quality, Safety Event, Weather. Source: YouTube AdmHg5d__Ow at 5:39.*

![Procore daily log weather snapshot and Copy Daily Log](img/projects-20-procore-dailylog-weather-snapshot-copy.png)
*Weather snapshot row of icons for the day and the "Copy Daily Log" control at the top right (help-centre wireframe). Source: copy-a-daily-log help article.*

![Procore daily log weather snapshot with hourly conditions, humidity, precipitation and temperature](img/projects-97-procore-dailylog-weather-snapshot-detail.png)
*Real weather snapshot: columns for 6 AM, 9 AM, 12 PM, 3 PM (and later) with icon, condition text (Clear, Partly Cloudy) and temperature; below it tables Humidity (Low, Avg, High, Dew), Precipitation Since (Midnight, 2 Days Ago, 3 Days Ago) and Temperature (Low, Avg, High). The header search shows Procore's AI prompt placeholder ("What was the description of the incident that occurred on…"). Source: YouTube AdmHg5d__Ow at 10:09.*

**Fields per section** (from the help pages; each section also has Comments and Attachments unless noted):

| Section | Fields |
|---|---|
| Observed Weather Conditions | Company, Time Observed, Delay (checkbox; ticking it sends a weather-delay alert by phone call or email to users who enabled alerts), Location, Sky, Temperature, Calamity, Average, Precipitation, Wind, Ground/Sea (Admin permission needed to create) |
| Manpower | Company (directory companies, optionally individual employees), Workers*, Hours* (default hours from settings), Total Hours (read-only = workers × hours), Location (multi-tier, can create new), Trade and Cost Code (off by default, added by fieldset) |
| Timecards | Employee, Classification, Cost Code, Type, Hours; fed by the Timesheets tool when used |
| Equipment | Company, Equipment Name (pick existing, "Search Company Register" and "Add to Project", or "Create Equipment" / "Add to Register" with an equipment photo); remaining fields per help page not captured |
| Visitors | Company, Visitor (pick or type new), Start and End (hour and minute selects), Location |
| Phone Calls | Company, Call From, Call to, Start, End, Location |
| Inspections | Company, Log Date, Start, End, Inspection Type, Inspecting Entity, Inspector Name, Location, Inspection Area |
| Deliveries | Company, Log Date, Time*, Delivery From, Tracking Number, Contents, Location |
| Scheduled Work | Company, Resource (from the Directory), Scheduled Tasks, Location, Workers, Hours, Rate, Created By; pulls live from the uploaded schedule |
| Daily Construction Report | Vendor/company, trade, workers and hours per labour category; **Add Hours** opens a "Workforce Hours" dialog with number fields Women, Veteran, Minority, First-Year Apprentice, Local (City), Local (County) and **Cancel / Add Hours** |
| Safety Violations | Company, Log Date, Time, Subject, Safety Notice, Location, Issued To, Compliance Due |
| Plan Revisions | Company, Plan, Revision, Title, Category, Location |
| Accidents | Company, Log Date, Time, Party Involved, Company Involved, Location |
| Quantities | Company, Log Date, Cost Code, Quantity, Units, Location |
| Productivity | Company, Contract (approved unit/quantity subcontracts or POs), Previously Delivered, Previously Put-In-Place, Quantity Delivered, Quantity Put-In-Place, Location |
| Dumpster | Company, Location, Delivered, Removed |
| Waste | Company, Time, Material, Disposed By, Location, Method of Disposal, Disposal Location |
| Notes | Company, Issue (checkbox to mark a note as an issue for issue reports), Location |
| Photos | Upload dialog (see below) |
| Delays | Delay Type (no required marker in the screenshot; list above, categories configurable), Start Time, End Time, Duration (Hours, computed), Location |

![Procore Workforce Hours dialog for the Daily Construction Report](img/projects-19-procore-dailylog-workforce-hours.png)
*Workforce Hours dialog with labour categories and Cancel / Add Hours. Source: create-daily-construction-report-entries help article.*

**Photos.** The Photos section opens an "Upload Photos" dialog: a dashed drop zone "Attach File(s) / Drag and Drop", **Location** select, **Album** select (defaults to "Photos From Daily Log", clearable), **Trade** select, and **Cancel / Upload** (Upload disabled until a file is added). Photos land in the project Photos tool too.

![Procore Upload Photos dialog](img/projects-18-procore-dailylog-upload-photos-dialog.png)
*Upload Photos: drop zone, Location, Album "Photos From Daily Log", Trade, Cancel / Upload. Source: upload-photos-to-the-daily-log help article.*

**Related items.** Each entry can link "related items" (other Procore records). A checkbox on the row reveals the action; the "Add Related Items" panel has a back arrow and ×, **Item Type** (for example Change Event), **Item Name** (#001), **Date**, a **Notes** box and **Cancel / Add**. A "Related Items" side panel lists them with a trash icon to remove.

![Procore Add Related Items panel](img/projects-17-procore-dailylog-add-related-items.png)
*Add Related Items form only: Item Type, Item Name, Date, Notes, Cancel / Add. Source: add-a-related-item-to-a-daily-log-entry help article.*

![Procore Related Items panel with trash icon](img/projects-104-procore-dailylog-related-items-panel-trash.png)
*Related Items panel listing a linked item with a trash icon to remove it (wireframe). Source: add-a-related-item-to-a-daily-log-entry help article.*

**Interactions.**
- Inline create: fill the blank row and click **Create**; the entry appears as a saved row above.
- Edit: click into a saved row (pencil/edit per row; help "Edit a Daily Log Entry"). Delete one entry or **bulk delete** using row checkboxes.
- **Copy**: copies the previous day's entries into today (Manpower hours and workers can be zeroed on copy by a setting).
- **Missing companies banner**: when yesterday's Manpower or DCR listed companies that today's log does not, a banner lists them and lets the user create pending entries for them.
- **Collaborator entries**: subcontractor users with the "Collaborator Entry Only" permission can add entries to enabled sections; their entries are **Pending** until an Admin approves or rejects them.
- **Email** sends the day's log to chosen people; **Export** produces a PDF; **Reports** lists daily log reports and opens the Reports tool.
- Images with GPS data can be shown on a map view.

#### 2.6.2 Completing and reopening a day

At least one entry other than weather or photos is required, and pending entries must be resolved first. The user ticks the accuracy checkbox and clicks **Complete** (no email) or **Complete & Distribute** (emails a summary to the default distribution). A banner then shows a green check and "Day completed 6/11/2019 by Pat Project Manager" with **Re-Open Day** and **View Day** buttons. Completed days are read-only until reopened.

![Procore day completed banner with Re-Open Day and View Day](img/projects-15-procore-dailylog-day-completed-reopen.png)
*Completion banner with Re-Open Day / View Day. Source: re-open-a-daily-log help article.*

![Procore Daily Log Completed info banner](img/projects-98-procore-dailylog-completed-banner.png)
*Current web banner on a completed day: blue info box "Daily Log Completed — The Daily Log was completed by Corey Coleman on Thu, October 16, 2025." above read-only Manpower rows (5 × 8 = 40) with a Created By column. Source: YouTube AdmHg5d__Ow at 16:09.*

#### 2.6.3 Calendar view

A month grid. Each day cell shows counts by status with coloured dots: "1 Approved", "1 Rejected" (red dot), "1 Pending" (yellow dot), "16 Approved" (grey dot). Highlights: blue = day being viewed, green with check = completed day, yellow = day with pending entries, grey = approved entries; blank cells = no data. A date picker beside the month arrows jumps to any month/year; **Go To Today** returns to today; future dates cannot be opened. Clicking a day opens a **right side panel** summarising that day with its own forward/back arrows, **Complete Day** (opens a confirmation with **Complete Only** and **Complete & Distribute**), **Re-Open Day** and **View Day** (opens the List view on that date). Days with labour hours show a People icon; hovering it shows **Total Hours** broken down by Manpower, Daily Construction Report and Timecards (only sources with hours above 0 are listed; respects the segment filter).

![Procore daily log calendar cells with Approved, Rejected and Pending counts](img/projects-16-procore-dailylog-calendar-pending-approved.png)
*Calendar cells with per-status counts and coloured dots. Source: view-pending-daily-log-entries help article.*

#### 2.6.4 Change History tab

A table of every change to the log: No., Modification Date, User, Description (for example "Added scheduled work log 1 was set", "Complete Day was set", "Last updated work logs at was set"), filterable by date.

![Procore daily log change history](img/projects-21-procore-dailylog-change-history.png)
*2021 help figure: Change History shown as a collapsible section inside List (today it is a tab), under a header with Export, Reports, Email, Copy, Today and the date control. Source: view-daily-log-change-history help article.*

#### 2.6.5 Segments

Admins create **segments** (Settings > General > Project Segments > Create Segment) to keep several daily logs on the same day, for example by area, phase, crew, shift or company. A segment selector appears in the sticky toolbar; calendar Total Hours either aggregate "All Segments" or show one segment (help article "Create and Manage Daily Log Segments").

#### 2.6.6 Daily Log settings (gear icon, Admin)

Tabs **General**, **Log Types**, **Permissions**.
- General: "Show Created By On Log Entries" toggle (adds a Created By column); "Show 'Missing Companies' Banner for Manpower and Daily Construction Report" toggle; **Default Distribution** (users emailed on Complete & Distribute; collaborator-only users not eligible); **Project Segments** with Create Segment.
- Log Types: a list of every section with an on/off toggle, a drag handle to reorder (the List view follows this order) and a **Configure** button for sections with options: Collaborator Entry toggle (per section); Delays: enable/disable delay categories, create new ones; Manpower: Default hours, "Set Manpower Logs Hours to Zero on Copy", "Include Employees in 'Company' Dropdown", Manpower categories (name, colour, linked companies, trash icon); Observed Weather: "Hide Weather Data" in PDF exports.
- Permissions: table of users with None / Read Only / Standard / Admin radio buttons; rows managed by a permission template are greyed.
- Company-level fieldsets can make individual fields required, optional or hidden.

**Permissions summary.** Read Only: view and search. Standard: add and edit entries. Admin: settings, copy, complete, reopen, approve. Collaborator Entry Only: add own pending entries; sees only own (or own company's) entries; cannot see the Calendar.

### 2.7 Daily report (Buildertrend "Daily Logs")

Buildertrend's daily log is simpler and more social than Procore's: **one free-text log per entry** (not per section), with photos, weather, tags, sharing to client/subs, comments, reactions and "seen by".

**Path.** Select a job > Project Management > Daily Logs. Page title: job name above "Daily Logs". Header buttons: **…** (more), **Filter**, blue **+ Daily Log**.

**Daily Logs dashboard (list).** A feed of cards, newest first. Each card: bold "Mon, Jan 9 | Framing ongoing" (date | title), author chip with initials (Jeremy Yates), visibility chips **Client**, **Subs/vendors**, **Internal**, a kebab, the weather for that day (sun icon, 49°F↑ 33°F↓), a photo mosaic (one large and four small, "View all (n)" on the last tile), a footer row with heart reactions count (9), comments count with blue unread dot (3), attachments count (3), tag pills (Inspection, Materials, Delivery), **Seen by** with avatar initials and "+4", then the notes truncated with a fade and a **Read more** link.

![Buildertrend Daily Logs feed card](img/projects-56-buildertrend-daily-logs-list.png)
*Daily Logs feed card with visibility chips, weather, photo mosaic, reactions, comment and attachment counts, tags, Seen by, Read more. Source: daily-logs-overview help article.*

**Create form ("Daily Log" modal).** Title bar: job name above "Daily Log", × to close. Left column cards: **Daily Log Information** (Job dropdown, **Date*** (date picker; cannot be future), Title, Tags with Add / Edit links), collapsible **Custom fields (1)**, **Permissions** with a "Share" column of checkboxes for Internal Users, Subs/Vendors, Client and Private (each with an icon), **Notify Users** (info icon; multi-select). Right column: **Attachments** (**Add**, **Create New Doc** for Word/Excel), **Notes** (large text area; the example uses headings Progress / Issues / Subs on Site), **Weather** with "Include Weather Conditions" checkbox showing condition (Sunny), high/low (58°F / 38°F), date and time, Wind, Humidity, Total Precip, and an "Include Weather Notes" checkbox. Footer: info icon and blue **Publish**. When editing, the footer shows **Delete** and **Save**.

![Buildertrend Daily Log create form](img/projects-57-buildertrend-daily-log-form.png)
*Daily Log form: information, custom fields, Share permissions, Notify Users, Attachments, Notes, Weather with include toggles, Publish. Source: daily-logs-overview help article.*

**Daily log detail page.** Breadcrumb "00 | Custom Home | Burrus +", title "Feb 18, 2025 | Framing Completion & Window Installation", "← Back to Daily Logs". Header icons: **…**, link (copy link), **pencil (edit)**, info. Left: visibility chips, media grid (a video tile with duration 00:00:21 and photos, "View all (10)"), comment icon, tag pills with "+2", notes, **Comments** box with a rich-text toolbar (bold, italic, underline, strike, mention, link, image, emoji, more, clear) and a send arrow. Right: weather block (icon, 0°F / −7°F, Wind, Humidity, Total precipitation) with info icon and the **weather notes** text ("Extremely cold conditions slowed progress slightly…"), **Documents** as file tiles (Word Doc, Excel Doc, Floor Plan.pdf, each with visibility icons) and "View All (4)", and **To-Do's** with **+ Add** grouped as **Action items** (red bar), **Upcoming** (blue) and **Completed** (green), each to-do showing title, date and assignee initials with a chevron.

![Buildertrend daily log detail with weather notes, documents and grouped To-Do's](img/projects-58-buildertrend-daily-log-detail.png)
*Daily log detail: media, tags, notes, comments editor, weather notes, documents, to-do's grouped by Action items / Upcoming / Completed with + Add. Source: daily-logs-overview help article.*

![Buildertrend daily log reactions and Seen by](img/projects-59-buildertrend-daily-log-reactions-seen-by.png)
*Reaction and comment counts and "Seen by" avatars highlighted under the photos. Source: daily-logs-overview help article.*

**Rules.** Weather comes from Aeris Weather using the job's ZIP code. Private restricts the log to its internal creator. Notify Users emails chosen internal users and subs when the log is created or updated. Read receipts show who has viewed it; reactions let viewers acknowledge without writing.

### 2.8 Snag list (Procore "Punch List")

**Purpose.** A list of defects or unfinished work found during walk-throughs, each assigned to the responsible company/person, tracked through a fixed workflow until the person who raised it accepts the fix and closes it.

**Path and URL.** Project Tools > Punch List. URLs seen: list `…/tools/punchlist`, create `…/tools/punchlist/create`, item `…/tools/punchlist/details/<item_id>`.

#### 2.8.1 Roles, statuses and the workflow

Three roles on every item: **Punch Item Manager** (oversees the item; defaults to the project's default manager, else the creator), **Assignee(s)** (one or more people who must do the work; each has their own response), and **Final Approver** (the only non-admin who can close; defaults to the creator). Admins can act at any step. Defaulting to the creator applies only when the creator has Admin permission; a Standard creator must pick a manager.

Item **statuses**: Draft, Initiated, In Dispute, Work Required, Work Not Accepted, Ready for Review, Ready to Close, Not Accepted, Closed. Per-assignee **responses**: Work Required, Ready for Review, Work Not Accepted, Resolved.

Rules (from the workflow FAQ): an item created by someone who is not its manager starts in **Draft** until sent to the manager; an item created by its manager starts **Initiated**; the manager can **dispute** it (In Dispute) or **send to assignees** (Work Required); the item stays Work Required while any assignee is Work Required; when all assignees mark **Ready for Review** the item becomes Ready for Review; the manager marks each assignee **Resolved** or **Work Not Accepted**; when all are Resolved the item is **Ready to Close**; the Final Approver closes it or marks it **Not Accepted**. The creator can close from Draft or In Dispute. An item is **overdue** while Work Required or Work Not Accepted past its due date, until all assignees are Ready for Review. Overdue items show in red in the list; assignees get a daily overdue email for up to 45 days after the first notification.

![Procore punch list workflow diagram](img/projects-25-procore-punch-workflow-diagram.png)
*Procore's own diagram of the punch item lifecycle across creator, manager, assignee and final approver. Source: faq-what-is-the-punch-list-work-flow.*

#### 2.8.2 List view

**Layout (modernised list).** Page title "Punch List" with gear; tabs **My Items** and **All Items** (default shows open items needing attention) and **Recycle Bin**; header **+ Create** button. Toolbar: **Views** (opens a Saved Views panel), **Search** (searches Number, Title, Reference, Description, Type, Assignee Company, Assignee Name, Location), **Filters** (opens a filter panel), **Configure** gear (row height Small / Medium / Large, toggles to show or hide each column). Applied filters show as removable pills above the table; **Clear All Filters** resets. Yellow banners above the list for **Unsent Draft Items** / **Unsent Initiated Items** with **Send All Items** and **Send Only My Items**. A **dashboard** above or beside the table shows four charts that follow the current tab, view and filters: Status distribution, Items by Company (Open / Closed / Overdue), Average Response Time (days from Work Required to Ready for Review) and Total Overdue; clicking a chart element filters the data; hovering shows values. Pagination with page numbers, arrows and a page-size choice at the bottom.

**Columns available:** #, Assets, Assignee Name, Assignee Company, Assignee Response, Ball in Court, Closed By, Creator, Date Notified, Date Resolved, Due Date, Date Closed, Date Created, Final Approver, Location, Priority, Private, Punch Item Manager, Reference, Status, Title, Trade, Type.

**Filters available:** Assets, Assignee, Assignee Company, Assignee Response, Ball In Court, Closed By, Creator, Date Created, Date Closed, Date Notified, Due Date, Final Approver, Location (multi-tier), Priority, Punch Item Manager, Status, Trade, Type. Filters persist until reset; search runs inside the filtered result.

**Sorting.** Click a sortable header to sort; **Shift-click** a second header for multi-level sort, shown by small numbers 1, 2 next to the arrows. Assignee Company, Assignee Name and Ball in Court cannot be sorted.

**Saved views.** Views panel groups **Company Views**, **Project Views**, **Personal Views** (expandable), each view selectable, with a link icon (copy shareable link) and a kebab (Edit / Delete). **Create** asks for Name, Description and View Level (Personal / Project / Company). Personal needs Read Only; Project needs tool Admin; Company needs company Admin. The same Saved Views + Table Settings pattern appears on the RFIs list (screenshot in 2.10).

**Bulk actions.** Row checkboxes and a header checkbox (all on the page) reveal an action bar: **Edit** (Title, Type, Priority, Trade, Add an Assignee or "Clear all Assignees", Due Date, Punch Manager, Final Approver, Location, Reference, Assets; Apply), **Delete** (confirmation; moves to Recycle Bin), **Close**, **Reopen** (on closed items). Recycle Bin has **Retrieve**. Options the user lacks permission for are disabled.

The help centre's list figures are wireframes; the real list is shown here through the phone screens (2.8.6) and the item screens below. A desktop screenshot of the modernised list was not available publicly (**unverified** visual layout of the dashboard placement).

#### 2.8.3 Create item ("New Punch List Item")

Full page with breadcrumb "Punch List > New Punch List Item", card **General Information**:
- Category (if configured) then **Template** (picking a template fills Trade, Punch Manager, Assignee, Final Approver).
- **Title***, **Number*** (auto-suggested; duplicates allowed).
- **Punch Item Manager*** (defaults to the configured default or creator).
- **Assignee(s)** multi-select with search; the dropdown lists **Distribution Groups** first, then people.
- **Due Date** (pre-filled from the "Punch Item Response Will Be Due" days setting, respects working days; date field with ×).
- **Distribution List** ("Select a Person"), **Final Approver*** (chip).
- **Location** (multi-tier; can add new; can place on a drawing), **Type** (admin-defined list), **Priority** (Low / Medium / High; Low shown by default), **Trade**, **Reference** (free text, searchable), **Schedule Impact** and **Cost Impact** (Yes, Yes (Unknown), No, TBD, N/A), **Cost Code**, **Private** checkbox, **Description*** (rich-text toolbar), **Assets**, **Attachments** (drop zone "Attach Files or Drag & Drop", or from Documents).
- Footer: "* Required fields", **Cancel**, **Save**, **Save and Create New**.

After saving, notifications are not sent until the user clicks **Send** (single item banner) or **Send All Items** (list banner); "Date Notified" then records the date.

![Procore New Punch List Item form, upper part](img/projects-95-procore-punch-new-item-form-assignee-groups.png)
*New Punch List Item (the help centre now labels the field "Punch Manager"): Title*, Number*, Punch Item Manager*, Assignee(s) dropdown with search and "Distribution Groups", Due Date pre-filled, Distribution List; URL ends /tools/punchlist/create. Source: YouTube rokbByRunzo at 9:28.*

![Procore New Punch List Item form, lower part](img/projects-96-procore-punch-new-item-form-lower.png)
*Lower part: Assignee(s) chip, Due Date, Final Approver*, Distribution List chip, Priority (Low), Reference, Schedule Impact, Cost Impact, Private, Description* with rich-text toolbar, Attachments drop zone. Source: YouTube rokbByRunzo at 10:20 (small text).*

#### 2.8.4 Item page

Breadcrumb "Punch List > Punch List Item #3: Finish Plates". A full-width **status banner** under the breadcrumb tells the user what is happening and what they must do, for example blue "Work Required — This item was sent to its assignees. Awaiting responses from: Anthony Tran." When the ball is in the viewer's court the banner is **yellow** with response buttons that depend on the viewer's role (help "Respond to a Punch List Item"), then **Submit**. Title "Punch List Item #3", tabs **General**, **Related Items (0)**, **Emails**, **Change History**. Right side: **Activity Feed** for comments with text and **Add Attachment**. Top right **Close** button (Final Approver at Ready to Close, manager or admin at any time). While loading, the page shows grey **skeleton blocks** in the card positions.

![Procore punch item loading skeleton with Work Required banner](img/projects-94-procore-punch-item-loading-work-required-banner.png)
*Punch item page while loading: blue "Work Required … Awaiting responses from: Anthony Tran." banner, tabs General / Related Items (0) / Emails / Change History, skeleton placeholders. URL /tools/punchlist/details/<id>. Source: YouTube rokbByRunzo at 13:09.*

The Change History tab lists each change (action, from, to, user, date), with prev/next arrows to step between items (help-centre wireframe "view change history of a single punch list item").

#### 2.8.5 Settings (gear, Admin)

- Punch List Settings: Standard users who can act as Punch Item Manager; **Default Punch Item Manager**; **Default Final Approver**; **Default Distribution**; **Punch List Items Private By Default**; **Punch Item Response Will Be Due** (days). Precedence: template defaults > tool defaults > creator (Admin creator).
- Emails: "Enable overdue emails for assignees" checkbox and a table **Configure emails by role** with an **Action** column. Actions (rows) seen: Item Created, Item Initiated, Item Disputed by Punch Item Manager, Item sent to Assignees (Work Required), Assignee is Ready for Review, Item is Ready for Review, Assignee is Work Not Accepted, Assignee is Resolved, Item is Ready to Close, Item Not Accepted by Final Approver, Item is Closed, Comment added, Due Date Changed. Role columns: Creator, Punch Item Manager, Assignee, Final Approver, Distribution Group. A **Reset to Default** button restores the default ticks. Dimmed (greyed, pre-ticked) checkboxes cannot be changed; a small black "?" icon marks some assignee emails (Item is Closed, Comment added, Due Date Changed); "* required field" note and **Update** button at the bottom.
- **Punch Types**: type name + **+Add** (types cannot be created on the fly when creating an item).
- **Punch List Templates** sub-tab: rows with Template Name, Default Trade, Default Punch Item Manager, Default Assignee, Default Final Approver, Active checkbox; company templates show a key icon; **Create Category** in the right panel.
- **Permissions Table**: None / Read Only / Standard / Admin per user.

![Procore punch list email settings matrix](img/projects-31-procore-punch-email-settings-matrix.png)
*Punch email settings: "Enable overdue emails for assignees" and "Configure emails by role" table (Action rows × role columns, greyed fixed checkboxes). Source: configure-advanced-settings-punch-list help article.*

#### 2.8.6 Punch List on the phone (Procore iOS)

- List screen: title "Punch List", back arrow, **Search**, **Filter** button, tabs **Ball in Court** and **All**, orange square **+** FAB bottom right, tab bar at the bottom (Tools, Drawings, Camera, Conversations). Empty state: centred bold "No Punch Items".
- Rows: "4: Test", "Ball in Court: Anthony Tran", "Due Date: Oct 29, 2025", a status pill (red "Work Required", yellow "Ready to Close"), a check mark at the right showing the item is downloaded for offline use. A **Download Attachments — 3 Punch Items** row with a cloud-download icon at the top downloads all items for offline use; per-item download icons exist too.
- Filter screen lists filter groups with **Reset All Filters** at the bottom (wireframe).
- A yellow warning row with a **Review** button appears for items that need review before sending; "Send 4" sends selected items to assignees (wireframes).
- Create: the + offers **Manual Input** (pick a template or "Create Punch Without a Template") or **Quick Capture** (voice).
- **Quick Capture**: optional Location, Drawing and defaults (Assignees, Type, Manager, Final Approver) first; tap record and speak (max 60 s per item, flashlight toggle on supported devices); repeat; **Review [#] Items**; each becomes a draft where the title is filled with the first words, description with the whole transcript, trade with any trade name spoken; **Send to Punch** creates it.
- Map: items can be shown as numbered pins on a site map; tapping a cluster opens "8 items here" with cards showing title, Ball in Court, Due Date and status pill (Initiated, Ready to Close).
- Forms validate with **Fix Errors** (jumps to the first empty required field) and **Next Field / Previous Field**.

![Procore iOS punch list empty state](img/projects-92-procore-ios-punch-empty-no-items.png)
*Phone Punch List with Ball in Court / All tabs, Search, Filter, + FAB and the empty state "No Punch Items". Source: YouTube rokbByRunzo at 15:00.*

![Procore iOS punch list rows with Ball in Court and status pills](img/projects-93-procore-ios-punch-list-all-bic-status.png)
*All tab: Download Attachments row, items with Ball in Court, Due Date, Work Required / Ready to Close pills, offline check marks. Source: YouTube rokbByRunzo at 18:39.*

![Procore iOS quick capture punch by voice](img/projects-27-procore-ios-appstore-punch-quick-capture-voice.png)
*Marketing composite (mock data). Quick Capture: "Create punch items faster with your voice", spoken description becomes text ("Cleanout access is blocked by the new framing. Assign to Delta Plumbing."), microphone button. Source: Procore App Store listing.*

![Procore iOS punch items on a map](img/projects-26-procore-ios-appstore-punch-map.png)
*Marketing composite (mock data). Map with "Tool: Punch List" selector, numbered pins and a sheet "8 items here" listing items with Ball in Court, Due Date and status. Source: Procore App Store listing.*

![Procore iOS punch review banner](img/projects-29-procore-ios-punch-review-banner.png)
*Punch list with a yellow warning row and Review button (wireframe). Source: notify-assignees-of-punch-items-ios help article.*

![Procore iOS punch filters with Reset All Filters](img/projects-30-procore-ios-punch-filters-reset.png)
*Filter screen with Reset All Filters (wireframe). Source: search-and-filter-the-punch-list-ios help article.*

![Procore iOS drawings markup](img/projects-32-procore-ios-appstore-drawings-markup.png)
*Drawing viewer with markup tools, linked item pins and handwritten notes; punch items and RFIs can be pinned on drawings. Source: Procore App Store listing.*

### 2.9 Snag list in Buildertrend: Tasks with a Punch list tab (and Warranty after handover)

**Current feature: Tasks.** On 6 May 2026 Buildertrend replaced To-Do's with **Tasks** for every account. Accounts created before 11 November 2026 keep a ready-made **Punch list** tab; newer accounts build the same view as a custom tab. So Buildertrend does have a punch list, as a filtered view of Tasks rather than a separate tool.

**Path.** Project Management > Tasks (the menu showed "Tasks — New" during rollout). Page title: job name above "Tasks" with a "Saved" indicator (inline edits save without a Save button). A blue split **+ Task ▾** (the arrow offers Import from template and Import from file). An "Introducing Tasks" banner has **Leave feedback** and **How it works**.

**Tabs.** **All tasks**, **My tasks**, **Punch list**, plus **custom tabs** (the + adds one). A custom tab's menu has Rename, Duplicate, Share, Set as default and Remove; sharing asks "Share this tab? This tab will be shared with all internal users in your account." with Cancel / Share. Filters, columns, column order and sort are saved per tab.

**Punch list tab.** A table with columns **Task**, **Due date**, **Assignees** (avatar and name, or an empty assignee icon), **Tags**, and a **+** to add columns (Created By, Created, Updated By, Updated, New custom field). Rows are punch items written as short defect descriptions ("Touch-up paint needed on living room south wall—visible roller mark…", "Cabinet door misaligned on kitchen island…"), each with a round complete check at the left. The tab is the filter "Task type includes Punch list"; the filter list offers Task title, Assignee, Due date, Status, Task type, Tag and Modified on.

![Buildertrend Tasks Punch list tab](img/projects-105-buildertrend-tasks-punch-list-tab.png)
*Tasks page with All tasks / My tasks / Punch list tabs, Introducing Tasks banner, punch items with due dates and assignees, and the add-column menu. Source: tasks-overview help article.*

![Buildertrend Tasks filter for punch list](img/projects-106-buildertrend-tasks-filter-task-type-punch.png)
*Punch list tab filter "Task type includes Punch list" and the filter field list. Source: tasks-overview help article.*

**Inline editing and subtasks.** Typing in "Add task…" at the bottom creates a task; assignee, due date and subtasks are set inline. A **+** on a row adds a subtask ("Add subtask…"); subtasks show indented with their own due date and assignee. Admins can require all subtasks done before the parent can be completed (Company Settings > Tasks).

![Buildertrend Tasks inline subtasks](img/projects-107-buildertrend-tasks-subtasks-inline.png)
*Inline subtask under a task; Due date and Assignees columns. Source: tasks-overview help article.*

**Task panel.** The row arrow opens a right panel: header icons (…, history, notifications, comments), blue **Mark complete ▾**, close ×; job link, title, "Created by … at Nov 12, 2026, 3:11 PM"; **Assignees** chips; **Choose date | Link to Schedule**; Due date; **Tags** (Add / Edit); **Description**; **Fields** (Priority None / Low / Medium / High / Highest, Approval Initials, Date Created and other custom fields); **Subtasks**; **Attachments** (Add, Create new doc, camera icon).

![Buildertrend task panel with priority options](img/projects-108-buildertrend-tasks-panel-priority.png)
*Task panel with Mark complete, Choose date / Link to Schedule, tags, description, Priority options, subtasks and attachments. Source: tasks-overview help article.*

**Due date linked to the schedule.** "Link to Schedule" shows a **Schedule item** picker (Add / Edit), **Due** "n Days" with **Before / After**, and the computed date (2 days before "Permits" = Mar 6, 2026). A linked task appears inside the schedule item.

![Buildertrend task linked to a schedule item](img/projects-109-buildertrend-tasks-link-to-schedule.png)
*Link to Schedule: schedule item Permits, 2 Days Before, computed due date. Source: tasks-overview help article.*

**Bulk actions.** Ticking rows shows a dark action bar (edit, copy, delete, Mark complete); edit opens "Edit 3 Tasks" for Assignees, Due Date, Priority, Tags or Task Type. Copy opens "Copy Tasks — Select a destination job or template". Tasks can also be imported from CSV.

![Buildertrend bulk edit of tasks](img/projects-110-buildertrend-tasks-bulk-edit.png)
*Three tasks selected, action bar, "Edit 3 Tasks" with field list. Source: tasks-overview help article.*

![Buildertrend custom tab menu](img/projects-111-buildertrend-tasks-custom-tab-menu.png)
*Custom tab menu: Rename, Duplicate, Share, Set as default, Remove. Source: tasks-overview help article.*

**Collaboration.** Comments panel with **Internal**, **Clients** and **Subs/vendors** tabs, rich-text box and @mentions; a **Watch** control adds watchers (assignees, commenters and @mentioned users become watchers automatically). Subs and clients can be assigned tasks and mark them complete; tasks can be included in Client Updates; a task can be created from a daily log.

![Buildertrend task comments with mention](img/projects-112-buildertrend-tasks-comments-mention.png)
*Task comments with Internal / Clients / Subs/vendors tabs and an @mention. Source: tasks-overview help article.*

![Buildertrend watch task](img/projects-113-buildertrend-tasks-watch.png)
*"Watch task" popover with the watchers list. Source: tasks-overview help article.*

**Legacy To-Do screens (retired 6 May 2026).** Kept only for history: the To-Do checklist became Tasks subtasks; the schedule-linked due date survives in Tasks.

![Buildertrend To-Do form (legacy)](img/projects-65-buildertrend-todo-form.png)
*Legacy To-Do form. Source: to-dos-overview help article.*

![Buildertrend To-Do due date linked to schedule (legacy)](img/projects-66-buildertrend-todo-due-linked-schedule.png)
*Legacy To-Do: schedule item "Permits", 1 Day Before. Source: to-dos-overview help article.*

![Buildertrend To-Do checklist (legacy)](img/projects-67-buildertrend-todo-checklist.png)
*Legacy To-Do checklist with drag handles, Complete All, Remove Checklist. Source: to-dos-overview help article.*

![Buildertrend iOS To-Do details (legacy)](img/projects-79-buildertrend-ios-appstore-todo-details.png)
*Legacy phone To-Do Details with OVERDUE box and Mark Complete (App Store marketing image). Source: Buildertrend App Store listing.*

![Buildertrend iPad To-Do's split view (legacy)](img/projects-81-buildertrend-ipad-todos-split.png)
*Legacy iPad To-Do's with 2022 data. Source: Buildertrend App Store listing (iPad).*

**Warranty (after handover).** Project Management > Warranties > **+ Claim**. Claim form sections: Information (**Claim #** auto-assign or custom, **Title***, **Category** with Add / Edit, **Priority** (Low default), **Problem Description**, **Internal Comments**); Assigned Information (**Service Coordinator**, **Show client?** checkbox, **Classification*** (coverage type), **Orig. Item/User**, **Added Cost** ($ 0.00), **Follow-Up Date**); Attachments (Add, Create new doc); split **Save**. After saving, a **Service Appointments** card shows the empty state "No service appointments have been scheduled" with **Log Completed Service** and **Schedule Service Appointment**. The "Warranty Service" form has Assigned to* (sub), "Sub/Vendor Schedule Appointment (Sub/Vendor Will Be Notified)", Service on*, Start/End Time, Notes to Sub/Vendor, Internal Appointment Notes, Attachments, Appointment Status checkboxes "Submit this appointment to Sub/Vendor for acceptance?" and "…to CLIENT for acceptance?", and Final Work Approval (Builder Override, Client Feedback "Not Submitted", Appointment Notes). Clients can submit claims from their portal; subs see assigned claims in theirs.

![Buildertrend warranty claim form](img/projects-75-buildertrend-warranty-claim-form.png)
*Warranty claim Information section with required Title. Source: warranty-overview help article.*

![Buildertrend warranty service appointment form](img/projects-76-buildertrend-warranty-service-appointment.png)
*Warranty Service appointment with sub/vendor and client acceptance and final work approval. Source: warranty-overview help article.*

![Buildertrend warranty service appointments empty state](img/projects-77-buildertrend-warranty-service-empty.png)
*Empty state "No service appointments have been scheduled" with Log Completed Service / Schedule Service Appointment. Source: warranty-overview help article.*

### 2.10 Requests for information (Procore "RFIs")

**Purpose.** A formal, numbered question from the site or a subcontractor to the designer (architect, engineer, consultant), with a due date, a named person whose turn it is to act ("Ball In Court"), threaded responses, one or more responses marked **Official**, and a closed record that can spawn a change event.

**Path and URL.** Project Tools > RFIs. Tabs **Items** and **Recycle Bin**. Header: gear, title "RFIs", subtitle "Easily create, edit, distribute, and manage RFIs here to keep your projects and team on track.", buttons **Export ▾**, **Reports ▾**, orange **Create**. Right rail: Kickoff, Insights.

#### 2.10.1 Roles and statuses

- **RFI Manager**: gatekeeper between the creator and the design team; reviews drafts, opens them, assigns them, picks the official response, closes. Must be a tool Admin or a user with the "Act as RFI Manager" granular permission. A project default RFI Manager pre-fills new RFIs.
- **Assignees**: people asked to respond; an Admin can tick each assignee as a **required responder** (a setting can make all responses required by default). Assignees can **add assignees** (they share the Ball In Court) or **Forward for Review** to one person at a time (that person gets the Ball In Court until they reply, then it returns).
- **Distribution List**: people kept informed by email.
- **Creator / Received From / Responsible Contractor** fields record origin.
- Statuses: **Draft**, **Open**, **Closed**, **Closed-Draft** (a draft closed without opening; reopening returns it to Draft) and **Closed – Revised** (an RFI superseded by a newer revision). Revisions are on by default for projects created after 23 Sep 2025. Visibility differs by status and the **Private** flag (help "What user roles can view which types of RFIs?": creators, RFI managers and tool admins see all; assignees and distribution members see open RFIs and closed RFIs that were once open; private RFIs need role membership or a "same company" granular permission).
- **Ball In Court** moves: creator (Standard) clicks **Send for Review** → RFI Manager; manager opens → assignees; after all required responses → RFI Manager. Manual buttons **Return to Assignee's Court** and **Return to RFI Manager's Court**. Overdue RFIs can trigger reminder emails to whoever holds the ball.

#### 2.10.2 List view

Toolbar: **Views** (toggles a left **Saved Views** panel with "?" help, **+ Create**, "All RFIs", collapsible **Company Views** / **Project Views** / **Personal Views**, each view with a copy-link icon and kebab), **Search** (Number, Subject, Question, Response), **All Filters**, and at the right **Configure** (opens a right **Table Settings** panel: "Configure Columns" with **Show All** and a toggle per column: Number, Revision, Subject, Status, Responsible Contractor, Received From, Ball In Court, Date Initiated, RFI Manager, Assignees, Due Date, Closed Date, Location, Schedule Impact, Cost Impact…). A default filter pill **Current Revisions ×▾** hides superseded revisions. Columns are resizable by dragging and sortable by clicking (custom fields sort by type). Each row: checkbox, **Edit** and **View** buttons, Number (red when overdue), Revision, Subject (link), Status pill (Open blue, Closed green), Responsible Contractor, Date Initiated, RFI Manager, Assignees (red when overdue), a document icon (PDF). Footer: "1 of 1", Page, arrows. Filters persist between sessions until **Clear All**.

![Procore RFIs list, Items tab](img/projects-88-procore-rfi-list-items-tab.png)
*RFIs list: Export / Reports / Create, Items / Recycle Bin tabs, Views, Search, All Filters, Configure, "Current Revisions" pill, row Edit / View, overdue values in red, Open pill. Source: YouTube zZzU9VeGrD4 at 10:49.*

![Procore RFIs saved views panel and table settings](img/projects-89-procore-rfi-saved-views-table-settings.png)
*Saved Views panel (All RFIs, Company Views > "Simplified RFI List", Project Views, Personal Views, + Create) and Table Settings with column toggles and Show All; Closed pill green. Source: YouTube zZzU9VeGrD4 at 28:01.*

**Bulk edit**: select rows and edit shared fields (Admin). **Reports**: "Create Custom Report" and canned reports open the Reports tool; custom RFI reports can be shared and have a distribution history. **Export**: CSV or PDF of the list; a single RFI exports to PDF with responses.

#### 2.10.3 Create RFI

The create page has sections **Request** (Subject, **Question** rich text, attachments; the AI "Draft an RFI" can fill it), **Responses** (empty state while drafting: "There Are No Responses to Display Right Now — Once your team creates responses, you can view them here." with **Add Response**), **General Information** and **Links**.

General Information fields in a four-column grid: **Number*** (auto-incremented; prefix by project stage possible; duplicates not allowed), **Due Date*** (pre-filled from "Days to Answer RFI Questions", respects working days), **RFI Manager*** (pre-filled default), **Status** (read-only pill, Draft), **Received From** (person, with company), **Assignees*** (chips; tick = required responder), **Distribution List*** (chips), **Ball In Court** (read-only), **Responsible Contractor**, **Specification** (spec section, for example "09 51 23 - Acoustical Tile Ceilings"), **Location** (multi-tier "1975 - Training Academy > 5&6 - Building 5 & 6"), **Created By** (read-only), **Drawing Number**, **Sub Job**, **Cost Code**, **Date Initiated** (read-only), **Schedule Impact** and **Cost Impact** (Select…; values Yes, Yes (Unknown), No, TBD, N/A; shown with * in the screenshot because that company's fieldset made them required), **Reference**, **Private** checkbox, then **Project Stage** and custom fields. **Links > Drawings** shows linked drawing numbers (A1.2) as links. Footer: "* required fields", **Cancel**, **Save as Draft**, orange **Save as Open**. (The help article names the buttons "Create a Draft" / "Create as Open"; Standard users without the manager permission see only **Send for Review**.) Required fields to save as Open: Number, Subject, Assignees, Due Date, Question. Fields can be made required, optional or hidden through a company **configurable fieldset**.

![Procore create RFI general information](img/projects-82-procore-rfi-create-general-information.png)
*Create RFI: empty Responses state, General Information grid with required markers, Draft status, Ball In Court, Links > Drawings, Cancel / Save as Draft / Save as Open. Source: YouTube zZzU9VeGrD4 at 17:10.*

![Procore RFI configurable fieldset](img/projects-86-procore-rfi-configurable-fieldset.png)
*Company Admin > RFI Fieldsets > "Building Better - Default": per-field visibility toggle and Required checkbox (Due Date, Location, Private, Project Stage, Received From, Reference, Responsible Contractor, RFI #, RFI Manager, Schedule Impact…), "You have used 0 of 10 custom fields", Create Section, Cancel / Save Changes. Source: YouTube zZzU9VeGrD4 at 9:50.*

**Create from a drawing.** In the drawing viewer the user draws a markup area and links it to a new RFI; the pin shows a red "Draft RFI" label on the sheet; once responses are official they appear at the top of the markup details.

![Procore Draft RFI pin on a drawing](img/projects-87-procore-drawing-draft-rfi-pin.png)
*Drawing viewer with a markup cloud and a red "Draft RFI" tag linking the area to an RFI; markup toolbar on the left. Source: YouTube zZzU9VeGrD4 at 13:30.*

**AI drafting.** "Assist (Beta)" panel with **New**, **History**, **Learn More**: the user asks "Draft an RFI", Assist asks for the specific question and any cost or schedule impact, then writes a full question; thumbs up/down and copy icons; disclaimer "AI-generated responses should be verified for accuracy." Procore also showed an **RFI Agent** chat ("How can I help you today?", Use Knowledge, Execute, Actions, Prompts); it was built with Agent Builder, which is now legacy and closed to new activations, so treat it as retired. Current AI on RFIs, submittals and daily logs also includes **AI Shortcuts** (Summarize, Translate, Extract details; released 10 Nov 2026; help text only, see Unevidenced).

![Procore Assist drafting an RFI](img/projects-37-procore-rfi-assist-draft.png)
*Assist (Beta) drafting an RFI question. Source: draft-an-rfi-with-ai help article.*

![Procore RFI Agent chat](img/projects-36-procore-rfi-agent-chat.png)
*Legacy RFI Agent chat (Agent Builder, closed to new activations); marketing composite. Source: procore.com/project-management/rfis.*

#### 2.10.4 RFI detail page

Breadcrumb "RFIs > RFI #2: Clarify Finish Treatment at Op…". Title "RFI #2: <subject>". Header buttons: orange **Create Revision**, **Edit**, **Create ▾** (create related items such as a Change Event, Potential Change Order, Correspondence or Instruction), **Export ▾**, kebab. Tabs: **General**, **Related Items (0)**, **Emails (0)**, **Change History (31)**.

- **Request** card (collapsible): Subject, Question (with "Suggested Resolution" text), Attachments.
- **Responses** card: one row per response with author and company, timestamp ("June 16, 2026 at 5:14 PM EDT"), a green **OFFICIAL RESPONSE** tag on official ones, response text and Attachments. Assignees with the ball see **Add response** (text, Attach Files or drag-and-drop, **Add**) and an **Actions** menu (Add Assignee, Forward for Review). Managers tick **Mark Official** on one or more responses. A response can be deleted by an Admin.
- **General Information** card: same fields as create, read-only; Status pill (Closed green with closed timestamp), Ball In Court.
- **Links** card: linked drawings.
- Footer action: **Return to RFI Manager's Court** (or Return to Assignee's Court) at the bottom right; **Close RFI** at the top (a green banner confirms). Closed RFIs accept no new questions or responses until **Reopen**.
- **Revisions**: **Create Revision** makes RFI 2 revision 1; the revision shows a collapsible **Previous Request and Official Response** with **Copy to Current** buttons to reuse earlier text.
- Replying by email: assignees can reply to the notification email; the reply is logged as a response. Attachment links use expiring secure links (90 days; then sign-in renews them).

![Procore closed RFI with official response](img/projects-83-procore-rfi-detail-official-response-closed.png)
*RFI detail: Create Revision, Edit, Create, Export, tabs with counts, Request with suggested resolution, two responses with the first tagged OFFICIAL RESPONSE, Status Closed with timestamp. Source: YouTube zZzU9VeGrD4 at 22:44.*

![Procore open RFI with Return to RFI Manager's Court](img/projects-84-procore-rfi-open-no-responses-return-court.png)
*Open RFI before responses: a red "Response Required" tag beside the assignee, empty Responses state with Add Response, General Information, Links, and "Return to RFI Manager's Court" button at the bottom right. Source: YouTube zZzU9VeGrD4 at 19:03.*

![Procore RFI revision with previous request and Copy to Current](img/projects-38-procore-rfi-revision-copy-to-current.png)
*Revision: "Previous Request and Official Response" with Copy to Current (wireframe). Source: revise-an-rfi help article.*

![Procore RFI detail on desktop and phone](img/projects-33-procore-rfi-detail-desktop-phone.png)
*Marketing composite (mock data). WAR-30 (Revision 1) detail with Previous Request and Official Response and Copy to Current buttons, plus phone RFI list and phone create screen ("Show Previous Request and Official Responses"). Source: procore.com/project-management/rfis.*

#### 2.10.5 RFI settings (gear, Admin)

- RFI Manager: let Standard users pick any eligible manager, or assign the default manager.
- Private RFIs: enable; set new RFIs private by default.
- RFI Responses: **Days to Answer RFI Questions**; "Assignees' Responses are Required by Default"; "Only Show Official Response to Standard and Read Only Users".
- Custom fields (255-character limit each).
- RFI Number Prefixes: "Prefix RFI Numbers by Project Stage" with a prefix per stage; starting number.
- **RFI Emails**: **Default Distribution** (marked "Recommended Setup"; search users), "Enable email reminders for overdue RFIs", **Reset to Default**, and an event × role matrix. Events: Ball In Court Shift, Closed, Created, Draft Created, Due Date Changed, Reassigned, Reopened, Response Added. Columns: Enable Email, Creator, Manager, Assignee, Distribution Group. **Cancel / Update**.
- Enable Revisions (one-way switch; appears only on projects created before revisions became the default on 23 Sep 2025).
- Permissions Table.

![Procore RFI emails settings matrix](img/projects-85-procore-rfi-email-settings-matrix.png)
*RFI Emails: Default Distribution, overdue reminder checkbox, Reset to Default, event × role matrix, Cancel / Update. Source: YouTube zZzU9VeGrD4 at 6:06.*

#### 2.10.6 RFIs on the phone

List rows show "12: External Gas Pipes Location", "Revision: 0", "Ball in Court: Dennis Jackson", "Due Date: Saturday, July 26, 2025", a status pill ("Open: Due in > 7 days" blue, "Open: Overdue" red, "Open: Due within 7 days" yellow) and a check mark (available offline); orange + FAB; tab bar Tools, Drawings, Camera, Conversations. The detail screen shows "RFI", "30: Voltage Requirements", bookmark, kebab and Edit, a download-for-offline icon, QUESTION by the asker with attachment thumbnails, and an **OFFICIAL RESPONSE** card (blue check) with responder name, text and PDF attachment. A toggle "Mark as Official Response" sits on each response (wireframe). The options menu (…) offers email and download.

![Procore phone RFI list with Ball in Court and due status](img/projects-34-procore-ios-rfi-list.png)
*Phone RFIs list with revision, Ball in Court, due date, due-status pills, + FAB. Source: procore.com/project-management.*

![Procore phone RFI official response](img/projects-35-procore-ios-appstore-rfi-official-response.png)
*Phone RFI detail with QUESTION and OFFICIAL RESPONSE cards. Source: Procore App Store listing.*

![Procore phone mark official toggle](img/projects-39-procore-ios-rfi-mark-official-toggle.png)
*"OFFICIAL RESPONSE" header and "Mark as Official Response" toggle on a response (wireframe). Source: mark-an-rfi-response-as-official-ios help article.*

#### 2.10.7 Buildertrend RFIs (Messaging > RFIs)

Buildertrend keeps RFIs under the **Messaging** menu (Comments, Messages, RFIs, Notification History, Surveys). The **RFIs** page lists RFIs across open jobs ("All 22 Open Jobs") with Job, ID (job prefix, for example "VED - 0001") and Title columns, a **Filter** and a blue **+ RFI**; creating from this page first asks **Select a Job**. RFIs can also be created from a Bid Package, Change Order, File, Purchase Order, Schedule Item or Warranty claim (its RFIs section > Create RFI).

Form "RFI": **RFI information** with Title, **ID #** (Auto Assign or custom), **Assignee** (internal user or sub/vendor), **Viewers** (more sub/vendor contacts), **Due date** with **Choose date | Link to Schedule Item** (Schedule item, n Days Before/After), **Reminder** (for example 2 Days Before), **Related**; **Question** (rich text); **Attachments** (Add, Create new doc); **Save**. After saving the status reads **Not sent** and the footer offers …, edit, **Mark complete** and **Send**. The assignee answers in a **New Answer** box (with "Reassign RFI to"). Each response has an **Approve** link and a delete icon; **Approve** on the right answer or **Mark complete** closes the RFI. Subs can raise RFIs from their portal.

![Buildertrend Messaging menu with RFIs](img/projects-114-buildertrend-messaging-menu-rfis.png)
*Messaging menu: Comments, Messages, RFIs, Notification History, Surveys. Source: messaging-overview help article.*

![Buildertrend RFIs list with Select a Job](img/projects-115-buildertrend-rfis-list-select-job.png)
*RFIs list across open jobs, Filter, + RFI and the Select a Job prompt. Source: messaging-overview help article.*

![Buildertrend RFI form](img/projects-116-buildertrend-rfi-form.png)
*RFI form: Title, ID #, Assignee, Viewers, due date linked to a schedule item (14 Days Before), Reminder, Related, Question, Attachments, Save. Source: messaging-overview help article.*

![Buildertrend saved RFI with Send](img/projects-117-buildertrend-rfi-saved-send.png)
*Saved RFI with status "Not sent", Mark complete and Send. Source: messaging-overview help article.*

![Buildertrend RFI responses with Approve](img/projects-118-buildertrend-rfi-responses-approve.png)
*Question and responses, each with Approve and delete, New Answer with Reassign RFI to, Mark complete. Source: messaging-overview help article.*

### 2.11 Schedule

**Procore Scheduling.** A Gantt with a left grid (Name, % Complete as a ring, Status pill such as "VERIFY" or "ON TR…") grouped by collapsible WBS levels (Baseline Schedule, Project Initiation & Design, Procurement & Logistics, Site & Civil Works, Building Shell & Core, Foundations & Substructure…), bars and milestones on the right with dependency arrows, a timeline header by month, toolbar with search, indent/outdent, undo/redo, zoom, **Today**, **Export**, **Feedback**, "Project / Lookahead ▾" selectors, and "+ Add Activity Below" at the bottom. Today's tasks and milestones feed the project home (2.3).

![Procore Scheduling Gantt](img/projects-40-procore-schedule-gantt.png)
*Procore Scheduling: WBS grid with % complete and status, Gantt bars with dependencies, toolbar with Today and Export. Source: procore.com/project-management.*

**Buildertrend Schedule.** Page "Schedule" with tabs **Schedule**, **Baseline**, **Workday Exceptions**. A yellow banner while offline: "Your schedule is offline and is unavailable to subs and clients. Notifications will not be sent." View switcher **Calendar | List | Gantt**. Toolbar: settings gear, **Schedule Offline** toggle, **Learn More**, **More Actions ▾** (Import from Templates, Export to PDF / Excel, print), **Filter**, blue **New Schedule Item**. Gantt toolbar: Day/Week/Month select, **Today**, **Phases** toggle, **Critical Path** toggle, settings, share, full screen.

![Buildertrend schedule Gantt toolbar](img/projects-71-buildertrend-gantt-view-toolbar.png)
*Schedule tabs, offline banner, Calendar / List / Gantt, Schedule Offline toggle, More Actions, Filter, New Schedule Item, Phases and Critical Path toggles. Source: schedule-overview help article.*

![Buildertrend Gantt with phases, dependencies and a bar hover card](img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png)
*Real Buildertrend Gantt for a renovation (URL buildertrend.net/app/Schedules/6): left grid Title / Start / End grouped into collapsible phases (DRYWALL & PAINT, CARPENTRY, FLOORING/ TILE, DEMO & ROUGH INS, FINISH) with phase summary bars in the phase colour; Week select and Today; blue vertical today line; Week 9 … Week 19 header with day numbers and shaded weekends; dependency connectors; black squares for one-day items; hovering a bar shows a card "1st Coat Walls — Mar 21, 2025 - Mar 24, 2025 — Not Completed — Work Days 2 days — Assignee Lake Effect Painting & Co"; toolbar shows Schedule Online on, Filter (1), and Phases (on), Critical Path, Baseline toggles. Source: YouTube yVyec2-JWZs at 5:30.*

![Buildertrend schedule calendar with coloured bars](img/projects-101-buildertrend-schedule-calendar-bars.png)
*Real Buildertrend calendar view (March 2025): multi-day bars that wrap across weeks, coloured by phase (orange drywall/paint, blue carpentry, green flooring, black one-day items such as "Cabinet Delivery"), today as a filled blue circle (17), shaded weekend columns, and "+ 2 more" / "+ 3 more" links where a day overflows. Source: YouTube yVyec2-JWZs at 3:10.*

- **Calendar view**: toolbar row with Month select, **Today**, < > arrows around "May, 2025 ▾", **Expand All**; month grid where weekend cells read "Non-workday" and today is a filled blue circle; schedule items are coloured multi-day bars with "+ n more" links on crowded days; clicking a day, or dragging across several days (they highlight light blue while dragging), creates an item for that range.
- **Schedule Item** modal: on create the tabs are **Schedule Item Details** and **Related Items (0)**; saved items also show Predecessors & Links, Phases & Tags, Viewing, Notes, Shifts, Files and Messaging tabs (seen in the help figures). Details: **Title***, **Display Color** (named colour with swatch, for example Olive), **Assignees** (with a send/notify icon), **Start Date***, **Work Days*** (number + "days"), **End Date*** (computed), **Hourly** toggle; split **Save ▾**.
- **Predecessors**: in the Gantt, drag the circle at the end of one bar to the start of another for Finish-to-Start (FS) or start-to-start for Start-to-Start (SS); lag in days (negative = lead). Clicking a link asks "Break link from Foundation to Framing?" with Cancel / Break. Moving a predecessor moves successors.
- **Baseline**: **Set Baseline** snapshots the plan; the Baseline tab then shows "Baseline last set by Chris Wolfe on May 2, 2025, 10:24 AM", Schedule block (Expected / Actual Start Date, Start Date Slip, Expected / Actual End Date, End Date Slip, each slip in workdays and schedule days) and Job Duration block (Expected Duration, Actual Duration, Duration Slip such as "+164 workdays, +230 schedule days").
- **Online/offline**: turning the schedule online shows "Your Schedule is now online — Notifications and reminders will be sent as scheduled; Subs/Vendors and the client can see schedule items if permitted; Schedule Items cannot be modified directly in the Calendar and Gantt tabs" with "Hide future online/offline alerts" and **OK**. When online, moving an item opens **Notify Users** (Notify Existing Assignees, "Notify assignees on linked Schedule Items and reset confirmations", Request confirmation from all assignees) and **Shifts** (Shift Reason dropdown such as "Delayed product delivery" with Add, Shift Notes), **Cancel / Save**. The Shifts tab lists every shift.
- **Notes** by audience: All Notes, Internal Notes, Sub Notes, Client Notes. **Files** with viewing permissions per file.
- **Schedule history** icon shows who changed what, with "View Details" of knock-on effects.
- **Copy to template** and copying selected items to another job.

![Buildertrend schedule calendar view](img/projects-68-buildertrend-schedule-calendar.png)
*Calendar view while drag-selecting days (light blue), Non-workday cells, Month / Today / month navigation, Expand All. Source: schedule-overview help article.*

![Buildertrend schedule item form](img/projects-69-buildertrend-schedule-item-form.png)
*Schedule Item Details: Title*, Display Color, Assignees, Start Date*, Work Days*, End Date*, Hourly toggle, Save ▾. Source: schedule-overview help article.*

![Buildertrend break predecessor link](img/projects-70-buildertrend-gantt-remove-link.png)
*Gantt: clicking a dependency line asks "Break link from Foundation to Framing?" with Cancel / Break. Source: schedule-overview help article.*

![Buildertrend schedule baseline](img/projects-72-buildertrend-schedule-baseline.png)
*Baseline: last-set stamp, expected vs actual dates with slips, job duration slip. Source: schedule-overview help article.*

![Buildertrend notify users and shift reason](img/projects-73-buildertrend-schedule-notify-shift-reason.png)
*Notify Users dialog with notification and confirmation options and Shift Reason / Shift Notes. Source: schedule-overview help article.*

![Buildertrend schedule now online confirmation](img/projects-74-buildertrend-schedule-online-confirm.png)
*"Your Schedule is now online" confirmation with consequences listed and OK. Source: schedule-overview help article.*

### 2.12 Neighbouring Procore tools seen from these screens

- **Observations** (quality/safety issues raised on site): tabs **List**, **Grouped by Type**, **Recycle Bin**; Search, **Add Filter ▾**, **Bulk Actions ▾**; columns #, Type (Waste Management, Corrective Action, Safety Hazard, Near Miss, Commissioning), Trade, Title; row Edit / View. Phone "Create Observation": large Title, **Type** (Deficiency) required, Attachments (Camera, Library, Files), Information with a status chip **Initiated ▾**, black **Create** button.
- **Inspections**: checklist items answered with large green ✓ / red × / NA buttons on the phone, "Mark Section as NA", item counts by status on desktop (Conforming, Deficient, N/A…) and "Observations Created from Inspections" chart.
- **Change Events / Change Orders**: an RFI's **Create ▾** menu creates a change event, potential change order, correspondence or instruction linked back to the RFI (help "Create a Change Event from an RFI").

![Procore Observations list and phone create](img/projects-41-procore-observations-list-mobile-create.png)
*Observations list (List / Grouped by Type / Recycle Bin, Bulk Actions, Edit / View) and phone Create Observation with Type, attachments, Initiated status, Create. Source: procore.com/quality-safety.*

![Procore Inspections on desktop and phone](img/projects-42-procore-inspections-desktop-mobile.png)
*Site Safety Inspection with status rings and phone checklist with ✓ / × / NA buttons. Source: procore.com/quality-safety.*

### 2.13 Other areas raised in review (short; mostly unevidenced)

- **Procore Project Overview is the current project home.** It became the default for new customers on 21 Apr 2026 and for all customers on 21 Jul 2026; legacy Project Home sunsets in 2027. Its cards are those in img/projects-02, 03 and 99 (Project Information, Open Items with My/All and Group by, Insights, Bookmarks, Recents, Conversations, Photos, Project Message). Admins can standardise the card layout (16 Jun 2026) and a "Recently Changed Items" card was added on 15 Dec 2026 (help/release notes only; not captured).
- **Buildertrend Client Portal and Client Updates.** The client sees the job in a portal (daily logs shared to Client, schedule items, photos, change orders, selections, warranty claims, tasks assigned to them). **Client Updates** are weekly owner updates, AI-drafted since 29 Sep 2026 from daily logs, schedule, change orders and invoices. The only screen captured is the header counter "Updates shared with clients this month" with Client Updates and Daily Logs links.

![Buildertrend client updates counter](img/projects-119-buildertrend-client-updates-counter.png)
*Header popover: "0 Updates shared with clients this month", Client Updates and Daily Logs. Source: messaging-overview help article.*

- **Procore project creation and templates.** "+ Create Project" (img/projects-01) opens a create form (name, number, stage, type, address, dates, and a project template that copies tools, settings and directory). Not captured.
- **Procore project Directory.** The source of every company and person picker in the daily log, punch and RFI forms (img/projects-90 shows the company dropdown fed by it). The Directory screens were not captured.
- **Procore Daily Log changes Oct–Dec 2026** (release notes): attach existing photos from the Photos tool (13 Oct 2026); a reason is required to reject a collaborator entry, bulk reject on mobile, and new custom field types (15 Dec 2026). Not captured.
- Not covered for lack of time: Procore lookahead schedules (the "Lookahead" selector is visible in img/projects-40), Meetings, Photos tool, Buildertrend Time Clock and Job Summary, Buildertrend's "Jordan, AI Agent" panel and Reports menu (visible in img/projects-51, 71, 101, 102).

---

## 3. Phone and tablet apps

### 3.1 Procore iOS / Android

**Navigation pattern.** After picking a project the app opens the **Tools** screen (list of the project's tools). A bottom tab bar is always present, but its set varies by app version: **Tools, Drawings, Camera, Conversations** (img/projects-28, 34); **Overview, Tools, Drawings, Camera, Conversations** in the newer navigation (img/projects-33); **Tools, Drawings, Create, Camera, Dashboard** in another (img/projects-42). Each tool list has an orange square **+** floating button bottom right. Lists use a top **Search** field and a **Filter** button; Punch List and My Open Items have **Ball in Court / All** tabs or sort/filter chips ("Sort By: Due Date ▾", "Company: …", "Item Type ▾", "Progress ▾", "Clear Filters").

**Screens covered by evidence.**
- **My Open Items**: "See only what's in your court." List of cards from every tool (Punch Item, Observation) with "#103: Ceiling grid out of level", Due Date with red alert icon when overdue, Company Name, Project Name, status pills (Under Review, Overdue, Open). Filter chips across the top. The iPad shows the same list full width.
- **Daily Log**: title "Daily Log", share icon, date with < > arrows and a blue **CALENDAR VIEW** link, then one row per enabled log section (Weather, Manpower, Notes, Visitors, Phone Calls, Inspections, Deliveries, Safety Violations, Accidents…) with chevrons. Tapping a section lists its entries and the + creates one. The calendar screen (wireframe) shows the month with green days (complete), dots, a yellow-outlined current day, a **Refresh** link, a footer "Approved 0 | Pending 5" and buttons **View Day** and **Review Pending**. **Complete Day** and **Reopen Day** appear as floating pill buttons at the bottom of the day (wireframes). The App Store screen shows log types as tiles with check marks when logged (Deliveries, Manpower, Meetings, Equipment, Observations, Photos, Notes, Visitors, Delays) and a "Logged" confirmation pill.
- **Entry forms**: number steppers (+/−) for workers and hours, location picker with tiers and a **QR** scan to pick a location from a printed QR code, **Add Photo** (Choose from library / Take Photo), camera with **Markup** (save as new photo or overwrite), attachments from Procore Photos albums or device files; **Fix Errors**, **Next Field**, **Previous Field** to reach empty required fields; **Create**.
- **Punch List**: see 2.8.6 (Ball in Court / All, download for offline, Quick Capture by voice, map pins).
- **RFIs**: see 2.10.6 (list with due-status pills, official response card, mark official toggle).
- **Camera**: full-screen camera with Done, album name at the top ("Album: Excavation"), zoom 0.5/1/2 ruler, modes 360° / MARKUP / PHOTO, last-photo thumbnail, shutter, location and tool icons for tagging.
- **Drawings**: sheet viewer with markup toolbar, linked item pins, search and filter, sheet arrows.
- **Profile** (hub phone screen): photo, name, email, QR code badge, "Safety ID — Emergency Contacts", My Account list.
- **Offline and dark mode**: the App Store "More" image lists **Offline Sync** and **Dark Mode** as features, with Inspections, Document Management, 360° Capture and Conversations. Lists show a check mark when an item is available offline and a cloud icon to download. Reviewers on the App Store note photo uploads continue only while the app is open (review text; **unverified** behaviour).

![Procore App Store camera](img/projects-103-procore-ios-appstore-camera.png)
*"Capture everything that matters." Camera with Done, album "Excavation", zoom ruler, 360° / MARKUP / PHOTO modes, shutter and tagging icons. Source: Procore App Store listing.*

![Procore iOS Daily Log sections list with date navigation](img/projects-100-procore-ios-dailylog-sections-list.png)
*Phone Daily Log: back, share, "< Oct 13, 2025 >" with CALENDAR VIEW link, one row per log section. Source: YouTube AdmHg5d__Ow at 13:09.*

![Procore iOS daily log calendar with Review Pending](img/projects-22-procore-ios-dailylog-calendar-review-pending.png)
*Phone calendar: completed days green, current day outlined, Refresh, Approved / Pending counts, View Day and Review Pending (wireframe). Source: approve-or-reject-pending-entries-ios help article.*

![Procore iOS Complete Day pill](img/projects-23-procore-ios-dailylog-complete-day.png)
*Day screen with a floating "Complete Day" pill above the tab bar (wireframe). Source: mark-a-daily-log-as-complete-ios help article.*

![Procore App Store daily log types](img/projects-24-procore-ios-appstore-dailylog-types.png)
*Marketing composite. "Log everything. From deliveries to delays." Tiles with check marks and a "Logged" pill; the art includes Meetings and Observations, which are separate tools, not Daily Log types. Source: Procore App Store listing.*

![Procore App Store My Open Items](img/projects-28-procore-ios-appstore-my-open-items.png)
*My Open Items on the phone with search, filter chips, cards with due date, company, project and status pills; tab bar Tools / Drawings / Camera / Conversations. Source: Procore App Store listing.*

![Procore iPad My Open Items](img/projects-44-procore-ipad-my-open-items.png)
*iPad My Open Items: same list full width with more filter chips. Source: Procore App Store listing (iPad).*

![Procore App Store offline sync and dark mode](img/projects-43-procore-ios-appstore-offline-dark-mode.png)
*Marketing composite (mock data). "The whole jobsite. Powered by Procore." tiles including Offline Sync and Dark Mode. Source: Procore App Store listing.*

**Tablet.** The Procore iPad app uses the same screens at larger size (one App Store reviewer calls it "a full screen version of the iPhone app"); the iPad RFI and My Open Items screenshots confirm the same layouts with more columns of text.

**Dark mode.** Procore advertises Dark Mode in the phone app (tile above). No public screenshot of the dark web UI was found (**unverified** for web).

### 3.2 Buildertrend iOS / Android

**Navigation pattern.** Bottom tab bar: **Home**, **Schedule**, **Time Clock**, **Daily Logs**, **More**. Header shows the feature name with the selected job ("Daily Logs — 22 of 31 Jobs Selected ▾"), a search icon and **+**. The Home tab has segmented **Summary | Activity Feed**; Summary shows Current Job (Tap to Select a Job, Contact Owner, Get Directions), Time Clock (Clock In), My To-Do's (with PAST DUE tags), Photos and recent Daily Logs; a blue round **+** FAB opens a **Quick Add** sheet: Take a Photo, Choose Photos, Upload Files, Add Daily Log, Add To-Do, Compose Message, Scan Receipt/Bill, Cancel.

**Daily Logs list.** Search field "Search Daily Logs", cards with job name, "Wed, Mar 19 by Mike Stibbs", title, notes preview, icons for attachments/comments, a floating **Filters** pill with count. **Daily Log Details**: back, … menu and **Edit**; title, job, Date, Notes, Attachments thumbnails with See All, "Who Was On Site?", tag pills, "Added Jun 4, 2024 at 9:39 AM by Mike Stibbs — Shared with Subs, Clients and Internal Users", **Comments** (last comment, View All Comments, Write a Comment), **Related Items** with To-Do's and **Add Related To-Do**, weather card (28°/19°, Mostly Cloudy with Light Snow, wind, humidity, precipitation), map link.

**Add Daily Log.** Header **Close draft** / **Add Daily Log** / **Save**; a blue tip "Save as a draft — You can now save your Daily Log as a draft by tapping 'Close draft'. Note: you'll only be able to access drafts on this device."; fields Title, Job, Date, NOTES (keyboard with dictation microphone), ATTACHMENTS (Camera, Choose Media, More), PERMISSIONS/NOTIFICATIONS (Share toggle, Internal Users toggle…). Choose Media opens a photo picker with Photos / Collections tabs and multi-select "Show Selected (4)".

![Buildertrend mobile Home with Quick Add](img/projects-60-buildertrend-mobile-quick-add.png)
*Home tab (Summary / Activity Feed, Current Job, Time Clock, My To-Do's, + FAB) and the Quick Add sheet. Source: daily-logs-on-mobile help article.*

![Buildertrend mobile Add Daily Log with dictation](img/projects-61-buildertrend-mobile-add-daily-log-voice.png)
*Add Daily Log with Close draft / Save, Title, Job, Date, Notes, Camera / Choose Media / More, keyboard dictation mic. Source: daily-logs-on-mobile help article.*

![Buildertrend mobile draft tip and camera](img/projects-62-buildertrend-mobile-draft-camera.png)
*"Save as a draft" tip, Camera attachment and the in-app camera (VIDEO / PHOTO). Source: daily-logs-on-mobile help article.*

![Buildertrend mobile Daily Logs list and detail](img/projects-63-buildertrend-mobile-daily-logs-list-detail.png)
*Daily Logs list with search and Filters pill; Daily Log Details with Edit, notes, attachments, "Who Was On Site?". Source: daily-logs-on-mobile help article.*

![Buildertrend mobile comments and related to-dos](img/projects-64-buildertrend-mobile-daily-log-comments-related.png)
*Detail lower half: tags, share line, Comments with View All Comments, Related Items To-Do's with Add Related To-Do. Source: daily-logs-on-mobile help article.*

![Buildertrend App Store daily log details](img/projects-78-buildertrend-ios-appstore-daily-log-details.png)
*Marketing image. "Daily project documentation": Daily Log Details with notes, photo attachments, custom fields (Equipment, Approval checkbox) and weather card. Source: Buildertrend App Store listing.*

![Buildertrend iPad Daily Logs split view](img/projects-80-buildertrend-ipad-daily-logs-split.png)
*iPad: Daily Logs list on the left, Daily Log Details on the right with attachments, weather, comments and related items. Source: Buildertrend App Store listing (iPad).*

**What the phones drop or reorganise versus desktop.** Procore phones replace the spreadsheet-like daily log page with a list of sections and one-entry forms; settings, templates, email matrices, reports and bulk edit stay on the web (help pages say types, trades and templates are "managed in the Procore web application"). Buildertrend phones keep the full daily log form but move Share/Notify into toggles, add device-only drafts and dictation, and expose a Quick Add sheet.

---

## 4. Customisation the leaders offer in this module

| Area | Procore | Buildertrend |
|---|---|---|
| Fields | Company **configurable fieldsets** per tool: each field Required / Optional / Hidden; up to 10 custom fields per fieldset (RFI fieldset screen shows "You have used 0 of 10 custom fields"); custom fields sortable in lists | Custom fields on jobs ("Custom fields (4)") and daily logs ("Custom fields (1)") |
| Sections / types | Daily Log section on/off and order; delay categories; manpower categories with colours; punch item Types; trades and locations (multi-tier) | Job Types (Manage), Job groups, tags on daily logs and to-dos, warranty categories and classifications, schedule phases and colours |
| Statuses | Fixed workflows (punch 9 statuses, RFI Draft/Open/Closed); project Stage list is configurable ("Set Stage") | Job status fixed (Presale/Open/Warranty/Closed) |
| Defaults | Default distribution lists (daily log, punch, RFI); default punch manager and final approver; default RFI manager; days until due; private by default; manpower default hours | Work days and workday exceptions per job; schedule colour; notification settings per client |
| Templates | Punch item templates with categories (company and project level); project templates | Job templates (import schedule items, to-dos, selections, folders…); schedule templates; to-do templates (stackable) |
| Numbering | RFI prefix by project stage and starting number | Job prefix applied to financial, RFI and warranty items; continuous numbering across jobs option |
| Views | Saved views (personal/project/company) with columns, filters, grouping, sorting; row height; column toggles | Jobs List saved views (personal and shared); saved filters |
| Notifications | Email matrices per tool (event × role), overdue reminders, weather delay phone/email alerts | Notify Users on daily logs; schedule notify and confirmation requests; client notification settings |
| Permissions | None / Read Only / Standard / Admin per tool + granular permissions (Collaborator Entry Only, Act as RFI Manager, view private items of same company…) | Daily log Share per audience (Internal, Subs/Vendors, Client, Private); client permissions with "Edit from Client Portal" preview; file viewing permissions |
| AI | "Search or Ask a Question" (AI answers about project data), Assist with Draft an RFI with AI (Beta), AI Shortcuts (Summarize / Translate / Extract), Quick Capture voice-to-item; the Agent Builder RFI Agent is legacy | Voice-to-text via device dictation (help tip) |

Evidence for each row is in the screenshots cited in section 2 (fieldset: projects-86; categories: projects-91; templates: projects-54; saved views: projects-51, projects-89; email matrices: projects-31, projects-85; share permissions: projects-57).

---

## 5. Checklist

Each item is one behaviour a tester can perform in a running product and mark **Pass / Fail / Partial / Out of scope**. Each item is tagged with its leader ([Procore] or [BT] = Buildertrend) and cites the screenshot of the leader's screen (or the leader's own help-centre figure) that shows it. Items marked "Legacy" describe screens the leader has since replaced; they are kept for reference and should not be built as-is. Items are grouped by screen. 206 items. Numbering was kept stable after the review: PRJ-123–131 now describe Buildertrend Tasks, and PRJ-201–206 are new.

### Company list of projects

- [ ] **PRJ-001** [Procore] The company home shows a table of projects with columns Project Name, Number, Stage, State, Start Date, Completion Date, Project Type, Region, Program, Department, Client and a pinned Actions column. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-002** [Procore] Stage values render as coloured pills (for example "003 - Construction", "2 - Opportunity"). Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-003** [Procore] A Search box filters the projects table as the user types. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-004** [Procore] A status dropdown defaults to "Active" and changes which projects are listed. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-005** [Procore] "More Filters" opens a left filter drawer with one field per project attribute and a "Clear All Filters" link. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-006** [Procore] Applied filters appear as removable chips (for example "Program: … ×"); clicking × removes the filter. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-007** [Procore] A "Select a column to group" control groups the table rows by the chosen column. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-008** [Procore] A Configure button lets the user choose which columns show. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-009** [Procore] Clicking a column header sorts by that column and shows an arrow for the direction. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-010** [Procore] Header actions include a primary "+ Create Project" button, a Reports dropdown and an Export dropdown. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-011** [Procore] Each project row has a "+ Notes" action to add a note to that project. Evidence: img/projects-01-procore-company-projects-list.png
- [ ] **PRJ-012** [Procore] A portfolio health view shows a score ring per project coloured from green to red, a progress bar and a money column with negative values in brackets. Evidence: img/projects-45-procore-portfolio-health-table.png

### Job record (residential job model)

- [ ] **PRJ-013** [BT] A Jobs menu offers Summary, Job Info, Job Price Summary, Jobs List, Jobs Map, New Job From Scratch and New Job From Template. Evidence: img/projects-46-buildertrend-jobs-menu.png
- [ ] **PRJ-014** [BT] The selected job card shows status pill, client, address and running total, with Info, message and client-portal icons. Evidence: img/projects-55-buildertrend-pm-menu.png
- [ ] **PRJ-015** [BT] "New Job" opens a modal with two tiles: From scratch and Your templates. Evidence: img/projects-47-buildertrend-new-job-modal.png
- [ ] **PRJ-016** [BT] The job form requires Title, Type and Contract type, and offers Prefix (info icon) and Job group (Add/Edit). Evidence: img/projects-48-buildertrend-job-info-title-type-contract.png
- [ ] **PRJ-017** [BT] Contract type is a radio with Fixed price and Open book, each with an explanation line. Evidence: img/projects-48-buildertrend-job-info-title-type-contract.png
- [ ] **PRJ-018** [BT] Job status options are Presale, Open, Warranty and Closed. Evidence: img/projects-50-buildertrend-jobs-filter-status.png
- [ ] **PRJ-019** [BT] The address block requires a Zip code, which has an info icon explaining its use. Evidence: img/projects-49-buildertrend-job-info-address-schedule-workdays.png
- [ ] **PRJ-020** [BT] The schedule block has projected and actual start and completion dates, "Update actual dates based on Schedule", a schedule colour and required work-day chips. Evidence: img/projects-49-buildertrend-job-info-address-schedule-workdays.png
- [ ] **PRJ-021** [BT] Creating from a template shows a checklist of features to import with item counts (schedule items, to-dos, folders, selections, purchase orders, bills…). Evidence: img/projects-54-buildertrend-job-from-template-import.png
- [ ] **PRJ-022** [BT] The Jobs List filter has Job Status multi-select with Update Results, Reset Filters and Save Filter, and shows "1 FILTER APPLIED" with a clear link. Evidence: img/projects-50-buildertrend-jobs-filter-status.png
- [ ] **PRJ-023** [BT] The Jobs List supports saved views: pick columns, save personal views, see shared views; empty state reads "You have no saved views". Evidence: img/projects-51-buildertrend-jobs-list-saved-views.png
- [ ] **PRJ-024** [BT] Saving a client contact with an email prompts "Send invite to client" with Not now and Send invite. Evidence: img/projects-52-buildertrend-send-invite-client.png
- [ ] **PRJ-025** [BT] An invited client shows a Pending badge with Resend Invite until they create a login, then Active. Evidence: img/projects-53-buildertrend-client-pending-resend.png

### Project home

- [ ] **PRJ-026** [Procore] The project banner shows photo, project name, a stage pill dropdown, address link with map pin, weather (current, high, low) and project link chips. Evidence: img/projects-03-procore-project-overview-open-items-insights.png
- [ ] **PRJ-027** [Procore] A new project with no photo shows a camera placeholder and "Set Stage ▾" instead of a stage pill. Evidence: img/projects-99-procore-project-overview-empty-open-items.png
- [ ] **PRJ-028** [Procore] A Quick Create split button on the banner creates items without opening each tool. Evidence: img/projects-03-procore-project-overview-open-items-insights.png
- [ ] **PRJ-029** [Procore] The Open Items card has a My Open Items / All Open Items toggle. Evidence: img/projects-03-procore-project-overview-open-items-insights.png, img/projects-09-procore-open-items-card-groupby.png
- [ ] **PRJ-030** [Procore] Open Items can be grouped by due date into collapsible Overdue, Due Today and Due Soon groups with counts. Evidence: img/projects-03-procore-project-overview-open-items-insights.png
- [ ] **PRJ-031** [Procore] Each open item row shows tool icon and name, "#number - title", a red due date with alert icon when overdue, a status pill and a View button. Evidence: img/projects-03-procore-project-overview-open-items-insights.png
- [ ] **PRJ-032** [Procore] With no open items, the card shows an illustration, "You Have No Open Items" and an explanatory sentence. Evidence: img/projects-99-procore-project-overview-empty-open-items.png
- [ ] **PRJ-033** [Procore] With no project message, an "Add a Persistent Project Message" prompt with an Add Message button is shown. Evidence: img/projects-99-procore-project-overview-empty-open-items.png
- [ ] **PRJ-034** [Procore] An Insights card shows RFI response time for project vs company vs industry with Go to Report and View All RFIs. Evidence: img/projects-03-procore-project-overview-open-items-insights.png
- [ ] **PRJ-035** [Procore] Legacy Project Home (replaced by Project Overview on 21 Jul 2026): a per-tool overview shows a stacked bar of open items split into Overdue, Next 7 Days and > 7 Days with a Total Open count. Evidence: img/projects-05-procore-project-overview-bar-chart.png
- [ ] **PRJ-036** [Procore] Legacy Project Home: a My Open Items table lists item type, details link, status and due date across tools. Evidence: img/projects-06-procore-my-open-items-table.png
- [ ] **PRJ-037** [Procore] The hub layout shows Bookmarks, My Open Items counts (Overdue, Due today, Next 7 days), Recents, Conversations and Photos. Evidence: img/projects-02-procore-project-overview-hub-mywork.png
- [ ] **PRJ-038** [Procore] The hub left navigation has a My Work section, a Favorites group and a More Tools group, with Edit to customise. Evidence: img/projects-02-procore-project-overview-hub-mywork.png
- [ ] **PRJ-039** [Procore] Legacy Project Home: a Project Team section lists Role, Name, Email, Office and Mobile. Evidence: img/projects-12-procore-project-team-section.png
- [ ] **PRJ-040** [Procore] Legacy Project Home: Project Links empty state shows "No links to display." and a + New link. Evidence: img/projects-07-procore-project-links-empty.png
- [ ] **PRJ-041** [Procore] Legacy Project Home: settings let an admin show or hide weather, today's schedule and milestones, and edit a persistent message. Evidence: img/projects-08-procore-project-home-settings.png
- [ ] **PRJ-042** [Procore] During the opt-in period (before 21 Jul 2026) a company admin could switch between Project Overview and the legacy home with toggles in an "Introducing Hubs" banner. Evidence: img/projects-11-procore-hubs-banner-toggles.png
- [ ] **PRJ-043** [Procore] The header has a project picker, a Project Tools dropdown naming the current tool, a project search with Ctrl K, and Favorites links. Evidence: img/projects-10-procore-header-project-tools-search.png, img/projects-88-procore-rfi-list-items-tab.png
- [ ] **PRJ-044** [Procore] The header search accepts natural-language questions about the project (placeholder shows example questions). Evidence: img/projects-97-procore-dailylog-weather-snapshot-detail.png, img/projects-98-procore-dailylog-completed-banner.png

### Daily log: day view

- [ ] **PRJ-045** [Procore] The daily log has List, Calendar and Change History tabs. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png, img/projects-98-procore-dailylog-completed-banner.png
- [ ] **PRJ-046** [Procore] The selected date is part of the URL so a day can be bookmarked or shared. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-047** [Procore] The date control has previous/next arrows and a date field (2018 help figure; current styling not captured). Evidence: img/projects-14-procore-dailylog-date-picker-single-range.png
- [ ] **PRJ-048** [Procore] The date popover offers Single Day and Date Range modes and a month calendar (2018 help figure). Evidence: img/projects-14-procore-dailylog-date-picker-single-range.png
- [ ] **PRJ-049** [Procore] A weather snapshot shows conditions and temperature at several times of day. Evidence: img/projects-97-procore-dailylog-weather-snapshot-detail.png
- [ ] **PRJ-050** [Procore] The weather snapshot also shows humidity (low, avg, high, dew), precipitation since midnight / 2 / 3 days ago and temperature low/avg/high. Evidence: img/projects-97-procore-dailylog-weather-snapshot-detail.png
- [ ] **PRJ-051** [Procore] Each log section is a collapsible card with a chevron and a table of entries. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-052** [Procore] Each section table has a select-all checkbox and a help icon in the header row. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-053** [Procore] Required columns are marked with a red asterisk (for example Workers*, Hours*, Time*). Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-054** [Procore] A blank entry row is always present at the bottom of each section to add a new entry inline. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png, img/projects-91-procore-dailylog-delay-types-dropdown.png
- [ ] **PRJ-055** [Procore] Manpower has Company, Workers, Hours, a read-only Total Hours (workers × hours), Location, Comments and Attachments. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-056** [Procore] Workers and Hours fields have + and − steppers. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-057** [Procore] The Company field is a searchable dropdown listing directory companies. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-058** [Procore] Time fields are split into hour and minute selects. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png, img/projects-91-procore-dailylog-delay-types-dropdown.png
- [ ] **PRJ-059** [Procore] Delays capture Delay Type, Start Time, End Time, computed Duration (Hours), Location and comments. Evidence: img/projects-91-procore-dailylog-delay-types-dropdown.png
- [ ] **PRJ-060** [Procore] Delay Type offers Existing Conditions, Material, Non-Conformance, Owner Directive, Quality, Safety Event and Weather. Evidence: img/projects-91-procore-dailylog-delay-types-dropdown.png
- [ ] **PRJ-061** [Procore] Deliveries capture Time, Delivery From, Tracking Number, Contents and comments. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-062** [Procore] Visitors capture Visitor, Start, End and comments. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-063** [Procore] Each entry row has an Attach File(s) button. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-064** [Procore] The Daily Construction Report Add Hours dialog captures workforce categories (Women, Veteran, Minority, First-Year Apprentice, Local City, Local County). Evidence: img/projects-19-procore-dailylog-workforce-hours.png
- [ ] **PRJ-065** [Procore] The Photos section opens an Upload Photos dialog with drop zone, Location, Album (default "Photos From Daily Log") and Trade; Upload stays disabled until a file is added. Evidence: img/projects-18-procore-dailylog-upload-photos-dialog.png
- [ ] **PRJ-066** [Procore] An entry can link related items through an Add Related Items panel (Item Type, Item Name, Date, Notes, Cancel/Add). Evidence: img/projects-17-procore-dailylog-add-related-items.png
- [ ] **PRJ-067** [Procore] A Related Items panel lists linked items with a delete (trash) icon. Evidence: img/projects-104-procore-dailylog-related-items-panel-trash.png
- [ ] **PRJ-068** [Procore] The page offers a Copy Daily Log action that copies the previous day's entries. Evidence: img/projects-20-procore-dailylog-weather-snapshot-copy.png
- [ ] **PRJ-069** [Procore] The day footer shows an accuracy acknowledgement checkbox naming the current user. Evidence: img/projects-90-procore-dailylog-list-inline-manpower-company.png, img/projects-91-procore-dailylog-delay-types-dropdown.png
- [ ] **PRJ-070** [Procore] Completing a day shows a banner naming who completed it and when, with Re-Open Day and View Day. Evidence: img/projects-15-procore-dailylog-day-completed-reopen.png, img/projects-98-procore-dailylog-completed-banner.png
- [ ] **PRJ-071** [Procore] A completed day's entries are shown read-only (no entry row) with a Created By column at the right. Evidence: img/projects-98-procore-dailylog-completed-banner.png
- [ ] **PRJ-072** [Procore] Change History lists each change with number, modification date, user and description (in the 2021 figure it is a collapsible section inside List; today it is a tab, whose table was not captured). Evidence: img/projects-21-procore-dailylog-change-history.png, img/projects-90-procore-dailylog-list-inline-manpower-company.png
- [ ] **PRJ-073** [Procore] The header offers Export, Reports, Email and Copy actions and a Today button by the date (2021 figure). Evidence: img/projects-21-procore-dailylog-change-history.png

### Daily log: calendar and approvals

- [ ] **PRJ-074** [Procore] The calendar shows a month grid with per-day counts of entries by status (Approved, Pending, Rejected) and coloured dots. Evidence: img/projects-16-procore-dailylog-calendar-pending-approved.png
- [ ] **PRJ-075** [Procore] Pending entries are shown with a yellow dot and rejected with a red dot. Evidence: img/projects-16-procore-dailylog-calendar-pending-approved.png
- [ ] **PRJ-076** [Procore] On the phone the calendar shows completed days in green and the current day outlined. Evidence: img/projects-22-procore-ios-dailylog-calendar-review-pending.png
- [ ] **PRJ-077** [Procore] The phone calendar footer shows Approved and Pending counts with View Day and Review Pending buttons. Evidence: img/projects-22-procore-ios-dailylog-calendar-review-pending.png
- [ ] **PRJ-078** [Procore] The phone calendar has a Refresh action. Evidence: img/projects-22-procore-ios-dailylog-calendar-review-pending.png

### Daily log: Buildertrend style feed

- [ ] **PRJ-079** [BT] The daily logs page shows a feed of cards titled "date | title" with an author chip. Evidence: img/projects-56-buildertrend-daily-logs-list.png
- [ ] **PRJ-080** [BT] Each card shows visibility chips (Client, Subs/vendors, Internal). Evidence: img/projects-56-buildertrend-daily-logs-list.png, img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-081** [BT] Each card shows that day's weather with high and low. Evidence: img/projects-56-buildertrend-daily-logs-list.png
- [ ] **PRJ-082** [BT] Each card shows a photo mosaic with "View all (n)" on the last tile. Evidence: img/projects-56-buildertrend-daily-logs-list.png, img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-083** [BT] Each card shows reaction count, comment count with an unread dot, and attachment count. Evidence: img/projects-56-buildertrend-daily-logs-list.png, img/projects-59-buildertrend-daily-log-reactions-seen-by.png
- [ ] **PRJ-084** [BT] Each card shows tag pills and "Seen by" avatars with a +n overflow. Evidence: img/projects-56-buildertrend-daily-logs-list.png, img/projects-59-buildertrend-daily-log-reactions-seen-by.png
- [ ] **PRJ-085** [BT] Long notes are truncated with a fade and a Read more link. Evidence: img/projects-56-buildertrend-daily-logs-list.png
- [ ] **PRJ-086** [BT] The create form has Job, required Date, Title and Tags (Add / Edit). Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-087** [BT] The create form has a Permissions block with Share checkboxes for Internal Users, Subs/Vendors, Client and Private. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-088** [BT] The create form has Notify Users to pick people to notify. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-089** [BT] The create form has Attachments with Add and Create New Doc. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-090** [BT] The create form has Weather with "Include Weather Conditions" showing condition, high/low, wind, humidity and precipitation for the job location. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-091** [BT] The create form has "Include Weather Notes" for describing weather impact. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-092** [BT] The create form has a collapsible Custom fields section with a count. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-093** [BT] The create form is submitted with Publish. Evidence: img/projects-57-buildertrend-daily-log-form.png
- [ ] **PRJ-094** [BT] The detail page has a breadcrumb, "date | title" heading, Back to Daily Logs link and copy-link, edit (pencil) and info icons. Evidence: img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-095** [BT] The detail page shows weather notes text under the weather block. Evidence: img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-096** [BT] The detail page lists documents as file tiles with type icons and visibility icons. Evidence: img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-097** [BT] The detail page shows to-dos grouped as Action items, Upcoming and Completed, with + Add. Evidence: img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-098** [BT] The detail page has a comments box with a rich-text toolbar (bold, italic, underline, mention, link, image, emoji) and a send button. Evidence: img/projects-58-buildertrend-daily-log-detail.png
- [ ] **PRJ-099** [BT] The detail page shows video tiles with duration alongside photos. Evidence: img/projects-58-buildertrend-daily-log-detail.png

### Snag (punch) list

- [ ] **PRJ-100** [Procore] Punch items follow statuses Draft, Initiated, In Dispute, Work Required, Work Not Accepted, Ready for Review, Ready to Close, Not Accepted and Closed as in the leader's workflow diagram. Evidence: img/projects-25-procore-punch-workflow-diagram.png
- [ ] **PRJ-101** [Procore] Each punch item has a Punch Item Manager, one or more Assignees and a Final Approver. Evidence: img/projects-25-procore-punch-workflow-diagram.png, img/projects-95-procore-punch-new-item-form-assignee-groups.png, img/projects-96-procore-punch-new-item-form-lower.png
- [ ] **PRJ-102** [Procore] The create form requires Title, Number and Punch Item Manager. Evidence: img/projects-95-procore-punch-new-item-form-assignee-groups.png
- [ ] **PRJ-103** [Procore] The Assignee picker is searchable and lists Distribution Groups as well as people. Evidence: img/projects-95-procore-punch-new-item-form-assignee-groups.png
- [ ] **PRJ-104** [Procore] Due Date shows a date with a clear (×) button. Evidence: img/projects-95-procore-punch-new-item-form-assignee-groups.png
- [ ] **PRJ-105** [Procore] The create form has Distribution List, Final Approver, Priority (default Low), Reference, Schedule Impact, Cost Impact and Private. Evidence: img/projects-95-procore-punch-new-item-form-assignee-groups.png, img/projects-96-procore-punch-new-item-form-lower.png
- [ ] **PRJ-106** [Procore] Description is required and uses a rich-text editor. Evidence: img/projects-96-procore-punch-new-item-form-lower.png
- [ ] **PRJ-107** [Procore] Attachments use a drop zone "Attach Files or Drag & Drop". Evidence: img/projects-96-procore-punch-new-item-form-lower.png
- [ ] **PRJ-108** [Procore] The create page has a breadcrumb back to the list and its own URL. Evidence: img/projects-95-procore-punch-new-item-form-assignee-groups.png
- [ ] **PRJ-109** [Procore] The item page shows a full-width status banner stating the status and whose response is awaited (for example "Work Required … Awaiting responses from: Anthony Tran"). Evidence: img/projects-94-procore-punch-item-loading-work-required-banner.png
- [ ] **PRJ-110** [Procore] The item page has tabs General, Related Items (count), Emails and Change History. Evidence: img/projects-94-procore-punch-item-loading-work-required-banner.png
- [ ] **PRJ-111** [Procore] While the item page loads, grey skeleton blocks are shown in place of the cards. Evidence: img/projects-94-procore-punch-item-loading-work-required-banner.png
- [ ] **PRJ-112** [Procore] Punch email settings have an "Enable overdue emails for assignees" checkbox. Evidence: img/projects-31-procore-punch-email-settings-matrix.png
- [ ] **PRJ-113** [Procore] Punch email settings show a table of actions × roles (Creator, Punch Item Manager, Assignee, Final Approver, Distribution Group) with checkboxes; fixed combinations are greyed; a Reset to Default button restores defaults. Evidence: img/projects-31-procore-punch-email-settings-matrix.png
- [ ] **PRJ-114** [Procore] Phone punch list has Ball in Court and All tabs, Search and Filter. Evidence: img/projects-92-procore-ios-punch-empty-no-items.png, img/projects-93-procore-ios-punch-list-all-bic-status.png
- [ ] **PRJ-115** [Procore] Phone punch list shows the empty state "No Punch Items" with the + button still available. Evidence: img/projects-92-procore-ios-punch-empty-no-items.png
- [ ] **PRJ-116** [Procore] Phone punch rows show number and title, Ball in Court person, due date and a status pill coloured by status. Evidence: img/projects-93-procore-ios-punch-list-all-bic-status.png
- [ ] **PRJ-117** [Procore] Phone punch list has a Download Attachments row to make items available offline, and rows show a check when downloaded. Evidence: img/projects-93-procore-ios-punch-list-all-bic-status.png
- [ ] **PRJ-118** [Procore] The phone filter screen has Reset All Filters. Evidence: img/projects-30-procore-ios-punch-filters-reset.png
- [ ] **PRJ-119** [Procore] The phone list shows a warning row with a Review button for items needing review before sending. Evidence: img/projects-29-procore-ios-punch-review-banner.png
- [ ] **PRJ-120** [Procore] Punch items can be created by speaking: the spoken text becomes the item text. Evidence: img/projects-27-procore-ios-appstore-punch-quick-capture-voice.png
- [ ] **PRJ-121** [Procore] Punch items can be shown as numbered pins on a site map with a sheet listing items at a pin. Evidence: img/projects-26-procore-ios-appstore-punch-map.png
- [ ] **PRJ-122** [Procore] Items can be pinned on drawings in the drawing viewer. Evidence: img/projects-32-procore-ios-appstore-drawings-markup.png, img/projects-87-procore-drawing-draft-rfi-pin.png

### Snag list in Buildertrend Tasks (replaced To-Do's on 6 May 2026)

- [ ] **PRJ-123** [BT] Tasks has tabs All tasks, My tasks and, on accounts created before 11 Nov 2026, a Punch list tab listing punch items with Due date, Assignees and Tags. Evidence: img/projects-105-buildertrend-tasks-punch-list-tab.png
- [ ] **PRJ-124** [BT] The Punch list tab is a filtered view (Task type includes Punch list) that can be edited with filters on Task title, Assignee, Due date, Status, Tag, Task type and Modified on. Evidence: img/projects-106-buildertrend-tasks-filter-task-type-punch.png
- [ ] **PRJ-125** [BT] A task can have subtasks added inline ("Add subtask…") with their own due date and assignee. Evidence: img/projects-107-buildertrend-tasks-subtasks-inline.png
- [ ] **PRJ-126** [BT] Opening a task shows a side panel with Mark complete, assignees, Choose date / Link to Schedule, tags, description, fields (Priority None/Low/Medium/High/Highest), subtasks and attachments. Evidence: img/projects-108-buildertrend-tasks-panel-priority.png
- [ ] **PRJ-127** [BT] A task due date can be linked to a schedule item as n days Before or After it. Evidence: img/projects-109-buildertrend-tasks-link-to-schedule.png
- [ ] **PRJ-128** [BT] Selecting several tasks opens bulk edit of Assignees, Due Date, Priority, Tags and Task Type. Evidence: img/projects-110-buildertrend-tasks-bulk-edit.png
- [ ] **PRJ-129** [BT] A custom tab's menu offers Rename, Duplicate, Share, Set as default and Remove. Evidence: img/projects-111-buildertrend-tasks-custom-tab-menu.png
- [ ] **PRJ-130** [BT] Task comments have Internal, Clients and Subs/vendors tabs and support @mentions. Evidence: img/projects-112-buildertrend-tasks-comments-mention.png
- [ ] **PRJ-131** [BT] A Watch control lets users add watchers who are notified without being assigned. Evidence: img/projects-113-buildertrend-tasks-watch.png

### RFIs

- [ ] **PRJ-132** [Procore] The RFIs page has Items and Recycle Bin tabs and Export, Reports and Create buttons. Evidence: img/projects-88-procore-rfi-list-items-tab.png
- [ ] **PRJ-133** [Procore] The RFI list has Views, Search, All Filters and Configure in its toolbar. Evidence: img/projects-88-procore-rfi-list-items-tab.png, img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-134** [Procore] A default "Current Revisions" filter pill hides older revisions and can be removed. Evidence: img/projects-88-procore-rfi-list-items-tab.png, img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-135** [Procore] Each RFI row has Edit and View buttons. Evidence: img/projects-88-procore-rfi-list-items-tab.png, img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-136** [Procore] Overdue RFI values (number, dates, people) are shown in red. Evidence: img/projects-88-procore-rfi-list-items-tab.png
- [ ] **PRJ-137** [Procore] Status pills are blue for Open and green for Closed. Evidence: img/projects-88-procore-rfi-list-items-tab.png, img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-138** [Procore] A Saved Views panel lists All, Company Views, Project Views and Personal Views with + Create. Evidence: img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-139** [Procore] A saved view has a copy-link icon and a kebab menu. Evidence: img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-140** [Procore] Table Settings lists every column with a show/hide toggle and Show All. Evidence: img/projects-89-procore-rfi-saved-views-table-settings.png
- [ ] **PRJ-141** [Procore] The create form has a General Information section (image 82); RFI pages show Request (Subject, Question) and Responses sections (image 83; per help text the same sections appear on the create form). Evidence: img/projects-82-procore-rfi-create-general-information.png, img/projects-83-procore-rfi-detail-official-response-closed.png
- [ ] **PRJ-142** [Procore] Number, Due Date, RFI Manager, Assignees and Distribution List are marked required. Evidence: img/projects-82-procore-rfi-create-general-information.png
- [ ] **PRJ-143** [Procore] Status and Ball In Court are shown read-only on the form (Draft and the RFI Manager while drafting). Evidence: img/projects-82-procore-rfi-create-general-information.png
- [ ] **PRJ-144** [Procore] The form records Received From, Responsible Contractor, Specification, Location (tiered), Drawing Number, Sub Job, Cost Code, Reference and Private. Evidence: img/projects-82-procore-rfi-create-general-information.png
- [ ] **PRJ-145** [Procore] Schedule Impact and Cost Impact are selects that a company fieldset can make required (shown required in this company; the default required set is Number, Subject, Assignees, Due Date, Question and RFI Manager). Evidence: img/projects-82-procore-rfi-create-general-information.png, img/projects-86-procore-rfi-configurable-fieldset.png
- [ ] **PRJ-146** [Procore] Linked drawings are listed under Links > Drawings as links. Evidence: img/projects-82-procore-rfi-create-general-information.png, img/projects-84-procore-rfi-open-no-responses-return-court.png
- [ ] **PRJ-147** [Procore] The create form footer has Cancel, Save as Draft and Save as Open. Evidence: img/projects-82-procore-rfi-create-general-information.png
- [ ] **PRJ-148** [Procore] The responses area shows "There Are No Responses to Display Right Now" and Add Response when empty. Evidence: img/projects-82-procore-rfi-create-general-information.png, img/projects-84-procore-rfi-open-no-responses-return-court.png
- [ ] **PRJ-149** [Procore] An open RFI offers a "Return to RFI Manager's Court" button. Evidence: img/projects-84-procore-rfi-open-no-responses-return-court.png
- [ ] **PRJ-150** [Procore] The RFI detail header has Create Revision, Edit, Create (related items) and Export. Evidence: img/projects-83-procore-rfi-detail-official-response-closed.png
- [ ] **PRJ-151** [Procore] The RFI detail has tabs General, Related Items, Emails and Change History with counts. Evidence: img/projects-83-procore-rfi-detail-official-response-closed.png
- [ ] **PRJ-152** [Procore] Each response shows author, company and timestamp; official responses carry an OFFICIAL RESPONSE tag. Evidence: img/projects-83-procore-rfi-detail-official-response-closed.png
- [ ] **PRJ-153** [Procore] A closed RFI shows a Closed pill with the closing date and time. Evidence: img/projects-83-procore-rfi-detail-official-response-closed.png
- [ ] **PRJ-154** [Procore] A revision shows the previous request and official response with Copy to Current buttons. Evidence: img/projects-33-procore-rfi-detail-desktop-phone.png, img/projects-38-procore-rfi-revision-copy-to-current.png
- [ ] **PRJ-155** [Procore] Admins can set which fields are required, optional or hidden, and add custom fields, through a fieldset. Evidence: img/projects-86-procore-rfi-configurable-fieldset.png
- [ ] **PRJ-156** [Procore] RFI email settings have a default distribution, overdue reminder toggle and an event × role matrix with Reset to Default. Evidence: img/projects-85-procore-rfi-email-settings-matrix.png
- [ ] **PRJ-157** [Procore] "Draft an RFI with AI (Beta)" in Assist drafts an RFI question from a short request. Evidence: img/projects-37-procore-rfi-assist-draft.png
- [ ] **PRJ-158** [Procore] On the phone the RFI list shows revision, Ball in Court, due date and a due-status pill (Due in > 7 days, Due within 7 days, Overdue). Evidence: img/projects-34-procore-ios-rfi-list.png
- [ ] **PRJ-159** [Procore] On the phone the RFI detail shows the question and an OFFICIAL RESPONSE card with attachments. Evidence: img/projects-35-procore-ios-appstore-rfi-official-response.png
- [ ] **PRJ-160** [Procore] On the phone a response can be marked official with a toggle. Evidence: img/projects-39-procore-ios-rfi-mark-official-toggle.png
- [ ] **PRJ-161** [Procore] A drawing markup can be linked to a draft RFI and shows a "Draft RFI" tag on the sheet. Evidence: img/projects-87-procore-drawing-draft-rfi-pin.png

### Schedule

- [ ] **PRJ-162** [BT] The schedule has tabs Schedule, Baseline and Workday Exceptions. Evidence: img/projects-71-buildertrend-gantt-view-toolbar.png
- [ ] **PRJ-163** [BT] A banner warns when the schedule is offline and hidden from subs and clients. Evidence: img/projects-71-buildertrend-gantt-view-toolbar.png
- [ ] **PRJ-164** [BT] The schedule switches between Calendar, List and Gantt views. Evidence: img/projects-71-buildertrend-gantt-view-toolbar.png
- [ ] **PRJ-165** [BT] The toolbar has a Schedule Offline/Online toggle, More Actions, Filter and New Schedule Item. Evidence: img/projects-71-buildertrend-gantt-view-toolbar.png, img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png
- [ ] **PRJ-166** [BT] The Gantt toolbar has a zoom select (Day/Week), Today, and Phases, Critical Path and Baseline toggles. Evidence: img/projects-71-buildertrend-gantt-view-toolbar.png, img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png
- [ ] **PRJ-167** [BT] The Gantt groups items into collapsible phases with summary bars. Evidence: img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png
- [ ] **PRJ-168** [BT] The Gantt draws dependency connectors between items and a vertical today line. Evidence: img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png
- [ ] **PRJ-169** [BT] Hovering a Gantt bar shows a card with dates, completion, work days and assignee. Evidence: img/projects-102-buildertrend-schedule-gantt-grid-dependencies.png
- [ ] **PRJ-170** [BT] Clicking a dependency line asks to break the link with Cancel and Break. Evidence: img/projects-70-buildertrend-gantt-remove-link.png
- [ ] **PRJ-171** [BT] The calendar shows multi-day bars coloured by phase and "+ n more" when a day overflows. Evidence: img/projects-101-buildertrend-schedule-calendar-bars.png
- [ ] **PRJ-172** [BT] The calendar marks non-working days and highlights days while dragging to create an item. Evidence: img/projects-68-buildertrend-schedule-calendar.png
- [ ] **PRJ-173** [BT] A schedule item has Title, Display Color, Assignees, Start Date, Work Days, computed End Date and an Hourly toggle. Evidence: img/projects-69-buildertrend-schedule-item-form.png
- [ ] **PRJ-174** [BT] The baseline shows who set it and when, expected vs actual dates and slips in workdays and schedule days. Evidence: img/projects-72-buildertrend-schedule-baseline.png
- [ ] **PRJ-175** [BT] Moving an item on an online schedule asks whom to notify and records a shift reason and notes. Evidence: img/projects-73-buildertrend-schedule-notify-shift-reason.png
- [ ] **PRJ-176** [BT] Turning the schedule online shows a confirmation listing what changes (notifications sent, subs and client can see items). Evidence: img/projects-74-buildertrend-schedule-online-confirm.png
- [ ] **PRJ-177** [Procore] A WBS-style Gantt shows % complete rings and status pills in the grid and Today and Export in the toolbar. Evidence: img/projects-40-procore-schedule-gantt.png

### Warranty and observations

- [ ] **PRJ-178** [BT] A warranty claim has Claim # (auto-assign), required Title, Category (Add/Edit), Priority, Problem Description and Internal Comments. Evidence: img/projects-75-buildertrend-warranty-claim-form.png
- [ ] **PRJ-179** [BT] A saved claim shows Service Appointments with the empty state "No service appointments have been scheduled" and Log Completed Service / Schedule Service Appointment. Evidence: img/projects-77-buildertrend-warranty-service-empty.png
- [ ] **PRJ-180** [BT] A service appointment has Assigned to, Service on, Start/End Time, notes to sub and internal notes, acceptance requests to sub and client, and Final Work Approval. Evidence: img/projects-76-buildertrend-warranty-service-appointment.png
- [ ] **PRJ-181** [Procore] Observations list has List, Grouped by Type and Recycle Bin tabs, Bulk Actions and Edit/View per row. Evidence: img/projects-41-procore-observations-list-mobile-create.png
- [ ] **PRJ-182** [Procore] On the phone an observation is created with Title, required Type, Camera/Library/Files attachments, status chip and Create. Evidence: img/projects-41-procore-observations-list-mobile-create.png
- [ ] **PRJ-183** [Procore] Inspection checklist items are answered on the phone with ✓, × and NA buttons. Evidence: img/projects-42-procore-inspections-desktop-mobile.png

### Phone app and tablet

- [ ] **PRJ-184** [Procore] The phone app has a bottom tab bar whose set varies by app version (for example Tools, Drawings, Camera, Conversations; or Overview, Tools, Drawings, Camera, Conversations). Evidence: img/projects-28-procore-ios-appstore-my-open-items.png, img/projects-33-procore-rfi-detail-desktop-phone.png, img/projects-34-procore-ios-rfi-list.png
- [ ] **PRJ-185** [Procore] Tool lists have an orange + floating button. Evidence: img/projects-34-procore-ios-rfi-list.png, img/projects-92-procore-ios-punch-empty-no-items.png, img/projects-93-procore-ios-punch-list-all-bic-status.png
- [ ] **PRJ-186** [Procore] My Open Items on the phone lists items from all tools with search, sort and filter chips and status pills. Evidence: img/projects-28-procore-ios-appstore-my-open-items.png
- [ ] **PRJ-187** [Procore] The tablet shows My Open Items full width with more filter chips. Evidence: img/projects-44-procore-ipad-my-open-items.png
- [ ] **PRJ-188** [Procore] The phone daily log shows the date with previous/next arrows, a Calendar View link and one row per log section. Evidence: img/projects-100-procore-ios-dailylog-sections-list.png
- [ ] **PRJ-189** [Procore] The phone daily log has a floating Complete Day button. Evidence: img/projects-23-procore-ios-dailylog-complete-day.png
- [ ] **PRJ-190** [Procore] The phone shows logged log types with check marks and a Logged confirmation. Evidence: img/projects-24-procore-ios-appstore-dailylog-types.png
- [ ] **PRJ-191** [Procore] The phone camera has album selection, zoom, 360°/Markup/Photo modes and tagging icons. Evidence: img/projects-103-procore-ios-appstore-camera.png
- [ ] **PRJ-192** [Procore] The leader markets Offline Sync and Dark Mode for the phone app. Evidence: img/projects-43-procore-ios-appstore-offline-dark-mode.png
- [ ] **PRJ-193** [BT] The residential phone app has tabs Home, Schedule, Time Clock, Daily Logs and More, and a + button that opens a Quick Add sheet (photo, files, daily log, to-do, message, receipt). Evidence: img/projects-60-buildertrend-mobile-quick-add.png
- [ ] **PRJ-194** [BT] Adding a daily log on the phone offers Close draft and Save; drafts stay on the device. Evidence: img/projects-61-buildertrend-mobile-add-daily-log-voice.png, img/projects-62-buildertrend-mobile-draft-camera.png
- [ ] **PRJ-195** [BT] The daily log notes field supports keyboard dictation. Evidence: img/projects-61-buildertrend-mobile-add-daily-log-voice.png
- [ ] **PRJ-196** [BT] Phone daily log attachments offer Camera, Choose Media and More. Evidence: img/projects-61-buildertrend-mobile-add-daily-log-voice.png, img/projects-62-buildertrend-mobile-draft-camera.png
- [ ] **PRJ-197** [BT] The phone daily logs list has search and a floating Filters pill. Evidence: img/projects-63-buildertrend-mobile-daily-logs-list-detail.png
- [ ] **PRJ-198** [BT] Phone daily log details show notes, attachments with See All, "Who Was On Site?", comments and related to-dos with Add Related To-Do. Evidence: img/projects-63-buildertrend-mobile-daily-logs-list-detail.png, img/projects-64-buildertrend-mobile-daily-log-comments-related.png
- [ ] **PRJ-199** [BT] The phone daily log detail shows a weather card and custom fields such as Equipment and an Approval checkbox. Evidence: img/projects-78-buildertrend-ios-appstore-daily-log-details.png
- [ ] **PRJ-200** [BT] On the tablet the daily logs list and details show side by side. Evidence: img/projects-80-buildertrend-ipad-daily-logs-split.png

### Buildertrend RFIs and client updates

- [ ] **PRJ-201** [BT] Buildertrend RFIs sit under the Messaging menu with Comments, Messages, Notification History and Surveys. Evidence: img/projects-114-buildertrend-messaging-menu-rfis.png
- [ ] **PRJ-202** [BT] The RFIs list spans open jobs with a Filter and + RFI; creating from the dashboard first asks to Select a Job. Evidence: img/projects-115-buildertrend-rfis-list-select-job.png
- [ ] **PRJ-203** [BT] The RFI form has Title, auto ID #, Assignee, Viewers, Due date (Choose date or Link to Schedule Item with n days Before/After), Reminder, Related, rich-text Question and Attachments. Evidence: img/projects-116-buildertrend-rfi-form.png
- [ ] **PRJ-204** [BT] A saved RFI shows status "Not sent" with Send and Mark complete buttons. Evidence: img/projects-117-buildertrend-rfi-saved-send.png
- [ ] **PRJ-205** [BT] Responses on an RFI each have an Approve link; Approve or Mark complete closes the RFI; a New Answer can reassign the RFI. Evidence: img/projects-118-buildertrend-rfi-responses-approve.png
- [ ] **PRJ-206** [BT] A header popover counts "Updates shared with clients this month" with Client Updates and Daily Logs links. Evidence: img/projects-119-buildertrend-client-updates-counter.png


### Unevidenced (needs a signed-in check)

These behaviours are stated in the leaders' help text but no screenshot in this file shows them. They are not counted in the 206.

- **PRJ-U01** Future dates cannot be opened in the daily log calendar or chosen for a new daily log (Procore calendar help; Buildertrend mobile help says "Daily Logs cannot be created on a future date").
- **PRJ-U02** A daily log cannot be completed unless it has at least one entry other than weather or photos, and all pending entries are approved or rejected (Procore help).
- **PRJ-U03** "Complete & Distribute" emails the completed log to the Default Distribution and is hidden when the list is empty (Procore help).
- **PRJ-U04** Hovering the People icon on a calendar day shows Total Hours split by Manpower, Daily Construction Report and Timecards (Procore help).
- **PRJ-U05** The calendar side panel has forward/back arrows, Complete Day (Complete Only / Complete & Distribute), Re-Open Day and View Day (Procore help).
- **PRJ-U06** The "Missing Companies" banner lists companies present yesterday but absent today and creates pending entries for them (Procore help).
- **PRJ-U07** Collaborator users see only their own (or their company's) entries and their entries stay Pending until approved (Procore help).
- **PRJ-U08** Daily Log settings: section toggles with drag-to-reorder; Manpower default hours; zero hours on copy; employees in Company dropdown; manpower categories with colour; delay categories; hide weather in PDF (Procore help).
- **PRJ-U09** Segments allow several daily logs on one day, with a segment selector in the sticky toolbar (Procore help).
- **PRJ-U10** Ticking Delay on an observed-weather entry sends a weather-delay alert by phone call or email (Procore help).
- **PRJ-U11** Punch list desktop list: My Items / All Items tabs, dashboard charts (Status, Items by Company, Average Response Time, Total Overdue) that follow filters and filter on click (Procore help).
- **PRJ-U12** Punch list Configure: row height Small / Medium / Large and column toggles (Procore help).
- **PRJ-U13** Shift-click on a second column header adds a secondary sort shown by numbers 1 and 2 (Procore help).
- **PRJ-U14** Punch bulk actions: Edit (with "Clear all Assignees"), Delete to Recycle Bin, Retrieve, Close, Reopen; options disabled when not permitted (Procore help).
- **PRJ-U15** Yellow "Unsent Draft Items / Unsent Initiated Items" banners with Send All Items and Send Only My Items; Date Notified updates when sent (Procore help).
- **PRJ-U16** When the ball is in the viewer's court, a yellow banner on the punch item offers role-specific responses and Submit (Procore help).
- **PRJ-U17** Only the Final Approver (at Ready to Close), the manager or an admin can close a punch item; a Standard creator can close only from Draft or In Dispute (Procore help).
- **PRJ-U18** Overdue punch items are red in the list; assignees get daily overdue emails for 45 days (Procore help).
- **PRJ-U19** Quick Capture: up to 60 seconds per recording, Review [#] Items, title from first words, trade detected from speech, Send to Punch (Procore iOS help).
- **PRJ-U20** RFI numbers cannot be duplicated; required to save as Open: Number, Subject, Assignees, Due Date, Question (Procore help).
- **PRJ-U21** Standard users without the manager permission only see Send for Review when creating an RFI (Procore help).
- **PRJ-U22** Ball In Court shifts automatically: to assignees when opened, to the RFI Manager after all required responses; Forward for Review hands it to one reviewer and back (Procore help).
- **PRJ-U23** Replying to an RFI notification email adds a response to the RFI (Procore help).
- **PRJ-U24** Closing a Draft RFI gives "Closed-Draft"; reopening returns it to Draft (Procore help).
- **PRJ-U25** Private RFIs are visible only to role members and admins (and same-company users with a granular permission) (Procore help).
- **PRJ-U26** RFI filters persist between sessions until Clear All; search covers Number, Subject, Question, Response (Procore help).
- **PRJ-U27** Buildertrend daily logs record read receipts per viewer and allow reactions (help text; the "Seen by" chip is evidenced, the per-viewer list is not).
- **PRJ-U28** Buildertrend daily log drafts are accessible only on the device that started them (help text; the tip is evidenced in img/projects-62, the behaviour itself needs a device check).
- **PRJ-U29** Buildertrend schedule items linked by predecessors move together; lag/lead in days (help text).
- **PRJ-U30** The web Quick Create menu lists item types (Procore); exact list not seen.
- **PRJ-U31** Toast "Your note was successfully added" after adding a project note (seen only at very small size in a video frame).
- **PRJ-U32** Dark mode on the web apps of either leader.
- **PRJ-U33** [Procore] RFI status "Closed – Revised" for an RFI superseded by a revision; revisions on by default for projects created after 23 Sep 2025 (help "Revise an RFI").
- **PRJ-U34** [Procore] AI Shortcuts (Summarize, Translate, Extract details) on RFIs, submittals and daily logs (10 Nov 2026).
- **PRJ-U35** [Procore] Project Overview admin-standardised card layout (16 Jun 2026) and the "Recently Changed Items" card (15 Dec 2026).
- **PRJ-U36** [Procore] Create Project form with project template (copies tools, settings, directory) and stage.
- **PRJ-U37** [Procore] Project Directory: companies and people that feed every picker; add person/company, permission template.
- **PRJ-U38** [Procore] Daily Log: attach existing photos from the Photos tool (13 Oct 2026); reason required to reject a collaborator entry; bulk reject on mobile; new custom field types (15 Dec 2026).
- **PRJ-U39** [BT] Client Portal: the client sees shared daily logs, schedule, photos, change orders, selections, warranty claims and tasks assigned to them.
- **PRJ-U40** [BT] Client Updates: weekly owner updates, AI-drafted since 29 Sep 2026 from logs, schedule, change orders and invoices.
- **PRJ-U41** [BT] Tasks: admin setting to require all subtasks complete before the parent; CSV import; tasks created from the All Jobs list go to a "General" job.
- **PRJ-U42** [BT] Subs can submit RFIs from their portal and are alerted when a reply is posted.
- **PRJ-U43** [Procore] Lookahead schedules (the selector is visible in img/projects-40, behaviour not captured).

---

## 6. India / interior-fit-out notes (adaptations, not leader behaviour)

These notes say where the leaders' behaviour above has to change for Indian interior-design and architecture firms. They are recommendations for ArchCRM's builders, kept apart from the leader description.

1. **Phases.** Buildertrend's Gantt groups a renovation into phases (Drywall & Paint, Carpentry, Flooring/Tile, Demo & Rough Ins, Finish: img/projects-102). Indian fit-out jobs use a similar but differently named sequence: Site survey and measurement, Demolition / civil, MEP (electrical, plumbing, HVAC, data), False ceiling (gypsum / grid), Carpentry and modular (wardrobes, kitchen), Flooring and tiling, Painting and polishing, Soft furnishings, Deep cleaning and Handover. Ship these as the default phase template, editable per firm.
2. **Daily report sections.** Of Procore's 21 sections, Indian site supervisors mainly need Manpower (by labour contractor and trade: mason, carpenter, electrician, plumber, painter, helper), Deliveries (material receipt against PO, challan number instead of tracking number), Work done / Notes, Photos, Delays (with categories such as Material not received, Client decision pending, Power cut, Labour shortage, Rain, Society permission), and Visitors (client and designer site visits). Default the others off, as Procore lets admins do.
3. **Labour contractor attendance.** Procore's Manpower row is "Company × Workers × Hours". In India the company is usually a labour contractor (thekedar) and payment is per head per day (headcount × daily wage) or per piece. Keep Workers and Hours but add an optional daily-rate field per contractor so the log can roll into labour cost; keep the + / − steppers (img/projects-90) because supervisors enter counts on a phone.
4. **WhatsApp as the client channel.** Buildertrend shares a daily log with the client through its portal and email (Share: Client, Notify Users: img/projects-57). Indian clients expect the update on WhatsApp: a "Share to WhatsApp" action on a published daily log should send the title, a short note and 3 to 6 photos (or a link to a read-only page) to the client's WhatsApp number. Keep the per-audience Share checkboxes so internal notes never go to the client.
5. **Photos first.** Indian site updates are photo-led. Buildertrend's feed card (photo mosaic, reactions, Seen by: img/projects-56) suits this better than Procore's table layout; use the feed as the client-facing view and the per-section form as the supervisor's entry view.
6. **Weather.** Procore and Buildertrend pull weather by job address / ZIP. For Indian sites use the PIN code and a provider with Indian coverage; show temperature in °C; "Rain" should be a first-class delay type because monsoon stoppages are common.
7. **Snag list at handover.** Use Procore's roles (manager, assignee, final approver) but simplify the 9 statuses for small firms to Open, In progress, Ready for check, Closed, plus Disputed, unless the firm turns on the full workflow. Snags are usually raised by the designer or client during the handover walk-through, with a photo and a room name; Location should default to a room list (Living, Kitchen, Master Bedroom, Toilet 1…) rather than multi-tier building/floor codes.
8. **RFIs.** Small Indian firms rarely use the word "RFI". The same flow serves "site queries" from the contractor to the designer (for example a drawing clash or a missing detail). Keep Ball In Court and official response; rename the tool label to "Site queries (RFIs)"; keep Schedule Impact and Cost Impact because a query often turns into a variation (change order) priced in INR.
9. **Money and numbers.** Any money shown on these screens (contract price, job running total, added cost on warranty, cost impact) must use INR with lakh/crore grouping (₹12,34,567) and GST-inclusive / exclusive labels where the amount feeds an invoice.
10. **Names and language.** Supervisor and labour names are often Hindi or regional; search must be accent- and transliteration-tolerant. Daily log notes should accept voice dictation in Hindi and English (Buildertrend relies on device dictation: img/projects-61).
11. **Phone-first and patchy data.** Procore's offline downloads and check marks (img/projects-93) and Buildertrend's device drafts (img/projects-62) both matter more on Indian sites with poor signal: entries must save locally and sync later with a visible "pending upload" state.
12. **Working days.** Buildertrend's work-day chips (img/projects-49) must allow six-day weeks (Monday to Saturday is standard on Indian sites) and festival holidays (Diwali, Holi, regional holidays) as workday exceptions.

---

## 7. Open questions and unverified items

1. A desktop screenshot of Procore's modernised Punch List list view (released 10 Nov 2026, with dashboard charts) was not found publicly; its exact layout is described from help text only.
2. Procore's web Quick Create menu contents were not captured.
3. Procore's Daily Log calendar on the web was described from help text and a help-centre figure of day cells; the full month page and side panel were not captured.
4. Buildertrend RFIs are now covered (2.10.7); its RFI list columns beyond Job, ID and Title were not captured.
5. Buildertrend Tasks are covered from the help centre (2.9); the mobile Tasks screens and the new Buildertrend mobile app announced 29 Sep 2026 were not captured.
6. Buildertrend change orders live at /help-article/change-order-overview/ (the slug tried first was wrong); they belong to the financial module.
7. Several Procore help-centre figures are wireframes with blurred or grey text (captions say so). Behaviour in them is confirmed by the help text, but colours and spacing are not.
8. Loading, error and permission-denied states: only the punch item skeleton (img/projects-94) and empty states (img/projects-07, 77, 82, 92, 99) were captured. Error and permission-denied screens need a signed-in check.
9. Dark mode on the web for both leaders is unverified; Procore advertises dark mode on its phone app only.
10. Keyboard shortcuts beyond Ctrl K for search were not documented for these tools.
