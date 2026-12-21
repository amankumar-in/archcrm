# Independent review: dashboard-reports.md

**Reviewed:** 20 December 2026
**File reviewed:** `docs/research/dashboard-reports.md` (slug `dashboard-reports`, 180 checklist items, 60 screenshots)
**Leaders:** HubSpot (main); Salesforce Lightning dashboards and Zoho Books Home (secondary)

**Method:**
- I opened all 60 screenshots and judged every checklist item against its cited image.
- I checked 68 claims against vendor pages:
  - Raw HubSpot KB page text (curl, then grep).
  - help.salesforce.com and Trailhead (headless Playwright).
  - The live Zoho Books India demo, loaded headlessly. I opened its dropdowns but saved nothing.
- I also pulled the original KB figure files where a capture looked wrong.
- I did not sign in or submit anything anywhere.

## Verdict: usable with corrections

The HubSpot walkthrough is unusually thorough and mostly accurate. Most labels, menus, limits and states match the KB text and the figures. It is not ready to build from yet, for five reasons:

1. **One saved image is a wrong frame.**
   - `-10` (the Add reports panel) is a frame from the middle of a GIF. It shows a blurred page behind an "Add to dashboard" confirmation modal.
   - Nine checklist items rely on it alone (RPT-047, 062, 063–069). The image shows none of what they claim.
   - The source GIF does show all of it, in frames 0 and 10. The fix is to re-capture.
   - The modal itself is a real behaviour, and the file leaves it out.
2. **Some factual errors:**
   - The dashboard Actions ▾ menu contents are wrong.
   - The Salesforce dashboard filter limit is wrong: it is 5, not 3.
   - Zoho's period menu is over-generalised (RPT-171).
   - The intro claims HubSpot has a funnel chart type, and `-29` does not show one.
3. **Some screenshots are outdated, and the file presents them as current:**
   - The Zoho Books Home panels have been restyled. The live demo differs from `-51`.
   - The Zoho demo has no Announcements tab.
   - `-15` and `-16` use HubSpot's pre-2024 teal/orange styling.
   - `-50` is a Salesforce screen from 2020.
   - `-47` is an App Store marketing mock-up, not a real screen.
4. **Gaps:**
   - Tier-based limits.
   - The dashboard settings (gear) panel.
   - The Goals tool, which feeds every goal line.
   - Zoho Books Custom Dashboards, which make the "fixed Zoho home" picture wrong.
   - Salesforce subscriptions and conditional highlighting. The coloured metric numbers in `-48` come from conditional highlighting, and the file never says so.
5. **Inconsistent builder generations.** The builder screenshots mix at least two versions:
   - Configure/Filters tabs with a maroon header (`-30`, `-31`, `-33`).
   - Separate Data source, Visualization and Data field stacks (`-20`, `-22`).
   - Chip colours differ between them (see RPT-124). The file should say which version is current.

## Counts per mark (180 checklist items)

| Mark | Count |
|---|---|
| Supported | 125 |
| Partly supported (the control is shown; the behaviour comes only from text) | 45 |
| Not supported | 9 |
| Wrong | 1 |

The 9 "Not supported" items all come from the wrong frame in `-10`. They become Supported once the image is replaced with frames 0 and 10 of HubSpot's `add-report-to-dashboard.gif` (Customize your dashboard KB). I confirmed that both frames show the claims.

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| RPT-003 | Partly | The icon button is shown. That it collapses the panel comes from text. |
| RPT-011 | Partly | Join is shown greyed. "Disabled until the meeting starts" comes from text. |
| RPT-015 | Partly | The count is magenta text on a pink pill, not red. Dismissal is only implied by the X. |
| RPT-020 | Partly | The caret is shown. No switcher dropdown is captured. |
| RPT-025 | Partly | Only "Everyone can edit" is legible (`-12`, older layout with "Add report ▾"). The newest header (`-08`) has a gear instead and no Assigned label, so this element may be legacy. |
| RPT-026 | Partly | "✓ Autosaved" is shown. "After any change" and "no Save button" are inferred. |
| RPT-027 | Partly | The icon is shown. "Refreshes all" comes from text. |
| RPT-029 | Partly | The lightning icon is shown. Its meaning ("dynamic") comes from text. |
| RPT-034 | Partly | The image shows "apply to 4 out of 5 reports". The scoping rule comes from text. |
| RPT-036 | Partly | The Metrics ▾ button is shown. What it opens is not shown. |
| RPT-045 | Partly | The outline spans grid cells. Snapping cannot be shown by a still image. |
| RPT-046 | Partly | The resize handle is shown. A width change cannot be seen in one frame. |
| RPT-047 | **Not supported** | The saved `-10` is illegible (blurred behind a modal). GIF frame 0 shows "Lead creation broken down b…". |
| RPT-048 | Partly | The (i) icon is shown. The hover content comes from text. |
| RPT-054 | Partly | The two items are separate. "Remove keeps the report" comes from text. |
| RPT-062 | **Not supported** | The empty-state text is blurred in the saved `-10`. It is legible in GIF frame 0. |
| RPT-063 | **Not supported** | The panel is blurred in the saved `-10`. Also, Add content opens a menu first, and the panel opens from Add content > Report. |
| RPT-064 | **Not supported** | Saved `-10` is blurred. Frame 0 shows the tabs. |
| RPT-065 | **Not supported** | Saved `-10` is blurred. Frame 0 shows the list/grid toggle. |
| RPT-066 | **Not supported** | Saved `-10` is blurred. Frame 0 shows "Jess G. • Last updated: Aug 14, 2025 10:39 AM PDT". |
| RPT-067 | **Not supported** | Saved `-10` is blurred. Frame 10 shows "+ Add" on hover. |
| RPT-068 | **Not supported** | Saved `-10` is blurred. Frame 10 shows the drag from the panel with a dashed drop target. |
| RPT-069 | **Not supported** | Saved `-10` is blurred. Frame 0 shows the X and the canvas beside the panel. |
| RPT-070 | Partly | An arrow marks the icon. That it opens the viewer comes from text. |
| RPT-072 | Partly | The search control is shown. Its row-filter behaviour comes from text. |
| RPT-074 | Partly | The quick filter is shown. "By default" comes from text. |
| RPT-076 | Partly | The two images are separate. The link between them is from text. |
| RPT-077 | Partly | The button is shown. Missed state: Reset filters is **greyed out when no filter is applied** (`-35`). |
| RPT-081 | Partly | The Discard button is shown. Its behaviour comes from text. |
| RPT-082 | Partly | The dialog is shown. The click trigger comes from text. |
| RPT-088 | Partly | The links and ↗ icon are shown. "New tab" comes from text. |
| RPT-090 | Partly | The panel is shown, in pre-2024 styling (teal header, orange buttons). The Share ▾ path comes from text. |
| RPT-093 | Partly | The info icon is shown. The limits come from text. |
| RPT-094 | Partly | The subject reads "Sarah's Dashboard". The dashboard name is not visible to confirm it was prefilled. |
| RPT-105 | Partly | The link is shown. Its behaviour comes from text. |
| RPT-106 | Partly | The save icon does look disabled. What each icon does is inferred. |
| RPT-108 | Partly | The header checkbox is shown. Select-all comes from text. |
| RPT-109 | Partly | The star and Favorites tab are shown. The link between them comes from text. |
| RPT-110 | Partly | The underlined count is shown. Its target comes from text. |
| RPT-111 | Partly | The links and (i) are shown. Where they lead comes from text. |
| RPT-112 | Partly | The caret menu is shown. That the main part opens the library comes from text, and the library has no screenshot. |
| RPT-122 | Partly | The channels are shown. "Accept dragged fields" comes from text. |
| RPT-124 | Partly | Green measure chips appear in `-29`, `-30`, `-32` and `-33`. In `-22` the measure chip "(Count) contacts" is white. The rule varies by builder version. |
| RPT-126 | Partly | `-30` shows "None" disabled for a dimension. `-22` shows Aggregation disabled on a measure ("Distinct count" on a count), so "disabled for dimensions" is not the whole rule. The reset control also varies ("Reset name", "Restore default", an undo icon). |
| RPT-129 | Partly | 13 icons are visible. Types are guessed from icons, and one (row 2, last) is unidentified. No funnel icon is visible, which contradicts the intro's claim that "HubSpot does offer … funnel … (`-29`)". |
| RPT-130 | Partly | `-32` shows the popover opened from the **pencil** (red arrow), not by dragging. |
| RPT-136 | Partly | The values are links. That they drill down comes from text. |
| RPT-146 | Partly | The pill is shown. The truncation trigger comes from text. |
| RPT-158 | Partly | `-47` is an App Store marketing composite, not a device capture. |
| RPT-160 | Partly | The pill is shown. Switching dashboards comes from text. |
| RPT-164 | Partly | The links are shown. Opening the record comes from text. |
| RPT-165 | Partly | In `-45` the "Ask Breeze Assistant" pill overlaps a report card's chart. The claim is technically true but hides that overlap. |
| RPT-166 | Partly (outdated) | `-51` (help-page image, 2024 data) shows CURRENT/OVERDUE columns. The **live demo** now shows the total in large type, one bar, and an inline line "■ Current : ₹0.00 ■ Overdue : ₹372,580.05 ▾". There are no uppercase columns, the currency is ₹ not "Rs.", and the overdue bar is orange. |
| RPT-171 | **Wrong** | Not every panel has those four periods. Cash Flow has no Last 6 Months. Top Expenses adds quarter and month options. Receivables and Payables have no period menu. |
| RPT-175 | Partly (outdated) | The help image shows Announcements. The live demo shows only Dashboard, Getting Started and Recent Updates. |

### Screenshot problems

These are separate from the per-item marks.

- **`-10`: wrong frame.** It shows the "Add to dashboard" confirmation modal, not the panel. Re-capture frames 0 and 10 from the KB GIF.
- **`-15` and `-16`: old styling.** Both use HubSpot's pre-2024 styling (teal, Avenir-style font, orange buttons). The labels still match the KB text. The visual style should not be copied as current.
- **`-50` (Salesforce): dated 2020.** It reads "As of Mar 30, 2020". The view-mode header buttons (Refresh, Edit, Subscribe, Follow) are not captured.
- **`-47`: marketing mock-up.** It is a framed App Store image with a headline, not a screen capture.
- **`-24`: possibly not builder-specific.** The Breeze "+" menu (Add files, Add to project, Saved prompts, Connectors, Skills, Agents, Create artifact) looks like the global Breeze Assistant menu. The file presents it as part of the report builder. Unverified either way.
- **`-25`: caption overstates.** The caption says "chat-apply", but no "Apply to builder" button is visible.
- **`-12` and `-13`: older label.** They show the older "Add report ▾" header with no gear or Default pill. The file notes this, which is good.

## Verified-claims sample (68 claims)

Short names used in the table:

- **Customize** = https://knowledge.hubspot.com/dashboards/customize-your-dashboards
- **Manage** = https://knowledge.hubspot.com/dashboards/manage-your-dashboards
- **Filters** = https://knowledge.hubspot.com/dashboards/use-dashboard-filters
- **Share** = https://knowledge.hubspot.com/dashboard/email-or-export-reports-and-dashboards
- **List** = https://knowledge.hubspot.com/reports/manage-reports-in-your-reports-list
- **Builder** = https://knowledge.hubspot.com/reports/create-reports-with-the-custom-report-builder
- **Viewer** = https://knowledge.hubspot.com/reports/interact-with-reports-in-the-report-viewer
- **Mobile** = https://knowledge.hubspot.com/dashboards/use-dashboards-in-the-mobile-app
- **Home** = https://knowledge.hubspot.com/help-and-resources/use-your-home-page
- **TH** = https://trailhead.salesforce.com/content/learn/modules/lex_implementation_reports_dashboards/lex_implementation_reports_dashboards_visualizing_data
- **ZDemo** = https://www.zoho.com/in/books/accounting-software-demo/#/home/dashboard
- **ZHelp** = https://www.zoho.com/in/books/help/home/

| # | Claim | Verdict | Source |
|---|---|---|---|
| 1 | S2 updated 4 Dec 2026 | Confirmed | Customize |
| 2 | Add content: Report / Image or text / External content / Section (beta) | Confirmed | Customize |
| 3 | Metric row of up to six metrics | Confirmed | Customize |
| 4 | Refresh timing: 40 min analytics, about 2 h custom, 10–15 min new records | Confirmed | Customize |
| 5 | "Refreshed just now" label | Confirmed | Customize |
| 6 | Over 100 break-down values gives "Too many data points requested" | Confirmed | Customize |
| 7 | Notes and external content count toward the report limit. The limit is tier-based and the KB gives no number. | Confirmed | Customize |
| 8 | Colour theme Default / My brand kit / No theme (in gear > Settings) | Confirmed | Customize |
| 9 | Ready-made reports tab includes AI-suggested reports | Confirmed | Customize |
| 10 | View and filter leads to Update existing report / Save as new report | Confirmed | Customize |
| 11 | Request access emails the owner | Confirmed | Customize |
| 12 | **Actions: Clone, Full screen, Delete, Dashboard details, History, Set as default, Share as template, Share to Slack** | **Contradicted** | Manage, Share. Actions holds Clone, Full screen view, Delete and Share as template. Dashboard details, History and Default sit under the **gear** side panel. No "Share to Slack" item appears in Actions. |
| 13 | Delete checkbox "Also delete all reports in this dashboard" | Confirmed | Manage |
| 14 | 14-day restore | Partly | Manage. The 14 days applies to the reports of a restored dashboard. No window is stated for the dashboard itself. |
| 15 | Up to 10 favourite dashboards | Confirmed | Manage |
| 16 | Create from template (beta) or New Dashboard | Confirmed | Manage |
| 17 | Access options | Confirmed, with nuance | Manage. "Assign teams and users" is Enterprise only. |
| 18 | Path More > Reporting > Dashboards | Confirmed | Manage |
| 19 | History log | Confirmed | Manage |
| 20 | Up to 5 quick filters | Confirmed | Filters |
| 21 | Three recently used properties | Confirmed | Filters |
| 22 | Dynamic quick filters: Owners, Date range | Confirmed | Filters |
| 23 | Frequency and Use Fiscal Year in filter panel | Confirmed | Filters |
| 24 | Filters kept for the browser session and written to the URL | Confirmed | Filters |
| 25 | S3 updated 5 Jun 2026 | Confirmed | Filters |
| 26 | Email panel fields | Confirmed | Share |
| 27 | 100 external emails per day | Confirmed, with nuance | Share. Other recipients needs Enterprise and admin Reporting permission. |
| 28 | Data captured 2 h before send | Confirmed | Share |
| 29 | Daily / Weekly / Monthly | Confirmed | Share |
| 30 | Include all / selected; Send with current filters; Preview; Send now / Schedule email | Confirmed | Share |
| 31 | "Send with a filter preset" | Screenshot only | Share. Not in the KB text; shown in `-16`. |
| 32 | Delete a recurring email at least 2 h before send | Confirmed | Share |
| 33 | Export as image with width slider | Confirmed | Share |
| 34 | Slack and Google Chat sharing | Confirmed, with nuance | Share. Slack is public channels only. |
| 35 | CSV/XLS/XLSX attachments | Partly | Share. Only single-object, event-based and journey reports. |
| 36 | Reports list filters and List/Grid toggle | Confirmed | List |
| 37 | 10 favourite reports | Confirmed | List |
| 38 | 50 saved views | Screenshot only | List. "(3/50)" appears in `-18`. |
| 39 | Restore deleted reports within 90 days | Confirmed | List |
| 40 | Bulk and row Actions lists | Confirmed | List |
| 41 | 1,000-row limit for non-table charts | Confirmed | Builder |
| 42 | Manual refresh every 15 min; "Refresh as I make changes" on by default | Confirmed | Builder |
| 43 | Dataset tab, Breeze "Apply to builder", Template "For you", Save panel | Confirmed, with nuance | Builder. Dataset is Data Hub Enterprise only. |
| 44 | Share link, Debug mode | Screenshot only | Builder |
| 45 | Library filters; Save vs Save & add | Confirmed | https://knowledge.hubspot.com/reports/use-a-report-from-the-report-library |
| 46 | Five saved viewer configurations; settings panel items | Confirmed | Viewer |
| 47 | New homepage beta; Customize Home tabs; side panel tools | Confirmed | Home |
| 48 | Mobile: Menu > Dashboards, All Data, Owners/Teams, Generate Insights; notes and external content hidden | Confirmed | Mobile. "+ AI Report" is not in the text. |
| 49 | Drill-down: Group data; records open in a new tab | Confirmed | https://knowledge.hubspot.com/dashboards/drill-down-into-dashboard-reports |
| 50 | Forecast tabs, summary, Submit, History | Confirmed | https://knowledge.hubspot.com/forecast/use-the-forecast-tool. History goes back up to one year, which the file does not say. |
| 51 | Sales suite: Over time / Totals, Copy report URL, deal-change categories | Confirmed | https://knowledge.hubspot.com/reports/create-sales-reports-in-the-sales-analytics-suite |
| 52 | **Salesforce: up to 3 dashboard filters** | **Contradicted** | https://help.salesforce.com/s/articleView?id=release-notes.rn_rd_dashboards_5_filters.htm&release=248&type=5. Spring '24 allows 5 filters. |
| 53 | Salesforce builder: + Widget, + Filter, Save, Done, View Dashboard As | Confirmed | TH |
| 54 | Salesforce widget types (bar, stacked, line, donut, metric, gauge, funnel, scatter, table) | Confirmed | TH |
| 55 | Salesforce Add Widget fields (Display Units, Show Values, …) | Screenshot only | TH |
| 56 | Salesforce widget cap | Not in file | Secondary source only: 25 widgets, of which up to 20 charts/tables. https://www.salesforceben.com/embed-image-widgets-in-salesforce-dashboards/ |
| 57 | Salesforce metric colours come from conditional highlighting (up to three ranges and two breakpoints) | Confirmed; the file omits it | https://help.salesforce.com/s/articleView?language=en_US&id=analytics.dashboards_component_metric_format_settings.htm&type=5 |
| 58 | Zoho Home tabs include Announcements | Partly (outdated) | ZHelp lists it. ZDemo shows only Dashboard, Getting Started and Recent Updates. |
| 59 | Receivables + New items | Confirmed | ZDemo |
| 60 | Payables + New items | Confirmed | ZDemo |
| 61 | Ageing buckets 1-15 / 16-30 / 31-45 / Above 45 days | Confirmed | ZDemo |
| 62 | Receivables CURRENT/OVERDUE column layout | Partly (outdated) | ZDemo shows an inline Current / Overdue line and ₹. |
| 63 | Period menus per panel | Confirmed | ZDemo. Top Expenses: This FY, This Quarter, This Month, Previous FY, Previous Quarter, Previous Month, Last 6 Months, Last 12 Months. |
| 64 | "Each panel … Last 6 Months" (RPT-171) | Contradicted | ZDemo. Cash Flow lacks it. |
| 65 | Income and Expense Accrual/Cash toggle and tax note | Confirmed | ZDemo, ZHelp |
| 66 | Cash Flow opening / + / − / = | Confirmed | ZDemo. The amounts are now links. |
| 67 | Projects panel unbilled tabs, Show All Projects | Confirmed | ZDemo |
| 68 | §7 "Zoho doesn't force lakh grouping" | Partly | ZDemo mixes formats. Cash Flow uses lakh grouping (₹13,56,598.65); Receivables uses western grouping (₹372,580.05). The demo organisation's fiscal year runs Jan–Dec, so "Apr–Mar" is an organisation setting, not product behaviour. |

**Redesigns.** I found no 2025–26 redesign that makes the HubSpot screens outdated. The KB pages are dated Jun–Dec 2026, the More > Reporting path still holds, and both homepages are still marked beta. Zoho Books Home has been restyled since the help images were taken. Salesforce has shipped steady additions rather than a redesign: 5 filters, a widget cap of 25, per-widget refresh (Summer '25), and reference lines (Winter '26). The last two come from secondary sources only.

## Gaps, ranked by importance

1. **Tier limits and gating.** HubSpot limits dashboard count and reports per dashboard by subscription tier. The custom builder needs Pro or Enterprise. Datasets and formula fields need Data Hub Enterprise, and team/user access needs Enterprise. Starter has a different preloaded-dashboards screen. https://knowledge.hubspot.com/reports/use-the-updated-report-viewer-and-dashboards · https://legal.hubspot.com/hubspot-product-and-services-catalog
2. **The "Add to dashboard" access-change confirmation.** The modal says: "Adding reports to a dashboard will change who has access to it. The reports will take on the dashboard's access rules." It has Add to dashboard and Cancel buttons. This is a real permission rule, and it is visible in the file's own `-10`, but the text never mentions it. https://knowledge.hubspot.com/dashboards/customize-your-dashboards
3. **The dashboard settings (gear) side panel.** It holds Dashboard details (name, description, tags, owner, access), History, Default dashboard and Colour theme. The file puts several of these under Actions, which is wrong. https://knowledge.hubspot.com/dashboards/manage-your-dashboards
4. **The dashboard library, template create flow and Manage dashboards list.** All are text-only (U-01, U-02) and need screenshots. https://knowledge.hubspot.com/dashboards/manage-your-dashboards
5. **Zoho Books Custom Dashboards (Elite/Ultimate).** These include:
   - "+ New Dashboard" with access Only Me / Everyone / Selected Users & Roles;
   - predefined panels and report panels;
   - per-panel period, chart type, axes, sort and maximum data points;
   - reorder and resize of panels, and multiple dashboards.

   The file treats Zoho Home as fixed. https://www.zoho.com/in/books/help/home/custom-dashboards.html
6. **The HubSpot Goals tool.** It feeds goal lines, quota attainment and the forecast GOAL figure. The file describes none of it. https://knowledge.hubspot.com/reports/create-sales-goals
7. **Salesforce dashboard subscriptions and dynamic dashboards.** Missing: the schedule, recipients (users, groups, roles), refresh without email, the warning that recipients see the running user's data, and the limits on dynamic dashboards. https://help.salesforce.com/s/articleView?id=sf.dashboards_subscribe_lex.htm&type=5
8. **Conditional highlighting and goal ranges.** Missing for both products:
   - Salesforce metric and gauge breakpoints, which explain the coloured numbers in `-48`;
   - HubSpot colour bands, which are text-only in the file.

   https://help.salesforce.com/s/articleView?language=en_US&id=analytics.dashboards_component_metric_format_settings.htm&type=5 · https://help.salesforce.com/s/articleView?id=sf.dashboards_lex_chart_gauge.htm&language=en_US&type=5
9. **Formula fields, datasets and calculation properties** (the calculated-metric layer). https://knowledge.hubspot.com/reports/create-formula-fields-in-the-custom-report-builder · https://knowledge.hubspot.com/reports/create-and-use-datasets
10. **Builder field limits per chart type.** For example: 30 fields; gauge takes 1 value; pivot allows at most 4 × 4; Compare by works only on bar, line, area, KPI and gauge. Also the "Recommend based on data" toggle. https://knowledge.hubspot.com/reports/create-reports-with-the-custom-report-builder
11. **Permission and error states.** Missing: the partial or blank report when the user lacks object or field permission, the Request access screen, the card error "Too many data points requested", and loading states. All are text-only or absent. https://knowledge.hubspot.com/dashboards/customize-your-dashboards
12. **Share and export rules.** Missing: which report types can be emailed as files, that recurring emails go to internal users only, and the Actions > Schedule email entry point. https://knowledge.hubspot.com/dashboard/email-or-export-reports-and-dashboards
13. **Zoho Reports Center.** Missing: favourites, scheduled report emails, report sharing, PDF layout settings and custom reports. This is the "money reports" counterpart to the Home panels. https://www.zoho.com/in/books/help/reports/manage-reports.html
14. **Salesforce viewer header actions** (Refresh, Edit, Subscribe, Follow) and the per-widget refresh setting (Summer '25). https://help.salesforce.com/s/articleView?id=sf.dashboards_subscribe_lex.htm&type=5
15. **Forecast history depth** (up to one year back) and Zoho Cash Flow's direct-method note. These matter if dashboard cards must agree with accounting reports. https://knowledge.hubspot.com/forecast/use-the-forecast-tool · https://www.zoho.com/in/books/help/home/

## Leader-only description and separation (check 4)

The file stays a description of the leaders. India notes are in a separate §7 labelled "adaptation, not leader behaviour", and unverified items are listed separately (§6.16, §8). Two small slips:

- §4 "Dark mode" contains a build directive: "ArchCRM's own rule requires dark mode, so tokens must be derived". It should move to §7.
- §7 states a leader fact that is partly wrong (lakh grouping; see claim 68).

## Fixes required before building

1. **Replace `-10`** with frames 0 and 10 of HubSpot's `add-report-to-dashboard.gif`. Add the "Add to dashboard" access-change modal as its own item (keep the current frame as its evidence).
2. **Fix the dashboard Actions ▾ list.** Actions holds Clone, Full screen view, Delete and Share as template. Dashboard details, History, Set as default, Colour theme and access belong in the gear side panel. Drop "Share to Slack" from Actions unless a screenshot shows it. Update §2.3 and U-03.
3. **Change the Salesforce dashboard filter limit from 3 to 5** (S20, U-22). Add the 25-widget cap, marked as a secondary source until confirmed on Salesforce's own pages.
4. **Fix RPT-171:** list each Zoho panel's period menu separately.
5. **Re-capture the Zoho Home panels from the live demo** (Total Receivables, Total Payables, Cash Flow, Income and Expense). Update RPT-166 and RPT-175. Use ₹, not "Rs.". Correct the §7 lakh-grouping and fiscal-year statements.
6. **Remove "funnel" from the intro's list of HubSpot builder chart types,** or add a screenshot that shows it. Identify the unknown chart icon (RPT-129).
7. **State which builder generation is current.** Reconcile the chip colours (RPT-124), the Aggregation-disabled rule (RPT-126), and how Edit date comparison opens (from the pencil, not by dragging; RPT-130).
8. **Mark `-15`, `-16` and `-50` as older UI styling,** and replace `-47` with a real device capture or label it as a marketing image.
9. **Add the missing behaviours as checklist items with evidence:**
   - tier gating;
   - Goals;
   - the gear settings panel;
   - Salesforce subscriptions and conditional highlighting;
   - Zoho Custom Dashboards;
   - Reset filters greyed out when no filter is applied.
10. **Re-word the 45 "Partly" items** so each states only what the image shows, and move the text-only behaviour to a KB citation. RPT-034, 070, 082, 088, 112 and 136 are the most build-critical. Also move the §4 dark-mode directive to §7.

---

## Re-check, 21 December 2026

**Scope.** One pass over the revised file: 207 items and 86 screenshots. I opened every new or replaced image: `-10` and `-61` to `-92`. I also re-read every item that was not Supported last time, and every new item (RPT-181 to RPT-207). I did no new web research and opened no browser.

### Verdict: ready to build from

Every required fix is done, or is done as far as public sources allow. The five items still marked Partly are wording or state details, and none of them blocks the build. The five small corrections listed at the end should be made in passing.

### Status of each fix from the first review

| # | Fix | Status | Notes |
|---|---|---|---|
| 1 | Replace `-10`; add the "Add to dashboard" access modal | **Fixed** | `-10` is now GIF frame 0. It shows the Add reports panel, the empty-state card and "+ Add" on hover. `-61` to `-64` add the "Drag to add" tooltip, the drag onto the grid, the access modal (RPT-181) and the toast with "Added ✓" (RPT-182, RPT-183). All match their images. |
| 2 | Correct the dashboard Actions ▾ list; the gear panel holds details, history, default and theme | **Fixed** | §2.3 now has Actions = Clone, Full screen view, Delete, Share as template. A separate gear-panel paragraph is marked text-only; U-03 and U-04 list what still needs a signed-in check. |
| 3 | Salesforce filters 5 not 3; 25-widget cap | **Fixed** | S28 is cited for 5 filters. The 25-widget cap is labelled as a secondary source (S31, U-24). S20 notes that the old cheat sheet's 3 is superseded. |
| 4 | RPT-171 period menus | **Fixed** | The item is split into RPT-171 (Cash Flow, 3 options), RPT-197 (Income and Expense, 4), RPT-198 (Top Expenses, 8) and RPT-199 (no menu on Receivables or Payables). All four match `-75` and `-80` to `-84`. |
| 5 | Re-capture the Zoho panels from the live demo; ₹; §7 | **Fixed** | `-75` to `-84` are demo captures. The help images are labelled as 2024 with "Rs.". The missing Announcements tab is noted. §7 now describes the mixed digit grouping and says the fiscal year is an organisation setting. One small slip remains (see correction A below). |
| 6 | Remove the HubSpot funnel claim | **Fixed** | The intro now says no funnel icon is visible. The funnel is credited to Salesforce instead (`-49`, correct). RPT-129 lists the unidentified icon. |
| 7 | Name the current builder generation | **Fixed** | A new intro paragraph names the current and older generations. RPT-115, 121, 122, 124, 126, 129 and 195 are tagged with their generation. RPT-130 now says the pencil opens Edit date comparison, as `-32` shows. |
| 8 | Label older and marketing images | **Fixed** | `-15`, `-16`, `-50`, `-47`, `-12`, `-13` and the Zoho help images are flagged in the intro and in their captions. |
| 9 | Add the missing behaviours | **Partly** | Fully covered, with screenshots: Goals (§2.12, RPT-187 to 194), Zoho Custom Dashboards (§3.3, RPT-201 to 207), "Reset filters" greyed out (RPT-077), Starter gating (RPT-185 to 186), formula fields (RPT-195). Text only, because no public image exists: the gear panel, Salesforce subscriptions and conditional highlighting, and tier numbers (U-04, U-20, U-25, U-26). That is acceptable. |
| 10 | Re-word the Partly items; move the dark-mode directive to §7 | **Fixed** | Items now say only what the image shows, with "(per S#)" for text-only behaviour; RPT-034, 070, 082, 088, 112 and 136 are re-worded correctly. The dark-mode directive now sits in §7, and §4 only says "unverified". |

### Marks after re-check (207 items)

| Mark | Count |
|---|---|
| Supported | 202 |
| Partly supported | 5 |
| Not supported | 0 |
| Wrong | 0 |

| Item | Mark | Reason |
|---|---|---|
| RPT-025 | Partly | The item calls "Assigned: …" part of the *older* header. But `-65`, a 2026 Starter account with the current "Add content ▾" header, shows "Assigned: Everyone can edit" and no gear. The difference looks like it depends on tier or account, not age. |
| RPT-094 | Partly | "Prefilled" cannot be seen in a still image. The image only shows "Sarah's Dashboard" in the subject field. |
| RPT-184 | Partly | `-64` shows the outline and icons with the cursor beside the card. This is probably a hover state, not "selected". |
| RPT-185 | Partly | `-66` shows the upward-arrow icons. That they mean "not on your plan" comes from S23 text, and the item does not cite it. |
| RPT-200 | Partly | The dotted title underline appears only in captures taken while a menu was open or the pointer was over the panel (`-78`, `-80`, `-82`, `-84`). It does not appear in `-76`, `-79` or `-81`, so it is a hover state, not a permanent style. |

### New problems in the revision (small)

- **A. §3.2 "Panel style": "blue-caret period dropdown".** In the live demo (`-75`, `-79`, `-81`, `-83`) the caret is grey. Only the 2024 help images have a blue caret.
- **B. §3.3 "Up to three favourites; two of them show as tabs next to the default".** This conflicts with `-91`, which shows three dashboard tabs (Sales, Purchases, Reports) and no Default tab in view. Re-read S22 and state the tab rule the image actually shows.
- **C. §2.3 and RPT-025: "Assigned label may be legacy".** See RPT-025 above. Say instead that the header shows either the gear or "Assigned: …" depending on the account, and that `-65` is a Starter account.
- **D. A gap shown in `-92`.** The role editor has a checkbox per Home panel: Total Payables, Total Receivables, Cash Flow, Income and Expenses, Your Top Expense, Projects, Bank and Credit Cards, Account Watchlist. In other words, Zoho controls panel visibility by role. Only "Allow Dashboard Management" is recorded. Add one item; this matters for ArchCRM's role design.
- **E. RPT-200.** Re-word it as a hover state (see the table above).

No new errors of fact were found in §2.12 (Goals), §2.13 (tiers) or §3.3 (Zoho Custom Dashboards). All of `-67` to `-74` and `-85` to `-92` match their items.

### Remaining fixes (none block the build)

1. Change §3.2 to say the period caret is grey in the current UI (A).
2. Fix the favourites-as-tabs sentence in §3.3 to match `-91` (B).
3. Re-word RPT-025 and the §2.3 line about the Assigned label (C).
4. Add an item for Zoho's per-panel role visibility, from `-92` (D).
5. Re-word RPT-184 and RPT-200 as hover states, add "(per S23)" to RPT-185, and drop "prefilled" from RPT-094.
