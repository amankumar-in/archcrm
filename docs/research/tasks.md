# Tasks and boards: research on the leaders (Trello and Jira Cloud)

**Prepared:** 20 December 2026. **Module slug:** `tasks`. **Checklist ID prefix:** `TSK`.
**Leaders:** Trello (Atlassian) for boards, lists, cards, card back, Inbox, Planner and the extra board views; Jira Cloud (Atlassian) for issue records, list view, search and filters, workflow statuses, board columns with limits, swimlanes, bulk edit, automation and keyboard-driven work. Both companies' phone apps (Trello for iOS and Android, Jira Cloud for iOS and Android) are covered.

## Scope

This file describes what Trello and Jira Cloud really do in the task and board area, screen by screen, so a builder can build the ArchCRM Tasks module from this file alone and a reviewer can audit it item by item. It does not describe ArchCRM. Every checklist item cites at least one screenshot of the leader's real screen in `docs/research/img/`. Behaviour that is documented in vendor text but that no screenshot shows is kept in a separate "Unevidenced" list at the end of the checklist. India and construction-firm adaptations are in their own section and are not part of the leader description.

## How the evidence was gathered and what it cannot show

- **Live, logged-out screens (strongest evidence).** Trello public boards (`trello.com/b/nC8QJJoZ/trello-development-roadmap` and the public template board "Project Management", `trello.com/b/1x4Uql2u`) and the public Jira Cloud sites `hibernate.atlassian.net` and `redhat.atlassian.net`. These were opened in headless Chromium at 1440×900 (and 390×844 phone, 1024×768 tablet), deviceScaleFactor 2. Nothing was signed into, submitted or changed. A logged-out visitor cannot edit, so menus that need an account (Trello list actions, card "Add", Jira transitions, Jira create) are not visible live.
- **Vendor help-centre figures.** Element screenshots of figures on `support.atlassian.com/trello/...`, `support.atlassian.com/jira-software-cloud/...` and Atlassian product pages. These are real product screens chosen by Atlassian, sometimes older designs; the caption says when.
- **App Store and Google Play galleries.** The phone images are Atlassian's store screenshots. They show the real app UI, but inside marketing frames with captions; they are not raw device captures.
- **What could not be captured:** the Jira board, backlog, timeline and create dialog live (anonymous users are redirected to log in or refused; these screens are now covered from Atlassian's own public figures, tasks-105 to tasks-127), the Jira issue "•••" menu (spinner only), Trello Butler rule builder, Trello Cover popover, Trello Butler builder, Trello calendar with cards on it (the template's cards are dated 2019–2020 and paging back 80+ months in the headless browser did not finish), live phone apps.

## 1. Sources checked

| # | URL | Opened how | What it confirmed |
|---|---|---|---|
| S1 | https://trello.com/b/nC8QJJoZ/trello-development-roadmap | Playwright, logged out | Board header, list headers with counts and collapse button, full-image cards, "About this board" modal, view switcher (Board, Table, Calendar, Dashboard, Timeline, Map), full Filter popover, board Menu, Activity panel loading state, collapsed list |
| S2 | https://trello.com/c/DcyJdrlX/1687-advanced-checklists | Playwright | New card back: cover, list chip, share and close buttons, Description, Attachments (Links, Files with "Cover" tag), two-pane "Comments and activity" with "Show details", bottom bar Power-ups / Automations / Comments |
| S3 | https://trello.com/b/1x4Uql2u (template "Project Management") and its `/table`, `/calendar-view`, `/timeline`, `/dashboard`, `/map` URLs | Playwright | Labels, checklist badge 0/6, description badge, attachment badge, image cover, complete cards with green due badges, board-link card, Table/Calendar/Timeline/Dashboard/Map views, Jump to date picker, Day/Week/Month and Day/Week/Month/Quarter/Year menus, group by List/Member/Label/None, "Not scheduled" popover, Archived items, Labels panel with hover tooltip, Print/export/share, keyboard shortcuts dialog, filter keyword and no-match state, dark colour scheme, phone and tablet widths |
| S4 | https://trello.com/c/DQcKXo3O, https://trello.com/c/Fhm3NB3N | Playwright | Card back with Checklist and 0% progress bar; card back with Due date and "Complete" tag; card back at phone width |
| S5 | https://trello.com/shortcuts and the in-board `?` dialog | Playwright text + screenshot | Full Trello shortcut list ("Shortcuts enabled" toggle, bulk select, navigation, copy/move, label number keys, etc.) |
| S6 | https://support.atlassian.com/trello/docs/archiving-and-deleting-cards/ | Help figures | Card "•••" menu (Leave, Move, Copy, Mirror, Make template, Watch, Share, Archive) and quick-edit menu |
| S7 | https://support.atlassian.com/trello/docs/adding-labels-to-cards/ | Help figures + text | "Add to card" popover list, Edit label popover with 30-colour grid, number-key shortcuts |
| S8 | https://support.atlassian.com/trello/docs/adding-dates-to-cards/ | Help figures + text | Dates popover (month grid, Start date, Due date + time, reminder, Save, Remove), Recurring (NEW), badge colours, recurring not available on mobile |
| S9 | https://support.atlassian.com/trello/docs/how-to-use-advanced-checklists-to-set-due-dates/ , /adding-checklists-to-cards/ | Help video frame + text | Checklist items with due date and assignee; Convert to card; Hide checked items |
| S10 | https://support.atlassian.com/trello/docs/what-is-a-card-cover/ | Help figure + text | Full/partial colour and image covers |
| S11 | https://support.atlassian.com/trello/docs/sorting-lists/ , /copying-cards-lists-or-boards/ , /archiving-lists-deleting-lists/ , /change-the-color-of-a-list/ , /collapse-or-expand-a-list/ | Help figures + text | List actions menu (older and newer figures), sort, copy, archive, list colour, collapse |
| S12 | https://support.atlassian.com/trello/docs/creating-template-cards/ , /mirroring-cards/ , /using-custom-fields/ | Help figure + text | Template card banner and "Create card from template"; mirror; Custom Field types and limits |
| S13 | https://support.atlassian.com/trello/docs/trello-inbox/ , /trello-planner/ , /use-trello-planner-on-mobile/ | Help figures + text | Inbox panel beside board, capture sources, Inbox sort and filter; mobile Planner filter sheet |
| S14 | https://support.atlassian.com/trello/docs/map-view/ | Help figure | Map view with pins and Map/Satellite toggle |
| S15 | https://support.atlassian.com/trello/docs/create-and-manage-automations/ , /new-card-back/ | Text only | Automation types (Rule, Scheduled, Due date, Card button, Board button), limits; new card back structure |
| S16 | https://apps.apple.com/us/app/trello-daily-task-tracker/id461504587 (iPhone and `?platform=ipad`) | Gallery element screenshots + text | Trello phone tab bar (Boards, Inbox, Planner, Activity, Account), Inbox, Planner, due notification actions, iPad board; accessibility declarations |
| S17 | https://play.google.com/store/apps/details?id=com.trello | Gallery + text | Android Planner with floating + button, Android Inbox |
| S18 | https://apps.apple.com/us/app/jira-cloud-by-atlassian/id1006972087 | Gallery + text | Jira iOS Home, work item, notifications, project Summary/Board/Calendar/Approvals, dark mode "All work", Reports |
| S19 | https://play.google.com/store/apps/details?id=com.atlassian.android.jira.core | Gallery + text | Android board with "Complete sprint"; column limits and board editing on mobile (description) |
| S20 | https://hibernate.atlassian.net/browse/HHH-1 , /browse/HHH-21509 | Playwright, logged out | Jira Cloud issue view: breadcrumb, title, "+", status button, resolution, automation button, Details panel, Attachments, Linked work items, Activity tabs, History, shortcuts dialog, phone width |
| S21 | https://redhat.atlassian.net/browse/ENTMQST-4029 | Playwright | Details panel close-up, Subtasks table with progress and "•••" menu (Hide done, Bulk edit, View in search) |
| S22 | https://hibernate.atlassian.net/jira/software/c/projects/HHH/list | Playwright | Jira List view: toolbar, Filter popover (Basic/Advanced/JQL), Group menu, column menu, row hover, footer count, phone width |
| S23 | https://hibernate.atlassian.net/issues/?jql=… (several) | Playwright | "All work" navigator, Status chip, JQL editor, no-results copy, split preview panel |
| S24 | https://hibernate.atlassian.net/jira/software/c/projects/HHH/boards | Playwright | 404 state "The view does not exist in this space." (board blocked for anonymous) |
| S25 | https://www.atlassian.com/software/jira/guides/boards/overview , /features/kanban-boards , /features/scrum-boards , /features/automation | Figures | Current Jira board design, card anatomy, scrum sprint header, automation trigger picker |
| S26 | https://support.atlassian.com/jira-software-cloud/docs/configure-columns/ , /configure-swimlanes/ , /configure-quick-filters/ , /edit-multiple-issues/ | Figures + text | Column constraints (min/max), swimlane methods, custom (quick) filters, bulk edit |
| S27 | https://support.atlassian.com/jira-cloud-administration/docs/work-with-issue-workflows/ , https://support.atlassian.com/cloud-automation/docs/create-and-edit-jira-automation-rules/ | Figures | Workflow editor; automation templates |
| S29 | https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/ | Help figures + text | Keyword matches card name or custom field; Any/Exact match; filters persist; "Cards assigned to me"; active filter pill "Filters 2 · Clear all" |
| S30 | https://support.atlassian.com/trello/docs/dashboard-view/ , /timeline-view/ , /calendar-view/ , /collapse-or-expand-a-list/ | Text | Plan gating of views (Premium), bar/pie only on Dashboard, Timeline not on mobile, calendar drag changes due date, only due dates sync, Collapse all lists Standard+ |
| S31 | https://support.atlassian.com/jira-software-cloud/docs/use-keyboard-shortcuts/ | Text | Board `N`/`P` move between columns |
| S32 | Atlassian Community GA post on the modernised software board (August 2026) and https://jirareleases.atlassian.com/announcements/a-faster-more-flexible-board-for-software-teams-1 ; figure images at us.v-cdn.net/6038660/uploads/images/440117…, 440248…, 440247…, 440832…, 440833… | Figures opened directly + text | 2026 board: tabs, Search board, Filter, Custom filters, Group, Complete sprint, column limit icons, collapsed Done column, Subtasks 0/3 on cards, Story Points field on cards, View settings (Hide done after, Show custom filters individually, Column size Fixed/Flexible, Show fields), board "•••" with Start standup / Release, Release dialog |
| S33 | Atlassian Jira product-guide figures https://dam-cdn.atl.orangelogic.com/CDNLink/AT12OH0A.webp , AT12OH0J.webp , AT12OH0G.webp , AT12OH17.webp , AT12OH19.webp , AT12OH15.webp , AT12OH16.webp , AT12EPD1.webp | Figures opened directly | Board view, drag "Transition to…" / "Planning → In Review", board "•••" Stand-up / Configure columns / Manage workflows, timeline bars, inline child create on timeline, dependency "blocks", dark backlog |
| S34 | https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/ | Figures + text | Quick Create (Space, Work type, Title, description, Required/optional chips, Create another, Dock mode, Fall back mode), full form, "•••" Configure fields / Hide unused fields / Always open in this view, Configure fields dialog, loading skeleton |
| S35 | https://support.atlassian.com/jira-software-cloud/docs/manage-dependencies-between-epics-on-the-timeline/ ; https://dam-cdn.atl.orangelogic.com/AssetLink/8a4a00s1570tgh5874q6f5645112c1rt.png ; https://support.atlassian.com/jira-software-cloud/docs/use-your-scrum-backlog/ | Figure + text | Broken dependency "Dates overlap"; backlog Create sprint |
| S36 | https://community.atlassian.com/forums/Jira-articles/We-re-merging-List-and-All-work-one-powerful-view-for-all-teams/ba-p/3090105 | Figures + text | Merged List: inline create, hierarchy toggle, reparenting, inline editing, hide done, grouping, bulk operations toolbar, conditional formatting (Aug 2025) |
| S37 | https://trello.com/guide/create-a-board , https://trello.com/guide/trello-101 | Figures | Trello add-card composer, add-list input, moving a card |
| S38 | https://support.atlassian.com/trello/docs/workspace-table-view/ , /workspace-views/ , /the-home-page/ , /trello-planner/ | Figures + text | Workspace Table and Calendar views, Home page Up next with Reply/Dismiss, Planner split view, drag card to planner, focus time |
| S39 | https://support.atlassian.com/jira-software-cloud/docs/clone-an-issue/ | Figure (2021) | Old issue "•••" menu: Add flag, Connect Slack channel, Change parent, Move, Clone, Delete |
| S28 | support.atlassian.com Jira Cloud iOS/Android docs (manage-your-notifications, manage-your-board, set-a-column-limit, use-dark-mode, switch-between-board-backlog-roadmap-reports-settings) | Text only | Jira mobile tab bar, notification swipe gestures, long-press drag on board, column limits, dark theme path |

Anything in this file not backed by one of these is marked **unverified**.

---

## 2. Screen-by-screen walkthrough: Trello

### 2.1 Board (the main screen)

**Purpose and path.** A board is a set of vertical lists of cards. URL pattern `trello.com/b/<shortId>/<slug>`; each extra view adds a suffix (`/table`, `/calendar-view`, `/timeline`, `/dashboard`, `/map`). A card opened over the board has its own URL `trello.com/c/<shortId>/<number>-<slug>`, so it can be shared and reloaded directly (S2, S4).

![Trello public board: header bar, lists with counts and collapse buttons, full-image cover cards, cards with badge rows. Source S1.](img/tasks-01-trello-board.png)

**Layout by region (desktop, 1440 px wide; S1, S3):**
- **Board header bar** (about 48 px tall, a darker strip in the board's colour): board name at left (bold, editable by members); for a template, a grey "Template" tag after the name (tasks-09); then the **view switcher** button showing the current view's icon and a chevron. At right: member face-pile (round avatars, initials on colour when no photo, "+7" overflow), **Filter** button (three-line icon), **visibility** icon (globe for Public), "•••" **Show menu**.
- **Canvas**: board background (solid colour, gradient or photo) fills the page; lists scroll horizontally, the page itself does not scroll vertically; each list scrolls vertically on its own when it is taller than the window (tasks-01, tasks-08).
- **List** (about 272 px wide, light grey `#f1f2f4`-like panel with rounded corners, 8–12 px gap between lists): header with the list name (bold), a **card count** number, and a **collapse** button (two inward arrows "→←") (tasks-17). For logged-in members a "•••" list menu and "+ Add a card" footer also appear (tasks-75, tasks-94, tasks-95; logged out they are hidden).
- **Card front** (white, rounded, light shadow, 8 px gap): optional cover on top (full image, partial image, full colour or half colour; tasks-18, tasks-93), in the 2025 apps an empty completion circle before the title of open cards (tasks-75, tasks-72), label bars (short coloured pills, no text by default) above the title, title text wrapping to several lines, then a **badge row**: description icon (≡) when the card has a description, checklist badge "☑ 0/6" (done/total), attachment badge with a single count ("📎 2"), comment count, due date badge, member avatars at the right (tasks-17, tasks-18, tasks-19).
- **Complete cards** show a green circle check before the title, the title in grey, and a green due badge (clock + date, e.g. "Jan 10, 2020") (tasks-19).
- **Full-cover cards** put the title in white over the bottom of the image with a dark gradient (tasks-01, "Card Colors & Full Card Covers").
- **Board-link card**: pasting a Trello board link makes a card that shows the board name over a mini preview of that board's lists (tasks-20, "Project Management" card in To Do).

![List anatomy: list name, count "5", collapse button, image cover card, label bars, description and checklist 0/6 badges. Source S3.](img/tasks-17-trello-list-anatomy.png)

![Cover image card with label bar and attachment badge "1", label-only cards. Source S3.](img/tasks-18-trello-list-cover-badges.png)

![Done list: complete cards with green check, greyed titles and green due badges. Source S3.](img/tasks-19-trello-list-due-badges.png)

**Interactions seen or documented:**
- **Hover on a card** draws a 2 px blue focus outline around it (tasks-20). For members a pencil (quick edit) icon appears on hover (help text, S7; figure tasks-87 shows the resulting quick-edit menu).
- **Click a card** opens the card back as a modal over the dimmed board and changes the URL to the card URL (tasks-04, tasks-14).
- **Click a label bar** on any card toggles label names on for the whole board: the bars become wider pills showing the label text ("Copy Request", "Priority", "Design Team", "Trello Tip", "Halp") (tasks-22). Shortcut `;` does the same (S5).
- **Collapse a list**: the collapse button turns the list into a narrow vertical strip with the name written vertically, the count at the bottom and an expand "↔" button at the top (tasks-08). Board menu has "Collapse all lists" (tasks-07). Shortcut `\` toggles (S11, text).
- **Drag and drop** (members): cards between lists and within a list, lists left/right; on the web a dragged card lifts and tilts a few degrees (tasks-97, tasks-138); the store art shows a dashed drop placeholder (tasks-72, tasks-75; marketing illustration). Where exactly the web drop indicator is drawn is unverified.
- **Paste**: Cmd/Ctrl+V on the board creates a card from copied text or a link (S5).
- **"About this board" modal** opens the first time a visitor opens a board that has an About text: yellow grid header, rich text, admin line "Contact your board admin … To view this information again, open the board menu.", primary button "Okay, got it" (tasks-03).

![First-visit "About this board" modal with "Okay, got it". Source S1.](img/tasks-03-trello-about-board-modal.png)

![Collapsed list "Live (Jan-March 2021)" as a vertical strip with count 4. Source S1.](img/tasks-08-trello-list-collapsed.png)

![Hovering a card draws a blue outline; a board-link card shows a mini preview of the linked board. Source S3.](img/tasks-20-trello-card-hover.png)

![Clicking a label toggles label names on for every card. Source S3.](img/tasks-22-trello-label-names-expanded.png)

### 2.2 Board header controls

**View switcher** (icon + chevron after the board name) opens a "Views" popover with a close "×": **Board, Table, Calendar, Dashboard, Timeline, Map**, each with its own icon (tasks-05). The button icon changes to the current view's icon (calendar icon in tasks-11, timeline icon in tasks-12, gauge icon in tasks-13, map pin in tasks-37).

![Views popover: Board, Table, Calendar, Dashboard, Timeline, Map. Source S1.](img/tasks-05-trello-view-switcher.png)

**Filter** (three-line icon) opens a "Filter" popover docked under the button at the right (about 340 px wide, scrolls) (tasks-06, tasks-104). Sections in order, exact text:
1. **Keyword**: text field "Enter a keyword…", helper "Search cards, members, labels, and more."
2. **Members**: "No members" (person icon), "Select members" dropdown (lists board members with checkboxes).
3. **Card status**: "Marked as complete", "Not marked as complete".
4. **Due date**: "No dates" (calendar icon), "Overdue" (red clock), "Due in the next day" (yellow clock), "Due in the next week", "Due in the next month" (grey clocks).
5. **Labels**: "No labels", then the board's first labels as full-width coloured bars with checkboxes, then "Select labels" dropdown for the rest.
6. **Activity**: "Active in the last week", "Active in the last two weeks", "Active in the last four weeks", "Without activity in the last four weeks".
7. Toggle **"Collapse lists with no matching cards"** (off by default).
8. Match mode dropdown **"Any match"**; the help page names the other value "Exact match" (S29).

When a filter is active the Filter button turns into a highlighted pill showing a blue dot and the **number of matching cards** ("0") plus a **"Clear all"** button; hovering the pill shows the tooltip "Clear filters" with the shortcut key `X` (tasks-21). Lists with no matches show the line **"0 cards match filters"** under the list name instead of cards (tasks-23). While a keyword is typed, the Members, Card status, Due date and Activity sections disappear and the Labels section narrows to labels whose name matches (typing "design" left only "Design Team") (tasks-21). The help page says the keyword matches the **card name or a custom field value**, which is why "design" matched 0 cards although two cards carry the "Design Team" label (S29). Help text adds: "Exact match" is the second match mode (Any match = a card meets any chosen option per section; Exact match = all options); quotes search an exact phrase; filters **persist** across refresh, log-out and view changes; `Q` filters to "Cards assigned to me" (also a Members option in the help figure, tasks-142); an active filter shows "Filters 2 · Clear all" in the header (tasks-143) (S29).

![Help figure: Filter popover with "Cards assigned to me" under Members. Source S29.](img/tasks-142-trello-help-filter-board.png)

![Help figure: active filter shows "Filters 2" and "Clear all" in the board header. Source S29.](img/tasks-143-trello-help-active-filters.png)

![Filter popover, top: Keyword, Members, Card status, Due date, Labels. Source S1.](img/tasks-06-trello-filter-popover.png)

![Filter popover, bottom: Labels, Select labels, Activity, "Collapse lists with no matching cards" toggle, "Any match". Source S1.](img/tasks-104-trello-filter-popover-lower.png)

![Keyword typed: header pill with match count 0 and "Clear all", tooltip "Clear filters X", lists read "0 cards match filters", Labels section narrowed to "Design Team". Source S3.](img/tasks-21-trello-filter-keyword-applied.png)

![No-match state for a nonsense keyword: every list shows "0 cards match filters". Source S3.](img/tasks-23-trello-filter-no-matches.png)

**Member face-pile.** Clicking an avatar opens a member card: large photo or initials on a blue header, full name, @username, bio line, "View profile", divider, "View member's board activity" (tasks-25). The "+7" chip lists the remaining members.

![Member popover from the face-pile. Source S3.](img/tasks-25-trello-member-popover.png)

**Board menu** ("•••" Show menu) opens an anchored popover under the "•••" button, titled "Menu", with a close "×" (tasks-07). Logged-out items on a normal board, in order: **About this board**, **Visibility: Public**, **Print, export, and share** | **Labels**, **Activity**, **Archived items** | **Collapse all lists** | **Report abuse**. On a template board the first item reads "About this template" and there is no Activity item (tasks-29). Members also get Settings, Change background, Automation, Power-Ups, Stickers, Make template, Watch, Copy board, Close board (from help text S11, S15; not visible logged out: unverified as a list).

Sub-panels open inside the same popover with a back "‹" and close "×", except "Print, export, and share", which opens as a nested popover with only "×" (tasks-29):
- **Activity**: tabs "All" and "Comments"; while loading it shows a small spinner (tasks-26).
- **Archived items**: search field "Search", a "Lists" button to switch between archived cards and lists, an age group heading "Older than 14 days", archived cards rendered as card fronts (tasks-27).
- **Labels**: search "Search labels…", helper for screen readers "Typing automatically updates the search results below", label bars in colour; hovering a bar shows the tooltip **"Color: orange, title: "One more step""** (tasks-28). Members can create and edit labels here (tasks-91 shows the Edit label popover).
- **Print, export, and share**: "Link to this board" read-only field with the board URL, globe line "Anyone on the internet can see this board. Only board members can edit.", "Print", "Show QR code" (tasks-29). Export as CSV/JSON appears for members (unverified).

![Board menu panel: About this board, Visibility: Public, Print export and share, Labels, Activity, Archived items, Collapse all lists, Report abuse. Source S1.](img/tasks-07-trello-board-menu.png)

![Board menu > Activity, loading state with All / Comments tabs and spinner. Source S1.](img/tasks-26-trello-menu-activity.png)

![Board menu > Archived items: Search, Lists switch, "Older than 14 days" group. Source S3.](img/tasks-27-trello-menu-archived-items.png)

![Board menu > Labels with hover tooltip "Color: orange, title: One more step". Source S3.](img/tasks-28-trello-menu-labels.png)

![Board menu > Print, export, and share: board link, visibility line, Print, Show QR code. Source S3.](img/tasks-29-trello-menu-print-export-share.png)

### 2.3 Card back (card detail, 2025 design)

**Path.** Click a card, press Enter on a selected card, or open its URL. It opens as a centred modal (about 1,000 px wide when the comments pane is open, about 560 px when closed) over the darkened board (tasks-04, tasks-14).

**Header strip:** list name chip at top left ("Live (April-June 2020)", "Project Resources", "Done"); for members it is a dropdown to move the card ("To-Do ⌄" in tasks-89, "List 1 ⌄" in tasks-88). Right side for members: feedback (megaphone), cover (image icon), "•••" actions and close "×"; a watch eye shows only when the viewer watches the card (tasks-86 has it; tasks-88, tasks-89, tasks-96 do not); logged out only share and close are shown (tasks-04). A card with a cover shows the cover across the full width above the header (tasks-04).

**Title row:** a completion circle before the title (empty circle for open cards, green check for complete) (tasks-89 shows the empty circle; tasks-30 the green check). Title is large (about 28 px bold). A card-type icon precedes the title for logged-out viewers (tasks-04).

**Action buttons under the title (members):** "+ Add", "Labels", "Dates", "Checklist", "Members", "Attachment" (which shortcut buttons appear depends on what the card already has) (tasks-88, tasks-89, tasks-96). "+ Add" opens **"Add to card"** with items, each with a one-line description: **Labels** "Organize, categorize, and prioritize"; **Dates** "Start dates, due dates, and reminders"; **Checklist** "Add subtasks"; **Members** "Assign members"; **Attachment** "Attach links, pages, issues, and more"; **Location** "View this card on a map"; **Custom Fields** "Create your own fields". Hovering Labels shows the tooltip "Open labels L" (tasks-88).

**Field blocks (left column), in the order they appear:** Labels (coloured pills, full text) (tasks-15); Dates block "Due date" showing "Dec 18, 2019, 4:03 AM" with a green "Complete" tag (tasks-30); Votes (Power-Up) "Vote" button; Description (rich text with headings and links; long text is clamped with a "Show more ⌄" button) (tasks-15); Custom Fields (e.g. "Priority" dropdown "Select…" and an "Edit" button) (tasks-89); Attachments with sub-groups "Links" (link card with the site favicon) and "Files" (thumbnail, file name, "Added Apr 27, 2020, 7:58 PM", "• Cover" tag when it is the cover, open-in-new-tab icon) (tasks-04); Checklist (title, percentage, progress bar, items) (tasks-14).

**Checklist block:** heading "Checklist" with a check-square icon, percentage "0%" at left of a full-width progress bar, then items each with a square checkbox and text (tasks-14). Members get "Delete" on the checklist, "Hide checked items", "Add an item", an item "•••" with "Convert to card" and "Delete", and on Standard, Premium and Enterprise plans ("advanced checklists") a per-item due date chip (default due time 6 pm) and assignee avatar; assigned items also appear on the member's Home; item due dates notify by email and in-app but not by mobile push yet (tasks-92; S9 text). A pasted multi-line block becomes several items (S9, text).

**Right pane "Comments and activity":** heading with a speech-bubble icon, a "Show details" button (switches between comments only and comments plus activity), then the feed: avatar, bold name, action sentence ("briancervino added this card to Live (April-June 2020)"), linked timestamp "Apr 27, 2020, 7:57 PM" (tasks-04). Members see a "Write a comment…" box at the top with @mention autocomplete (S5: `@` autocompletes members); unverified visually.

**Bottom floating bar:** a small pill-shaped bar below the modal with **Power-ups** (plug icon), **Automations** (lightning), a divider, **Comments** (speech bubble). "Comments" is highlighted when the comments pane is open; clicking it toggles the right pane (tasks-04 open vs tasks-14 closed). At phone width it shows icons only (tasks-31).

**"•••" card actions menu (members):** Leave, Move, Copy, Mirror, Make template, Watch (shows a green check when on), divider, Share, Archive; hovering Archive shows "Archive card C" (tasks-86).

**Template cards:** a banner "This is a Template card." with a blue "Create card from template" button sits above the title (tasks-96).

**Dates popover** (from "Dates"): header "Dates" with close; month grid with «, ‹, month-year, ›, » (jump a year or a month); today underlined, the selected day filled; **Start date** checkbox + date field (placeholder "M/D/YYYY"); **Due date** checkbox + date + time ("6/3/2025", "5:01 PM"); **Recurring** dropdown marked "NEW" (seen value "Daily"; helper "Completing this card automatically sets its due date to the next recurrence"); **Set due date reminder** dropdown (seen values "At time of due date", "None") with the note "Reminders will be sent to all members and watchers of this card."; blue **Save**; grey **Remove** (tasks-89, tasks-90). Recurring dates cannot be set from the phone app (S8 text).

**Due badge colours (S8 text):** grey when more than 24 h away, yellow when due within 24 h, red when due now or overdue by less than 24 h, light pink when overdue longer, green when marked complete. Green complete badges are shown in tasks-19.

**Edit label popover:** back "‹" and "×"; preview of the label; "Title" field; "Select a color" grid of 30 colours in 5 columns × 6 rows (green, yellow, orange, red, purple in subtle/normal/bold, then blue, sky, lime, pink, black); "× Remove color"; blue Save and red Delete (tasks-91). Labels can be applied with number keys 1–0 when a card is hovered (S5).

**Covers:** full or half (partial) size, colour or image; the first uploaded image becomes the cover automatically; covers can be turned off for the board (S10 text; tasks-93 shows the four styles).

![Card back: full-width cover, list chip, title, Description, Attachments (Links, Files with Cover tag), Comments and activity pane with Show details, bottom bar. Source S2.](img/tasks-04-trello-card-back.png)

![Card back with comments pane closed: checklist with 0% progress bar and six items. Source S4.](img/tasks-14-trello-card-back-checklist.png)

![Card back: label pills with text, long description clamped with "Show more". Source S3.](img/tasks-15-trello-card-back-labels.png)

![Complete card: green check before title, Due date block with "Complete" tag. Source S4.](img/tasks-30-trello-card-back-due-complete.png)

![Add to card popover: Labels, Dates, Checklist, Members, Attachment, Location, Custom Fields. Source S7 (help figure).](img/tasks-88-trello-add-to-card-menu.png)

![Dates popover: month grid, Start date, Due date and time, reminder, Save, Remove. Source S8 (help figure).](img/tasks-89-trello-dates-popover.png)

![Recurring due date (NEW) set to Daily, reminder None. Source S8 (help figure).](img/tasks-90-trello-recurring-due-date.png)

![Card "•••" menu: Leave, Move, Copy, Mirror, Make template, Watch, Share, Archive. Source S6 (help figure).](img/tasks-86-trello-card-actions-menu.png)

![Edit label popover with 30-colour grid, Remove color, Save, Delete (older button styling). Source S7 (help figure).](img/tasks-91-trello-edit-label-colours.png)

![Advanced checklist items with due date chips and member avatars. Source S9 (help video frame).](img/tasks-92-trello-checklist-item-dates-members.png)

![Cover styles: none, full colour, partial colour, full image, partial image. Source S10 (help figure).](img/tasks-93-trello-card-cover-examples.png)

![Template card banner with "Create card from template". Source S12 (help figure).](img/tasks-96-trello-template-card.png)

### 2.4 Quick edit (card front)

Members hover a card and click the pencil, right-click the card, or press `E` (S5, S7). The card title becomes an editable field ("Card title" placeholder) with a blue "Save" below it, and a column of light grey buttons appears beside it: **Open card, Edit labels, Change members, Change cover, Edit dates, Move, Copy card, Copy link, Mirror, Archive**; hovering Archive shows "Archive card C" (tasks-87). The rest of the board is dimmed.

![Quick-edit menu beside a card. Source S6 (help figure).](img/tasks-87-trello-quick-edit-menu.png)

### 2.5 List actions menu

Members open "•••" on a list header. Newer figure: popover "List actions": **Add card, Copy list, Move list, Move all cards in this list, Watch** … (rest cropped) (tasks-95). Older 2022 figure shows the full structure: Add card…, Copy list…, Move list…, Watch | Sort by… | Automation: "When a card is added to the list…", "Every day, sort list by…", "Every Monday, sort list by…", "Create a custom rule" (tasks-94). Help text adds "Archive this list", "Archive all cards in this list" and list colour (10 colours, Standard plan and up) (S11). The current full order is unverified.

![List actions (newer design): Add card, Copy list, Move list, Move all cards in this list, Watch. Source S11 (help figure).](img/tasks-95-trello-list-actions-copy.png)

![List actions (OLD 2022 design) with Sort by and list automation shortcuts; the current menu may differ. Source S11 (help figure).](img/tasks-94-trello-list-actions-sort.png)

### 2.6 Table view

URL `/table`. A white panel over the board background with a close "×" at top right (returns to Board). Columns: **Card, List, Labels, Members, Due date**; one row per card across all lists; labels shown as truncated coloured pills ("Cop…", "Prior…"); empty cells show a "·" (tasks-10). Clicking a column header opens a small popover titled with the column name, section "Sorting", items **"Sort ascending"** and **"Sort descending"** (tasks-39). Rows are about 32 px tall. Editing cells inline (change list, labels, members, due date from the cell) is documented for members (unverified visually).

![Table view: Card, List, Labels, Members, Due date. Source S3.](img/tasks-10-trello-table-view.png)

![Table column popover: Sorting, Sort ascending, Sort descending. Source S3.](img/tasks-39-trello-table-column-menu.png)

### 2.7 Calendar view

URL `/calendar-view`. Toolbar: **month-year button** ("Dec 2026 ⌄") that opens a **"Jump to date"** mini-calendar with ‹ › and close (tasks-16); "‹" "Previous month", **"Today"**, "›" "Next month"; range dropdown **Day / Week / Month** (tasks-36; the help page mentions week and month only, the live product also offers Day); at right **"Sync to personal calendar"** (only due dates sync, per help text) (calendar icon) and close "×" (tasks-11). The month grid shows Sun–Sat with day numbers; days outside the month are shaded; today's cell has a blue top bar and light blue fill with the number in blue (tasks-16, tasks-36). Cards with due dates appear as chips in their day; dragging a chip to another day changes its due date (help text; not captured because the template's dated cards are from 2019–2020: unverified visually).

![Calendar month view (paged to Nov 2025, so no today highlight) with Today, range dropdown and Sync to personal calendar. Source S3.](img/tasks-11-trello-calendar-view.png)

![Jump to date mini-calendar. Source S3.](img/tasks-16-trello-calendar-month-picker.png)

![Calendar range dropdown: Day, Week, Month. Source S3.](img/tasks-36-trello-calendar-range-menu.png)

### 2.8 Timeline view

URL `/timeline`. Toolbar: month-year button, ‹ "Previous week", "Today", › "Next week", range dropdown **Day / Week / Month / Quarter / Year** (tasks-33), group-by dropdown **List / Member / Label / None** (tasks-34), close "×". Left column lists the groups (one row per list), each with a blue link "(5) Not scheduled" and a "+" add button. The time grid has one column per day; weekends shaded darker grey; today's column header is blue and underlined (tasks-12). Clicking "(n) Not scheduled" opens a popover titled **"Click and add dates to schedule"** listing the unscheduled cards as small card fronts (tasks-32). Cards with start and due dates appear as bars that can be dragged and resized (help text; unverified visually here).

![Timeline grouped by list with "(n) Not scheduled" links. Source S3.](img/tasks-12-trello-timeline-view.png)

![Not scheduled popover: "Click and add dates to schedule". Source S3.](img/tasks-32-trello-timeline-not-scheduled.png)

![Timeline range menu: Day, Week, Month, Quarter, Year. Source S3.](img/tasks-33-trello-timeline-range-menu.png)

![Timeline group-by menu: List, Member, Label, None. Source S3.](img/tasks-34-trello-timeline-group-menu.png)

### 2.9 Dashboard view

URL `/dashboard`. A two-column grid of chart tiles: **"Cards per list"** (bars per list, hover tooltip "To Do / 6 cards"), **"Cards per due date"** (Complete in green, Due soon, Due later, Overdue, No due date in grey), **"Cards per member"** (including "Unassigned"), **"Cards per label"** (bars in each label's colour) (tasks-13, tasks-38). Members can add tiles; tiles are bar or pie charts only (S30 text).

![Dashboard: Cards per list with hover tooltip, Cards per due date. Source S3.](img/tasks-13-trello-dashboard-view.png)

![Dashboard lower tiles: Cards per member (with Unassigned), Cards per label in label colours. Source S3.](img/tasks-38-trello-dashboard-member-label.png)

### 2.10 Map view

URL `/map`. A Google map fills the panel with a "Map / Satellite" toggle at top left, close "×" at top right, fullscreen control bottom right (tasks-37). Cards that have a Location (Add to card > Location) show as pins; members get "+ Add a card" on the map (tasks-99). With no located cards the map shows a default city with no pins (tasks-37, New York).

![Map view with no located cards: Map/Satellite toggle, no pins. Source S3.](img/tasks-37-trello-map-view-public.png)

![Map view with card pins (help figure). Source S14.](img/tasks-99-trello-map-view.png)

### 2.11 Inbox and Planner (web)

The 2025 Trello adds a personal **Inbox** panel that docks to the left of a board, and a **Planner** (calendar of your own events plus cards). A bottom floating switcher with four icons (Inbox, Planner, Board, Switch boards) toggles the panels (tasks-97). The Inbox panel has a filter icon and "•••", an "Enter a title" field with "Add Card" and "Cancel", and its cards can be dragged out towards the board (tasks-97 shows the card lifted, still over the Inbox; the drop itself is described in help text). Capture sources (S13 text): email forwarding (inbox@app.trello.com, with optional AI summary), Slack, Siri, and Quick add on iOS/Android. Microsoft Teams is not listed on the help page. Inbox sort options Newest first, Oldest first, Alphabetically; filters Keyword, Card Created, Card Status, Due Date; `g` then `i` toggles the Inbox (S13 text).

![Inbox panel beside a board with a card lifted and tilted while dragged (still over the Inbox in this frame); bottom four-icon switcher. Source S13 (help GIF frame).](img/tasks-97-trello-inbox-beside-board.png)

### 2.12 Keyboard shortcuts (Trello)

Pressing `?` on a board opens a "Keyboard shortcuts" modal with a **"Shortcuts enabled"** toggle (on) and close "×"; each entry has a bold name, key caps at right and a paragraph explaining it (tasks-24). Full list (S5): Shift+Click bulk select (then right-click or `E` for bulk actions); arrows or `J`/`K` navigate cards; arrows or `K`/`J` move between card backs; Cmd/Ctrl+C then V copy a card (works across boards); Cmd/Ctrl+X then V move a card; Cmd/Ctrl+V on the board makes a card from text/link; Cmd/Ctrl+V on a card attaches a link; `]` toggle board menu; `B` boards search; `/` search; `C` archive card; `D` due date; `-` add checklist; `E` quick edit; `Esc` close; Cmd/Ctrl+Enter save; `Enter` open card; `F` filter; `L` labels, number keys 1–0 apply the label colours (1 green, 2 yellow, 3 orange, 4 red, 5 purple, 6 blue, 7 sky, 8 lime, 9 pink, 0 black); `;` toggle label names; `M` members; `N` new card after selected; `,` `.` move card to bottom of the adjacent list, `<` `>` to top; `Q` "cards assigned to me"; `S` watch; `Space` assign or unassign yourself; `T` edit title; `V` vote; `X` clear filters; `@` mention autocomplete; `Z` undo; Shift+Z redo; `R` repeat last action; Shift+scroll scroll sideways.

**Conflict between the two shortcut sources.** The in-board `?` dialog (tasks-24, captured 20 December 2026) and the separate public page trello.com/shortcuts disagree. The public page lists label keys 1–6 only, calls `E` "Edit the Card Description", and adds `W` "Toggle Board Sidebar" plus `#` (label) and `^` (position) autocomplete. The in-board dialog's text, captured live, lists label keys 1–0 and calls `E` quick edit. **Decision for this file:** the in-board dialog is treated as current, because it is what the running product shows; the public page looks older. The keys the dialog shows beyond the first five entries are taken from its captured text, not from the image, so they are listed as U-13.

![Trello keyboard shortcuts modal with "Shortcuts enabled" toggle. Source S3/S5.](img/tasks-24-trello-shortcuts-dialog.png)

### 2.13 Automation (Butler) — text only

Opened from the board menu > Automation or the lightning button; types **Rule** (trigger + actions), **Scheduled** (calendar trigger, "Run now"), **Due date** (relative to card due dates), **Card button** and **Board button**; up to 20 actions per automation; an "Advanced" switch allows multi-condition triggers; button options are listed in full (six) in U-28 (S15 text). The list menu exposes list automations ("When a card is added to the list…", "Every day, sort list by…") (tasks-94). No screenshot of the rule builder was found; see "Unevidenced".

---

### 2.14 Creating cards and lists (Trello)

- **Add-card controls (tasks-136, OLD Trello UI):** "+ Add a card" at the bottom of a list; per help text it opens a text box at the end of the list (the open composer is not shown in any figure, U-26). Lists that already have cards show "+ Add another card", with a template icon next to it. Help text (U-26): Enter saves the card and keeps the composer open for the next one; Esc closes it; members can also insert a card between two cards; "Create from template" is offered from the template icon.
- **Add list (tasks-137, OLD Trello UI):** "+ Add another list" at the right end of the board opens a list-name field with an "Add list" button and "×".
- **Moving a card (tasks-138, OLD Trello UI):** a dragged card tilts and floats above the other lists.
- **Other ways to create cards:** paste text or a link onto the board (S5), send an email to the Inbox (S13), or use quick add on the phone (S16).

![OLD Trello UI (pre-2024 header): lists with "+ Add a card" / "+ Add another card"; the open composer is not shown. Source S37 (Trello guide figure).](img/tasks-136-trello-guide-add-cards.png)

![OLD Trello UI: add list name field with "Add list" and ×. Source S37.](img/tasks-137-trello-guide-create-lists.png)

![OLD Trello UI: moving a card between lists, the card tilts while dragged. Source S37.](img/tasks-138-trello-guide-move-card.png)

### 2.15 Cross-board "my work" views (Trello)

- **Workspace views (tasks-140):** in the board switcher, a "Workspace Views" section with "+" offers **Table** and **Calendar** views across several boards. The create form asks for a Title, "View as" (Table or Calendar), Visibility ("Private") and "Select boards". This is a Premium feature.
- **Workspace table (tasks-139):** columns include Members and Due date, with "Save as new view" and a filter button whose tooltip reads "Filter cards F".
- **Workspace calendar (tasks-141):** a Filter panel with a **Boards** section ("Recent boards", "2 boards selected") and a checklist of boards.
- **Home page (tasks-149, tasks-150, tasks-151):**
  - The Home page shows an **"Up next"** feed of cards with due dates, mentions and assignments.
  - On the current Home (tasks-149) a due card offers **Complete** and **Dismiss**; a "Your Items" section says "When you're added to a checklist item, it'll show up here"; Starred and Recently viewed boards sit at the right.
  - OLD figures (about 2018, "UP NEXT" in capitals): an assignment card with Reply and Dismiss (tasks-151) and an inline reply box with "Save · Cancel" (tasks-150).
- **Planner (web, tasks-144, tasks-147, tasks-148):**
  - The Planner opens beside a board in a split view, with a day calendar and the board on the right (tasks-144).
  - Cards can be dragged into the calendar (tasks-147).
  - "Focus time" blocks have a date, a start and end time, and Save (tasks-148).
  - Help text: `g` then `p` opens the Planner; up to 10 Google or Outlook accounts can be connected; linking a card to a time slot does not change its due date.

![Workspace table view: Members, Due date, Save as new view, Filter cards F. Source S38.](img/tasks-139-trello-workspace-table.png)

![Workspace Views in the board switcher: create a Table or Calendar view across boards. Source S38.](img/tasks-140-trello-workspace-views-add.png)

![Workspace calendar filter with a Boards picker ("2 boards selected"). Source S38.](img/tasks-141-trello-workspace-calendar.png)

![Trello Home page with the Up next feed (small, low-resolution figure). Source S38.](img/tasks-149-trello-home-page.png)

![OLD (about 2018) Up next: inline reply to a mention, Save · Cancel. Source S38.](img/tasks-150-trello-home-up-next-reply.png)

![OLD (about 2018) Up next: "added you to this card" with Reply and Dismiss. Source S38.](img/tasks-151-trello-home-due-soon-reply-dismiss.png)

![Planner split view beside a board (GIF frame); the board includes a list "Synced from Jira" / "My Work" with Jira items. Source S38.](img/tasks-144-trello-planner-split-view.png)

![Dragging a card into the Planner (GIF frame, low resolution). Source S38.](img/tasks-147-trello-planner-drag-card.png)

![Focus time block: date, start and end time, Save. Source S38.](img/tasks-148-trello-planner-focus-time.png)

### 2.16 Trello plan requirements (help text, S30, S12, S9, S11, S29)

| Feature | Plan needed |
|---|---|
| Board view, lists, cards, labels, checklists, dates, filters, Inbox | Free |
| Table, Calendar, Timeline, Dashboard, Map views; Workspace views | Premium or Enterprise |
| Custom Fields | Standard or higher |
| Advanced checklists (item due date and assignee) | Standard or higher |
| List colour | Standard or higher |
| "Collapse all lists" | Standard or higher |
| Mirror cards | Paid plans; on Free the same action makes a "link card" |
| Planner focus time | Standard or Premium (S16 text) |
| Timeline on mobile | Not available any more |

The live public boards show these views and features even to logged-out visitors (tasks-05, tasks-10 to tasks-13), so a screenshot does not prove that a feature is free.

---

## 3. Screen-by-screen walkthrough: Jira Cloud

Jira Cloud's current UI calls issues **"work items"** and projects **"spaces"** (seen in labels such as "Search work", "Linked work items", "Spaces /") (tasks-40, tasks-49).

### 3.1 Global shell

Top bar 56 px: "Collapse sidebar" icon, app switcher (9 dots), site logo, wide "Search" field, **"+ Create"** button, Help "?", account/log-in icon. Left sidebar about 300 px: for anonymous users Spaces, Filters, Dashboards, Apps (tasks-40, tasks-49); for signed-in users For you, Recent, Starred, Apps, Plans, Spaces (with recent spaces), Filters, Dashboards, Teams, "Customize sidebar" (tasks-62). Sites can colour the top bar and show their own announcement banner (yellow on Hibernate, green on Red Hat) (tasks-41, tasks-49).

### 3.2 Issue (work item) view

**Path.** `/browse/<KEY>` full page; or a right-hand preview panel from a list/search (`&selectedIssue=<KEY>`) (tasks-57); or a modal from a board (unverified).

**Layout (tasks-40, tasks-41):**
- **Breadcrumb**: "Spaces / <space name> / [parent key with epic icon] / <KEY with type icon>".
- **Title** (24 px, semibold). Under it a **"+"** button "Add or create work related to this <type>" (menu not populated for anonymous users, tasks-46).
- **Main column** sections, each collapsible with a chevron: Description (rich text, code blocks), Attachments with count and tabs **All / Images / Documents / Videos / Other**, table Name / Date added / Size, row "•••" (tasks-40); empty attachments show a dashed box with "Add attachment" (S20 notes); **Linked work items** grouped by relation ("cloned from", "relates to", "required for"), each row: type icon, key (struck through when done), summary truncated, status lozenge with ⌄, assignee avatar, priority icon (tasks-44); **Subtasks** with "•••" menu, progress bar and "0% Done", and an inline table Work / Priority / Story Points / Assignee / Status with sortable headers and a status lozenge dropdown per row (tasks-47, tasks-48); custom field tabs such as "Field Tab" / "SFDC" on some sites (tasks-41).
- **Activity**: segmented tabs **All / Comments / History / Work log**, a sort button ("Newest first"), entries with avatar, name and relative time ("15 years ago"); "Show more comments" button (tasks-43). History rows read "<Name> changed the Status" with "Resolved → Closed" lozenges or "None → …" (tasks-44). Work log empty copy: "No time was logged for this New Feature yet. Logging time lets you track and report on the time spent on the work." (S20 notes).
- **Right column** (about 372 px): **status button** (coloured lozenge-button, e.g. green "Closed ⌄", blue "In Progress ⌄") followed by resolution ("✓ Fixed") and an **Automation** (lightning) button; top-right "•••" More actions (tasks-40, tasks-41). Opening the status button lists the available transitions; for anonymous users it shows "You don't have permission to transition this work item" and "View workflow" (tasks-45). Then the **Details** card (collapsible): Assignee, Reporter, Labels (chips), Priority (icon + name), Components, Fix versions, Sprint, custom fields; empty values show "None"; each label has a hidden "Pin to top. Only you can see pinned fields." control (tasks-42, S20 notes). Below: "Created 22 years ago", "Updated 1 year ago", "Resolved 19 years ago" (relative times, each reveals the full date) (tasks-40).

![Jira issue view: breadcrumb, title, Description, Attachments, Linked work items, Activity; right: status, resolution, automation, Details. Source S20.](img/tasks-40-jira-issue-view.png)

![Issue with parent epic in breadcrumb, custom field tabs, In Progress status (this crop shows no subtasks despite the filename; see tasks-47). Source S21.](img/tasks-41-jira-issue-view-subtasks.png)

![Details panel: Assignee, Reporter, Labels chips, boolean fields. Source S21.](img/tasks-42-jira-details-panel.png)

![Activity tabs All / Comments / History / Work log with comment headers and "Show more comments". Source S20.](img/tasks-43-jira-activity-comments.png)

![History tab: "changed the Status" with old → new lozenges; linked work items rows. Source S20.](img/tasks-44-jira-activity-history.png)

![Status button opened anonymously: permission message and "View workflow". Source S20.](img/tasks-45-jira-status-button.png)

![The "+" add-related menu (empty for anonymous users, search field only). Source S20.](img/tasks-46-jira-add-related-menu.png)

![Subtasks: progress bar "0% Done", table Work / Priority / Story Points / Assignee / Status. Source S21.](img/tasks-47-jira-subtasks-section.png)

![Subtasks "•••": Hide done, Bulk edit, View in search. Source S21.](img/tasks-48-jira-subtasks-actions-menu.png)

### 3.3 Space List view

**Path.** `/jira/software/c/projects/<KEY>/list` (default view of a public space) (tasks-49). Header "Spaces /" and the space name with icon; right: "Give feedback", "Enter full screen". View tabs (anonymous): Reports, **List**, Shortcuts ⌄; signed-in spaces add Summary, Board, Calendar, Timeline, Approvals, Forms, Docs, Attachments, "More" (tasks-62).

**Toolbar:** "Search work" field, assignee avatar stack (unassigned icon, avatars, "+44" opening the full people list), **Filter**, **Group**, "•••" (menu: View work items as a chart, Format rules, Hide done work items, Show hierarchy, Export, Go to all work items, Give feedback) (tasks-49; S22 notes).

**Filter popover:** segmented **Basic / Advanced / JQL**, "Saved filters ⌄"; field list Atlassian Project, Parent, Assignee, Status, Work type, Labels, "+ Add field"; "Clear all"; empty right pane "Select a field to start creating a filter." (tasks-50).

**Group menu:** "Search grouping options" field, fields such as Affects versions, Assignee, Created, Due date, Fix versions, Labels, Priority (the menu also shows the Hibernate site's own custom fields "Epic/Theme", "Agent" and "Community Help Wanted", which are not standard Jira fields); footer "Clear selection" (tasks-51).

**Table:** visible columns Work (with "Expand parent work items" chevron), Assignee, Reporter, Priority, Status (further columns are off-screen in tasks-49 and their names come from the page markup, not the image); rows 40 px; type icon, key (struck through when resolved), summary truncated with "…", avatar + name, priority icon + text, status lozenge with ⌄ (tasks-49). Hovering a column header shows a sort arrow and "•••" with **"Sort lowest to highest" / "Sort highest to lowest" / "Resize column"** (tasks-52). Hovering a row turns it light grey and shows a six-dot drag handle at the left; each cell has inline edit controls (Edit Summary, edit Assignee, Edit Priority, "<status> - Change status") (S22 notes). Footer **"50 of 1000+"** with a refresh icon (tasks-49).

**Merged List (S36).** In August 2025 Atlassian announced that "List" and "All work" are being merged into one List view. The announcement figures show:
- inline "+ Create" rows (tasks-128);
- a hierarchy toggle that shows parents and children nested (tasks-129);
- dragging a row to change its parent (tasks-130);
- inline cell editing (tasks-131);
- "Hide done work items" in the "•••" menu (tasks-132);
- grouping (tasks-133);
- a bulk operations toolbar at the bottom after rows are selected (tasks-134);
- conditional formatting with "Format rules" that colour rows (tasks-135).

The figures are August 2025 renders with the old "Projects" and "issues" wording; they are small, and the feature names come from Atlassian's figure titles and post text.

![Merged List: inline create. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-128-jira-list-inline-create.png)

![Merged List: hierarchy toggle. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-129-jira-list-hierarchy-toggle.png)

![Merged List: reparenting by drag. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-130-jira-list-reparenting.png)

![Merged List: inline editing. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-131-jira-list-inline-editing.png)

![Merged List: hide done items menu. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-132-jira-list-hide-done.png)

![Merged List: grouping. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-133-jira-list-grouping.png)

![Merged List: bulk operations toolbar at the bottom with rows selected. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-134-jira-list-bulk-toolbar.png)

![Merged List: conditional formatting with Format rules panel and coloured rows. (Aug 2025 render, pre-rename "Projects"/"issues" wording). Source S36.](img/tasks-135-jira-list-conditional-formatting.png)

![Jira List view: Search work, avatar filter, Filter, Group, table with status lozenges, footer "50 of 1000+". Source S22.](img/tasks-49-jira-list-view.png)

![List Filter popover: Basic / Advanced / JQL, Saved filters, field list, "Select a field to start creating a filter." Source S22.](img/tasks-50-jira-list-filter-panel.png)

![Group menu with field search and Clear selection. Source S22.](img/tasks-51-jira-list-group-menu.png)

![Column menu: Sort lowest to highest, Sort highest to lowest, Resize column. Source S22.](img/tasks-52-jira-list-column-menu.png)

### 3.4 All work (issue navigator), JQL and saved filters

**Path.** `/issues/?jql=<query>` titled "All work". Filter row: **Basic | JQL** toggle, "Search work", chips **"Space = Hibernate ORM ⌄"** (a set chip is blue), "Assignee ⌄", "Type ⌄", "Status ⌄", "More filters ⌄", "Clear filters" (tasks-53). A chip opens a checklist popover with a search field, an operator selector ("Status = (equals) ⌄"), coloured status lozenges with checkboxes and a count footer "10 of 10" (tasks-54). JQL mode shows a code editor holding e.g. `project = HHH ORDER BY created DESC`, "Syntax help", and a Search button; Enter searches, Shift+Enter adds a line (tasks-55). A condition added through JQL appears as a removable chip ('Summary: "…" ×'). **No results:** headers stay, centred heading "There are no work items here yet" and line "You either don't have any work items or your existing ones don't match your current filters." with no illustration or button (tasks-56). Selecting a row opens a **preview panel** at right titled "Jira work item" with up/down chevrons for previous/next (tooltip "Previous work item"), open in new tab, expand and close; the selected row turns light blue and the chips wrap (tasks-57).

![All work navigator: Basic | JQL, chips Space / Assignee / Type / Status / More filters. Source S23.](img/tasks-53-jira-all-work-navigator-basic.png)

![Status chip popover: operator, status lozenges with checkboxes, "10 of 10". Source S23.](img/tasks-54-jira-navigator-status-chip.png)

![JQL editor with Syntax help. Source S23.](img/tasks-55-jira-navigator-jql.png)

![No results: "There are no work items here yet". Source S23.](img/tasks-56-jira-navigator-no-results.png)

![List with a work item open in the right preview panel, previous/next arrows. Source S23.](img/tasks-57-jira-navigator-split-detail.png)

### 3.5 Board (2026 modernised board)

**Currency warning.** Atlassian rebuilt the software board in 2026: generally available for team-managed spaces in July 2026, and fully rolled out for company-managed single-space boards on 3 December 2026 (S32). The figures tasks-63, tasks-64, tasks-65 and tasks-66 show the **old** board and old board-settings pages ("Projects /", upper-case columns, "Issue count"). tasks-62 is a blurry video frame of the new design. Build from the sharp August 2026 figures (tasks-105 to tasks-113). The live board could not be opened logged out (tasks-59).

**Layout (tasks-105, tasks-111):**
- **Header:** breadcrumb "Spaces / <parent>", then the space name with a people icon and "•••".
- **View tabs, scrum example:** Summary, List, Backlog, **Active sprints**, Reports, Development, Code, Releases, Timeline.
- **View tabs, business example:** Summary, Board, List, Calendar, Capacity (EAP), Timeline, Approvals, Forms, Docs, Attachments, More 6.
- **Toolbar, left:** "Search board", avatar filter, **Filter**, **Custom filters**, **Group**.
- **Toolbar, right:** a dark **"Complete sprint"** button (scrum only), then icon buttons (stand-up, insights chart, view settings, undo, feedback, "•••") (tasks-105).

**Columns:**
- Each column is a rounded panel with the status name in mixed case and a count chip ("To Do 3", "In Progress 2").
- A red gauge icon in a column header marks a column limit. It shows on "In Progress" and "Reviewing" (tasks-105).
- A column can be **collapsed** to a narrow vertical strip showing its name and count ("Done 1") (tasks-105).
- Each column ends with **"+ Create"**.
- A done column can show "See older work items" (tasks-109).

**Cards (tasks-105, tasks-111):**
- Summary text.
- Optional label chips ("Critical", "Team-Atlassian").
- Optional labelled fields, such as "Story Points 10", and a "Parent" dropdown chip in the parent's colour.
- Bottom row: type icon + key, priority icon, and assignee avatar (a grey person icon when unassigned). Cards in done columns also show a green ✓.
- A **"Subtasks 0/3 ›"** row.
- Business boards show due dates such as "Due date Apr 3, 2026" with a red warning triangle (tasks-119).

**Drag and drop (tasks-112):**
- The dragged card lifts and tilts.
- The source column shows a "Transition to…" header and a faded ghost of the card.
- The hovered target column gets a blue border and a header naming the transition ("Planning → In Review").

**View settings (tasks-106, tasks-107):** a right-side panel titled "View settings":
- "Hide done work items after:" dropdown, set to "Never".
- "Show custom filters individually" toggle.
- **"Column size"** with **Fixed** and **Flexible** options: "Choose whether columns keep a fixed width or grow to fill available space". With Flexible, the columns widen to fill the screen (compare tasks-107 with tasks-106).
- **"Show fields"**, with a field search and a toggle per field: Affects versions, Assignee (on), Card cover (on), Category, Components, Confluence items, Created, custom number fields, Development, and more.

**Board "•••" menu:**
- Items: "Stand-up", "Configure columns", "Manage workflows" (tasks-113).
- On a company-managed board the same menu showed "Start standup" and "Release ›", whose submenu has "+ Create version" (tasks-109).
- "Release" opens a dialog: "1 work item will be released from <space>", "Name*", "Release date" (date picker), "Description", and the buttons Release and Cancel (tasks-110).

**Help-text facts for the new board (S32, S26).** Not all of these are visible in the figures; each is also listed as U-25 in the Unevidenced list.
- The old 5,000-card cap is gone; the board scrolls without limit.
- The full Basic / Advanced / JQL filter is available on the board.
- **Custom filters** (formerly quick filters) sit in a dropdown. Up to 5 can be pinned as buttons with "Show custom filters individually".
- Group by assignee, labels, priority, category, epic or subtasks.
- Swimlanes and columns can be collapsed.
- An admin can save the board's default view.
- Column configuration moved to the board's "•••" > "Configure columns".
- The column constraint is now called **"Work item count"** (or "Work item count, excluding subtasks"). Company-managed boards allow a minimum and a maximum; team-managed boards allow a maximum only.
- A red column header means over the maximum; a yellow one means under the minimum.

**Old board settings (OLD design, kept for reference only):** the Columns page with "Column constraints" and Min/Max per column (tasks-65); Swimlanes by Queries with "Expedite" and the undeletable "Everything Else" (tasks-66).

![2026 modernised Jira board (Active sprints): Filter, Custom filters, Group, Complete sprint, column limit icons, collapsed Done column, Subtasks 0/3 and Story Points on cards. Source S32 (Atlassian, Aug 2026).](img/tasks-105-jira-new-board-active-sprint.png)

![New board View settings with Column size Fixed: Hide done work items after, Show custom filters individually, Show fields toggles. Source S32.](img/tasks-106-jira-new-board-view-settings-fixed.png)

![Same board with Column size Flexible: the columns widen. Source S32.](img/tasks-107-jira-new-board-view-settings-flexible.png)

![Company-managed board "•••": Start standup, Release > + Create version; Done column "See older work items". Source S32.](img/tasks-109-jira-new-board-more-menu-release.png)

![Release dialog from the board: Name*, Release date, Description, Release / Cancel. Source S32.](img/tasks-110-jira-board-release-dialog.png)

![Jira product-guide board view (business space): columns with counts, + Create, Parent chips, avatars. Source S33.](img/tasks-111-jira-guide-board-view.png)

![Dragging a card: source column "Transition to…", target column "Planning → In Review" highlighted, tilted card. Source S33.](img/tasks-112-jira-guide-move-across-statuses.png)

![Board "•••": Stand-up, Configure columns, Manage workflows. Source S33.](img/tasks-113-jira-guide-configure-column.png)

![OLD: blurry video frame of the new board design. Source S25.](img/tasks-62-jira-help-board-view.png)

![OLD board design: card anatomy with an estimate pill. Source S25.](img/tasks-63-jira-help-kanban-board.png)

![OLD scrum board: "4 days remaining", "Complete sprint". Source S25.](img/tasks-64-jira-help-scrum-board.png)

![OLD board settings > Columns: "Issue count" constraint, Min/Max per column. Source S26.](img/tasks-65-jira-help-columns-statuses-settings.png)

![OLD board settings > Swimlanes: Queries, Expedite, Everything Else. Source S26.](img/tasks-66-jira-help-swimlanes-settings.png)

### 3.5a Create a work item (Jira)

**Entry points:**
- The top-bar **"+ Create"** button (shortcut `C`).
- "+ Create" at the bottom of a board column.
- "+ Create" rows in the list (tasks-128).
- Inline create on the timeline (tasks-122).

Clicking Create first shows the dialog as a grey **skeleton** while it loads. The "Create another" checkbox and the Create button are already drawn (tasks-119).

**Quick Create (the default, tasks-114).** A wide, short dialog:
- **Top row:** a **Space** chip (space icon + key, e.g. "VGD"), a divider, then a **Work type** chip ("Epic"). At the right: **Dock mode**, **Fall back mode** (opens the full form) and "×".
- **Title:** a large field for the summary.
- **Description:** "Add a description or type / for actions and Rovo".
- **Chip row:** "Required" followed by up to **3 required-field chips** (e.g. "Labels"), a divider, then optional chips (assignee "Automatic", "Parent", "Due date").
- **Footer:** a **"Create another"** checkbox and a blue **Create** button.

**Full form (tasks-115).** A tall panel:
- **Header:** minimise "_", dock, collapse, "•••" and "×".
- **Body:** Title and description, then every field of the work type stacked with icons: Status ("To Do"), Classification Level, Epic Name, Components, an Attachment drop zone ("Drop files to attach or Browse"), Reporter (pre-filled), Linked work items, Fix versions, Assignee ("Automatic"), Priority ("Minor"), Labels, Parent (a red * marks it required), Sprint, Story Points, Due date, Start date, and more.
- **Footer:** "Create another" and Create.

**Form "•••" menu (tasks-117):**
- "Configure fields".
- "Hide unused fields" (a toggle, on).
- "Always open in this view" (a toggle, off).

**Configure fields dialog (tasks-118):**
- The line "Select the fields that you want to see on your work item".
- A dropdown with "All fields" and "Custom fields".
- A two-column checklist of fields: Assignee, Description, Priority, Stack rank, Story point estimate, Sprint, Parent, Time tracking, Labels, Team, Start date, Due date, Fix versions, Atlassian Project, Attachment, Linked work items, Restrict to, Flagged.
- Cancel and Apply.

**Help text (S34):** dock mode docks the dialog at the bottom right so you can keep working. An admin can make the simple (Quick) create the default.

![Jira Quick Create, annotated: Space, Work type, Title, Description, Required fields (up to 3), Optional fields, Create another, Dock mode, Fall back mode. Source S34.](img/tasks-114-jira-quick-create.png)

![Jira full create form with all fields and Create another. Source S34.](img/tasks-115-jira-full-form-create.png)

![Create form "•••": Configure fields, Hide unused fields, Always open in this view. Source S34.](img/tasks-117-jira-create-more-menu.png)

![Configure fields dialog: All fields / Custom fields, field checklist, Cancel / Apply. Source S34.](img/tasks-118-jira-create-configure-fields-dialog.png)

![Create dialog loading skeleton over a board, with Create another and Create already shown. Source S34 (GIF frame).](img/tasks-119-jira-create-dialog-loading.png)

### 3.5b Timeline (Jira)

**Layout (tasks-121):**
- Space tabs with **Timeline** selected.
- Toolbar: "Search timeline", avatar filter, "Filter ⌄", view settings and refresh icons.
- **Left:** a table with a select-all checkbox and the columns **Work** (expand chevrons on parents; keys struck through when done), **Status** (a progress bar for parents, a lozenge dropdown for children) and **Assignee**.
- **Right:** month columns (August to November), with the current period shaded and a vertical blue **today line**.
- Each item is a horizontal bar coloured by status category: grey for to-do, blue for in progress, green for done (tasks-121, tasks-123).

**Inline create (tasks-122):** under an expanded parent, a row with a type picker, the placeholder "What needs to be done?" and a "Create ↵" button adds a child directly on the timeline.

**Dependencies (tasks-124, tasks-125):**
- Bars carry a link icon, and a curved line joins dependent bars.
- The dependency card reads "<item>, Due date …", then "blocks", then "<item>, Start date …".
- When the dates overlap, the line turns red and the card warns "Dates overlap" (tasks-125, an older roadmap design).
- Help text (S35): drag from a bar end onto another item to create a "blocks" dependency. Dependencies work within one space only.

![Jira timeline: Work / Status / Assignee table, month bars, today line. Source S33.](img/tasks-121-jira-timeline-view.png)

![Timeline inline child create "What needs to be done?" and status dropdowns. Source S33.](img/tasks-122-jira-timeline-add-items.png)

![Timeline with sprint rows and coloured bars. Source S33.](img/tasks-123-jira-timeline-interactive.png)

![Dependency card: "blocks" between two items with a due date and a start date. Source S33.](img/tasks-124-jira-timeline-dependency.png)

![Broken dependency: red connector and "Dates overlap" (older roadmap design). Source S35.](img/tasks-125-jira-timeline-broken-dependency.png)

### 3.5c Backlog (Jira)

**Layout (tasks-126):** this is an older marketing figure, in dark mode, with "issues" wording.
- A "Backlog" title, search, avatar filter, and "Epic", "Label" and "Type" filters.
- A **sprint section** ("Board", "5 issues") and a **Backlog section** ("Backlog", "8 issues").
- Each row shows type icon, key, summary, a coloured epic chip, status, estimate and avatar.
- Section headers show status-count chips.
- At the right, an **Insights** panel: workload by type, backlog breakdown, and sprint progress ("74% 26% 0%").

**Create sprint (tasks-127):**
- A collapsed sprint "Alpha Squad Sprint 10, 1 issue" with a greyed "Start sprint" button and "•••".
- The Backlog section shows "Create sprint", and "+ Create issue" at the bottom.

**Help text (S35):** drag items between the sprint and the backlog; drag the divider; use the epic panel; "+ Create work item" in each section.

![Jira backlog with sprint and Backlog sections and the Insights panel (older, marketing, dark). Source S33.](img/tasks-126-jira-backlog.png)

![Backlog "Create sprint" and "+ Create issue" (older figure). Source S35.](img/tasks-127-jira-backlog-create-sprint.png)

### 3.5d Work item actions menu (old figure)

The only figure found of the work item "•••" menu is from 2021: Add flag, Connect Slack channel, Change parent, Move, Clone, Delete, Actions menu (tasks-152). The current menu could not be opened logged out.

![OLD (2021) work item "•••" menu: Add flag, Connect Slack channel, Change parent, Move, Clone, Delete. Source S39.](img/tasks-152-jira-clone-actions-menu-2021.png)

### 3.6 Workflow editor and automation

**Workflow editor** (tasks-67): toolbar to add a To-do status, In-progress status, Done status, Transition, Rule; "Update workflow" / "Discard changes"; a diagram of statuses joined by named transitions (START → Create → TO DO → "Start work" → IN PROGRESS …, "ANY STATUS" → DONE/ABANDONED); a Transition side panel with Name and Rules ("Restrict transition", "Validate details", "Perform actions"); minimap with zoom; "Used in 2 projects". Statuses fall in three categories shown by colour: grey to-do, blue in-progress, green done (tasks-67, tasks-54 colours).

**Automation** (tasks-68, tasks-69): rule builder with "Rule details", "When: New trigger – Select an event or schedule.", "Add component"; trigger picker with Recommended items (Field value changed, Issue commented, Issue created, Issue transitioned). Automation home has tabs Rules, Audit log, Templates, Usage; templates include "When all sub-tasks are done → move parent to done", "When parent is done → move all sub-tasks to done", and auto-assign on transition (tasks-69).

![Workflow editor with statuses, transitions and Transition rules panel (annotated help figure, "issue" wording). Source S27 (help figure).](img/tasks-67-jira-help-workflow-editor.png)

![Automation trigger picker (older builder design with "Issue" wording). Source S25.](img/tasks-68-jira-help-automation-trigger.png)

![Automation templates incl. sub-task/parent rules. Source S27 (help figure).](img/tasks-69-jira-help-automation-templates.png)

### 3.7 Jira keyboard shortcuts

`?` opens a two-column "Keyboard shortcuts" modal with sections Global shortcuts, Navigating work items, Work item actions, a "Keyboard shortcuts" on/off toggle and "Close" (tasks-58). Global (as shown in the dialog): `/` quick search, `Esc` close drawer, `C` create, `?` shortcuts, `G` `I` find work items, `G` `P` browse to a space, `[` toggle sidebar, `H` help, Cmd+K command palette. Navigating: `O` open selected, `J` next, `K` previous, `Z` fullscreen, `N`/`P` next/previous activity in the work item (on boards the help page gives `N`/`P` as next/previous column; S31), `F` focus search, `U` search, `T` switch filter view, `Y` order by, `S` share search. Work item actions: Shift+C create child, Shift+K link existing, `A` assign, `M` comment, `W` watch, `L` labels, `.` actions menu, `I` assign to me, `D` change status, `Q` log work, Shift+S share.

![Jira keyboard shortcuts modal. Source S20.](img/tasks-58-jira-keyboard-shortcuts.png)

### 3.8 Error and permission states (Jira)

- Unknown view inside a space: illustration of two explorers with a map, heading "We can't find the page you're looking for", line "The view does not exist in this space.", "Error code: 404", blue button **"Go to the default view"** (tasks-59).
- No permission to transition: message inside the status dropdown (tasks-45).
- Create without permission: dialog "You are not authorized to perform this operation. Please log in." (S20 notes; no screenshot kept, see Unevidenced).

![404 state inside a space with "Go to the default view". Source S24.](img/tasks-59-jira-view-not-found.png)

### 3.9 Bulk edit (text, S26)

Up to 1,000 work items; select with checkboxes, Cmd/Ctrl-click or Shift-click in the list, then "Edit" opens a bulk-edit side panel; per field "Keep as is", "Add new", "Find and remove", "Replace all", "Remove all"; then Next → confirmation → Confirm. From the board: right-click or "•••" → "Bulk change". The subtasks menu entry "Bulk edit" is shown in tasks-48. Trello's equivalent is Shift+Click bulk select with a bulk actions menu (tasks-24).

---

## 4. Phone apps, tablet and dark mode

### 4.1 Trello phone app (iOS and Android)

- **Bottom tab bar:** **Boards, Inbox, Planner, Activity, Account** (avatar). Both iOS and Android show the selected tab with a pill highlight (tasks-71, tasks-76); Android shows an unread red dot on Activity (tasks-76).
- **Inbox:** title "Inbox" with a count ("Inbox 8", "Inbox 30"), on iOS filter, complete-circle and "•••" icons (tasks-70) and on Android a refresh-style icon (tasks-77), a blue "+"; cards show a completion circle at left, source icons (Gmail, Slack, Confluence), clock/due, description and checklist badges, and red overdue date badges ("JUN 13"); complete cards show a filled check (tasks-70, tasks-74, tasks-77).
- **Planner:** agenda by day with the selected day in a filled circle; calendar events from Google/Outlook, "Focus time" blocks that hold linked cards, dashed "Suggested Focus Time" blocks with a "+" button, a current-time line; Android has a purple floating "+" button bottom right and a "You have 30m free" hint (tasks-71, tasks-76). A "Show cards due when" sheet has toggles "Cards are assigned to me" and "Cards from personal boards" (both on) and per-board rules (tasks-98).
- **Boards on phone:** one list fills most of the width; dragging a card shows a dashed placeholder; complete cards have green checks; "+ Add a card" at list bottom (tasks-72; a marketing illustration, not a raw app capture). iPad shows three lists side by side with image covers and "+ Add card" next to an image icon (tasks-75).
- **Due notifications** (marketing illustration): push "Card Due – Approve budgets in inbox is due in 4 minutes" with long-press actions **"Change Due Date", "Complete Due Date", "Clear Due Date"** (tasks-73).
- **Differences from desktop (S8, S12, S13 text):** recurring due dates cannot be set up on mobile; mirroring is done by pasting a card URL as a new card title; Planner board rules are read-only on mobile. Card swipe gestures: not documented (unverified).
- **Mobile web (390 px):** the logged-out board keeps the same lists and horizontal scroll, with the header shrunk to board name (truncated), Template tag, view switcher, filter and "•••" (tasks-02); the card back becomes a near-full-width sheet with the bottom bar reduced to three icons (tasks-31).

![Trello iPhone Inbox (store image). Source S16.](img/tasks-70-trello-ios-inbox.png)

![Trello iPhone Planner with tab bar Boards, Inbox, Planner, Activity, Account. Source S16.](img/tasks-71-trello-ios-planner-tabbar.png)

![Trello iPhone list with drag placeholder and complete checks (stylised marketing illustration). Source S16.](img/tasks-72-trello-ios-my-work-list.png)

![Due notification with Change / Complete / Clear Due Date actions (stylised marketing illustration). Source S16.](img/tasks-73-trello-ios-due-notification.png)

![Inbox with a red date badge "JUN 13" and completion circles (stylised marketing illustration; the file name says checklist but it shows a plain Inbox). Source S16.](img/tasks-74-trello-ios-inbox-checklist.png)

![Trello iPad board. Source S16.](img/tasks-75-trello-ipad-board-lists.png)

![Trello Android Planner with floating + button and pill tab highlight. Source S17.](img/tasks-76-trello-android-planner-fab.png)

![Trello Android Inbox with complete card. Source S17.](img/tasks-77-trello-android-inbox.png)

![Trello mobile Planner filter sheet "Show cards due when". Source S13 (help figure).](img/tasks-98-trello-mobile-planner-filter.png)

![Trello board at phone width (mobile web, logged out). Source S3.](img/tasks-02-trello-mobile-web-board.png)

![Trello card back at phone width. Source S4.](img/tasks-31-trello-mobile-web-card.png)

### 4.2 Jira Cloud phone app (iOS and Android)

- **Tab bar:** **Home, Projects, All work, Dashboards, Notifications** (S28 text; icons in tasks-84).
- **Home:** site switcher avatar, "+" create at top right, greeting, Search, "Quick access" tiles (projects, boards, dashboards, filters) with "Edit", "Recent items" (tasks-78).
- **Work item:** back, share, watch (eye), "•••"; breadcrumb; title with assignee avatar; status dropdown button ("Done ⌄", green); collapsible "Details" (Description, Assignee, Priority) and "Pinned fields" (tasks-79).
- **Notifications:** gear, chips "Direct" and "Unread", "•••", grouped "Today"; each item shows work item name and key, actor line ("Amanda mentioned you in a comment"), comment text, **"Reply"**, reactions, time, unread dot (tasks-80). Gestures: swipe right to mark read/unread, swipe left to clear (S28 text).
- **Project:** tabs Summary / Board / Calendar / Forms / Approvals / Timeline / Reports / Releases; Summary has stat cards ("8 done in the last 7 days", "23 updated", "13 created", "2 due in the next 7 days") and a priority breakdown chart (tasks-81, tasks-84); Approvals cards with "Approve" and "Decline" (tasks-82).
- **Board (Android):** board picker, filter, backlog and "⋮" icons; column header with count and "⋮"; **"Complete sprint"** summary card (tasks-85). Long-press a card to drag it; swipe across columns to reach "Add column"; column "⋮" offers move, delete, set column limit (S28 text).
- **All work:** filter dropdown "My open work items ⌄", segmented **Detailed / List**, items grouped Today / Yesterday (tasks-83, dark).
- **Mobile web (390 px):** single-column issue view with the Details panel pushed below (tasks-60); list view keeps only the Work column and scrolls sideways, toolbar becomes icons (tasks-61).

![Jira iOS Home. Source S18.](img/tasks-78-jira-ios-home.png)

![Jira iOS work item with status button and collapsible Details. Source S18.](img/tasks-79-jira-ios-work-item.png)

![Jira iOS Notifications with Direct/Unread chips and Reply. Source S18.](img/tasks-80-jira-ios-notifications.png)

![Jira iOS project Summary with stat cards. Source S18.](img/tasks-81-jira-ios-project-summary.png)

![Jira iOS Approvals with Approve / Decline. Source S18.](img/tasks-82-jira-ios-approvals.png)

![Jira iOS dark mode "All work", Detailed / List. Source S18.](img/tasks-83-jira-ios-dark-all-work.png)

![Jira iOS Reports tab and bottom tab bar icons. Source S18.](img/tasks-84-jira-ios-reports-tabbar.png)

![Jira Android board with Complete sprint card (OLD Android design with "issues" wording and an older tab bar). Source S19.](img/tasks-85-jira-android-board-complete-sprint.png)

![Jira issue HHH-21509 at phone width (web): one column, title, status, description; the details panel is not in the first screen. Source S20.](img/tasks-60-jira-phone-issue-view.png)

![Jira list view at phone width (web). Source S22.](img/tasks-61-jira-phone-list-view.png)

### 4.3 Tablet

At 1024 px the Trello board shows about three and a half lists with the same header (tasks-103). The Trello iPad app shows three lists (tasks-75). No separate tablet layout was found for Jira beyond the store's iPad images (not kept).

![Trello board at 1024 px. Source S3.](img/tasks-103-trello-tablet-width-board.png)

### 4.4 Dark mode

Trello follows the system colour scheme even for logged-out visitors: with `prefers-color-scheme: dark` the lists turn near-black, cards dark grey with light text, label colours deepen, while the board background stays as set (tasks-35). Jira Cloud web did **not** change for anonymous users (S20 notes); the Jira phone app has a dark theme (avatar > Settings > Theme > Dark) shown in tasks-83.

![Trello board in dark colour scheme (logged out). Source S3.](img/tasks-35-trello-dark-scheme-board.png)

---

## 5. Customisation the leaders offer

| Area | Trello | Jira Cloud |
|---|---|---|
| Statuses / workflow | Lists are the statuses; any number, any names, reorder by drag, colour per list (Standard+) (tasks-01, S11) | Workflow editor with statuses in To-do / In-progress / Done categories and named transitions with rules (tasks-67); board columns map to statuses (tasks-65) |
| Fields | Labels (30 colours + colourless, named) (tasks-91, tasks-28); Custom Fields: Checkbox, Date, Dropdown, Number, Text; max 50 per board (S12 text); Location (tasks-88) | Field layouts per space; custom fields shown in Details or tabs (tasks-41, tasks-42); pin fields per user (S20 notes) |
| Views | Board, Table, Calendar, Dashboard, Timeline, Map (tasks-05) | Summary, Board, List, Calendar, Timeline, Approvals, Forms, Docs, Reports (tasks-62, tasks-49) |
| Filters | Board filter popover with keyword, members, status, due, labels, activity, any/exact match (tasks-06, tasks-104) | Basic chips, Advanced, JQL, saved filters (tasks-50, tasks-53, tasks-55); board custom filters (S26) |
| Grouping | Timeline group by List / Member / Label / None (tasks-34) | List Group menu by any field (tasks-51); board swimlanes by query, story, assignee, epic (tasks-66) |
| Limits | No list (WIP) limit found in Trello help (absence claim, unverified) | Column limits (red gauge icon on the 2026 board, tasks-105; min/max in OLD settings, tasks-65; "Work item count") |
| Templates | Board templates (tasks-09), card templates (tasks-96) | Automation templates (tasks-69) |
| Automation | Rules, scheduled, due-date, card and board buttons; list automations (tasks-94; S15) | Rule builder with triggers, conditions, actions; audit log (tasks-68, tasks-69) |
| Permissions | Board visibility (Public shown, tasks-07); members vs viewers ("Only board members can edit", tasks-29) | Transition permissions (tasks-45); create permission (Unevidenced) |
| Appearance | Board background, covers, label names toggle, dark mode (tasks-22, tasks-35, tasks-93) | Site colours (tasks-49), dark theme in mobile app (tasks-83) |


---

## 6. Checklist

Each item is one behaviour a tester can perform in the running product and mark **Pass / Fail / Partial / Out of scope**. "T" items come from Trello, "J" from Jira, "T+J" from both. Every item cites the screenshot(s) that show the leader doing it. Items that only vendor text supports are in section 6.14.

### 6.1 Board canvas and lists (Trello)

- [ ] **TSK-001** (T) A board shows its lists side by side as vertical columns that scroll horizontally as a group. Evidence: img/tasks-01-trello-board.png, img/tasks-09-trello-template-board.png
- [ ] **TSK-002** (T) Lists sit side by side with the board header above them; each list is a separate panel that can hold more cards than fit on screen (per-list scrolling is a motion check for the tester). Evidence: img/tasks-01-trello-board.png, img/tasks-08-trello-list-collapsed.png
- [ ] **TSK-003** (T) Each list header shows the list name in bold and the number of cards in the list. Evidence: img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-004** (T) Each list header has a collapse button (inward arrows) at the right. Evidence: img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-005** (T) Collapsing a list turns it into a narrow vertical strip with the name written vertically, the card count at the bottom and an expand button at the top. Evidence: img/tasks-08-trello-list-collapsed.png
- [ ] **TSK-006** (T) The board menu offers "Collapse all lists". Evidence: img/tasks-07-trello-board-menu.png
- [ ] **TSK-007** (T) Lists are light grey rounded panels with a gap between them, drawn over the board background. Evidence: img/tasks-17-trello-list-anatomy.png, img/tasks-01-trello-board.png
- [ ] **TSK-008** (T) The board background can be a gradient or colour that fills the whole canvas behind the lists. Evidence: img/tasks-09-trello-template-board.png, img/tasks-01-trello-board.png
- [ ] **TSK-009** (T) Members see a "+ Add a card" / "+ Add another card" control at the bottom of every list. Evidence: img/tasks-136-trello-guide-add-cards.png, img/tasks-93-trello-card-cover-examples.png
- [ ] **TSK-010** (T) Logged-in members see a "•••" list actions button in each list header. Evidence: img/tasks-95-trello-list-actions-copy.png, img/tasks-75-trello-ipad-board-lists.png
- [ ] **TSK-011** (T) Visitors who cannot edit see no add-card or list-menu controls. Evidence: img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-012** (T) A board with an About text shows an "About this board" modal with rich text, an admin line and "Okay, got it"; the modal text says it can be reopened from the board menu, and the menu has "About this board". Evidence: img/tasks-03-trello-about-board-modal.png, img/tasks-07-trello-board-menu.png

### 6.2 Card front (Trello)

- [ ] **TSK-013** (T) A card front shows label bars (colour only, no text) above the title. Evidence: img/tasks-17-trello-list-anatomy.png, img/tasks-18-trello-list-cover-badges.png
- [ ] **TSK-014** (T) Clicking a label bar switches every card on the board to show label names in the pills. Evidence: img/tasks-22-trello-label-names-expanded.png, img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-015** (T) Card titles wrap onto several lines on the card front. Evidence: img/tasks-18-trello-list-cover-badges.png, img/tasks-20-trello-card-hover.png
- [ ] **TSK-016** (T) A card with a description shows a description icon (≡) in its badge row. Evidence: img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-017** (T) A card with a checklist shows a checklist badge with done/total, e.g. "0/6". Evidence: img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-018** (T) A card with attachments shows a paperclip badge with the attachment count. Evidence: img/tasks-18-trello-list-cover-badges.png, img/tasks-01-trello-board.png
- [ ] **TSK-019** (T) A card with an image cover shows the image across the full card width above the labels and title. Evidence: img/tasks-18-trello-list-cover-badges.png
- [ ] **TSK-020** (T) A full-size image cover puts the title in white on the image with a dark gradient at the bottom. Evidence: img/tasks-01-trello-board.png, img/tasks-93-trello-card-cover-examples.png
- [ ] **TSK-021** (T) Covers can also be a solid colour, full or partial (half) height. Evidence: img/tasks-93-trello-card-cover-examples.png
- [ ] **TSK-022** (T) A complete card shows a green check circle before its title and the title in grey. Evidence: img/tasks-19-trello-list-due-badges.png
- [ ] **TSK-023** (T) A complete card's due date badge is green with a clock icon and the date (e.g. "Jan 10, 2020"). Evidence: img/tasks-19-trello-list-due-badges.png
- [ ] **TSK-024** (T) A card with a past due date shows a red date badge (live complete cards show green badges for comparison). Evidence: img/tasks-74-trello-ios-inbox-checklist.png, img/tasks-19-trello-list-due-badges.png
- [ ] **TSK-025** (T) A card whose title is a pasted board link shows that board's name and a mini preview of its lists. Evidence: img/tasks-20-trello-card-hover.png
- [ ] **TSK-026** (T) Hovering or focusing a card draws a blue outline round it. Evidence: img/tasks-20-trello-card-hover.png
- [ ] **TSK-027** (T) Clicking a card opens its card back as a modal over the dimmed board; the card has its own shareable URL (the share button is in the card header). Evidence: img/tasks-04-trello-card-back.png, img/tasks-14-trello-card-back-checklist.png
- [ ] **TSK-028** (T) Assigned members appear as round avatars on a Trello card front. Evidence: img/tasks-87-trello-quick-edit-menu.png

### 6.3 Drag and drop and quick edit (Trello)

- [ ] **TSK-029** (T) A card can be dragged to another list; while dragged it lifts and tilts above the other cards. Evidence: img/tasks-138-trello-guide-move-card.png, img/tasks-97-trello-inbox-beside-board.png
- [ ] **TSK-030** (T) A card in the Inbox panel can be picked up and dragged towards the board. Evidence: img/tasks-97-trello-inbox-beside-board.png
- [ ] **TSK-031** (T) Quick edit makes the card title editable in place with a "Save" button (opened by right-click, pencil or E per help text). Evidence: img/tasks-87-trello-quick-edit-menu.png
- [ ] **TSK-032** (T) Quick edit lists, in order: Open card, Edit labels, Change members, Change cover, Edit dates, Move, Copy card, Copy link, Mirror, Archive. Evidence: img/tasks-87-trello-quick-edit-menu.png
- [ ] **TSK-033** (T) Hovering "Archive" in quick edit shows a tooltip naming the shortcut "C". Evidence: img/tasks-87-trello-quick-edit-menu.png, img/tasks-86-trello-card-actions-menu.png
- [ ] **TSK-034** (T) Quick edit dims the rest of the board. Evidence: img/tasks-87-trello-quick-edit-menu.png

### 6.4 List actions (Trello)

- [ ] **TSK-035** (T) The list "•••" opens a "List actions" popover starting Add card, Copy list, Move list, Move all cards in this list, Watch. Evidence: img/tasks-95-trello-list-actions-copy.png
- [ ] **TSK-036** (T) List actions include "Sort by…" (seen only in the OLD 2022 menu). Evidence: img/tasks-94-trello-list-actions-sort.png
- [ ] **TSK-037** (T) List actions include list automation shortcuts ("When a card is added to the list…", "Every day, sort list by…", "Every Monday, sort list by…", "Create a custom rule") (seen only in the OLD 2022 menu). Evidence: img/tasks-94-trello-list-actions-sort.png

### 6.5 Board header, views and menu (Trello)

- [ ] **TSK-038** (T) The board header shows the board name at the left and, for templates, a "Template" tag. Evidence: img/tasks-09-trello-template-board.png
- [ ] **TSK-039** (T) The view switcher button shows the current view's icon; clicking it opens "Views" with Board, Table, Calendar, Dashboard, Timeline, Map. Evidence: img/tasks-05-trello-view-switcher.png, img/tasks-11-trello-calendar-view.png
- [ ] **TSK-040** (T) Each non-board view opens in place of the board with the view icon shown in the view switcher button. Evidence: img/tasks-10-trello-table-view.png, img/tasks-12-trello-timeline-view.png, img/tasks-13-trello-dashboard-view.png
- [ ] **TSK-041** (T) Non-board views open as a white panel over the board background with a close "×" that returns to Board. Evidence: img/tasks-10-trello-table-view.png, img/tasks-11-trello-calendar-view.png
- [ ] **TSK-042** (T) The header shows a face-pile of member avatars with a "+N" overflow chip. Evidence: img/tasks-01-trello-board.png
- [ ] **TSK-043** (T) Clicking a member avatar opens a member card with name, @username, bio, "View profile" and "View member's board activity". Evidence: img/tasks-25-trello-member-popover.png
- [ ] **TSK-044** (T) A visibility icon (globe for Public) sits in the header and the menu shows "Visibility: Public". Evidence: img/tasks-07-trello-board-menu.png
- [ ] **TSK-045** (T) "•••" opens a "Menu" popover anchored under the button: About this board, Visibility, Print/export/share, Labels, Activity, Archived items, Collapse all lists, Report abuse. Evidence: img/tasks-07-trello-board-menu.png
- [ ] **TSK-046** (T) Menu sub-panels such as Archived items and Labels open in place with a back "‹" and close "×"; "Print, export, and share" opens as a nested popover with "×" only. Evidence: img/tasks-27-trello-menu-archived-items.png, img/tasks-28-trello-menu-labels.png
- [ ] **TSK-047** (T) Menu > Activity has tabs "All" and "Comments" and shows a spinner while loading. Evidence: img/tasks-26-trello-menu-activity.png
- [ ] **TSK-048** (T) Menu > Archived items has a Search field, a "Lists" button and groups items by age ("Older than 14 days"). Evidence: img/tasks-27-trello-menu-archived-items.png
- [ ] **TSK-049** (T) Menu > Labels lists every board label as a coloured bar with a "Search labels…" field. Evidence: img/tasks-28-trello-menu-labels.png
- [ ] **TSK-050** (T) Hovering a label bar shows "Color: <colour>, title: "<name>"" (colour is named, not only shown). Evidence: img/tasks-28-trello-menu-labels.png
- [ ] **TSK-051** (T) Menu > Print, export, and share shows the board link in a read-only field, the visibility sentence, "Print" and "Show QR code". Evidence: img/tasks-29-trello-menu-print-export-share.png
- [ ] **TSK-052** (T) On a template board the menu's first item reads "About this template". Evidence: img/tasks-29-trello-menu-print-export-share.png

### 6.6 Board filter (Trello)

- [ ] **TSK-053** (T) The Filter button opens a "Filter" popover with a close "×". Evidence: img/tasks-06-trello-filter-popover.png
- [ ] **TSK-054** (T) Filter has a Keyword field "Enter a keyword…" with helper "Search cards, members, labels, and more." Evidence: img/tasks-06-trello-filter-popover.png
- [ ] **TSK-055** (T) Filter > Members offers "No members" and a "Select members" dropdown. Evidence: img/tasks-06-trello-filter-popover.png
- [ ] **TSK-056** (T) Filter > Card status offers "Marked as complete" and "Not marked as complete". Evidence: img/tasks-06-trello-filter-popover.png
- [ ] **TSK-057** (T) Filter > Due date offers No dates, Overdue (red icon), Due in the next day (yellow icon), Due in the next week, Due in the next month. Evidence: img/tasks-06-trello-filter-popover.png, img/tasks-104-trello-filter-popover-lower.png
- [ ] **TSK-058** (T) Filter > Labels offers "No labels", the first labels as coloured bars with checkboxes, and "Select labels" for the rest. Evidence: img/tasks-104-trello-filter-popover-lower.png
- [ ] **TSK-059** (T) Filter > Activity offers Active in the last week / two weeks / four weeks and Without activity in the last four weeks. Evidence: img/tasks-104-trello-filter-popover-lower.png
- [ ] **TSK-060** (T) Filter has a "Collapse lists with no matching cards" toggle, off by default. Evidence: img/tasks-104-trello-filter-popover-lower.png
- [ ] **TSK-061** (T) Filter has a match-mode dropdown defaulting to "Any match". Evidence: img/tasks-104-trello-filter-popover-lower.png
- [ ] **TSK-062** (T) Typing a keyword filters the board with no Apply button in the popover. Evidence: img/tasks-21-trello-filter-keyword-applied.png
- [ ] **TSK-063** (T) Typing a keyword also narrows the Labels section to matching label names. Evidence: img/tasks-21-trello-filter-keyword-applied.png
- [ ] **TSK-064** (T) With a filter active, the header filter button becomes a highlighted pill with a counter and a "Clear all" button. Evidence: img/tasks-21-trello-filter-keyword-applied.png, img/tasks-143-trello-help-active-filters.png
- [ ] **TSK-065** (T) Hovering the active filter pill shows "Clear filters" with the key "X". Evidence: img/tasks-21-trello-filter-keyword-applied.png
- [ ] **TSK-066** (T) A list with no matching cards shows "0 cards match filters" under its name. Evidence: img/tasks-23-trello-filter-no-matches.png

### 6.7 Card back (Trello)

- [ ] **TSK-067** (T) The card back opens as a centred modal over the dimmed board. Evidence: img/tasks-04-trello-card-back.png, img/tasks-14-trello-card-back-checklist.png
- [ ] **TSK-068** (T) The card back header shows the list name as a chip at top left; for members it is a dropdown to move the card. Evidence: img/tasks-04-trello-card-back.png, img/tasks-89-trello-dates-popover.png
- [ ] **TSK-069** (T) The card-back header right side has (members) feedback, cover, "•••" and close, plus a watch eye only when the viewer watches the card; (viewers) share and close. Evidence: img/tasks-86-trello-card-actions-menu.png, img/tasks-89-trello-dates-popover.png, img/tasks-04-trello-card-back.png
- [ ] **TSK-070** (T) A card with a cover shows the cover full-width at the top of the card back. Evidence: img/tasks-04-trello-card-back.png
- [ ] **TSK-071** (T) An open card shows an empty completion circle before the title; a complete card shows a green check. Evidence: img/tasks-89-trello-dates-popover.png, img/tasks-30-trello-card-back-due-complete.png
- [ ] **TSK-072** (T) Under the title, members see "+ Add" plus shortcut buttons (Labels, Dates, Checklist, Members, Attachment). Evidence: img/tasks-88-trello-add-to-card-menu.png, img/tasks-89-trello-dates-popover.png
- [ ] **TSK-073** (T) "+ Add" opens "Add to card" with Labels, Dates, Checklist, Members, Attachment, Location, Custom Fields, each with a one-line description. Evidence: img/tasks-88-trello-add-to-card-menu.png
- [ ] **TSK-074** (T) Hovering an "Add to card" item shows its shortcut (e.g. "Open labels L"). Evidence: img/tasks-88-trello-add-to-card-menu.png
- [ ] **TSK-075** (T) The Labels block on the card back shows label pills with their names. Evidence: img/tasks-15-trello-card-back-labels.png
- [ ] **TSK-076** (T) The Description block renders rich text (headings, bold, links). Evidence: img/tasks-15-trello-card-back-labels.png, img/tasks-04-trello-card-back.png
- [ ] **TSK-077** (T) A long description is clamped with a fade and a "Show more" button. Evidence: img/tasks-15-trello-card-back-labels.png
- [ ] **TSK-078** (T) The Due date block shows the date and time and a green "Complete" tag when done. Evidence: img/tasks-30-trello-card-back-due-complete.png
- [ ] **TSK-079** (T) The Attachments block separates "Links" (link cards with favicon and title) from "Files" (thumbnail, name, added date, open icon). Evidence: img/tasks-04-trello-card-back.png
- [ ] **TSK-080** (T) The image used as cover is tagged "Cover" in the Files list. Evidence: img/tasks-04-trello-card-back.png
- [ ] **TSK-081** (T) Custom Fields show on the card back with their own controls (e.g. a "Priority" dropdown "Select…") and an "Edit" button. Evidence: img/tasks-89-trello-dates-popover.png
- [ ] **TSK-082** (T) The right pane "Comments and activity" lists actions with avatar, bold name, sentence and a linked timestamp. Evidence: img/tasks-04-trello-card-back.png
- [ ] **TSK-083** (T) The comments pane has a "Show details" button above the feed. Evidence: img/tasks-04-trello-card-back.png
- [ ] **TSK-084** (T) A floating bar under the card back holds Power-ups, Automations and Comments; Comments toggles the right pane and is highlighted when open. Evidence: img/tasks-04-trello-card-back.png, img/tasks-14-trello-card-back-checklist.png
- [ ] **TSK-085** (T) With the comments pane closed the card back narrows to one column. Evidence: img/tasks-14-trello-card-back-checklist.png, img/tasks-30-trello-card-back-due-complete.png
- [ ] **TSK-086** (T) The card "•••" menu lists Leave, Move, Copy, Mirror, Make template, Watch, then Share, Archive. Evidence: img/tasks-86-trello-card-actions-menu.png
- [ ] **TSK-087** (T) Watch in the card menu shows a check when on. Evidence: img/tasks-86-trello-card-actions-menu.png
- [ ] **TSK-088** (T) A template card shows the banner "This is a Template card." with "Create card from template". Evidence: img/tasks-96-trello-template-card.png

### 6.8 Checklists, dates and labels (Trello)

- [ ] **TSK-089** (T) A checklist block shows its title, a percentage and a progress bar above its items. Evidence: img/tasks-14-trello-card-back-checklist.png
- [ ] **TSK-090** (T) Each checklist item has a checkbox, and the card front shows the done/total count for the checklist. Evidence: img/tasks-14-trello-card-back-checklist.png, img/tasks-17-trello-list-anatomy.png
- [ ] **TSK-091** (T) A card can hold several named checklists, each with its own Delete and progress bar. Evidence: img/tasks-92-trello-checklist-item-dates-members.png
- [ ] **TSK-092** (T) A checklist item can have its own due date chip and assigned member avatar. Evidence: img/tasks-92-trello-checklist-item-dates-members.png
- [ ] **TSK-093** (T) Each checklist ends with "Add an item". Evidence: img/tasks-92-trello-checklist-item-dates-members.png
- [ ] **TSK-094** (T) The Dates popover shows a month grid with year and month arrows, today underlined and the selected day filled. Evidence: img/tasks-89-trello-dates-popover.png
- [ ] **TSK-095** (T) The Dates popover has an optional Start date (checkbox + date). Evidence: img/tasks-89-trello-dates-popover.png
- [ ] **TSK-096** (T) The Dates popover has a Due date with checkbox, date and time. Evidence: img/tasks-89-trello-dates-popover.png
- [ ] **TSK-097** (T) The Dates popover has a "Recurring" dropdown (e.g. Daily) with the note that completing the card moves the due date to the next recurrence. Evidence: img/tasks-90-trello-recurring-due-date.png
- [ ] **TSK-098** (T) The Dates popover has a "Set due date reminder" dropdown (e.g. "At time of due date", "None") and says reminders go to all members and watchers. Evidence: img/tasks-89-trello-dates-popover.png, img/tasks-90-trello-recurring-due-date.png
- [ ] **TSK-099** (T) The Dates popover ends with Save and Remove. Evidence: img/tasks-89-trello-dates-popover.png
- [ ] **TSK-100** (T) Edit label offers a title field, a 30-colour grid, "Remove color", Save and Delete. Evidence: img/tasks-91-trello-edit-label-colours.png
- [ ] **TSK-101** (T) A label can exist with a name and colour shown in the board's label list. Evidence: img/tasks-28-trello-menu-labels.png

### 6.9 Table, Calendar, Timeline, Dashboard, Map (Trello)

- [ ] **TSK-102** (T) Table view lists every card in one table with columns Card, List, Labels, Members, Due date. Evidence: img/tasks-10-trello-table-view.png
- [ ] **TSK-103** (T) Table cells with no value show a placeholder dot. Evidence: img/tasks-10-trello-table-view.png
- [ ] **TSK-104** (T) Labels in the table show as truncated coloured pills. Evidence: img/tasks-10-trello-table-view.png
- [ ] **TSK-105** (T) Clicking the Due date table column header opens a popover with Sorting: "Sort ascending" / "Sort descending". Evidence: img/tasks-39-trello-table-column-menu.png
- [ ] **TSK-106** (T) Calendar view shows a Sun–Sat month grid with today's cell highlighted in blue. Evidence: img/tasks-16-trello-calendar-month-picker.png, img/tasks-36-trello-calendar-range-menu.png
- [ ] **TSK-107** (T) Calendar has previous/next month arrows and a "Today" button. Evidence: img/tasks-11-trello-calendar-view.png
- [ ] **TSK-108** (T) The calendar's month-year button opens a "Jump to date" mini-calendar. Evidence: img/tasks-16-trello-calendar-month-picker.png
- [ ] **TSK-109** (T) Calendar range dropdown offers Day, Week, Month. Evidence: img/tasks-36-trello-calendar-range-menu.png
- [ ] **TSK-110** (T) Calendar has "Sync to personal calendar". Evidence: img/tasks-11-trello-calendar-view.png
- [ ] **TSK-111** (T) Calendar days outside the current month are shaded. Evidence: img/tasks-11-trello-calendar-view.png
- [ ] **TSK-112** (T) Timeline view has a left column of groups (one per list by default) with a day grid to the right. Evidence: img/tasks-12-trello-timeline-view.png
- [ ] **TSK-113** (T) Timeline shades weekends and highlights today's column header. Evidence: img/tasks-12-trello-timeline-view.png
- [ ] **TSK-114** (T) Timeline range dropdown offers Day, Week, Month, Quarter, Year. Evidence: img/tasks-33-trello-timeline-range-menu.png
- [ ] **TSK-115** (T) Timeline group-by dropdown offers List, Member, Label, None. Evidence: img/tasks-34-trello-timeline-group-menu.png
- [ ] **TSK-116** (T) Each timeline group shows "(n) Not scheduled" and a "+" add button. Evidence: img/tasks-12-trello-timeline-view.png
- [ ] **TSK-117** (T) Clicking "(n) Not scheduled" opens "Click and add dates to schedule" listing those cards. Evidence: img/tasks-32-trello-timeline-not-scheduled.png
- [ ] **TSK-118** (T) Dashboard shows chart tiles Cards per list, Cards per due date, Cards per member, Cards per label. Evidence: img/tasks-13-trello-dashboard-view.png, img/tasks-38-trello-dashboard-member-label.png
- [ ] **TSK-119** (T) Hovering a dashboard bar shows a tooltip with the group name and card count ("To Do / 6 cards"). Evidence: img/tasks-13-trello-dashboard-view.png
- [ ] **TSK-120** (T) "Cards per due date" splits Complete, Due soon, Due later, Overdue, No due date, with Complete in green. Evidence: img/tasks-13-trello-dashboard-view.png
- [ ] **TSK-121** (T) "Cards per member" includes an "Unassigned" bar. Evidence: img/tasks-38-trello-dashboard-member-label.png
- [ ] **TSK-122** (T) "Cards per label" colours each bar with the label's colour. Evidence: img/tasks-38-trello-dashboard-member-label.png
- [ ] **TSK-123** (T) Map view shows a map with a Map/Satellite toggle and close "×". Evidence: img/tasks-37-trello-map-view-public.png
- [ ] **TSK-124** (T) Cards with a location appear as pins on the map. Evidence: img/tasks-99-trello-map-view.png

### 6.10 Inbox, Planner and shortcuts (Trello)

- [ ] **TSK-125** (T) A personal Inbox panel can sit beside the board, with a quick "Enter a title" field and "Add Card"/"Cancel". Evidence: img/tasks-97-trello-inbox-beside-board.png
- [ ] **TSK-126** (T) A floating bottom switcher with Inbox, Planner, Board and Switch boards sits over the board. Evidence: img/tasks-147-trello-planner-drag-card.png, img/tasks-97-trello-inbox-beside-board.png
- [ ] **TSK-127** (T) Pressing `?` opens a "Keyboard shortcuts" modal with a "Shortcuts enabled" toggle. Evidence: img/tasks-24-trello-shortcuts-dialog.png
- [ ] **TSK-128** (T) Each shortcut entry shows a name, key caps and an explanation (bulk select, navigate cards, navigate card backs, copy card, move card …). Evidence: img/tasks-24-trello-shortcuts-dialog.png
- [ ] **TSK-129** (T) Shift+Click starts bulk selecting cards (documented in the shortcuts modal). Evidence: img/tasks-24-trello-shortcuts-dialog.png
- [ ] **TSK-130** (T) Arrow keys and J/K move the selection between cards; on a card back they open the adjacent card. Evidence: img/tasks-24-trello-shortcuts-dialog.png
- [ ] **TSK-131** (T) Cmd/Ctrl+C then V copies a card, Cmd/Ctrl+X then V moves it, also between boards. Evidence: img/tasks-24-trello-shortcuts-dialog.png

### 6.11 Jira issue view and records

- [ ] **TSK-132** (J) Every record has a key (space prefix + number, e.g. HHH-1) shown in the breadcrumb with its type icon. Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-133** (J) The breadcrumb shows Spaces / space name / parent key / own key. Evidence: img/tasks-41-jira-issue-view-subtasks.png
- [ ] **TSK-134** (J) The record page has a main column (title, description, attachments, links, activity) and a right column (status, details, dates). Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-135** (J) A "+" button sits under the title (help text: add or create related work). Evidence: img/tasks-46-jira-add-related-menu.png, img/tasks-40-jira-issue-view.png
- [ ] **TSK-136** (J) The status is a coloured button with a chevron (green for done, blue for in progress) at the top of the right column. Evidence: img/tasks-40-jira-issue-view.png, img/tasks-41-jira-issue-view-subtasks.png
- [ ] **TSK-137** (J) Opening the status button shows a dropdown with a "View workflow" link; without permission it says "You don't have permission to transition this work item". Evidence: img/tasks-45-jira-status-button.png
- [ ] **TSK-138** (J) A resolution ("✓ Fixed") shows next to a done status. Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-139** (J) An unlabelled lightning button sits beside the status (help text: automation). Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-140** (J) A collapsible Details card lists Assignee, Reporter, Labels and other fields; Priority appears in Details on one issue and in the main column on another. Evidence: img/tasks-42-jira-details-panel.png, img/tasks-40-jira-issue-view.png
- [ ] **TSK-141** (J) Assignee and reporter show avatar (or initials) plus name. Evidence: img/tasks-42-jira-details-panel.png
- [ ] **TSK-142** (J) Labels show as outlined chips. Evidence: img/tasks-42-jira-details-panel.png
- [ ] **TSK-143** (J) Priority shows an icon plus name (e.g. double chevron "Minor", "Major"). Evidence: img/tasks-40-jira-issue-view.png, img/tasks-49-jira-list-view.png
- [ ] **TSK-144** (J) Created / Updated / Resolved show as relative times under the details. Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-145** (J) Attachments show a count and tabs All / Images / Documents / Videos / Other with a Name / Date added / Size table. Evidence: img/tasks-40-jira-issue-view.png
- [ ] **TSK-146** (J) Linked items are grouped by relation and each row shows type, key (struck through when done), summary, status lozenge, assignee, priority. Evidence: img/tasks-44-jira-activity-history.png
- [ ] **TSK-147** (J) Subtasks show a progress bar with "% Done" and a table Work / Priority / Story Points / Assignee / Status. Evidence: img/tasks-47-jira-subtasks-section.png
- [ ] **TSK-148** (J) Each subtask row's status lozenge has a chevron (a dropdown). Evidence: img/tasks-47-jira-subtasks-section.png
- [ ] **TSK-149** (J) The subtasks "•••" menu has "Hide done", "Bulk edit", "View in search". Evidence: img/tasks-48-jira-subtasks-actions-menu.png
- [ ] **TSK-150** (J) Activity has tabs All / Comments / History / Work log and a sort button. Evidence: img/tasks-43-jira-activity-comments.png
- [ ] **TSK-151** (J) Comments show avatar, name and relative time, with "Show more comments" for older ones. Evidence: img/tasks-43-jira-activity-comments.png
- [ ] **TSK-152** (J) History shows "<name> changed the <field>" with old → new values (status as coloured lozenges). Evidence: img/tasks-44-jira-activity-history.png
- [ ] **TSK-153** (J) Each section of the record page (Description, Attachments, Linked work items, Activity) can be collapsed with a chevron. Evidence: img/tasks-40-jira-issue-view.png, img/tasks-44-jira-activity-history.png
- [ ] **TSK-154** (J) Fields can be arranged into custom tabs on the record page (e.g. "Field Tab" / "SFDC"). Evidence: img/tasks-41-jira-issue-view-subtasks.png

### 6.12 Jira list, search, board, workflow, automation

- [ ] **TSK-155** (J) A List view shows records as a table with Work, Assignee, Reporter, Priority, Status columns. Evidence: img/tasks-49-jira-list-view.png
- [ ] **TSK-156** (J) The List toolbar has "Search work", an assignee avatar filter with "+N", Filter, Group and "•••". Evidence: img/tasks-49-jira-list-view.png
- [ ] **TSK-157** (J) Filter offers Basic / Advanced / JQL modes, Saved filters, a field list with "+ Add field" and "Clear all". Evidence: img/tasks-50-jira-list-filter-panel.png
- [ ] **TSK-158** (J) Filter with no field chosen shows "Select a field to start creating a filter." Evidence: img/tasks-50-jira-list-filter-panel.png
- [ ] **TSK-159** (J) Group opens a searchable field list with "Clear selection". Evidence: img/tasks-51-jira-list-group-menu.png
- [ ] **TSK-160** (J) Column header menu offers Sort lowest to highest, Sort highest to lowest, Resize column. Evidence: img/tasks-52-jira-list-column-menu.png
- [ ] **TSK-161** (J) The list footer shows loaded vs total ("50 of 1000+") with a refresh button. Evidence: img/tasks-49-jira-list-view.png
- [ ] **TSK-162** (J) Status cells in the list are coloured lozenges; most have a chevron. Evidence: img/tasks-49-jira-list-view.png
- [ ] **TSK-163** (J) A search page has filter chips (Space, Assignee, Type, Status, More filters) and "Clear filters"; a set chip turns blue. Evidence: img/tasks-53-jira-all-work-navigator-basic.png
- [ ] **TSK-164** (J) A chip popover has a search box, an operator ("= (equals)"), checkboxes and a count footer. Evidence: img/tasks-54-jira-navigator-status-chip.png
- [ ] **TSK-165** (J) A JQL mode accepts a text query with a "?" syntax-help icon. Evidence: img/tasks-55-jira-navigator-jql.png
- [ ] **TSK-166** (J) No results shows "There are no work items here yet" and an explanation line, keeping the column headers. Evidence: img/tasks-56-jira-navigator-no-results.png
- [ ] **TSK-167** (J) Selecting a row opens a preview panel at right with previous/next arrows, open-in-new-tab, expand and close; the row is highlighted. Evidence: img/tasks-57-jira-navigator-split-detail.png
- [ ] **TSK-168** (J) A board shows columns with name and count chip and a "+ Create" at the bottom of each column. Evidence: img/tasks-111-jira-guide-board-view.png, img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-169** (J) Board cards show summary, type icon + key, priority icon, assignee avatar, and a ✓ when done. Evidence: img/tasks-111-jira-guide-board-view.png, img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-170** (J) Board cards can show labelled fields such as "Story Points 10" and a Parent chip. Evidence: img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-171** (J) The board toolbar has "Search board", avatar filter, Filter, Group and view settings. Evidence: img/tasks-111-jira-guide-board-view.png, img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-172** (J) A board column can have a limit; on the 2026 board a red gauge icon marks it in the header (min/max settings shown in the OLD settings page). Evidence: img/tasks-105-jira-new-board-active-sprint.png, img/tasks-65-jira-help-columns-statuses-settings.png
- [ ] **TSK-173** (J) Board settings map statuses into columns, with an "Unmapped statuses" area and add/delete column. Evidence: img/tasks-65-jira-help-columns-statuses-settings.png
- [ ] **TSK-174** (J) Swimlanes can be defined by queries with a name and description, plus a catch-all "Everything Else" lane (OLD settings page). Evidence: img/tasks-66-jira-help-swimlanes-settings.png
- [ ] **TSK-175** (J) A workflow editor lets admins add statuses (to-do, in-progress, done categories) and named transitions between them. Evidence: img/tasks-67-jira-help-workflow-editor.png
- [ ] **TSK-176** (J) A transition can carry rules: restrict transition, validate details, perform actions. Evidence: img/tasks-67-jira-help-workflow-editor.png
- [ ] **TSK-177** (J) A transition can be allowed from "Any status". Evidence: img/tasks-67-jira-help-workflow-editor.png
- [ ] **TSK-178** (J) Automation rules are built as trigger then components; triggers include field value changed, commented, created, transitioned. Evidence: img/tasks-68-jira-help-automation-trigger.png
- [ ] **TSK-179** (J) Automation offers ready templates such as "when all sub-tasks are done, move parent to done". Evidence: img/tasks-69-jira-help-automation-templates.png
- [ ] **TSK-180** (J) Automation has tabs Rules, Audit log, Templates, Usage. Evidence: img/tasks-69-jira-help-automation-templates.png
- [ ] **TSK-181** (J) A scrum board has a "Complete sprint" button in the board toolbar. Evidence: img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-182** (J) `?` opens a keyboard shortcuts modal with Global, Navigating and Actions sections and an on/off toggle. Evidence: img/tasks-58-jira-keyboard-shortcuts.png
- [ ] **TSK-183** (J) Single-key actions are listed in the shortcuts modal, e.g. C create, A assign, I assign to me, D change status, J/K next/previous. Evidence: img/tasks-58-jira-keyboard-shortcuts.png
- [ ] **TSK-184** (J) An unknown view shows an illustrated 404 with "Go to the default view". Evidence: img/tasks-59-jira-view-not-found.png

### 6.12a New Jira board, create, timeline, backlog, merged List

- [ ] **TSK-210** (J) A card shows the assignee avatar at its bottom right, or a grey person icon when unassigned. Evidence: img/tasks-105-jira-new-board-active-sprint.png, img/tasks-111-jira-guide-board-view.png
- [ ] **TSK-211** (J) The board toolbar has Filter, Custom filters and Group next to "Search board". Evidence: img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-212** (J) A board column can be collapsed into a narrow vertical strip with its name and count. Evidence: img/tasks-105-jira-new-board-active-sprint.png
- [ ] **TSK-213** (J) A card with subtasks shows a "Subtasks n/m ›" row. Evidence: img/tasks-105-jira-new-board-active-sprint.png, img/tasks-106-jira-new-board-view-settings-fixed.png
- [ ] **TSK-214** (J) Board View settings has "Hide done work items after:" with a dropdown (default "Never"). Evidence: img/tasks-106-jira-new-board-view-settings-fixed.png
- [ ] **TSK-215** (J) Board View settings has a "Show custom filters individually" toggle. Evidence: img/tasks-106-jira-new-board-view-settings-fixed.png
- [ ] **TSK-216** (J) Board View settings has Column size Fixed / Flexible; Flexible widens the columns to fill the screen. Evidence: img/tasks-106-jira-new-board-view-settings-fixed.png, img/tasks-107-jira-new-board-view-settings-flexible.png
- [ ] **TSK-217** (J) Board View settings "Show fields" has a field search and an on/off toggle per card field (e.g. Assignee and Card cover on). Evidence: img/tasks-106-jira-new-board-view-settings-fixed.png
- [ ] **TSK-218** (J) The board "•••" menu offers "Configure columns" and "Manage workflows". Evidence: img/tasks-113-jira-guide-configure-column.png
- [ ] **TSK-219** (J) Dragging a card shows "Transition to…" on the source column and the transition ("Planning → In Review") on the highlighted target column. Evidence: img/tasks-112-jira-guide-move-across-statuses.png
- [ ] **TSK-220** (J) A done column offers "See older work items". Evidence: img/tasks-109-jira-new-board-more-menu-release.png
- [ ] **TSK-221** (J) Board cards can show a due date with a red warning triangle. Evidence: img/tasks-119-jira-create-dialog-loading.png
- [ ] **TSK-222** (J) From the board "•••" a Release dialog asks for Name*, Release date and Description with Release / Cancel. Evidence: img/tasks-109-jira-new-board-more-menu-release.png, img/tasks-110-jira-board-release-dialog.png
- [ ] **TSK-223** (J) "+ Create" opens a Quick Create dialog with Space and Work type chips at the top. Evidence: img/tasks-114-jira-quick-create.png
- [ ] **TSK-224** (J) Quick Create has a Title field and a description field with the hint "type / for actions and Rovo". Evidence: img/tasks-114-jira-quick-create.png
- [ ] **TSK-225** (J) Quick Create shows up to 3 required-field chips after "Required", then optional field chips (assignee "Automatic", Parent, Due date). Evidence: img/tasks-114-jira-quick-create.png
- [ ] **TSK-226** (J) Quick Create has a "Create another" checkbox next to Create. Evidence: img/tasks-114-jira-quick-create.png, img/tasks-115-jira-full-form-create.png
- [ ] **TSK-227** (J) Quick Create has Dock mode and Fall back mode (full form) buttons beside ×. Evidence: img/tasks-114-jira-quick-create.png
- [ ] **TSK-228** (J) The full create form lists every field with an icon, a file drop zone ("Drop files to attach or Browse"), a pre-filled Reporter and a red * on required fields. Evidence: img/tasks-115-jira-full-form-create.png
- [ ] **TSK-229** (J) The create form "•••" offers Configure fields, Hide unused fields (toggle) and Always open in this view (toggle). Evidence: img/tasks-117-jira-create-more-menu.png
- [ ] **TSK-230** (J) Configure fields lets the user tick which fields show on the create form, with All fields / Custom fields and Cancel / Apply. Evidence: img/tasks-118-jira-create-configure-fields-dialog.png
- [ ] **TSK-231** (J) While the create dialog loads it shows a grey skeleton of the form. Evidence: img/tasks-119-jira-create-dialog-loading.png
- [ ] **TSK-232** (J) The timeline shows a Work / Status / Assignee table beside month columns with one bar per item. Evidence: img/tasks-121-jira-timeline-view.png
- [ ] **TSK-233** (J) The timeline draws a vertical today line and shades the current period. Evidence: img/tasks-121-jira-timeline-view.png, img/tasks-122-jira-timeline-add-items.png
- [ ] **TSK-234** (J) Child bars on the timeline follow status category colour (grey, blue, green), while parent and epic bars use the item's own colour. Evidence: img/tasks-121-jira-timeline-view.png, img/tasks-123-jira-timeline-interactive.png
- [ ] **TSK-235** (J) Parents on the timeline expand with a chevron and show a progress bar in the Status column. Evidence: img/tasks-121-jira-timeline-view.png, img/tasks-122-jira-timeline-add-items.png
- [ ] **TSK-236** (J) A child can be created inline on the timeline ("What needs to be done?" + Create). Evidence: img/tasks-122-jira-timeline-add-items.png
- [ ] **TSK-237** (J) Dependencies show as connector lines with a "blocks" card listing both items' dates. Evidence: img/tasks-124-jira-timeline-dependency.png
- [ ] **TSK-238** (J) An overlapping dependency turns red and warns "Dates overlap". Evidence: img/tasks-125-jira-timeline-broken-dependency.png
- [ ] **TSK-239** (J) The backlog shows a sprint section and a Backlog section, each with an item count, rows with key, summary, epic chip, estimate and avatar. Evidence: img/tasks-126-jira-backlog.png
- [ ] **TSK-240** (J) The backlog offers "Create sprint" and "+ Create issue"; an unstarted sprint has a "Start sprint" button. Evidence: img/tasks-127-jira-backlog-create-sprint.png
- [ ] **TSK-241** (J) The backlog has an Insights panel with workload and sprint progress. Evidence: img/tasks-126-jira-backlog.png
- [ ] **TSK-242** (J) The List view has inline "+ Create" rows. Evidence: img/tasks-128-jira-list-inline-create.png
- [ ] **TSK-243** (J) The List view can show hierarchy (parents with nested children) via a toggle. Evidence: img/tasks-129-jira-list-hierarchy-toggle.png
- [ ] **TSK-244** (J) Selecting rows shows a bulk operations toolbar with the selected count, Select all, Edit fields, Change status, Watch options and Delete. Evidence: img/tasks-134-jira-list-bulk-toolbar.png
- [ ] **TSK-245** (J) The List view supports conditional formatting rules that colour rows. Evidence: img/tasks-135-jira-list-conditional-formatting.png
- [ ] **TSK-246** (J) The work item "•••" menu includes Move, Clone and Delete (OLD 2021 figure). Evidence: img/tasks-152-jira-clone-actions-menu-2021.png

### 6.12b Trello create, cross-board and home

- [ ] **TSK-247** (T) "+ Add a card" / "+ Add another card" sit at the bottom of each list (OLD Trello UI figure; the open composer itself is help text, U-26). Evidence: img/tasks-136-trello-guide-add-cards.png
- [ ] **TSK-248** (T) "+ Add another list" opens a list-name field with "Add list" and ×. Evidence: img/tasks-137-trello-guide-create-lists.png
- [ ] **TSK-249** (T) A Workspace view can be created from the board switcher as a Table or Calendar across chosen boards, with a title and visibility. Evidence: img/tasks-140-trello-workspace-views-add.png
- [ ] **TSK-250** (T) A Workspace table can be saved as a new view and filtered (tooltip "Filter cards F"). Evidence: img/tasks-139-trello-workspace-table.png
- [ ] **TSK-251** (T) A Workspace calendar filter lets the user pick which boards to include ("2 boards selected"). Evidence: img/tasks-141-trello-workspace-calendar.png
- [ ] **TSK-252** (T) The board filter Members section offers "Cards assigned to me". Evidence: img/tasks-142-trello-help-filter-board.png
- [ ] **TSK-253** (T) Home "Up next" shows due cards with Complete and Dismiss, and a "Your Items" section for assigned checklist items. Evidence: img/tasks-149-trello-home-page.png
- [ ] **TSK-254** (T) Up next allows an inline reply to a mention (Save · Cancel) (OLD about-2018 figure). Evidence: img/tasks-150-trello-home-up-next-reply.png
- [ ] **TSK-255** (T) The Planner opens beside the board in a split view with a day calendar. Evidence: img/tasks-144-trello-planner-split-view.png
- [ ] **TSK-256** (T) A Focus time block has a date, start and end times and Save. Evidence: img/tasks-148-trello-planner-focus-time.png

### 6.13 Phone, tablet, dark mode, accessibility

- [ ] **TSK-185** (T) The phone app has a bottom tab bar: Boards, Inbox, Planner, Activity, Account. Evidence: img/tasks-71-trello-ios-planner-tabbar.png, img/tasks-76-trello-android-planner-fab.png
- [ ] **TSK-186** (T) Android marks the selected tab with a pill and shows a red dot for unread activity. Evidence: img/tasks-76-trello-android-planner-fab.png
- [ ] **TSK-187** (T) Phone Inbox shows a count in the title, a "+" to add, and cards with completion circles. Evidence: img/tasks-74-trello-ios-inbox-checklist.png, img/tasks-77-trello-android-inbox.png
- [ ] **TSK-188** (T) Phone cards captured from other apps show the source icon (e.g. Gmail, Slack). Evidence: img/tasks-70-trello-ios-inbox.png
- [ ] **TSK-189** (T) Phone Planner shows a day agenda with calendar events, focus-time blocks holding cards, suggested free slots with "+", and a current-time line. Evidence: img/tasks-71-trello-ios-planner-tabbar.png, img/tasks-76-trello-android-planner-fab.png
- [ ] **TSK-190** (T) Android Planner has a floating "+" button bottom right. Evidence: img/tasks-76-trello-android-planner-fab.png
- [ ] **TSK-191** (T) Phone Planner has a "Show cards due when" sheet with two toggles and per-board rules. Evidence: img/tasks-98-trello-mobile-planner-filter.png
- [ ] **TSK-192** (T) A due-date notification offers Change Due Date, Complete Due Date and Clear Due Date (marketing illustration). Evidence: img/tasks-73-trello-ios-due-notification.png
- [ ] **TSK-193** (T) On iPad three lists fit side by side. Evidence: img/tasks-75-trello-ipad-board-lists.png
- [ ] **TSK-194** (T) At 390 px web width the board keeps horizontal list scrolling and the header truncates the board name. Evidence: img/tasks-02-trello-mobile-web-board.png
- [ ] **TSK-195** (T) At 390 px the card back becomes a near-full-width sheet and the bottom bar shows icons only. Evidence: img/tasks-31-trello-mobile-web-card.png
- [ ] **TSK-196** (T) At 1024 px the board shows about three and a half lists with the full header. Evidence: img/tasks-103-trello-tablet-width-board.png
- [ ] **TSK-197** (T) The board follows the system dark colour scheme: dark lists, dark cards, light text, deeper label colours. Evidence: img/tasks-35-trello-dark-scheme-board.png
- [ ] **TSK-198** (J) The Jira phone app has a five-icon bottom tab bar (help text names them Home, Projects, All work, Dashboards, Notifications). Evidence: img/tasks-84-jira-ios-reports-tabbar.png
- [ ] **TSK-199** (J) Phone Home has search, Quick access tiles with Edit, and Recent items. Evidence: img/tasks-78-jira-ios-home.png
- [ ] **TSK-200** (J) Phone record page shows status as a coloured dropdown button and collapsible Details and Pinned fields. Evidence: img/tasks-79-jira-ios-work-item.png
- [ ] **TSK-201** (J) Phone notifications have Direct / Unread chips, unread dots and an inline "Reply". Evidence: img/tasks-80-jira-ios-notifications.png
- [ ] **TSK-202** (J) Phone project Summary shows stat cards (done, updated, created, due in 7 days) and a priority chart. Evidence: img/tasks-81-jira-ios-project-summary.png
- [ ] **TSK-203** (J) Phone approvals show Approve and Decline buttons on each request. Evidence: img/tasks-82-jira-ios-approvals.png
- [ ] **TSK-204** (J) Phone "All work" offers a saved-filter dropdown and Detailed / List display, grouped by day. Evidence: img/tasks-83-jira-ios-dark-all-work.png
- [ ] **TSK-205** (J) The Jira phone app has a dark theme. Evidence: img/tasks-83-jira-ios-dark-all-work.png
- [ ] **TSK-206** (J) At 390 px web width the record page becomes one column with status under the title. Evidence: img/tasks-60-jira-phone-issue-view.png
- [ ] **TSK-207** (J) At 390 px the list view keeps the key/summary column and scrolls sideways; Search and Filter become icons while "Group" keeps its label. Evidence: img/tasks-61-jira-phone-list-view.png
- [ ] **TSK-208** (T) Label colour is also given as text (tooltip names the colour), so colour is not the only cue. Evidence: img/tasks-28-trello-menu-labels.png, img/tasks-22-trello-label-names-expanded.png
- [ ] **TSK-209** (T) Open cards show an empty completion circle before the title (store illustration); complete cards show a green check (live). Evidence: img/tasks-75-trello-ipad-board-lists.png, img/tasks-19-trello-list-due-badges.png
- [ ] **TSK-257** (J) Backlog empty states (Dec 2026, company-managed space): the sprint container shows "Plan your sprint" with an illustration and "Drag work items from the Backlog section or create new ones to plan the work for this sprint. Select Start sprint when you're ready."; header has "Add dates", "(0 work items)", grey/blue/green 0 counters, a disabled Start sprint and •••; the Backlog container says "Your backlog is empty." with Create sprint; a resize handle sits between them with "0 work items · Estimate: 0"; the toolbar has Search backlog, avatar filters, Version, Epic, Custom filters, and insights, view-settings and ••• icons. Evidence (signed-in, kept out of git): research-private/tasks-s01-jira-backlog-empty-sprint.png
- [ ] **TSK-258** (J) The board with no active sprint shows "Get started in the backlog" / "Plan and start a sprint to see work items here." with a primary "Go to Backlog" and a secondary "Configure columns"; toolbar Search board, avatars, Filter, Custom filters, Group. Evidence (signed-in, kept out of git): research-private/tasks-s02-jira-board-no-active-sprint.jpg
- [ ] **TSK-259** (J) Empty timeline: left table Work | Status | Assignee with fixed Sprints and Releases rows and "+ Create"; month header with a blue vertical today line; a floating bottom-right control Today | Weeks | Months (selected) | Quarters with an info icon and ›; toolbar Search timeline, Filter, Custom filters, "Sort: Rank". Evidence (signed-in, kept out of git): research-private/tasks-s03-jira-timeline-empty.jpg
- [ ] **TSK-260** (J) Quick Create as of 21 Dec 2026: space chip (icon + key) and work type chip ("Epic") at top, link and × icons; "Summary"; description hint "Add a description or type / for actions and Rovo"; field chips Automatic (assignee), Labels, Sprint, Medium (priority), Parent; a bottom-left icon; "Create another" checkbox and a blue Create. Closing an empty dialog with × discards it with no prompt. Evidence (signed-in, kept out of git): research-private/tasks-s04-jira-quick-create.jpg
- [ ] **TSK-261** (J) Space tabs on a company-managed Scrum space read Summary, Timeline, Active sprints, Backlog, Calendar, List, Forms, Development, Docs, (Reports), then +; the breadcrumb reads "Spaces / <space> /" and the board title has a board-switch icon and •••. Evidence (signed-in, kept out of git): research-private/tasks-s01-jira-backlog-empty-sprint.png
- [ ] **TSK-262** (J) Inline create in a sprint: "+ Create" turns into a row with a work-type picker, "Describe what needs to be done.", a date icon, an assignee icon and "Create ↵"; Enter creates the item and leaves the row open for the next one; Esc closes it. Evidence (signed-in, kept out of git): research-private/tasks-s06-jira-inline-create-row.jpg, tasks-s07-jira-backlog-with-items.jpg
- [ ] **TSK-263** (J) Backlog rows show type icon, key, summary, a status lozenge dropdown ("To Do ⌄"), story-point pill "–", priority icon and assignee avatar; once a sprint has items, Start sprint becomes enabled. Evidence (signed-in, kept out of git): research-private/tasks-s07-jira-backlog-with-items.jpg
- [ ] **TSK-264** (J) Right-clicking a backlog row opens Move work item ›, Copy link, Copy key, Add flag, Assignee ›, Priority ›, Split Story; the hovered row shows a pencil, a status chip and ••• at the row end. Evidence (signed-in, kept out of git): research-private/tasks-s08-jira-backlog-row-context-menu.jpg
- [ ] **TSK-265** (J) Start Sprint dialog: a warning that listed items have no Estimate ("Values entered after the start of the sprint will be treated as scope change"), "3 work items will be included in this sprint", required Sprint name, Duration (2 weeks), Start date with date and time and a clear icon, a greyed computed End date, Sprint goal, Cancel and Start. Evidence (signed-in, kept out of git): research-private/tasks-s09-jira-start-sprint-dialog.jpg
- [ ] **TSK-266** (J) Starting a sprint opens the board with a toast "Sprint started — We've filtered the board to show your new sprint. Good luck, team!"; the toolbar has a search icon, avatars, a filter icon, Custom filters, Group, a sprint selector ("TER Sprint 1"), insights, view settings, feedback and •••; a minimap at the bottom right shows the horizontal scroll position. Evidence (signed-in, kept out of git): research-private/tasks-s10-jira-board-sprint-started-toast.jpg
- [ ] **TSK-267** (J) Hovering a board card darkens it and shows a pencil (edit summary) and ••• at the top right and the story-point pill; the column header shows a collapse (→←) icon and •••. Evidence (signed-in, kept out of git): research-private/tasks-s11-jira-card-hover.jpg
- [ ] **TSK-268** (J) Card ••• menu: Move work item ›, Change status ›, Copy link, Copy key, Link work item ›, Change parent ›, Select cover ›, Edit labels ›, Add flag ›. Evidence (signed-in, kept out of git): research-private/tasks-s12-jira-card-menu.jpg
- [ ] **TSK-269** (J) Column ••• menu: Set limit, Move left/Move right (only the possible directions), Delete status. Evidence (signed-in, kept out of git): research-private/tasks-s13-jira-column-menu.jpg
- [ ] **TSK-270** (J) Dragging cards between columns changes their status at once with no confirmation in a simple workflow; counts update ("To Do 1", "In Progress 2"). Evidence (signed-in, kept out of git): research-private/tasks-s14-jira-board-after-drag.jpg
- [ ] **TSK-271** (J) "Column limit" dialog: "Set minimum and maximum work item limits for this column.", Minimum and Maximum fields with "No limit set", Cancel and Save. Over the maximum, the header shows a small red limit icon next to the count (the header itself stays neutral). Evidence (signed-in, kept out of git): research-private/tasks-s15-jira-column-limit-dialog.jpg, tasks-s16-jira-over-limit-board.jpg, tasks-s17-jira-over-limit-badge.png
- [ ] **TSK-272** (J) Clicking a card opens the work item as a modal over the board: "+ Add", breadcrumb with key, title, quick-add icons, a tinted bar with the status button, a watch count button and •••, then description and a Details list (Assignee, Reporter, Labels, Due date, Start date, Sprint). Evidence (signed-in, kept out of git): research-private/tasks-s18-jira-work-item-modal.jpg
- [ ] **TSK-273** (J) Work item ••• menu: Stop watching (W), Add vote (0) with a thumbs icon, Add flag, Log work (Q), Select cover ›, Convert to Subtask, Clone, Move, Configure, Find your field, Share › (Delete and other items sit further down the scrolling menu). This replaces U-16. Evidence (signed-in, kept out of git): research-private/tasks-s19-jira-work-item-more-menu.jpg
- [ ] **TSK-274** (J) The status button opens a list of allowed transitions as coloured lozenges (To Do, Deploy, Test, Done) with "View workflow" at the bottom. Evidence (signed-in, kept out of git): research-private/tasks-s20-jira-status-dropdown.jpg
- [ ] **TSK-275** (J) At about 768 px the sidebar is hidden behind a toggle, search collapses to an icon and extra space tabs fold into "More 5". Evidence (signed-in, kept out of git): research-private/tasks-s05-jira-backlog-768px.jpg
- [ ] **TSK-276** (T) A new account gets a 14-day Premium trial: a modal "You're starting with Trello Premium! Free for 14 days - with no credit card required" and a purple "14 days left" pill in the top bar; first-run onboarding walks through "Add a to-do to Inbox" with a mascot. Evidence (signed-in, kept out of git): research-private/tasks-s21-trello-onboarding-inbox.jpg, tasks-s23-trello-premium-trial-modal.jpg
- [ ] **TSK-277** (T) Add-card composer: placeholder "Enter a title, paste a link or type "/" to access slash commands", a widget-card icon with tooltip "Create custom widget cards", Add card and ×; Enter adds the card and keeps the composer open for the next one. This replaces U-26 (Enter/Esc part). Evidence (signed-in, kept out of git): research-private/tasks-s25-trello-add-card-composer.jpg, tasks-s26-trello-composer-stays-open.jpg
- [ ] **TSK-278** (T) Hovering a card front shows the completion circle before the title and an edit pencil at the right; list headers show count, collapse (→←) and •••, and each list footer has Add a card, a template icon and a voice icon. Evidence (signed-in, kept out of git): research-private/tasks-s26-trello-composer-stays-open.jpg, tasks-s32-trello-board-desktop-header.jpg
- [ ] **TSK-279** (T) Card back on a wide screen is two panes (fields left, "Comments and activity" with Hide details right); below about 800 px it becomes one column with comments under the description. Evidence (signed-in, kept out of git): research-private/tasks-s28-trello-card-back-desktop.jpg, tasks-s27-trello-card-back-narrow.jpg
- [ ] **TSK-280** (T) Cover popover: Size (two layouts), "Create a cover image", Colors (10 swatches), "Enable colorblind friendly mode", Attachments with "Upload a cover image" and the tip "Drag an image on to the card to upload it.", then Photos from Unsplash. This replaces the Cover gap. Evidence (signed-in, kept out of git): research-private/tasks-s29-trello-cover-popover.jpg
- [ ] **TSK-281** (T) Card Automations popover: "Automation" with an info icon and "+ Add button"; Add button lists templates Move card to…, Copy card to…, Add label…, Join card, Set due date or start date…, Mark card…, Remove…, Sort list…, a visibility note linking the automation directory, and "Create a custom button". Evidence (signed-in, kept out of git): research-private/tasks-s30-trello-card-automation-popover.jpg, tasks-s31-trello-add-card-button-templates.jpg
- [ ] **TSK-282** (T) Board header (desktop): board name, views switcher, member avatar, Power-ups, Automation (lightning), filter, star, visibility and Share, then •••. Automation opens a full panel: left nav Automations (Rules, Scheduled, Due date), Custom buttons (Card buttons, Board buttons), App automations (View apps), More (Suggestions, Reports, Activity, Send feedback, Help); the empty Rules page explains rules with three examples and "Create automation". Evidence (signed-in, kept out of git): research-private/tasks-s32-trello-board-desktop-header.jpg, tasks-s33-trello-automation-rules-empty.jpg
- [ ] **TSK-283** (T) "Create a Rule" is a three-step builder (1 Select trigger › 2 Select action › 3 Review and save) with Save disabled until complete, Cancel and "Watch video overview"; "+ Add Trigger" shows trigger tabs Card Move, Card Changes, Dates, Checklists, Card Content, Fields and an Advanced switch, and each trigger is a sentence with dropdowns and inline inputs ("when a card is [added to] [list] [List name] [by me]") plus a blue + to pick it. This replaces the Butler builder gap in U-06. Evidence (signed-in, kept out of git): research-private/tasks-s34-trello-create-rule-steps.jpg, tasks-s35-trello-rule-trigger-picker.jpg

### 6.14 Unevidenced (needs a signed-in check)

These are documented in vendor text (source given) but no screenshot of the real screen was obtained. They do not count toward the main checklist.

- **U-01** (T) Due badge colours: grey > 24 h, yellow < 24 h, red due/just overdue, light pink overdue > 24 h. Source S8.
- **U-02** (T) Recurring due dates cannot be created from the phone app. Source S8.
- **U-03** (T) Checklist: pasting several lines creates several items; item "•••" has "Convert to card"; "Hide checked items". Source S9.
- **U-04** (T) Custom Field types Checkbox, Date, Dropdown, Number, Text; max 50 per board; type cannot change after creation. Source S12.
- **U-05** (T) Mirror a card (appears in two places, edits sync); on mobile by pasting the card URL as a new card title. Source S12.
- **U-06** (T) Butler automation: Rule, Scheduled, Due date, Card button, Board button; up to 20 actions; "Run now"; Advanced multi-condition triggers. Source S15.
- **U-07** (T) Archive then delete: lists must be archived before deletion; deletion is permanent and cannot be undone with Z. Source S11, S5.
- **U-08** (T) List colour (10 colours, Standard plan+). Source S11.
- **U-09** (T) Inbox capture by email (inbox@app.trello.com, AI summary option), Slack, Siri, Quick add iOS/Android (Teams not listed); Inbox sort Newest/Oldest/Alphabetical; filters Keyword, Card Created, Card Status, Due Date. Source S13, S16.
- **U-10** (T) Calendar: dragging a card chip to another day changes its due date; cards show as chips on their day. Source S3 (cards outside reachable range).
- **U-11** (T) Timeline: drag bar ends to change start/due; drag a bar between rows to change list/member/label. Source unverified.
- **U-12** (T) Board menu for members: Settings, Change background, Automation, Power-Ups, Make template, Copy board, Close board; export CSV/JSON. Source S11/S15 (partial).
- **U-13** (T) Trello keyboard: `B`, `/`, `D`, `-`, `F`, `L`, `M`, `N`, `,` `.` `<` `>`, `Q`, `S`, `Space`, `T`, `X`, `Z`, Shift+Z, `R`, `\`, `g` `i`. Source S5 (only the first entries are visible in tasks-24).
- **U-14** (T) Comment box with @mention autocomplete and emoji reactions. Source S5.
- **U-16** (J) Resolved by TSK-273 (signed-in). Was: Issue "•••" menu items (Clone, Move, Delete, Print, Export, etc.). Spinner only.
- **U-17** (J) Column limit colours on the live board: red header over max, yellow under min. Source S26.
- **U-18** (J) Quick (custom) filters "Only my work items", "Recently updated" as buttons above the board. Source S26.
- **U-19** (J) Bulk edit up to 1,000 items with Keep as is / Add new / Find and remove / Replace all / Remove all, then Confirm. Source S26.
- **U-21** (J) Board drag and drop between columns triggers the workflow transition; transitions not allowed are greyed as drop targets. Unverified.
- **U-22** (J) Mobile: long-press a card to drag; swipe across columns to reach "Add column"; column "⋮" set column limit; notification swipe right read/unread, swipe left clear. Source S28.
- **U-23** (T+J) Toasts with Undo after archive/move. Unverified for both.
- **U-24** (T) Card swipe gestures on phone. Not documented.

- **U-25** (J) New board help-text facts: no 5,000-card cap; full Basic/Advanced/JQL filter on the board; up to 5 pinned custom filters; group by labels/priority/category; collapsible swimlanes; admin-saved default view; constraint named "Work item count"; team-managed boards allow max only. Source S32, S26.
- **U-26** (T) Add-card composer details: Enter saves and keeps the composer open; Esc closes; insert a card between two cards; "Create from template". Source https://support.atlassian.com/trello/docs/adding-cards/ (no figure on the page).
- **U-27** (T) Filters persist across refresh, log-out and view change; quotes match an exact phrase; Exact match mode. Source S29.
- **U-28** (T) Automation button options (six): Close card when action is performed; Enabled by default; Show on this board; Hide on this board for you only; Show on all Workspace visible boards; Anyone in Workspace can enable this button. Source S15.
- **U-29** (J) Bulk edit cannot change Summary, Description, Attachments, Resolution and some other fields. Source S26.
- **U-30** (T) Planner: `g p` opens it; up to 10 Google/Outlook accounts; linking a card to a slot does not change its due date. Source S38.
- **U-31** (T) Plan gating (section 2.16): views Premium; Custom Fields, advanced checklists, list colour, Collapse all lists Standard+; mirror paid (link card on Free); Timeline not on mobile. Source S30, S12, S9, S11.
- **U-32** (T) Dashboard tiles are bar or pie charts only. Source S30.
- **U-33** (T+J) Web notification panels (Trello bell, Jira bell); only the Jira bell icon is visible (tasks-105). Source unverified.
- **U-34** (J) Phone: Home "Ops overview", notification snooze, approvals with transition chips and approver count "2/7" (partly visible in tasks-78, tasks-82). Source S18 text.
- **U-35** (J) Drag-and-drop to a column whose transition is not allowed: how disallowed targets look, and the transition screen on drop. Not public.

---

## 7. India and construction-firm notes: PROPOSALS (not findings, not leader behaviour)

These are product proposals for the owner to decide. They are not things Trello or Jira do, and they are not research findings. Each says where an Indian interior or architecture firm may need the leader pattern adapted.

1. **Site as a first-class grouping.** Firms run several sites at once. Where Trello groups the timeline by List/Member/Label (TSK-115) and Jira groups lists by any field (TSK-159), add "Site / Project" as a group and swimlane option, and a site chip on every card front next to the labels.
2. **Snag lists map to checklists.** A snag walk produces 20–80 small defects per site. Trello's checklist with per-item assignee and due date (TSK-092) fits, but each item needs a photo (before/after) and a room/location tag; "Convert to card" (U-03) is how a big snag becomes its own task.
3. **Photo-first capture on phone.** Site supervisors work from the phone. Copy Trello's Inbox capture idea (TSK-125, TSK-187) as "snap a photo → card in Inbox", with the photo becoming the cover automatically (as Trello does for the first image, S10).
4. **WhatsApp as the notification channel.** Trello and Jira push notifications (TSK-192, TSK-201) should also go to WhatsApp, with the same three quick actions (change date, mark done, clear date) as WhatsApp reply buttons. Email is secondary.
5. **Material follow-ups.** A common task type is "follow up with vendor for material X"; it needs a vendor link, expected delivery date and quantity; the Dashboard tile "Cards per due date" (TSK-120) should show material follow-ups overdue separately.
6. **Supervisor assignment and limits.** Jira's column Max limits (TSK-172) translate to "max open tasks per supervisor"; highlight a supervisor's column or lane when exceeded.
7. **Hindi and mixed names.** Member avatars fall back to initials (TSK-141, tasks-25); initials must handle Devanagari names (first grapheme), and search must match both Latin and Devanagari spellings where the user typed them.
8. **Dates and money.** Dates in DD MMM YYYY (e.g. 20 Dec 2026) and 12-hour time with am/pm; any money field on a task (e.g. a variation cost) in INR with lakh/crore grouping (₹ 1,25,000). GST is not usually on a task, but a task linked to a purchase should show the GST-inclusive amount.
9. **Low bandwidth.** Trello shows a spinner while the activity panel loads (TSK-047); on site 3G, cache the board and allow offline card creation that syncs later (the Trello store description mentions offline capture with auto sync, S16 text, not verified in the app).
10. **Working week.** Many sites work six days; the timeline's weekend shading (TSK-113) must be configurable to shade only Sunday.

---

## 8. Open questions and unverified items

1. Trello's current list actions order including Archive this list, Archive all cards, list colour and Automation — only partial and older figures (tasks-94, tasks-95).
2. Trello Cover popover (size, colours, Unsplash photos, upload) — no figure found.
3. Trello Butler rule builder screens — no figure found.
4. Trello calendar and timeline with real dated cards (chip and bar appearance, drag to reschedule) — template cards were outside the reachable date range.
5. Jira WIP colours on the live board — help text only.
6. Toast / Undo behaviour after archive, move or delete in either product.
7. Phone swipe gestures on Trello cards; Jira mobile gestures are documented but not seen.
8. Store images are marketing frames; spacing and sizes on phone should be confirmed on a device.
9. Numbering: screenshots run tasks-01 to tasks-99, tasks-103 to tasks-152, with gaps where weak or duplicate captures were deleted (100–102 renamed into 02, 31, 35; 108, 116, 120, 145, 146 deleted).
10. Jira create dialog for company-managed spaces with transition screens, and the current work item "•••" menu, are still not seen live.


Source S40: signed-in check in the owner's Jira Cloud site, 21 Dec 2026, look only (both spaces were empty, so no card, card menu or drag behaviour could be seen without creating data; Trello could not be checked because the owner has no Trello account, and creating one needs his approval). Screenshots stored outside git in research-private/.

Source S41: signed-in checks on 21 Dec 2026 in the owner's test Atlassian account (owner approved use "any way"): Jira test items TER-1..3 created in sprint TER Sprint 1 and left in place for later checks; a Trello account was created with the same Atlassian login (14-day Premium trial). Screenshots stored outside git in research-private/.
