# Independent review: `docs/research/tasks.md` (Trello and Jira Cloud)

**Reviewed:** 20 December 2026. **Reviewer:** independent agent with no stake in the file. I only looked. I signed in nowhere and submitted nothing.

**Method:**
- I opened all 101 `tasks-*.png` screenshots and checked each of the 209 checklist items against the images it cites.
- I checked 45 claims against Atlassian help pages, trello.com/shortcuts, Atlassian community announcements and jirareleases.atlassian.com. I used WebFetch, and headless Playwright for pages that need JavaScript.
- I downloaded and looked at four public Atlassian figures that could fill the Jira gaps: the create dialog, the modernised board, the backlog and the timeline.

## Verdict: usable with corrections

The Trello half is strong. Most items are backed by real logged-out captures, and the exact on-screen wording is reliable.

The Jira half is fine for the work item view, the List view and search. Its **board section is out of date**. Atlassian rebuilt the software board (team-managed spaces GA in July 2026, company-managed single-space boards fully rolled out on 3 December 2026). The file's board settings figures (tasks-65 and tasks-66) and its text still describe the old board-settings flow.

Three screens the module needs have **no leader description at all**: **create** (the Jira create dialog and the Trello add-card composer), the **backlog**, and the **timeline**. Public Atlassian figures exist for all of them (URLs below).

Several Trello facts the build depends on are wrong or missing:
- Plan gating: Table, Calendar, Timeline, Dashboard and Map need Premium; Custom Fields, advanced checklists, list colours and "Collapse all lists" need Standard or higher.
- Workspace (cross-board) views are not covered.
- The Dashboard supports bar and pie charts only, not line charts.

Fix those items before anyone builds from this file.

## Counts per mark (209 items)

| Mark | Trello TSK-001–131 | Jira / phone TSK-132–209 | Total |
|---|---|---|---|
| Supported | 108 | 62 | **170** |
| Partly supported | 22 | 16 | **38** |
| Not supported | 0 | 0 | **0** |
| Wrong | 1 | 0 | **1** |

The 24 "Unevidenced" items (U-01 to U-24) are correctly kept outside the checklist. Web checks confirmed U-01, U-02, U-04, U-05, U-06, U-08, U-09 (with one correction), U-10, U-11 (bar resize part), U-17, U-18 and U-19. Corrections to U-09 and U-18 are below.

## Items that are not Supported

| ID | Mark | Reason |
|---|---|---|
| TSK-002 | Partly | A still image cannot show each list scrolling on its own or the header staying fixed. |
| TSK-009 | Partly | The cited tasks-72 and tasks-75 are stylised App Store art. Cite the help figures tasks-93 and tasks-97, which show "+ Add a card". |
| TSK-012 | Partly | The modal is shown. "Opens on first visit" and "can be reopened" come only from the modal's own wording. |
| TSK-014 | Partly | Before (tasks-17) and after (tasks-22) are shown. The toggle back is not. |
| TSK-015 | Partly | Titles wrap, but "nothing is ever truncated" cannot be shown. |
| TSK-024 | Partly | The only evidence is a marketing illustration (tasks-74). The red "JUN 13" badge is not shown to mean overdue. |
| TSK-026 | Partly | The blue outline could be hover or keyboard focus. |
| TSK-027 | Partly | No address bar is visible, so the URL change is not evidenced. |
| TSK-028 | **Wrong** | The item says Trello shows member avatars only on checklist items. tasks-87 shows a member avatar on a Trello card front. Split it into a Trello item and a Jira item. |
| TSK-029 | Partly | The cited images are marketing art. tasks-97 (a real web GIF frame) shows a tilted dragged card, but no drop placeholder. |
| TSK-030 | Partly | In tasks-97 the card is lifted but still over the Inbox. The drop into a list is not shown, although the caption claims it. |
| TSK-031 | Partly | The editable title and Save are shown. The triggers (right-click, pencil, `E`) come from text only. |
| TSK-036 | Partly | "Sort by…" appears only in the 2022 menu (tasks-94). The current menu (tasks-95) is cropped. |
| TSK-037 | Partly | List automation shortcuts appear only in the 2022 figure. |
| TSK-040 | Partly | No screenshot shows a URL. |
| TSK-048 | Partly | The "Lists" button is visible. Switching to archived lists is not shown. |
| TSK-052 | Partly | In tasks-29 a sub-popover covers the lower menu, so "Activity absent" cannot be checked. |
| TSK-062 | Partly | A still image cannot show "immediate, no Apply". The keyword result is also anomalous (see Gap 12). |
| TSK-064 | Partly | Both captures show "0", so the image cannot prove the number is a count of matching cards. |
| TSK-083 | Partly | The button is visible. The toggle behaviour comes from text. |
| TSK-090 | Partly | A static 0% checklist. The update on tick is not shown. |
| TSK-105 | Partly | In tasks-10 only the Due date header shows a chevron, so "any header" is not shown. |
| TSK-126 | Partly | The switcher icons are unlabelled. Their names and the toggling are inferred. |
| TSK-134 | Partly | tasks-40 has no subtasks section. Subtasks appear only on another issue (tasks-47). |
| TSK-135 | Partly | The "+" menu shows only a search field (tasks-46). "Adds or creates related work" comes from text. |
| TSK-137 | Partly | Only the no-permission state is shown. No transition list is visible. |
| TSK-139 | Partly | The lightning button has no label, so "Automation" is inferred. |
| TSK-140 | Partly | The "None" values sit in the main-column "Key details" section, not in the Details card. Labels and Priority come from different issues. |
| TSK-148 | Partly | The lozenge has a chevron. The in-place change is inferred. |
| TSK-162 | Partly | "Release pending" lozenges in tasks-49 have no chevron, so not every status cell is a dropdown. |
| TSK-165 | Partly | "Syntax help" is a "?" icon. The text "Syntax help" is not shown. |
| TSK-170 | Partly | The estimate pill appears only in the old board design (tasks-63). Note that the current board shows "Story Points" as a labelled field on the card (see Gap 1 figure). |
| TSK-181 | Partly | Both images are outdated: tasks-64 is the old board, and tasks-85 is an old Android image with no days-remaining count. |
| TSK-183 | Partly | The modal is cropped. M, L and W are not visible. |
| TSK-192 | Partly | A stylised marketing mock-up. "Without opening the app" is inferred. |
| TSK-193 | Partly | tasks-72 is an illustration, not a phone board. The iPad half is fine. |
| TSK-198 | Partly | tasks-84 shows five unlabelled icons. tasks-85 shows an older, different tab bar. |
| TSK-207 | Partly | "Group" keeps its text label at 390 px. Only Search and Filter become icons. |
| TSK-209 | Partly | Empty completion circles are shown only in store art (tasks-75), not on the live web board. |

### Screenshot caption, currency and labelling problems

- **tasks-11:** Shows **Nov 2025** with no "today" highlight, but §2.7 and TSK-106 claim today's cell is highlighted. Use tasks-16 or tasks-36, or recapture.
- **tasks-62:** A blurry frame from a demo video, not a help figure. It is the right design, but replace it with the sharp August 2026 Atlassian screenshot (Gap 1).
- **tasks-64:** The old board design ("Projects /", upper-case columns), not labelled as old.
- **tasks-65 and tasks-66:** Old board settings with "Issue count" and "Projects /" wording. On the modernised board, column configuration has **moved to the board: "•••" > Configure columns**. The constraint is now called "Work item count".
- **tasks-67:** An annotated help figure that uses "issue" wording.
- **tasks-68:** The old automation builder ("NEW" tag, "Issue created"), presented as current. Its source label (S25) conflicts with §3.6 (S27).
- **tasks-72, tasks-73 and tasks-74:** Stylised marketing illustrations, not app UI.
  - They are used as evidence for drag and drop, overdue badges and notification actions.
  - tasks-74's filename says "checklist" but the image shows a plain Inbox.
- **tasks-75:** The icon beside "+ Add card" is an image icon, not the template icon the text claims.
- **tasks-85:** An old Jira Android design with "issues" wording and an old tab bar. It contradicts §4.2.
- **tasks-94:** The 2022 list menu, cited without qualification for TSK-036 and TSK-037.
- **tasks-91:** Older button styling, not labelled as older.
- **tasks-97:** The caption says the card is "dragged into a list", but the frame shows it still over the Inbox.
- **tasks-41:** The filename says "subtasks" but the image has none.
- **tasks-60:** Shows HHH-21509, not HHH-1. The "Details pushed below" claim is not visible.

### Factual errors in the walkthrough text, from screenshots

1. §2.1: The attachment badge is a single count ("📎 2"), not "1/2".
2. §2.1: "Web drag tilt unverified", but tasks-97 shows the tilt on web.
3. §2.4: The quick-edit buttons are **light grey**, not dark.
4. §2.2: The board Menu is an **anchored popover** under "•••", not a right-side panel. "Print, export, and share" opens as a nested popover with only "×" and no "‹".
5. §2.2: While a keyword is typed, the Members, Card status, Due date and Activity sections are hidden, not only Labels narrowed.
6. §2.3: The watch eye appears only in tasks-86. tasks-88, tasks-89 and tasks-96 show no watch eye in the header.
7. §3.3: The List columns in tasks-49 are Work, Assignee, Reporter, Priority and Status only. Resolution, Created and Updated are not visible.
8. §3.3: The Group menu shows "Epic/Theme", Agent and Community Help Wanted, which are Hibernate custom fields. They are not generic Jira fields.
9. §3.4: Previous and next in the preview panel are up/down chevrons.
10. §4.1: iOS also uses the pill tab highlight (tasks-71), not only Android. The Android Inbox header shows a refresh icon, not the filter, complete and "•••" icons.
11. §4.2: The phone app omissions are listed under Gap 14.

## Verified-claims sample (45 claims against vendor sources)

✔ = confirmed, ✘ = wrong or outdated in the file, ⚠ = partly right or needs a caveat.

| # | Claim in file | Result | Source |
|---|---|---|---|
| 1 | Due badge: grey > 24 h, yellow < 24 h, red for 24 h after due | ✔ | https://support.atlassian.com/trello/docs/adding-dates-to-cards/ |
| 2 | Overdue > 24 h is "light red" | ⚠ The doc says "light pink" | same |
| 3 | Green when marked complete | ✔ | same |
| 4 | Recurring due dates cannot be set up from the mobile app | ✔ (mobile users can view and interact with them) | same |
| 5 | Reminder dropdown with "None" | ✔ (a reminder is required for the notification) | same |
| 6 | Start date shows in Calendar and Timeline | ✔ | same |
| 7 | Custom Field types: Checkbox, Date, Dropdown, Number, Text | ✔ | https://support.atlassian.com/trello/docs/using-custom-fields/ |
| 8 | Max 50 Custom Fields per board | ✔ (also 50 options per dropdown) | same |
| 9 | Field type cannot change after creation | ✔ | same |
| 10 | Custom Fields plan | ✘ Omitted: Standard+ only. Fields show on the card front by default ("Show field on front of card") | same |
| 11 | Keyword filter seems to match titles only | ✔ The doc: "card name or custom field" | https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/ |
| 12 | Second match mode "Exact match" (marked unverified) | ✔ Exists: Any match = any option per section, Exact = every option | same |
| 13 | `F` filter, `Q` my cards, `X` clear | ✔ | same + https://trello.com/shortcuts |
| 14 | Filters persist across refresh, logout and view switch | ✘ Omitted | filtering doc |
| 15 | Automation types: Rule, Scheduled, Due date, Card button, Board button | ✔ | https://support.atlassian.com/trello/docs/create-and-manage-automations/ |
| 16 | Up to 20 actions per automation | ✔ | same |
| 17 | "Run now", "Advanced" multi-condition | ✔ | same |
| 18 | Button options (3 listed) | ⚠ 6 exist: also "Hide on this board for you only", "Show on all Workspace visible boards", "Anyone in Workspace can enable this button" | same |
| 19 | Inbox sources: email, Slack, Teams, Siri, widget | ⚠ The doc lists email (inbox@app.trello.com), Slack, AI email summary, Siri, Quick add iOS/Android. Teams is not listed | https://support.atlassian.com/trello/docs/trello-inbox/ |
| 20 | Inbox sort Newest/Oldest/Alphabetical; filters Keyword/Card Created/Card Status/Due Date | ✔ | same |
| 21 | `g i` toggles Inbox | ✔ | same |
| 22 | Planner | ⚠ Omitted: `g p`, up to 10 Google/Outlook accounts, drag a card into a slot (linking does not change the due date) | https://support.atlassian.com/trello/docs/trello-planner/ |
| 23 | `\` collapses a list | ✔ | https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/ |
| 24 | "Collapse all lists" | ⚠ Standard/Premium/Enterprise only, not stated | same |
| 25 | List colour: 10 colours, Standard+ | ✔ | https://support.atlassian.com/trello/docs/change-the-color-of-a-list/ |
| 26 | Timeline group List/Member/Label/None; Day–Year range | ✔ | https://support.atlassian.com/trello/docs/timeline-view/ |
| 27 | Timeline bars drag and resize | ✔ (edge drag) | same |
| 28 | Timeline plan and mobile | ✘ Omitted: Premium/Enterprise only; **no longer available on mobile** | same |
| 29 | Calendar drag changes due date | ✔ | https://support.atlassian.com/trello/docs/calendar-view/ |
| 30 | Calendar Day/Week/Month | ⚠ The doc says week/month. The screenshot (tasks-36) shows Day too; keep the screenshot and note the conflict | same |
| 31 | Sync to personal calendar | ⚠ Only due dates sync | same |
| 32 | Dashboard default tiles | ✔ | https://support.atlassian.com/trello/docs/dashboard-view/ |
| 33 | Dashboard chart types bar, pie, line | ✘ Bar and pie only | same |
| 34 | Mirror card | ⚠ Paid only; on Free the same action makes a "Link card". Mobile: paste URL ✔ | https://support.atlassian.com/trello/docs/mirroring-cards/ |
| 35 | Advanced checklist due date and assignee "on Premium plans" | ✘ Standard, Premium and Enterprise. Default due time 6 pm. No mobile push yet | https://support.atlassian.com/trello/docs/how-to-use-advanced-checklists-to-set-due-dates/ |
| 36 | New card back: Add menu under title, Actions menu top right, bottom bar Power-Ups/Automation/comments | ✔ | https://support.atlassian.com/trello/docs/new-card-back/ |
| 37 | Trello shortcut list (1–0 label keys, `E` quick edit) | ⚠ The public trello.com/shortcuts page lists only 1–6 and calls `E` "Edit the Card Description". It also has `W` Toggle Board Sidebar, `#` and `^` autocomplete, which the file omits. Reconcile with the in-board dialog, which is likely newer | https://trello.com/shortcuts |
| 38 | Jira column constraints min/max; red over max, yellow under min | ✔ | https://support.atlassian.com/jira-software-cloud/docs/configure-columns/ |
| 39 | Constraint "Issue count" | ✘ Now "Work item count" / "Work item count, excluding subtasks". The page is company-managed only; team-managed boards allow **max only** | same + https://support.atlassian.com/jira-cloud-ios/docs/set-a-column-limit |
| 40 | Swimlane methods and "Everything Else" | ✔ ("Everything Else" cannot be deleted) | https://support.atlassian.com/jira-software-cloud/docs/configure-swimlanes/ |
| 41 | Quick filters "Only my work items" / "Recently updated" | ⚠ Renamed **Custom filters**. In a dropdown by default, buttons via a toggle; **up to 5 pinned** on the new board | https://support.atlassian.com/jira-software-cloud/docs/configure-quick-filters/ + community GA post |
| 42 | Bulk edit: 1,000 items, checkbox/Cmd/Shift selection, Next → Confirm, board "Bulk change" | ✔ Some fields can't be bulk edited (Summary, Description, Attachments, Resolution, etc.) | https://support.atlassian.com/jira-software-cloud/docs/edit-multiple-issues/ |
| 43 | Jira `J`/`K`, `C`, `A`, `I`, `M`, `O` | ✔ The doc gives `N`/`P` as next/previous **column** on boards, but the file says next/previous activity | https://support.atlassian.com/jira-software-cloud/docs/use-keyboard-shortcuts/ |
| 44 | List view and All work are separate (§3.3 and §3.4) | ⚠ Atlassian is merging them into one "List" (announced 15 Aug 2025) with inline create, hierarchy toggle, drag reparenting, hide done, bulk toolbar, grid navigation, conditional formatting | https://community.atlassian.com/forums/Jira-articles/We-re-merging-List-and-All-work-one-powerful-view-for-all-teams/ba-p/3090105 |
| 45 | Jira board described from tasks-62/65/66 | ✘ Outdated. Modernised board: GA team-managed 27 Jul 2026; company-managed single-space fully rolled out 3 Dec 2026. No 5,000 cap; infinite scroll; collapsible columns and swimlanes; full Basic/Advanced/JQL filter on board; group by labels/priority/category; subtask summaries on cards; fixed or flexible column width; admin-saved default view; Configure columns moved to the board "•••" | https://jirareleases.atlassian.com/announcements/a-faster-more-flexible-board-for-software-teams-1 , https://community.atlassian.com/forums/Jira-articles/Upcoming-Modernised-Software-boards-in-Jira-Company-Managed/ba-p/3275952 |

**Tally:** 23 ✔, 15 ⚠, 7 ✘. No claim looks invented. The errors are omissions, plan gating, renames and the board redesign.

## The Jira capture gap: how serious it is, and public evidence that fills it

The live Jira board, backlog, timeline and create dialog could not be captured logged out.

- **Board: serious, and partly fillable.** The board is the core of the module (columns, limits, drag to transition). The file leans on one blurry video frame and on outdated settings figures, and the board has since been redesigned. Atlassian has published sharp, current screenshots of the new board:
  - https://us.v-cdn.net/6038660/uploads/images/440117i33520DD525C4C821/Screenshot%202026-08-14%20at%2016.24.27.png (I viewed it). It shows the modernised Active sprints board with tabs Summary, List, Backlog, Active sprints, Reports, Development, Code, Releases, Timeline. The toolbar has "Search board", an avatar filter, **Filter**, **Custom filters**, **Group**, a dark **Complete sprint** button and icons. Columns have count chips and red **column-limit icons**. A collapsed "Done" column shows as a vertical strip. Cards show "Subtasks 0/3 ›", a labelled "Story Points 10", Parent dropdowns, label chips and "+ Create" per column.
  - Further figures in the same GA post: https://us.v-cdn.net/6038660/uploads/images/440248i10E3BD66EC7C64E4/Screenshot%202026-08-16%20at%2009.56.01.png , …440247i18AD7FA39DC94F5D/Screenshot%202026-08-16%20at%2009.56.05.png , …440244i790B6CFDA2ABC704/Screenshot%202026-08-16%20at%2009.56.21.png , …440832i42AF04A792D9281D/Screenshot%202026-08-23%20at%2011.26.32.png , …440833i12FEDDF9D86A5402/Screenshot%202026-08-23%20at%2011.26.44.png
  - Loom demos per feature (filtering, saved config, subtask summaries, column limits, column layout, Configure columns): https://www.loom.com/embed/c5ec0212bf6044caa5c8737af8f1f401 , …/c771d3e05975484ebb99a3e1b21a1652 , …/4b639e5b7c0f4bcab876443f80afa8d6 , …/f4891a951a9444f784f6882d8b017d49 , …/82aa022884c14cdc8162ef428ddeec46 , …/21a848d34981426ab8b7522802ea65e4 , …/bc93ee4ed301456ca8b9bdc308c2c430
  - Product guide figures: https://dam-cdn.atl.orangelogic.com/CDNLink/AT12OH0A.webp (board view), https://dam-cdn.atl.orangelogic.com/CDNLink/AT12OH0J.webp ("moving work items across statuses"), https://dam-cdn.atl.orangelogic.com/CDNLink/AT12OH0G.webp ("Configure your column")
  - Still not public: the drag-to-transition behaviour (disallowed drop targets) and the transition screen on drop. Only old Server docs describe it.
- **Create dialog: serious, and fully fillable.** Create is the most-used action, and the file has nothing for either leader. Atlassian's help page has annotated current figures. I viewed the Quick Create figure. It shows a small dialog with a Space chip, Work type chip, "Title" field, and description ("type / for actions and Rovo"). Below are up to three "Required" field chips and optional chips (Assignee "Automatic", Parent, Due date). The footer has "Create another" and Create. Top right has Dock mode, Fall-back (full form) mode and ×. Figure URLs:
  - https://images.ctfassets.net/zsv3d0ugroxu/3Al6Rw0vjsr6vv56TUMCzT/79908842542bf9653654396b7ea11970/screenshot_Jira_quickcreate
  - …/5CjmJ4RUZi0cja4W3ZXs7G/65f2a8fda493a5daedbd6615b0751a8b/screenshot_Jira_FullFormCreate
  - …/5Dw6BK66IIMzHfSyLa6LQl/68a4fdbe22ac15849317734da52f0d6b/ezgif.com-video-to-gif-converter__3_ (dock GIF)
  - …/6B2JpO5QqduKDFVWvMCkvL/8415c7b4f27009e46b5dd50fc8edad2e/screenshot_Jira_configurefields
  - …/2IkL1065PPq4GxNfOfK8oT/dbf049caf6e73f5870a493c44a989957/screenshot_Jira_fieldoptions
  - …/4gwx3avL4RkwQx1Livjpdp/c5df5133d4acc14f9fcc1e4a158c0057/GIF_Jira_Createbutton
  - Page: https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/
- **Timeline: moderate, and fillable.** It matters for site schedules. Figures:
  - https://dam-cdn.atl.orangelogic.com/CDNLink/AT12OH17.webp (I viewed it: Work/Status/Assignee table with month bars, expand chevrons, struck-through done keys, a today line)
  - …/AT12OH19.webp (adding work items), …/AT12OH15.webp (interactive), …/AT12OH16.webp (dependency)
  - Overlap/broken-dependency figure: https://images.ctfassets.net/zsv3d0ugroxu/6rSLndhK0F7n6tGN3tpFNg/ef4ba113ce035676c2a8426ea0843bb9/screenshot_JSWRoadmaps_BrokenDependency
  - Text: https://support.atlassian.com/jira-software-cloud/docs/manage-dependencies-between-epics-on-the-timeline/ (drag a bar end onto another item to create a "Blocks" dependency; the line turns red on overlap; single space only)
- **Backlog: low to moderate for an architecture CRM (sprints are rarely used), but fillable.**
  - https://dam-cdn.atl.orangelogic.com/CDNLink/AT12EPD1.webp (I viewed it: a marketing figure in dark mode, "issues" wording, sprint and Backlog sections with status-count chips, an Insights panel; mark it as older and marketing)
  - Sprint creation figure: https://dam-cdn.atl.orangelogic.com/AssetLink/8a4a00s1570tgh5874q6f5645112c1rt.png
  - Text: https://support.atlassian.com/jira-software-cloud/docs/use-your-scrum-backlog/ (Create sprint, Start sprint, "+ Create work item" per section, drag divider, epic panel)

Overall the gap is **real but closable without signing in**. Do not build the Jira board, create or timeline parts until these figures are added and described.

## Ranked gaps (important screens and behaviours the file leaves out)

1. **Create flows, both leaders.**
   - Jira Quick Create / full form / dock / "Create another" / configure fields: https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/
   - Trello add-card composer at the bottom of a list, double-click between cards to insert, "Create from template", Enter to save: https://support.atlassian.com/trello/docs/adding-cards
   - Inline "+ Create" in a Jira list: https://support.atlassian.com/jira-software-cloud/docs/create-and-edit-work-items-from-your-list/
2. **Modernised Jira board (2026).** Covers: filter parity with list, custom filters (max 5 pinned), group by labels/priority/category, subtask summaries with inline edit, collapsible columns and swimlanes, fixed or flexible width, admin-saved default view, Configure columns on the board, no 5,000 cap. Sources: GA post and jirareleases link above.
3. **Plan gating (Trello).** Views are Premium; Custom Fields, advanced checklists, list colour and collapse-all are Standard+; mirroring is paid with link-card fallback. Sources: the Trello docs in rows 10, 24, 25, 28, 34 and 35 above.
4. **Cross-board / "my work" views.** Trello Workspace Table and Calendar views: https://support.atlassian.com/trello/docs/workspace-table-view/ , https://support.atlassian.com/trello/docs/workspace-views . Home "Your Items" for assigned checklist items (advanced checklists doc). Jira "assigned to me" / For you. A tasks module needs a personal cross-project list.
5. **Jira timeline with dependencies** (links above).
6. **Unified Jira List** (merge of List and All work): inline create, hierarchy, reparent by drag, bulk operations toolbar, grid keyboard navigation, conditional formatting. Source: https://community.atlassian.com/forums/Jira-articles/We-re-merging-List-and-All-work-one-powerful-view-for-all-teams/ba-p/3090105 (figures at us.v-cdn.net/6038660/uploads/images/4036xx…, e.g. "Bulk Operations Toolbar.png", "Conditional Formatting.png").
7. **Board drag-to-transition rules** (disallowed columns, transition screens on drop) and team-managed limit behaviour (max only). Sources: https://support.atlassian.com/jira-cloud-ios/docs/set-a-column-limit , https://support.atlassian.com/jira-software-cloud/docs/issue-limits-in-team-managed-projects/
8. **Notifications on web for both leaders.** The Trello notifications panel and the Jira bell panel are not described; only phone notifications are covered. The new board screenshot shows the Jira bell. Advanced checklists doc: email and in-app, no push.
9. **Trello Planner on web.** Drag a card into a time slot, focus time, connected calendars: https://support.atlassian.com/trello/docs/trello-planner/
10. **Trello Butler builder UI.** No figure; the doc has only videos. Linked from https://support.atlassian.com/trello/docs/create-and-manage-automations/
11. **Filter persistence** (Trello filters survive refresh, logout and view changes) and **multi-word keyword rules** (quotes for exact phrase): https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/
12. **Keyword filter anomaly.** In tasks-21 the keyword "design" matched 0 cards although two cards carry the "Design Team" label. The doc says the keyword searches the card name and custom fields, which explains it. State the rule from the doc.
13. **Jira issue "•••" menu and work item actions** (clone, move, archive, delete, print, export). Still unevidenced; figures could be sought on https://support.atlassian.com/jira-software-cloud/docs/ (clone or move work item pages).
14. **Phone app omissions:**
    - Jira Home "Ops overview" section.
    - Notification snooze.
    - Approval cards with transition chips and approver count "2/7".
    - Timeline not available on Trello mobile.
15. **Jira global shell items** missing from §3.1: Ask Rovo, notifications, settings, sidebar Roadmaps/Operations/Assets/Goals. These belong to the shell study, but cross-reference them.

## Leader description vs ArchCRM, and the India notes

- The file stays a description of the leaders. Sections 2–6 do not describe ArchCRM. Inferences are mostly flagged "unverified".
- India and construction notes are fenced in §7 and labelled "adaptations, not leader behaviour". They contain build suggestions (site grouping, WhatsApp buttons, six-day week shading, INR formatting). They are separate, as required, but they are product decisions. Move them to a decisions doc or label them "proposals". They should not read as findings.
- Two small slips:
  - §7.9 cites "Trello's phone app claims offline capture" (S16) without a figure or quote.
  - §5's table row "Limits: None built in (no WIP article found)" for Trello is an absence claim. Mark it as unverified.

## Fixes required before building

1. Rewrite §3.5 (Jira board) for the modernised 2026 board. Replace tasks-62 with the August 2026 Atlassian screenshot. Mark tasks-63, tasks-64, tasks-65 and tasks-66 as the old design. Rename "Issue count" to "Work item count" and "Quick filters" to "Custom filters" (max 5 pinned). Move column configuration to board "•••" > Configure columns. Add subtask summaries, collapsible columns, group by labels/priority/category, column width modes and the saved default view.
2. Add a create section for both leaders: Jira Quick Create with its figures, and the Trello add-card composer and insert-between. Add checklist items for each.
3. Add the Jira timeline (bars, today line, dependencies, red overlap) and a short backlog section, from the public figures listed above.
4. Add a plan-gating column or note for every Trello feature: Premium views, Standard+ Custom Fields, advanced checklists, list colour and collapse-all, paid mirroring with Free link card. Correct "advanced checklists on Premium plans" to Standard+.
5. Correct the text errors:
   - Dashboard charts are bar and pie only, not line.
   - The attachment badge is a single count.
   - Quick-edit buttons are light grey.
   - The board menu is a popover.
   - Overdue > 24 h is "light pink".
   - Teams is not an Inbox capture source.
   - Jira `N`/`P` are board column navigation.
   - Remove Resolution, Created and Updated from the tasks-49 column list.
6. Fix TSK-028 (Wrong): Trello card fronts show member avatars (tasks-87). Split it into separate T and J items.
7. Re-cite or recapture the weakly evidenced items:
   - tasks-11 (Nov 2025, no today highlight).
   - The marketing illustrations tasks-72, tasks-73 and tasks-74 used for TSK-009, TSK-024, TSK-029, TSK-192, TSK-193 and TSK-209.
   - The 2022 list menu (tasks-94) for TSK-036 and TSK-037.
   - tasks-85 for TSK-181 and TSK-198.
8. Resolve the shortcut conflict between the in-board dialog (1–0, `E` = quick edit) and trello.com/shortcuts (1–6, `E` = edit description, plus `W`, `#`, `^`). Quote the in-board dialog text in full, or state which source is current.
9. Add workspace (cross-board) views and "my work" (Trello Workspace Table/Calendar, Home "Your Items"; Jira For you / assigned to me), and note the merged Jira List.
10. Add filter facts from the docs: keyword searches card name and custom fields; "Exact match" exists; filters persist. Move the Trello automation button options (all six) and the bulk-edit field exclusions into the checklist's unevidenced list with their sources.

---

## Re-check, 21 December 2026 (revised file: 256 items, 144 screenshots)

**Method:** one pass over the revised `tasks.md`. I opened all 45 new images (tasks-105 to tasks-152) and checked each against the items that cite it. I re-read every item that was marked Partly or Wrong last time. I did no new web searching and opened no browser.

### Verdict: usable with corrections (minor). It will be ready to build from once the six fixes below are made.

All ten required fixes were addressed. The big gaps are now closed with real Atlassian figures:
- the 2026 Jira board
- Quick Create and the full create form
- the timeline with dependencies
- the backlog
- the merged List
- Workspace views
- Planner and plan gating

What is left is small: two wrong items, a few old figures that are not labelled as old, and some stale lines that contradict the corrected text.

### Status of each fix in the first report

| # | Fix | Status | Note |
|---|---|---|---|
| 1 | Rewrite §3.5 for the 2026 board | **Fixed** | tasks-105, 106, 107, 109, 110, 111, 112 and 113 match their items. The old figures are labelled OLD. Renames are done ("Work item count", "Custom filters"). The new section covers Configure columns, View settings and the help-text facts (U-25). One wrong detail: §3.5 says business boards show "Due date Apr 16, 2026", but tasks-119 shows Apr 3, Mar 27, Mar 18, Apr 25 and Mar 26. The red warning triangle itself is correct. |
| 2 | Create section for both leaders | **Partly** | The Jira part is fully fixed (tasks-114, 115, 117, 118, 119 all match). The Trello part is weaker. tasks-136 shows only "+ Add a card" / "+ Add another card", never the open composer, so the composer itself is not evidenced. tasks-136, 137 and 138 are the **old Trello UI** (pre-2024 header with "Workspaces", "Jump to…", "Workspace visible") and are not labelled as old. |
| 3 | Jira timeline and backlog | **Fixed, with two errors** | (a) **TSK-234 is Wrong.** It says timeline bars are coloured by status category. tasks-121 fits that for child items, but tasks-123, which the item cites, shows parent and epic bars in their own colours (green, purple, red, light blue, slate). (b) §3.5c says the sprint section reads "Board, 3 issues". tasks-126 reads "Board 5 issues". The older and marketing-only status of tasks-125, 126 and 127 is correctly labelled. |
| 4 | Trello plan gating | **Fixed** | §2.16 table and U-31. Advanced checklists are now correctly Standard+. |
| 5 | Text errors | **Fixed** | All eight corrected: bar/pie only, single attachment count, light grey quick-edit buttons, menu popover, light pink, Teams not a source, N/P column navigation, List columns. |
| 6 | TSK-028 | **Fixed** | Now Trello-only, citing tasks-87. The Jira avatar claim moved to TSK-210. |
| 7 | Re-cite or recapture weak evidence | **Fixed (mostly)** | tasks-11 is relabelled and TSK-106 is re-cited. TSK-009, TSK-029 and TSK-181 are re-cited. TSK-193 is trimmed. Marketing art and the OLD 2022 menu are labelled. TSK-024 still rests only on the store illustration (tasks-74); it is acceptable as labelled, but stays Partly. |
| 8 | Shortcut conflict | **Fixed** | The decision is stated in §2.12: the in-board dialog is treated as current. |
| 9 | Cross-board / "my work" views and merged List | **Fixed, with one error** | Workspace Table and Calendar (tasks-139, 140, 141), Planner (tasks-144, 147, 148) and merged List (tasks-128 to 135) all match. **TSK-253 is Wrong.** The current Home figure (tasks-149) shows a due card with **Complete** and **Dismiss**, not Reply. tasks-151 is an old figure (about 2018, "UP NEXT" in capitals, old card style) of an "added you to this card" assignment, not a due-soon card. tasks-150 is the same old design. Neither is labelled old. |
| 10 | Filter facts and unevidenced additions | **Partly** | §2.2 now states the keyword rule, Exact match and persistence; U-27, U-28 and U-29 are added. Stale lines still contradict the fix, listed in fix 3 of the remaining fixes below. |

Also still open from the first report:
- **TSK-069** still lists "watch" in the members' card-back header. §2.3 now correctly says the eye shows only when watching, so the item contradicts the text. I mark it Partly.
- **TSK-046** still says all sub-panels have "‹". The §2.2 text has the Print exception, so this is minor.

### New images: what they show

- **The 2026 board figures (tasks-105 to 113) are accurate.**
  - tasks-105 matches: Filter, Custom filters, Group, the dark Complete sprint button, red limit icons on In Progress and Reviewing, collapsed "Done 1", "Subtasks 0/3 ›", "Story Points 10", Parent chips, and a grey icon for an unassigned card.
  - The View settings text matches tasks-106 and tasks-107.
  - tasks-112 shows "Transition to…" and "Planning → In Review".
  - The green ✓ on done cards is visible in tasks-111 and tasks-119.
- **Create figures (tasks-114 to 119) are accurate.** The field list in tasks-115 matches the text, and tasks-118 matches the Configure fields text. The "Assignee" entry in tasks-118 is partly hidden by the open dropdown; the dashed red box is a help-page annotation.
- **Merged List figures (tasks-128 to 135)** are August 2025 announcement renders that still use "Projects" and "issues" wording (pre-"Spaces"). Label them as pre-rename.
  - tasks-134's bulk toolbar shows **selected count, Select all, Edit fields, Change status, Watch options, Delete**. Add these to TSK-244.
- **tasks-147 shows the bottom switcher with text labels: Inbox, Planner, Board, Switch boards.** Cite it for TSK-126, so the names are no longer inferred.
- **tasks-149 (current Home)** also shows "Your Items" ("When you're added to a checklist item, it'll show up here") and Starred / Recently viewed. Cite it for the help-text claim that assigned checklist items appear on Home.
- **tasks-144** shows a Jira-synced list ("Synced from Jira", "My Work") on a Trello board. This is not mentioned in the file. It is optional, but relevant if ArchCRM links tasks to projects.
- **tasks-152** is correctly labelled as 2021.

### Counts per mark (256 items)

| Mark | Original 209 | New 47 (TSK-210–256) | Total |
|---|---|---|---|
| Supported | 203 | 43 | **246** |
| Partly supported | 6 (TSK-024, 036, 037, 069, 192, 209) | 2 (TSK-247, 254) | **8** |
| Not supported | 0 | 0 | **0** |
| Wrong | 0 | 2 (TSK-234, 253) | **2** |

Note on the Partly items: TSK-036 and TSK-037 rely only on the labelled 2022 menu, and TSK-192 and TSK-209 rely only on labelled store art. These are honest, and only a signed-in capture can upgrade them.

### Remaining fixes before building

1. **TSK-253:** reword to "Home 'Up next' shows due cards with **Complete** and **Dismiss**" and cite tasks-149. Mark tasks-150 and tasks-151 as OLD. Reword TSK-254 as old-design evidence, or drop it.
2. **TSK-234:** say child bars follow status colour (tasks-121) while parent and epic bars use the item's own colour (tasks-123).
3. **Remove stale contradictions:**
   - §2.2 Filter step 8, "Exact match is unverified".
   - §8 open questions 1, 2 and 7 (keyword rule, Exact match, Jira create/backlog/timeline are now answered).
   - U-15 and U-20, which say the create dialog, backlog and timeline were "not seen", although they are now evidenced.
   - §2.13: point to U-28 for all six button options.
4. **Label old UI:**
   - tasks-136, 137 and 138: old Trello header.
   - tasks-128 to 135: 2025 pre-rename renders.
   - TSK-247: say the open composer is not shown and rests on U-26.
5. **Small text and item corrections:**
   - §3.5: replace "Due date Apr 16, 2026" with a date that is visible in tasks-119.
   - §3.5c: "Board, 3 issues" should read "5 issues".
   - TSK-069: drop "watch" from the members' header, or say it shows only when watching.
6. **Small additions:**
   - Cite tasks-147 for TSK-126 (labelled switcher).
   - Add the bulk toolbar actions to TSK-244.
   - Optionally note the "Synced from Jira" list in tasks-144.
