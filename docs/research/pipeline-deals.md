# Pipeline and deals: research on the leaders' real product

**Prepared:** 20 December 2026. **Module slug:** `pipeline-deals`. **Checklist ID prefix:** `PIP`.

**Leaders:** Pipedrive (primary benchmark: deals pipeline board, deal detail page, forecast view, deals list view, pipeline editor, mobile app) and HubSpot Deals (secondary benchmark: board view card settings, stage probabilities, conditional stage properties, pipeline rules, deal record page, mobile app).

**Scope.** This file describes how the two leaders handle sales opportunities ("deals") from creation to won or lost: the kanban pipeline board and everything on it (stage columns, stage totals, weighted values, deal cards, rotting colours, activity indicators, drag to stage, the drop bar for Delete / Lost / Won / Move to), the Add deal dialog, the deal detail page (progress bar, summary sidebar, Focus and History, changelog, Won/Lost/Reopen, lost reasons), the forecast view, the deals list view with bulk edit, archive and restore, the pipeline editor (stages, probability, rotting), customisation (deal cards, required and important fields, labels, filters, automations), reports that read pipeline data, and the iPhone apps. It does not describe ArchCRM. India-specific notes are kept in their own section at the end and are not part of the leader description.

---

## 1. Sources checked

All URLs below were opened on 20 December 2026 unless marked otherwise. Pipedrive help articles were read as their plain-text `.md` variant (same content as the HTML page). Screenshots of help-centre figures were taken in headless Chromium by loading each figure (served from `kb-cms.pipedriveassets.com` or `knowledge.hubspot.com/hs-fs/...`) and taking an element screenshot; animated GIF figures were captured at several time points to show the frames of the animation. The Pipedrive help centre began returning HTTP 429 / Cloudflare 1015 (rate limit) part-way through, so some Pipedrive articles could not be opened; they are listed in section 8.

| # | Source | What it confirmed |
|---|---|---|
| 1 | https://support.pipedrive.com/en/article/pipeline-view | Board toolbar, "+ Deal", import dropdown, card fields, activity icon on card, drag to Won/Lost/Delete/Move to, Filter > Filters, "Add condition" quick filters, Sort by (default next activity, ties newest first), Reorder pipelines, Pipeline visibility, Customize deal cards, Pipeline layout settings, Restore within 30 days |
| 2 | https://support.pipedrive.com/en/article/the-rotting-feature | Pencil icon opens editor, "Rotting in (days)" toggle per stage, red deal tile, what resets the timer, future activities do not stop rotting |
| 3 | https://support.pipedrive.com/en/article/deal-detail-view | Progress bar with days per stage (not updated after won), sidebar, field search, Summary contents, "Customize summary", "Manage sidebar sections", History tabs, Changelog, hover cards, Followers ("Add a follower"/"Start following"), Focus |
| 4 | https://support.pipedrive.com/en/article/the-forecast-view-revenue-projection | Forecast is the third view button; date columns; header shows open, won and combined totals; gear menu "Show by"/"Arrange by"; drag between columns changes expected close date; green status bar = stage progress |
| 5 | https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-forecast-view | Order by stage then update time; can choose won or open first |
| 6 | https://support.pipedrive.com/en/article/how-can-i-sort-deals-in-the-forecast-view-by-a-different-timeframe | Custom date field can drive forecast columns |
| 7 | https://support.pipedrive.com/en/article/deals-what-they-are-and-how-to-add-them | Every place "+ Deal"/"Add new deal" appears; deal must link to a person, organization or project; import |
| 8 | https://support.pipedrive.com/en/article/deal-card-customization-sorting | Default card fields, up to seven fields, per user and per pipeline, unsupported field types, eleven sort options, "Change order" |
| 9 | https://support.pipedrive.com/en/article/how-can-i-customize-my-pipeline-stages | "+ New pipeline" sample five stages, rename, hover "+" to insert stage, "Delete Stage" deletes its deals, stage/deal probability, rotting, "Save changes", "..." Duplicate/Delete pipeline |
| 10 | https://support.pipedrive.com/en/article/how-can-i-have-multiple-pipelines | Multiple pipelines, duplication, no combined board of all pipelines |
| 11 | https://support.pipedrive.com/en/article/quick-filters | "Add condition", field search, operators by type, up to ten conditions, chip edit and X remove, column-header filter in list, shareable URL |
| 12 | https://support.pipedrive.com/en/article/filtering-for-my-won-lost-or-deleted-deals | Predefined filters, "Add new filter", ANY/ALL condition groups, filters shared by pipeline and list views |
| 13 | https://support.pipedrive.com/en/article/how-can-i-move-a-deal-to-another-pipeline | Three ways: "Move to" drop zone, bulk edit, click pipeline/stage under progress bar |
| 14 | https://support.pipedrive.com/en/article/lost-reasons | Mark as lost prompt, freeform vs predefined reasons, up to 100 reasons, comment saved as note, lost reason column, Insights filter |
| 15 | https://support.pipedrive.com/en/article/deal-labels | Labels in add deal, list view and detail summary; up to 100 labels per deal; "+ Add new label"; edit name/colour; label colour bar on card |
| 16 | https://support.pipedrive.com/en/article/list-view | "+" add button, Filter dropdown, gear for columns, hover pencil inline edit, Refresh, deal hovercard contents |
| 17 | https://support.pipedrive.com/en/article/archive-deals-leads | Archive from "..." and bulk, Archive tab, Unarchive, restricted actions on archived deals, permissions |
| 18 | https://support.pipedrive.com/en/article/how-can-i-see-the-total-value-of-my-deals-by-stage-or-pipeline | Stage hover totals, "i" summary (total, count, by currency, weighted) |
| 19 | https://support.pipedrive.com/en/article/required-fields | Required per pipeline/stage, blocks create and stage move, not enforced on import/bulk/API/automation |
| 20 | https://support.pipedrive.com/en/article/important-fields | Per pipeline/stage, flag on deal detail when missing |
| 21 | https://support.pipedrive.com/en/article/what-is-the-red-number-on-the-activities-icon | Red badge = overdue + due today for the current user |
| 22 | https://support.pipedrive.com/en/article/how-can-i-duplicate-a-deal | "..." > Duplicate, "copy" in title, table of what is copied |
| 23 | https://support.pipedrive.com/en/article/pipeline-visibility | Visibility group per pipeline, hidden pipelines vanish from dropdown, "is restricted from pipeline" filter |
| 24 | https://support.pipedrive.com/en/article/how-can-i-disable-the-follow-up-activity-pop-up | Follow-up activity prompt after marking done; can be limited per pipeline |
| 25 | https://support.pipedrive.com/en/article/detail-view-sidebar | Manage sidebar sections (toggle, drag handle, per user), section pencil bulk edit, "Customize fields", expand/collapse, "Show only filled fields" |
| 26 | https://support.pipedrive.com/en/article/updating-items-in-the-detail-view | Click title to rename (saves on blur), click field or pencil, edit value with Save, "..." Delete, Restore, Merge with preview |
| 27 | https://support.pipedrive.com/en/article/how-can-i-add-data-fields-to-an-add-deal-contact-or-product-modal | "Places where shown" controls fields in the Add deal modal |
| 28 | https://support.pipedrive.com/en/article/how-can-i-restore-deleted-deals | "Restore" button on deleted deal, Restore data page, bulk restore with confirm dialog |
| 29 | https://support.pipedrive.com/en/article/probability-in-pipedrive | Stage probability default 100%, deal probability overrides, weighted value formulas, header totals |
| 30 | https://support.pipedrive.com/en/article/how-can-i-set-stage-probability | Probability input 0-100 in editor; weighted display in pipeline and forecast |
| 31 | https://support.pipedrive.com/en/article/how-can-i-set-deal-probability | Enable toggle in editor; "Set deal probability" in summary; error above 100; hover value on card shows weighted value |
| 32 | https://support.pipedrive.com/en/article/activities | Activity icon on card, "Schedule an activity" window with day calendar, types, Busy/Free, guests/location/description, linking rules, mark as done |
| 33 | https://support.pipedrive.com/en/article/products | Products catalogue, add products while creating a deal, prices per currency, variations, up to 1,000 products per deal |
| 34 | https://support.pipedrive.com/en/article/bulk-editing-and-filtering | Deal bulk actions (group email, schedule activities, sequences, convert to leads, archive, delete), editable fields, "Edit current value", automation warnings |
| 35 | https://support.pipedrive.com/en/article/workflow-automation | Event/date triggers, conditions, if/else, wait, delay, actions list, active/inactive |
| 36 | https://support.pipedrive.com/en/article/insights-reports-deal-conversion | Add new report > Deal > Conversion, stage funnel chart |
| 37 | https://support.pipedrive.com/en/article/insights-reports-revenue-forecast | Revenue forecast report (deal/product) |
| 38 | https://support.pipedrive.com/en/article/followers and /participants | Followers and participants (text read; figures not used) |
| 39 | https://support.pipedrive.com/en/category/mobile-apps | List of mobile help articles (titles only; articles rate-limited) |
| 40 | https://apps.apple.com/us/app/pipedrive/id921456160 | Eight iPhone screenshots: Focus home, Deals pipeline, Activities, lead, deal detail, call summary, Nearby map, person |
| 41 | https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines | Default deal stages and probabilities, add/rename/reorder/delete stage, stage colours, conditional stage properties, clone pipeline, pipeline limits |
| 42 | https://knowledge.hubspot.com/object-settings/customize-the-redesigned-board-view | Board settings (board group, lane summaries up to 3 metrics, abbreviate currency), card settings (show properties as, show empty properties, combine associations, quick actions, activity), card contents up to 15 items, lane rename/colour/collapse |
| 43 | https://knowledge.hubspot.com/records/manage-records-in-board-view | Inline edit on card, quick note/task on card, activity hover popover, Cmd/Ctrl multi-select, "Select all", bulk Edit and Delete (type count to confirm), Sort by property or Manual |
| 44 | https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules | Limit creation stages, no skipping stages, no moving backwards, stage edit access, approvals |
| 45 | https://knowledge.hubspot.com/records/create-deals (redirects to "Create records on the index page") | Hover a lane > "Create [record]", pipeline and stage prefilled, associations, line item, "Create" / "Create and add another" |
| 46 | https://knowledge.hubspot.com/records/work-with-records | Record page layout: left sidebar, middle tabs, right sidebar, Actions menu (Follow, View property history, Merge, Clone, Delete) |
| 47 | https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app | Mobile: Menu > Deals, saved views, Sorted by, filters, Pipeline picker, list/board icons, swipe between stages, tap stage under name to move |
| 48 | https://knowledge.hubspot.com/object-settings/color-coded-object-tags | Deal tags (search summary only for details) |
| 49 | https://knowledge.hubspot.com/deals/hubspots-default-deal-properties | Deal probability auto-updates on stage move unless edited manually |
| 50 | https://apps.apple.com/us/app/hubspot/id1107711722 | HubSpot iPhone screenshots: Home with bottom tab bar (Home, Contacts, Deals, Tasks, Search), record page |

Items described from memory are marked **(unverified)** in the text and are not in the evidenced checklist.

---

## 2. Screen-by-screen walkthrough: Pipedrive (primary leader)

### 2.1 Deals: pipeline view (the board)

**Purpose and entry.** The default screen of the Deals tab. Reached from the left navigation "Deals" icon (dollar in a circle). URL pattern `app.pipedrive.com/pipeline/<pipelineId>` (the help article links `https://app.pipedrive.com/pipeline/`). A deal opens at `…/deal/<id>` (the browser status bar in the GIF frames shows `…pipedrive.com/deal/33`).

![Full pipeline board with five stages; three rotting deals in the first column are tinted red with red day badges (23d, 46d). Source: Pipedrive help, The Rotting feature.](img/pipeline-deals-01-board-overview-rotting.png)

**Layout by region (desktop).**

- **Global top bar** (white): page title "Deals" with an info icon, centred "Search Pipedrive" box, a round "+" quick-add button, then marketplace, help, a lightbulb with a red "1+" badge, and the user avatar (see `-04-`).
- **Toolbar row 1, left:** a segmented control of four view buttons: pipeline (kanban icon, selected state has a light blue fill and blue border), list (lines icon), forecast (dollar with circular arrow), archive (box icon). Next to it the green split button "+ Deal" with a caret.
- **Toolbar row 1, right:** deal count ("13 deals"), an "i" info button, the pipeline selector button (kanban icon + pipeline name + caret), a pencil button (edit pipeline), the "Filter" button (funnel lines icon + caret; the label becomes the selected owner or filter name, for example "Lissy", see `-07-`), and a "..." overflow button.
- **Toolbar row 2:** "Pin filters" (pin icon) on the left; on the right an up-arrow sort-direction button and the blue link "Sort by: Next activity" with caret.
- **Toolbar row 3:** "Add condition" (filter icon) for quick filters.
- **Body:** horizontally laid out stage columns of equal width (about 180-200 px at a 1000 px wide board, five columns visible), grey column background, each header shaped like a chevron (the right edge has an arrow notch pointing to the next stage). A vertical scrollbar appears per board when columns are long (`-11-`).

![Close-up of a column with rotting deals (red tint, red day badges) next to a normal column with label colour bars and activity status icons. Source: Pipedrive help, Rotting feature figure, cropped.](img/pipeline-deals-02-card-anatomy-closeup.png)

![Close-up of stage headers: stage name, then weighing-scale icon, weighted value and deal count when the stage probability is below 100%; plain value when it is 100%. Source: Pipedrive help, Rotting feature figure, cropped.](img/pipeline-deals-03-stage-headers-closeup.png)

**Stage header.** Stage name in bold. Under it: an optional weighing-scale icon, the stage value, a middle dot and "N deals" (for example "$22,031.25 · 3 deals"). The scale icon appears when the value shown is weighted by probability (in `-03-` "Qualified" and "Demo Scheduled" show the scale; in `-13-` "Contact Made $100 · 1 deal" has no scale). Hovering the stage name shows a dark tooltip with "Total" value and deal count and a "By currency" breakdown (`-11-`). A "..." appears on the header on hover (`-11-`, next to "Contact Made").

**Deal card.** White card with a light shadow, about 60-90 px tall. Contents top to bottom (`-02-`): optional label colour bar (a short thick coloured line, for example yellow or purple, one per label colour), deal title in bold (wraps to two lines), a grey line with "organization, person" truncated with an ellipsis, then a person/owner avatar icon and the value with currency symbol. On the right, vertically centred, is the activity status icon:

- grey circle with right chevron: next activity is planned in the future;
- green circle with right chevron: activity due today;
- red circle with left chevron: activity overdue;
- yellow warning triangle: no activity scheduled.
These colours are visible in `-01-`, `-05-`, `-06-`; the meaning of each colour is described in Pipedrive's "how are deals ordered" article, which could not be opened (rate limit), so the exact wording is **unverified**; the yellow triangle opening an empty-state "Schedule activities to help you achieve your sales goals" popover is evidenced in `-07-`.

A rotting deal card has a pale red background and a red pill badge with the number of days rotting ("23d", "46d") before the value (`-01-`, `-02-`). A small blue "Reply?" link can appear at the bottom right of a card (`-04-`, card in the last column; meaning not documented in the pages read, **unverified**: email awaiting reply).

Hovering over the organization/person line shows a black tooltip "Linked person: Timothy Shields" (or "Linked organization: …") (`-20-`). Hovering a column shows a "+" at the bottom of the column under the last card (`-20-`) to add a deal into that stage (**unverified** what the + opens; it is presumably the Add deal modal with the stage preset).

Hovering the value shows a dark tooltip "Value: $600" and "⚖ $540 (90%)" (weighted value and deal probability) (`-13-`).

Clicking the activity icon opens a popover listing the next activities with a round checkbox, the type icon and title ("Call"), and the due time in green ("Today at 13:00 · Marian"), with a blue full-width button "+ Schedule an activity" (`-06-`). For a deal with no activity the popover shows an illustration (card with a phone speech bubble), the text "Schedule activities to help you achieve your sales goals" and a "+ Schedule an activity" row (`-07-`).

Clicking the card body opens the deal detail view (by default as a full page; "Pipeline layout settings" let a user choose how deal detail views open, per article 1).

![Card activity icon popover with one planned call, a done checkbox and "+ Schedule an activity". Source: Pipedrive help, Pipeline view.](img/pipeline-deals-06-card-activity-popover.png)

![Popover for a deal with no planned activity: illustration, "Schedule activities to help you achieve your sales goals", "+ Schedule an activity". The header here also shows total value, weighted value and deal count. Source: Pipedrive help, Activities.](img/pipeline-deals-07-card-no-activity-popover.png)

**Header totals.** Above the board, either "13 deals" plus an "i" button (`-01-`), or in some layouts the total, a scale icon with the weighted total and the count: "$52,325.95 · ⚖ $29,952.90 · 16 deals" (`-07-`). Clicking "i" opens a white popover: "Total:" value, weighted value with scale icon, "51 deals"; then "By currency:" one row per currency with total, weighted and count (`-12-`).

![Pipeline "i" summary popover: total, weighted total, count, and per-currency rows. Source: Pipedrive help, total value article.](img/pipeline-deals-12-pipeline-summary-info.png)

![Stage name hover tooltip with Total and By currency breakdown. Source: Pipedrive help, total value article.](img/pipeline-deals-11-stage-total-hover.png)

![Hover over a card value: tooltip "Value: $600" and weighted "$540 (90%)". Source: Pipedrive help, deal probability.](img/pipeline-deals-13-card-value-weighted-hover.png)

**Pipeline selector menu** (`-04-`). Clicking the pipeline button opens a dropdown: list of pipelines with a blue tick on the current one; hovering a pipeline highlights it in blue and shows a pencil button on its right (edit that pipeline). Below a divider: "Reorder pipelines" (two-line icon), "Pipeline visibility" (eye), "Customize deal cards" (pencil), "Pipeline layout settings" (gear). Below another divider: blue "+ New pipeline". Only one pipeline can be shown at a time; there is no combined board (article 10).

![Pipeline selector dropdown: pipelines with tick, hover pencil, Reorder pipelines, Pipeline visibility, Customize deal cards, Pipeline layout settings, + New pipeline. Source: Pipedrive help, Pipeline view.](img/pipeline-deals-04-pipeline-switcher-menu.png)

![Same menu with "Pipeline layout settings" highlighted. Source: Pipedrive help, Pipeline view.](img/pipeline-deals-10-pipeline-layout-settings-item.png)

**"+ Deal" split button** (`-05-`). Main part opens the Add deal modal. The caret opens a menu: "Import deals to this pipeline" and "Import data" (download-tray icons).

![The caret on "+ Deal" opens "Import deals to this pipeline" and "Import data". Source: Pipedrive help, Pipeline view.](img/pipeline-deals-05-add-deal-split-button.png)

**Filter dropdown** (`-08-`). A panel with a search box "Search owner or filter", three tabs with icons: "Favorites" (star), "Owners" (person), "Filters" (funnel, selected tab underlined blue). The Filters tab lists saved filters alphabetically, for example "All deleted deals", "All lost deals", "All open deals", "All won deals", "Deals with empty pipeline or stage", "Rotten deals"; a "DATA CLEANUP" section header with info icon and a blue "NEW" pill; a full-width blue "+ Add new filter" button at the bottom.

![Filter dropdown with Favorites/Owners/Filters tabs, predefined filters and "+ Add new filter". Source: Pipedrive help, Pipeline view.](img/pipeline-deals-08-filter-dropdown.png)

**Quick filters** (article 11). "Add condition" opens a field picker with search; after picking a field and operator and value, "Apply condition" filters the board; "Save" turns it into a saved filter. Applied conditions show as grey chips "Status is Open ×", "Value is 1.000 ×", with a funnel icon to add more (`-27-`). Up to ten conditions. Clicking a chip edits it; × removes it. The URL reflects the filter so it can be shared or bookmarked.

![Quick filter chips with field icon, operator, value and × in the list view. Source: Pipedrive help, Quick filters.](img/pipeline-deals-27-quick-filter-chips.png)

**Full filter builder** (`-28-`). Modal "Create new filter" with two groups: "Match ALL of these conditions" and "And match ANY of these conditions"; each condition row: entity ("Deal"), field ("Status"), operator ("is"), multi-select value chips (× Lost, × Won, × Deleted) with a dropdown of Open/Lost/Won/Deleted with ticks; "+ Add condition"; "Filter name:" field prefilled with a readable sentence; checkbox "Save selected columns with the filter"; buttons "Preview" and green "Save"; a trash icon per row.

![Filter builder with ALL/ANY groups and multi-value status condition. Source: Pipedrive help, filtering for won/lost/deleted deals.](img/pipeline-deals-28-filter-builder.png)

**Sort menu** (`-09-`). "Sort by: Next activity" opens a menu headed "SORT BY": "Next activity (default)" (ticked), "Deal title", "Deal value", "Linked person", "Linked organization", "Expected close date", "Deal created", "Deal update time", "Done activities", "Activities to do", "Number of products", "Owner name", "Last email sent", "Last email received". The arrow button to its left flips ascending/descending ("Change order"). Default order: next activity, ties broken by creation time newest first.

![Sort by menu with fourteen options and the direction arrow. Source: Pipedrive help, Pipeline view.](img/pipeline-deals-09-sort-by-menu.png)

**Drag and drop on the board.** When a card is picked up:

- the card follows the pointer above the board with a shadow, and its original slot collapses (`-14-`, `-21-`);
- the column under the pointer turns a darker grey to show the drop target (`-14-`, "First call" column);
- a drop bar slides up from the bottom of the board with four dashed-outline zones: "DELETE" (grey text), "LOST" (red text), "WON" (green text), "MOVE TO" (grey text) (`-14-`, `-16-`);
- hovering a zone fills it: LOST turns solid red with white text (`-15-`), DELETE turns solid grey (`-21-`); WON turns solid green in another frame of the same GIF that was not saved as a separate file;
- dropping on a stage column moves the deal to that stage and updates the column totals;
- dropping on "MOVE TO" opens a "Move/convert" popover anchored to the right of the board: a preview of the card, "Save to..." dropdown (value "Deals" with dollar icon; other values presumably Leads, **unverified**), "Pipeline" dropdown, "Stage" as a clickable chevron bar where hovering a segment shows a tooltip with the stage name ("Contact Made"), "Cancel" and green "Save" (`-17-`);
- after dropping on Won, Lost or Delete the card disappears from the board and a blue toast appears top right: "You can access won, lost and deleted deals through filters." with an ×; in the Won frame green confetti-like squares animate in the last column (`-18-`, `-19-`; the confetti meaning is **unverified** but visible);
- dropping on LOST opens the "Mark as Lost" dialog when lost reasons are used (dialog evidenced in `-37-` from the detail page; the board route is per article 14 "mark a deal as lost … you'll see a prompt");
- moving into a stage with required fields opens a "Required Fields" dialog instead of moving (`-31-`).

![Card being dragged: column under pointer highlighted, drop bar with DELETE, LOST, WON, MOVE TO. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-14-drag-in-progress.png)

![Card held over LOST: the zone fills red. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-15-drag-over-lost-zone.png)

![Close-up of the drop bar zones while hovering LOST. Source: GIF frame, cropped.](img/pipeline-deals-16-drop-zones-closeup.png)

![Card held over DELETE: the zone fills grey; the card's original place in "Qualified" is empty. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-21-drag-to-delete.png)

![Dropping on MOVE TO opens "Move/convert" with Save to, Pipeline, Stage bar with hover tooltip, Cancel and Save. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-17-move-convert-dialog.png)

![After marking a deal won by drag: toast "You can access won, lost and deleted deals through filters." and celebration squares in the last column. Source: GIF frame.](img/pipeline-deals-18-after-close-toast.png)

![Close-up of the toast with its × close button. Source: GIF frame, cropped.](img/pipeline-deals-19-toast-closeup.png)

![Hover on a card's subtitle shows "Linked person: …"; hovering a column shows "+" under the last card. Source: GIF frame.](img/pipeline-deals-20-card-hover-tooltip.png)

**Empty and edge states.** A stage with no deals shows an empty grey column with only the header (`-14-`, "First call" after the drag; `-48-` forecast). Very long titles wrap to two lines and subtitles truncate with an ellipsis (`-01-`, "Animation X partnership", "Standing Strong, G…"). Long stage names truncate with an ellipsis in the header ("Negotiations Start…", `-07-`). A brand-new account empty board and a "no deals match this filter" message were not found in the sources (**unverified**).

**Permissions.** Only deal admins (or users with the permission) can delete deals; pipelines hidden by visibility groups disappear from the selector (articles 1 and 23).

### 2.2 Pipeline editor (create or edit a pipeline)

**Entry.** Pencil button next to the pipeline selector, pencil on a pipeline in the dropdown, or "+ New pipeline" (sample five-stage pipeline). Only deal admins can edit. The board is replaced in place by the editor (same top bar).

**Layout** (`-22-` to `-25-`). Top row: "Pipeline name" text field on the left; on the right a "Deal probability" toggle with info icon, "Cancel", green "Save changes" and a "..." button. Body: one grey card per stage, in order, each with a header (stage name, then scale icon + probability % and, if rotting is on, a bell-off icon + "4 days") and a two-bar drag handle "‖" at top right; then fields "Name", "Probability" (with info icon, number 0-100, default 100), the "Rotting in (days)" toggle with info icon and, when on, a number field below; at the bottom of each card "🗑 Delete Stage". Hovering the gap between two stage cards shows a round "+" button to insert a new stage there (`-23-`). A small dark "Deals 2" tag appears near a stage card (`-22-`, apparently the number of deals in that stage, **unverified** meaning). The "..." menu holds "Duplicate pipeline" and "Delete pipeline" (`-25-`).

Rules from the articles: deleting a stage also deletes its deals (move them first); stage probability default 100%; deal probability, when enabled, overrides stage probability for that deal; rotting is counted from the deal's last update; the editor saves only on "Save changes".

![Editor: "Rotting in (days)" toggle turned on with 4 days for Qualified; probabilities 10/25/50/75; Deal probability toggle, Cancel, Save changes. Source: Pipedrive help, Rotting feature.](img/pipeline-deals-22-edit-pipeline-rotting.png)

![Hover between stages shows a "+" to insert a stage. Source: Pipedrive help, pipeline design.](img/pipeline-deals-23-edit-pipeline-add-stage.png)

!["Delete Stage" at the bottom of each stage card; a newly inserted "New Stage". Source: Pipedrive help, pipeline design.](img/pipeline-deals-24-edit-pipeline-delete-stage.png)

![The "..." menu in the editor: "Duplicate pipeline", "Delete pipeline". Source: Pipedrive help, pipeline design.](img/pipeline-deals-25-edit-pipeline-more-menu.png)

Reordering stages by dragging the "‖" handle is implied by the handle; the article text does not describe it (**unverified**).

### 2.3 Customize deal cards

**Entry.** Pipeline selector > "Customize deal cards". A panel titled "Customize deal cards" with the text that the selection applies to the named pipeline and only to the current user; a "Search fields" box; a section "VISIBLE ON DEAL CARD (6/7)" listing ticked fields with type icons (Title (Deal) greyed and mandatory, Labels, Linked person, Linked Organization, Owner, Value); a section "AVAILABLE FIELDS" with a segmented control "Deal | Person | Organization" and the remaining fields (Expected close date, Deal probability, …); footer "Default", "Cancel", green "Save" (`-26-`). Maximum seven fields; large text, multiple options and date range fields are not supported.

![Customize deal cards panel with 6/7 visible fields, entity tabs and Default/Cancel/Save. Source: Pipedrive help, deal card customization.](img/pipeline-deals-26-customize-deal-cards.png)

### 2.4 Add deal dialog

**Entry.** "+ Deal" in pipeline, forecast and list views; "+" in the deals section of a person or organization; "Add new deal" in person/organization pages and the email tab; global "+" quick add.

**Layout** (`-29-`, `-30-`). Modal about 680-900 px wide titled "Add deal" with ×. Two columns: left column with the deal fields, right column headed "PERSON" (and organization fields further down) with fields of the linked person (Phone with type dropdown "Work" and "+ Add phone", Email with "Work" and "+ Add email", Label, Postal address, Instant messenger with "Google" dropdown and "+ Add instant messenger"). Left column fields in order: "Contact person" (person icon, autocomplete, info icon), "Organization" (building icon), "Title", "Value" (number input + currency dropdown "US Dollar (US…") with a blue "Add products" link under it, "Pipeline" dropdown, "Pipeline stage" as a clickable chevron bar (first stage green by default), "Label" ("Add labels" dropdown), "Probability" with "%" suffix (when deal probability is enabled), "Expected close date" (MM/DD/YYYY), custom fields (here "Region" as a segmented single-option control "(None) | AMER | APAC | EMEA"), "Visible to" ("Item owner's visibility group" with grid icon). Footer: an "Import" link with download icon on the left (`-30-`), a character/usage counter "88/60,000" with info icon, "Cancel", green "Save". When an existing contact is chosen, the title is prefilled from the organization name and the person fields on the right are shown greyed with their stored values (`-30-`). A deal can be saved once a contact person or an organization is added. Admins choose which extra fields appear here via Data fields > "Places where shown" (article 27).

![Add deal modal: contact, organization, title, value and currency, Add products, pipeline, stage bar, labels, probability, expected close date, custom field, visible to, person fields on the right, counter, Cancel/Save. Source: Pipedrive help, forecast article.](img/pipeline-deals-29-add-deal-modal.png)

![Add deal modal with an existing contact chosen: prefilled title, greyed person phone/email, "Add products" link, Import link in the footer. Source: Pipedrive help, Products.](img/pipeline-deals-30-add-deal-modal-prefilled.png)

### 2.5 Required fields dialog (stage gate)

When a user moves a deal into a stage that requires fields that are empty, a dialog "Required Fields" opens: "Required fields must be filled in before this deal can be moved into the **Contact Made** stage.", a "DEAL" section with the missing field(s) (here "Region" as a segmented control), "Close" and a disabled green "Save" that enables once filled (`-31-`). The same block applies when creating a deal. Imports, bulk edits, API, automations and integrations bypass it.

![Required Fields dialog shown when moving a deal into "Contact Made". Source: Pipedrive help, Required fields.](img/pipeline-deals-31-required-fields-dialog.png)

### 2.6 Deal detail view

**Entry.** Click a card, list row title, hovercard, search result. URL `…/deal/<id>`.

![Full deal detail page: title, owner, follower button, Won/Lost, view switcher, "..."; progress bar with days per stage and stage names; breadcrumb pipeline → stage; left sidebar (Filter fields, Summary, Details, Source); right side composer tabs (Activity, Notes, Call, WhatsApp, Email, Files, Documents, Invoice), Focus and History. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-32-deal-detail-full.png)

**Header** (`-32-`, `-34-`). Large deal title (click to rename, saved on blur). On the right: owner avatar with name and "Owner" caption and a caret (change owner); a "N follower(s)" dropdown button; green "Won" button (in some accounts a split button with a caret, `-34-`); red "Lost" button; a layout/view switcher (grid icon + caret); "..." menu (Duplicate, Archive, Delete, Merge per articles 17, 22, 26).

**Progress bar** (`-34-`). A full-width chevron bar, one segment per stage. Passed and current stages are green, future stages light grey. Each segment shows "N days" (time spent in that stage) and, in newer layouts, the stage name ("0 days · Qualified", "16 days · First call", `-32-`). Clicking a segment moves the deal to that stage (**unverified** from text; the bar is the stage picker in the Add deal modal and Move popover). The bar stops updating once the deal is won. For a lost deal the filled segments turn red/salmon and the header shows a red "LOST" pill and a "Reopen" button instead of Won/Lost (`-38-`).

![Progress bar with days per stage; Won split button; follower count. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-34-progress-bar.png)

![Lost deal: progress bar in red, "LOST" pill, "Reopen" button; the lost comment is pinned as a note in Focus. Source: Pipedrive help, Lost reasons.](img/pipeline-deals-38-lost-deal-reopen.png)

**Breadcrumb under the bar.** "Pipeline name → Stage" in blue (`-32-`). Clicking it opens a popover with a pipeline dropdown, a "Pipeline stage" chevron bar, "Cancel" and green "Save" to move the deal to another pipeline/stage (`-36-`).

![Clicking the pipeline → stage breadcrumb opens a popover to move the deal. Source: Pipedrive help, move deal to another pipeline.](img/pipeline-deals-36-change-pipeline-stage-popover.png)

**Left sidebar** (about 330 px). A "Filter fields" search box (`-32-`). Collapsible sections with a chevron, each with a "..." and often a pencil and a "show only filled fields" funnel icon in the header (`-32-` "Details"). Sections seen: Summary, Details, Source (with "BETA" tag in `-35-`), Person, Organization, Products, Overview, Participants, Smart BCC, Projects, Invoices, Lead history (`-41-`).

- **Summary** (`-32-`, `-40-`): score pill ("22 Score" with info icon), label pills (for example "TOP CLIENT" yellow), value with "+ Products" (or "4 products" link) and revenue metrics "ACV / ARR / MRR" if recurring products exist, "+ Participants", linked person and organization (blue links), "Add deal to sequence", expected close date (flag icon), probability (scale icon) and "Add labels". Empty values show as blue prompts: "Set deal probability", "Set expected close date", "NO LABEL" (`-37-`). The Summary "..." menu has "Customize Summary" and "Manage sidebar sections" (`-40-`).
- **Important fields flag:** when important fields are missing for the current pipeline/stage a section "Please fill" appears with a yellow left border, listing the empty fields with yellow dots (`-39-`).
- **Hover cards:** hovering the owner shows name, email and team (`-45-`); hovering a person shows their avatar, name link, email and organization (article 3).

![Summary "..." menu: "Customize Summary", "Manage sidebar sections". Source: Pipedrive help, Deal detail view.](img/pipeline-deals-40-summary-more-menu.png)

![Important fields missing: "Please fill" section with yellow markers for Label and Region. Source: Pipedrive help, Important fields.](img/pipeline-deals-39-important-fields-please-fill.png)

![Manage sidebar sections: toggles and drag handles for Person, Lead history, Details, Source, Organization, Products, Overview, Participants, Smart BCC, Projects, Invoices; "Done". Source: Pipedrive help, Detail view sidebar (GIF frame).](img/pipeline-deals-41-manage-sidebar-sections.png)

![Customize Summary pane "Reorder and group lead/deal fields": notice "These settings apply to all users", ordered field list with drag handles, "+ Field group", Details "EMPTY" drop area, Cancel/Save. Source: Pipedrive help, Deal detail view (GIF frame).](img/pipeline-deals-42-customize-summary-fields.png)

![Owner hover card: name, email, team. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-45-owner-hover-card.png)

![Followers dropdown: list of followers, "+ Add a follower", "Start following". Source: Pipedrive help, Deal detail view.](img/pipeline-deals-46-followers-menu.png)

**Labels picker** (`-43-`): a "Search for labels" box, coloured label pills (COLD LEAD blue, WEB FORM yellow, HOT LEAD red, PROSPECTING green, NEWSLETTER purple); hovering a row shows a drag handle, a pencil (edit name and colour, trash to delete) and a tick; "+ Add new label" at the bottom. Up to 100 labels per deal.

![Label picker with search, coloured labels, hover edit pencil and "+ Add new label". Source: Pipedrive help, Deal labels.](img/pipeline-deals-43-labels-picker.png)

**Deal probability input** (`-44-`): clicking "Set deal probability" shows an inline number field with "%"; entering 125 shows red error "Input must be an integer between 0 and 100" with "Cancel" and "Save".

![Inline probability edit with the validation error for 125. Source: Pipedrive help, deal probability.](img/pipeline-deals-44-deal-probability-error.png)

**Right side: composer tabs** (`-32-`). A card with tabs: "Activity", "Notes", "Call", "WhatsApp", "Email", "Files", "Documents", "Invoice" (plus "Meeting scheduler" or "Propose times" in some accounts, `-35-`, `-37-`). The Activity tab shows "Click here to add an activity..."; the Notes tab shows "Take a note, @name..." and a counter "0/100 notes" (`-33-`).

**Focus** (`-35-`). Header "Focus" with a chevron (collapsible) and an "Expand all items" toggle on the right. Lists open activities (round checkbox, title, "Tomorrow at 1:00 PM · Lissy", linked person and organization, "..." menu) and pinned notes (yellow background, author and time, "Add a comment", unpin icon, "..."). Empty state: "No focus items yet" (`-37-`).

![Focus section with a pinned yellow note ("Client visit checklist") and a planned call; Expand all items toggle. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-35-focus-pinned-note.png)

**History** (`-33-`). Header "History" with chevron; filter tabs "All", "Notes (0)", "Activities (0)", "Emails", "Files", "Documents", "Invoices", "Engagement", "Changelog" (and "WhatsApp" when connected, `-32-`). A vertical timeline: done activities with a green tick, stage changes as plain rows "Stage: First call → Negotiations Started", "June 10 9:09 AM · Marian (Web App)", field changes "Expected close date: empty → 05/03/2026", grouped changes with a "2 CHANGES" pill and "Show all" toggle, new values in green ("Value: 30000 → 51100"). Automated changes name the automation as a link ("Marian (Automation - Send email after first call ↗)", `-32-`).

![History with filter tabs and the changelog entries (stage change, expected close date, value with "2 CHANGES · Show all"). Source: Pipedrive help, Deal detail view.](img/pipeline-deals-33-deal-detail-history-changelog.png)

**Mark as Lost dialog** (`-37-`). Clicking "Lost" opens a modal "Mark as Lost" with ×: "Lost reason" dropdown "Select a reason" (or a free text box when freeform reasons are used), "Comments (optional)" text area, helper text "Manage lost reasons on Company settings" (link), "Cancel" and red "Mark as lost". The reason shows in the Details section; the comment is saved as a note.

![Mark as Lost dialog with reason dropdown, optional comments, settings link, Cancel and Mark as lost. Source: Pipedrive help, Lost reasons.](img/pipeline-deals-37-mark-as-lost-dialog.png)

**Schedule an activity window** (`-47-`), opened from card popover, Activity tab, or Focus. Left: title field ("Work call"), a row of activity type icon buttons (call, meeting, drive, deadline/timer, flag, email, lunch, task and custom types), date and start time with ×, "–" end time with a dropdown that shows durations ("8:00 AM (30 min)", "8:30 AM (1 h)"…), end date; "Add guests, location, video call, description" links; "Busy/Free" dropdown with info icon; a yellow note area ("Notes are visible within Pipedrive, but not to event guests"); owner ("Steven (You)"); links "Deal, Lead or Project", "People", "Organization". Right: a day calendar for the chosen date with ‹ › arrows and existing events, the new activity drawn in blue, a red now-line ("7:59 AM"). Footer: "Mark as done" checkbox, "Cancel", green "Save". After marking an activity done, a follow-up activity prompt appears (article 24).

![Schedule an activity: type icons, date/time with duration list, Busy, notes, owner, links; day calendar on the right; Mark as done, Cancel, Save. Source: Pipedrive help, Activities (GIF frame).](img/pipeline-deals-47-schedule-activity-dialog.png)

**Other actions** (articles 22, 26, 28): "..." > Duplicate (opens the copy, title gets "copy"; copies linked contacts, products, labels, value, probability, pipeline/stage; does not copy activities, emails, notes, files), "..." > Delete (deleted deal shows a "Restore" button for 30 days), "..." > Merge (search other deal, choose which values win, Preview, Merge), "..." > Archive / "Unarchive".

### 2.7 Forecast view

**Entry.** Third view button (dollar with circular arrow). Professional plan and above.

**Layout** (`-48-`, `-49-`). Toolbar: view switcher, "+ Deal"; on the right "«  ‹  Today  ›  »" navigation, "All pipelines" dropdown, owner filter ("Everyone"), gear menu. Body: date columns (months by default; four columns). Column header: period name on the left; on the right three stacked figures: open value (with scale icon if weighted), "+$0" won value in green, and the combined total under a thin line; hovering the header shows a tooltip such as "$3,750 is the potential value for this period combining the value of won and open deals." When the period is weighted the header reads "15% of $3,750". Cards are the same as pipeline cards plus a green bar along the bottom whose length shows how far the deal has progressed through its pipeline (`-48-`, `-50-`). Hovering the subtitle shows "Linked organization: …" and "Linked person: …" (`-50-`). Dragging a card to another column changes its expected close date. Deals are ordered by stage (furthest first) then last update.

**Gear menu** (`-49-`): "SHOW BY" (Deal created, Expected close date with help icon (ticked), Latest web visit, and any custom date field), "ARRANGE BY" (Won deals first, Open deals first), "CHANGE INTERVAL" (Week, Month, Quarter), "NUMBER OF COLUMNS" (3, 4, 5 columns), "GUIDES" ("Start forecasting" with play icon).

![Forecast view with month columns, stacked open/won/total header figures, tooltip explaining the potential value, and green progress bars on cards. Source: Pipedrive help, forecast view.](img/pipeline-deals-48-forecast-view.png)

![Forecast gear menu: Show by, Arrange by, Change interval, Number of columns, Guides. Source: Pipedrive help, forecast view.](img/pipeline-deals-49-forecast-settings-menu.png)

![Forecast card hover tooltip with linked organization and person. Source: Pipedrive help, forecast view GIF frame.](img/pipeline-deals-50-forecast-card-tooltip.png)

### 2.8 Deals list view

**Entry.** Second view button. Same filters as the pipeline view (filters are shared), plus a pipeline condition to match the board.

**Layout and controls** (`-51-` to `-53-`). Header: total, weighted total and count ("$13,910 · ⚖ $10,587.50 · 16 deals"), Filter (owner) dropdown, "...". A spreadsheet-like table with checkbox column, sortable headers (sorted column header shaded with an arrow), gear icon at the right end of the header to choose columns (for example Lost reason, Label, Probability). Hovering a title shows a pencil for inline edit and a hovercard with title, value, person, organization, expected close date, a mini progress bar and "Pipeline → Stage" (`-51-`). Won rows render in green text, lost rows in red text (`-51-`, "Romo & Burkley…" green, "ABC Company" red). Each column header has a hover triangle to add a quick filter for that column (`-53-`). Selecting rows turns the toolbar into bulk actions: "Send group email", "Schedule activities (4)", "Add to sequences (4)" with BETA tag, "Convert to leads", "Archive", trash, "..."; a right "Bulk edit" panel lists every editable field with "Keep current value" dropdowns (`-52-`); "Edit current value" then "Edit N deals" confirms; admins see a run/skip automations warning. A Refresh button reloads data. The Archive view lists archived deals with an "Archive status" column (`-54-`).

![List view hovercard for a deal: title, value, person, organization, close date, progress bar, pipeline → stage. Won rows in green, lost in red. Source: Pipedrive help, List view.](img/pipeline-deals-51-list-view-deal-hovercard.png)

![Bulk selection toolbar and the Bulk edit side panel with "Keep current value". Source: Pipedrive help, bulk editing.](img/pipeline-deals-52-list-view-bulk-edit.png)

![Column header filter in the list: "Value is 1000". Source: Pipedrive help, Quick filters.](img/pipeline-deals-53-list-view-column-filter.png)

![Archive view (fourth view button highlighted) with "Archive status" column. Source: Pipedrive help, archive deals.](img/pipeline-deals-54-archive-tab.png)

![Restore data page: tabs per item type with counts, "Restore deals (13)", table with checkboxes, deal title, deleted by, deletion time, deletion type, value. Source: Pipedrive help, restore deleted deals.](img/pipeline-deals-55-restore-data.png)

### 2.9 Automations and Insights that read pipeline data

Automations (Tools and apps > Automations, "+ Automation"): event trigger (deal/person/activity/lead/organization/project added, updated, deleted) or date trigger; then steps chosen from "Next step": "Instant condition", "If/else condition" (NEW), "Wait for condition", "Action", "Delay" (`-56-`); actions grouped by app: Activity, Asana, Campaign, Deal, Email, Lead, Microsoft Teams, Note, Organization, Person, Project, Slack, Trello, Webhook (`-57-`). Typical deal use: "when deal enters stage X, create activity". Saved automations can be Active/Inactive.

![Automation "Next step" chooser. Source: Pipedrive help, Automations.](img/pipeline-deals-56-automation-next-step.png)

![Automation action list. Source: Pipedrive help, Automations.](img/pipeline-deals-57-automation-actions.png)

Insights: "Add new report" > entity (Activity, Campaign, Contact, Lead, Deal, Revenue forecast) > type (Performance, Conversion, Duration, Progress, Products) (`-58-`); the deal conversion report shows a bar per stage with "reached stage" and conversion percentages, "Win rate is 87%" (`-59-`).

![Insights "Add new report" with Deal report types. Source: Pipedrive help, deal conversion report.](img/pipeline-deals-58-insights-add-report.png)

![Deal conversion report by stage. Source: Pipedrive help, deal conversion report.](img/pipeline-deals-59-insights-conversion-report.png)

---

## 3. HubSpot Deals (secondary leader): what differs

HubSpot uses one "board view" for any object with a pipeline. Entry: CRM > Deals, a saved view tab (for example "All deals"), board icon in the view-type selector (`-71-`).

- **Default stages and probabilities:** Appointment scheduled 20%, Qualified to buy 40%, Presentation scheduled 60%, Decision maker bought-in 80%, Contract sent 90%, Closed won 100% (Won), Closed lost 0% (Lost). Weighted amount in board view = stage amount × stage probability. Stages can have a colour; each pipeline can have a colour. (source 41)
- **Lane header and card** (`-66-`): lane name in a coloured pill ("Qualified To Buy"), an icon with the count; card with the deal name as a link, amount, dates, owner; quick action icons at the bottom (note, AI, email, task); a full-width "+ Deal" button at the bottom of the lane to create a deal in that stage.
- **Create Deal panel** (`-67-`): right-hand panel "Create Deal": Deal name *, Pipeline * (prefilled), Deal stage * (prefilled from the lane), Amount, Close date, Deal owner, Deal type, Priority, "Associate Deal with" section; buttons "Create", "Create and add another", "Cancel".
- **Card contents settings** (`-68-`): "+ Add" and a draggable list (Open since, Create Date, Close Date, Amount, Deal owner, Associations with Companies/Contacts, Deal Tags, Quotes), up to 15 items; card settings toggles "Show empty properties", "Combine associations", "Show quick actions", "Show activity"; board settings: lane summaries with up to 3 metrics and "Abbreviate currency" ($2K) (source 42, text).
- **Board interactions** (source 43, text): hover a property on a card and click the pencil to edit it inline; Cmd/Ctrl+click to multi-select cards, "Select all N", "Edit" and "Delete" (type the number of records to confirm); "Sort by" a property or "Manual" (drag cards vertically; mirrored for others on the same view); lane "⋮" menu to rename stage or edit colour; lane collapse icon.
- **Pipeline rules** (`-69-`): when restricting skipping stages or moving backwards, the stage picker on the record greys out stages with "This choice isn't allowed because of pipeline rules". Other rules: limit which stages new deals can be created in, limit who can edit deals in certain stages, approvals (Enterprise).
- **Conditional stage properties** (`-70-`): per stage, choose properties that appear (and can be "Required") when a deal is created in or moved to that stage; editor with controlling property ("Pipeline Stage is any of …"), dependent properties list with Required checkbox and preview.
- **Record page** (source 46): left sidebar (name, key properties, Actions: Follow, View property history, Merge, Clone, Delete), middle tabs (About, Activities, …), right sidebar (associations, attachments). The activity timeline shows "Deal Activity: … moved Fine Wines - New Deal to Closed Lost. View details" (`-72-`).
- **Deal probability** auto-updates from the stage on move unless edited manually (source 49).

![HubSpot board lane and card with "+ Deal" at the lane bottom. Source: HubSpot KB, create records.](img/pipeline-deals-66-hubspot-board-card.png)

![HubSpot "Create Deal" panel with pipeline and stage prefilled. Source: HubSpot KB, create records.](img/pipeline-deals-67-hubspot-create-deal-panel.png)

![HubSpot "Card contents" list with Add, drag handles and remove ×. Source: HubSpot KB, board view.](img/pipeline-deals-68-hubspot-card-contents.png)

![HubSpot stage picker on a record with stages blocked by pipeline rules. Source: HubSpot KB, pipeline rules.](img/pipeline-deals-69-hubspot-pipeline-rules-stage-picker.png)

![HubSpot conditional stage properties editor. Source: HubSpot KB, pipelines.](img/pipeline-deals-70-hubspot-conditional-stage-properties.png)

![HubSpot view-type selector with pipeline name and board/table icons. Source: HubSpot KB, board view.](img/pipeline-deals-71-hubspot-view-type-selector.png)

![HubSpot record activity timeline including a deal stage change entry. Source: HubSpot KB, record page layout.](img/pipeline-deals-72-hubspot-activity-timeline.png)

---

## 4. Phone apps

### 4.1 Pipedrive iPhone app (App Store listing, eight screenshots)

**Navigation.** Bottom tab bar with five tabs: "Focus", "Deals", "Activities", "Contacts", "More" (`-60-`). Top bar per screen: filter icon at left, title with caret (pipeline switcher "Sales pipeline ⌄"), "+" at right.

**Deals tab = pipeline, one stage at a time** (`-60-`). Under the top bar a stage header band: stage name ("Proposal Presented"), "$109,790 7 deals", and a segmented progress line under it showing which stage of the pipeline is visible (the green segment). The list shows one row per deal: title, "$4,000 · Principalspace Inc · Nyssa Young", and on the right the activity status dot (red = overdue, yellow triangle = no activity, green = today, grey = planned). A rotting deal row has a pale red background and a "1d" counter under the icon. Moving between stages is by swiping horizontally (**unverified**: the Pipedrive mobile help article was rate-limited; the segmented progress line implies paging).

![Pipedrive iPhone Deals tab: pipeline switcher, stage header with value and count, deal rows with status dots, rotting row in red with "1d", bottom tabs. Source: App Store listing.](img/pipeline-deals-60-phone-pipeline.png)

**Deal detail** (`-61-`). Back arrow, pencil (edit). Dollar icon, deal title and value; linked person and organization as blue rows; a stage stepper card with ‹ › arrows, stage name and pipeline name ("Contact Made · Sales pipeline") and a segmented progress line; "Won" and "Lost" buttons side by side; a "Timeline | Details" segmented control; "Focus" section with the next activity (check circle) and "History" with "Filter"; pinned notes in yellow. A floating green pill at the bottom with "+", phone and email buttons.

![Pipedrive iPhone deal detail: stage stepper with arrows, Won/Lost, Timeline/Details, Focus, History, floating + / call / email pill. Source: App Store listing.](img/pipeline-deals-61-phone-deal-detail.png)

**Focus home** (`-62-`): "Search Pipedrive", "Your Schedule", "1/4 activities done", activity type counters, today's list with deals' expected close date, a centred green "+" FAB.

**Activities** (`-63-`): "Activities | Calendar" switch, "OVERDUE 2" and "PLANNED 5" groups with circles to mark done.

**Call summary** (`-64-`): after a call, "Outgoing Call", notes area, "Record Audio Note", linked person/organization/deal, "Schedule next activity" toggle, "Don't log this call".

**Nearby** (`-65-`): map with "Deals | Organizations | People" tabs, pins, a selected deal card with distance and value and a progress bar.

![Pipedrive iPhone Focus home with schedule and FAB. Source: App Store listing.](img/pipeline-deals-62-phone-focus-home.png)

![Pipedrive iPhone Activities tab with Overdue and Planned groups. Source: App Store listing.](img/pipeline-deals-63-phone-activities.png)

![Pipedrive iPhone call summary with "Schedule next activity". Source: App Store listing.](img/pipeline-deals-64-phone-call-summary.png)

![Pipedrive iPhone Nearby map with deal pins and a deal card. Source: App Store listing.](img/pipeline-deals-65-phone-nearby-map.png)

**Dropped or reorganised versus desktop:** no multi-column board (one stage per screen), no drag-and-drop drop bar (Won/Lost are buttons on the deal; stage change by arrows), no forecast view and no list/bulk edit seen in the screenshots, summary sidebar replaced by "Details" tab. Offline scheduling is mentioned in the App Store description (search summary; **unverified** detail).

### 4.2 HubSpot iPhone app

Bottom tab bar: Home, Contacts, Deals, Tasks, Search (`-74-`). Deals: Menu > Deals; saved view tabs and "Add views"; "Sorted by" with direction; filter chips (Deal owner, Create date, Last activity date, Close date) and "Reset"; "Pipeline" picker top right; list icon or board icon; in board view the user swipes between stages; card layout mirrors desktop (source 47). On a deal record, tapping the stage under the name opens the stage list to move it. Record tabs: Activity, Associations, About, Attachments (`-75-`).

![HubSpot phone list view with Pipeline picker, view tabs, filter chips, Reset, sort. Source: HubSpot KB, mobile app.](img/pipeline-deals-73-hubspot-phone-list.png)

![HubSpot iPhone home with bottom tabs Home, Contacts, Deals, Tasks, Search. Source: App Store listing.](img/pipeline-deals-74-hubspot-phone-home.png)

![HubSpot iPhone record page with action buttons and Activity/Associations/About/Attachments tabs. Source: App Store listing.](img/pipeline-deals-75-hubspot-phone-record.png)

### 4.3 Tablet and dark mode

The Pipedrive iOS listing states iPad support; no iPad screenshots were captured (**unverified** layout). No dark-mode screenshots of the Pipedrive web app were found in the help centre; all figures are light theme (**unverified** whether a dark theme exists for the deals board).

---

## 5. Customisation the leaders offer in this module

| Area | Pipedrive | HubSpot |
|---|---|---|
| Pipelines | Many pipelines; create, duplicate, delete, reorder; visibility per group | Pipelines per object; clone with rules/automations/tags; limits by plan; colours |
| Stages | Name, order, insert between, delete (deletes deals), probability %, rotting days | Name, order, colour, probability (deals), Won/Lost closed stages, delete blocked when used |
| Probability | Stage probability (default 100%), optional per-deal probability overrides | Stage probability; deal probability auto from stage unless manually set |
| Cards | Up to 7 fields per user per pipeline | Up to 15 items; account or personal; show empty properties, quick actions, activity |
| Required data | Required fields per pipeline/stage block move; important fields flag | Conditional stage properties with Required; pipeline rules (no skip, no backwards, stage edit access, create stages, approvals) |
| Labels/tags | Deal labels with colours, up to 100 per deal | Deal tags (colour-coded, can be criteria-based) |
| Lost reasons | Freeform or predefined list (up to 100) | (not researched) |
| Filters/views | Saved filters, favourites, quick filters, owners; shared URLs | Saved views, filters, sort, manual sort |
| Fields | Custom fields, "Places where shown" in Add deal, summary order for all users, sidebar sections per user | Card and record customisation |
| Automation | Event/date triggers, conditions, if/else, wait, delay, actions | Pipeline automations (not researched in detail) |

---

## 6. Checklist

Each item is one behaviour a tester can perform. Evidence names the screenshot that shows the leader doing it.

### 6.1 Board toolbar and header

- [ ] **PIP-001** The Deals page shows four view buttons in one segmented control: pipeline, list, forecast, archive; the current view is highlighted. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-002** A green "+ Deal" button sits next to the view buttons. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-003** The caret on "+ Deal" opens "Import deals to this pipeline" and "Import data". Evidence: img/pipeline-deals-05-add-deal-split-button.png
- [ ] **PIP-004** The toolbar shows the number of deals in the current board ("13 deals"). Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-005** An "i" button next to the count opens a summary with total value, weighted value and deal count. Evidence: img/pipeline-deals-12-pipeline-summary-info.png
- [ ] **PIP-006** The summary popover breaks totals down by currency, one row per currency with total, weighted and count. Evidence: img/pipeline-deals-12-pipeline-summary-info.png
- [ ] **PIP-007** Some layouts show "total · ⚖ weighted · N deals" inline in the toolbar. Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-008** The pipeline selector button shows a kanban icon, the pipeline name (truncated with an ellipsis if long) and a caret. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-009** A pencil button next to the selector opens the pipeline editor. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-010** A "Filter" button with caret sits right of the pencil; once an owner is chosen its label shows that owner ("Lissy"). Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-011** A "..." overflow button sits at the far right of the toolbar. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-012** A "Pin filters" control and an "Add condition" control sit under the toolbar. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-013** "Sort by: Next activity" link with caret and a separate direction arrow sit at the right under the toolbar. Evidence: img/pipeline-deals-09-sort-by-menu.png

### 6.2 Pipeline selector menu

- [ ] **PIP-014** The selector menu lists every visible pipeline with a tick on the current one. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-015** Hovering a pipeline in the menu highlights it and shows a pencil to edit that pipeline. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-016** Choosing another pipeline replaces the board with that pipeline's stages. Evidence: img/pipeline-deals-10-pipeline-layout-settings-item.png
- [ ] **PIP-017** The menu contains "Reorder pipelines". Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-018** The menu contains "Pipeline visibility". Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-019** The menu contains "Customize deal cards". Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-020** The menu contains "Pipeline layout settings". Evidence: img/pipeline-deals-10-pipeline-layout-settings-item.png
- [ ] **PIP-021** The menu ends with a blue "+ New pipeline" item. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png

### 6.3 Stage columns

- [ ] **PIP-022** Each stage is a column with a chevron-shaped header pointing to the next stage. Evidence: img/pipeline-deals-03-stage-headers-closeup.png
- [ ] **PIP-023** Each header shows the stage name in bold. Evidence: img/pipeline-deals-03-stage-headers-closeup.png
- [ ] **PIP-024** Each header shows the stage value and "N deals" separated by a middle dot. Evidence: img/pipeline-deals-03-stage-headers-closeup.png
- [ ] **PIP-025** When the stage probability is below 100% the header shows a scale icon and the weighted value. Evidence: img/pipeline-deals-03-stage-headers-closeup.png
- [ ] **PIP-026** A stage whose value is not weighted shows the plain total without the scale icon. Evidence: img/pipeline-deals-13-card-value-weighted-hover.png
- [ ] **PIP-027** Hovering the stage name shows a tooltip with "Total" value and count and a "By currency" breakdown. Evidence: img/pipeline-deals-11-stage-total-hover.png
- [ ] **PIP-028** A "..." appears on a stage header on hover. Evidence: img/pipeline-deals-11-stage-total-hover.png
- [ ] **PIP-029** A long stage name is truncated with an ellipsis in the header. Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-030** A stage with no deals still shows its header and an empty grey column. Evidence: img/pipeline-deals-14-drag-in-progress.png
- [ ] **PIP-031** Hovering a column shows a "+" under its last card. Evidence: img/pipeline-deals-20-card-hover-tooltip.png
- [ ] **PIP-032** Stage values update immediately after a card is moved out of the stage (count and total drop). Evidence: img/pipeline-deals-18-after-close-toast.png
- [ ] **PIP-033** The board scrolls vertically when a column has more cards than fit. Evidence: img/pipeline-deals-11-stage-total-hover.png

### 6.4 Deal card

- [ ] **PIP-034** A card shows the deal title in bold, wrapping to two lines when long. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-035** A card shows "organization, person" on one grey line, truncated with an ellipsis. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-036** A card shows an owner/person avatar icon and the value with its currency symbol. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-037** A deal with a label shows a short coloured bar above the title in the label's colour. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-038** Different values in different currencies show their own symbols on cards (€, $). Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-039** A deal with an overdue activity shows a red circle with a left chevron. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-040** A deal with an activity due today shows a green circle with a right chevron. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-041** A deal with a future activity shows a grey circle with a right chevron. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-042** A deal with no activity shows a yellow warning triangle. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-043** Clicking the activity icon opens a popover listing planned activities with a done checkbox, type icon, title and due time. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-044** The popover has a "+ Schedule an activity" button that opens the Schedule an activity window. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-045** Clicking the warning triangle opens an empty state "Schedule activities to help you achieve your sales goals" with an illustration and "+ Schedule an activity". Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-046** Hovering the card subtitle shows "Linked person: …" / "Linked organization: …". Evidence: img/pipeline-deals-20-card-hover-tooltip.png
- [ ] **PIP-047** Hovering the card value shows "Value" and the weighted value with probability %. Evidence: img/pipeline-deals-13-card-value-weighted-hover.png
- [ ] **PIP-048** Clicking a card opens the deal detail view. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-049** The default sort of cards within a stage is "Next activity", marked "(default)" in the sort menu. Evidence: img/pipeline-deals-09-sort-by-menu.png

### 6.5 Rotting

- [ ] **PIP-050** A deal idle longer than its stage's rotting days shows a pale red card background. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-051** A rotting card shows a red pill with the rotting days ("23d") before the value. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-052** Rotting is set per stage with a "Rotting in (days)" toggle and number field in the pipeline editor. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-053** A stage with rotting on shows "bell icon + N days" next to its probability in the editor header. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-054** A rotting card keeps its activity status icon (here the yellow triangle) on top of the red tint. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-055** A saved filter "Rotten deals" lists rotting deals. Evidence: img/pipeline-deals-08-filter-dropdown.png

### 6.6 Filters and sort

- [ ] **PIP-056** The Filter dropdown has a search box "Search owner or filter". Evidence: img/pipeline-deals-08-filter-dropdown.png
- [ ] **PIP-057** The Filter dropdown has tabs "Favorites", "Owners", "Filters". Evidence: img/pipeline-deals-08-filter-dropdown.png
- [ ] **PIP-058** Predefined filters include "All deleted deals", "All lost deals", "All open deals", "All won deals". Evidence: img/pipeline-deals-08-filter-dropdown.png
- [ ] **PIP-059** A filter "Deals with empty pipeline or stage" exists. Evidence: img/pipeline-deals-08-filter-dropdown.png
- [ ] **PIP-060** A blue "+ Add new filter" button is fixed at the bottom of the dropdown. Evidence: img/pipeline-deals-08-filter-dropdown.png
- [ ] **PIP-061** The filter builder has "Match ALL of these conditions" and "And match ANY of these conditions" groups. Evidence: img/pipeline-deals-28-filter-builder.png
- [ ] **PIP-062** A condition row has entity, field, operator and value; status allows several values as chips. Evidence: img/pipeline-deals-28-filter-builder.png
- [ ] **PIP-063** The builder suggests a readable filter name and has "Save selected columns with the filter", "Preview" and "Save". Evidence: img/pipeline-deals-28-filter-builder.png
- [ ] **PIP-064** Quick filter conditions show as chips "Field is Value ×". Evidence: img/pipeline-deals-27-quick-filter-chips.png
- [ ] **PIP-065** Clicking × on a chip removes that condition and the board updates. Evidence: img/pipeline-deals-27-quick-filter-chips.png
- [ ] **PIP-066** After the first chip, a funnel icon adds more conditions. Evidence: img/pipeline-deals-27-quick-filter-chips.png
- [ ] **PIP-067** The Sort by menu lists Next activity (default), Deal title, Deal value, Linked person, Linked organization, Expected close date, Deal created, Deal update time, Done activities, Activities to do, Number of products, Owner name, Last email sent, Last email received. Evidence: img/pipeline-deals-09-sort-by-menu.png
- [ ] **PIP-068** The current sort shows a tick and "(default)" marks the default. Evidence: img/pipeline-deals-09-sort-by-menu.png
- [ ] **PIP-069** The arrow button reverses the sort order. Evidence: img/pipeline-deals-09-sort-by-menu.png

### 6.7 Drag and drop on the board

- [ ] **PIP-070** A card can be dragged; it follows the pointer above the board and leaves an empty slot. Evidence: img/pipeline-deals-21-drag-to-delete.png
- [ ] **PIP-071** The column under the pointer darkens to show the drop target. Evidence: img/pipeline-deals-14-drag-in-progress.png
- [ ] **PIP-072** Dropping on another stage moves the deal there. Evidence: img/pipeline-deals-14-drag-in-progress.png
- [ ] **PIP-073** While dragging, a bar appears at the bottom with zones "DELETE", "LOST", "WON", "MOVE TO". Evidence: img/pipeline-deals-16-drop-zones-closeup.png
- [ ] **PIP-074** Zones have dashed outlines; LOST text is red and WON text is green when idle. Evidence: img/pipeline-deals-14-drag-in-progress.png
- [ ] **PIP-075** Hovering LOST fills it solid red with white text. Evidence: img/pipeline-deals-15-drag-over-lost-zone.png
- [ ] **PIP-076** Hovering DELETE fills it solid grey. Evidence: img/pipeline-deals-21-drag-to-delete.png
- [ ] **PIP-077** Dropping on WON marks the deal won and removes it from the board. Evidence: img/pipeline-deals-18-after-close-toast.png
- [ ] **PIP-078** After a deal is closed or deleted by drag, a toast says "You can access won, lost and deleted deals through filters." Evidence: img/pipeline-deals-19-toast-closeup.png
- [ ] **PIP-079** The toast has an × to dismiss it. Evidence: img/pipeline-deals-19-toast-closeup.png
- [ ] **PIP-080** Winning a deal plays a short celebration animation on the board. Evidence: img/pipeline-deals-18-after-close-toast.png
- [ ] **PIP-081** Dropping on MOVE TO opens "Move/convert" with a card preview. Evidence: img/pipeline-deals-17-move-convert-dialog.png
- [ ] **PIP-082** Move/convert has "Save to..." (Deals), "Pipeline" and a "Stage" chevron bar. Evidence: img/pipeline-deals-17-move-convert-dialog.png
- [ ] **PIP-083** Hovering a stage segment in the bar shows the stage name in a tooltip. Evidence: img/pipeline-deals-17-move-convert-dialog.png
- [ ] **PIP-084** Move/convert has "Cancel" and "Save"; Save moves the deal to the chosen pipeline and stage. Evidence: img/pipeline-deals-17-move-convert-dialog.png
- [ ] **PIP-085** Moving into a stage with empty required fields opens "Required Fields" naming the stage, and the deal stays put until saved. Evidence: img/pipeline-deals-31-required-fields-dialog.png
- [ ] **PIP-086** The Required Fields dialog's Save stays disabled until the field is filled; "Close" cancels the move. Evidence: img/pipeline-deals-31-required-fields-dialog.png

### 6.8 Pipeline editor

- [ ] **PIP-087** The editor has a "Pipeline name" field. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-088** The editor has a "Deal probability" toggle with info icon. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-089** The editor has "Cancel" and a green "Save changes" at the top right. Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-090** Each stage card has "Name", "Probability" (0-100) and "Rotting in (days)". Evidence: img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-091** Each stage card header shows the probability with a scale icon. Evidence: img/pipeline-deals-23-edit-pipeline-add-stage.png
- [ ] **PIP-092** Each stage card has a drag handle at its top right. Evidence: img/pipeline-deals-23-edit-pipeline-add-stage.png
- [ ] **PIP-093** Hovering between stage cards shows "+" which inserts a "New Stage" at that place. Evidence: img/pipeline-deals-23-edit-pipeline-add-stage.png
- [ ] **PIP-094** Each stage card has "Delete Stage" (trash icon) at the bottom. Evidence: img/pipeline-deals-24-edit-pipeline-delete-stage.png
- [ ] **PIP-095** The editor "..." menu offers "Duplicate pipeline" and "Delete pipeline". Evidence: img/pipeline-deals-25-edit-pipeline-more-menu.png
- [ ] **PIP-096** New stage probability defaults to 100. Evidence: img/pipeline-deals-24-edit-pipeline-delete-stage.png

### 6.9 Customize deal cards

- [ ] **PIP-097** "Customize deal cards" opens a panel stating it applies to the named pipeline and only to the current user. Evidence: img/pipeline-deals-26-customize-deal-cards.png
- [ ] **PIP-098** The panel has "Search fields". Evidence: img/pipeline-deals-26-customize-deal-cards.png
- [ ] **PIP-099** "VISIBLE ON DEAL CARD (6/7)" shows the count against the maximum of 7. Evidence: img/pipeline-deals-26-customize-deal-cards.png
- [ ] **PIP-100** Title is always shown and cannot be unticked (greyed). Evidence: img/pipeline-deals-26-customize-deal-cards.png
- [ ] **PIP-101** "AVAILABLE FIELDS" has Deal / Person / Organization tabs. Evidence: img/pipeline-deals-26-customize-deal-cards.png
- [ ] **PIP-102** Footer has "Default", "Cancel", "Save". Evidence: img/pipeline-deals-26-customize-deal-cards.png

### 6.10 Add deal dialog

- [ ] **PIP-103** "+ Deal" opens a modal "Add deal" with ×. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-104** Fields in order: Contact person, Organization, Title, Value + currency, Pipeline, Pipeline stage, Label, Probability, Expected close date, custom fields, Visible to. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-105** Contact person and Organization are autocomplete fields with person and building icons. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-106** Choosing an existing organization prefills the Title. Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png
- [ ] **PIP-107** Value has a separate currency dropdown. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-108** An "Add products" link sits under Value. Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png
- [ ] **PIP-109** Pipeline stage is picked by clicking a segment of a chevron bar; the first stage is selected by default. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-110** Probability field shows a "%" suffix. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-111** A single-option custom field can render as a segmented button group. Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-112** "Visible to" defaults to "Item owner's visibility group". Evidence: img/pipeline-deals-29-add-deal-modal.png
- [ ] **PIP-113** The right column shows the linked person's fields (phone, email with type, "+ Add phone", "+ Add email"). Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png
- [ ] **PIP-114** Footer shows a usage counter ("88/60,000") with info icon, "Cancel" and "Save". Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png
- [ ] **PIP-115** Footer has an "Import" link. Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png

### 6.11 Deal detail: header and progress

- [ ] **PIP-116** The title is large at top left. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-117** The owner shows as avatar, name, "Owner" caption and caret. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-118** A "N follower(s)" dropdown lists followers and offers "+ Add a follower" and "Start following". Evidence: img/pipeline-deals-46-followers-menu.png
- [ ] **PIP-119** Green "Won" and red "Lost" buttons sit in the header. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-120** A progress bar shows one chevron segment per stage, green up to the current stage, grey after. Evidence: img/pipeline-deals-34-progress-bar.png
- [ ] **PIP-121** Each segment shows days spent in that stage. Evidence: img/pipeline-deals-34-progress-bar.png
- [ ] **PIP-122** Segments can also show the stage name ("16 days · First call"). Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-123** Under the bar, "Pipeline → Stage" breadcrumb is shown in blue. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-124** Clicking the breadcrumb opens a popover with pipeline dropdown, stage bar, Cancel and Save. Evidence: img/pipeline-deals-36-change-pipeline-stage-popover.png
- [ ] **PIP-125** A lost deal shows a red "LOST" pill, a "Reopen" button, and red progress segments. Evidence: img/pipeline-deals-38-lost-deal-reopen.png
- [ ] **PIP-126** The owner hover card shows name, email and team. Evidence: img/pipeline-deals-45-owner-hover-card.png

### 6.12 Deal detail: lost flow

- [ ] **PIP-127** "Lost" opens a "Mark as Lost" modal. Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-128** The modal has "Lost reason" with "Select a reason". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-129** The modal has "Comments (optional)". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-130** The modal links "Manage lost reasons on Company settings". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-131** The modal has "Cancel" and a red "Mark as lost". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-132** The lost comment appears as a note in Focus after marking lost. Evidence: img/pipeline-deals-38-lost-deal-reopen.png

### 6.13 Deal detail: sidebar

- [ ] **PIP-133** A "Filter fields" search box at the top of the sidebar filters fields by name. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-134** Sections are collapsible with a chevron. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-135** Summary shows score, labels, value with "+ Products", person, organization, "Add deal to sequence". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-136** Summary shows expected close date (flag icon), probability (scale icon) and "Add labels". Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-137** Summary shows "N products" and ACV/ARR/MRR when recurring products exist. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-138** Empty summary values show as prompts "Set deal probability", "Set expected close date". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-139** "+ Participants" appears in the summary. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-140** Summary "..." menu has "Customize Summary" and "Manage sidebar sections". Evidence: img/pipeline-deals-40-summary-more-menu.png
- [ ] **PIP-141** Manage sidebar sections lists sections with on/off toggles and drag handles and a "Done" button. Evidence: img/pipeline-deals-41-manage-sidebar-sections.png
- [ ] **PIP-142** Customize Summary pane says "These settings apply to all users" and lets fields be dragged into order or into Details, with "+ Field group". Evidence: img/pipeline-deals-42-customize-summary-fields.png
- [ ] **PIP-143** Details section header has a filled-fields filter icon, a pencil (bulk edit) and "...". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-144** Empty field values show as "-". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-145** When important fields are missing a "Please fill" section with yellow markers lists them. Evidence: img/pipeline-deals-39-important-fields-please-fill.png
- [ ] **PIP-146** The label picker has search, coloured labels, hover pencil, and "+ Add new label". Evidence: img/pipeline-deals-43-labels-picker.png
- [ ] **PIP-147** Entering a probability above 100 shows "Input must be an integer between 0 and 100" and blocks save. Evidence: img/pipeline-deals-44-deal-probability-error.png

### 6.14 Deal detail: composer, Focus, History

- [ ] **PIP-148** The composer has tabs Activity, Notes, Call, Email, Files, Documents, Invoice (and WhatsApp when connected). Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-149** The Activity tab shows "Click here to add an activity...". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-150** The Notes tab shows "Take a note, @name..." and a notes counter. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-151** "Focus" lists open activities with a done circle, due date, owner, person and organization, and a "..." menu. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-152** Pinned notes appear in Focus with a yellow background, "Add a comment" and an unpin icon. Evidence: img/pipeline-deals-35-focus-pinned-note.png
- [ ] **PIP-153** Focus has an "Expand all items" toggle and collapses via its chevron. Evidence: img/pipeline-deals-35-focus-pinned-note.png
- [ ] **PIP-154** With nothing open Focus shows "No focus items yet". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png
- [ ] **PIP-155** History has tabs All, Notes (n), Activities (n), Emails, Files, Documents, Invoices, Engagement, Changelog. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-156** History shows stage changes as "Stage: A → B" with time, user and source ("(Web App)"). Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-157** History shows field changes "Field: old → new" with the new value in green. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-158** Several changes at once are grouped with "N CHANGES" and "Show all". Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-159** Changes made by an automation name the automation as a link. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-160** Done activities appear in History with a green tick. Evidence: img/pipeline-deals-32-deal-detail-full.png

### 6.15 Schedule an activity

- [ ] **PIP-161** The window is titled "Schedule an activity" and has a title field. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-162** A row of icon buttons selects the activity type. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-163** End time dropdown shows each option with its duration ("8:30 AM (1 h)"). Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-164** "Add guests, location, video call, description" links expand extra fields. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-165** A Busy/Free dropdown is present. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-166** A note area says notes are visible in the CRM but not to guests. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-167** Owner and links to deal/lead/project, people and organization are shown. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-168** A day calendar on the right shows existing activities and the new one in blue, with a now-line. Evidence: img/pipeline-deals-47-schedule-activity-dialog.png
- [ ] **PIP-169** Footer has "Mark as done", "Cancel", "Save". Evidence: img/pipeline-deals-47-schedule-activity-dialog.png

### 6.16 Forecast view

- [ ] **PIP-170** The forecast view shows date columns (months by default). Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-171** The toolbar has «, ‹, Today, ›, » navigation. Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-172** The toolbar has "All pipelines" and owner ("Everyone") dropdowns. Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-173** Each column header shows open value, "+won" value in green, and the combined total. Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-174** Hovering a header figure explains it ("…potential value for this period combining the value of won and open deals."). Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-175** Weighted periods show "N% of $X". Evidence: img/pipeline-deals-48-forecast-view.png
- [ ] **PIP-176** Forecast cards have a green bar at the bottom whose length shows pipeline progress. Evidence: img/pipeline-deals-50-forecast-card-tooltip.png
- [ ] **PIP-177** The gear menu has Show by: Deal created, Expected close date, Latest web visit. Evidence: img/pipeline-deals-49-forecast-settings-menu.png
- [ ] **PIP-178** The gear menu has Arrange by: Won deals first, Open deals first. Evidence: img/pipeline-deals-49-forecast-settings-menu.png
- [ ] **PIP-179** The gear menu has Change interval: Week, Month, Quarter. Evidence: img/pipeline-deals-49-forecast-settings-menu.png
- [ ] **PIP-180** The gear menu has Number of columns: 3, 4, 5. Evidence: img/pipeline-deals-49-forecast-settings-menu.png
- [ ] **PIP-181** Dragging a forecast card to another column changes its expected close date. Evidence: img/pipeline-deals-50-forecast-card-tooltip.png

### 6.17 List view, archive, restore

- [ ] **PIP-182** The list header shows total, weighted total and count. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png
- [ ] **PIP-183** Hovering a deal title shows a hovercard with value, person, organization, close date, progress bar and pipeline → stage. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png
- [ ] **PIP-184** Hovering a cell shows a pencil for inline edit. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png
- [ ] **PIP-185** Won deals show in green text and lost in red in the list. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png
- [ ] **PIP-186** A gear at the end of the header row chooses columns. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png
- [ ] **PIP-187** Selecting rows shows "Send group email", "Schedule activities (n)", "Add to sequences (n)", "Convert to leads", "Archive", delete and "...". Evidence: img/pipeline-deals-52-list-view-bulk-edit.png
- [ ] **PIP-188** A "Bulk edit" side panel shows fields with "Keep current value". Evidence: img/pipeline-deals-52-list-view-bulk-edit.png
- [ ] **PIP-189** A column header filter adds a condition for that column. Evidence: img/pipeline-deals-53-list-view-column-filter.png
- [ ] **PIP-190** The archive view lists archived deals with an "Archive status" column. Evidence: img/pipeline-deals-54-archive-tab.png
- [ ] **PIP-191** Restore data lists deleted deals with deleted by, time and type, checkboxes and "Restore deals (n)". Evidence: img/pipeline-deals-55-restore-data.png

### 6.18 Automations and reports

- [ ] **PIP-192** An automation can add steps "Instant condition", "If/else condition", "Wait for condition", "Action", "Delay". Evidence: img/pipeline-deals-56-automation-next-step.png
- [ ] **PIP-193** Automation actions include Activity, Deal, Email, Note, Person, Organization, Project, Webhook. Evidence: img/pipeline-deals-57-automation-actions.png
- [ ] **PIP-194** Reports can be added for Deal with types Performance, Conversion, Duration, Progress, Products. Evidence: img/pipeline-deals-58-insights-add-report.png
- [ ] **PIP-195** The conversion report shows a bar per stage and a win rate. Evidence: img/pipeline-deals-59-insights-conversion-report.png

### 6.19 Phone (Pipedrive)

- [ ] **PIP-196** The phone app has bottom tabs Focus, Deals, Activities, Contacts, More. Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-197** The Deals tab title is the pipeline name with a caret to switch pipelines; "+" adds a deal; a filter icon is at left. Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-198** The Deals tab shows one stage at a time with name, value and deal count. Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-199** A segmented line under the stage header shows which stage is visible. Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-200** Deal rows show title and "value · organization · person". Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-201** Deal rows show the activity status icon (red, yellow, green, grey). Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-202** A rotting deal row has a red background and a day count. Evidence: img/pipeline-deals-60-phone-pipeline.png
- [ ] **PIP-203** Phone deal detail shows a stage stepper with ‹ › and the pipeline name. Evidence: img/pipeline-deals-61-phone-deal-detail.png
- [ ] **PIP-204** Phone deal detail has "Won" and "Lost" buttons. Evidence: img/pipeline-deals-61-phone-deal-detail.png
- [ ] **PIP-205** Phone deal detail has a "Timeline | Details" switch with Focus and History. Evidence: img/pipeline-deals-61-phone-deal-detail.png
- [ ] **PIP-206** A floating pill offers add, call and email. Evidence: img/pipeline-deals-61-phone-deal-detail.png
- [ ] **PIP-207** After a call, a summary screen offers notes, audio note and "Schedule next activity". Evidence: img/pipeline-deals-64-phone-call-summary.png
- [ ] **PIP-208** A "Nearby" map shows deals as pins with a deal card. Evidence: img/pipeline-deals-65-phone-nearby-map.png
- [ ] **PIP-209** The Focus tab lists today's schedule with a green "+" FAB. Evidence: img/pipeline-deals-62-phone-focus-home.png
- [ ] **PIP-210** The Activities tab groups Overdue and Planned. Evidence: img/pipeline-deals-63-phone-activities.png

### 6.20 HubSpot-derived behaviours

- [ ] **PIP-211** Each lane has a "+ Deal" button at its bottom that creates a deal in that stage. Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-212** Lane names can be shown in a coloured pill (stage colour). Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-213** Cards can carry quick action icons (note, email, task). Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-214** Creating from a lane prefills pipeline and stage. Evidence: img/pipeline-deals-67-hubspot-create-deal-panel.png
- [ ] **PIP-215** The create form offers "Create and add another". Evidence: img/pipeline-deals-67-hubspot-create-deal-panel.png
- [ ] **PIP-216** Card contents are configured as a draggable list with Add and remove. Evidence: img/pipeline-deals-68-hubspot-card-contents.png
- [ ] **PIP-217** Pipeline rules grey out disallowed stages with "This choice isn't allowed because of pipeline rules". Evidence: img/pipeline-deals-69-hubspot-pipeline-rules-stage-picker.png
- [ ] **PIP-218** Conditional stage properties show chosen fields (optionally required) when entering a stage. Evidence: img/pipeline-deals-70-hubspot-conditional-stage-properties.png
- [ ] **PIP-219** The record timeline logs a stage move with a "View details" link. Evidence: img/pipeline-deals-72-hubspot-activity-timeline.png
- [ ] **PIP-220** The phone list has a Pipeline picker, saved view tabs, filter chips and "Reset". Evidence: img/pipeline-deals-73-hubspot-phone-list.png

**Total evidenced items: 220.**

### 6.21 Unevidenced (needs a signed-in check)

- PIP-U01 Keyboard shortcuts on the board (Pipedrive has global shortcuts; article not reachable).
- PIP-U02 Stage reorder by dragging the "‖" handle in the editor.
- PIP-U03 Pipeline layout settings options (stage display, how detail opens: page vs side panel, pinned filters visibility) and their screen.
- PIP-U04 "Reorder pipelines" dialog layout.
- PIP-U05 Empty board for a new account and "no results" state for a filter.
- PIP-U06 Loading skeletons on the board.
- PIP-U07 Products-on-deal dialog (columns: product, price, quantity, discount, tax, amount; totals; billing frequency) — the help article was rate-limited.
- PIP-U08 Mobile swipe between stages, long-press, pull to refresh in the Pipedrive app.
- PIP-U09 Mobile deal create form.
- PIP-U10 Undo after drag to Won/Lost/Delete (no Undo seen in the toast).
- PIP-U11 Dark theme of the web app and of the phone app.
- PIP-U12 The predefined lost reasons settings screen.
- PIP-U13 Follow-up activity prompt after marking an activity done (text confirmed, screen not seen).
- PIP-U14 What the hover "+" at a column bottom opens.
- PIP-U15 "Reply?" link on cards.
- PIP-U16 Editing a rotting deal or scheduling an activity clears the red state (stated in help text, not seen in a screenshot).
- PIP-U17 Nothing on the board changes until "Save changes" is pressed in the editor; deleting a stage asks for confirmation and deletes its deals (help text only).

---

## 7. India / interior and architecture firm notes (adaptation, not leader behaviour)

- **Money format.** Values on cards, stage headers, totals and forecast headers must use INR with Indian grouping (₹12,50,000) and a compact form for headers (₹12.5 L, ₹1.2 Cr), the way HubSpot offers "Abbreviate currency" ($2K). Weighted values follow the same format.
- **Stages.** A typical interior/architecture pipeline: Enquiry, Site visit scheduled, Site visit done, Requirement and budget, Design presentation, Quote sent, Negotiation, Booking amount received (Won), Lost. Booking amount received is the natural "Won" point; the booking amount is a required field on entering that stage (Pipedrive required fields / HubSpot conditional stage properties pattern).
- **Rotting days** differ per stage: short for Enquiry (2-3 days), longer for Design presentation (7-10 days).
- **Lost reasons** commonly used: budget too high, chose another designer, project postponed, only wanted a quote, site not ready, no response.
- **Cards** should be able to show site location/locality and project type (2BHK, villa, office) via the customise-cards pattern.
- **WhatsApp** is the main channel: the deal composer's WhatsApp tab (already present in Pipedrive, `-32-`) and a WhatsApp button in the phone floating pill matter more than Email.
- **GST.** Values entered may be before or after GST; the products-on-deal pattern (tax per product, inclusive/exclusive default) is how the leader handles it.
- **Phone-first.** Many owners and site supervisors work only on phones: the one-stage-per-screen phone board with Won/Lost buttons and stage arrows is the important layout; Nearby (deals on a map) fits site-based work.
- **Names.** Hindi and regional names, often with only a first name and phone number; the Add deal form must save with a person name and phone only.

---

## 8. Open questions and unverified items

1. The Pipedrive help centre rate-limited this session (HTTP 429, "Retry-After 3438"); these articles were not read: deal ordering and activity icon meanings, products on a deal, keyboard shortcuts, mobile app articles (Deals tab, swipe, offline, focus view), converting deals to leads, merge duplicates. Re-check them before an audit relies on the related items.
2. Activity icon colour meanings are inferred from the screenshots plus memory (red = overdue, green = today, grey = future, yellow = none). The yellow empty-state popover is evidenced.
3. The celebration squares after a win were seen in one GIF frame; whether this is configurable is unknown.
4. The "Deals 2" tag in the pipeline editor and the "Reply?" link on cards are unexplained in the pages read.
5. Plan tiers were ignored: forecast view (Professional+), required fields (Premium+), important fields (Advanced+), automations (Growth+) are listed regardless of plan.
6. HubSpot deal tags details came from a search summary, not a full read.
7. No tablet or dark-mode screenshots were found for either leader.
