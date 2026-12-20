# Dashboard and reports: research on the leader's real product

**Prepared:** 20 December 2026. **ID prefix:** `RPT`. **Status:** research for build and audit. Nothing here describes ArchCRM's own app.

**Leader:** HubSpot (homepage, dashboards, report cards, dashboard filters and metrics, reports list, report library, custom report builder, report viewer, drill-down, sharing and scheduled email, sales analytics suite, forecast tool, mobile app dashboards).

**Secondary:** Salesforce Lightning dashboards (dashboard builder, widget types, "Viewing as" header) and Zoho Books Home dashboard (Total Receivables, Total Payables, Cash Flow, Income and Expense, Top Expenses, Projects, Account Watchlist) for the money side.

**Scope.** This file walks through every screen of HubSpot's reporting area as it appears in HubSpot's own help-centre screenshots (dated 2025 to December 2026), plus the Salesforce and Zoho Books screens that cover what HubSpot does not (a finance home dashboard with receivables and payables, and a dashboard builder with metric widgets). It records labels as the products write them, what each control opens, the states the screenshots show (empty card, "Limited Data", "(No value)", "Autosaved"), and how restrained the real default dashboards are. Each checklist item cites the screenshot that shows it. Behaviour that only appears in help-centre text and not in any screenshot is listed separately under "Unevidenced (needs a signed-in check)".

**A note on visual restraint, because the owner asked.** The real default dashboards are plain. HubSpot's metric row is a row of white cards with a label and one large number, nothing else: no sparkline, no trend arrow, no icon, no colour (`img/dashboard-reports-08`, `-09`). Report cards are white boxes with a title, an info icon, a grey date-range pill ("This Entire Month | Weekly", "In The Last 365 Days"), a small legend, and one chart (`-12`, `-14`). Most HubSpot charts in the screenshots use one or two muted colours (teal, salmon); multi-colour palettes appear only when a breakdown has many values (activity types, pie of companies). Zoho Books' home dashboard uses one blue/amber progress bar, plain green income bars and a single-series area chart (`-51`, `-54`, `-55`). Salesforce shows metrics as one big coloured number with "View Report (...)" underneath (`-48`). None of the three uses gauges or funnels on its default home, and none puts a chart inside every KPI tile. HubSpot does offer donut, pie, gauge and funnel chart types in the builder (`-29`), but those are choices a user makes, not the default look.

---

## 1. Sources checked

All URLs below were opened on 20 December 2026 with a headless browser; screenshots are element captures of the vendor's own figures on those pages. "Last updated" dates are as printed on each page.

| # | Source | URL | What it confirmed | Screenshots taken |
|---|---|---|---|---|
| S1 | HubSpot KB: Manage dashboards (updated 20 Oct 2026) | https://knowledge.hubspot.com/dashboards/manage-your-dashboards | Create dashboard flow (dashboard library, template, prescribed reports with checkboxes, New Dashboard), access options, clone, full screen, delete with "Also delete all reports in this dashboard", Dashboard details side panel, History tab activity log, Set as default, bulk delete, Restore deleted dashboards (14-day report restore), up to 10 favourite dashboards | none (page has no figures) |
| S2 | HubSpot KB: Customize your dashboard (updated 4 Dec 2026) | https://knowledge.hubspot.com/dashboards/customize-your-dashboards | Add content > Report / Image or text / External content / Section (beta); Add reports right panel with My reports / Ready-made reports, drag or + to add; report card three-dot menu; refresh timing (analytics 40 min, custom reports about 2 h, new records 10 to 15 min); View and filter icon then Update existing report / Save as new report; drag to move, drag bottom-right corner to resize; metric row of up to six metrics; colour theme in gear panel; access settings; Request access; "Too many data points requested" over 100 breakdown values | 08, 09, 10, 11, 12, 13 |
| S3 | HubSpot KB: Use dashboard filters (updated 5 Jun 2026) | https://knowledge.hubspot.com/dashboards/use-dashboard-filters | Advanced filters right panel, + Add filter, Recently used properties (three), data-source scoping, info icon listing applied filters, Frequency dropdown and Use Fiscal Year, up to 5 quick filters, multi-property quick filters with label and description, dynamic quick filters (Owners, Date range), filters saved in browser session, URL updates with filters, AND/override rules | 15, 16 |
| S4 | HubSpot KB: Create reports with the custom report builder (updated 16 Nov 2026) | https://knowledge.hubspot.com/reports/create-reports-with-the-custom-report-builder | Create report split button > Custom report; data source picker (Primary/secondary, Dataset tab, Records included panel); association labels; visualisation field limits per chart type; dimensions (grey) vs measures (green); filter tab with groups and Rules; Style tab options; Template tab; Breeze tab with Apply to builder; Actions > Export unsummarized data; Share link Copy; Refresh and "Refresh as I make changes"; Save panel (Don't add / existing / new dashboard, access); 1,000-row limit for non-table charts | 19, 20, 21, 22, 23, 24, 25, 26, 27, 28 |
| S5 | HubSpot KB: Manage reports in your reports list (updated 16 Nov 2026) | https://knowledge.hubspot.com/reports/manage-reports-in-your-reports-list | List/Grid toggle; filters Dashboard, Owner, Last updated, Brand, Assigned, Tags; saved views (+ Add view, 50 max); bulk Delete / Change owner / Manage access / Add to a dashboard / Set brand; favourite star (10 max); row Actions menu; restore deleted reports within 90 days; report access levels | 18 |
| S6 | HubSpot KB: Use a report from the report library (updated 29 Jan 2026) | https://knowledge.hubspot.com/reports/use-a-report-from-the-report-library | Create report opens library; left panel Data source and Visualization filters; search box; Save panel with dashboard choice and access; Save vs Save & add | none (no figures) |
| S7 | HubSpot KB: Use dashboards in the mobile app (updated 19 Oct 2026) | https://knowledge.hubspot.com/dashboards/use-dashboards-in-the-mobile-app | Menu > Dashboards; dashboard switcher at top; All Data date range sheet; Owners/Teams chips; Reset; share icon; tap report to open; Generate Insights; tap KPI value to drill; notes and external content not shown on mobile | 45, 46 |
| S8 | HubSpot KB: Share or export reports and dashboards (updated 16 Nov 2026) | https://knowledge.hubspot.com/dashboard/email-or-export-reports-and-dashboards | Share via > Email panel fields (recurring radio, Internal recipients, Other recipients, Attach downloadable file, subject, message, nickname, schedule Daily/Weekly/Monthly, day, time, capture 2 h before, delivery summary, Preview, Send now / Schedule email); Export as an image with width slider; Manage recurring emails; Share as template (beta); Slack and Google Chat sharing; 100 external emails per day | 16 (figure is on S3) |
| S9 | HubSpot KB: Plan the day with the HubSpot homepage (beta, updated 11 Sep 2026) | https://knowledge.hubspot.com/help-and-resources/use-your-home-page | New homepage (greeting, daily brief cards, "Your day at a glance" side panel with tabs), Customize Home dialog (About you, Daily brief, Side panel), legacy homepage widgets (Meetings, Tasks, Needs attention, Frequently visited, Recent activity, Insights, Team collaboration, Lessons), Customize layout drag panel | 01 to 07 |
| S10 | HubSpot KB: Drill down into dashboard reports (updated 31 Dec 2025) | https://knowledge.hubspot.com/dashboards/drill-down-into-dashboard-reports | Click data point opens dialog with records; click record opens new tab; Group data by property | 17 |
| S11 | HubSpot KB: Create sales reports in the sales analytics suite (updated 4 Dec 2026) | https://knowledge.hubspot.com/reports/create-sales-reports-in-the-sales-analytics-suite | Quick answers; topic list (Activities & leads, Deals, Forecast & revenue); Over time / Totals toggle; About this report tab; filters Date range by, Group by, Select reps, Select teams, Pipeline, Add filter; Copy report URL; Save report; Deal change history categories; pipeline waterfall categories; forecast category report with manual forecast dot | 39, 40, 41, 42 |
| S12 | HubSpot KB: Interact with reports in the report viewer (updated 20 Jul 2026) | https://knowledge.hubspot.com/reports/interact-with-reports-in-the-report-viewer | View and filter icon; viewer regions (title with favourite, search, date property, date range, + More, Advanced filters, summary, visualisation, AI insights, summarized data); right settings panel (Show Metrics, Property, Dimensions, Breakdown by, Frequency, Compared to, Reference Line, Trends, Anomalies, Stacked, Currency, Reset Options, About, Data Quality); Update existing report / Save as new report / Customize / Cancel | 14 |
| S13 | HubSpot KB: Edit report filters (updated 29 Jul 2026) | https://knowledge.hubspot.com/reports/edit-report-filters | Search filter at top left; date property and range dropdowns; + More quick filters with Edit and + Add; Advanced filters; AND within group, OR between groups; Reset; quick controls above chart (Frequency, Currency, Goals) | 35, 36, 37, 38 |
| S14 | HubSpot KB: Compare date ranges in the custom report builder (updated 12 Jun 2026) | https://knowledge.hubspot.com/reports/compare-date-ranges-in-the-custom-report-builder | Date part vs Frequency; Compare by channel; Edit date comparison popover (Filter period, Use fiscal year, Break down by, Custom periods); rules when Compare by is used | 31, 32, 33 |
| S15 | HubSpot KB: Understand the custom report builder | https://knowledge.hubspot.com/reports/understand-the-custom-report-builder | "(No value)" row and Report Total row; Unsummarized data / Summarized data toggle; Edit field with Sort and Limit (Top N by measure); chart type grid; Compare by | 29, 30, 34 |
| S16 | HubSpot KB: Use the forecast tool (updated 7 Aug 2026) | https://knowledge.hubspot.com/forecast/use-the-forecast-tool | Sales > Forecast; Deal stage / Forecast category tabs; Pipeline and Close Date dropdowns; team summary (Goal, Closed Won, Gap, Forecast Submission); table columns; Submit panel with History tab; delete submission; mobile forecast | 43, 44 |
| S17 | Apple App Store: HubSpot app listing | https://apps.apple.com/us/app/hubspot-crm/id1107711722 | Phone home screen with greeting and suggested actions, bottom tab bar (Home, Contacts, Deals, Tasks, search), Breeze button | 47 |
| S18 | Salesforce Trailhead: Reports & Dashboards for Lightning Experience, unit "Visualize your data with dashboards" | https://trailhead.salesforce.com/content/learn/modules/lex_implementation_reports_dashboards/lex_implementation_reports_dashboards_visualizing_data | Dashboard builder (+ Widget > Chart or Table / Text / Image, + Filter, undo/redo, gear, Save, Done), metric widgets, grid placeholders when dragging, Add Widget dialog (Report, Display As types, Value, Sliced By, Display Units, Show Values, Show Percentages, Combine Small Groups into "Others"), viewer header "As of [date time] · Viewing as [user]", expand icon, "View Report (...)" link, dynamic dashboards ("View Dashboard As") | 48, 49, 50 |
| S19 | Zoho Books help (India): Home | https://www.zoho.com/in/books/help/home/ | Home tabs (Dashboard, Getting Started, Announcements, Recent Updates); panels Total Receivables, Total Payables, Cash Flow, Income and Expense, Top Expenses, Projects, Bank and Credit Cards, Account Watchlist; + New menus; overdue ageing buckets; period menus; Accrual/Cash toggle; click-through to AR/AP ageing and P&L | 51 to 60 |
| S20 | Search-result summaries only (page not opened as a whole) | https://knowledge.hubspot.com/dashboards/use-dashboards-in-the-mobile-app (other version), Salesforce dashboard filters cheat sheet https://resources.docs.salesforce.com/206/latest/en-us/sfdc/pdf/salesforce_dashboard_filters_cheatsheet.pdf | Mobile "+ AI Report" button (unverified: not in the version I opened); Salesforce: up to 3 dashboard filters, dashboards open with no filter applied, filters not applied in scheduled emails (unverified) | none |

Not checked: HubSpot dark mode for the web app (no screenshot found; treated as unverified), help.salesforce.com articles (JavaScript app, not opened), YouTube walkthroughs (not needed once KB figures covered every main screen).

---

## 2. Screen-by-screen walkthrough (HubSpot)

### 2.1 Global placement and navigation

- Reporting lives under the main left navigation: **More > Reporting > Dashboards** and **More > Reporting > Reports** (if "More" is not shown, Reporting is a top-level item). Every HubSpot KB article in this module starts from one of those two paths.
- **Home** is a separate entry (house icon at the top of the left navigation). It is not a dashboard; it is a personal "plan the day" page.
- Sales-specific analytics sit in two more places: **Reporting > Reports** left sidebar "Analytics suites" (Sales > Activities & leads / Deals / Forecast & revenue), and **Sales > Forecast** for the forecast tool.
- The user's **default dashboard** is what opens when they go to Reporting > Dashboards. A "Default" pill sits next to the dashboard name (`-08`).

### 2.2 Homepage (new, beta) and legacy homepage

**Purpose.** A personal start page: today's meetings and tasks, items needing attention, recent work, and a few numbers. It is not where charts live.

**New homepage layout** (`-01`):
- Top left: date line in small grey text ("Wednesday, August 19").
- Large serif greeting heading ("Welcome, Barry. Let's get you connected.").
- Top right: **Customize Home** text button and a square icon button that collapses or shows the right side panel.
- Main column: stacked cards. Onboarding card ("Get ready to close deals", body text, black pill button "+ Finish setup", illustration on the right). Then "Prepare for 3 high-value meetings today" card with a calendar icon, info icon and three-dot menu, an orange-bordered tip strip ("Tip: Turn on Notetaker ..."), and meeting rows: time ("9:00 AM"), underlined meeting name, and pills "Starting soon" (lilac) and "$3k deal" (green).
- Right panel **"Your day at a glance"** with tabs **Overview / Meetings / Tasks / ...**. The Overview tab is a vertical list of big numbers with a label under each: "3 Meetings", "0 Tasks", "12 Activities". No charts, no icons.
- KB text lists the tabs in the side panel as Meetings, Tasks, Deals, Metrics, Activities, Campaigns, Tickets; each has filter dropdowns and a link to the tool.

![New HubSpot homepage: greeting, daily brief cards and the "Your day at a glance" panel of plain numbers. Source S9.](img/dashboard-reports-01-hs-home-new-homepage.png)

**Customize Home dialog** (`-02`): modal titled "Customize Home" with close X. Left vertical nav: **About you**, **Daily brief**, **Side panel** (each with an icon). About you shows "Your home page is personalized based on your role and how you work." and a textarea "How you'll use Home". Footer: **Cancel** (text) left, **Save** (black pill) right. KB: Daily brief has a toggle per feed; Side panel lets you drag tools to reorder and click an eye icon to hide or show each.

![Customize Home dialog with About you, Daily brief and Side panel tabs. Source S9.](img/dashboard-reports-02-hs-home-customize-dialog.png)

**Legacy homepage** (`-03` to `-07`): a vertical stack of widgets.
- Header: date ("Thursday, January 29, 2026"), "Good morning, Reed", and a **Customize** link with gear icon at the top right.
- **Meetings • 1** widget: + (create meeting), < Jan 29 > date stepper; meeting row with location pin icon, "10:00 - 10:30 AM", name, "✦ Prep" and "Join" buttons (Join is greyed until the meeting is live).
- **Tasks • 1** widget: + (create task), **Open / Completed** segmented toggle; task row with round check circle, title, priority pill "Med", due date "Feb 3".
- **Needs your attention · 2 items**: rows with a red warning icon, age ("4 hours ago"), message ("You have 2 workflows with issues to review."), an action button ("Review issues", "Reconnect accounts") and an X to dismiss.
- **Recent activity**: horizontal cards with object type and a status pill (Task "Not Started", Contact "Opportunity", Marketing email "Published"), underlined record name, "You edited 15 days ago", optional "Summarize performance" button.
- **Insights**: left list of insight titles with "Load more insights" button, right chart preview ("In The Last 90 Days | Weekly").
- **Customize layout** right panel: intro text and draggable rows (drag handle, name, dropdown caret): Meetings, Tasks, Activity Feed, Metrics, Needs attention, Recent activity.

![Legacy homepage Meetings and Tasks widgets with date stepper, Open/Completed toggle, priority pill. Source S9.](img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png)
![Needs your attention widget: action buttons and dismiss X. Source S9.](img/dashboard-reports-04-hs-home-needs-attention.png)
![Recent activity cards with status pills. Source S9.](img/dashboard-reports-05-hs-home-recent-activity.png)
![Insights widget: list on the left, one chart on the right. Source S9.](img/dashboard-reports-06-hs-home-insights.png)
![Customize layout panel: drag widgets into order. Source S9.](img/dashboard-reports-07-hs-home-customize-layout-panel.png)

### 2.3 Dashboard canvas (Reporting > Dashboards)

**URL pattern.** `app.hubspot.com/reports-dashboard/<portalId>/view/<dashboardId>`; applied filters are added to the URL as query parameters (S3 says the URL updates automatically when filters are applied, and copying it shares the filtered view). Exact path from memory: unverified.

**Header row** (`-08`, `-10`, `-12`):
- Left: **star** (favourite) icon, **dashboard name** in large bold text with a caret. Clicking the name opens a dropdown to switch dashboards (S2 repeats "click the name of the current dashboard, then select the dashboard"). A lilac **Default** pill shows when it is your default.
- Right, in order: **Manage dashboards** (bold text link, opens the dashboard library list), **Create dashboard** (outline button), **Actions ▾** (outline), **Share ▾** (outline), **Add content ▾** (black filled button; older screenshots label it "Add report ▾"), and a square **gear** icon button (dashboard settings and access panel).
- KB lists Actions items: Clone, Full screen view, Delete, Dashboard details, History, Set as default, Share as template (beta), Share to Slack. Share items: Email this dashboard, Manage recurring emails.
- Add content items: Report, Image or text, External content, Section (beta).

**Filter bar** (second row, grey background):
- **✎ Quick filters** (or "+ Quick filters" when none exist) at left, then each quick filter as a bold label with ⚡ icon and caret (for example "⚡ Teams ▾", "⚡ Owners ▾" — the lightning marks a dynamic quick filter).
- A vertical divider, then **Advanced filters** with a sliders icon.
- Then **Metrics ▾** (show or manage the metric row), **✓ Autosaved** status, and a **refresh** (circular arrows) icon button.
- In the older layout the right end shows **Assigned: Super admins and owner** or **Assigned: Everyone can edit** (the access level, clickable).

**Metric row** (`-08`, `-09`): up to six white cards in a row under the filter bar, each with a small bold label ("Average days to close", "Open tickets", "Closed won revenue") and one large bold number ("11.5", "25", "$8.75M"). Values are abbreviated ($8.75M). A thin horizontal rule separates the metric row from the report grid. There is no trend arrow, no comparison figure, no sparkline and no icon.

![Dashboard header (star, name, Default pill, Manage dashboards, Create dashboard, Actions, Share, Add content, gear), filter bar with dynamic quick filters, Metrics, Autosaved and refresh, and a plain three-card metric row. Source S2.](img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png)
![The Metrics dropdown button highlighted in the filter bar. Source S2.](img/dashboard-reports-09-hs-dashboard-metrics-button.png)

**Report grid.** A 12-column-like grid of light grey placeholder cells on a grey canvas. Reports are white rounded cards that snap to the cells. When a card is dragged, the target area shows a **dashed black outline** and the card floats above with a shadow (`-12`). Each card has a **six-dot drag handle** left of the title, which is visible on hover in the add-reports flow (`-10`). The **bottom-right corner** shows a dotted triangle resize handle; dragging it left or right changes the width (`-13`, `-14`).

![Dragging a report: dashed outline at the drop target, floating card, grey grid cells. Source S2.](img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png)
![Resizing a report by its bottom-right corner. Source S2.](img/dashboard-reports-13-hs-dashboard-resize-report.png)

**Report card anatomy** (`-11`, `-14`):
- Title (bold, truncates with "..." when long) and an (i) info icon (hover shows description and data source).
- Top-right icon row: **refresh**, **✦ AI** (Breeze insights), **View and filter** (sliders icon), **⋮** menu. In the simpler state only View and filter and ⋮ show.
- Under the title: grey rounded pills: date range and frequency ("This Entire Month | Weekly", "All time", "In The Last 365 Days") and "Filters (2)" when report filters exist.
- Legend line with coloured dots and series names ("(Sum) Amount in company currency", "Revenue goal").
- Chart with axis titles, data labels on bars, and grid lines in light dashed grey.
- Bottom-left (per S3): the report's data source name is shown, used to understand which dashboard filters apply.

**Report card ⋮ menu** (`-11`), in order: Edit in Report Builder, Clone, Rename, Export unsummarized data, Share via, Move, (divider), Change owner, Add to dashboard, Set tags (green "New" badge), Remove from dashboard, Delete. S2 also lists Refresh in this menu.

![Report card with refresh, AI, View and filter and three-dot icons, Filters (2) pill, and the full card menu. Source S2.](img/dashboard-reports-11-hs-dashboard-report-card-menu.png)
![Line chart card: date pill "This Entire Month | Weekly", legend, goal line, resize corner; arrow marks the View and filter icon. Source S12.](img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png)

**Card empty state** (`-10`): grey illustration of a magnifying glass over a plinth, with the text "There is no data to show in this time frame. Try changing the date range." The card keeps its title and info icon.

**Add reports panel** (`-10`): opened by Add content > Report. Right side panel titled **Add reports** with a purple **Beta** pill and close X. Search box "Search reports". Tabs **My reports** / **Ready-made reports** (KB: Ready-made includes AI-suggested reports). List/grid toggle. Each row: six-dot drag handle, (i), underlined report name (truncated), and "Owner • Last updated: Aug 14, 2025 10:39 AM PDT"; on hover a **+ Add** button appears. Reports can be dragged from the panel onto the grid or added with + Add.

![Add reports panel with My reports / Ready-made reports tabs, + Add on hover, and an empty-state report card on the canvas. Source S2.](img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png)

**Advanced filters panel** (`-15`): right panel grouped by data source ("Contacts — These filters apply to 4 out of 5 reports" with an (i)). Each filter is a row ("Create date is known"); hovering shows a trash icon with a dark tooltip "Remove this filter". Filters inside a source are joined with "and". S3 adds: + Add filter opens a property search that shows match counts per data source and a "Recently used properties" section (three most recent); a **Frequency** dropdown and **Use Fiscal Year** checkbox; a **Quick filters** tab with "+ Add quick filters".

![Advanced filters panel: filter scoped to Contacts reports ("apply to 4 out of 5 reports"), remove-filter tooltip. Source S3.](img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png)

**Refresh behaviour (text, S2):** dashboard data is not live. Analytics reports update every 40 minutes; custom-builder reports refresh about every two hours; new records take 10 to 15 minutes. The header refresh icon refreshes all; ⋮ > Refresh refreshes one report. The label "Refreshed just now" shows when the refresh ran.

**Permissions (text, S1, S2):** Super Admins and users with the Reports & dashboards permission can edit every dashboard. Others see only dashboards they own or can access. A user without access sees a **Request access** button that emails the owner. Dashboard access does not override report, object or field permissions; a user may see a partial or blank report.

**Limits (text, S2, S4):** a dashboard cannot load a report with more than 100 values in the Break down by field; the card shows "Too many data points requested". Notes and external content count toward the per-dashboard report limit.

### 2.4 Share a dashboard: Email this dashboard panel

Opened from **Share ▾ > Email this dashboard** (`-16`). Right panel with a coloured header bar "Email this dashboard" and close X. Fields in order:

1. **Is this a recurring email?** radio: "No, this email will only be sent once" (default) / "Yes, this is a recurring email".
2. **Internal recipients \*** multi-select of users, shown as chips "Name (email) ×".
3. **Other recipients** (i) free text (one-time only; domain must be a connected sending domain; 100 per day).
4. **Email subject** (prefilled with the dashboard name).
5. **Message** textarea.
6. **Attach downloadable file** dropdown, default "No attachment" (then a picture of the dashboard is sent instead of a file).
7. **Reports in export**: "Include all reports" (default) / "Include selected reports" (then checkboxes per report).
8. **Dashboard context**: "Send without dashboard filters" / "Send with current dashboard filters" (an (i) tooltip lists the filters currently applied, grouped by data source) / "Send with a filter preset".
9. When recurring: **Email nickname**, **Schedule** (Daily/Weekly/Monthly), **Day of week/month**, **Time of day**; data is captured two hours before; a delivery-date summary appears at the bottom.
10. Footer note "Not getting our emails? Make sure that you've added HubSpot email addresses to your allowlist and turned on your share notifications." Buttons **Send now** (filled), **Preview ↗** (opens a new tab), **Cancel**. With recurring on, the main button reads **Schedule email**.

![Email this dashboard panel: recurring radio, recipients, attachment, reports in export, dashboard context with filter tooltip, Send now / Preview / Cancel. Source S3.](img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png)

**Manage recurring emails** (text, S8): a list of schedules; click nickname to edit; row Actions > Change owner or Delete; delete must happen at least two hours before the next send.

### 2.5 Drill-down: Report details dialog

Clicking a bar, slice or value opens a large modal **Report details** with close X (`-17`):
- Breadcrumb: report name > clicked value ("Ooo Company Deals Value > (No value)").
- "15 rows grouped by: **Select a dimension ▾**" — the dropdown lists every field in the report with its object under it in grey (Company name / Contacts; Amount in company currency / Deals; Deal stage / Deals; Record ID - Contacts).
- Right: **Export unsummarized data** and **Save as report** buttons.
- Table with sortable column headers (sort arrows), the sorted column header tinted lilac, and linked record names with an external-link icon ("Gunter the Penguin (172750417457) ↗"); clicking opens the record in a new tab. Empty cells show "(No value)" or "–".

![Report details drill-down: breadcrumb, row count, Select a dimension grouping menu, Export and Save as report, record links that open in a new tab. Source S10.](img/dashboard-reports-17-hs-drilldown-report-details-dialog.png)

### 2.6 Reports list (Reporting > Reports > My reports)

Layout (`-18`):
- Page title **My reports**, **Actions ▾** at top right.
- Saved view tabs: **All reports**, **Custom reports**, **Favorites**, then **+ Add view (3/50)** and **All views** link.
- Toolbar: **List / Grid** segmented icons, then filter dropdowns **Dashboard ▾ ×**, **Owner ▾ ×** (active filters are shown as grey chips with ×), **Last updated ▾**, **Brand ▾**, **Assigned ▾**, **Tags ▾**; right-side icon buttons (export/download, undo/reset, clone view, save view — the save icon is disabled until something changes). **Clear filters** link under the toolbar.
- Table: checkbox column (header checkbox for select-all), star column, **Name ↕** (info icon then teal link), **Dashboards** (count as an underlined number linking to the dashboards), **Owner ↕**, **Brand** (avatar initials + name), **Assigned**, etc.
- Selecting rows shows bulk actions in the table header: Delete, Change owner, Manage access, Add to a dashboard, Set brand (S5).
- Hovering a row shows **Actions ▾**: Customize, Rename, Clone, Export unsummarized data, Share via, Manage access, Change owner, Set brand, Set tags, Add to dashboard, Delete (S5). Export as an image and Manage recurring shares also appear here (S8).
- Left sidebar (S5): My reports, then analytics suites (Marketing, Sales, Service) each expanding into report topics, and dashboards.

![Reports list: My reports title, view tabs with Add view (3/50), filter chips, list/grid toggle, table with star, Dashboards count, Owner, Brand. Source S5.](img/dashboard-reports-18-hs-reports-list-filters-and-views.png)

### 2.7 Create report menu and report library

**Create report** is a split button at the top right of the reports list, next to the filled **Create dashboard** button (`-19`). The caret opens a menu of cards, each with a title, one-line description and a small grey wireframe thumbnail:
- **Custom report** — "Build a report by choosing your data, filters, and chart."
- **AI-generated report** — "Describe the report you need, then review and edit the draft."
- **Customer journey report** — "Capture a customer's end-to-end journey in a single report."
- **Attribution report** — "Understand interactions leading to new contacts, deals, revenue."

Clicking the main part of **Create report** opens the **report library** (S6, no figure): search at top left, left panel filters **Data source** and **Visualization**, report previews on the right; Save opens the save panel.

![Create report split-button menu with four report types. Source S4.](img/dashboard-reports-19-hs-create-report-dropdown.png)

### 2.8 Custom report builder

**Layout.** Full-page builder. Left column of settings (Data source, Visualization, Data field / or the Configure and Filters tabs with chart grid and channel slots), a centre preview with its own toolbar, and a left-edge tab strip for Data, Filter, Style, Template and Breeze tabs (S4). Top right: **Share link**, **Debug mode** toggle, **Actions ▾**, **Save**.

**Data source picker** (`-20`): a pill field showing selected sources as chips ("Contacts" in blue = primary, "Companies" grey) with a caret. The dropdown has a search box, **Data source / Dataset** toggle chips, a **CRM** section of checkboxes (Contacts, Companies, Deals, Tickets, Segments (Lists), Users, Appointments, Courses ...); the first ticked one gets a **Primary** tag. A right column shows **Records included** (Contacts: 334; Companies: 176 out of 181; "Only companies associated with the selected contacts are included.") and **How records are related**. Footer: **Cancel**, **Clear all**, **Apply**.

![Data source picker: Primary tag, Dataset toggle, Records included and How records are related panel, Cancel / Clear all / Apply. Source S4.](img/dashboard-reports-20-hs-builder-data-source-picker.png)

**Association labels popover** (`-21`): from the ⋮ next to Data source. Title "Choose association labels", explanation and "Learn more ↗", one select per pair (Contacts to Contacts "Student to Parent" with clear ×; Companies to Companies disabled "Select a label"; Contacts to Companies "All Companies" checkbox), **Save** button.

![Association labels popover. Source S4.](img/dashboard-reports-21-hs-builder-association-labels-popover.png)

**Visualization and fields** (`-22`, `-29`, `-30`):
- **Visualization** pill ("Vertical bar ▾", "Table ▾").
- **Data field** with + to add; channel boxes **X-axis**, **Y-axis**, **Break down by**, **Compare by** (i), **Fields** (i). Empty channels read "Drag fields here" in a dashed box or "Add data fields".
- Each field chip has a type icon (# for number, calendar for date, table for dimension), the name ("(Sum) Count of contact", "Create date - Quarter"), a **pencil** (tooltip "Edit field") and **×**. Measures are green chips, dimensions grey.
- **Add data fields** panel: "Search across sources", source chips "Contacts (primary)", "Companies", filter icon.
- **Edit field** popover: Name (with "Reset name" / undo), **Aggregation** (disabled "None" for dimensions, "Distinct count" etc. for measures), **Sort** (Label/Value, Ascending/Descending), **Limit** (Top/Bottom, number, By measure), **Date part** and **Frequency** for date fields, "Use fiscal year" checkbox; **Cancel** / **Apply**.
- **Chart** grid (with "Chart settings" link): about 13 square icon buttons — smart chart (magic wand), vertical bar, horizontal bar, line, scatter, area, donut, pie, KPI (1 in a circle), pivot/table, combination, ... and gauge. The selected type has a highlighted border.

![Edit field popover with Aggregation, opened from the pencil on a Y-axis chip. Source S4.](img/dashboard-reports-22-hs-builder-edit-field-aggregation.png)
![Chart type grid, Value channel, Compare by with Create date, and the Edit date comparison popover. Source S15.](img/dashboard-reports-29-hs-builder-chart-types-compare-by.png)
![Edit field popover with Sort and Limit (Top 50 by Count of contact). Source S15.](img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png)

**Date part, Frequency and Compare by** (`-31`, `-32`, `-33`): editing a date field shows **Date part** (None, Day of week, Month, Quarter ...) and **Frequency** (Monthly ...) and "Use fiscal year". Dragging a date into **Compare by** opens **Edit date comparison**: **Filter period** ("This year to last year"), "Use fiscal year", **Break down by** ("Year"), **Apply / Cancel**. The preview then shows two colours for the two years (2024 salmon, 2025 teal) and the legend "Compare | This year to Last year".

![Date part and Frequency in Edit field. Source S14.](img/dashboard-reports-31-hs-builder-date-part-frequency.png)
![Edit date comparison popover with Filter period and Break down by. Source S14.](img/dashboard-reports-32-hs-builder-edit-date-comparison.png)
![Builder preview: Undo / Redo, refresh icon, "Refresh as I make changes" checkbox, two-year compare bars, Unsummarized / Summarized data toggle. Source S14.](img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png)

**Preview area** (`-26`, `-28`, `-33`, `-34`): toolbar with chart/table toggle icons, **Sort by: Company name by Label | A to Z ▾**, **Show: All data ▾**, **Actions ▾**. Under the chart: **Unsummarized data / Summarized data** toggle and a table. Summarized table: dimension column and measure column with sort arrows, measure values as underlined links (click to drill), a "(No value)" row for records missing the dimension, and a bold **Report Total** row.

![Summarized data table with clickable counts, a "(No value)" row and a Report Total row. Source S15.](img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png)

**Actions menu** (`-26`, `-28`): Export unsummarized data, Undo, Redo, (divider), Refresh, **Refresh as I make changes** (toggle, on by default). Export opens a dialog with name and File format (CSV, XLS, XLSX) and emails a download link when ready. Manual refresh allowed once every 15 minutes.

![Actions menu with Export unsummarized data. Source S4.](img/dashboard-reports-26-hs-builder-actions-menu-export.png)
![Actions menu: Refresh and Refresh as I make changes toggle. Source S4.](img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png)

**Share link** (`-27`): pill button "🔗 Share Link" opens a popover with the builder URL in a read-only box and a **Copy** button; the link carries unsaved changes.

![Share link popover with Copy. Source S4.](img/dashboard-reports-27-hs-builder-share-link-copy.png)

**Template tab** (`-23`): "Template (i)", chips **For you / Contacts / Companies**, a filter icon opening a popover with **Data source** ("All data sources") and **Visualization** ("All visualizations") selects and **Apply**. Below, template cards with a chart thumbnail and title ("Revenue totals in marketing emails").

![Template tab with source chips and the filter popover. Source S4.](img/dashboard-reports-23-hs-builder-template-tab-filter.png)

**Breeze tab** (`-24`, `-25`): an AI chat in the left column. Header "✦ Breeze ▾" and an edit icon; the assistant states what the report will show; a small chart preview; prompt box "Ask Breeze Assistant or @ mention" with +, mic and send. The + menu: Add files, Add to project, Saved prompts, Connectors, Skills, Agents, Create artifact. Footer note "AI-generated content may be inaccurate." KB: click **Apply to builder** to load the AI report into the builder.

![Breeze + menu and disclaimer. Source S4.](img/dashboard-reports-24-hs-builder-breeze-plus-menu.png)
![Breeze chat in the builder with a preview of the proposed report. Source S4.](img/dashboard-reports-25-hs-builder-breeze-chat-apply.png)

**Filter tab (text, S4):** + Add, drag filters in, each filter has a dropdown editor, "Group with another filter", and a **Rules** dropdown for how filters combine. Aggregated measures cannot be filters.

**Style tab (text, S4):** Cumulative, Show data labels, Show record IDs, Stacked, Linear / Logarithmic, Legend position, Color palette (HubSpot themes, brand colours, Pattern Fill for colour-blind users), Y-axis label, Min/Max, Monthly goal line, scatter options, Show markers, Show today, Show totals (donut/pie), combination chart axis types, colour bands (From, To, Color, Add Band).

**Save panel (text, S4):** name, tags, description; Don't add to dashboard / Add to existing dashboard / Add to new dashboard (name and visibility); Next; "Who can access this report?"; Save.

### 2.9 Report viewer (open a report, or View and filter from a card)

**Toolbar** (`-35`, `-36`, `-37`): "< Back" link, star + report title, right buttons **Save ▾**, **Customize**, **Actions ▾**. Filter row: search icon with caret, **Create Date ▾** (date property), **All time ▾** / "This quarter so far ▾" (date range), quick filters such as **Associated company ▾**, **+ More**, divider, **Advanced filters**, divider, **Reset filters**. "+ More" opens a **More filters** popover with **✎ Edit** and **+ Add**, listing added quick filters ("Campaign of last bookin... ▾").

![Report viewer toolbar with search highlighted. Source S13.](img/dashboard-reports-35-hs-report-viewer-toolbar-search.png)
![Date property and date range dropdowns highlighted. Source S13.](img/dashboard-reports-36-hs-report-viewer-date-property-range.png)
![More filters popover with Edit and Add. Source S13.](img/dashboard-reports-37-hs-report-viewer-more-filters-popover.png)

**Advanced filter groups** (`-38`): panel "Filters" with **Discard**. "Group 1" card with clone and trash icons; each filter has property select ("Is Closed Won"), operator select ("is equal to"), value control (True/False segmented), × to remove; "and" between filters with **+ Add filter**; outside the group "or" and **+ Add filter group**.

![Advanced filter groups: AND inside a group, OR between groups. Source S13.](img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png)

**Settings panel (text, S12):** right side panel (pencil toggles it) with Show Metrics, Property, Dimensions, Breakdown by, Frequency, Compared to, Reference Line, Trends, Anomalies, Stacked, Currency, Reset Options; About tab; Data Quality tab. Up to five saved visual configurations per report. Bottom bar: **Update existing report**, **Save as new report**, **Customize**, **Cancel**.

### 2.10 Sales analytics suite

**Quick answers** (`-39`): page title "Sales analytics suite", subtitle "Ready-made sales reports based on best practices". Box "QUICK ANSWERS ◔ Most popular" with **See all (11) ▾**, and pill buttons with a flame icon: "How long does it take reps to close a deal?", "How much revenue is forecasted to close this quarter?", "Which sales reps are hitting their quotas?".

![Sales analytics Quick answers. Source S11.](img/dashboard-reports-39-hs-sales-analytics-quick-answers.png)

**Report preview** (`-40`): **Over time / Totals** segmented toggle, chart type selector ("Horizontal bar ▾" with icon), pills "Last Month", "Filters (5)", and a yellow **Limited Data** pill when data is truncated; legend for activity types (Note, Conversation Session, Email sent to contact, Call, Task, Meeting); stacked horizontal bars per user with totals at the end. Right panel (text): Filters tab (Date range by, Group by, Select reps, Select teams, Pipeline, + Add filter) and About this report tab; Actions > Copy report URL; **Save report**.

![Sales activity report with Over time / Totals toggle and a Limited Data pill. Source S11.](img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png)

**Edit stages dialog** (`-41`): "Edit stages" with X; left "Stages" search, "Pipelines: Any ▾", checkbox list grouped by pipeline; right "Selected stages (14/15)", note "Mark a stage as optional if it can be skipped in this journey.", draggable rows with an **Optional** checkbox and ×; footer **Apply**, **Cancel**, **Clear**.

![Edit stages dialog with drag order and Optional checkboxes. Source S11.](img/dashboard-reports-41-hs-sales-edit-stages-dialog.png)

**Forecast category report** (`-42`): two headline numbers at top in uppercase labels ("FORECASTED TO CLOSE USING THE DEAL AMOUNT $120,000.00", "FORECASTED AGAINST GOAL 400%"), pills "Last Month", "Filters (2)", legend Pipeline / Best case / Commit / Closed won / Total revenue goal (black line) / Manual forecast amount (hollow dot), horizontal bar per deal owner, tooltip with goal and attainment.

![Forecast category report with headline numbers, goal marker and hover tooltip. Source S11.](img/dashboard-reports-42-hs-sales-forecast-category-report.png)

Other sales reports listed (text, S11): Call outcomes, Chats, Completed activities, Email rates, Lead funnel, Meeting outcomes, Prospecting activities, Tasks completed, Team activity timeline, Deal change history (New, No Change, Amount Decreased/Increased, Stage Moved Forward/Backward, Forecast Moved Forward/Backward, Close Date Pushed/Pulled), Deals created, Deal funnel, Deal loss reasons, Deal pipeline waterfall (Created, Pushed, Pulled, Decreased, Increased, Lost, Won), Deal push rate, Deal velocity, Deals won & lost, Sales velocity, Time spent in deal stage, Deal revenue by source, Forecast category, Historical snapshots, Quota attainment, Weighted forecast category, Weighted pipeline forecast.

### 2.11 Forecast tool (Sales > Forecast)

Layout (`-43`): page title "Forecast"; forecast name as a dropdown ("Dunder Mifflin Forecast ▾") with "Measured by: Close Date and Amount"; **Deal stage / Forecast category** segmented tabs; **Pipeline: HS Test pipeline ▾**, **Close Date: Last quarter ▾**; breadcrumb "All Teams >"; summary card with four uppercase labelled numbers **GOAL** (with period "Q2 2025"), **CLOSED WON**, **GAP**, **FORECAST SUBMISSION**; table with columns Name, Goal Attainment (progress bar, "No goals set (i)"), Weighted Pipeline ("$2,000.00 / 1 deal" link), Coverage, Forecast submission. Rows: "All Teams Q2 2025 total", then each team ("First One, 3 members") as a link.

Right panel when Submit/Update is clicked (`-43`, `-44`): **Submit / History** tabs; forecast name and measure; Pipeline; Forecast period ("Q3 2025"); User submission total; **Forecast amount**; **Note** ("What's changed?"); "Submissions for Q3 2025" list with amount, note, date and a trash icon; History tab has < > period arrows, **Forecast Accuracy** section ("N/A" until submissions exist), "No forecast submission history.", "View submissions over time" link; footer **Cancel** and **Submit forecast** / **Update forecast**.

![Forecast tool: Deal stage / Forecast category, team summary GOAL / CLOSED WON / GAP / FORECAST SUBMISSION, History panel with empty states. Source S16.](img/dashboard-reports-43-hs-forecast-tool-team-table-history.png)
![Forecast submission panel with amount, note and past submissions with delete. Source S16.](img/dashboard-reports-44-hs-forecast-submission-panel.png)

---

## 3. Secondary leaders

### 3.1 Salesforce Lightning dashboards

**Viewer** (`-50`): header band with an orange dashboard icon, small "Dashboard" label, dashboard title ("Leads Dashboard"), and the line "As of Mar 30, 2020 1:58 PM · Viewing as Barbara Weinstein". Components are white cards: title top left, expand icon top right, chart, and a link at the bottom "View Report (Leads by Lead Source)". Donut shows the total in the centre (22) and values on segments; legend on the right with the field name as heading.

![Salesforce dashboard viewer: "As of ... · Viewing as ..." header, component with expand icon and View Report link. Source S18.](img/dashboard-reports-50-sf-dashboard-view-header-component.png)

**Builder** (`-48`): name with pencil at top left; top right **+ Widget ▾** (Chart or Table, Text, Image), **+ Filter**, undo, redo, gear (properties), **Save ▾**, **Done**. Metric widgets: title, one huge coloured number ("$4.7M", "$1.8M", "$2.9M"), "View Report (...)" link; hover shows pencil and ×. Dragging a widget shows a move cursor and the grey grid cells. Trailhead: dashboard properties include "View Dashboard As" (the dashboard viewer, or let viewers choose) for dynamic dashboards.

![Salesforce dashboard builder: + Widget menu, + Filter, metric widgets, drag over grid. Source S18.](img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png)

**Add Widget dialog** (`-49`): left settings: Report (with clear), "Use chart settings from report" checkbox, **Display As** icon grid (horizontal bar, vertical bar, stacked, line, donut, metric 123, gauge, funnel, scatter, table), Value ("Record Count"), Sliced By ("Lead Source"), Display Units ("Shortened Number"), Show Values, Show Percentages, Combine Small Groups into "Others"; right live **Preview**; footer Cancel / Add.

![Salesforce Add Widget dialog with live preview. Source S18.](img/dashboard-reports-49-sf-add-widget-dialog.png)

### 3.2 Zoho Books Home dashboard (money side)

**Home tabs** (`-60`): Dashboard, Getting Started, Announcements (count badge), Recent Updates. Header greeting "Hello, [name]" with organisation name.

**Panel style.** Each panel is a white card with a light grey header strip, title, (?) help icon, and a control at the right (+ New, or a period dropdown "This Fiscal Year ▾" in blue). Amounts are prefixed "Rs." in this help-centre organisation.

- **Total Receivables** (`-51`, `-52`, `-53`): "Total Unpaid Invoices Rs.5,319,053.37", a single thin bar split blue (current) and amber (overdue), then two columns **CURRENT** (blue label) and **OVERDUE** (orange label) with large amounts. Overdue has a ▾ that opens ageing buckets 1-15 Days, 16-30 Days, 31-45 Days, Above 45 days with amounts in blue. **+ New** opens New Invoice, New Recurring Invoice, New Customer Payment. Clicking Current or Overdue opens the AR Aging Details By Invoice Due Date report.
- **Total Payables**: same layout with Total Unpaid Bills; + New: New Bill, New Vendor Payment, New Recurring Bill; click-through to AP Aging Details By Bill Due Date.
- **Cash Flow** (`-54`): single-series area chart with dots per month (Apr to Mar fiscal year), y-axis in K; right column: "Cash as on 01 Apr 2024 Rs.100,045.68", "Incoming Rs.0.00 +" (green label), "Outgoing Rs.0.00 -" (red label), "Cash as on 31 Mar 2025 Rs.100,045.68 =" (blue label). Period dropdown: This Fiscal Year, Previous Fiscal Year, Last 12 Months.
- **Income and Expense** (`-55`, `-56`): **Accrual / Cash** segmented toggle; monthly bars, green income and orange expense; footer legend plus "Total Income" (green) and "Total Expenses" (red) amounts and the note "* Income and expense values displayed are exclusive of taxes." Period menu: This Fiscal Year, Previous Fiscal Year, Last 12 Months, Last 6 Months. Clicking bars opens Profit and Loss.
- **Top Expenses** (`-57`): pie with legend of account names and percentages. Period menu adds This Quarter, This Month, Previous Quarter, Previous Month. Clicking a slice opens the transactions.
- **Projects** (`-58`): two tabs styled as big numbers — clock "12:37 UNBILLED HOURS" and receipt "Rs.56090.00 UNBILLED EXPENSES"; project row with a percentage ring, project and client name, "Budget Hours" progress bar; **Show All Projects** link.
- **Bank and Credit Cards**: list of accounts with balance in blue (no screenshot kept; seen on S19).
- **Account Watchlist** (`-59`): account rows with balances; Accrual/Cash dropdown; accounts are added from Chart of Accounts with "Add to the watchlist on my dashboard".

![Zoho Books Total Receivables: one split bar, CURRENT and OVERDUE. Source S19.](img/dashboard-reports-51-zoho-total-receivables.png)
![Receivables + New menu. Source S19.](img/dashboard-reports-52-zoho-receivables-new-menu.png)
![Overdue ageing buckets dropdown. Source S19.](img/dashboard-reports-53-zoho-receivables-overdue-buckets.png)
![Cash Flow: opening, incoming, outgoing, closing. Source S19.](img/dashboard-reports-54-zoho-cash-flow.png)
![Income and Expense with Accrual / Cash toggle and tax note. Source S19.](img/dashboard-reports-55-zoho-income-expense-accrual-cash.png)
![Period dropdown on Income and Expense. Source S19.](img/dashboard-reports-56-zoho-income-expense-period-menu.png)
![Top Expenses pie. Source S19.](img/dashboard-reports-57-zoho-top-expenses.png)
![Projects panel: unbilled hours and expenses, budget hours bar. Source S19.](img/dashboard-reports-58-zoho-projects-unbilled.png)
![Account Watchlist. Source S19.](img/dashboard-reports-59-zoho-account-watchlist.png)
![Zoho Books Home tabs with Getting Started selected. Source S19.](img/dashboard-reports-60-zoho-home-tabs-getting-started.png)

---

## 4. Phone app (HubSpot iOS / Android)

**Navigation.** Bottom tab bar: **Home, Contacts, Deals, Tasks, Search** (`-45`, `-47`). Dashboards are reached from the hamburger **Menu** at the top left of Home > Dashboards (S7). A floating gradient **✦ Ask Breeze Assistant** pill (later a round ✦ button) sits above the tab bar (`-45`, `-46`).

**Phone Home** (`-47`): top bar with menu, mic, bell, +, ⋮; date line; serif greeting "Good morning, Steve. Here's your top suggested actions."; cards "Prep for 3 upcoming meetings" (rows with a coloured left bar, time, "Starting soon"), "Review next steps from 2 meetings" (with 0/3 counters).

![HubSpot phone Home with suggested actions and bottom tab bar. Source S17.](img/dashboard-reports-47-hs-mobile-home-appstore.png)

**Dashboards screen** (`-45`): nav bar "< Dashboards" with **share** and **+** icons; dashboard name in a bordered dropdown pill ("Sales Team Performance ▾") centred; filter chips **All Data ▾**, **Owners ▾**, **Teams ▾** and a **Reset** text button; report cards stacked full width, each with title (wraps to two lines), a **refresh** icon at top right, inner pills ("All time", "Filters (1)"), legend and chart. Charts keep their desktop rendering (horizontal stacked bars with totals). All Data opens a date-range sheet with Apply (S7).

**Open a report** (`-46`): tapping a card opens a full-screen **Report** view: **Close** (left), title "Report", share icon (right); report title and description truncated with **More**; the same filter chips and Reset; an expand icon; the table with deal names as links with ↗ icons. KB: tap a KPI value to open the drill-down table; tap a record to open it in the app; **Generate Insights** at the bottom.

![Phone Dashboards screen: dashboard switcher, All Data / Owners / Teams chips, Reset, cards with refresh icons. Source S7.](img/dashboard-reports-45-hs-mobile-dashboard-filters.png)
![Phone: tapping a report opens a full-screen Report view with linked rows. Source S7.](img/dashboard-reports-46-hs-mobile-report-open-full.png)

**Dropped on phone (S7):** notes and external content on dashboards; Owner & Team filters on custom reports and a few others; no dashboard editing, no drag/resize, no builder (only AI-created simple reports per a search summary, unverified). Forecast is available from the sidebar with pipeline and period dropdowns and a submit form (S16, no screenshot).

**Tablet.** No tablet-specific screenshot found. Unverified.

**Dark mode.** No HubSpot dark-mode screenshot found for reporting (web or app). Unverified; ArchCRM's own rule requires dark mode, so tokens must be derived, not copied.

---

## 5. Customisation the leader offers

- Dashboards: create from templates (pick prescribed reports) or blank; name, description, tags, owner; access (private to owner, everyone view, everyone edit, specific users and teams); default dashboard per user; up to 10 favourites; colour theme (Default, My brand kit, No theme); sections (beta); notes with text, image, video; external content; metric row with custom metrics (object, property, aggregation, formula, filters).
- Quick filters (up to 5 per dashboard), multi-property quick filters with custom label and description, dynamic quick filters (Owners, Date range), dashboard Frequency and fiscal year.
- Reports: single-object, custom builder, AI-generated, journey, attribution; fields, aggregation, sort, limit, date part, frequency, compare by; filter groups with AND/OR; style (palette, pattern fill, legend position, goal line, bands, axis scale); saved report views in the viewer (up to five configurations); tags, brand, owner, access.
- Reports list views (up to 50 saved views).
- Sharing: email once or recurring (daily/weekly/monthly), Slack, Google Chat, export CSV/XLS/XLSX, export as image, share dashboard as template.
- Sales analytics: stage selection with optional stages; forecast categories, weights, goals, submission schedule and reminders.
- Zoho Books: Account Watchlist accounts; panel periods; accrual or cash basis.

---

## 6. Checklist

Each item is one behaviour a tester can perform in the running product and mark Pass/Fail. "Evidence" names the leader screenshot that shows it. Items marked (SF) or (Zoho) come from the secondary leaders.

### 6.1 Homepage

- [ ] **RPT-001** Home shows today's date in small grey text above a large greeting with the user's first name. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png, img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-002** A "Customize Home" control sits at the top right of Home. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-003** An icon button next to Customize Home collapses and re-opens the right side panel. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-004** The right panel is titled "Your day at a glance" and has tabs (Overview, Meetings, Tasks, more). Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-005** The Overview tab lists plain counts (Meetings, Tasks, Activities) as a large number with a label under it, without charts or icons. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-006** A meetings card lists today's meetings with time, linked name and status pills ("Starting soon", deal value). Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-007** A tip strip with an orange border can appear inside a card and contains a linked action. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-008** Customize Home opens a modal with left tabs About you, Daily brief, Side panel and a Cancel / Save footer. Evidence: img/dashboard-reports-02-hs-home-customize-dialog.png
- [ ] **RPT-009** About you holds a free-text "How you'll use Home" field. Evidence: img/dashboard-reports-02-hs-home-customize-dialog.png
- [ ] **RPT-010** Meetings widget has a + (new meeting) button and < date > arrows to step through days. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-011** A meeting row shows Prep and Join buttons; Join is disabled until the meeting starts. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-012** Tasks widget has an Open / Completed segmented toggle and a + (new task) button. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-013** A task row shows a round complete checkbox, title, priority pill and due date. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-014** Widget titles show a count after a bullet ("Meetings • 1", "Tasks • 1"). Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-015** "Needs your attention" shows the item count in red and each row has an action button and an X to dismiss. Evidence: img/dashboard-reports-04-hs-home-needs-attention.png
- [ ] **RPT-016** Recent activity shows cards per recently edited record with object type, status pill, linked name and "You edited ... ago". Evidence: img/dashboard-reports-05-hs-home-recent-activity.png
- [ ] **RPT-017** Insights widget lists insight titles on the left, a chart for the selected one on the right, and a "Load more insights" button. Evidence: img/dashboard-reports-06-hs-home-insights.png
- [ ] **RPT-018** Customize layout panel lets the user drag widgets (Meetings, Tasks, Activity Feed, Metrics, Needs attention, Recent activity) into a new order by a drag handle. Evidence: img/dashboard-reports-07-hs-home-customize-layout-panel.png

### 6.2 Dashboard header and switching

- [ ] **RPT-019** Dashboard header shows a star (favourite) icon before the dashboard name. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-020** Clicking the dashboard name (with caret) opens a switcher to another dashboard. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-021** The user's default dashboard shows a "Default" pill next to its name. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-022** Header shows, left to right: Manage dashboards link, Create dashboard, Actions ▾, Share ▾, Add content ▾ (filled, primary) and a gear icon button. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-023** Only one button in the header is filled (Add content); the others are outline buttons. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-024** Header buttons sit right-aligned on the same row as the dashboard name. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-025** Header shows the dashboard's access level ("Assigned: Super admins and owner" / "Everyone can edit"). Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-026** Header shows "✓ Autosaved" after any layout change; there is no Save button on the canvas. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-027** A refresh icon in the filter bar reloads every report on the dashboard. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png

### 6.3 Filter bar and dashboard filters

- [ ] **RPT-028** Filter bar starts with "Quick filters" (pencil to edit, or + when none). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-029** Each quick filter appears as a bold label with a caret; dynamic quick filters show a lightning icon (Teams, Owners). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-030** A vertical divider separates quick filters from "Advanced filters" (sliders icon). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-031** Advanced filters panel groups filters by data source and states how many reports each group applies to ("apply to 4 out of 5 reports"). Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-032** Hovering a dashboard filter shows a trash icon with the tooltip "Remove this filter". Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-033** Filters within one data source are joined with the word "and". Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-034** Applying a dashboard filter changes only reports whose data source matches the filter's source. Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-035** The email panel's info tooltip lists the currently applied dashboard filters by data source. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png

### 6.4 Metric row

- [ ] **RPT-036** A "Metrics ▾" control in the filter bar shows or manages a metric row. Evidence: img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-037** The metric row shows white cards, each with a small bold label and one large number. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-038** Metric cards show no sparkline, trend arrow, icon or colour fill. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-039** Currency metrics are abbreviated ("$8.75M"); decimals shown for averages ("11.5"). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-040** A thin rule separates the metric row from the report grid. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-041** Metric cards share equal widths across the row. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png

### 6.5 Report grid, cards, drag and resize

- [ ] **RPT-042** The canvas shows a grid of light grey placeholder cells where reports can be placed. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-043** Each report card shows a six-dot drag handle left of its title. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-044** Dragging a card lifts it above the grid with a shadow and shows a dashed outline where it will drop. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-045** The drop outline aligns to the grid cells, so a card lands on whole cells rather than at a free pixel position. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-046** The bottom-right corner of a card shows a dotted resize handle; dragging it changes the card width. Evidence: img/dashboard-reports-13-hs-dashboard-resize-report.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-047** Card title is bold and truncates with an ellipsis when it does not fit. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-048** An (i) icon next to the title gives the report description on hover. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-049** Under the title, grey pills show the date range and frequency ("This Entire Month | Weekly", "All time", "In The Last 365 Days"). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-050** A "Filters (n)" pill shows when the report has its own filters. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-051** Card top-right shows icons: refresh, AI insights (✦), View and filter (sliders) and ⋮. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-052** The ⋮ menu lists: Edit in Report Builder, Clone, Rename, Export unsummarized data, Share via, Move, Change owner, Add to dashboard, Set tags, Remove from dashboard, Delete, with a divider after Move. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-053** A newly added menu item shows a green "New" badge (Set tags). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-054** "Remove from dashboard" and "Delete" are separate items (remove keeps the report in the list). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-055** Charts show a legend line of coloured dots with series names above the chart. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-056** Bar charts print the value at the end or top of each bar. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-057** Line charts show hollow point markers and a vertical dashed hover line. Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-058** A goal series ("Revenue goal") can be drawn on the same chart as the actual values. Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-059** Axis titles show the aggregation and field ("(Sum) Closed amount in company currency", "Close Date"). Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-060** Long category labels on the x-axis are rotated and truncated. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-061** Grid lines are light dashed grey; the chart uses one or two muted colours unless the breakdown has many values. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-062** A report with no data in range shows a grey illustration and "There is no data to show in this time frame. Try changing the date range." Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png

### 6.6 Add content and Add reports panel

- [ ] **RPT-063** Add content opens a right panel "Add reports" with a search box. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-064** The panel has tabs My reports and Ready-made reports. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-065** The panel has a list / grid view toggle. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-066** Each report row shows a drag handle, (i), report name as a link, owner and "Last updated" date with time and time zone. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-067** Hovering a report row shows a "+ Add" button that adds it to the dashboard. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-068** A report can be dragged from the panel straight onto the grid. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-069** The panel closes with an X and the canvas stays visible beside it while open. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png

### 6.7 View and filter (report viewer)

- [ ] **RPT-070** The View and filter icon on a card opens the report in the report viewer. Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-071** Report viewer header shows "< Back", star, report title, and Save ▾, Customize, Actions ▾ buttons. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png
- [ ] **RPT-072** The viewer toolbar starts with a search control that filters rows by text in the displayed fields. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png
- [ ] **RPT-073** The toolbar has a date property dropdown ("Create Date") and a date range dropdown ("All time", "This quarter so far"). Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-074** Data-source quick filters appear by default in the toolbar ("Associated company ▾"). Evidence: img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-075** "+ More" opens a "More filters" popover with Edit and + Add. Evidence: img/dashboard-reports-37-hs-report-viewer-more-filters-popover.png
- [ ] **RPT-076** "Advanced filters" opens the filter-group editor. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-077** "Reset filters" clears all viewer filters. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-078** Advanced filters show "Group 1" with clone and delete icons for the group. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-079** Each filter row has property, operator and value controls and an × to remove; booleans use a True / False toggle. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-080** Filters inside a group are joined by "and" with "+ Add filter"; groups are joined by "or" with "+ Add filter group". Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-081** The filter panel has a Discard button that drops unsaved filter changes. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png

### 6.8 Drill-down

- [ ] **RPT-082** Clicking a value in a chart or summarized table opens a "Report details" dialog. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png, img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-083** The dialog shows a breadcrumb: report name > clicked value. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-084** The dialog states the row count ("15 rows grouped by:"). Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-085** "Select a dimension" regroups the rows by any field, listing each field with its object name beneath. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-086** The dialog has "Export unsummarized data" and "Save as report" buttons. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-087** Columns can be sorted by clicking headers; the sorted column header is tinted. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-088** Record names are links with an external-link icon and open the record in a new tab. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-089** Empty values show "(No value)" or a dash. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png, img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png

### 6.9 Share and scheduled email

- [ ] **RPT-090** Share ▾ > Email this dashboard opens a right panel titled "Email this dashboard". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-091** "Is this a recurring email?" defaults to "No, this email will only be sent once". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-092** Internal recipients is required (asterisk) and shows selected users as removable chips with name and email. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-093** Other recipients field has an info icon explaining limits for people outside the account. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-094** Email subject is prefilled with the dashboard name. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-095** "Attach downloadable file" defaults to "No attachment". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-096** "Reports in export" offers Include all reports (default) or Include selected reports. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-097** "Dashboard context" offers Send without dashboard filters, Send with current dashboard filters, Send with a filter preset. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-098** Footer has Send now (primary), Preview (opens new tab, ↗ icon) and Cancel. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-099** A footer hint tells users how to make sure they receive the emails (allowlist, share notifications). Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png

### 6.10 Reports list

- [ ] **RPT-100** Reports page title is "My reports" with an Actions ▾ button at top right. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-101** View tabs: All reports, Custom reports, Favorites, then "+ Add view (n/50)" and "All views". Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-102** List / grid toggle sits at the left of the filter row. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-103** Filter dropdowns: Dashboard, Owner, Last updated, Brand, Assigned, Tags. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-104** Active filters show as grey chips with an × to clear each. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-105** "Clear filters" link clears all list filters. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-106** Icon buttons at the right of the filter row act on the view; the save-view icon is disabled until the view changes. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-107** Table columns include a select checkbox, favourite star, Name (sortable), Dashboards (count link), Owner (sortable), Brand. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-108** The header checkbox selects all rows on the page. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-109** Clicking the star favourites a report and it then appears under the Favorites tab. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-110** The Dashboards column count is a link to the dashboards that use the report. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-111** Report names are links that open the report viewer; an (i) before the name shows the description. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png, img/dashboard-reports-35-hs-report-viewer-toolbar-search.png

### 6.11 Create report and library

- [ ] **RPT-112** "Create report" is a split button; the main part opens the library, the caret opens a type menu. Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png
- [ ] **RPT-113** The type menu shows four cards with title, description and wireframe thumbnail: Custom report, AI-generated report, Customer journey report, Attribution report. Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png
- [ ] **RPT-114** "Create dashboard" is a filled button next to Create report on the reports page. Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png

### 6.12 Custom report builder

- [ ] **RPT-115** Data source field shows chosen sources as chips; the primary is visually distinct. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png, img/dashboard-reports-21-hs-builder-association-labels-popover.png
- [ ] **RPT-116** The source picker has a search box and Data source / Dataset toggle chips. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-117** The first source ticked gets a "Primary" tag; later ones are secondary. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-118** The picker shows "Records included" counts per source and "How records are related" as you tick sources. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-119** The picker footer has Cancel, Clear all and Apply. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-120** A ⋮ next to Data source opens "Choose association labels" with one selector per object pair and Save. Evidence: img/dashboard-reports-21-hs-builder-association-labels-popover.png
- [ ] **RPT-121** Visualization is a dropdown pill showing the chart icon and name. Evidence: img/dashboard-reports-21-hs-builder-association-labels-popover.png, img/dashboard-reports-22-hs-builder-edit-field-aggregation.png
- [ ] **RPT-122** Channel boxes X-axis, Y-axis, Break down by, Compare by, Fields accept dragged fields; empty ones read "Drag fields here". Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-123** Field chips show a type icon, name with aggregation, a pencil (tooltip "Edit field") and ×. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-29-hs-builder-chart-types-compare-by.png
- [ ] **RPT-124** Measures appear as green chips; dimensions as grey chips. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-125** "Add data fields" panel searches across all selected sources and has source chips. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png
- [ ] **RPT-126** Edit field popover has Name (with reset), Aggregation, Cancel and Apply; Aggregation is disabled for dimensions. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png
- [ ] **RPT-127** Edit field has Sort (Label/Value, Ascending/Descending) and Limit (Top/Bottom N by a measure). Evidence: img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png
- [ ] **RPT-128** Date fields show Date part, Frequency and "Use fiscal year". Evidence: img/dashboard-reports-31-hs-builder-date-part-frequency.png
- [ ] **RPT-129** The chart-type grid offers smart chart, vertical bar, horizontal bar, line, scatter, area, donut, pie, KPI, table/pivot, combination and gauge; the selected type is highlighted. Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-31-hs-builder-date-part-frequency.png
- [ ] **RPT-130** Dragging a date into Compare by opens "Edit date comparison" with Filter period, Use fiscal year, Break down by, Apply, Cancel. Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-32-hs-builder-edit-date-comparison.png
- [ ] **RPT-131** With Compare by set, the preview shows one colour per period and a legend "Compare | This year to Last year". Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-132** Preview toolbar has Undo, Redo, a refresh icon and "Refresh as I make changes". Evidence: img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-133** Preview has "Sort by" and "Show: All data" dropdowns and Actions ▾. Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-134** Under the chart an "Unsummarized data / Summarized data" toggle switches the table below. Evidence: img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png, img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-135** Summarized table includes a "(No value)" row and a bold "Report Total" row. Evidence: img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-136** Summarized table values are links that drill into the records. Evidence: img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-137** Actions menu: Export unsummarized data, Undo, Redo, Refresh, "Refresh as I make changes" toggle (on by default). Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-138** "Share link" copies a URL to the in-progress report (Copy button in a popover). Evidence: img/dashboard-reports-27-hs-builder-share-link-copy.png
- [ ] **RPT-139** A "Debug mode" toggle sits above the preview. Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-140** Template tab offers chips (For you, then each data source) and a filter popover for Data source and Visualization with Apply. Evidence: img/dashboard-reports-23-hs-builder-template-tab-filter.png
- [ ] **RPT-141** Template cards show a chart thumbnail and title. Evidence: img/dashboard-reports-23-hs-builder-template-tab-filter.png
- [ ] **RPT-142** Breeze tab shows an AI chat that proposes a report with a preview chart. Evidence: img/dashboard-reports-25-hs-builder-breeze-chat-apply.png
- [ ] **RPT-143** The Breeze prompt box has +, mic and send, and the disclaimer "AI-generated content may be inaccurate." Evidence: img/dashboard-reports-24-hs-builder-breeze-plus-menu.png, img/dashboard-reports-25-hs-builder-breeze-chat-apply.png

### 6.13 Sales analytics and forecast

- [ ] **RPT-144** Sales analytics suite shows a Quick answers box with question pills and "See all (n)". Evidence: img/dashboard-reports-39-hs-sales-analytics-quick-answers.png
- [ ] **RPT-145** Sales reports have an Over time / Totals toggle. Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-146** A yellow "Limited Data" pill appears when the report shows truncated data. Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-147** Activity report stacks activity types per user in a horizontal bar with totals at the bar end. Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-148** Edit stages dialog: search, Pipelines filter, checkbox list, "Selected stages (n/m)", drag to reorder, Optional checkbox per stage, Apply / Cancel / Clear. Evidence: img/dashboard-reports-41-hs-sales-edit-stages-dialog.png
- [ ] **RPT-149** Forecast category report shows headline numbers in uppercase labels above the chart (forecast to close, forecast against goal). Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-150** Forecast category legend includes Pipeline, Best case, Commit, Closed won, goal line and manual forecast dot. Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-151** Hovering a bar shows a tooltip with the owner, goal and attainment. Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-152** Forecast tool has Deal stage / Forecast category tabs and Pipeline and Close Date dropdowns. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-153** Forecast summary shows GOAL, CLOSED WON, GAP, FORECAST SUBMISSION as four plain numbers. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-154** Forecast table rows show goal attainment bar ("No goals set" when none), weighted pipeline with deal count link, coverage. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-155** Forecast panel has Submit and History tabs, Pipeline, Forecast period, Forecast amount, Note and past submissions with delete. Evidence: img/dashboard-reports-44-hs-forecast-submission-panel.png
- [ ] **RPT-156** History tab steps periods with < > and shows "No forecast submission history." when empty and Forecast Accuracy "N/A". Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png

### 6.14 Phone

- [ ] **RPT-157** Phone app has a bottom tab bar: Home, Contacts, Deals, Tasks, Search. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-47-hs-mobile-home-appstore.png
- [ ] **RPT-158** Phone Home shows date, greeting and suggested-action cards (prep for meetings, next steps). Evidence: img/dashboard-reports-47-hs-mobile-home-appstore.png
- [ ] **RPT-159** Phone Dashboards screen has back, share and + in the nav bar. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-160** The dashboard name is a centred dropdown pill that switches dashboards. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-161** Filter chips All Data, Owners, Teams and a Reset button sit under the switcher. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-162** Report cards stack full width with title wrapping to two lines and a refresh icon at top right. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-163** Tapping a card opens a full-screen Report view with Close, share, title, description with More, the same filter chips, and an expand icon. Evidence: img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-164** In the Report view, table rows are links (↗) that open the record. Evidence: img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-165** A floating AI button sits above the tab bar without covering the chips. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-46-hs-mobile-report-open-full.png

### 6.15 Money dashboard (Zoho) and builder (SF)

- [ ] **RPT-166** (Zoho) Total Receivables shows total unpaid, a two-part bar (current vs overdue), and CURRENT and OVERDUE amounts. Evidence: img/dashboard-reports-51-zoho-total-receivables.png
- [ ] **RPT-167** (Zoho) The Overdue amount has a caret opening ageing buckets 1-15, 16-30, 31-45, Above 45 days with amounts. Evidence: img/dashboard-reports-53-zoho-receivables-overdue-buckets.png
- [ ] **RPT-168** (Zoho) "+ New" on Receivables offers New Invoice, New Recurring Invoice, New Customer Payment. Evidence: img/dashboard-reports-52-zoho-receivables-new-menu.png
- [ ] **RPT-169** (Zoho) Cash Flow shows opening cash, Incoming (+), Outgoing (-) and closing cash (=) beside a single-series area chart over the fiscal year. Evidence: img/dashboard-reports-54-zoho-cash-flow.png
- [ ] **RPT-170** (Zoho) Income and Expense has an Accrual / Cash toggle and states that values exclude taxes. Evidence: img/dashboard-reports-55-zoho-income-expense-accrual-cash.png
- [ ] **RPT-171** (Zoho) Each finance panel has a period dropdown (This Fiscal Year, Previous Fiscal Year, Last 12 Months, Last 6 Months). Evidence: img/dashboard-reports-56-zoho-income-expense-period-menu.png
- [ ] **RPT-172** (Zoho) Top Expenses shows a pie with account names and percentages in the legend. Evidence: img/dashboard-reports-57-zoho-top-expenses.png
- [ ] **RPT-173** (Zoho) Projects panel shows unbilled hours and unbilled expenses, a project row with budget-hours bar, and "Show All Projects". Evidence: img/dashboard-reports-58-zoho-projects-unbilled.png
- [ ] **RPT-174** (Zoho) Account Watchlist lists chosen accounts with balances and an Accrual/Cash switch. Evidence: img/dashboard-reports-59-zoho-account-watchlist.png
- [ ] **RPT-175** (Zoho) Home has tabs Dashboard, Getting Started, Announcements, Recent Updates. Evidence: img/dashboard-reports-60-zoho-home-tabs-getting-started.png
- [ ] **RPT-176** (SF) Dashboard header shows "As of [date time] · Viewing as [user]". Evidence: img/dashboard-reports-50-sf-dashboard-view-header-component.png
- [ ] **RPT-177** (SF) Each component has an expand icon and a "View Report (name)" link at the bottom. Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png, img/dashboard-reports-50-sf-dashboard-view-header-component.png
- [ ] **RPT-178** (SF) Builder toolbar: + Widget (Chart or Table, Text, Image), + Filter, undo, redo, properties gear, Save ▾, Done. Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png
- [ ] **RPT-179** (SF) Add Widget dialog shows settings on the left and a live preview on the right, with Display Units, Show Values, Show Percentages and Combine Small Groups into "Others". Evidence: img/dashboard-reports-49-sf-add-widget-dialog.png
- [ ] **RPT-180** (SF) Metric widget shows a title, one large number and the source report link only. Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png

### 6.16 Unevidenced (needs a signed-in check)

These come from help-centre text with no screenshot. They do not count toward the checklist until someone sees them in the product.

- U-01 Dashboard library page (template list with prescribed-report checkboxes, New Dashboard option, name and access panel).
- U-02 Manage dashboards list: bulk delete, Restore deleted dashboards, favourite stars (max 10).
- U-03 Actions menu items: Clone, Full screen view, Delete with "Also delete all reports in this dashboard", Dashboard details, History log, Set as default, Share as template, Share to Slack.
- U-04 Gear panel: access levels, Color theme (Default, My brand kit, No theme).
- U-05 Request access button for users without access.
- U-06 Quick filters tab, multi-property quick filters with label and description, dynamic Date range filter, Frequency + Use Fiscal Year in the filter panel.
- U-07 Filters remembered for the browser session and reflected in the URL.
- U-08 "Too many data points requested" card error above 100 breakdown values.
- U-09 "Refreshed just now" label; manual refresh limit (once per 15 minutes for custom reports).
- U-10 Notes (rich text, image, video) and External content on a dashboard; Sections (beta).
- U-11 Metric creation panel (object, property, aggregation, formula, + Add filter) and Manage metrics dialog.
- U-12 Recurring email schedule fields (nickname, Daily/Weekly/Monthly, day, time, "captured two hours before", delivery summary) and Manage recurring emails list.
- U-13 Export as an image with width slider; export file formats; download link by email and notification.
- U-14 Report library page (search, Data source and Visualization filters) and Save panel (dashboard choice, access, Save & add).
- U-15 Builder Filter tab (Rules dropdown, Group with another filter) and Style tab (palette, Pattern Fill, legend position, goal line, bands, log scale, Show today, Show totals).
- U-16 Report viewer settings panel (Compared to, Reference Line, Trends, Anomalies, Currency, Data Quality) and Update existing / Save as new bar.
- U-17 Mobile: date-range sheet behind "All Data", Generate Insights, KPI drill table, "+ AI Report".
- U-18 Mobile forecast screen.
- U-19 Keyboard access: no keyboard shortcuts for dashboards are documented by HubSpot; focus order and keyboard drag are unknown.
- U-20 Loading states (skeletons or spinners) on cards and the builder preview.
- U-21 Dark mode for HubSpot reporting (web and app).
- U-22 Salesforce: up to 3 dashboard filters; dashboards open unfiltered; Subscribe and Refresh buttons in the viewer header.

---

## 7. India / construction-firm notes (adaptation, not leader behaviour)

- **Money format.** Zoho Books' own Indian help screenshots show "Rs.5,319,053.37" with western grouping, so even the Indian leader does not force lakh grouping; it follows the organisation's number setting. ArchCRM should default to INR with lakh/crore grouping (₹53,19,053) and short forms "₹53.2 L" / "₹1.2 Cr" in metric cards, the way HubSpot abbreviates "$8.75M".
- **Fiscal year April to March.** Zoho's Cash Flow axis runs Apr to Mar and its period menus say "This Fiscal Year". HubSpot offers "Use fiscal year" on date fields and dashboard frequency. Default date presets should be fiscal (This FY, Last FY, This quarter April-based).
- **GST.** Zoho notes income and expense values are exclusive of taxes. Any revenue card should say whether it is before or after GST.
- **Receivables and payables are the money home.** An interior or architecture firm's owner most needs what Zoho shows: client dues (current vs overdue with 1-15/16-30/31-45/45+ day buckets) and vendor dues, plus unbilled work on projects. HubSpot has no receivables dashboard.
- **Project-led, not rep-led.** HubSpot groups by owner and team; these firms think in projects and sites. Breakdowns by project, site, stage and designer are the natural defaults.
- **WhatsApp for sharing.** HubSpot shares to email, Slack and Google Chat. In India the equivalent channel is WhatsApp (send a dashboard image or a report link). Scheduled email still matters for partners and accountants.
- **Phone-first.** HubSpot's phone dashboard is view-and-filter only. Owners on site will expect the phone dashboard to be the main view, with tap-to-drill to records.
- **Names.** Owner and client names are often long or in two scripts; chart axis labels must truncate cleanly as HubSpot's do.

---

## 8. Open questions / unverified items

1. Exact dashboard URL pattern and filter query parameters (from memory, not checked).
2. Number of grid columns and the minimum card width; HubSpot does not document sizes.
3. Whether the "Add reports" panel's Beta label and the newer "Add content" naming are now general; screenshots show both "Add report ▾" and "Add content ▾".
4. Keyboard support for dashboard drag and resize; not documented.
5. Loading skeletons; not shown in any figure.
6. Dark mode in HubSpot reporting; not found.
7. Tablet layout of the HubSpot app; not found.
8. The mobile "+ AI Report" button appears in a search summary of the mobile article but not in the version opened on 20 December 2026.
9. Salesforce view-mode header buttons (Refresh, Edit, Subscribe) were not captured; only the header text line and builder toolbar were.
10. Which HubSpot dashboard templates exist today (a third-party blog says 17; HubSpot does not list them).
