# Dashboard and reports: research on the leader's real product

**Prepared:** 20 December 2026; revised 21 December 2026 after independent review (docs/research/reviews/dashboard-reports-review.md). **ID prefix:** `RPT`. **Status:** research for build and audit. Nothing here describes ArchCRM's own app.

**Leader:** HubSpot (homepage, dashboards, report cards, dashboard filters and metrics, reports list, report library, custom report builder, report viewer, drill-down, sharing and scheduled email, sales analytics suite, forecast tool, mobile app dashboards).

**Secondary:** Salesforce Lightning dashboards (dashboard builder, widget types, "Viewing as" header) and Zoho Books Home dashboard (Total Receivables, Total Payables, Cash Flow, Income and Expense, Top Expenses, Projects, Account Watchlist) for the money side.

**Scope.** This file walks through every screen of HubSpot's reporting area as it appears in HubSpot's own help-centre screenshots (dated 2025 to December 2026), plus the Salesforce and Zoho Books screens that cover what HubSpot does not (a finance home dashboard with receivables and payables, and a dashboard builder with metric widgets). It records labels as the products write them, what each control opens, the states the screenshots show (empty card, "Limited Data", "(No value)", "Autosaved"), and how restrained the real default dashboards are. Each checklist item cites the screenshot that shows it. Behaviour that only appears in help-centre text and not in any screenshot is listed separately under "Unevidenced (needs a signed-in check)".

**A note on visual restraint, because the owner asked.** The real default dashboards are plain. HubSpot's metric row is a row of white cards with a label and one large number: no sparkline, no trend arrow, no icon, no colour (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png). Report cards are white boxes with a title, an info icon, a grey date-range pill ("This Entire Month | Weekly", "In The Last 365 Days"), a small legend and one chart (img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png). Most HubSpot charts in the screenshots use one or two muted colours (teal, salmon); multi-colour palettes appear only when a breakdown has many values (activity types, a pie of companies). Zoho Books' live Home uses one thin orange/blue bar per money panel, plain green/red bars and a single-series area chart (img/dashboard-reports-76-zoho-demo-total-receivables.png, img/dashboard-reports-79-zoho-demo-cash-flow.png, img/dashboard-reports-81-zoho-demo-income-expense.png); its only multi-colour chart is the Top Expenses donut (img/dashboard-reports-83-zoho-demo-top-expenses-donut.png). Salesforce shows metrics as one big number with "View Report (...)" underneath; the colour of that number comes from conditional highlighting ranges the builder sets, not from decoration (img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png; S29). None of the three puts a chart inside every KPI tile, and none uses a gauge on its default home. HubSpot's builder chart grid offers donut, pie, KPI and gauge types (img/dashboard-reports-29-hs-builder-chart-types-compare-by.png); no funnel icon is visible in that grid, so this file does not claim HubSpot has a funnel chart in the custom builder. Salesforce's widget dialog does show a funnel type (img/dashboard-reports-49-sf-add-widget-dialog.png).

**Which screenshots are current.** HubSpot KB figures span roughly 2023 to 2026. Where a figure is older than the current UI, its caption says so:
- img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png and img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png use HubSpot's pre-2024 styling (teal header, orange buttons, older font). The labels still match the December 2026 KB text; the visual style is not current.
- img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png and img/dashboard-reports-13-hs-dashboard-resize-report.png show the older dashboard header with "Add report ▾" and no gear icon; img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png show the current header with "Add content ▾".
- The custom report builder appears in two generations. The **current** one (figures named "updated-ui" in the November 2026 KB article S4) stacks **Data source**, **Visualization** and **Data field** in the left column, with white field chips that carry a type icon (img/dashboard-reports-20-hs-builder-data-source-picker.png, img/dashboard-reports-21-hs-builder-association-labels-popover.png, img/dashboard-reports-22-hs-builder-edit-field-aggregation.png). The **older** one has **Configure / Filters** tabs, a chart-type grid and green (measure) / grey (dimension) chips (img/dashboard-reports-29-hs-builder-chart-types-compare-by.png to img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png); it still appears in the compare-date-ranges and understand-the-builder articles. Where the two differ, this file says which one an item describes.
- img/dashboard-reports-50-sf-dashboard-view-header-component.png (Salesforce viewer) is dated "As of Mar 30, 2020".
- img/dashboard-reports-47-hs-mobile-home-appstore.png is an App Store marketing composite (phone frame plus headline), not a device capture.
- img/dashboard-reports-53-zoho-receivables-overdue-buckets.png, img/dashboard-reports-58-zoho-projects-unbilled.png, img/dashboard-reports-59-zoho-account-watchlist.png, img/dashboard-reports-60-zoho-home-tabs-getting-started.png are Zoho help-centre images (2024 data, "Rs." prefix). The live demo (img/dashboard-reports-75-zoho-demo-home-dashboard.png to img/dashboard-reports-84-zoho-demo-top-expenses-period-menu.png) is restyled and uses ₹; items cite the demo where both exist.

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
| S19 | Zoho Books help (India): Home | https://www.zoho.com/in/books/help/home/ | Home tabs (Dashboard, Getting Started, Announcements, Recent Updates); panels Total Receivables, Total Payables, Cash Flow, Income and Expense, Top Expenses, Projects, Bank and Credit Cards, Account Watchlist; + New menus; overdue ageing buckets; period menus; Accrual/Cash toggle; click-through to AR/AP ageing and P&L | 53, 58, 59, 60 (help images; the rest replaced by S21) |
| S20 | Search-result summaries only (page not opened as a whole) | https://knowledge.hubspot.com/dashboards/use-dashboards-in-the-mobile-app (other version), Salesforce dashboard filters cheat sheet https://resources.docs.salesforce.com/206/latest/en-us/sfdc/pdf/salesforce_dashboard_filters_cheatsheet.pdf | Mobile "+ AI Report" button (unverified: not in the version I opened); Salesforce: dashboards open with no filter applied and filters are not applied in scheduled emails (unverified; the old cheat sheet said 3 filters, superseded by S28: five) | none |
| S21 | Zoho Books India live demo (looked only; opened menus; saved nothing) | https://www.zoho.com/in/books/accounting-software-demo/#/home/dashboard | Current Home: tabs Dashboard / Getting Started / Recent Updates (no Announcements); Total Receivables and Total Payables with large total, one bar, inline "Current : ₹… / Overdue : ₹… ▾"; + New menus; Cash Flow with period menu This Fiscal Year / Previous Fiscal Year / Last 12 Months and linked opening/closing amounts; Income and Expense with Accrual/Cash and menu This Fiscal Year / Previous Fiscal Year / Last 12 Months / Last 6 Months; Top Expenses donut with "All Expenses" total and 8-option menu; demo organisation's fiscal year Jan–Dec; mixed digit grouping | 75 to 84 |
| S22 | Zoho Books help (India): Custom Dashboards | https://www.zoho.com/in/books/help/home/custom-dashboards.html | + New Dashboard, access Only Me / Only Selected Users & Roles / Everyone, View only / View and Manage, Predefined Panels and Report Panels, New Panel (Panel Details, Preferences), reorder and resize, panel settings Edit/Delete, dashboard list with Default Dashboard (System) and favourite stars (max three, two shown), settings menu Reorder Panels / Edit Dashboard / Delete Dashboard, role permission "Allow Dashboard Management"; default dashboard cannot be edited | 85 to 92 |
| S23 | HubSpot KB: Use the updated report viewer and dashboards (Starter, updated 7 Apr 2026) | https://knowledge.hubspot.com/reports/use-the-updated-report-viewer-and-dashboards | Starter tier: curated report templates; templates with an upward arrow are not available on the plan; preloaded dashboards chosen from the name dropdown; star sets default; "Explore reports" | 65, 66 |
| S24 | HubSpot KB: Understand goals (updated 13 Jan 2026) | https://knowledge.hubspot.com/goals/understand-goals | Reporting > Goals; Create goal > Create from template / Create from scratch; goal types; Contributors; Duration; monthly targets; Forecastable Revenue template feeds Sales > Forecast | 67, 68, 69 |
| S25 | HubSpot KB: Report on goals (updated 21 Jul 2026) | https://knowledge.hubspot.com/goals/report-on-goals | Goal performance page (Summary, User performance tabs), Refresh goal progress, Actions > View goal definition, goal dropdown on deal reports, reference line, Display options > Include revenue goal | 70 to 73 |
| S26 | HubSpot KB: Create sales goals (updated 6 Aug 2026) | https://knowledge.hubspot.com/reports/create-sales-goals | Tier rules for goal measures (Starter: Revenue only); seat needed to create goals; Duration Weekly/Monthly/Quarterly/Yearly/Custom | none (no figures) |
| S27 | HubSpot KB: Create formula fields in the custom report builder | https://knowledge.hubspot.com/reports/create-formula-fields-in-the-custom-report-builder | "Formula fields (0/5)" section with Add; formula editor | 74 |
| S28 | Salesforce release note, Spring '24: more dashboard filters | https://help.salesforce.com/s/articleView?id=release-notes.rn_rd_dashboards_5_filters.htm&release=248&type=5 | Up to **five** filters on Lightning dashboards in all editions | none (text only) |
| S29 | Salesforce Help: Formatting Settings for Dashboard Metric Components | https://help.salesforce.com/s/articleView?language=en_US&id=analytics.dashboards_component_metric_format_settings.htm&type=5 | Conditional highlighting: up to three ranges (Low / Middle / High Range Color) split by Breakpoint 1 and Breakpoint 2 | none (text only) |
| S30 | Salesforce Help: Subscribe to Dashboards in Lightning Experience | https://help.salesforce.com/s/articleView?id=sf.dashboards_subscribe_lex.htm&type=5 | Subscribe button; Edit Subscription schedule; Edit Recipients (users, groups, roles with access); option to refresh without emailing; recipients see the running user's data | none (text only) |
| S31 | Secondary source: Salesforce Ben article on dashboard widgets | https://www.salesforceben.com/embed-image-widgets-in-salesforce-dashboards/ | 25 widgets per dashboard, up to 20 of them charts/tables (secondary, not confirmed on Salesforce's own pages) | none |
| S32 | HubSpot KB: Customize your dashboard GIF "add-report-to-dashboard.gif", frames captured while it played | https://knowledge.hubspot.com/dashboards/customize-your-dashboards | Frame 0: Add reports panel and empty card; "Drag to add" tooltip; drag onto grid with dashed target; "Add to dashboard" access modal; success toast and "Added ✓" | 10, 61 to 64 |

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

**URL pattern.** S3 says the browser URL updates when dashboard filters are applied, so copying it shares the filtered view. The exact path (`app.hubspot.com/reports-dashboard/<portalId>/view/<dashboardId>`) is from memory: unverified.

**Header row** (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png):
- Left: **star** icon, **dashboard name** in large bold text with a caret, and a lilac **Default** pill when it is your default dashboard (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png).
- Clicking the name opens a dropdown with a **Search dashboards** box, a **Recently viewed** group and an **Other dashboards** group (img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png, a Starter account). On Starter the star next to the dropdown sets the default dashboard (S23).
- Right, in order: **Manage dashboards** (bold text link; on Starter this slot reads **Explore reports**, img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png), **Create dashboard** (outline), **Actions ▾** (outline), **Share ▾** (outline), **Add content ▾** (black filled; the older header in img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-13-hs-dashboard-resize-report.png reads "Add report ▾"), and a square **gear** icon button (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png).
- **Actions ▾** holds Clone, Full screen view, Delete (dialog with "Also delete all reports in this dashboard"), and Share as template (beta) (S1, S8). Share to Slack is reached from Actions per S8's Slack section; no screenshot shows the Actions menu open.
- **Share ▾** holds Email this dashboard and Manage recurring emails (S8; img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png shows the panel it opens).
- **Add content ▾** holds Report, Image or text, External content, Section (beta) (S2).

**Dashboard settings (gear) side panel** (text only, S1 and S2; no screenshot found): opened by the gear icon. It holds **Dashboard details** (name, description, tags, owner, access levels), a **History** tab (activity log of changes with date and user), **Default dashboard** (Yes/No) and, on a **Settings** tab, **Color theme** (Default, My brand kit, No theme). Access choices: private to owner / Limited to super admins & owner, Everyone can view, Everyone can view and edit, and Specific users and teams (Enterprise only).

**Filter bar** (second row, grey background):
- **✎ Quick filters** (or "+ Quick filters" when none exist) at left, then each quick filter as a bold label with a lightning icon and caret ("Teams ▾", "Owners ▾"; S3 says the lightning marks a dynamic quick filter) (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png).
- A vertical divider, then **Advanced filters** with a sliders icon.
- Then **Metrics ▾**, **✓ Autosaved**, and a circular-arrows **refresh** icon (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png).
- Depending on the account, the right end of the header shows either the gear icon (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png) or the access level as text, **Assigned: Super admins and owner** / **Assigned: Everyone can edit** (img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png). img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png is a 2026 Starter account with the current "Add content ▾" header and still shows "Assigned:", so the difference looks tier- or account-dependent rather than a matter of age.

**Metric row** (img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png): up to six white cards (S2) under the filter bar, each with a small bold label ("Average days to close", "Open tickets", "Closed won revenue") and one large bold number ("11.5", "25", "$8.75M"). A thin rule separates it from the report grid. No trend arrow, comparison, sparkline or icon.

![Dashboard header, filter bar with lightning quick filters, Metrics, Autosaved and refresh, and a plain three-card metric row. Source S2.](img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png)
![The Metrics dropdown button highlighted in the filter bar. Source S2.](img/dashboard-reports-09-hs-dashboard-metrics-button.png)
![Dashboard name dropdown: Search dashboards, Recently viewed, Other dashboards (Starter account; "Explore reports" link). Source S23.](img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png)

**Report grid.** Light grey placeholder cells on a grey canvas; reports are white rounded cards on those cells. While a card is dragged, the target area shows a **dashed black outline** spanning whole cells and the card floats above with a shadow (img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png). Each card has a **six-dot drag handle** left of the title (img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png). The **bottom-right corner** shows a dotted resize handle (img/dashboard-reports-13-hs-dashboard-resize-report.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png); S2 says dragging it changes the width.

![Dragging a report: dashed outline at the drop target, floating card, grey grid cells (older header with "Add report ▾"). Source S2.](img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png)
![Resize handle at a card's bottom-right corner (older header). Source S2.](img/dashboard-reports-13-hs-dashboard-resize-report.png)

**Report card anatomy** (img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png, img/dashboard-reports-64-hs-add-report-added-toast-and-check.png):
- Title (bold, truncated with "…") and an (i) icon; S2/S12 say hover shows the description.
- Top-right icons: **refresh**, **✦** (AI), **View and filter** (sliders), **⋮** (img/dashboard-reports-11-hs-dashboard-report-card-menu.png). On a selected card in img/dashboard-reports-64-hs-add-report-added-toast-and-check.png only View and filter and ⋮ show, and the card has a dark outline and the resize corner.
- Grey pills under the title: date range and frequency, and "Filters (n)" (img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png).
- Legend line with coloured dots, chart with axis titles, data labels, light dashed grid lines.

**Report card ⋮ menu** (img/dashboard-reports-11-hs-dashboard-report-card-menu.png), in order: Edit in Report Builder, Clone, Rename, Export unsummarized data, Share via, Move, (divider), Change owner, Add to dashboard, Set tags (green "New" badge), Remove from dashboard, Delete. S2 also lists Refresh here.

![Report card with refresh, AI, View and filter and ⋮ icons, a Filters (2) pill and the full card menu. Source S2.](img/dashboard-reports-11-hs-dashboard-report-card-menu.png)
![Line chart card with date pill "This Entire Month | Weekly", legend, goal series, resize corner; the arrow marks the View and filter icon. Source S12.](img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png)

**Card empty state** (img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png): grey illustration of a magnifying glass over a plinth and the text "There is no data to show in this time frame. Try changing the date range."

**Add reports panel and flow** (frames of HubSpot's own GIF, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-61-hs-add-report-drag-to-add-tooltip.png to img/dashboard-reports-64-hs-add-report-added-toast-and-check.png):
1. Add content ▾ > Report (S2) opens a right panel **Add reports** with a purple **Beta** pill and an X. Search box "Search reports". Tabs **My reports** / **Ready-made reports**. List / grid icons. Rows: six-dot handle, (i), underlined report name (truncated), "Jess G. • Last updated: Aug 14, 2025 10:39 AM PDT". Hovering a row shows **+ Add** (img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png). The canvas stays visible to the left.
2. Hovering the handle shows a dark tooltip **"Drag to add"** (img/dashboard-reports-61-hs-add-report-drag-to-add-tooltip.png).
3. Dragging a row out of the panel shows a floating row card with a green + badge and a dashed outline over the target grid cells (img/dashboard-reports-62-hs-add-report-drag-from-panel-to-grid.png).
4. Dropping (or clicking + Add) opens a modal **Add to dashboard**: "Adding reports to a dashboard will change who has access to it." and a link "The reports will take on the dashboard's access rules. ↗", with **Add to dashboard** (filled) and **Cancel**, over a blurred page (img/dashboard-reports-63-hs-add-to-dashboard-access-modal.png).
5. After confirming, a green toast at the top reads "[Report name] was added to the dashboard [Dashboard]." with an ×; the new card appears on the grid; the panel row now shows **Added ✓** instead of + Add (img/dashboard-reports-64-hs-add-report-added-toast-and-check.png).

![Add reports panel (frame 0 of the KB GIF): Beta pill, search, My reports / Ready-made reports, list/grid icons, rows with owner and last-updated time, + Add on hover, empty-state card on the canvas. Source S32.](img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png)
!["Drag to add" tooltip on a row's handle. Source S32.](img/dashboard-reports-61-hs-add-report-drag-to-add-tooltip.png)
![Dragging a report from the panel onto the grid: floating row with a green + and a dashed drop target. Source S32.](img/dashboard-reports-62-hs-add-report-drag-from-panel-to-grid.png)
![Add to dashboard modal warning that the report takes on the dashboard's access rules. Source S32.](img/dashboard-reports-63-hs-add-to-dashboard-access-modal.png)
![After adding: green confirmation toast, new card on the grid, "Added ✓" in the panel. Source S32.](img/dashboard-reports-64-hs-add-report-added-toast-and-check.png)

**Advanced filters panel** (img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png, pre-2024 styling): filters grouped by data source with a count ("Contacts — These filters apply to 4 out of 5 reports" (i)); each row ("Create date is known") shows a trash icon on hover with a dark tooltip "Remove this filter"; rows joined by "and". S3 adds: + Add filter with a property search that shows match counts per data source and "Recently used properties" (three); a **Frequency** dropdown and **Use Fiscal Year**; a **Quick filters** tab with "+ Add quick filters" (up to five); multi-property quick filters with a custom label and description; dynamic quick filters (Owners, Date range); filters apply only to reports with the same data source and are ANDed with report filters (a matching report filter is overridden, except in custom reports with AND/OR groups); filters persist for the browser session.

![Advanced filters panel: filter scoped to Contacts reports ("apply to 4 out of 5 reports"), "Remove this filter" tooltip. Pre-2024 HubSpot styling. Source S3.](img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png)

**Refresh behaviour (text, S2):** analytics reports update every 40 minutes; custom-builder reports about every two hours; new records take 10 to 15 minutes; header refresh refreshes all; ⋮ > Refresh refreshes one; "Refreshed just now" shows when the refresh ran.

**Permissions and errors (text, S1, S2, S5):** Super Admins and users with Reports & dashboards permission can edit every dashboard. A user without access sees **Request access**, which emails the owner. Dashboard access does not override object, field or report permissions; a user may see partial data, a blank report or an error. A report with more than 100 Break down by values shows "Too many data points requested" on a dashboard.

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

![Email this dashboard panel (pre-2024 HubSpot styling): recurring radio, recipients, attachment, reports in export, dashboard context with filter tooltip, Send now / Preview / Cancel. Source S3.](img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png)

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
- Each field chip has a type icon (# for number, calendar for date, table for dimension), the name ("(Sum) Count of contact", "Create date - Quarter"), a **pencil** (tooltip "Edit field") and **×**. In the older builder, measure chips are green and dimension chips grey (img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png); in the current builder the measure chip is white with a # icon (img/dashboard-reports-22-hs-builder-edit-field-aggregation.png). S4 still describes measures as green and dimensions as grey.
- **Add data fields** panel: "Search across sources", source chips "Contacts (primary)", "Companies", filter icon.
- **Edit field** popover: Name (with "Reset name" / undo), **Aggregation** (shown disabled for a dimension, "None" in img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png, and also for a count measure, "Distinct count" in img/dashboard-reports-22-hs-builder-edit-field-aggregation.png), **Sort** (Label/Value, Ascending/Descending), **Limit** (Top/Bottom, number, By measure), **Date part** and **Frequency** for date fields, "Use fiscal year" checkbox; **Cancel** / **Apply**.
- **Chart** grid (with "Chart settings" link): about 13 square icon buttons — smart chart (magic wand), vertical bar, horizontal bar, line, scatter, area, donut, pie, KPI (1 in a circle), pivot/table, combination, ... and gauge. The selected type has a highlighted border.

![Edit field popover with Aggregation, opened from the pencil on a Y-axis chip. Source S4.](img/dashboard-reports-22-hs-builder-edit-field-aggregation.png)
![Chart type grid, Value channel, Compare by with Create date, and the Edit date comparison popover. Source S15.](img/dashboard-reports-29-hs-builder-chart-types-compare-by.png)
![Edit field popover with Sort and Limit (Top 50 by Count of contact). Source S15.](img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png)

**Date part, Frequency and Compare by** (`-31`, `-32`, `-33`): editing a date field shows **Date part** (None, Day of week, Month, Quarter ...) and **Frequency** (Monthly ...) and "Use fiscal year". After a date field is dragged into **Compare by**, its pencil opens **Edit date comparison** (img/dashboard-reports-32-hs-builder-edit-date-comparison.png shows the arrow on the pencil): **Filter period** ("This year to last year"), "Use fiscal year", **Break down by** ("Year"), **Apply / Cancel**. The preview then shows two colours for the two years (2024 salmon, 2025 teal) and the legend "Compare | This year to Last year".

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

![Breeze + menu and disclaimer (may be the global Breeze Assistant menu rather than builder-specific). Source S4.](img/dashboard-reports-24-hs-builder-breeze-plus-menu.png)
![Breeze chat in the builder with a preview of the proposed report; the "Apply to builder" button is not visible in this frame. Source S4.](img/dashboard-reports-25-hs-builder-breeze-chat-apply.png)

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

### 2.12 Goals (Reporting > Goals)

Goals are the source of every goal line, quota and the forecast GOAL figure.
- **Create goal ▾** (black button, next to **Export**) offers **Create from template** ("Search, view, and choose premade goal templates") and **Create from scratch** ("Create custom goals with custom property, aggregation, and more") (img/dashboard-reports-67-hs-goals-create-goal-menu.png).
- Goal form: **Goal name \*** with guidance text, **Contributors \*** radio (User goals only / Team with user goals) with a team picker, "Include contributions from extra team members" checkbox with "View team settings ↗", **Duration \*** (Monthly…) and "Align with your fiscal year settings?" checkbox (img/dashboard-reports-68-hs-goals-form-contributors-duration.png). S26 lists durations Weekly, Monthly, Quarterly, Yearly, Custom.
- Targets step: a row of monthly number inputs with steppers per team, "Switch team" dropdown, "Import team targets", year arrows, and a **Yearly Total** column ("180 calls (100%)") (img/dashboard-reports-69-hs-goals-monthly-targets.png).
- Goal page: "< Back to goals", goal name, **Refresh goal progress** link, **Actions ▾** (View goal definition, Manage account settings ↗, Update goal permissions ↗), **Edit Goal** (img/dashboard-reports-70-hs-goals-user-performance.png, img/dashboard-reports-71-hs-goals-actions-view-definition.png); meta row (Goal template, Pipeline, Duration, Start date, End date, Created by); tabs **Summary / User performance**; the User performance table has filters (Total progress breakdown, Teams, users, Pipelines, Clear all), year arrows, and a green progress bar with "220%" (img/dashboard-reports-70-hs-goals-user-performance.png).
- On deal reports, a goal can be drawn as a reference line: card pills "In The Last 30 Days | Daily" and "Compared To | Year Before", legend "Reference line", "Last year" (img/dashboard-reports-72-hs-goals-report-card-reference-line.png); in the single-object builder, **Display options ▾** has Show totals row, Cumulative, Hide markers, Show today, Show data labels, Include monthly reference line, **Include revenue goal**, and a **Comparison** dropdown (img/dashboard-reports-73-hs-goals-display-options-revenue-goal.png).
- Tier rules (S26): Starter has only the Revenue goal; Professional/Enterprise add Deals created, Calls made, Meetings booked; creating goals needs a Sales or Service Pro/Enterprise seat or Super Admin. Only goals from the Forecastable Revenue template appear in the forecast tool (S24).

![Create goal menu: Create from template / Create from scratch. Source S24.](img/dashboard-reports-67-hs-goals-create-goal-menu.png)
![Goal form: name, contributors, duration, fiscal-year alignment. Source S24.](img/dashboard-reports-68-hs-goals-form-contributors-duration.png)
![Monthly targets row with yearly total. Source S24.](img/dashboard-reports-69-hs-goals-monthly-targets.png)
![Goal performance page, User performance tab with progress bar. Source S25.](img/dashboard-reports-70-hs-goals-user-performance.png)
![Goal Actions menu with View goal definition. Source S25.](img/dashboard-reports-71-hs-goals-actions-view-definition.png)
![Goal as a reference line on a dashboard card, with a year-before comparison. Source S25.](img/dashboard-reports-72-hs-goals-report-card-reference-line.png)
![Display options with Include revenue goal and Comparison. Source S25.](img/dashboard-reports-73-hs-goals-display-options-revenue-goal.png)

### 2.13 Tier limits and gating

- Starter accounts get a curated set of report templates; templates not on the plan show an **upward-arrow** icon in the left sidebar (img/dashboard-reports-66-hs-starter-templates-upgrade-arrows.png) and preloaded dashboards chosen from the name dropdown (img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png) (S23).
- The custom report builder requires a Professional or Enterprise subscription (S4). Datasets and formula fields require Data Hub Enterprise (S4); the builder shows a **Formula fields (0/5)** section with **Add** (img/dashboard-reports-74-hs-builder-formula-fields-add.png).
- Specific users and teams access on dashboards is Enterprise only (S1, S2). Other recipients on dashboard emails need Enterprise and admin reporting permission (S8, reviewer check).
- The number of dashboards, reports per dashboard and customisable reports depend on the highest tier in the account; HubSpot gives the numbers only in its Product and Services Catalog (https://legal.hubspot.com/hubspot-product-and-services-catalog, not opened). Notes and external content count toward the per-dashboard limit (S2).
- Forecast tool: Sales Hub Pro/Enterprise with an assigned seat; history goes back up to one year (S16).

![Starter account: report templates with upward-arrow icons where the plan lacks them. Source S23.](img/dashboard-reports-66-hs-starter-templates-upgrade-arrows.png)
![Custom builder (older generation): Formula fields (0/5) with Add. Source S27.](img/dashboard-reports-74-hs-builder-formula-fields-add.png)

---

## 3. Secondary leaders

### 3.1 Salesforce Lightning dashboards

**Viewer** (img/dashboard-reports-50-sf-dashboard-view-header-component.png, dated "As of Mar 30, 2020"): header band with an orange dashboard icon, a small "Dashboard" label, the title ("Leads Dashboard") and the line "As of Mar 30, 2020 1:58 PM · Viewing as Barbara Weinstein". Components are white cards: title at top left, expand icon at top right, chart, and a "View Report (Leads by Lead Source)" link at the bottom. The donut shows its total (22) in the centre. The viewer's header buttons (Refresh, Edit, Subscribe, Follow) are not in any captured image.

![Salesforce dashboard viewer (2020 image): "As of … · Viewing as …" header, component with expand icon and View Report link. Source S18.](img/dashboard-reports-50-sf-dashboard-view-header-component.png)

**Builder** (img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png): name with pencil at top left; at top right **+ Widget ▾** (Chart or Table, Text, Image), **+ Filter**, undo, redo, gear (properties), **Save ▾**, **Done**. Metric widgets show a title, one large coloured number ("$4.7M", "$1.8M", "$2.9M") and "View Report (…)". Hover shows pencil and ×; dragging shows a move cursor over grey grid cells.

**Why the numbers are coloured (text, S29).** A metric component can use conditional highlighting: Low / Middle / High Range Color, split by Breakpoint 1 and Breakpoint 2 (up to three ranges). The colours in img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png are therefore set by the data ranges, not added for decoration.

**Add Widget dialog** (img/dashboard-reports-49-sf-add-widget-dialog.png):
- Report (with clear) and "Use chart settings from report".
- **Display As** icon grid: bars, stacked bars, line, donut, metric "123", gauge, funnel, scatter, table.
- Value ("Record Count"), Sliced By ("Lead Source"), Display Units ("Shortened Number").
- Show Values, Show Percentages, Combine Small Groups into "Others".
- Live **Preview** on the right; Cancel / Add.

![Salesforce dashboard builder: + Widget menu, + Filter, metric widgets with coloured numbers, drag over grid. Source S18.](img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png)
![Salesforce Add Widget dialog with live preview; Display As includes funnel and gauge. Source S18.](img/dashboard-reports-49-sf-add-widget-dialog.png)

**Filters, subscriptions, dynamic dashboards (text only):**
- **Filters:** up to five filters on Lightning dashboards in all editions since Spring '24 (S28).
- **Widget cap:** about 25 widgets per dashboard, of which up to 20 can be charts or tables. This comes from a secondary source (S31) and is not confirmed on Salesforce's own pages.
- **Subscribe** (S30):
  - Opened on the dashboard, or from the row menu on the Dashboards tab.
  - Edit Subscription sets the schedule.
  - Edit Recipients adds users, groups or roles that have access to the dashboard.
  - Clearing "Receive new results by email when dashboard is refreshed" refreshes on schedule without sending email.
  - Recipients see the data of the user the dashboard runs as.
- **View Dashboard As** (S18): either the dashboard viewer (a dynamic dashboard) or let viewers choose. Dynamic dashboards cannot be saved in a private folder.

### 3.2 Zoho Books Home dashboard (money side)

These screens come from the live India demo, captured on 20 December 2026 (S21), unless a caption says "help image".

**Page layout** (img/dashboard-reports-75-zoho-demo-home-dashboard.png):
- A yellow "DEMO ACCOUNT" banner (demo only).
- Dark top bar: Books logo, search ("Search in Customers ( / )"), organisation name, blue + quick-create, bell and gear.
- Left navigation: Home, Items, Sales, Purchases, Time Tracking, Banking, Accountant, Reports, Documents.
- Header: "Hello, Demo User", "Demo Org", and a helpline block that lists Indian languages.
- Tabs: **Dashboard**, **Getting Started**, **Recent Updates**. The demo has no Announcements tab; the help image img/dashboard-reports-60-zoho-home-tabs-getting-started.png still shows one.

**Panel style.** White cards with a light grey header strip. Titles have a dotted underline (a help tooltip trigger, img/dashboard-reports-80-zoho-demo-cash-flow-period-menu.png). The control at the right of the header is either ⊕ New or a period dropdown with a grey caret in the current UI (the 2024 help images show a blue caret) ("This Fiscal Year ⌄").

**The panels:**
- **Total Receivables** (img/dashboard-reports-76-zoho-demo-total-receivables.png, img/dashboard-reports-78-zoho-demo-receivables-new-menu.png, img/dashboard-reports-53-zoho-receivables-overdue-buckets.png):
  - "Total Unpaid Invoices" with the total in large type ("₹372,580.05").
  - One thin bar: blue for the current share, orange for the overdue share.
  - An inline line: "■ Current : ₹0.00   ■ Overdue : ₹372,580.05 ▾".
  - **⊕ New** offers New Invoice, New Recurring Invoice, New Customer Payment (img/dashboard-reports-78-zoho-demo-receivables-new-menu.png).
  - The Overdue caret opens ageing buckets: 1-15 Days, 16-30 Days, 31-45 Days, Above 45 days. This comes from the help image img/dashboard-reports-53-zoho-receivables-overdue-buckets.png; the caret did not open in the demo capture.
  - No period menu.
- **Total Payables** (img/dashboard-reports-77-zoho-demo-total-payables.png):
  - Same layout, labelled "Total Unpaid Bills".
  - New offers New Bill, New Vendor Payment, New Recurring Bill (S19).
  - No period menu.
- **Cash Flow** (img/dashboard-reports-79-zoho-demo-cash-flow.png, img/dashboard-reports-80-zoho-demo-cash-flow-period-menu.png):
  - Single-series area chart with a dot per month; y-axis in K.
  - Right column, top to bottom:
    - "Cash as on 01/01/2026 ₹13,56,598.65" (underlined link);
    - "Incoming ₹2,32,53,901.42 ( + )";
    - "Outgoing ₹2,58,026.46 ( - )";
    - "Cash as on 31/12/2026 ₹2,16,39,276.31 ( = )" (underlined link).
  - Period menu: This Fiscal Year, Previous Fiscal Year, Last 12 Months.
- **Income and Expense** (img/dashboard-reports-81-zoho-demo-income-expense.png, img/dashboard-reports-82-zoho-demo-income-expense-period-menu.png):
  - Legend with totals: "Total Income" (green) and "Total Expenses" (red).
  - **Accrual / Cash** toggle.
  - Paired monthly bars.
  - Note: "* Income and expense values displayed are exclusive of taxes."
  - Period menu: This Fiscal Year, Previous Fiscal Year, Last 12 Months, Last 6 Months.
- **Top Expenses** (img/dashboard-reports-83-zoho-demo-top-expenses-donut.png, img/dashboard-reports-84-zoho-demo-top-expenses-period-menu.png):
  - Donut with "All Expenses ₹21757.74" in the centre, and a legend of accounts with amounts. The legend shows "$" amounts beside a ₹ total, which looks like a quirk of the demo data.
  - Period menu: This Fiscal Year, This Quarter, This Month, Previous Fiscal Year, Previous Quarter, Previous Month, Last 6 Months, Last 12 Months.
- **Projects** (help image img/dashboard-reports-58-zoho-projects-unbilled.png): two big-number tabs, Unbilled Hours and Unbilled Expenses; a project row with a "Budget Hours" bar; a "Show All Projects" link.
- **Account Watchlist** (help image img/dashboard-reports-59-zoho-account-watchlist.png): selected accounts with their balances, and an Accrual/Cash dropdown.

**Number format and fiscal year in the demo:**
- Digit grouping is mixed. Cash Flow uses lakh grouping (₹13,56,598.65). Receivables, Payables and Income and Expense use western grouping (₹372,580.05).
- The demo organisation's fiscal year runs January to December, so the fiscal year is an organisation setting, not fixed by Zoho.

![Zoho Books live demo Home: Dashboard tab, Receivables, Payables, Cash Flow. Source S21.](img/dashboard-reports-75-zoho-demo-home-dashboard.png)
![Total Receivables: large total, one bar, inline Current / Overdue. Source S21.](img/dashboard-reports-76-zoho-demo-total-receivables.png)
![Total Payables. Source S21.](img/dashboard-reports-77-zoho-demo-total-payables.png)
![Receivables ⊕ New menu. Source S21.](img/dashboard-reports-78-zoho-demo-receivables-new-menu.png)
![Cash Flow with linked opening and closing cash. Source S21.](img/dashboard-reports-79-zoho-demo-cash-flow.png)
![Cash Flow period menu (three options). Source S21.](img/dashboard-reports-80-zoho-demo-cash-flow-period-menu.png)
![Income and Expense with Accrual / Cash toggle and tax note. Source S21.](img/dashboard-reports-81-zoho-demo-income-expense.png)
![Income and Expense period menu (four options). Source S21.](img/dashboard-reports-82-zoho-demo-income-expense-period-menu.png)
![Top Expenses donut with the total in the centre. Source S21.](img/dashboard-reports-83-zoho-demo-top-expenses-donut.png)
![Top Expenses period menu (eight options). Source S21.](img/dashboard-reports-84-zoho-demo-top-expenses-period-menu.png)
![Overdue ageing buckets (help image, 2024 styling, "Rs."). Source S19.](img/dashboard-reports-53-zoho-receivables-overdue-buckets.png)
![Projects panel (help image). Source S19.](img/dashboard-reports-58-zoho-projects-unbilled.png)
![Account Watchlist (help image). Source S19.](img/dashboard-reports-59-zoho-account-watchlist.png)
![Home tabs including Announcements (help image; the live demo has no Announcements tab). Source S19.](img/dashboard-reports-60-zoho-home-tabs-getting-started.png)

### 3.3 Zoho Books Custom Dashboards

The fixed Home described above is Zoho's **Default Dashboard**. Users can also build more dashboards (S22, help images):
- **New Dashboard** modal (img/dashboard-reports-85-zoho-custom-new-dashboard-access.png, img/dashboard-reports-86-zoho-custom-user-access-levels.png):
  - Dashboard Name\* and Description.
  - **Provide Access To**: Only Me / Only Selected Users & Roles / Everyone.
  - With selected users, each user gets **View only** or **View and Manage** (img/dashboard-reports-86-zoho-custom-user-access-levels.png).
- **Dashboard Setup page** (img/dashboard-reports-89-zoho-custom-setup-edit-panel.png):
  - Left list with **Predefined Panels** and **Report Panels**.
  - Panels can be dragged to reorder. Report panels can also be resized by their corners.
  - Each panel's gear opens Edit / Delete.
  - **Save Changes** at top right.
- **New Panel** wizard:
  - Panel Details step: Report, Time Period, Report By\*, Panel Name\*, Description; Next / Cancel (img/dashboard-reports-87-zoho-custom-new-panel-details.png).
  - Preferences step: Chart Type\*, X-Axis Data Points\*, Display Date By\*, Y-Axis Data Points\*, Sort by\*, with a live preview; Save / Cancel (img/dashboard-reports-88-zoho-custom-panel-preferences.png).
- **Dashboard switcher** (img/dashboard-reports-90-zoho-custom-dashboard-list-favourites.png):
  - Search box.
  - "Default Dashboard" labelled "System".
  - User dashboards labelled "Created By Me", with orange favourite stars.
  - "⊕ New Dashboard".
  - img/dashboard-reports-91-zoho-custom-dashboard-settings-menu.png shows three favourite dashboards as tabs under the greeting (Sales Dashboard, Purchases Dashboard, Reports Dashboard) followed by a caret for the switcher, with no Default tab in view. (S22 text says up to three favourites, with two shown beside the default; the image does not show that layout.)
- **Dashboard gear menu** (img/dashboard-reports-91-zoho-custom-dashboard-settings-menu.png): Reorder Panels, Edit Dashboard, Delete Dashboard. The default dashboard cannot be edited, reordered or deleted (S22).
- **Role permission** "Allow Dashboard Management", plus one visibility checkbox per Home panel (img/dashboard-reports-92-zoho-custom-allow-dashboard-management.png).

![New Dashboard with access choices. Source S22.](img/dashboard-reports-85-zoho-custom-new-dashboard-access.png)
![Per-user View only / View and Manage. Source S22.](img/dashboard-reports-86-zoho-custom-user-access-levels.png)
![New Panel, Panel Details step. Source S22.](img/dashboard-reports-87-zoho-custom-new-panel-details.png)
![New Panel, Preferences step with preview. Source S22.](img/dashboard-reports-88-zoho-custom-panel-preferences.png)
![Panel gear menu Edit / Delete on the setup page. Source S22.](img/dashboard-reports-89-zoho-custom-setup-edit-panel.png)
![Dashboard list with Default Dashboard (System), favourites and New Dashboard. Source S22.](img/dashboard-reports-90-zoho-custom-dashboard-list-favourites.png)
![Dashboard gear menu: Reorder Panels, Edit Dashboard, Delete Dashboard. Source S22.](img/dashboard-reports-91-zoho-custom-dashboard-settings-menu.png)
![Role permission "Allow Dashboard Management". Source S22.](img/dashboard-reports-92-zoho-custom-allow-dashboard-management.png)

---

## 4. Phone app (HubSpot iOS / Android)

**Navigation.**
- Bottom tab bar: **Home, Contacts, Deals, Tasks**, plus a search button (img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-47-hs-mobile-home-appstore.png).
- Dashboards are reached from the hamburger **Menu** > Dashboards (S7).
- A floating gradient **✦ Ask Breeze Assistant** pill sits above the tab bar. In img/dashboard-reports-45-hs-mobile-dashboard-filters.png it overlaps the chart on the lower report card; in img/dashboard-reports-46-hs-mobile-report-open-full.png it is a round ✦ button.

**Phone Home** (img/dashboard-reports-47-hs-mobile-home-appstore.png). This is an App Store marketing image, not a device capture. It shows:
- A top bar with menu, mic, bell, + and ⋮.
- A date line and a serif greeting.
- Suggested-action cards: "Prep for 3 upcoming meetings" and "Review next steps from 2 meetings".

![HubSpot phone Home (App Store marketing image, with a phone frame and headline added by HubSpot). Source S17.](img/dashboard-reports-47-hs-mobile-home-appstore.png)

**Dashboards screen** (img/dashboard-reports-45-hs-mobile-dashboard-filters.png):
- Nav bar: "< Dashboards", with share and + icons.
- The dashboard name in a bordered dropdown pill ("Sales Team Performance ▾").
- Chips **All Data ▾**, **Owners ▾**, **Teams ▾**, and a **Reset** text button.
- Full-width report cards. Titles wrap to two lines, each card has a refresh icon at top right, and inner pills read "All time" and "Filters (1)".
- From S7: tapping the name switches dashboards, and All Data opens a date-range sheet with Apply.

**Report view** (img/dashboard-reports-46-hs-mobile-report-open-full.png). From S7, tapping a card opens it.
- Full screen, with **Close**, "Report" and a share icon.
- Title and description, truncated with **More**.
- The same filter chips and an expand icon.
- Table rows shown as links with ↗.
- From S7: tapping a row opens the record, tapping a KPI value opens a drill-down table, and **Generate Insights** sits at the bottom.

![Phone Dashboards screen: switcher pill, chips, Reset, cards with refresh icons; the Breeze pill overlaps a card. Source S7.](img/dashboard-reports-45-hs-mobile-dashboard-filters.png)
![Phone full-screen Report view with linked rows. Source S7.](img/dashboard-reports-46-hs-mobile-report-open-full.png)

**Dropped on phone (S7):**
- Notes and external content.
- Owner & Team filters on custom reports.
- Any editing: no drag, no resize, no builder.
- "+ AI Report" appears only in a search summary (unverified).
- Forecast is in the sidebar (S16), but no screenshot of it was found.

**Tablet and dark mode.** No tablet or dark-mode screenshot was found for HubSpot reporting. Both are unverified.

---

## 5. Customisation the leader offers

**HubSpot dashboards:**
- Created from templates or blank.
- Name, description, tags and owner.
- Access levels. Access for specific users and teams needs Enterprise.
- A default dashboard per user and up to 10 favourites.
- Colour theme: Default, My brand kit, or No theme.
- Sections (beta), notes and external content.
- A metric row of up to six metrics.
- Quick filters: up to five per dashboard, including multi-property and dynamic ones.
- Dashboard-wide Frequency and fiscal year.

**HubSpot reports:**
- Report types: single-object, custom builder, AI-generated, journey and attribution.
- Field settings: aggregation, sort, limit, date part, frequency, Compare by.
- AND/OR filter groups and style options.
- Formula fields, up to five per report (img/dashboard-reports-74-hs-builder-formula-fields-add.png).
- Up to five saved configurations per report in the viewer.
- Tags, brand, owner and access.

**HubSpot goals** (img/dashboard-reports-67-hs-goals-create-goal-menu.png, img/dashboard-reports-68-hs-goals-form-contributors-duration.png, img/dashboard-reports-69-hs-goals-monthly-targets.png):
- Created from a template or from scratch.
- Contributors, duration and monthly targets.
- Can be aligned to the fiscal year.

**HubSpot sharing:**
- Email once or on a recurring schedule.
- Slack and Google Chat.
- Export as a data file (supported report types only) or as an image.
- Share a dashboard as a template.

**HubSpot sales analytics:**
- Stage selection, including optional stages.
- Forecast categories, weights, a submission schedule and reminders.

**Salesforce:**
- Up to five dashboard filters.
- Conditional highlighting.
- Subscriptions.
- Dynamic dashboards.

**Zoho Books:**
- Custom dashboards, with access set per user or per role.
- Predefined panels and report panels.
- Per-panel chart type, axes, sort and period.
- Panels can be reordered and resized.
- Favourites, the Account Watchlist, and an Accrual/Cash basis switch.

---

## 6. Checklist

Each item is one behaviour a tester can perform in the running product and mark Pass/Fail. "Evidence" names the leader screenshot that shows it. Where an image shows only part of an item, the item states what the image shows, and the rest is cited to a help page as "(Per S#.)". (SF) = Salesforce, (Zoho) = Zoho Books.

### 6.1 Homepage

- [ ] **RPT-001** Home shows today's date in small grey text above a large greeting with the user's first name. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png, img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-002** A "Customize Home" control sits at the top right of Home. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-003** An icon button sits next to Customize Home (per S9 it shows or hides the right side panel). Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-004** The right panel is titled "Your day at a glance" with tabs Overview, Meetings, Tasks and more. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-005** The Overview tab lists plain counts: a large number with a label under it (Meetings, Tasks, Activities), with no charts or icons. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-006** A meetings card lists today's meetings with time, linked name and status pills ("Starting soon", a deal value). Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-007** A card can contain a tip strip with an orange border and a linked action. Evidence: img/dashboard-reports-01-hs-home-new-homepage.png
- [ ] **RPT-008** Customize Home opens a modal with left tabs About you, Daily brief, Side panel and a Cancel / Save footer. Evidence: img/dashboard-reports-02-hs-home-customize-dialog.png
- [ ] **RPT-009** About you holds a free-text field "How you'll use Home". Evidence: img/dashboard-reports-02-hs-home-customize-dialog.png
- [ ] **RPT-010** The Meetings widget has a + (new meeting) button and < date > arrows. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-011** A meeting row shows "✦ Prep" and a greyed "Join" button (per S9, Join works when the meeting is live). Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-012** The Tasks widget has an Open / Completed segmented toggle and a + button. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-013** A task row shows a round complete checkbox, title, priority pill and due date. Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-014** Widget titles show a count after a bullet ("Meetings • 1", "Tasks • 1"). Evidence: img/dashboard-reports-03-hs-home-legacy-meetings-tasks.png
- [ ] **RPT-015** "Needs your attention" shows its item count in a magenta-on-pink pill; each row has an action button and an X (per S9 the X dismisses the alert). Evidence: img/dashboard-reports-04-hs-home-needs-attention.png
- [ ] **RPT-016** Recent activity shows a card per recently edited record with object type, status pill, linked name and "You edited … ago". Evidence: img/dashboard-reports-05-hs-home-recent-activity.png
- [ ] **RPT-017** The Insights widget lists insight titles on the left, a chart on the right, and a "Load more insights" button. Evidence: img/dashboard-reports-06-hs-home-insights.png
- [ ] **RPT-018** The Customize layout panel lists the widgets (Meetings, Tasks, Activity Feed, Metrics, Needs attention, Recent activity), each with a drag handle (per S9, dragging reorders them). Evidence: img/dashboard-reports-07-hs-home-customize-layout-panel.png

### 6.2 Dashboard header and switching

- [ ] **RPT-019** The dashboard header shows a star icon before the dashboard name. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-020** Clicking the dashboard name opens a dropdown with a "Search dashboards" box and "Recently viewed" and "Other dashboards" groups. Evidence: img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png
- [ ] **RPT-021** The default dashboard shows a "Default" pill next to its name. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-022** The header shows, in order: Manage dashboards link, Create dashboard, Actions ▾, Share ▾, Add content ▾ (filled), and a gear icon button. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-023** Add content is the only filled button in the header; the others are outlined. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-024** The header buttons sit right-aligned on the same row as the dashboard name. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-025** Depending on the account, the header shows either a gear icon (current header in img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png) or the access level as text ("Assigned: Super admins and owner" / "Assigned: Everyone can edit"); img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png, a 2026 Starter account with the "Add content ▾" header, shows "Assigned:". Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png
- [ ] **RPT-026** The filter bar shows "✓ Autosaved", and the canvas has no Save button. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-027** The filter bar has a circular-arrows refresh icon (per S2 it refreshes every report). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-028** On Starter, the Manage dashboards slot reads "Explore reports". Evidence: img/dashboard-reports-65-hs-dashboard-switcher-dropdown.png

### 6.3 Filter bar and dashboard filters

- [ ] **RPT-029** The filter bar starts with "Quick filters", shown with a pencil when filters exist and with + when there are none. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-030** Each quick filter is a bold label with a caret; Teams and Owners show a lightning icon (per S3 the lightning marks a dynamic quick filter). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-031** A vertical divider separates the quick filters from "Advanced filters" (sliders icon). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-032** The Advanced filters panel groups filters by data source and shows how many reports each group applies to ("apply to 4 out of 5 reports"). Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-033** Hovering a dashboard filter shows a trash icon with the tooltip "Remove this filter". Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-034** Filters within one data source are joined by "and" (per S3, a dashboard filter only affects reports with that data source and overrides a matching report filter). Evidence: img/dashboard-reports-15-hs-dashboard-filter-panel-remove-filter.png
- [ ] **RPT-035** The email panel's info tooltip lists the currently applied dashboard filters, grouped by data source. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png

### 6.4 Metric row

- [ ] **RPT-036** A "Metrics ▾" button sits in the filter bar (per S2 it shows, creates and manages metrics). Evidence: img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-037** The metric row shows white cards, each with a small bold label and one large number. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-038** Metric cards show no sparkline, trend arrow, icon or colour fill. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-039** Currency metrics are abbreviated ("$8.75M"); averages show decimals ("11.5"). Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png
- [ ] **RPT-040** A thin rule separates the metric row from the report grid. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png, img/dashboard-reports-09-hs-dashboard-metrics-button.png
- [ ] **RPT-041** The metric cards in a row are equal in width. Evidence: img/dashboard-reports-08-hs-dashboard-header-and-metric-row.png

### 6.5 Report grid, cards, drag and resize

- [ ] **RPT-042** The canvas shows a grid of light grey placeholder cells. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-043** Each report card shows a six-dot drag handle left of its title. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-044** A card being dragged floats above the grid with a shadow, and a dashed outline marks the drop target. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png
- [ ] **RPT-045** The dashed drop outline spans whole grid cells. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-62-hs-add-report-drag-from-panel-to-grid.png
- [ ] **RPT-046** The bottom-right corner of a card shows a dotted resize handle (per S2, dragging it changes the width). Evidence: img/dashboard-reports-13-hs-dashboard-resize-report.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png, img/dashboard-reports-64-hs-add-report-added-toast-and-check.png
- [ ] **RPT-047** The card title is bold and is truncated with an ellipsis ("Lead creation broken down b…"). Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-048** An (i) icon follows the card title (per S12, hover shows the report description). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-049** Grey pills under the title show the date range and frequency ("This Entire Month | Weekly", "All time", "In The Last 365 Days"). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-050** A "Filters (n)" pill shows when the report has its own filters. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-051** The top right of a card shows refresh, ✦ (AI), View and filter (sliders) and ⋮ icons. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-052** The ⋮ menu lists: Edit in Report Builder, Clone, Rename, Export unsummarized data, Share via, Move, divider, Change owner, Add to dashboard, Set tags, Remove from dashboard, Delete. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-053** A newly added menu item shows a green "New" badge (Set tags). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-054** "Remove from dashboard" and "Delete" are separate menu items (per S5, Delete removes the report everywhere). Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png
- [ ] **RPT-055** Charts show a legend line of coloured dots with series names above the chart. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-056** Bar charts show the value at the end or top of each bar. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-057** Line charts show hollow point markers and a vertical dashed hover line. Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-058** A goal series ("Revenue goal") is drawn on the same chart as the actual values. Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-059** Axis titles show the aggregation and the field ("(Sum) Closed amount in company currency", "Close Date"). Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-060** Long x-axis labels are rotated and truncated. Evidence: img/dashboard-reports-11-hs-dashboard-report-card-menu.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-061** Grid lines are light dashed grey; single-series charts use one muted colour. Evidence: img/dashboard-reports-12-hs-dashboard-drag-report-drop-outline.png, img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-062** A report with no data shows a grey illustration and "There is no data to show in this time frame. Try changing the date range." Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png

### 6.6 Add content and Add reports panel

- [ ] **RPT-063** The Add reports panel opens at the right, with the title "Add reports", a purple "Beta" pill, an X and a "Search reports" box (per S2 it opens from Add content ▾ > Report). Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-064** The panel has tabs My reports and Ready-made reports. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-065** The panel has list / grid view icons. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-066** Each report row shows a drag handle, (i), the report name as a link, the owner, and "Last updated" with date, time and time zone. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-067** Hovering a report row shows a "+ Add" button. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png
- [ ] **RPT-068** Hovering the row handle shows the tooltip "Drag to add"; dragging the row onto the grid shows a floating row with a green + and a dashed drop target. Evidence: img/dashboard-reports-61-hs-add-report-drag-to-add-tooltip.png, img/dashboard-reports-62-hs-add-report-drag-from-panel-to-grid.png
- [ ] **RPT-069** While the panel is open, the canvas stays visible to its left. Evidence: img/dashboard-reports-10-hs-dashboard-add-reports-panel-and-empty-card.png, img/dashboard-reports-64-hs-add-report-added-toast-and-check.png

### 6.7 View and filter (report viewer)

- [ ] **RPT-070** A View and filter (sliders) icon sits on each card (per S12 it opens the report viewer). Evidence: img/dashboard-reports-14-hs-dashboard-card-view-and-filter-icon.png
- [ ] **RPT-071** The report viewer header shows "< Back", a star, the report title, and Save ▾, Customize, Actions ▾. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png
- [ ] **RPT-072** The viewer toolbar starts with a search control (per S13 it filters rows by text). Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png
- [ ] **RPT-073** The toolbar has a date property dropdown ("Create Date") and a date range dropdown ("All time", "This quarter so far"). Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-074** The toolbar shows a data-source quick filter ("Associated company ▾"). Evidence: img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-075** "+ More" opens a "More filters" popover with Edit and + Add. Evidence: img/dashboard-reports-37-hs-report-viewer-more-filters-popover.png
- [ ] **RPT-076** The toolbar has an "Advanced filters" button (img/dashboard-reports-35-hs-report-viewer-toolbar-search.png); the filter-group editor is shown in img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png. Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-077** "Reset filters" is greyed out when no filter is applied (img/dashboard-reports-35-hs-report-viewer-toolbar-search.png) and turns bold once a filter is set (img/dashboard-reports-36-hs-report-viewer-date-property-range.png). Evidence: img/dashboard-reports-35-hs-report-viewer-toolbar-search.png, img/dashboard-reports-36-hs-report-viewer-date-property-range.png
- [ ] **RPT-078** Advanced filters show "Group 1" with clone and delete icons. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-079** Each filter row has property, operator and value controls and an ×; a boolean value uses a True / False toggle. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-080** "and" joins filters inside a group, with "+ Add filter"; "or" joins groups, with "+ Add filter group". Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png
- [ ] **RPT-081** The filter panel has a "Discard" button. Evidence: img/dashboard-reports-38-hs-advanced-filter-groups-and-or.png

### 6.8 Drill-down

- [ ] **RPT-082** A "Report details" dialog lists the records behind a value (per S10 it opens when you click a data point). Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-083** The dialog shows a breadcrumb: report name > clicked value. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-084** The dialog states the row count ("15 rows grouped by:"). Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-085** "Select a dimension" lists every field, with its object name underneath, for regrouping. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-086** The dialog has "Export unsummarized data" and "Save as report" buttons. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-087** Column headers have sort arrows, and the sorted column header is tinted. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-088** Record names are links with an external-link icon (per S10 they open in a new tab). Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png
- [ ] **RPT-089** Empty values show "(No value)" or a dash. Evidence: img/dashboard-reports-17-hs-drilldown-report-details-dialog.png, img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png

### 6.9 Share and scheduled email (panel shown in pre-2024 styling)

- [ ] **RPT-090** An "Email this dashboard" right panel holds the email settings (per S8 it opens from Share ▾). Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-091** "Is this a recurring email?" is set to "No, this email will only be sent once". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-092** Internal recipients is required (asterisk); selected users show as removable chips with name and email. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-093** The "Other recipients" field has an info icon (per S8, outside recipients get one-time emails only, from a connected domain, at most 100 a day). Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-094** The Email subject field contains "Sarah's Dashboard". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-095** "Attach downloadable file" shows "No attachment". Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-096** "Reports in export" offers Include all reports (selected) or Include selected reports. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-097** "Dashboard context" offers Send without dashboard filters, Send with current dashboard filters, and Send with a filter preset. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-098** The footer has Send now (primary), Preview (↗) and Cancel. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png
- [ ] **RPT-099** A footer hint points to the allowlist and share-notification settings. Evidence: img/dashboard-reports-16-hs-dashboard-email-this-dashboard-panel.png

### 6.10 Reports list

- [ ] **RPT-100** The reports page title is "My reports", with an Actions ▾ button at top right. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-101** View tabs: All reports, Custom reports, Favorites, then "+ Add view (3/50)" and "All views". Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-102** A list / grid toggle sits at the left of the filter row. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-103** Filter dropdowns: Dashboard, Owner, Last updated, Brand, Assigned, Tags. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-104** Active filters show as grey chips, each with an ×. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-105** A "Clear filters" link sits below the filter row. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-106** Four icon buttons sit at the right of the filter row; the last one (save) appears disabled. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-107** Table columns: select checkbox, favourite star, Name (sortable), Dashboards (count link), Owner (sortable), Brand. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-108** The table header has a checkbox (per S5, selected rows get bulk actions Delete, Change owner, Manage access, Add to a dashboard, Set brand). Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-109** Each row has a star, and there is a Favorites tab (per S5, starring adds the report to Favorites, up to 10). Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-110** The Dashboards column shows an underlined count. Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png
- [ ] **RPT-111** Report names are teal links preceded by an (i). Evidence: img/dashboard-reports-18-hs-reports-list-filters-and-views.png

### 6.11 Create report and library

- [ ] **RPT-112** "Create report" is a split button whose caret opens a menu of report types (per S6, the main part opens the report library; no screenshot of the library). Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png
- [ ] **RPT-113** The type menu shows four cards, each with title, description and wireframe thumbnail: Custom report, AI-generated report, Customer journey report, Attribution report. Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png
- [ ] **RPT-114** "Create dashboard" is a filled button next to Create report. Evidence: img/dashboard-reports-19-hs-create-report-dropdown.png

### 6.12 Custom report builder

- [ ] **RPT-115** (current builder) The Data source field shows the chosen sources as chips: the primary chip is blue and the others are grey. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png, img/dashboard-reports-21-hs-builder-association-labels-popover.png
- [ ] **RPT-116** The source picker has a search box and Data source / Dataset toggle chips. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-117** The first source ticked gets a "Primary" tag. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-118** The picker shows "Records included" counts and "How records are related". Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-119** The picker footer has Cancel, Clear all and Apply. Evidence: img/dashboard-reports-20-hs-builder-data-source-picker.png
- [ ] **RPT-120** A ⋮ next to Data source opens "Choose association labels", with one selector per object pair and a Save button. Evidence: img/dashboard-reports-21-hs-builder-association-labels-popover.png
- [ ] **RPT-121** (current builder) Visualization is a dropdown pill showing a chart icon and name. Evidence: img/dashboard-reports-21-hs-builder-association-labels-popover.png, img/dashboard-reports-22-hs-builder-edit-field-aggregation.png
- [ ] **RPT-122** (older builder) The channel boxes X-axis, Y-axis, Break down by, Compare by and Fields read "Drag fields here" when empty. Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-123** Field chips show a type icon, the name with its aggregation, a pencil (tooltip "Edit field") and an ×. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-29-hs-builder-chart-types-compare-by.png
- [ ] **RPT-124** In the older builder, measure chips are green (img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png); in the current builder they are white with a # icon (img/dashboard-reports-22-hs-builder-edit-field-aggregation.png). (Per S4, measures are "green" and dimensions "grey".) Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-125** The "Add data fields" panel has "Search across sources" and source chips. Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png
- [ ] **RPT-126** The Edit field popover has Name, Aggregation, Cancel and Apply. Aggregation is shown disabled both for a dimension ("None", img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png) and for a count measure ("Distinct count", img/dashboard-reports-22-hs-builder-edit-field-aggregation.png). Name has a reset control, which varies: undo icon (img/dashboard-reports-22-hs-builder-edit-field-aggregation.png), "Reset name" (img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png), "Restore default" (img/dashboard-reports-31-hs-builder-date-part-frequency.png). Evidence: img/dashboard-reports-22-hs-builder-edit-field-aggregation.png, img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png, img/dashboard-reports-31-hs-builder-date-part-frequency.png
- [ ] **RPT-127** Edit field has Sort (Label/Value, Ascending/Descending) and Limit (Top N by a measure). Evidence: img/dashboard-reports-30-hs-builder-edit-field-sort-limit.png
- [ ] **RPT-128** Date fields show Date part, Frequency and "Use fiscal year". Evidence: img/dashboard-reports-31-hs-builder-date-part-frequency.png
- [ ] **RPT-129** (older builder) The Chart grid shows 13 icon buttons. Recognisable types: smart chart, vertical bar, horizontal bar, line, scatter, area, donut, pie, KPI, table, a combination-style icon and gauge. One icon is unidentified, and no funnel is shown. The selected type is highlighted. Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-31-hs-builder-date-part-frequency.png
- [ ] **RPT-130** The pencil on a Compare by date chip opens "Edit date comparison", with Filter period, Use fiscal year, Break down by, Apply and Cancel. Evidence: img/dashboard-reports-32-hs-builder-edit-date-comparison.png, img/dashboard-reports-29-hs-builder-chart-types-compare-by.png
- [ ] **RPT-131** With Compare by set, the preview shows one colour per period and the legend line "Compare | This year to Last year". Evidence: img/dashboard-reports-29-hs-builder-chart-types-compare-by.png, img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-132** The preview toolbar has Undo, Redo, a refresh icon and "Refresh as I make changes". Evidence: img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png
- [ ] **RPT-133** The preview has "Sort by" and "Show: All data" dropdowns and Actions ▾. Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-134** An "Unsummarized data / Summarized data" toggle sits under the chart. Evidence: img/dashboard-reports-33-hs-builder-compare-preview-summarized-table.png, img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-135** The summarized table includes a "(No value)" row and a bold "Report Total" row. Evidence: img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-136** Summarized values are underlined links (per S15 they drill into the records). Evidence: img/dashboard-reports-34-hs-builder-summarized-table-no-value-total.png
- [ ] **RPT-137** The Actions menu: Export unsummarized data, Undo, Redo, Refresh, and "Refresh as I make changes" (shown on). Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-138** "Share Link" opens a popover with the URL and a Copy button. Evidence: img/dashboard-reports-27-hs-builder-share-link-copy.png
- [ ] **RPT-139** A "Debug mode" toggle sits above the preview. Evidence: img/dashboard-reports-26-hs-builder-actions-menu-export.png, img/dashboard-reports-28-hs-builder-refresh-as-i-make-changes.png
- [ ] **RPT-140** The Template tab has chips "For you", "Contacts", "Companies" and a filter popover with Data source, Visualization and Apply. Evidence: img/dashboard-reports-23-hs-builder-template-tab-filter.png
- [ ] **RPT-141** Template cards show a chart thumbnail and a title. Evidence: img/dashboard-reports-23-hs-builder-template-tab-filter.png
- [ ] **RPT-142** The Breeze panel shows the assistant's description of the proposed report with a chart preview (per S4, "Apply to builder" loads it; that button is not in a screenshot). Evidence: img/dashboard-reports-25-hs-builder-breeze-chat-apply.png
- [ ] **RPT-143** The Breeze prompt box has +, mic and send, and the disclaimer "AI-generated content may be inaccurate." (img/dashboard-reports-24-hs-builder-breeze-plus-menu.png may be the global Breeze menu rather than one specific to the builder.) Evidence: img/dashboard-reports-24-hs-builder-breeze-plus-menu.png, img/dashboard-reports-25-hs-builder-breeze-chat-apply.png

### 6.13 Sales analytics and forecast

- [ ] **RPT-144** The Sales analytics suite shows a Quick answers box with question pills and "See all (11)". Evidence: img/dashboard-reports-39-hs-sales-analytics-quick-answers.png
- [ ] **RPT-145** Sales reports have an Over time / Totals toggle. Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-146** A yellow "Limited Data" pill sits next to "Last Month" and "Filters (5)". Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-147** The activity report stacks activity types per user in horizontal bars, with the total at each bar's end. Evidence: img/dashboard-reports-40-hs-sales-activity-report-over-time-totals.png
- [ ] **RPT-148** The Edit stages dialog has search, a Pipelines filter, a checkbox list, "Selected stages (14/15)", drag handles, an Optional checkbox per stage, and Apply / Cancel / Clear. Evidence: img/dashboard-reports-41-hs-sales-edit-stages-dialog.png
- [ ] **RPT-149** The forecast category report shows two headline numbers with uppercase labels above the chart. Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-150** The forecast category legend shows Pipeline, Best case, Commit, Closed won, the goal line, and a hollow dot for the manual forecast. Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-151** A bar tooltip shows the owner, the goal and the attainment. Evidence: img/dashboard-reports-42-hs-sales-forecast-category-report.png
- [ ] **RPT-152** The forecast tool has Deal stage / Forecast category tabs and Pipeline and Close Date dropdowns. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-153** The forecast summary shows GOAL, CLOSED WON, GAP and FORECAST SUBMISSION as four plain numbers. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-154** Forecast rows show a goal-attainment bar ("No goals set" when none), the weighted pipeline with a deal-count link, and coverage. Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png
- [ ] **RPT-155** The forecast panel has Submit and History tabs, Pipeline, Forecast period, Forecast amount, Note, and past submissions with delete. Evidence: img/dashboard-reports-44-hs-forecast-submission-panel.png
- [ ] **RPT-156** The History tab has < > period arrows and shows "No forecast submission history." and Forecast Accuracy "N/A" (per S16, history goes back up to one year). Evidence: img/dashboard-reports-43-hs-forecast-tool-team-table-history.png

### 6.14 Phone

- [ ] **RPT-157** The phone app has a bottom tab bar with Home, Contacts, Deals, Tasks and a search button. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-47-hs-mobile-home-appstore.png
- [ ] **RPT-158** The phone Home marketing image shows a date line, a greeting and suggested-action cards (it is a marketing composite, not a device capture). Evidence: img/dashboard-reports-47-hs-mobile-home-appstore.png
- [ ] **RPT-159** The phone Dashboards screen has back, share and + icons in its nav bar. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-160** The dashboard name is a centred dropdown pill (per S7, tapping it switches dashboards). Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-161** The chips All Data, Owners and Teams and a Reset button sit under the dashboard pill. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-162** Report cards are full width; titles wrap to two lines, and each card has a refresh icon at top right. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png
- [ ] **RPT-163** The Report view has Close, share, title, a description with "More", the filter chips and an expand icon. Evidence: img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-164** In the Report view, table rows are links with ↗ (per S7 they open the record). Evidence: img/dashboard-reports-46-hs-mobile-report-open-full.png
- [ ] **RPT-165** A floating Breeze button sits above the tab bar; in img/dashboard-reports-45-hs-mobile-dashboard-filters.png it overlaps a report card's chart. Evidence: img/dashboard-reports-45-hs-mobile-dashboard-filters.png, img/dashboard-reports-46-hs-mobile-report-open-full.png

### 6.15 Money dashboard (Zoho) and builder (SF)

- [ ] **RPT-166** (Zoho) Total Receivables shows "Total Unpaid Invoices" with the total in large type, one thin bar, and an inline "Current : ₹… / Overdue : ₹… ▾" line. Evidence: img/dashboard-reports-76-zoho-demo-total-receivables.png
- [ ] **RPT-167** (Zoho, help image) The Overdue caret opens ageing buckets 1-15, 16-30, 31-45 and Above 45 days, with amounts. Evidence: img/dashboard-reports-53-zoho-receivables-overdue-buckets.png
- [ ] **RPT-168** (Zoho) "⊕ New" on Receivables offers New Invoice, New Recurring Invoice and New Customer Payment. Evidence: img/dashboard-reports-78-zoho-demo-receivables-new-menu.png
- [ ] **RPT-169** (Zoho) Cash Flow shows opening cash, Incoming ( + ), Outgoing ( - ) and closing cash ( = ) beside a single-series area chart; the opening and closing amounts are underlined links. Evidence: img/dashboard-reports-79-zoho-demo-cash-flow.png
- [ ] **RPT-170** (Zoho) Income and Expense has an Accrual / Cash toggle and a note that values exclude taxes. Evidence: img/dashboard-reports-81-zoho-demo-income-expense.png
- [ ] **RPT-171** (Zoho) The Cash Flow period menu offers This Fiscal Year, Previous Fiscal Year and Last 12 Months. Evidence: img/dashboard-reports-80-zoho-demo-cash-flow-period-menu.png
- [ ] **RPT-172** (Zoho) Top Expenses is a donut with "All Expenses" and the total in the centre, and a legend of accounts with amounts. Evidence: img/dashboard-reports-83-zoho-demo-top-expenses-donut.png
- [ ] **RPT-173** (Zoho, help image) The Projects panel shows unbilled hours and unbilled expenses, a budget-hours bar and "Show All Projects". Evidence: img/dashboard-reports-58-zoho-projects-unbilled.png
- [ ] **RPT-174** (Zoho, help image) Account Watchlist lists accounts with balances and has an Accrual/Cash switch. Evidence: img/dashboard-reports-59-zoho-account-watchlist.png
- [ ] **RPT-175** (Zoho) Home has the tabs Dashboard, Getting Started and Recent Updates (the older help image img/dashboard-reports-60-zoho-home-tabs-getting-started.png also shows Announcements). Evidence: img/dashboard-reports-75-zoho-demo-home-dashboard.png
- [ ] **RPT-176** (SF, 2020 image) The dashboard header shows "As of [date time] · Viewing as [user]". Evidence: img/dashboard-reports-50-sf-dashboard-view-header-component.png
- [ ] **RPT-177** (SF) Each component has a "View Report (name)" link at the bottom; viewer components also have an expand icon. Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png, img/dashboard-reports-50-sf-dashboard-view-header-component.png
- [ ] **RPT-178** (SF) The builder toolbar has + Widget (Chart or Table, Text, Image), + Filter, undo, redo, a properties gear, Save ▾ and Done. Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png
- [ ] **RPT-179** (SF) The Add Widget dialog has settings on the left and a live preview on the right, including Display Units, Show Values, Show Percentages and Combine Small Groups into "Others". Evidence: img/dashboard-reports-49-sf-add-widget-dialog.png
- [ ] **RPT-180** (SF) A metric widget shows a title, one large number and the source report link (per S29, the number's colour comes from conditional highlighting ranges). Evidence: img/dashboard-reports-48-sf-dashboard-builder-widget-menu.png

### 6.16 Added after review

- [ ] **RPT-181** Adding a report opens an "Add to dashboard" modal: "Adding reports to a dashboard will change who has access to it.", a link "The reports will take on the dashboard's access rules.", and Add to dashboard / Cancel buttons. Evidence: img/dashboard-reports-63-hs-add-to-dashboard-access-modal.png
- [ ] **RPT-182** After a report is added, a green toast reads "[Report] was added to the dashboard [Dashboard]." and has an ×. Evidence: img/dashboard-reports-64-hs-add-report-added-toast-and-check.png
- [ ] **RPT-183** After a report is added, its panel row shows "Added ✓" in place of "+ Add", and the new card appears on the grid. Evidence: img/dashboard-reports-64-hs-add-report-added-toast-and-check.png
- [ ] **RPT-184** On hover (pointer beside the card), a card shows a dark outline, the View and filter and ⋮ icons, and the resize corner. Evidence: img/dashboard-reports-64-hs-add-report-added-toast-and-check.png
- [ ] **RPT-185** (Starter) Report templates that the plan does not include show an upward-arrow icon in the sidebar (per S23, the arrow marks templates not available on the plan). Evidence: img/dashboard-reports-66-hs-starter-templates-upgrade-arrows.png
- [ ] **RPT-186** The reports sidebar shows "My dashboards" and "My reports" with counts, then "Analytics suites" with expandable groups. Evidence: img/dashboard-reports-66-hs-starter-templates-upgrade-arrows.png
- [ ] **RPT-187** The Goals page has Export and a "Create goal ▾" menu with "Create from template" and "Create from scratch", each with a description. Evidence: img/dashboard-reports-67-hs-goals-create-goal-menu.png
- [ ] **RPT-188** The goal form has Goal name\*, Contributors\* (User goals only / Team with user goals), a team picker, Duration\*, and "Align with your fiscal year settings?". Evidence: img/dashboard-reports-68-hs-goals-form-contributors-duration.png
- [ ] **RPT-189** The goal targets step has one input per month with steppers, a "Switch team" dropdown, "Import team targets", and a Yearly Total. Evidence: img/dashboard-reports-69-hs-goals-monthly-targets.png
- [ ] **RPT-190** A goal page has "Refresh goal progress", Actions ▾, Edit Goal, a meta row (template, pipeline, duration, dates, created by) and tabs Summary / User performance. Evidence: img/dashboard-reports-70-hs-goals-user-performance.png
- [ ] **RPT-191** The User performance table shows a green progress bar with a percentage, and filter chips including "Clear all". Evidence: img/dashboard-reports-70-hs-goals-user-performance.png
- [ ] **RPT-192** The goal Actions menu has View goal definition, Manage account settings ↗ and Update goal permissions ↗. Evidence: img/dashboard-reports-71-hs-goals-actions-view-definition.png
- [ ] **RPT-193** A dashboard card can show a goal as a dashed "Reference line", with a "Compared To | Year Before" pill. Evidence: img/dashboard-reports-72-hs-goals-report-card-reference-line.png
- [ ] **RPT-194** Display options include Show totals row, Cumulative, Hide markers, Show today, Show data labels, Include monthly reference line, Include revenue goal, and a Comparison dropdown. Evidence: img/dashboard-reports-73-hs-goals-display-options-revenue-goal.png
- [ ] **RPT-195** (older builder) A "Formula fields (0/5)" section has an Add button. Evidence: img/dashboard-reports-74-hs-builder-formula-fields-add.png
- [ ] **RPT-196** (Zoho) Total Payables shows "Total Unpaid Bills", a bar and the inline Current / Overdue line. Evidence: img/dashboard-reports-77-zoho-demo-total-payables.png
- [ ] **RPT-197** (Zoho) The Income and Expense period menu offers This Fiscal Year, Previous Fiscal Year, Last 12 Months and Last 6 Months. Evidence: img/dashboard-reports-82-zoho-demo-income-expense-period-menu.png
- [ ] **RPT-198** (Zoho) The Top Expenses period menu offers eight options: This Fiscal Year, This Quarter, This Month, Previous Fiscal Year, Previous Quarter, Previous Month, Last 6 Months, Last 12 Months. Evidence: img/dashboard-reports-84-zoho-demo-top-expenses-period-menu.png
- [ ] **RPT-199** (Zoho) Receivables and Payables have no period menu; Cash Flow, Income and Expense and Top Expenses do. Evidence: img/dashboard-reports-75-zoho-demo-home-dashboard.png, img/dashboard-reports-81-zoho-demo-income-expense.png
- [ ] **RPT-200** (Zoho) While the pointer is over a panel or its menu is open, the panel title shows a dotted underline (help tooltip trigger); the underline is absent in resting captures (img/dashboard-reports-76-zoho-demo-total-receivables.png, img/dashboard-reports-79-zoho-demo-cash-flow.png, img/dashboard-reports-81-zoho-demo-income-expense.png). Evidence: img/dashboard-reports-80-zoho-demo-cash-flow-period-menu.png
- [ ] **RPT-201** (Zoho) The New Dashboard modal has Dashboard Name\*, Description, and Provide Access To: Only Me / Only Selected Users & Roles / Everyone. Evidence: img/dashboard-reports-85-zoho-custom-new-dashboard-access.png
- [ ] **RPT-202** (Zoho) Each selected user gets View only or View and Manage. Evidence: img/dashboard-reports-86-zoho-custom-user-access-levels.png
- [ ] **RPT-203** (Zoho) The New Panel wizard has two steps, Panel Details and Preferences; Preferences covers Chart Type, X/Y data points, Display Date By, Sort by, and a live preview. Evidence: img/dashboard-reports-87-zoho-custom-new-panel-details.png, img/dashboard-reports-88-zoho-custom-panel-preferences.png
- [ ] **RPT-204** (Zoho) On the dashboard setup page, a panel's gear opens Edit / Delete. Evidence: img/dashboard-reports-89-zoho-custom-setup-edit-panel.png
- [ ] **RPT-205** (Zoho) The dashboard switcher shows search, "Default Dashboard — System", user dashboards with favourite stars, and "⊕ New Dashboard". Evidence: img/dashboard-reports-90-zoho-custom-dashboard-list-favourites.png
- [ ] **RPT-206** (Zoho) The dashboard gear menu has Reorder Panels, Edit Dashboard and Delete Dashboard. Evidence: img/dashboard-reports-91-zoho-custom-dashboard-settings-menu.png
- [ ] **RPT-207** (Zoho) The role settings include "Allow Dashboard Management". Evidence: img/dashboard-reports-92-zoho-custom-allow-dashboard-management.png
- [ ] **RPT-208** (Zoho) The role editor has a checkbox per Home panel (Total Payables, Total Receivables, Cash Flow, Income and Expenses, Your Top Expense, Projects, Bank and Credit Cards, Account Watchlist), so each panel\'s visibility is set per role. Evidence: img/dashboard-reports-92-zoho-custom-allow-dashboard-management.png

### 6.17 Unevidenced (needs a signed-in check)

These come from help-centre text with no screenshot and do not count toward the checklist.

- U-01 HubSpot dashboard library: template list, prescribed-report checkboxes, New Dashboard option, name and access panel (S1).
- U-02 Manage dashboards list: bulk delete, Restore deleted dashboards (reports on a restored dashboard come back if they were deleted within 14 days), favourite stars up to 10 (S1).
- U-03 Actions menu open: Clone, Full screen view, Delete (with "Also delete all reports in this dashboard"), Share as template (beta); where "Share to Slack" sits (S1, S8).
- U-04 Gear settings panel: Dashboard details (name, description, tags, owner, access), History log, Default dashboard, Settings > Color theme (Default, My brand kit, No theme) (S1, S2).
- U-05 Request access button for users without access (S2).
- U-06 Quick filters tab, multi-property quick filters with label and description, dynamic Date range filter, Frequency and Use Fiscal Year in the filter panel (S3).
- U-07 Filters kept for the browser session and written to the URL (S3).
- U-08 "Too many data points requested" card error above 100 breakdown values (S2).
- U-09 "Refreshed just now" label; manual refresh limit of once per 15 minutes for custom reports (S2, S4).
- U-10 Notes (rich text, image, video), External content and Sections (beta) on a dashboard (S2).
- U-11 Metric creation panel and Manage metrics dialog (S2).
- U-12 Recurring email schedule fields (nickname, Daily/Weekly/Monthly, day, time, data captured two hours before, delivery summary), Manage recurring emails list; recurring emails go to internal users only (S8).
- U-13 Export as an image with a width slider; export file formats (supported report types only); download link sent by email and notification (S8).
- U-14 Report library page (search, Data source and Visualization filters) and Save panel (Save vs Save & add) (S6).
- U-15 Builder Filter tab (Rules) and Style tab (palette, Pattern Fill, legend position, goal line, colour bands, log scale); field limits per chart type (30 fields; gauge 1 value; pivot at most 4 × 4); Smart chart recommendation (S4).
- U-16 Report viewer settings panel (Compared to, Reference Line, Trends, Anomalies, Currency, Data Quality) and the Update existing / Save as new bar (S12).
- U-17 Partial or blank report when the user lacks object or field permission (S5).
- U-18 Loading states (skeletons or spinners) on cards and the builder preview.
- U-19 Keyboard access: HubSpot documents no dashboard shortcuts; focus order and keyboard drag are unknown.
- U-20 Tier numbers: dashboards per account, reports per dashboard, customisable reports (Product and Services Catalog, not opened).
- U-21 Mobile: date-range sheet behind "All Data", Generate Insights, KPI drill table, "+ AI Report" (S7).
- U-22 Mobile forecast screen (S16).
- U-23 (SF) Up to five dashboard filters (S28).
- U-24 (SF) About 25 widgets per dashboard, up to 20 charts or tables (S31, secondary source).
- U-25 (SF) Subscribe: schedule; Edit Recipients (users, groups, roles); refresh without email; recipients see the running user's data (S30).
- U-26 (SF) Conditional highlighting settings: Low/Middle/High Range Color, Breakpoint 1 and 2 (S29).
- U-27 (SF) Viewer header buttons Refresh, Edit, Subscribe, Follow; per-widget refresh (the reviewer's secondary source).
- U-28 (Zoho) Reports Center: favourites, scheduled report emails, sharing, custom reports (https://www.zoho.com/in/books/help/reports/manage-reports.html, not opened).
- U-29 (Zoho) Overdue ageing dropdown in the current UI (only the 2024 help image shows it).

---

## 7. India / construction-firm notes (adaptation, not leader behaviour)

- **Money format.**
  - Zoho Books' live India demo mixes formats on one page. Cash Flow uses lakh grouping (₹13,56,598.65). Receivables, Payables and Income and Expense use western grouping (₹372,580.05).
  - The leader is therefore inconsistent. ArchCRM should apply one rule throughout: INR with lakh/crore grouping (₹53,19,053), and short forms ("₹53.2 L", "₹1.2 Cr") in metric cards, the way HubSpot abbreviates "$8.75M".
- **Fiscal year.**
  - Zoho's fiscal year is an organisation setting; the demo runs January to December.
  - HubSpot offers "Use fiscal year" on date fields, dashboards and goals (img/dashboard-reports-31-hs-builder-date-part-frequency.png, img/dashboard-reports-68-hs-goals-form-contributors-duration.png).
  - Indian firms mostly use April to March. Date presets should be fiscal (This FY, Last FY, quarters starting in April) and driven by an organisation setting.
- **GST.** Zoho states that its income and expense figures exclude taxes (img/dashboard-reports-81-zoho-demo-income-expense.png). Every revenue card should say whether it is before or after GST.
- **Receivables and payables are the money home.** An interior or architecture firm owner most needs what Zoho shows:
  - client dues, current versus overdue, with ageing buckets;
  - vendor dues;
  - unbilled work on projects.

  HubSpot has no receivables dashboard.
- **Project-led, not rep-led.** HubSpot groups by owner and team. These firms think in projects, sites, stages and designers, so those are the natural default breakdowns.
- **WhatsApp for sharing.** HubSpot shares to email, Slack and Google Chat. In India the equivalent channel is WhatsApp: a dashboard image or a report link. Scheduled email still matters for partners and accountants.
- **Phone-first.** HubSpot's phone dashboard only lets you view, filter and drill. Owners on site will expect the phone dashboard to be their main view, with tap-to-drill to records.
- **Names.** Owner and client names can be long or in two scripts. Chart labels must truncate cleanly, as HubSpot's do.
- **Dark mode.** No leader screenshot shows dark-mode reporting. ArchCRM's own rule requires dark mode, so its dark tokens must be designed rather than copied from a leader.

## 8. Open questions / unverified items

1. Exact dashboard URL pattern and filter query parameters (from memory).
2. Grid column count and minimum card width (not documented).
3. Whether "Add content" has fully replaced "Add report", and which accounts or tiers show "Assigned:" instead of the gear.
4. Keyboard support for drag and resize.
5. Loading skeletons.
6. HubSpot dark mode and tablet layout for reporting.
7. Mobile "+ AI Report".
8. Salesforce viewer header buttons, the widget cap (secondary source only) and per-widget refresh.
9. Which HubSpot dashboard templates exist today.
10. Whether the Breeze "+" menu in img/dashboard-reports-24-hs-builder-breeze-plus-menu.png belongs to the builder or is the global Breeze menu.
11. The Zoho Overdue ageing dropdown did not open in the demo capture.
