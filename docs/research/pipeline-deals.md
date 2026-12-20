# Pipeline and deals: research on the leaders' real product

**Prepared:** 20 December 2026. **Module slug:** `pipeline-deals`. **Checklist ID prefix:** `PIP`.

**Revision:** revised the same day after an independent review (`docs/research/reviews/pipeline-deals-review.md`); changes are listed in section 9.

**Leaders:** Pipedrive (primary benchmark: deals pipeline board, deal detail page, forecast view, deals list view, pipeline editor, mobile app) and HubSpot Deals (secondary benchmark: board view card settings, stage probabilities, conditional stage properties, pipeline rules, deal record page, mobile app).

**Scope.** This file describes how the two leaders handle sales opportunities ("deals") from creation to won or lost: the kanban pipeline board and everything on it (stage columns, stage totals, weighted values, deal cards, rotting colours, activity indicators, drag to stage, the drop bar for Delete / Lost / Won / Move to), the Add deal dialog, the deal detail page (progress bar, summary sidebar, Focus and History, changelog, Won/Lost/Reopen, lost reasons), the forecast view, the deals list view with bulk edit, archive and restore, the pipeline editor (stages, probability, rotting), customisation (deal cards, required and important fields, labels, filters, automations), reports that read pipeline data, and the iPhone apps. It does not describe ArchCRM. India-specific notes are kept in their own section at the end and are not part of the leader description.

---

## 1. Sources checked

All URLs below were opened on 20 December 2026 unless marked otherwise. Pipedrive help articles were read as their plain-text `.md` variant (same content as the HTML page). Screenshots of help-centre figures were taken in headless Chromium by loading each figure (served from `kb-cms.pipedriveassets.com` or `knowledge.hubspot.com/hs-fs/...`) and taking an element screenshot; animated GIF figures were captured at several time points to show the frames of the animation. The Pipedrive help centre rate-limited this session for about an hour (HTTP 429 / Cloudflare 1015); after the limit lifted, the articles in rows 51-54 were read. Images from pipedrive.com/en/product-updates are **marketing illustrations** of the product (simplified drawings of real screens), not screenshots; they are labelled as such wherever used.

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
| 50 | https://apps.apple.com/us/app/hubspot/id1107711722 | HubSpot iPhone screenshots: Home with a bottom tab bar (Home, Contacts, Deals, Tasks) plus a separate round Search button and a hamburger menu top left; a contact record page |
| 51 | https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view | Indicator table: red arrow = overdue (very high), green arrow = due today (high), yellow warning = no activities (medium), grey arrow = future activities (low); sorting order follows it |
| 52 | https://support.pipedrive.com/en/article/how-can-i-link-products-to-a-deal | "Attach to deal..." from products list, "Add products to deal" window (currency, Amounts are tax inclusive/exclusive/no tax, columns, Add product, Add discount, subtotal/total), "+ Products" in summary, product notes, one currency per deal |
| 53 | https://support.pipedrive.com/en/article/scores | Scores (Premium+): Pulse > Scores, "+ Score", target pipeline, criteria +25/+10/-10, preview gauge, score shown read-only on deal with hover explanation, one active score per pipeline |
| 54 | https://www.pipedrive.com/en/product-updates | Aug 2026: closed (won/lost) deals in pipeline and list views via persistent toggle with timeframe filter; stage names on progress bar; admin toggle for AI scoring; auto-populate deal participants as email recipients. Sep 2026: Nova meeting intelligence drafts deal updates. Feb 2026: suggested participants, add email recipients as participants, add participants from past emails; choose how pinned/quick filters appear in pipeline view (account default by admins). Mar 2026: revert bulk actions in Restore data |
| 55 | https://knowledge.hubspot.com/forecast/use-the-forecast-tool and /forecast/set-up-the-forecast-tool | Forecast tool (Sales > Forecast): Deal stage / Forecast category tabs, team table (Goal, Closed won, …), Submit forecast panel (pipeline, period, amount, note, history), submission schedule, categories mapped to stages with "Automate forecast categories", category table columns, mobile submission |
| 56 | https://knowledge.hubspot.com/records/use-cards-on-records | Deal stage tracker card: stage progress, stage editable in place, time in current stage (Professional+) |
| 57 | https://knowledge.hubspot.com/deals/hubspots-default-deal-properties (read in full) | Closed lost reason, Closed won reason, Forecast category (Not forecasted / Pipeline / Best case / Commit / Closed won), Forecast amount, Weighted amount, Date entered/exited stage, Latest and Cumulative time in stage, Time in current stage, Is Stalled After Timestamp |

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

**Stage header.** Stage name in bold. Under it: an optional weighing-scale icon, the stage value, a middle dot and "N deals" (for example "$22,031.25 · 3 deals"). The scale icon appears when the value shown is weighted by probability (in `-03-` "Qualified" and "Demo Scheduled" show the scale; in `-13-` every stage except "Negotiations Started $400 · 1 deal" shows the scale). Hovering the stage name shows a dark tooltip with "Total" value and deal count and a "By currency" breakdown (`-11-`). A "..." appears on the header on hover (`-11-`, next to "Contact Made").

**Deal card.** White card with a light shadow, about 60-90 px tall. Contents top to bottom (`-02-`): optional label colour bar (a short thick coloured line, for example yellow or purple, one per label colour), deal title in bold (wraps to two lines), a grey line with "organization, person" truncated with an ellipsis, then a person/owner avatar icon and the value with currency symbol. On the right, vertically centred, is the activity status icon:

- grey circle with right chevron: next activity is planned in the future;
- green circle with right chevron: activity due today;
- red circle with left chevron: activity overdue;
- yellow warning triangle: no activity scheduled.
Pipedrive's ordering article gives the meanings and priorities: red arrow = overdue activity (very high), green arrow = activity due today (high), yellow warning = no activities added (medium), grey arrow = future activities (low). With the default sort, cards sit in that order within a stage (`-80-`). The yellow triangle opens an empty-state popover (`-07-`).

![Default activity-based order in a stage: red (overdue) first, then green (today), yellow (none), grey (future). Source: Pipedrive help, Pipeline view: how to prioritize deals.](img/pipeline-deals-80-activity-indicator-order.png)

A rotting deal card has a pale red background and a red pill badge with the number of days rotting ("23d", "46d") before the value (`-01-`, `-02-`). A small blue "Reply?" link can appear at the bottom right of a card (`-04-`, card in the last column; meaning not documented in the pages read, **unverified**: email awaiting reply).

Hovering over the organization/person line shows a black tooltip "Linked person: Timothy Shields" (or "Linked organization: …") (`-20-`). Hovering a column shows a "+" at the bottom of the column under the last card (`-20-`) to add a deal into that stage (**unverified** what the + opens; it is presumably the Add deal modal with the stage preset).

Hovering the value shows a dark tooltip "Value: $600" and "⚖ $540 (90%)" (weighted value and deal probability) (`-13-`).

Clicking the activity icon opens a popover listing the next activities with a round checkbox, the type icon and title ("Call"), and the due time in green ("Today at 13:00 · Marian"), with a blue full-width button "+ Schedule an activity" (`-06-`). For a deal with no activity the popover shows an illustration (card with a phone speech bubble), the text "Schedule activities to help you achieve your sales goals" and a "+ Schedule an activity" row (`-07-`).

Clicking the card body opens the deal detail view (by default as a full page; "Pipeline layout settings" let a user choose how deal detail views open, per article 1).

![Card activity icon popover with one planned call, a done checkbox and "+ Schedule an activity". Source: Pipedrive help, Pipeline view.](img/pipeline-deals-06-card-activity-popover.png)

![**Older layout** (three view buttons, no Archive button, total/weighted inline). Popover for a deal with no planned activity: illustration, "Schedule activities to help you achieve your sales goals", "+ Schedule an activity". The header here also shows total value, weighted value and deal count. Source: Pipedrive help, Activities.](img/pipeline-deals-07-card-no-activity-popover.png)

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

![**Older layout** (three view buttons, older left navigation). Quick filter chips with field icon, operator, value and × in the list view. Source: Pipedrive help, Quick filters.](img/pipeline-deals-27-quick-filter-chips.png)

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
- after dropping on Won, Lost or Delete in the help-centre recording, the card disappears from the board and a blue popover with an arrow pointing at the toolbar "..." button says "You can access won, lost and deleted deals through filters." with an × (`-18-`, `-19-`). It points the user to where closed deals can be found; it is not an Undo toast. In the same frame, pale green blocks sit in the "Negotiations Started" column where a fourth card would be (its header says 4 deals but 3 cards are drawn); they are unexplained and are **not** evidence of a celebration animation;
- **August 2026 change.** Pipedrive's product-updates page lists "See closed deals in pipeline and list views": a persistent toggle shows won and lost deals directly in the pipeline and list views, with a filter for recent timeframes. The illustration shows quick-filter chips "Status is Lost or Won" and "Deal closed on is after last year", and closed cards drawn on the board with a pale green background and a green "WON" pill before the value (`-76-`, `-77-`; marketing illustration). The help article (row 1) still describes closed deals as leaving the board. So the after-drop behaviour above is "as of the help-centre text"; whether won/lost cards stay visible when the toggle is on needs a signed-in check;
- dropping on LOST opens the "Mark as Lost" dialog when lost reasons are used (dialog evidenced in `-37-` from the detail page; the board route is per article 14 "mark a deal as lost … you'll see a prompt");
- moving into a stage with required fields opens a "Required Fields" dialog instead of moving (`-31-`).

![Card being dragged: column under pointer highlighted, drop bar with DELETE, LOST, WON, MOVE TO. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-14-drag-in-progress.png)

![Card held over LOST: the zone fills red. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-15-drag-over-lost-zone.png)

![Close-up of the drop bar zones while hovering LOST. Source: GIF frame, cropped.](img/pipeline-deals-16-drop-zones-closeup.png)

![Card held over DELETE: the zone fills grey; the card's original place in "Qualified" is empty. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-21-drag-to-delete.png)

![Dropping on MOVE TO opens "Move/convert" with Save to, Pipeline, Stage bar with hover tooltip, Cancel and Save. Source: Pipedrive help, Pipeline view GIF frame.](img/pipeline-deals-17-move-convert-dialog.png)

![After a drag to WON (help-centre recording): popover anchored to the toolbar "..." button, "You can access won, lost and deleted deals through filters."; the pale green blocks in the last column are unexplained. Source: GIF frame.](img/pipeline-deals-18-after-close-toast.png)

![Close-up of the popover with its × close button. Source: GIF frame, cropped.](img/pipeline-deals-19-toast-closeup.png)

![August 2026 product update (marketing illustration): won deals shown on the board with a green tint and "WON" pill, quick-filter chips "Status is Lost or Won" and "Deal closed on is after last year"; the "Contact Made €0" column is empty. Source: pipedrive.com/en/product-updates.](img/pipeline-deals-76-closed-deals-on-board-aug2026.png)

![Product-updates page, August 2026 Deals entries: "Stage names on progress bars", "See closed deals in pipeline and list views" (MOST REQUESTED), "Admin toggle for AI scoring" (NEW). Source: pipedrive.com/en/product-updates.](img/pipeline-deals-77-product-updates-aug2026-deals.png)

![Hover on a card's subtitle shows "Linked person: …"; hovering a column shows "+" under the last card. Source: GIF frame.](img/pipeline-deals-20-card-hover-tooltip.png)

**Empty and edge states.** No help-centre screenshot of the pipeline board shows an empty stage. An empty stage column (header with "€0" and no cards) appears only in the August 2026 marketing illustration (`-76-`, "Contact Made"); in the forecast view an empty period column keeps its header and totals with no cards (`-95-`, "April" after the drag). Very long titles wrap to two lines and subtitles truncate with an ellipsis (`-01-`, "Animation X partnership", "Standing Strong, G…"). Long stage names truncate with an ellipsis in the header ("Negotiations Start…", `-07-`). A brand-new account empty board and a "no deals match this filter" message were not found in the sources (**unverified**).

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

**Layout** (`-29-`, `-30-`). Modal about 680-900 px wide titled "Add deal" with ×. Two columns: left column with the deal fields, right column headed "PERSON" (and organization fields further down) with fields of the linked person (Phone with type dropdown "Work" and "+ Add phone", Email with "Work" and "+ Add email", Label, Postal address, Instant messenger with "Google" dropdown and "+ Add instant messenger"). Left column fields in order: "Contact person" (person icon, autocomplete, info icon), "Organization" (building icon), "Title", "Value" (number input + currency dropdown "US Dollar (US…") with a blue "Add products" link under it, "Pipeline" dropdown, "Pipeline stage" as a clickable chevron bar (first stage green by default), "Label" ("Add labels" dropdown), "Probability" with "%" suffix (when deal probability is enabled), "Expected close date" (MM/DD/YYYY), custom fields (here "Region" as a segmented single-option control "(None) | AMER | APAC | EMEA"), "Visible to" ("Item owner's visibility group" with grid icon). Footer: an "Import" link with download icon on the left (`-30-`), a counter with an info icon ("88/60,000" in `-30-`, "168/100000" in `-29-`; neither image explains it, most likely the account's item count against its plan limit, **unverified**), "Cancel", green "Save". The "Probabilidad" label in `-29-` is a leftover Spanish localisation in that help figure; the field is "Probability". When an existing contact is chosen, the title is prefilled from the organization name and the person fields on the right are shown greyed with their stored values (`-30-`). A deal can be saved once a contact person or an organization is added. Admins choose which extra fields appear here via Data fields > "Places where shown" (article 27).

![Add deal modal: contact, organization, title, value and currency, Add products, pipeline, stage bar, labels, probability, expected close date, custom field, visible to, person fields on the right, counter, Cancel/Save. Source: Pipedrive help, forecast article.](img/pipeline-deals-29-add-deal-modal.png)

![Add deal modal with an existing contact chosen: prefilled title, greyed person phone/email, "Add products" link, Import link in the footer. Source: Pipedrive help, Products.](img/pipeline-deals-30-add-deal-modal-prefilled.png)

### 2.4b Products on a deal

**Entry.** "+ Products" (or "N products") in the deal Summary (`-86-`), "Add products" under Value in the Add deal modal (`-30-`), or select products in the Products list and click "Attach to deal..." (`-81-`).

**"Add products to deal" window** (`-82-`, `-83-`). Title "Add products to deal" (with the deal name when opened from a deal). Top: "Deal currency" dropdown ("US Dollar (USD)"), "Amounts are" dropdown ("Tax inclusive", "Tax exclusive", "No tax") with a link "Change the default in Settings"; when opened from the products list, also "Deal title", "Contact person", "Organization name". Product rows, each with a drag handle "=", an enabled toggle, product picker ("FE-02 : Ford Explorer 02", code : name), "PRICE", "QUANTITY", discount type dropdown ("%" or amount) and "DISCOUNT", "TAX %", read-only "AMOUNT", a note icon, an expand/collapse chevron and a trash icon. Expanding a row shows "Variation" and "Duration" (billing) dropdowns and a yellow rich-text note with "2000 characters left". Under the rows: "Add product" and "Total products: 2 · Quantity: 7"; "Add discount" link (deal-level discount); a collapsible "Summary" with "Subtotal excluding tax" and "Total with tax" (or just "Total" for No tax); "Cancel" and green "Save". "Expand all" in the header expands all rows.

**Tax and value.** Tax inclusive: the price already contains tax and the deal value includes tax (`-84-`). Tax exclusive: subtotal excludes tax, total adds it (17,000 + 22% = 20,740, `-83-`) and the deal value excludes tax. No tax: one "Total" (`-85-`). Each user sets their own default tax method in Tools and apps > Products; it applies only to new links. A deal's value is calculated from its products once products are linked; to change it, change quantities (article 26). One currency per deal; up to 1,000 products per deal; custom prices typed here apply only to this deal.

![Products list: select products and "Attach to deal...". Source: Pipedrive help, link products to a deal.](img/pipeline-deals-81-products-attach-to-deal.png)

![Add products to deal window: currency, Amounts are, deal/contact/organization, product rows with price, quantity, discount, tax %, amount, expanded row with variation, duration and note, Add product, Add discount, subtotal and total. Source: Pipedrive help (GIF frame).](img/pipeline-deals-82-add-products-to-deal-dialog.png)

![Tax exclusive: Subtotal excluding tax 17,000.00, Total with tax 20,740.00. Source: Pipedrive help.](img/pipeline-deals-83-products-tax-exclusive.png)

![Tax inclusive: subtotal excluding tax 13,934.43, total with tax 17,000.00. Source: Pipedrive help.](img/pipeline-deals-84-products-tax-inclusive.png)

![No tax: a single Total. Source: Pipedrive help.](img/pipeline-deals-85-products-no-tax.png)

!["+ Products" in the deal Summary opens the window. Older Summary layout (gear icon). Source: Pipedrive help.](img/pipeline-deals-86-summary-plus-products.png)

### 2.5 Required fields dialog (stage gate)

When a user moves a deal into a stage that requires fields that are empty, a dialog "Required Fields" opens: "Required fields must be filled in before this deal can be moved into the **Contact Made** stage.", a "DEAL" section with the missing field(s) (here "Region" as a segmented control), "Close" and a disabled green "Save" that enables once filled (`-31-`). The same block applies when creating a deal. How it is configured: a required field is switched on **per field** in Personal preferences > Data fields (toggle "Required"); for lead/deal fields the admin then **unticks the pipelines and stages where it should not be required**; person and organization fields are required everywhere once switched on. Only **global admins with account settings access** can set this, and it needs the **Premium plan or higher**. Imports, bulk edits, API, automations and integrations bypass it.

![Required Fields dialog shown when moving a deal into "Contact Made". Source: Pipedrive help, Required fields.](img/pipeline-deals-31-required-fields-dialog.png)

### 2.6 Deal detail view

**Entry.** Click a card, list row title, hovercard, search result. URL `…/deal/<id>`.

![Full deal detail page: title, owner, follower button, Won/Lost, view switcher, "..."; progress bar with days per stage and stage names; breadcrumb pipeline → stage; left sidebar (Filter fields, Summary, Details, Source); right side composer tabs (Activity, Notes, Call, WhatsApp, Email, Files, Documents, Invoice), Focus and History. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-32-deal-detail-full.png)

**Header** (`-32-`, `-34-`). Large deal title (click to rename, saved on blur). On the right: owner avatar with name and "Owner" caption and a caret (change owner); a "N follower(s)" dropdown button; green "Won" button (in some accounts a split button with a caret, `-34-`); red "Lost" button; a layout/view switcher (grid icon + caret); "..." menu (Duplicate, Archive, Delete, Merge per articles 17, 22, 26).

**Progress bar** (`-34-`). A full-width chevron bar, one segment per stage. Passed and current stages are green, future stages light grey. Each segment shows "N days" (time spent in that stage) and, since August 2026 ("Stage names on progress bars", `-77-`), the stage name ("0 days · Qualified", "16 days · First call", `-32-`). Clicking a segment moves the deal to that stage (**unverified** from text; the bar is the stage picker in the Add deal modal and Move popover). The bar stops updating once the deal is won. For a lost deal the filled segments turn red/salmon and the header shows a red "LOST" pill and a "Reopen" button instead of Won/Lost (`-38-`).

![Progress bar with days per stage; Won split button; follower count. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-34-progress-bar.png)

![**Older layout** (2023 detail page with a "Sidebar" header). Lost deal: progress bar in red, "LOST" pill, "Reopen" button; the lost comment is pinned as a note in Focus. Source: Pipedrive help, Lost reasons.](img/pipeline-deals-38-lost-deal-reopen.png)

**Breadcrumb under the bar.** "Pipeline name → Stage" in blue (`-32-`). Clicking it opens a popover with a pipeline dropdown, a "Pipeline stage" chevron bar, "Cancel" and green "Save" to move the deal to another pipeline/stage (`-36-`).

![Clicking the pipeline → stage breadcrumb opens a popover to move the deal. Source: Pipedrive help, move deal to another pipeline.](img/pipeline-deals-36-change-pipeline-stage-popover.png)

**Left sidebar** (about 330 px). A "Filter fields" search box (`-32-`). Collapsible sections with a chevron, each with a "..." and often a pencil and a "show only filled fields" funnel icon in the header (`-32-` "Details"). Sections seen: Summary, Details, Source (with "BETA" tag in `-35-`), Person, Organization, Products, Overview, Participants, Smart BCC, Projects, Invoices, Lead history (`-41-`).

- **Summary** (`-32-`; score pill only in `-33-`, `-40-`): score pill ("22 Score" with info icon, when Scores is on), label pills (for example "TOP CLIENT" yellow), value with "+ Products" (or "4 products" link) and revenue metrics "ACV / ARR / MRR" if recurring products exist, "+ Participants", linked person and organization (blue links), "Add deal to sequence", expected close date (flag icon), probability (scale icon) and "Add labels". Empty values show as blue prompts: "Set deal probability", "Set expected close date", "NO LABEL" (`-37-`). The Summary "..." menu has "Customize Summary" and "Manage sidebar sections" (`-40-`).
- **Important fields flag:** when important fields are missing for the current pipeline/stage a section "Please fill" appears with a yellow left border, listing the empty fields with yellow dots (`-39-`).
- **Hover cards:** hovering the owner shows name, email and team (`-45-`); hovering a person shows their avatar, name link, email and organization (article 3).

**Deal score and AI.** The score pill ("22 Score", `-33-`, `-40-`) comes from the Scores feature (Premium+): deal admins open Pulse > Scores, click "+ Score", name it, pick target item "Deals" and a pipeline (one active score per pipeline), add criteria groups ("Highly positive" +25, "Slightly positive" +10, "Negative" −10) built like filters, and test them in a "Preview" with a 0-100 gauge listing each criterion's points, "Total point value" and "Normalized value" (`-87-`, `-88-`). On the deal the score is read-only and hovering it explains the factors (text). In August 2026 Pipedrive added an admin toggle to show or hide AI scoring on the deal detail view account-wide (`-77-`). In September 2026 Pipedrive Nova (AI meeting intelligence) records and transcribes meetings and drafts "ready-to-approve" CRM updates inside deals; the illustration shows "Review 2 captured updates" (add new person, deal value $1500 → $2000) and "Update Pipedrive" (`-78-`, marketing illustration).

**Participants.** Besides "+ Participants" in the Summary, product updates added: suggested participants shown before typing when linking a person; adding email recipients as participants from the composer; a quick action in deal history to add recipients of past emails who are not yet participants; suggested participants in the activity person field (February 2026, `-79-` marketing illustration of "SUGGESTED PARTICIPANTS" in the email To field); linked participants added automatically as recipients when composing from a deal (August 2026, text only).

![Score preview: gauge 86 on a 0-100 scale, criteria with points, total and normalized value. Source: Pipedrive help, Scores.](img/pipeline-deals-87-score-preview.png)

![Score details: name, description, target item Deals, target pipeline, one active score per pipeline. Source: Pipedrive help, Scores.](img/pipeline-deals-88-score-details.png)

![Nova (Sept 2026, marketing illustration): meeting transcript and "Review 2 captured updates" with "Update Pipedrive". Source: pipedrive.com/en/product-updates.](img/pipeline-deals-78-nova-captured-deal-updates.png)

![Suggested participants in the deal email composer (Feb 2026, marketing illustration). Source: pipedrive.com/en/product-updates.](img/pipeline-deals-79-suggested-participants.png)

![Summary "..." menu: "Customize Summary", "Manage sidebar sections". Source: Pipedrive help, Deal detail view.](img/pipeline-deals-40-summary-more-menu.png)

![**Older layout** (2023). Important fields missing: "Please fill" section with yellow markers for Label and Region. Source: Pipedrive help, Important fields.](img/pipeline-deals-39-important-fields-please-fill.png)

![Manage sidebar sections: toggles and drag handles for Person, Lead history, Details, Source, Organization, Products, Overview, Participants, Smart BCC, Projects, Invoices; "Done". Source: Pipedrive help, Detail view sidebar (GIF frame).](img/pipeline-deals-41-manage-sidebar-sections.png)

![Customize Summary pane "Reorder and group lead/deal fields": notice "These settings apply to all users", ordered field list with drag handles, "+ Field group", Details "EMPTY" drop area, Cancel/Save. Source: Pipedrive help, Deal detail view (GIF frame).](img/pipeline-deals-42-customize-summary-fields.png)

![Owner hover card: name, email, team. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-45-owner-hover-card.png)

![Followers dropdown: list of followers, "+ Add a follower", "Start following". Source: Pipedrive help, Deal detail view.](img/pipeline-deals-46-followers-menu.png)

**Labels picker** (`-43-`): a "Search for labels" box, coloured label pills (COLD LEAD blue, WEB FORM yellow, HOT LEAD red, PROSPECTING green, NEWSLETTER purple); hovering a row shows a drag handle, a pencil (edit name and colour, trash to delete) and a tick; "+ Add new label" at the bottom. Up to 100 labels per deal.

![Label picker with search, coloured labels, hover edit pencil and "+ Add new label". Source: Pipedrive help, Deal labels.](img/pipeline-deals-43-labels-picker.png)

**Deal probability input** (`-44-`): clicking "Set deal probability" shows an inline number field with "%"; entering 125 shows red error "Input must be an integer between 0 and 100" with "Cancel" and "Save".

![Inline probability edit with the validation error for 125. Source: Pipedrive help, deal probability.](img/pipeline-deals-44-deal-probability-error.png)

**Right side: composer tabs** (`-32-`). A card with tabs: "Activity", "Notes", "Call", "WhatsApp", "Email", "Files", "Documents", "Invoice" (plus "Meeting scheduler" or "Propose times" in some accounts, `-35-`, `-37-`). The Activity tab shows "Click here to add an activity..."; the Notes tab shows "Take a note, @name..." and a counter "0/100 notes" (`-33-`).

**Focus** (`-35-`). Header "Focus" with a chevron (collapsible) and an "Expand all items" toggle on the right. Lists open activities (round checkbox, title, "Tomorrow at 1:00 PM · Lissy", linked person and organization, "..." menu), email drafts (per article 3, not seen in a screenshot) and pinned notes (yellow background, author and time, "Add a comment", unpin icon, "..."). Empty state: "No focus items yet" (`-37-`, older 2023 layout).

![Focus section with a pinned yellow note ("Client visit checklist") and a planned call; Expand all items toggle. Source: Pipedrive help, Deal detail view.](img/pipeline-deals-35-focus-pinned-note.png)

**History** (`-33-`). Header "History" with chevron; filter tabs "All", "Notes (0)", "Activities (0)", "Emails", "Files", "Documents", "Invoices", "Engagement", "Changelog" (and "WhatsApp" when connected, `-32-`). A vertical timeline: done activities with a green tick, stage changes as plain rows "Stage: First call → Negotiations Started", "June 10 9:09 AM · Marian (Web App)", field changes "Expected close date: empty → 05/03/2026", grouped changes with a "2 CHANGES" pill and "Show all" toggle, new values in green ("Value: 30000 → 51100"). Automated changes name the automation as a link ("Marian (Automation - Send email after first call ↗)", `-32-`).

![History with filter tabs and the changelog entries (stage change, expected close date, value with "2 CHANGES · Show all"). Source: Pipedrive help, Deal detail view.](img/pipeline-deals-33-deal-detail-history-changelog.png)

**Mark as Lost dialog** (`-37-`). Clicking "Lost" opens a modal "Mark as Lost" with ×: "Lost reason" dropdown "Select a reason" (or a free text box when freeform reasons are used), "Comments (optional)" text area, helper text "Manage lost reasons on Company settings" (link), "Cancel" and red "Mark as lost". The reason shows in the Details section; the comment is saved as a note.

![**Older layout** (2023 detail page with BETA banner behind the dialog). Mark as Lost dialog with reason dropdown, optional comments, settings link, Cancel and Mark as lost. Source: Pipedrive help, Lost reasons.](img/pipeline-deals-37-mark-as-lost-dialog.png)

**Schedule an activity window** (`-47-`), opened from card popover, Activity tab, or Focus. Left: title field ("Work call"), a row of activity type icon buttons (call, meeting, drive, deadline/timer, flag, email, lunch, task and custom types), date and start time with ×, "–" end time with a dropdown that shows durations ("8:00 AM (30 min)", "8:30 AM (1 h)"…), end date; "Add guests, location, video call, description" links; "Busy/Free" dropdown with info icon; a yellow note area ("Notes are visible within Pipedrive, but not to event guests"); owner ("Steven (You)"); links "Deal, Lead or Project", "People", "Organization". Right: a day calendar for the chosen date with ‹ › arrows and existing events, the new activity drawn in blue, a red now-line ("7:59 AM"). Footer: "Mark as done" checkbox, "Cancel", green "Save". After marking an activity done, a follow-up activity prompt appears (article 24).

![Schedule an activity: type icons, date/time with duration list, Busy, notes, owner, links; day calendar on the right; Mark as done, Cancel, Save. Source: Pipedrive help, Activities (GIF frame).](img/pipeline-deals-47-schedule-activity-dialog.png)

**Other actions** (articles 22, 26, 28): "..." > Duplicate (opens the copy, title gets "copy"; copies linked contacts, products, labels, value, probability, pipeline/stage; does not copy activities, emails, notes, files), "..." > Delete (deleted deal shows a "Restore" button for 30 days), "..." > Merge (search other deal, choose which values win, Preview, Merge), "..." > Archive / "Unarchive".

### 2.7 Forecast view

**Entry.** Third view button (dollar with circular arrow). Professional plan and above.

**Layout** (`-48-`, `-49-`). Toolbar: view switcher, "+ Deal"; on the right "«  ‹  Today  ›  »" navigation, "All pipelines" dropdown, owner filter ("Everyone"), gear menu. Body: date columns (months by default; four columns). Column header: period name on the left; on the right three stacked figures: open value (with scale icon if weighted), "+$0" won value in green, and the combined total under a thin line; hovering the header shows a tooltip such as "$3,750 is the potential value for this period combining the value of won and open deals." When the period is weighted the header reads "15% of $3,750". Cards are the same as pipeline cards plus a green bar along the bottom whose length shows how far the deal has progressed through its pipeline (`-48-`, `-50-`). Hovering the subtitle shows "Linked organization: …" and "Linked person: …" (`-50-`). Dragging a card to another column changes its expected close date. Deals are ordered by stage (furthest first) then last update.

**Gear menu** (`-49-`): "SHOW BY" (Deal created, Expected close date with help icon (ticked), Latest web visit, and any custom date field), "ARRANGE BY" (Won deals first, Open deals first), "CHANGE INTERVAL" (Week, Month, Quarter), "NUMBER OF COLUMNS" (3, 4, 5 columns), "GUIDES" ("Start forecasting" with play icon).

![**Older layout** (three view buttons). Forecast view with month columns, stacked open/won/total header figures, tooltip explaining the potential value, and green progress bars on cards. Source: Pipedrive help, forecast view.](img/pipeline-deals-48-forecast-view.png)

![**Older layout** (three view buttons). Forecast gear menu: Show by, Arrange by, Change interval, Number of columns, Guides. Source: Pipedrive help, forecast view.](img/pipeline-deals-49-forecast-settings-menu.png)

![**Older layout.** Forecast card hover tooltip with linked organization and person. Source: Pipedrive help, forecast view GIF frame.](img/pipeline-deals-50-forecast-card-tooltip.png)

![**Older layout.** Two frames of the forecast drag recording: left, "2K Games deal" lifted from April (column darkened); right, the deal now sits in June and April is empty. Source: Pipedrive help, forecast view GIF frames side by side.](img/pipeline-deals-95-forecast-drag-before-after.png)

### 2.8 Deals list view

**Entry.** Second view button. Same filters as the pipeline view (filters are shared), plus a pipeline condition to match the board.

**Layout and controls** (`-51-` to `-53-`). Header: total, weighted total and count ("$13,910 · ⚖ $10,587.50 · 16 deals"), Filter (owner) dropdown, "...". A spreadsheet-like table with checkbox column, sortable headers (sorted column header shaded with an arrow), gear icon at the right end of the header to choose columns (for example Lost reason, Label, Probability). Hovering a title shows a pencil for inline edit and a hovercard with title, value, person, organization, expected close date, a mini progress bar and "Pipeline → Stage" (`-51-`). Won rows render in green text, lost rows in red text (`-51-`, "Romo & Burkley…" green, "ABC Company" red). Each column header shows a funnel icon on hover; clicking it opens a quick-filter popover for that column ("Value is" with a value field and a "+" button) (`-53-`). In August 2026 the list view gained the same won/lost toggle as the board (row 54). Selecting rows turns the toolbar into bulk actions: "Send group email", "Schedule activities (4)", "Add to sequences (4)" with BETA tag, "Convert to leads", "Archive", trash, "..."; a right "Bulk edit" panel lists every editable field with "Keep current value" dropdowns (`-52-`); "Edit current value" then "Edit N deals" confirms; admins see a run/skip automations warning. A Refresh button reloads data. The Archive view lists archived deals with an "Archive status" column (`-54-`).

![**Older layout** (three view buttons). List view hovercard for a deal: title, value, person, organization, close date, progress bar, pipeline → stage. Won rows in green, lost in red. Source: Pipedrive help, List view.](img/pipeline-deals-51-list-view-deal-hovercard.png)

![Bulk selection toolbar and the Bulk edit side panel with "Keep current value". Source: Pipedrive help, bulk editing.](img/pipeline-deals-52-list-view-bulk-edit.png)

![Column header funnel filter in the list: popover "Value is" 1000 with "+". Source: Pipedrive help, Quick filters.](img/pipeline-deals-53-list-view-column-filter.png)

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
- **Lane header and card** (`-66-`): lane name in a coloured pill ("Qualified To Buy"), an icon with the count; card with the deal name as a link, amount, dates, owner; a row of icons at the bottom of the card; a full-width "+ Deal" button at the bottom of the lane to create a deal in that stage. The KB documents only two card quick actions, **create task and create note** (bottom left, "Show quick actions" setting), plus an activity area (bottom right, "Show activity") whose hover popover shows previous/upcoming activity and icons to create other activities; the four-icon row in `-66-` comes from one account and is not documented.
- **Create Deal panel** (`-67-`): right-hand panel "Create Deal": Deal name *, Pipeline * (prefilled), Deal stage * (prefilled from the lane), Amount, Close date, Deal owner, Deal type, Priority, "Associate Deal with" section; buttons "Create", "Create and add another", "Cancel".
- **Card contents settings** (`-68-`): "+ Add" and a draggable list (Open since, Create Date, Close Date, Amount, Deal owner, Associations with Companies/Contacts, Deal Tags, Quotes), up to 15 items. **Card contents is BETA** (only for accounts in the "CRM Views: Auto-Save & Collaborative Sharing" beta). Card settings toggles (generally available): "Show properties as", "Show empty properties", "Combine associations", "Show quick actions", "Show activity". Board settings: "Board group" (pipeline stage or any enumeration property), a "No [property name] lane" switch, choosing and ordering the value lanes; **lane summaries (BETA)** with up to 3 metrics, a summary location and "Abbreviate currency" ($2K) (source 42, text).
- **Board interactions** (source 43, text): hover a property on a card and click the pencil to edit it inline; Cmd/Ctrl+click to multi-select cards, "Select all N", "Edit" (dialog: "Property to update", new value, for multi-select "Append to current value(s)" or "Replace current values", "Update"; moving to another pipeline needs Starter or above) and "Delete" (type the number of records to confirm); "Sort by" a property or "Manual" (drag cards vertically; mirrored for others on the same view); lane "⋮" menu to rename stage or edit colour; lane collapse icon.
- **Pipeline rules** (`-69-`): when restricting skipping stages or moving backwards, the stage picker on the record greys out stages with "This choice isn't allowed because of pipeline rules". Other rules: limit which stages new deals can be created in, limit who can edit deals in certain stages, approvals (Sales Hub Enterprise). Moving straight to a Closed / Closed lost stage is always allowed. Super Admins, users with Edit property settings, workflows and the API bypass every rule except approvals; with rules on, the pipeline/stage cannot be bulk edited (source 44, text).
- **Conditional stage properties** (`-70-`): per stage, choose properties that appear (and can be "Required") when a deal is created in or moved to that stage; editor with controlling property ("Pipeline Stage is any of …"), dependent properties list with Required checkbox and preview.
- **Record page** (source 46): left sidebar (name, key properties, Actions: Follow, View property history, Merge, Clone, Delete), middle tabs (About, Activities, …), right sidebar (associations, attachments). The activity timeline shows "Deal Activity: … moved Fine Wines - New Deal to Closed Lost. View details" (`-72-`).
- **Deal probability** auto-updates from the stage on move until it is edited manually (source 49).
- **Deal stage tracker card** (`-94-`): a card in the record's middle column titled "Deal stage tracker" with a settings icon; "Deal stage: Fourth stage ▾" (click to change the stage in place), a pill with the time in the current stage ("For A Few Seconds"), a segmented bar with ticks on passed stages and an outline on the current one, and editable properties (Close date, Amount). Time-in-stage values need Professional or Enterprise (source 56).
- **Won/lost reasons and time in stage (properties).** Default deal properties include "Closed lost reason" and "Closed won reason", "Date entered current stage", "Date entered/exited [stage]", "Latest time in [stage]", "Cumulative time in [stage]", "Time in current stage" and "Is Stalled After Timestamp" (time in stage 20% longer than the owner's won average). Making Closed lost reason required when moving to Closed lost is done with conditional stage properties (`-70-` shows the editor). No screenshot of the reason prompt was found (source 57, text).
- **Forecast tool** (Sales > Forecast; Sales or Service seat, Professional+ for submissions). Tabs "Deal stage" and "Forecast category", pipeline and close-date filters, a team table (Goal, Closed won, Gap, Forecast submission, Goal attainment, Weighted pipeline, Coverage). "Submit" opens a right panel: pipeline, forecast period, "Forecast amount", "Note", Submit/History tabs, "Submit forecast" (`-89-`). Forecast categories (Not forecasted, Pipeline, Best case, Commit, Closed won, plus custom options) are mapped to deal stages, with "Automate forecast categories" updating the category when a deal changes stage (`-90-`, `-91-`); the category table's columns are chosen and ordered in "Edit forecast category table" (`-92-`). Reps can submit from the phone ("Forecast submission", pipeline, period, amount, note, submission history, `-93-`). Deal properties "Forecast category", "Forecast amount" (amount × forecast probability) and "Weighted amount" (amount × deal probability) feed it (sources 55, 57).

![HubSpot board lane and card with "+ Deal" at the lane bottom. Source: HubSpot KB, create records.](img/pipeline-deals-66-hubspot-board-card.png)

![HubSpot "Create Deal" panel with pipeline and stage prefilled. Source: HubSpot KB, create records.](img/pipeline-deals-67-hubspot-create-deal-panel.png)

![HubSpot "Card contents" list with Add, drag handles and remove ×. Source: HubSpot KB, board view.](img/pipeline-deals-68-hubspot-card-contents.png)

![HubSpot stage picker on a record with stages blocked by pipeline rules. Source: HubSpot KB, pipeline rules.](img/pipeline-deals-69-hubspot-pipeline-rules-stage-picker.png)

![HubSpot conditional stage properties editor. Source: HubSpot KB, pipelines.](img/pipeline-deals-70-hubspot-conditional-stage-properties.png)

![HubSpot view-type selector with pipeline name and board/table icons. Source: HubSpot KB, board view.](img/pipeline-deals-71-hubspot-view-type-selector.png)

![HubSpot record activity timeline including a deal stage change entry. Source: HubSpot KB, record page layout.](img/pipeline-deals-72-hubspot-activity-timeline.png)

![HubSpot Deal stage tracker card with time in current stage and editable stage. Source: HubSpot KB, use cards on records.](img/pipeline-deals-94-hubspot-deal-stage-tracker.png)

![HubSpot forecast tool with Deal stage / Forecast category tabs, team table and the Submit panel. Source: HubSpot KB, use the forecast tool (GIF frame).](img/pipeline-deals-89-hubspot-forecast-submit.png)

![HubSpot "Map forecast categories to deal stages" with "Automate forecast categories". Source: HubSpot KB, set up the forecast tool (GIF frame).](img/pipeline-deals-90-hubspot-forecast-categories-map.png)

![HubSpot Forecast category property options: Not forecasted, Pipeline, Best case, Commit, Closed won, plus a new custom option. Source: HubSpot KB, set up the forecast tool (GIF frame).](img/pipeline-deals-91-hubspot-forecast-category-options.png)

![HubSpot "Edit forecast category table": columns and column order. Source: HubSpot KB.](img/pipeline-deals-92-hubspot-forecast-category-table.png)

![HubSpot phone "Forecast submission", older phone UI dated September 2022. Source: HubSpot KB.](img/pipeline-deals-93-hubspot-forecast-submission-phone.png)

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

Bottom tab bar: Home, Contacts, Deals, Tasks, with Search as a separate round button to the right of the bar and a hamburger menu at top left (`-74-`). Deals: Menu > Deals; saved view tabs and "Add views"; "Sorted by" with direction; filter chips (Deal owner, Create date, Last activity date, Close date) and "Reset"; "Pipeline" picker top right; list icon or board icon; in board view the user swipes between stages; card layout mirrors desktop (source 47). On a deal record, tapping the stage under the name opens the stage list to move it. Record tabs, shown here on a **contact** record (no deal record screenshot was found): Activity, Associations, About, Attachments (`-75-`). "+ Deal" on the Deals index creates a deal in a slide-up panel; records cannot be edited or deleted offline (source 47, text).

![HubSpot phone list view, shown for **Tickets** (the KB has no Deals phone screenshot; Deals use the same index controls): Pipeline picker, view tabs, owner/date filter chips, Reset, sort. Its bottom bar (Home, Contacts, Tasks, Dashboards, Search) differs from -74-. Source: HubSpot KB, mobile app.](img/pipeline-deals-73-hubspot-phone-list.png)

![HubSpot iPhone home with bottom tabs Home, Contacts, Deals, Tasks and a separate round Search button. Source: App Store listing.](img/pipeline-deals-74-hubspot-phone-home.png)

![HubSpot iPhone **contact** record page with action buttons and Activity/Associations/About/Attachments tabs. Source: App Store listing.](img/pipeline-deals-75-hubspot-phone-record.png)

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
| Required data | Required fields: per field, with pipeline/stage exceptions unticked, set by global admins, Premium+; block create and stage move. Important fields (Advanced+) flag missing data per pipeline/stage | Conditional stage properties with Required; pipeline rules (no skip, no backwards, stage edit access, create stages, approvals) |
| Labels/tags | Deal labels with colours, up to 100 per deal | Deal tags (colour-coded, can be criteria-based) |
| Won/lost reasons | Lost reasons: freeform or predefined list (up to 100), comment saved as note | Closed lost reason and Closed won reason properties; required via conditional stage properties |
| Forecasting | Forecast view (date columns, weighted) | Forecast tool with categories, submissions, goals |
| Time in stage | Days per stage on the progress bar | Time-in-stage properties and stage tracker card |
| AI | Scores (rule-based), AI scoring toggle, Nova updates | (not researched) |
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
- [ ] **PIP-007** In an older layout, the toolbar shows "total · ⚖ weighted · N deals" inline (current layout: count plus "i"). Evidence: img/pipeline-deals-07-card-no-activity-popover.png (older layout), img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-008** The pipeline selector button shows a kanban icon, the pipeline name (truncated with an ellipsis if long) and a caret. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-009** A pencil button sits next to the pipeline selector; it opens the pipeline editor. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png, img/pipeline-deals-22-edit-pipeline-rotting.png
- [ ] **PIP-010** A "Filter" button with caret sits right of the pencil; once an owner is chosen its label shows that owner ("Lissy"). Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-011** A "..." overflow button sits at the far right of the toolbar. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-012** A "Pin filters" control and an "Add condition" control sit under the toolbar. Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-013** "Sort by: Next activity" link with caret and a separate direction arrow sit at the right under the toolbar. Evidence: img/pipeline-deals-09-sort-by-menu.png

### 6.2 Pipeline selector menu

- [ ] **PIP-014** The selector menu lists every visible pipeline with a tick on the current one. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-015** Hovering a pipeline in the menu highlights it and shows a pencil to edit that pipeline. Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png
- [ ] **PIP-016** The menu marks a different pipeline as current once it is chosen (tick moves; button label changes). Evidence: img/pipeline-deals-04-pipeline-switcher-menu.png, img/pipeline-deals-10-pipeline-layout-settings-item.png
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
- [ ] **PIP-030** An empty stage keeps its header (name and zero value) and an empty column. Evidence: img/pipeline-deals-76-closed-deals-on-board-aug2026.png (marketing illustration, "Contact Made €0")
- [ ] **PIP-031** Hovering a column shows a "+" under its last card. Evidence: img/pipeline-deals-20-card-hover-tooltip.png
- [ ] **PIP-032** A stage header count and value drop after a card leaves it ("Qualified" 4 deals $1,952.32 → 3 deals $1,352.32). Evidence: img/pipeline-deals-17-move-convert-dialog.png, img/pipeline-deals-18-after-close-toast.png
- [ ] **PIP-033** The board scrolls vertically when a column has more cards than fit. Evidence: img/pipeline-deals-11-stage-total-hover.png

### 6.4 Deal card

- [ ] **PIP-034** A card shows the deal title in bold, wrapping to two lines when long. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-035** A card shows "organization, person" on one grey line, truncated with an ellipsis. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-036** A card shows an owner/person avatar icon and the value with its currency symbol. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-037** A deal with a label shows a short coloured bar above the title in the label's colour. Evidence: img/pipeline-deals-02-card-anatomy-closeup.png
- [ ] **PIP-038** Different values in different currencies show their own symbols on cards (€, $). Evidence: img/pipeline-deals-01-board-overview-rotting.png
- [ ] **PIP-039** A deal with an overdue activity shows a red circle with a left chevron, and sits at the top of the stage. Evidence: img/pipeline-deals-80-activity-indicator-order.png
- [ ] **PIP-040** A deal with an activity due today shows a green circle with a right chevron. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-041** A deal with only future activities shows a grey circle with a right chevron and sits lowest. Evidence: img/pipeline-deals-80-activity-indicator-order.png
- [ ] **PIP-042** A deal with no activity shows a yellow warning triangle, below overdue/today deals and above future ones. Evidence: img/pipeline-deals-80-activity-indicator-order.png, img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-043** Clicking the activity icon opens a popover listing planned activities with a done checkbox, type icon, title and due time. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-044** The popover has a "+ Schedule an activity" button that opens the Schedule an activity window. Evidence: img/pipeline-deals-06-card-activity-popover.png
- [ ] **PIP-045** Clicking the warning triangle opens an empty state "Schedule activities to help you achieve your sales goals" with an illustration and "+ Schedule an activity". Evidence: img/pipeline-deals-07-card-no-activity-popover.png
- [ ] **PIP-046** Hovering the card subtitle shows "Linked person: …" / "Linked organization: …". Evidence: img/pipeline-deals-20-card-hover-tooltip.png
- [ ] **PIP-047** Hovering the card value shows "Value" and the weighted value with probability %. Evidence: img/pipeline-deals-13-card-value-weighted-hover.png
- [ ] **PIP-048** Clicking a card opens the deal detail view. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-049** The default sort within a stage is "Next activity" (marked "(default)"): overdue, then today, then no activity, then future. Evidence: img/pipeline-deals-09-sort-by-menu.png, img/pipeline-deals-80-activity-indicator-order.png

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
- [ ] **PIP-064** Quick filter conditions show as chips "Field is Value ×". Evidence: img/pipeline-deals-27-quick-filter-chips.png (older layout)
- [ ] **PIP-065** Clicking × on a chip removes that condition and the board updates. Evidence: img/pipeline-deals-27-quick-filter-chips.png (older layout)
- [ ] **PIP-066** After the first chip, a funnel icon adds more conditions. Evidence: img/pipeline-deals-27-quick-filter-chips.png (older layout)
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
- [ ] **PIP-077** (As of help-centre text and recording; recheck against the Aug 2026 toggle.) After a drop on WON, LOST or DELETE, the card leaves the board. Evidence: img/pipeline-deals-18-after-close-toast.png, img/pipeline-deals-21-drag-to-delete.png
- [ ] **PIP-078** (As of help-centre recording.) After closing a deal by drag, a popover anchored to the toolbar "..." button says "You can access won, lost and deleted deals through filters." Evidence: img/pipeline-deals-19-toast-closeup.png, img/pipeline-deals-18-after-close-toast.png
- [ ] **PIP-079** The popover has an × to dismiss it. Evidence: img/pipeline-deals-19-toast-closeup.png
- [ ] **PIP-080** (Aug 2026) Won and lost deals can be shown in the pipeline view (the release note calls it a persistent toggle; the illustration shows only quick-filter chips, so the toggle control itself is text-only); closed cards have a pale green tint and a "WON" pill before the value, and a timeframe filter ("Deal closed on is after last year") narrows them. Evidence: img/pipeline-deals-76-closed-deals-on-board-aug2026.png (marketing illustration), img/pipeline-deals-77-product-updates-aug2026-deals.png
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
- [ ] **PIP-114** Footer shows a counter ("88/60,000"; meaning unverified) with info icon, "Cancel" and "Save". Evidence: img/pipeline-deals-30-add-deal-modal-prefilled.png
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
- [ ] **PIP-125** A lost deal shows a red "LOST" pill, a "Reopen" button, and red progress segments. Evidence: img/pipeline-deals-38-lost-deal-reopen.png (older layout)
- [ ] **PIP-126** The owner hover card shows name, email and team. Evidence: img/pipeline-deals-45-owner-hover-card.png

### 6.12 Deal detail: lost flow

- [ ] **PIP-127** "Lost" opens a "Mark as Lost" modal. Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout)
- [ ] **PIP-128** The modal has "Lost reason" with "Select a reason". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout)
- [ ] **PIP-129** The modal has "Comments (optional)". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout)
- [ ] **PIP-130** The modal links "Manage lost reasons on Company settings". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout)
- [ ] **PIP-131** The modal has "Cancel" and a red "Mark as lost". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout)
- [ ] **PIP-132** The lost comment appears as a note in Focus after marking lost. Evidence: img/pipeline-deals-38-lost-deal-reopen.png (older layout)

### 6.13 Deal detail: sidebar

- [ ] **PIP-133** A "Filter fields" search box at the top of the sidebar filters fields by name. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-134** Sections are collapsible with a chevron. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-135** Summary shows labels, value with "+ Products", person, organization, "Add deal to sequence"; when Scores is on, a score pill with info icon. Evidence: img/pipeline-deals-32-deal-detail-full.png, img/pipeline-deals-40-summary-more-menu.png
- [ ] **PIP-136** Summary shows expected close date (flag icon), probability (scale icon) and "Add labels". Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-137** Summary shows "N products" and ACV/ARR/MRR when recurring products exist. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-138** Empty summary values show as prompts ("Set deal probability", "Set expected close date" in the older layout; "Add labels" in the current one). Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older layout), img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-139** "+ Participants" appears in the summary. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-140** Summary "..." menu has "Customize Summary" and "Manage sidebar sections". Evidence: img/pipeline-deals-40-summary-more-menu.png
- [ ] **PIP-141** Manage sidebar sections lists sections with on/off toggles and drag handles and a "Done" button. Evidence: img/pipeline-deals-41-manage-sidebar-sections.png
- [ ] **PIP-142** Customize Summary pane says "These settings apply to all users" and lets fields be dragged into order or into Details, with "+ Field group". Evidence: img/pipeline-deals-42-customize-summary-fields.png
- [ ] **PIP-143** Details section header has a filled-fields filter icon, a pencil (bulk edit) and "...". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-144** Empty field values show as "-". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-145** When important fields are missing a "Please fill" section with yellow markers lists them. Evidence: img/pipeline-deals-39-important-fields-please-fill.png (older layout)
- [ ] **PIP-146** The label picker has search, coloured labels, hover pencil, and "+ Add new label". Evidence: img/pipeline-deals-43-labels-picker.png
- [ ] **PIP-147** Entering a probability above 100 shows "Input must be an integer between 0 and 100" and blocks save. Evidence: img/pipeline-deals-44-deal-probability-error.png

### 6.14 Deal detail: composer, Focus, History

- [ ] **PIP-148** The composer has tabs Activity, Notes, Call, Email, Files, Documents, Invoice (and WhatsApp when connected). Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-149** The Activity tab shows "Click here to add an activity...". Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-150** The Notes tab shows "Take a note, @name..." and a notes counter. Evidence: img/pipeline-deals-33-deal-detail-history-changelog.png
- [ ] **PIP-151** "Focus" lists open activities with a done circle, due date, owner, person and organization, and a "..." menu. Evidence: img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-152** Pinned notes appear in Focus with a yellow background, "Add a comment" and an unpin icon. Evidence: img/pipeline-deals-35-focus-pinned-note.png
- [ ] **PIP-153** Focus has an "Expand all items" toggle and collapses via its chevron. Evidence: img/pipeline-deals-35-focus-pinned-note.png
- [ ] **PIP-154** With nothing open Focus shows "No focus items yet". Evidence: img/pipeline-deals-37-mark-as-lost-dialog.png (older 2023 layout)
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

- [ ] **PIP-170** The forecast view shows date columns (months by default). Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-171** The toolbar has «, ‹, Today, ›, » navigation. Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-172** The toolbar has "All pipelines" and owner ("Everyone") dropdowns. Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-173** Each column header shows open value, "+won" value in green, and the combined total. Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-174** Hovering a header figure explains it ("…potential value for this period combining the value of won and open deals."). Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-175** Weighted periods show "N% of $X". Evidence: img/pipeline-deals-48-forecast-view.png (older layout)
- [ ] **PIP-176** Forecast cards have a green bar at the bottom whose length shows pipeline progress. Evidence: img/pipeline-deals-50-forecast-card-tooltip.png (older layout)
- [ ] **PIP-177** The gear menu has Show by: Deal created, Expected close date, Latest web visit. Evidence: img/pipeline-deals-49-forecast-settings-menu.png (older layout)
- [ ] **PIP-178** The gear menu has Arrange by: Won deals first, Open deals first. Evidence: img/pipeline-deals-49-forecast-settings-menu.png (older layout)
- [ ] **PIP-179** The gear menu has Change interval: Week, Month, Quarter. Evidence: img/pipeline-deals-49-forecast-settings-menu.png (older layout)
- [ ] **PIP-180** The gear menu has Number of columns: 3, 4, 5. Evidence: img/pipeline-deals-49-forecast-settings-menu.png (older layout)
- [ ] **PIP-181** Dragging a forecast card to another column moves it there (changing its expected close date); the source column is left empty. Evidence: img/pipeline-deals-95-forecast-drag-before-after.png

### 6.17 List view, archive, restore

- [ ] **PIP-182** The list header shows total, weighted total and count. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png (older layout)
- [ ] **PIP-183** Hovering a deal title shows a hovercard with value, person, organization, close date, progress bar and pipeline → stage. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png (older layout)
- [ ] **PIP-184** Hovering a cell shows a pencil for inline edit. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png (older layout)
- [ ] **PIP-185** Won deals show in green text and lost in red in the list. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png (older layout)
- [ ] **PIP-186** A gear at the end of the header row chooses columns. Evidence: img/pipeline-deals-51-list-view-deal-hovercard.png (older layout)
- [ ] **PIP-187** Selecting rows shows "Send group email", "Schedule activities (n)", "Add to sequences (n)", "Convert to leads", "Archive", delete and "...". Evidence: img/pipeline-deals-52-list-view-bulk-edit.png
- [ ] **PIP-188** A "Bulk edit" side panel shows fields with "Keep current value". Evidence: img/pipeline-deals-52-list-view-bulk-edit.png
- [ ] **PIP-189** Hovering a list column header shows a funnel icon; clicking it opens a quick filter for that column ("Value is" + value + "+"). Evidence: img/pipeline-deals-53-list-view-column-filter.png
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

- [ ] **PIP-211** HubSpot: Each lane has a "+ Deal" button at its bottom that creates a deal in that stage. Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-212** HubSpot: Lane names can be shown in a coloured pill (stage colour). Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-213** HubSpot: cards can show quick action icons at the bottom (documented: create task, create note). Evidence: img/pipeline-deals-66-hubspot-board-card.png
- [ ] **PIP-214** HubSpot: Creating from a lane prefills pipeline and stage. Evidence: img/pipeline-deals-67-hubspot-create-deal-panel.png
- [ ] **PIP-215** HubSpot: The create form offers "Create and add another". Evidence: img/pipeline-deals-67-hubspot-create-deal-panel.png
- [ ] **PIP-216** HubSpot (BETA "card contents"): card contents are configured as a draggable list with Add and remove. Evidence: img/pipeline-deals-68-hubspot-card-contents.png
- [ ] **PIP-217** HubSpot: Pipeline rules grey out disallowed stages with "This choice isn't allowed because of pipeline rules". Evidence: img/pipeline-deals-69-hubspot-pipeline-rules-stage-picker.png
- [ ] **PIP-218** HubSpot: Conditional stage properties show chosen fields (optionally required) when entering a stage. Evidence: img/pipeline-deals-70-hubspot-conditional-stage-properties.png
- [ ] **PIP-219** HubSpot: The record timeline logs a stage move with a "View details" link. Evidence: img/pipeline-deals-72-hubspot-activity-timeline.png
- [ ] **PIP-220** HubSpot: the phone object index (shown on Tickets; Deals uses the same controls) has a Pipeline picker, saved view tabs, filter chips and "Reset". Evidence: img/pipeline-deals-73-hubspot-phone-list.png

### 6.21 Products on a deal (Pipedrive)

- [ ] **PIP-221** Selecting products in the products list and clicking "Attach to deal..." opens the add-products window. Evidence: img/pipeline-deals-81-products-attach-to-deal.png
- [ ] **PIP-222** "+ Products" in the deal Summary opens "Add products to deal". Evidence: img/pipeline-deals-86-summary-plus-products.png (older Summary layout)
- [ ] **PIP-223** The window has "Deal currency" and "Amounts are" dropdowns with "Change the default in Settings". Evidence: img/pipeline-deals-83-products-tax-exclusive.png
- [ ] **PIP-224** Product rows have columns PRODUCTS, PRICE, QUANTITY, discount type, DISCOUNT, TAX %, AMOUNT; the TAX % column is hidden when Amounts are "No tax" (figure 85). Evidence: img/pipeline-deals-85-products-no-tax.png, img/pipeline-deals-82-add-products-to-deal-dialog.png
- [ ] **PIP-225** Each row has a drag handle, an on/off toggle, a note icon, an expand chevron and a trash icon. Evidence: img/pipeline-deals-82-add-products-to-deal-dialog.png
- [ ] **PIP-226** Expanding a row shows Variation, Duration and a rich-text note with a 2000-character counter. Evidence: img/pipeline-deals-82-add-products-to-deal-dialog.png
- [ ] **PIP-227** "Add product" adds a row; "Total products: N · Quantity: M" updates. Evidence: img/pipeline-deals-82-add-products-to-deal-dialog.png
- [ ] **PIP-228** "Add discount" adds a deal-level discount. Evidence: img/pipeline-deals-83-products-tax-exclusive.png
- [ ] **PIP-229** Tax exclusive shows "Subtotal excluding tax" and "Total with tax" (17,000 at 22% → 20,740.00). Evidence: img/pipeline-deals-83-products-tax-exclusive.png
- [ ] **PIP-230** Tax inclusive back-calculates the subtotal excluding tax from a tax-inclusive price. Evidence: img/pipeline-deals-84-products-tax-inclusive.png
- [ ] **PIP-231** No tax shows a single "Total". Evidence: img/pipeline-deals-85-products-no-tax.png
- [ ] **PIP-232** AMOUNT is read-only and equals price × quantity less discount. Evidence: img/pipeline-deals-82-add-products-to-deal-dialog.png
- [ ] **PIP-233** After products are linked the Summary shows "N products" next to the value. Evidence: img/pipeline-deals-40-summary-more-menu.png

### 6.22 Score, AI and participants (Pipedrive)

- [ ] **PIP-234** A score is created with name, description, target item Deals and one target pipeline. Evidence: img/pipeline-deals-88-score-details.png
- [ ] **PIP-235** The score preview shows a 0-100 gauge, criteria with their points, total and normalized value. Evidence: img/pipeline-deals-87-score-preview.png
- [ ] **PIP-236** (Aug 2026) An admin can toggle AI scoring visibility on the deal detail view for the whole account. Evidence: img/pipeline-deals-77-product-updates-aug2026-deals.png
- [ ] **PIP-237** (Aug 2026) Progress bar segments show stage names with day counts. Evidence: img/pipeline-deals-77-product-updates-aug2026-deals.png, img/pipeline-deals-32-deal-detail-full.png
- [ ] **PIP-238** (Sep 2026) After a recorded meeting, captured updates (new person, deal value change) are listed for review with "Update Pipedrive". Evidence: img/pipeline-deals-78-nova-captured-deal-updates.png (marketing illustration)
- [ ] **PIP-239** (Feb 2026) The deal email composer suggests deal participants under "SUGGESTED PARTICIPANTS" in the To field. Evidence: img/pipeline-deals-79-suggested-participants.png (marketing illustration)

### 6.23 HubSpot forecasting and stage tracking

- [ ] **PIP-240** HubSpot: the forecast tool has "Deal stage" and "Forecast category" tabs and pipeline and close-date filters. Evidence: img/pipeline-deals-89-hubspot-forecast-submit.png
- [ ] **PIP-241** HubSpot: a team table shows Goal, Closed won, Gap and Forecast submission. Evidence: img/pipeline-deals-89-hubspot-forecast-submit.png
- [ ] **PIP-242** HubSpot: "Submit" opens a panel with pipeline, forecast period, forecast amount and note, and Submit/History tabs. Evidence: img/pipeline-deals-89-hubspot-forecast-submit.png
- [ ] **PIP-243** HubSpot: forecast categories are mapped to deal stages; "Automate forecast categories" updates the category on stage change. Evidence: img/pipeline-deals-90-hubspot-forecast-categories-map.png
- [ ] **PIP-244** HubSpot: forecast category options are Not forecasted, Pipeline, Best case, Commit, Closed won, and custom options can be added. Evidence: img/pipeline-deals-91-hubspot-forecast-category-options.png
- [ ] **PIP-245** HubSpot: the forecast category table's columns are chosen and reordered in "Edit forecast category table". Evidence: img/pipeline-deals-92-hubspot-forecast-category-table.png
- [ ] **PIP-246** HubSpot: a forecast can be submitted from the phone with pipeline, period, amount, note and submission history. Evidence: img/pipeline-deals-93-hubspot-forecast-submission-phone.png (older phone UI, Sep 2022)
- [ ] **PIP-247** HubSpot: the Deal stage tracker card shows the current stage (changeable in place), time in current stage and a segmented progress bar. Evidence: img/pipeline-deals-94-hubspot-deal-stage-tracker.png
- [ ] **PIP-248** HubSpot: the stage tracker card shows editable properties such as Close date and Amount. Evidence: img/pipeline-deals-94-hubspot-deal-stage-tracker.png

**Total evidenced items: 248.**

### 6.24 Unevidenced (needs a signed-in check)

- PIP-U01 Keyboard shortcuts on the board (Pipedrive has global shortcuts; article not reachable).
- PIP-U02 Stage reorder by dragging the "‖" handle in the editor.
- PIP-U03 The Pipeline layout settings screen. Its options are known from text (how stages are displayed, how the deal detail opens, whether pinned filters and quick filters show; admins can set an account default since Feb 2026) but not seen.
- PIP-U04 "Reorder pipelines" dialog layout.
- PIP-U05 Empty board for a new account and "no results" state for a filter.
- PIP-U06 Loading skeletons on the board.
- PIP-U07 Deal value becomes calculated from linked products and is edited through quantities; per-user default tax method in Tools and apps > Products (text only; the dialog itself is now evidenced, PIP-221 to 233).
- PIP-U08 Mobile swipe between stages, long-press, pull to refresh in the Pipedrive app.
- PIP-U09 Mobile deal create form.
- PIP-U10 Undo after drag to Won/Lost/Delete (no Undo seen in the popover).
- PIP-U11 Dark theme of the web app and of the phone app.
- PIP-U12 The predefined lost reasons settings screen.
- PIP-U13 Follow-up activity prompt after marking an activity done (text confirmed, screen not seen).
- PIP-U14 What the hover "+" at a column bottom opens.
- PIP-U15 "Reply?" link on cards.
- PIP-U16 What resets rotting (text only): marking activities done, adding notes or files, email send/receive/unlink/delete, and edits to the deal (value, close date, custom fields). Scheduling a future activity does **not** stop rotting: the feature disregards the next activity date.
- PIP-U17 Nothing on the board changes until "Save changes" is pressed in the editor; deleting a stage asks for confirmation and deletes its deals (help text only).
- PIP-U18 With the Aug 2026 toggle on, whether won/lost cards stay on the board after a drag to WON/LOST, and where the toggle sits.
- PIP-U19 HubSpot: Closed lost reason / Closed won reason prompt when moving to a closed stage (configured via conditional stage properties).
- PIP-U20 HubSpot: time-in-stage properties (Date entered/exited, Latest and Cumulative time in stage, Is Stalled After Timestamp) in views and reports.
- PIP-U21 HubSpot: board grouped by any enumeration property, "No [property] lane", dragging lanes to reorder, lane summaries (BETA).
- PIP-U22 HubSpot: bulk edit dialog (Property to update, Append vs Replace) and typed-count bulk delete on the board.
- PIP-U23 HubSpot: pipeline rules bypassed by Super Admins, workflows and API; closed stages always reachable; no bulk stage edit while rules are on.
- PIP-U24 HubSpot phone: "+ Deal" slide-up create form; no editing offline; a Deals (not Tickets) phone index.
- PIP-U25 Pipedrive Focus lists email drafts.
- PIP-U26 Pipedrive archive: auto-archive via automations (e.g. closed deals with no updates in 90 days), "Archived" indicator on linked items, permission to archive others' deals, Insights fields "Archive status"/"Archived on".
- PIP-U27 Pipedrive: linked participants auto-added as email recipients (Aug 2026); add past-email recipients as participants from history (Feb 2026).
- PIP-U28 Pipedrive Scores: hovering the score on a deal explains contributing factors.

---

## 7. India / interior and architecture firm notes

These notes are not leader behaviour. 7.1 lists observations about the market. 7.2 lists **proposed build decisions** for ArchCRM: they are suggestions for the owner to accept or reject. They are not findings about Pipedrive or HubSpot.

### 7.1 Observations

- Indian firms quote and talk in lakh and crore (₹12,50,000; ₹12.5 L; ₹1.2 Cr). The leaders show values in the account currency with western grouping in the screenshots; HubSpot can abbreviate currency in lane summaries ($2K, BETA).
- Interior and architecture sales usually go through a site visit, a design presentation, a quote and negotiation, and are confirmed by a booking (token) amount.
- WhatsApp is the main client channel. Pipedrive already has a WhatsApp tab in the deal composer (`-32-`) and WhatsApp messaging (product updates, row 54).
- Quotes carry GST. Pipedrive's products-on-deal window handles tax per line as inclusive, exclusive or none, with subtotal and total (`-82-` to `-85-`).
- Many owners and site supervisors work mainly on phones. Pipedrive's phone app shows one stage at a time with Won/Lost buttons and stage arrows (`-60-`, `-61-`), and has a Nearby map of deals (`-65-`).
- Client names are often Hindi or regional names, frequently just a first name and a phone number.

### 7.2 Proposed build decisions (for the owner; not leader behaviour)

- D1. Show all deal money (cards, stage headers, totals, forecast) in INR with Indian grouping, and use a compact lakh/crore form in headers. Weighted values use the same format.
- D2. Ship a default pipeline: Enquiry, Site visit scheduled, Site visit done, Requirement and budget, Design presentation, Quote sent, Negotiation, Booking amount received (Won), Lost.
- D3. Make the booking amount a required field when entering "Booking amount received", using the required-fields / conditional-stage-properties pattern.
- D4. Default rotting days per stage: short for Enquiry (2-3 days), longer for Design presentation (7-10 days).
- D5. Predefined lost reasons: budget too high, chose another designer, project postponed, only wanted a quote, site not ready, no response.
- D6. Let cards show locality and project type (2BHK, villa, office) through the customise-cards pattern.
- D7. Put WhatsApp first in the deal composer and in the phone floating action pill.
- D8. Use the products-on-deal pattern for GST (tax % per line; inclusive/exclusive default per firm).
- D9. Allow a deal to be saved with only a person name and phone number.

## 8. Open questions and unverified items

1. **Won/lost after the August 2026 toggle.** The help article and its recording show closed deals leaving the board; the product-updates page (illustration only) shows closed deals kept on the board with a toggle and timeframe filter. Needs a signed-in check (PIP-077, PIP-078, PIP-U18).
2. Still not read: Pipedrive keyboard shortcuts, the Pipedrive mobile help articles (Deals tab swipe, offline, focus view), converting deals to leads, merge duplicates.
3. Images from pipedrive.com/en/product-updates (-76-, -77-, -78-, -79-) are marketing illustrations, not product screenshots.
4. Older layouts in the evidence: -07-, -27-, -48- to -51- (three view buttons, no Archive), -37- to -39- (2023 detail page with "Sidebar" header and BETA banner). Behaviour shown there may have moved in the current layout.
5. The "Deals 2" tag in the pipeline editor, the "Reply?" link on cards, and the counter in the Add deal footer are unexplained in the pages read.
6. Plan tiers were ignored: forecast view (Professional+), required fields (Premium+), Scores (Premium+), important fields (Advanced+), automations (Growth+) are listed whatever the plan.
7. HubSpot deal tags details came from a search summary. HubSpot lane summaries and card contents are BETA features.
8. No tablet or dark-mode screenshots were found for either leader. No HubSpot Deals phone index or deal record screenshot was found (-73- is Tickets, -75- is a contact).

## 9. Changes after the independent review (20 December 2026)

- Won/lost: added the August 2026 closed-deals toggle (-76-, -77-); PIP-077/078 marked "as of help-centre text"; PIP-080 now covers the toggle; the celebration-animation claim was removed and -18- re-described as a popover anchored to the "..." button with an unexplained placeholder.
- Fixed: PIP-030 and the empty-state paragraph (evidence now -76-, -95-); the stage-header sentence (-13-); the activity-indicator meanings, now verified from the ordering article (-80-; PIP-039/041/042/049); PIP-009, 016, 032, 135, 138, 154, 181 (new -95-), 189 (funnel icon); the Add deal counter is no longer called a character counter; the "Probabilidad" label is noted; the required-fields model (per field, pipeline/stage exceptions, global admins, Premium+); PIP-U16 (scheduling does not reset rotting).
- HubSpot: -73- relabelled as Tickets and PIP-220 reworded; -75- relabelled as a contact record; -74- tab bar corrected; quick actions reduced to the documented task and note; card contents and lane summaries flagged BETA; added board grouping, the bulk edit dialog, rule bypasses, the forecast tool and categories, won/lost reason and time-in-stage properties, the stage tracker card; PIP-211 to 220 prefixed "HubSpot:".
- Older-layout labels added to -07-, -27-, -37- to -39-, -48- to -51-, in captions and evidence lines.
- Added Pipedrive products on a deal with tax (-81- to -86-), Scores (-87-, -88-), the AI scoring toggle, stage names on the progress bar, Nova (-78-), suggested participants (-79-).
- §7 split into observations and a separate block of proposed build decisions.
- Counts: 248 evidenced items (was 220; 28 added), 28 unevidenced items (was 17; 11 added), 95 screenshots (was 75; 20 added).
