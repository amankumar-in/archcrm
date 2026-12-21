# Global shell: navigation, search, Create, notifications, settings, profile, help, command palette, theme

**Prepared:** 20 December 2026. **Module slug:** `global-shell`. **Checklist prefix:** `SHL`.

**Leaders:** Jira Cloud with Atlassian's new navigation (general availability from 17 March 2025; Atlassian planned every site to have it by the end of July 2025), including Jira's rename of "projects" to "spaces" (rolled out automatically from September 2025), and HubSpot's navigation (vertical left navigation launched in 2024, plum theme in 2025, admin-customisable menus in beta from late 2026).

**Scope.** This file describes the frame that sits around every module: the top bar, the left sidebar and how it collapses, resizes and is customised, the app switcher, global search, the global Create button and dialog, the notification drawer and notification preferences, the settings menu and settings area, the profile menu and theme switching, the help panel, the command palette and keyboard shortcuts, and the phone apps' tab bars. It describes what Jira and HubSpot really show, screen by screen, from their own help centres, their own videos, their App Store listings and Atlassian's published navigation source code. It does not describe ArchCRM. Section 7 is the only place where Indian interior and architecture firms are mentioned.

**Projects are now spaces.** Since September 2025 Jira calls its containers **spaces**, not projects: the sidebar section is "Spaces", the directory is "View all spaces", the ••• menu says "Space settings", the Create dialog's first field is "Space", and space admins manage the tabs (Atlassian announcement, S19; Create-dialog help, S20). Atlassian says only the word and the icon changed, not the behaviour. Most screenshots in this file were taken before the rename and still say "Projects"; images 71 to 73 show the renamed sidebar; wherever this file quotes "project" it is quoting an older image. A builder should use the current word, "space".

**How to read the evidence.** Every claim that rests on a picture names the picture. Pictures marked "2021", "2023" or "2024" show an older generation of the product; they are kept because the behaviour they show is still current or because no newer public picture exists, and the caption says so. Facts taken from Atlassian's published `@atlaskit/navigation-system` source code (sizes, delays, breakpoints) are exact for that package but were not watched in a live Jira site; they are in the "Unevidenced" list at the end of section 6 unless a screenshot also shows them.

---

## 1. Sources checked

All pages below were opened on 20 December 2026 with a headless browser or a page fetcher. Nothing was signed into.

| # | Source | What it confirmed |
|---|---|---|
| S1 | https://support.atlassian.com/navigation/docs/what-is-the-new-navigation-in-jira/ | The eight numbered areas of the new navigation (brand and app switching; For you, Recent, Starred, Apps; Spaces/Projects; other items such as Dashboards; Assets and Goals; More and Customize sidebar; Search and Create; AI Chat, Notifications, Settings, Account). Customize sidebar is personal. `Ctrl + [` toggles the sidebar. "Give feedback" at the bottom of the sidebar. Images 01, 05, 08, 09, 15, 16, 17, 18. |
| S2 | https://support.atlassian.com/navigation/docs/old-vs-new-navigation-in-jira/ | What moved: Your work became For you; projects moved from a top dropdown into the sidebar; project navigation moved from the sidebar to horizontal tabs; project settings moved behind "More actions" (•••); the collapse button sits top right of the open sidebar and top left when closed. |
| S3 | https://www.atlassian.com/software/jira/guides/navigation/overview | Names of the four regions (top bar, sidebar, project navigation, main content area); top bar lists expand/collapse sidebar, switch organizations/sites/apps, search and create "grouped together and centered", Rovo chat, Notifications, Help, Global settings, Account. Images 02, 04. |
| S4 | https://support.atlassian.com/jira-software-cloud/docs/navigate-to-your-work/ | Numbered picture of the new top bar and sidebar over the Filters directory page. Image 03. |
| S5 | https://support.atlassian.com/navigation/docs/what-is-the-new-navigation-in-jira-service-management/ | The same shell in Jira Service Management, queues nested in the sidebar and "pop out" of queues into the main area. Image 32. |
| S6 | https://community.atlassian.com/forums/discussion/2958737/jira-s-fresh-look-and-navigation | General availability announcement, rollout dates, Jira Labs switch for admins and users, "Customize your sidebar ... Drag the item to show, reorder, or hide", changes are visible to you only; project admins reorder and remove project tabs. |
| S7 | https://support.atlassian.com/navigation/docs/navigation-reference-guide/ and /navigation-in-one-minute/ | Why the navigation was rebuilt; link to the official YouTube playlist. |
| S8 | YouTube playlist PLaD4FvsFdarRjwecqc6Nhbg_9gg6vf00G (Atlassian): "Introduction to Jira's navigation | Top bar" (ANMPCnCQRds, 4 min 49 s), "| Side bar" (JCR2GgOE0I8, 10 min 7 s), "| Settings" (QoQqvoOazVw, 2 min 8 s), "| Full demo" (eg8mxC0aN_k, 25 min 51 s) | Frames captured from the 1080p stream. Top bar video: collapsed-sidebar peek at 1:31 (image 10), "Collapse sidebar [" tooltip at 1:46 (11), app switcher at 2:23 (19), search dropdown at 3:14 (20), other-app tab at 3:18 (21), Create dialog at 3:42 (22), Rovo Chat panel at 3:56 (23), notification drawer loading and loaded at 4:38 and 4:39 (68, 69), Help panel at 4:41 (70), profile menu at 4:47 (24). Side bar video: For you page at 1:10 (27), Recent flyout at 1:24 (06), Starred flyout at 1:35 (07), resize line at 2:06 (12), item "•••" menu with Hide from sidebar at 2:51 (13), "Plans hidden from sidebar / Move back to sidebar" toast at 2:55 (14). Settings video: settings menu at 0:21 (25), Jira admin settings sidebar at 0:40 (26). |
| S9 | https://support.atlassian.com/jira-software-cloud/docs/what-is-the-command-palette | Command palette: Cmd+K / Ctrl+K, does not open while a field is focused, "/" scopes to work items, spaces, boards, filters; chevron means "stays open"; existing shortcuts are shown beside commands. Image 28. |
| S10 | https://support.atlassian.com/jira-service-management-cloud/docs/overview-of-jira-cloud-keyboard-shortcuts/ and https://support.atlassian.com/jira-software-cloud/docs/use-keyboard-shortcuts/ | "?" (Shift + /) or Help > Keyboard shortcuts opens the shortcuts dialog; sections of the dialog; "Keyboard shortcuts are enabled" toggle; o, a, i, m, j, k, n, p; modifier keys per browser. No picture of the dialog. |
| S11 | https://support.atlassian.com/atlassian-cloud/kb/overview-of-in-app-notifications-in-atlassian-cloud-products/ | Bell count = new Direct notifications since the drawer was last opened; opening the drawer clears the count; Watching notifications do not add to the count but appear in the Watching tab. |
| S12 | https://community.atlassian.com/t5/Feedback-Forum-articles/Improving-the-way-you-manage-notifications/bc-p/1724001 | Animated picture of the notification drawer (2021 design): Direct and Watching tabs, "Only show unread" toggle, "Mark all as read", per-item "Mark as read" dot with tooltip. Image 29. |
| S13 | https://support.atlassian.com/jira-cloud-ios/docs/manage-your-notifications/ and /view-or-edit-your-account-settings/ | Phone tab bar names: Home, Projects, All work, Dashboards, Notifications. Swipe right to mark read or unread, swipe left to clear, ••• for mark all read / clear all, filter for Unread and Direct, account avatar opens account settings and Push notifications. The left menu of the same help site lists "Use dark theme" and "Switch between multiple Jira sites". |
| S14 | https://apps.apple.com/us/app/jira-cloud-by-atlassian/id1006972087 | Ten iPhone screenshots: Home, work item, Notifications, project Summary/Board/Calendar/Forms tabs, approvals, dark mode, reports. Images 35 to 39. |
| S15 | https://community.atlassian.com/t5/Jira-articles/Help-us-test-Jira-s-new-dark-theme/ba-p/2211399 and https://community.atlassian.com/t5/Jira-Software-articles/How-to-turn-on-dark-mode-in-Jira/ba-p/2371322 | Theme submenu in the profile menu with Light, Dark, Match system, Original (2023, old top navigation); dark Jira personal settings page with a Jira Labs "Command Palette" switch that says Ctrl + K. Images 30, 31. |
| S16 | Search results summarising https://support.atlassian.com/jira-product-discovery/docs/change-your-display-mode-in-jira-product-discovery-and-sync-across-other and the Jira Service Management equivalent (the pages themselves redirected to an index when opened) | Current wording: profile avatar > Appearance; app display mode Match system, Light, Dark; a global display setting that syncs across Atlassian apps; native mobile apps do not sync it. I could only read a search summary (the page redirected for me); the independent review read the page and confirmed it, adding that "Original" has been removed (R1). |
| S17 | https://cdn.jsdelivr.net/npm/@atlaskit/navigation-system@9.2.1/ (README, `constellation/*/usage.mdx`, `dist/es2019/ui/page-layout/*`, `ui/top-nav-items/*`) and `@atlaskit/primitives` breakpoints | Layout slots (banner, top nav start/middle/end, side nav header/content/footer, main, aside, panel); side nav default width 320 px, resize bounds 240 px to 50 vw; keyboard resize step 20 px; double-click on the splitter collapses; `Ctrl` + `[` toggle; peek (hover flyout) opens after 500 ms and closes 400 ms after the pointer leaves; side nav becomes an overlay below the `md` breakpoint (64 rem = 1024 px), closing on click outside; search box max width 680 px (780 px with the full-height sidebar) and collapses to an icon button below 30 rem (480 px); Create button is a primary button with a plus icon; every top-nav item's label is its tooltip and accessible name; skip links. Images 33, 34 are the package's own anatomy diagrams. |
| S18 | https://www.atlassian.com/blog/design/designing-atlassians-new-navigation | Design reasons: product navigation moved to the sidebar; top bar kept for universal actions; collapse discoverability problem; three base components (menu button, flyout menu, expandable menu); hover reveals an item's actions menu in the same place everywhere; indentation reduced to avoid truncation on small screens. |
| S25 | https://community.atlassian.com/forums/Jira-articles/Jira-Spaces-have-landed/ba-p/3117620 (images saved by the independent reviewer) | Post-rename pictures: Atlassian's stylised before/after graphic (image 71) and two user-posted screenshots in the comments, a Jira Service Management site (image 72) and a German-language site with the "More spaces" flyout (image 73). |
| S19 | https://community.atlassian.com/forums/Jira-articles/Evolving-Jira-terminology-Projects-will-soon-be-Spaces/ba-p/3034977 (June 2025, updated August 2025) | "Projects" become "spaces" across all Jira Cloud products, with a new icon; terminology only; rollout from September 2025, automatic, nothing for admins to do. The independent review (R1) reports 100% rollout on 10 November 2025 with no opt-out; I did not check that date. |
| S20 | https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/ | Create dialog fields use "Space" and "work type"; clicking outside the dialog minimises it into a dock at the bottom right instead of closing it, so the draft is kept; a Dock icon does the same; selecting the docked item resumes it; "Create another" keeps the same space and work type and may pre-fill fields. |
| S21 | https://support.atlassian.com/rovo/docs/accessing-chat/ | Four ways to open Rovo Chat in Jira: a Rovo button at the bottom right of the screen; **Ask Rovo** in the top bar near the avatar; typing `/ai` or `/rovo`; the browser extension. A hamburger menu at the chat's top left lists recent chats. |
| S22 | https://support.atlassian.com/jira-software-cloud/docs/manage-and-customize-the-project-navigation/ | Space and board admins customise the space tabs for everyone: Set as default, Rename, Move tab left/right or drag, Remove, "+" > Add to navigation. The default tab cannot be removed ("A space must always have a default tab"); the List and Apps tabs cannot be removed. |
| S23 | https://www.npmjs.com/package/@atlaskit/navigation-system (current release, per its changelog) | The layout now has a resizable chat-panel slot with a 320 px minimum, and side-nav resize bounds are configurable. Read via the review's pointer; package docs, not watched in a live site. |
| S24 | https://jira.atlassian.com/browse/JRACLOUD-85017 and https://jira.atlassian.com/browse/JRACLOUD-85043 | Public bug reports: "Mark all as read" clears only the notifications currently loaded (about 20), and items reappear unread after reopening. |
| R1 | docs/research/reviews/global-shell-review.md (independent review, 20 December 2026) | Confirmed against vendor pages I could not open myself: Jira avatar > Appearance > display mode Match system / Light / Dark (default Match system), synced across Atlassian apps with a per-app override, "Original" removed; HubSpot's beta notifications sidebar panel; AI summaries "up to three per rolling 24 hours"; HubSpot settings opened from inside a tool lands on that tool's settings; HubSpot help options by plan. Kept here as a pointer to the review only; the body cites the vendor pages (S16, S23, S24, H1, H3, H6) instead. |
| H13 | https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app | Phone: the menu button at the top left opens a left sidebar listing Contacts, Companies, Deals, Tickets, Projects and custom objects. The bottom of the screen is mentioned only for Search (a Search tab bottom right on iOS, a search bar at the bottom on Android). |
| H1 | https://knowledge.hubspot.com/help-and-resources/a-guide-to-hubspots-navigation (updated 15 September 2026) | Top bar order: sprocket, search, + Quick Create, calling, Marketplace, help, settings, notifications, Assistant, account dropdown; account menu items; "Share navigation feedback"; sidebar collapsed by default, hover to open, "Keep navigation open" icon bottom left, "More"; Bookmarks (up to ten; Manage; drag to reorder; Save); all top-level menus and their items. Images 40, 49. |
| H2 | https://knowledge.hubspot.com/contacts/search-within-your-hubspot-account | Cmd+K / Ctrl+K opens and closes search; Esc closes; Down arrow to first result; Shift+Up/Down jumps sections; category chips; All filters; pinned recent filters; grouped results; See more categories / See more; up to 100 record results; hover preview with Call, Email, Add note and other actions; Breeze summary and Ask Breeze; searchable fields per object. Images 52 to 56. |
| H3 | https://knowledge.hubspot.com/user-management/review-and-manage-bell-notifications | Bell panel tabs Unread, All, Trash, AI summary; Type filter; mark read/unread icons; bulk select with Mark as read, Mark as unread, Delete; hover actions; 30 days of history; AI summary of the last 24 hours, up to three per rolling 24 hours (beta); a new notifications sidebar panel (beta) beside the classic panel. No pictures of the panel on the page. |
| H4 | https://knowledge.hubspot.com/user-management/how-to-set-up-user-notifications-in-hubspot (updated 16 December 2026) | Channels Pop-up, Browser, Bell, Email, Mobile, Integrations; Set channel defaults panel with Sound; Most received / All notifications filters; Notification status; Expand all topics; Turn off all topics; Manage page per notification; some notifications cannot be turned off. Images 58, 59, 60. |
| H5 | https://knowledge.hubspot.com/user-management/profile-and-preferences (updated 22 October 2026) | Profile & Preferences opens from the account menu; profile image (upload, Gravatar, remove); Language; "Date, time, and number format"; phone number; Defaults (default page and brand); time zone under Users & Teams > Preferences > Working hours. Images 50, 51, 48. |
| H6 | https://knowledge.hubspot.com/help-and-resources/get-help-with-hubspot | Help Center panel per plan: AI support banner, HubSpot Academy search and videos related to the current page, Support with Chat, Email, Inbox and a phone number; mobile "Contact Support" form. Images 57, 67. |
| H7 | https://knowledge.hubspot.com/account-management/create-and-manage-custom-navigation-menus (BETA, updated 7 December 2026) | Admin navigation builder: Setup and Assign tabs, Add tools with search and categories, Organize tools preview, groups, "Unpin from navigation", default navigation, Turn on / Turn off, delete. Images 61, 62, 63. |
| H8 | https://product.hubspot.com/blog/new-hubspot-nav | HubSpot's design write-up of the 2024 navigation: collapsed icon rail with labelled hover menus. Image 47. |
| H9 | https://apps.apple.com/us/app/hubspot/id1107711722 | Five iPhone screenshots: Home with bottom tab bar (Home, Contacts, Deals, Tasks, separate search button), top bar icons, floating Breeze button, contact record, Breeze chat, notetaker, email composer. Images 64 to 66. |
| H10 | YouTube "HubSpot Navigation Overview: How to Use the HubSpot Dashboard and Main Menu" (IVM Group, yRFTyq5QIW0, 2024 navigation, 720p) | Hover flyouts on the collapsed rail at 0:44 (Bookmarks first-use tip), 0:52 (Commerce menu with "Add to bookmarks"), 1:33 (CRM menu), 2:54 (Content menu with BETA tags). Images 43 to 46. |
| H11 | YouTube "HubSpot Navigation Explained: Find Tools, Records & Workspaces Faster" (Nimble GTM, ZXmeSSrk12w, published 7 October 2026) | Current dark top bar with "Find in HubSpot", Breeze Assistant, +, calling, marketplace, help, settings, bell with red count 45, account name; sidebar kept open with a flat list of pinned tools and "More". Frame at 0:32. Images 41, 42. |
| H12 | Search summaries of HubSpot Community threads on "Night mode" | HubSpot desktop has no dark mode; the account menu offers "Switch to the classic theme" (image 50). **Partly unverified**: the community threads themselves were not opened. |

Not found anywhere public: Jira's keyboard-shortcut dialog, the contents of the notification drawer's ⋮ menu, HubSpot's current bell panel, HubSpot's global search results page, HubSpot's settings search box, and HubSpot's quick-create menu. These are listed in section 8.

---

## 2. The shell at a glance

![Pre-rename ("Projects", now "Spaces"): Jira's annotated new navigation, collapsed More menu on the left and open board on the right. Shows the eight numbered areas; the sidebar contains For you, Recent, Starred, Apps, Plans, Projects with Starred and Recent sub-lists, Roadmaps, Dashboards, Assets and Goals with external-link icons, More (Operations, Filters, Teams, Customize sidebar) and a "Get help with navigation" button at the bottom. Source S1.](img/global-shell-01-jira-nav-overview-annotated.png)

![The four regions named by Atlassian: Top bar across the top, Sidebar on the left, Project navigation (horizontal tabs) under the page title, Main content area. Source S3.](img/global-shell-02-jira-layout-regions.png)

Both leaders use the same skeleton:

- **A full-width top bar** that never changes between pages. Jira: sidebar toggle, app switcher, product logo on the left; Search and Create centred; Chat, bell, help, gear and avatar on the right. HubSpot: sprocket logo, a wide search box, then a row of icons (+, calling, marketplace, help, settings, bell), Assistant, and the account name with a caret.
- **A left sidebar** for moving between areas. Jira's is a wide labelled tree (320 px by default) that can be collapsed, peeked by hover, resized and customised. HubSpot's is either a narrow icon rail with hover flyouts (collapsed, the default) or a labelled list when the user pins it open.
- **A main area** that holds the module. Jira puts module-level navigation (Summary, Timeline, Backlog, Board ...) in horizontal tabs inside the main area, not in the sidebar.
- **Optional right panel** for AI chat (Jira Rovo Chat; HubSpot Breeze Assistant), help (HubSpot Help Center) and notifications (HubSpot bell panel).

---

## 3. Screen-by-screen walkthrough

### 3.1 Jira top bar

**Purpose.** Site-wide actions that do not depend on where you are. Atlassian's guide says the top bar is "always present" and the same across Atlassian apps (S3).

**Layout, left to right** (images 01, 03, 04):

1. **Sidebar toggle** (square-with-left-panel icon). Tooltip "Collapse sidebar" with a `[` key hint when the sidebar is open (image 11), "Expand sidebar" with the same hint when closed (image 10). When the sidebar is open the toggle sits in the sidebar header at the top right of the sidebar column in the older 2025 picture (image 09, left), and at the far left of the top bar when the sidebar is closed (image 09, right). In the 2025 video both states keep it at the far left (images 10, 11). Atlassian's source code calls this "top nav start", which "appears in the side nav when the side nav is expanded" (S17).
2. **App switcher** (2×2 squares icon). Opens the site and app switcher (section 3.2).
3. **Product logo and name**, for example the blue Jira mark and "Jira", or a custom site logo and name such as "Vitafleet" in red (images 10, 19). Clicking goes to the product home (assumed; not shown).
4. **Search** box, centred, grey placeholder "Search", magnifier icon, 1 px input border (image 04; S17). It widens to fill space up to 680 px and turns into an icon button on very narrow windows (S17, unevidenced visually).
5. **+ Create**, solid blue primary button with a plus icon, directly right of Search (images 01, 04).
6. **AI chat button**: outlined button with a sparkle-speech icon, labelled "Chat" in 2024 pictures, "Rovo Chat" in the 2025 video (images 01, 23, 24) and **"Ask Rovo"** in Atlassian's current help (S21). Opens the AI chat panel on the right (section 3.12). Separately, a round Rovo button floats at the bottom right of the screen (S21; not pictured).
   - On some plans an outlined **Upgrade** button sits between Create and the chat button (image 02).
7. **Notifications** bell. In the 2025 video it shows a red "9+" badge (images 23, 25).
8. **Help** (question mark in a circle).
9. **Settings** (gear). Opens the settings menu (section 3.9).
10. **Profile** avatar (round photo or initials). Opens the profile menu (section 3.10).

**Plan and site differences.** The right-hand group is not identical on every site: image 03 has no chat button and image 02 has an extra Upgrade button. What is fixed is the order and the grouping.

**Density.** The top bar is a single row about 48 px high at 1x in the pictures, with 32 px icon buttons and no text labels except Search, Create and Chat.

**States.**
- Selected state: an icon button whose menu or panel is open gets a light blue filled background (gear in image 25, Chat in image 23, app switcher in image 19). Atlassian's source passes `isSelected` for this (S17).
- Badge: the bell shows a red count; "9+" when more than nine (image 23).
- Tooltips: every icon button shows its label on hover; the label is also its accessible name (S17).

**Old versus new.** Image 04 shows the 2020-2024 top bar faded above the new one: the old bar had dropdown menus "Your work", "Projects", "Filter", "Dashboards", "Teams", a grey Create button, a narrower Search, and rocket/help/gear/avatar icons. The new bar removed all the dropdowns and moved them into the sidebar (S2, S18).

![The Jira top bar old and new: faded old bar with Your work, Projects, Filter, Dashboards, Teams dropdowns; new bar with sidebar toggle, app switcher, Jira logo, Search (typing "test"), + Create, Chat, bell, help, gear, avatar, and the open search dropdown with Jira, Confluence, Home tabs, "ISSUES 99+" and "FILTER BY PROJECT". Source S3.](img/global-shell-04-jira-top-bar-old-vs-new.png)

![Numbered parts of the top bar and sidebar over the Filters directory: 1 app switcher, 2 product logo, 3 For you, 4 Projects/Filters/Dashboards, 5 Teams, 6 Plans, 7 Apps, 8 Create, 9 Search, 10 utility icons (bell, help, gear, avatar). "Customize sidebar" sits at the end of the sidebar list. Source S4.](img/global-shell-03-jira-nav-numbered-filters-page.png)

### 3.2 Jira app switcher (sites and apps)

**How to get there.** Click the 2×2 squares icon in the top bar.

**Layout** (image 19). A two-column popover drops from the icon and overlaps the sidebar:
- **Left column: organisations and sites.** One row per site the user can reach: a square tile with two letters on a pastel background ("At", "Ji", "Fo", "Em" ...) and the site name ("Atlassian", "Atlassian External", "Vitafleet", "jira-feedback" ...). The current site has an outlined tile. The column scrolls.
- **Right column: the chosen site.** Header with site name in bold ("Vitafleet") and the user's email underneath. Then a list of apps with their coloured app icons: Home, The Hub, Jira (with site name underneath and a chevron to expand), Confluence (chevron), Loom (chevron), Focus, Jira Product Discovery, Compass, Bitbucket, Jira Service Management, Assets, Trello, Goals (chevron), Teams ... The chevron expands an app into its instances (seen expanded in later frames of the same video).
- Hovering a site on the left switches the right column to that site (the cursor is on "Vitafleet" in image 19).

![Jira app switcher: left column of sites with two-letter tiles, current site "Vitafleet" outlined; right column with the site name, the user's email and the app list (Home, The Hub, Jira, Confluence, Loom, Focus, Jira Product Discovery, Compass, Bitbucket, Jira Service Management, Assets, Trello, Goals) with expand chevrons. Source S8, top bar video 2:23.](img/global-shell-19-jira-app-switcher.png)

### 3.3 Jira global search

**How to get there.** Click the Search box, or press `/` (old documented shortcut, see section 3.14). The box gets a blue focus ring and its placeholder becomes "Search Jira" (image 20).

**Dropdown layout** (images 04, 20, 21). A large panel drops under the box, as wide as the box plus a filter column:
- **Tabs** across the top: "All", "Jira", "Confluence", "Bitbucket", "Compass" (the apps on the site). The current app is underlined in blue. Older picture: "Jira", "Confluence", "Home".
- **Before typing (Jira tab):** "RECENTLY VIEWED" (one work item with its type icon, key and summary: "EC-1 Integrate data sources and APIs"), then "RECENT BOARDS, PROJECTS, FILTERS AND PLANS" (EC2, EC board, Kanban board, EchoGrid (EC), NovaTrack (NOV), HelpHub (HEL), My Kanban Project (KAN)) with a faint right-aligned hint letter.
- **After typing** (image 04): "ISSUES" with a count chip "99+", each row with type icon, key, summary, project name and "Recently viewed".
- **Filter column on the right:** "LAST UPDATED" chips (Any time, Today, Yesterday, Past 7 days, Past 30 days, Past year; Any time selected), "FILTER BY PROJECT" checkboxes with project avatars and "Show more", "FILTER BY ASSIGNEE" checkboxes with avatars and "Show more", "FILTER BY REPORTER" ("Reported by me"), "FILTER BY STATUS" (Open, Done), and a "Give feedback" link.
- **Footer:** "Go to all:" chips (Boards, Projects, Filters, Plans, People); a row "View all work items" with a return-key icon; a row "Search all apps" with a strip of app icons, "+ more" and a ⌘ + return hint.
- **Other app tab** (image 21): choosing Confluence shows Confluence's recent items and an "Advanced search" row with "Search all apps".

**Interactions.** Typing filters live. Return opens the highlighted row. The "View all work items" row goes to the full work item search (JQL list). Tabs switch the searched app without closing the dropdown.

![Jira search dropdown before typing: tabs All, Jira, Confluence, Bitbucket, Compass; RECENTLY VIEWED; RECENT BOARDS, PROJECTS, FILTERS AND PLANS; right column LAST UPDATED chips and FILTER BY PROJECT / ASSIGNEE / REPORTER / STATUS; footer "Go to all:" chips, "View all work items", "Search all apps". Source S8, top bar video 3:14.](img/global-shell-20-jira-search-dropdown.png)

![Jira search with the Confluence tab chosen inside Jira's search box, showing Confluence recent items and an Advanced search row. Source S8, top bar video 3:18.](img/global-shell-21-jira-search-other-app-tab.png)

### 3.4 Jira global Create

**How to get there.** Click "+ Create" in the top bar, or press `c` anywhere outside a text field (S10).

**Dialog** (image 22). A modal over a dimmed page, about 830 px wide at 1x, white, rounded corners:
- Title "Create Story" (changes with the chosen work type). Top-right icons: minimise (—), shrink/expand (two diagonal arrows), ••• more, × close.
- Helper line: "Required fields are marked with an asterisk *".
- **Project*** dropdown with project avatar ("EchoGrid (EC)"). Since the rename this field is **Space** (S20). Atlassian's help says some fields may be pre-filled from configuration and creation history (S20).
- **Work type*** dropdown with type icon ("Story") and a link "Learn about work types" with an external-link icon.
- A divider, then **Status** as a lozenge button "To Do ⌄" with help text "This is the initial status upon creation".
- **Sprint** "Select sprint" with help text "Jira Software sprint field".
- **Summary*** text input (focused, blue border).
- **Parent** "Select parent" with help text about the hierarchy; **Components** (disabled, "None"); further fields scroll.
- Sticky footer: checkbox "Create another" on the left; "Cancel" (subtle) and "Create" (blue primary) on the right.

**Behaviour (from S20; one video frame shows the layout only).** "Create another" keeps the dialog open after saving, with the same space and work type, for the next item. Clicking outside the dialog does not discard it: it minimises into a dock at the bottom right of the screen so the draft is kept; the Dock icon in the header does the same; selecting the docked item reopens it in docked or full form. The frame suggests a fixed header and footer around a scrolling form; that was not watched.

![Jira Create dialog: title "Create Story", minimise/expand/more/close icons, Project*, Work type*, Status lozenge "To Do", Sprint, Summary* focused, Parent, Components, footer with "Create another", Cancel and Create. Source S8, top bar video 3:42.](img/global-shell-22-jira-create-dialog.png)

### 3.5 Jira left sidebar: contents

**Purpose.** Moving between spaces (projects), saved views and apps. It replaces the old top dropdowns (S2).

**Default order** (images 01, 03, 05, 10): For you; Recent ›; Starred ›; Apps; Plans; Projects, now labelled **Spaces** (S19) (with + and ••• on hover); Roadmaps; Filters; Dashboards; Teams; Operations (when enabled); a gap; Assets and Goals with external-link icons (they open other Atlassian apps); More (••• "More") holding hidden items and "Customize sidebar". At the very bottom, a full-width outlined button "Get help with navigation" (image 01) or a link "Give feedback on the new navigation" with a megaphone icon (images 10, 12, 26).

**Row anatomy.** 16 px line icon, label in 14 px text, row about 32 px high, hover grey fill, selected row light blue fill with blue text and a 2 px blue bar at the far left edge (images 01, 05: "Mobile app", "Blueshift board"). Expandable items show a chevron › on the right (Recent, Starred open flyouts; Projects, Filters, Dashboards expand inline). Hover reveals "+" (create) and "•••" (more actions) at the right end of the row (images 01, 15, 16).

**Spaces section, shown as "Projects" in these older images** (images 01, 05, 15). Under the section heading: a "Starred" subheading listing starred projects with their avatars; selecting a project expands it inline to show its boards ("Blueshift board", "Gravity board"); a "Recent" subheading; then "View all projects" (now "View all spaces") with a list icon. Hovering a space shows "+" and "•••".

**Filters section** (image 16, left, and image 10): "Search work items", then "Default filters" (expandable: My open work items, Reported by me, All work items, Open work items, Done work items, Viewed recently, Created recently, Resolved recently, Updated recently), "Starred" filters, "Recent" filters, "View all filters".

**Dashboards section** (image 16, right): "Starred" dashboards, then "View all dashboards".

**Apps section** (image 17): "Your apps" (installed Marketplace apps such as Tempo, Clockwork, ScriptRunner Enhanced Search, Whiteboards, Xray), "Recommended for your team" (eazyBI, BigPicture, PowerBI), "Explore more apps". Selecting an app opens it in the main area with the app's own vertical icon strip.

**Jira Service Management variant** (image 32): the selected service project expands to "Queues" with starred queues and counts (All open 89, Level 2 - Global SSO 41), a "pop out" icon next to Queues moves the queue list into the main area when the sidebar is collapsed.

![Starred flyout from the sidebar: title "Starred", "Search starred items" box with a filter icon, list of starred plans, projects and boards each with an orange star, "View all my starred" at the bottom. Source S1.](img/global-shell-05-jira-starred-flyout.png)

![Recent flyout: title "Recent", "Search recent items" box, a "More than a month" group heading, rows with item icon, name and "15 days ago" (Default dashboard - Vitaroute, Dashy, [Demo C] Marketing Dashboard, Blog Writing, All open, Customer Support, Quickstart guides), a scrollbar, and "View all recent items". Source S8, side bar video 1:24.](img/global-shell-06-jira-recent-flyout.png)

![Starred flyout in the 2025 video: "Search starred items" with a filter icon, starred dashboards, filters and projects with orange stars, "View all starred items". Source S8, side bar video 1:35.](img/global-shell-07-jira-starred-flyout-filter.png)

![Filters and Dashboards expanded inline in the sidebar, each with + and ••• on hover; Filters shows Search issues, Starred and Recent filters; Dashboards shows Starred dashboards and View all dashboards. Source S1.](img/global-shell-16-jira-filters-dashboards-sections.png)

![Apps section expanded: "Your apps" (Tempo selected, Clockwork, ScriptRunner Enhanced Search, Whiteboards, Xray), "Recommended for your team", "Explore more apps"; the app opens in the main area. Source S1.](img/global-shell-17-jira-apps-section.png)

**After the rename (images 71 to 73).** Atlassian's announcement graphic (image 71) is a stylised mock, not a live screen (it still shows the old "Your work" item); it shows only that the section label changed from "Projects" with a rocket icon to "Spaces" with a planet icon, and "View all projects" became "View all spaces". Two real sites posted by users in the comments of the same announcement show the result:
- A Jira Service Management site (image 72): the sidebar section "Spaces" with + and •••; under "Starred", a service space expanded into its own navigation (Queues with •••, Views, Reports, Operations, Knowledge Base selected, AI agents with a "NEW" tag, Customers, Channels ›, Raise a request, Customer notification logs). The breadcrumb reads "Spaces / … / Knowledge base" and the right panel has a "Space" field. So for service spaces the space navigation stays in the sidebar rather than in horizontal tabs.
- A German-language site (image 73): the section "Bereiche" (Spaces) with + and •••, "Mit Stern markiert" (Starred) and "Aktuell" (Recent) sub-lists, then a row "Weitere Bereiche ›" (More spaces) that opens a flyout with a search box "Alle Spaces suchen" (Search all spaces), a "Letzte" (Recent) group, more spaces, and "Alle Bereiche anzeigen" (View all spaces) at the bottom. This flyout replaces the inline "View all projects" row seen in the pre-rename images. The English wording is unconfirmed (section 6.21).

![Atlassian's stylised before/after graphic for the rename: "Projects" (rocket icon) with "View all projects" becomes "Spaces" (planet icon) with "View all spaces". A marketing mock, not a live screen. Source: community.atlassian.com, "Jira Spaces have landed" (https://community.atlassian.com/forums/Jira-articles/Jira-Spaces-have-landed/ba-p/3117620).](img/global-shell-71-jira-projects-to-spaces-before-after-mock.png)

![Real Jira Service Management site after the rename (names blurred by the poster): "Spaces" section, a service space expanded in the sidebar into Queues, Views, Reports, Operations, Knowledge Base, AI agents (NEW), Customers, Channels, Raise a request, Customer notification logs; breadcrumb "Spaces / … / Knowledge base"; "Space" field in the right panel. Source: user comment on "Jira Spaces have landed" (image https://us.v-cdn.net/6038660/uploads/images/410629iDF36DC9DD39199C9/spaces.jpg).](img/global-shell-72-jira-jsm-space-sidebar-post-rename.png)

![Real German-language Jira site after the rename (content blurred by the poster): "Bereiche" section, "Weitere Bereiche ›" (More spaces) opening a flyout with "Alle Spaces suchen" (Search all spaces), "Letzte" (Recent) and "Alle Bereiche anzeigen" (View all spaces). Source: user comment on "Jira Spaces have landed" (image https://us.v-cdn.net/6038660/uploads/images/409937i3BFC122C25B908B4/2025-10-02_001.png).](img/global-shell-73-jira-more-spaces-flyout-german.png)

![Jira Service Management sidebar: the service project expanded to Queues with starred queues and counts, and a pop-out icon that moves queues into the main area. Source S5.](img/global-shell-32-jsm-queues-pop-out.png)

### 3.6 Jira sidebar: collapse, peek, resize, keyboard

- **Collapse.** Click the toggle or press `Ctrl` + `[` (S1; tooltip in image 11). The sidebar disappears and the main area takes the full width (image 09).
- **Peek.** With the sidebar collapsed, hovering the expand toggle slides the whole sidebar in as a floating overlay above the page, with a shadow and the page dimmed beneath it, without changing the saved state (image 10). The tooltip "Expand sidebar [" shows at the same time. Source code: the peek starts after 500 ms of hover and closes 400 ms after the pointer leaves; it does not open while another top-bar menu is open (S17).
- **Resize.** Hovering the right edge of the sidebar shows a 2 px blue vertical line along the full height (image 12); dragging changes the width. Bounds in source: 240 px minimum, half the window maximum, default 320 px; keyboard resizing in 20 px steps with an accessible "% width" value; double-clicking the line collapses the sidebar (S17).
- **Small windows.** Below 1024 px wide the sidebar becomes an overlay that closes when the user clicks outside it; its open/closed state is kept separately from the desktop state (S17; not seen on screen).

![Collapsed versus open: the open sidebar has the toggle highlighted in its header; the collapsed layout puts the toggle at the far left of the top bar and the page takes the full width. Source S1.](img/global-shell-09-jira-collapse-expand-button.png)

![Peek: with the sidebar collapsed, hovering the expand icon shows the tooltip "Expand sidebar [" and the full sidebar floats over the dimmed page, including Filters > Default filters and "Give feedback on the new navigation". Source S8, top bar video 1:31.](img/global-shell-10-jira-collapsed-peek-flyout.png)

![Tooltip "Collapse sidebar [" on the toggle when the sidebar is open. Source S8, top bar video 1:46.](img/global-shell-11-jira-collapse-tooltip-shortcut.png)

![Resize: the pointer on the sidebar's right edge shows a blue full-height line. Source S8, side bar video 2:06.](img/global-shell-12-jira-sidebar-resize-handle.png)

### 3.7 Jira sidebar: per-item menus, hiding, customising

- **Item ••• menu** (image 13): hovering "Plans" shows "+" and "•••"; the ••• menu lists "Create demo plan", "Admin configuration", and "Hide from sidebar" (eye-slash icon).
- **Hide with undo** (image 14): after "Hide from sidebar", a toast appears bottom left with a green tick, "Plans hidden from sidebar", a link "Move back to sidebar" and a × close. The item moves into More.
- **Space ••• menu, shown as the project menu in these images** (image 15): "Add to starred" or "Remove from starred", "Add people", "Save as project template" (2025 video), "Project settings" (now "Space settings"), "Set project background ›" (header version), "Archive project", "Delete project" in red, and a footer showing the project type ("Team-managed / Software project: Scrum"). The same menu is reachable from the ••• next to the project name in the page header.
- **Customize sidebar** (image 08): from More > Customize sidebar, a modal "Customize your sidebar". Section "Jira navigation" ("The following navigation items are available in Jira.") lists every item with a drag handle (⋮⋮), a checkbox, its icon and label, and a ••• menu. "For you" has a disabled ticked checkbox and no handle (it cannot be hidden or moved). Dragging a row shows a blue drop line with a dot at the left end and a floating copy of the row. Unticked rows (Filters, Teams, Apps in the picture) go to More. Section "App shortcuts" ("The following Atlassian apps are available for your organization.") lists Assets, Goals with the same controls. Changes save immediately and are visible only to the user (S1, S6). Rows can also be moved with the up and down arrow keys (S1).

![Customize your sidebar dialog: Jira navigation list with drag handles, checkboxes and ••• per row, "For you" locked; "Apps" being dragged with a blue drop line; App shortcuts section with Assets and Goals; the More menu on the left showing Filters, Teams, Apps and Customize sidebar. Source S1.](img/global-shell-08-jira-customize-sidebar-dialog.png)

![Hover on "Plans" reveals + and •••; the ••• menu shows Create demo plan, Admin configuration, Hide from sidebar. Source S8, side bar video 2:51.](img/global-shell-13-jira-nav-item-more-hide.png)

![Toast after hiding: green tick, "Plans hidden from sidebar", "Move back to sidebar" link and close ×. Source S8, side bar video 2:55.](img/global-shell-14-jira-hidden-toast-move-back.png)

![Pre-rename (project menu, now the space menu): ••• menu from the sidebar (Add to starred, Add people, Project settings, Archive project, Delete project, project type footer) and from the page header (adds Remove from starred, Set project background). Source S1.](img/global-shell-15-jira-project-more-actions.png)

### 3.8 Jira project navigation tabs (module-level navigation inside the main area)

Under the breadcrumb ("Projects / Mobile app") and the page title with its ••• menu, a row of tabs with icons: Summary, Timeline, Backlog, Board, Calendar, Reports ⌄, Components, Code, Releases, "More (6)" and "+" (images 01, 18). The selected tab is blue with a 2 px underline. Space (and board) admins customise the tabs for everyone in the space (S22): hover a tab > More actions > Set as default, Rename, Move tab left / Move tab right, or Remove; tabs can also be dragged; "+" > Add to navigation brings a removed tab back. The default tab cannot be removed until another tab is made default, and the List and Apps tabs can never be removed. Only the tab row is pictured (image 18); the menu is not.

![Horizontal project tabs: Timeline, Backlog, Board (selected), Calendar, Reports, Code, Releases, More (6), +. Source S1.](img/global-shell-18-jira-horizontal-project-tabs.png)

### 3.9 Jira settings menu and settings area

**How to get there.** Gear icon in the top bar.

**Menu** (image 25), a popover about 360 px wide:
- Header "Personal Jira settings" with a "Search (⌘ + K)" button on the right.
- "General settings: Manage language, time zone, and other personal preferences".
- "Notification settings: Manage email and in-product notifications from Jira".
- Heading "Jira admin settings" (admins only): System, Products, Projects, Work items, Apps, each with an icon and a one-line description.
- Heading "Atlassian admin settings": "User management: Manage users, groups, and access requests" with an external-link icon.

**Settings area** (image 26). Choosing System replaces the normal sidebar with a settings sidebar: a back arrow and "Jira admin settings", a "Switch settings" dropdown (System, Products, Projects, Work items, Apps, Operations) and the page list for that group in small grouped headings (Automation, User interface, Import and export, Mail, Admin helper ...). The main area shows the page title ("System settings") and the page content. (An earlier draft of this file mentioned a "Search Jira admin" box; image 26 does not show one, so the claim is withdrawn.)

![Jira settings menu: Personal Jira settings (General settings, Notification settings) with a Search (⌘ + K) button, Jira admin settings (System, Products, Projects, Work items, Apps), Atlassian admin settings (User management, external). Source S8, settings video 0:21.](img/global-shell-25-jira-settings-menu.png)

![Jira admin settings: settings sidebar with back arrow, "Switch settings" dropdown open (System, Products, Projects, Work items, Apps, Operations), grouped page list; main area "System settings". Source S8, settings video 0:40.](img/global-shell-26-jira-admin-settings-sidebar.png)

### 3.10 Jira profile menu and theme

**Menu** (image 24): a card with the user's photo, name in bold and email; then Profile, Account settings, Theme › (half-filled circle icon); a separator and "Log in" (to another account); "Switch account"; "Log out".

**Current theme setting (Appearance)** (S16; not pictured). Avatar > **Appearance**. Atlassian says this setting is rolling out gradually, so during the rollout some sites still show the older "Theme ›" entry in the profile menu, as in the 2025 video (image 24). The app display mode offers **Match system**, **Light** and **Dark**; the default is Match system. A global display mode, set on a display-settings page reached through "Customize display settings", applies to every Atlassian app that uses the global setting; an individual app can override it. Changes apply immediately. The native mobile apps do not take part in this sync. The old "Original" option has been removed. The 2025 video frame (image 24) still shows the entry as "Theme ›"; current help calls it Appearance.

**Legacy pictures (2023, old top navigation).** Image 30 shows the earlier Theme submenu with four thumbnailed options, Light, Dark, Match system and Original, and a blue bar on the selected one. Image 31 shows Jira in dark mode at that time: near-black background, light grey text, blue primary buttons, and the same four choices as radio cards on the personal settings page. Neither picture shows where the setting lives today.

![Jira profile menu (2025 video): name and email, Profile, Account settings, Theme › (current help: Appearance), Log in, Switch account, Log out. Source S8, top bar video 4:47.](img/global-shell-24-jira-profile-menu.png)

![LEGACY (2023, old navigation): Theme submenu with Light, Dark, Match system, Original, opened from the avatar menu. Today the entry is Appearance and Original is gone. Source S15.](img/global-shell-30-jira-theme-menu-2023.png)

![LEGACY (2023, old navigation): Jira personal settings in dark mode: Theme radio cards Light, Dark, Original, Match system, and a Jira Labs card "Command Palette ... Open the command palette from anywhere in Jira by using ctrl + K". Source S15.](img/global-shell-31-jira-dark-personal-settings-2023.png)

### 3.11 Jira notification drawer

**How to get there.** Bell icon. The count on the bell counts new Direct notifications since the drawer was last opened; opening the drawer clears the count; Watching notifications do not count (S11).

**Layout in the 2025 navigation** (images 68, 69; top bar video 4:38 to 4:39). A floating panel about 560 px wide drops from the bell, which stays in its selected (filled) state:
- Header: "Notifications" in large type; on the right the switch "Only show unread" (off in the video), an "open in new tab" icon (square with arrow) and a ⋮ menu. Community posts say "Mark all as read" now sits in that ⋮ menu (S12 search summary; the menu was not opened in the video and Atlassian's docs do not say). Bug reports say "Mark all as read" only acts on the notifications already loaded, about 20 at a time (S24).
- Tabs "Direct" (selected, blue underline) and "Watching".
- An optional promotional card at the top of the list, with its own ••• menu: "Get instant Jira updates in Microsoft Teams" with body text and a "Connect to Teams" link.
- Day heading "Today".
- Each notification: actor avatar; one bold sentence ("Charlie Sutton is now following your project", "Emily Love mentioned you in a comment") with relative time ("3 hours ago"); the item with its type icon; and a grey context line. For example, Charlie Sutton's card shows the item "Demos for new navigation" with the line "Atlassian Home • On track", while Emily Love's comment card shows the item "Admin Hub IA/Nav GTM Launch Plan" with the line "Betty Sheu"; and, for comments and updates, a bordered quote box with two lines of the text cut with "...". A blue unread dot at the right.
- Grouping: further updates on the same item fold into a link under the first notification, "+1 update from Alejandra Yablonski", with a small avatar.
- Loading: while comment bodies load, the quote boxes show grey skeleton bars (image 68), then fill in (image 69).

**2021 design** (image 29) for comparison: the same title, switch, tabs and cards, plus a "TODAY" heading with "Mark all as read" on the right and a dark "Mark as read" tooltip on hovering the unread dot.

![Jira notification drawer while loading (2025): header with Only show unread, open-in-new-tab and ⋮; notification cards whose quote boxes are grey skeleton bars. Source S8, top bar video 4:38.](img/global-shell-68-jira-notifications-drawer-loading.png)

![Jira notification drawer loaded (2025): Notifications title, Only show unread switch, open-in-new-tab, ⋮, Direct and Watching tabs, Microsoft Teams promo card with Connect to Teams, Today group, cards with avatar, sentence, time, item, context line, quote box, unread dot, and "+1 update from Alejandra Yablonski". Source S8, top bar video 4:39.](img/global-shell-69-jira-notifications-drawer-2025.png)

![Jira notification drawer (2021): Notifications title, Only show unread switch, Direct and Watching tabs, TODAY group, Mark all as read, unread dots with a "Mark as read" tooltip, comment previews. Source S12.](img/global-shell-29-jira-notifications-drawer-2021.png)

### 3.11a Jira Help panel

Clicking the question-mark icon opens a docked panel on the right, full height under the top bar, with the title "Help" centred and a close × (image 70; top bar video 4:41). The icon stays selected. Items, each with a line icon, and an external-link icon where they leave Jira: "Find out what's changed in Jira" ↗, "Read about the new navigation" ↗, "Moving from Opsgenie", "Browse complete documentation" ↗, "Learn with Atlassian University" ↗, "Ask our community forum" ↗, "Contact support" ↗, "Give feedback about Jira", "Keyboard shortcuts", "Get Jira Mobile" ↗. "Keyboard shortcuts" opens the shortcut dialog (S10).

![Jira Help panel docked on the right: Find out what's changed in Jira, Read about the new navigation, Moving from Opsgenie, Browse complete documentation, Learn with Atlassian University, Ask our community forum, Contact support, Give feedback about Jira, Keyboard shortcuts, Get Jira Mobile. Source S8, top bar video 4:41.](img/global-shell-70-jira-help-panel.png)

### 3.12 Jira AI chat panel (Rovo Chat)

Clicking the AI chat button ("Rovo Chat" in the video, "Ask Rovo" in current help, S21), the floating Rovo button at the bottom right, or typing `/ai` or `/rovo` opens Rovo Chat. In the video it is a right-hand panel (image 23). A single frame cannot show whether it pushes the page narrower or covers it; Atlassian's newer layout code gives the chat panel its own resizable slot with a 320 px minimum (S23). The panel has a slim vertical icon strip (Chat, History, Agents; and lower down feedback, settings, help) and the chat column: title "Chat", "New" button, expand-to-full-screen icon, close ×; suggestion chips ("Write an update about my week"); a progress line ("Analyzing: Reviewing your question."); and a composer "Write a prompt to get started" with "+", "Deep research", "Search" chips and a send button. Footer note "Uses AI. Verify results."

![Rovo Chat panel docked on the right with icon strip (Chat, History, Agents), New, expand, close, a sent prompt, "Analyzing" status, and the prompt box with Deep research and Search chips. Source S8, top bar video 3:56.](img/global-shell-23-jira-rovo-chat-panel.png)

### 3.13 Jira "For you" page

The first item of the sidebar (image 27). Heading "For you", "Recent projects" row of cards (project avatar, name, project type, "Quick links" with "My open work items" and a count, "Done work items", and a "1 board ⌄" footer), "View all projects" link at the right; then tabs "Worked on", "Viewed", "Assigned to me" (with a count), "Starred", "Boards"; then a list grouped by time ("IN THE LAST WEEK"). The Boards tab in image 27 shows a starred table of boards. On sites with Jira Service Management, a right column shows an "On-call schedules" card listing schedules with avatars and "+7 more", and an "Alerts" card with an illustrated empty state, "Configure your alerts" and "Read more about alerting" (images 23, 27). A "We couldn't list the schedules" error state appears in other frames of the same video (top bar video 3:14) but not in these images.

![For you page with the Boards tab: Recent projects cards, Worked on / Viewed / Assigned to me / Starred / Boards tabs, a starred board table. Source S8, side bar video 1:10.](img/global-shell-27-jira-for-you-page.png)

### 3.14 Jira command palette and keyboard shortcuts

**Command palette** (image 28). Cmd+K (Mac) or Ctrl+K (Windows) opens a centred floating panel with:
1. A search field with placeholder "Type a command or "/" to search issues, projects, and more".
2. A highlighted first row "/ Search issues, projects, and more ›" (the chevron means the palette stays open for a second step).
3. Group "PROJECT NAVIGATION": Go to backlog (key hint 1), Go to reports (2), Go to timeline (4), Go to issues.
4. Group "QUICK ACTIONS": Create issue (C), Search on current page (F).
5. Footer "Got feedback? Let us know".

It does not open when the cursor is in a field; in a rich-text field Cmd/Ctrl+K inserts a link instead (S9). Commands that already have a shortcut show the key on the right; that key works without opening the palette (S9). The palette also edits the selected work item (status, assignee, parent, sprint, due date, labels, priority, link, move, delete) according to the help index (S9).

**Shortcut dialog.** "?" (Shift + /) or Help > Keyboard shortcuts opens a dialog grouped into Global shortcuts, Navigating work items, Work item actions and app-specific sections, with a "Keyboard shortcuts are enabled" switch to turn them all off (S10). No picture was found (section 8). Confirmed keys: c create, o open, a assign, i assign to me, m comment, j/k down/up, n/p next/previous column, 1, 2, 4 project views, f search on page. Older documentation lists `/` focus search and `g` then `d` dashboard; not confirmed for the current release (section 8).

![Jira command palette with numbered parts: search field, "/ Search issues, projects, and more ›", PROJECT NAVIGATION with key hints 1, 2, 4, QUICK ACTIONS Create issue (C) and Search on current page (F), feedback footer. Source S9.](img/global-shell-28-jira-command-palette.png)

### 3.15 Atlassian layout rules (from the design system)

Image 33 is Atlassian's own anatomy diagram for the layout used by Jira: 1 Banner (optional), 2 Top nav split into 2a start, 2b middle, 2c end, 3 Side nav with 3a header (fixed), 3b content (scrolls), 3c footer (fixed), 4 Main, 5 Aside, 6 Panel. Image 34 shows the top-nav anatomy in dark mode: start (toggle, app switcher, logo), middle (Search, + Create), end (bell, help, gear, avatar). The design system's rules: keep slots in that order so tab order, screen-reader order and skip-link order match; give the side nav, panel and top-nav end a unique label; do not add your own buttons to the top bar; use the top bar's own button components so custom site colours apply (S17). On windows 1024 px wide or less the right panel becomes an overlay (S17).

![Atlassian layout anatomy (light): banner, top nav start/middle/end, side nav header/content/footer, main, aside, panel. Source S17.](img/global-shell-33-ads-layout-anatomy-light.png)

![Atlassian top nav anatomy in dark mode: start (toggle, app switcher, Atlassian logo), middle (Search, + Create), end (bell, help, gear, avatar). Source S17.](img/global-shell-34-ads-top-nav-anatomy-dark.png)

---

### 3.16 HubSpot top bar

**Layout** (images 40, 41; H1). A dark full-width bar (plum in 2025, image 40; charcoal in the October 2026 video, image 41):
1. **Sprocket** logo at the far left above the sidebar: goes to the default home page (H1).
   - HubSpot's help shows an "Upgrade" item in the top bar of free accounts (the Free-plan help picture on H6, not saved here); it varies by plan.
2. **Search** box, pill-shaped, wide (about 40% of the bar), placeholder "Search HubSpot" (2024-2025) or "Find in HubSpot" (2026), magnifier on the right; 2024 version shows a "⌘ K" or "Ctrl K" key hint inside the box (images 47, 43).
3. **+** (Quick Create) in a circle: creates a contact, company, deal, ticket or task (H1). Menu not pictured.
4. **Calling** (phone icon).
5. **Marketplace** (shop icon): App Marketplace, Template Marketplace, Solutions Directory, connected apps (H1).
6. **Help** (question mark): opens the Help Center panel (section 3.21).
7. **Settings** (gear): opens the settings area.
8. **Notifications** (bell) with a red count badge ("45" in image 41).
9. A thin vertical divider, then **Assistant** with a pink sparkle (2025, image 40) or "Breeze Assistant" placed next to the search box (2026, image 42).
10. A divider, then the **account**: avatar, account name ("Roll for Inclusivity", "Dias Maved") and a caret ⌄.

![HubSpot top bar (2025 plum theme): Search HubSpot, + in a circle, phone, marketplace, help, gear, bell, divider, Assistant, divider, account avatar and name with caret. Source H1.](img/global-shell-40-hubspot-top-bar-2025.png)

![HubSpot top bar right side (October 2026, charcoal): +, phone, marketplace, help, gear, bell with red "45", divider, avatar, "Dias Maved" and caret. Source H11, 0:32.](img/global-shell-41-hubspot-top-right-2026.png)

### 3.17 HubSpot left navigation

**Collapsed rail (default).** A narrow vertical strip of icons (images 47, 48) with "Keep navigation open" at the bottom (H1). In 2024 the rail was navy (image 47); in 2025 plum (image 48).

**Current top-level menus** (H1, September 2026), in order: Global Home; Bookmarks; CRM; Marketing; Content; Sales; **Revenue** (which replaced the 2024 "Commerce" menu); Service; Data management; Automations; Reporting; Breeze; Development; Partners (HubSpot partners only). Several menus contain role workspaces (Sales workspace, Help desk, Customer success, and Prospecting) (H1).

**Hover flyouts (pictured in the 2024 navigation).** Hovering an icon shows a tooltip with the menu name and opens a flyout panel beside the rail (images 44, 45, 46): a bold heading ("CRM", "Content", and the 2024 "Commerce" menu that is now Revenue) and the menu's items in a vertical list, with dividers between groups (CRM: Contacts, Companies, Deals, Tickets, Referrals | Lists, Inbox, Calls, Tasks) and "BETA" tags on new items (Case Studies, Remix). 

**Bookmarks.** Hovering any item in a flyout shows a bookmark icon at its right; its tooltip says "Add to bookmarks" (image 44). The first time, the Bookmarks icon shows a teaching card "Add your first bookmark for quick access" with a small illustration and the hint to select the bookmark icon next to any item (image 43). Up to ten bookmarks; Bookmarks > Manage lets the user drag them by a handle into a new order and Save; clicking the bookmark icon again removes one (H1).

**Pinned open (2026).** With "Keep navigation open" the rail becomes a labelled list about 260 px wide (image 42): Home, a divider, then the user's tools (Contacts selected with a grey pill, Deals, Companies, Meetings Scheduler, AEO, Marketing Emails, Segments, Forms, Website Pages, Blog, Dashboards, Automation Overview, Forecast) and "More ›" at the end. Whether this flat list is the default for ordinary users or an admin-assigned custom navigation (section 5) is not known (section 8).

![HubSpot sidebar open (October 2026): Home, a flat list of tools with Contacts selected, More; "Find in HubSpot" search and "Breeze Assistant" in the top bar; the Contacts list on the right. Source H11, 0:32.](img/global-shell-42-hubspot-sidebar-open-2026.png)

![HubSpot 2024 collapsed rail: sprocket, bookmark icon, menu icons on a navy strip, "Search HubSpot ⌘K" in the top bar. Source H8.](img/global-shell-47-hubspot-collapsed-rail-2024.png)

![HubSpot 2025 plum rail beside a settings page, with a sticky save bar "Save / Cancel / 2 unsaved changes". Source H5.](img/global-shell-48-hubspot-plum-rail-save-bar.png)

![Bookmarks first-use teaching card: "Add your first bookmark for quick access", tooltip "Bookmarks". Source H10, 0:44 (2024 navigation).](img/global-shell-43-hubspot-bookmarks-empty-tip-2024.png)

![2024: Commerce flyout (this menu is now Revenue) from the rail with the pointer on "Overview": bookmark icon at the row end and tooltip "Add to bookmarks". Source H10, 0:52.](img/global-shell-44-hubspot-flyout-add-bookmark-2024.png)

![CRM flyout: tooltip "CRM" on the rail icon; items Contacts, Companies, Deals, Tickets, Referrals, divider, Lists, Inbox, Calls, Tasks. Source H10, 1:33.](img/global-shell-45-hubspot-flyout-crm-2024.png)

![Content flyout with BETA tags on Case Studies and Remix. Source H10, 2:54.](img/global-shell-46-hubspot-flyout-content-beta-2024.png)

### 3.18 HubSpot account menu and Profile & Preferences

**Account menu** (images 49, 50): avatar, name, email (blurred in image 50), a "Profile & Preferences" link; "Share navigation feedback" with a speech-bubble icon; a "Theme" section with an info icon and "Switch to the classic theme"; "Account" with the account name and a › to switch accounts. The KB lists the rest: Hub ID, Account & Billing, HubSpot Academy, Pricing & Features, Product Updates, Projects, Training & Services, and Sign out and Privacy policy at the bottom (H1).

**Profile & Preferences** (image 51; H5): Profile image (click to upload, use Gravatar or remove), First name, Last name, Language dropdown, "Date, time, and number format" dropdown with a live sample line ("Format: December 1, 2025, 12/01/2025, 3:42 PM EST, and 1,234.56"), phone number, Defaults (default page, brand). Changing the language also changes the format. Settings pages share a sticky footer with Save, Cancel and a count of unsaved changes (image 48).

**Settings area** (H1; not pictured). The gear opens the settings area: a left settings sidebar lists account and product settings, and "Back to all settings" sits at the upper left once inside a section. Opening settings from inside a tool lands on that tool's own settings page. A settings search box was not found in any public picture.

![Account menu: Eve González, "Profile & Preferences", "Share navigation feedback" highlighted, "Account: My Demo Account ›". Source H1.](img/global-shell-49-hubspot-account-menu-feedback.png)

![Account menu with a Theme section "Switch to the classic theme". Source H5.](img/global-shell-50-hubspot-account-menu-theme.png)

![Profile & Preferences: profile image, first and last name, Language, Date, time, and number format with sample. Source H5.](img/global-shell-51-hubspot-profile-language-format.png)

### 3.19 HubSpot global search

**How to get there.** Click the search box or press Cmd+K / Ctrl+K; the same keys or Esc close it (H2).

**Panel** (images 52 to 56):
- The query field stays at the top with a clear ×; "✦ Ask Breeze" button at its right (image 55).
- Category chips under the field (Companies, Contacts, Deals, with icons) and a filter-settings icon (image 52). Clicking chips limits results to those types; several can be on together.
- "All filters" opens a filter list with its own search box; image 53 shows the search box with one match, "Landing pages". The help article says chosen filters are added to the query and recently used ones stay pinned below and inside the search bar (H2).
- Results grouped by category with small headings (Contacts, Companies, Settings, App Marketplace, Knowledge Documents, Emails ...), each with "See more"; "See more categories" at the bottom (images 53, 56).
- Hovering a record opens a preview pane on the right with four quick-action icons (a Breeze sparkle, email, call, and a pencil for notes) and key fields (Email, Phone Number, Primary Company, Job Title) (image 54). The help article names the actions Call, Email, Add note and a Breeze summary (H2).
- Breeze line under the top result: a one-sentence AI summary, a "Summarize history" button and thumbs up/down (image 55).
- Email results show the email preview with the matching words highlighted (image 56).
- Keyboard: Down arrow enters the results, Up/Down move, Shift+Up/Down jump between sections, Return opens (H2). Record searches return up to 100 results.

![Search category chips Companies, Contacts, Deals and a filter icon under the query. Source H2.](img/global-shell-52-hubspot-search-categories.png)

![All filters list inside search with a filter search box and categories; grouped results behind it and "See more categories". Source H2.](img/global-shell-53-hubspot-search-all-filters.png)

![Hover preview pane for a contact with quick-action icons and fields. Source H2.](img/global-shell-54-hubspot-search-preview-actions.png)

![Ask Breeze button in the search field and a Breeze summary with "Summarize history". Source H2.](img/global-shell-55-hubspot-search-ask-breeze.png)

![Email result: matching text highlighted in a preview of the email body; "Emails" category. Source H2.](img/global-shell-56-hubspot-search-email-results.png)

### 3.20 HubSpot notifications

**Bell panel** (H3, no picture). Two versions exist. The **classic panel**: right-side panel; tabs Unread, All, Trash, AI summary; a "Type" dropdown filter; hover a notification to see delete, a block icon to turn that notification type off, and Reply on comments; envelope icons to mark read or unread; checkboxes with "Select all" for bulk Mark as read, Mark as unread, Delete. The **new notifications sidebar panel (beta**, Super Admins opt the account in): a filter icon with type checkboxes replaces the Type dropdown, a ⋮ menu replaces the block icon, an "[n] selected" checkbox does select-all, an AI icon opens the summary, and there is no single "Mark all as read" button. Both keep 30 days. The AI summary covers the last 24 hours, is also emailed, and can be generated up to three times per rolling 24 hours (beta; H3). The bell shows a red badge (image 41) and the browser tab icon shows a count (H4).

**Notification settings** (images 58 to 60; H4). Settings > Notifications:
- Title "Notifications", note that preferences apply only to you, "Set channel defaults" button top right.
- Search box "Search for a topic, for example "tickets"".
- Filter pills "Most received" / "All notifications"; "Notification status: All ⌄"; links "Expand all topics" and "Turn off all topics".
- Table: topic rows (Academy, Account, ...) expandable with ›, and channel columns with icons: Pop-up, Browser, Bell, Email, Mobile, Microsoft Teams, Slack; a checkbox per cell (image 58). A per-notification page also lists **Google Chat** as a channel (image 60).
- **Set channel defaults** right panel (image 59): "Select your notification method" with toggles Email, Microsoft Teams, Slack, Bell ("Found in the HubSpot navigation bar."), Browser ("Appear when HubSpot tab is inactive."), Pop-up ("Show briefly and play a sound."), Mobile (set in the phone's settings; requires the app); "Sound" dropdown ("Chime (1 sec.)") with a Play button.
- **Manage** one notification (image 60): "Allow notifications" switch, channel toggles, Additional preferences (Sound).

![Notification settings table: search, Most received / All notifications, status filter, Expand all topics / Turn off all topics, channel columns Pop-up, Browser, Bell, Email, Mobile, Microsoft Teams, Slack. Source H4.](img/global-shell-58-hubspot-notification-settings-table.png)

![Set channel defaults panel with channel toggles and a Sound dropdown with Play. Source H4.](img/global-shell-59-hubspot-notification-channel-defaults.png)

![Manage one notification: Allow notifications switch, Channels list, Additional preferences Sound. Source H4.](img/global-shell-60-hubspot-notification-manage-topic.png)

### 3.21 HubSpot Help Center panel

The question-mark icon opens a floating "Help Center" panel at the right (image 57) with a drag handle at the top, expand and close icons; a dismissible blue banner "Get faster, better answers with AI-powered support" with "Details"; "HubSpot Academy" with a search box "What would you like to learn?"; "Videos related to: <current page topic>" with thumbnails, titles and durations; "Go to HubSpot Academy home"; and a "Support" section with Chat, Email and Inbox buttons and a phone number with "International numbers". The content depends on plan (H6): Free accounts get the knowledge base and community; Starter adds chat and email; Professional and Enterprise add phone and callback; accounts created from 5 March 2024 need a paid seat for human support.

![HubSpot Help Center panel: AI support banner, Academy search, videos related to the current page, Support section with Chat, Email, Inbox and phone. Source H6.](img/global-shell-57-hubspot-help-center-panel.png)

---

## 4. Phone apps

### 4.1 Jira Cloud for iPhone and Android

**Navigation pattern.** A bottom tab bar with five icon tabs and no text labels in the App Store screenshots: Home (house), Projects (rocket, selected in blue), All work (stacked checkbox), Dashboards (panel grid), Notifications (bell) (image 39; names from S13).

**Home** (image 35): site switcher at top left (avatar and site name "Vertimo" with a small logo) and "+" at top right; greeting "Hello, Norah"; a search field; "Quick access" tiles in two columns (projects, boards, dashboards, filters) with an "Edit" link; "Ops overview" (Alerts with counts, On call); "Recent items" grouped by day.

**Notifications** (image 37): title "Notifications", gear at top right, chips "Direct" and "Unread", a ••• menu; grouped by "Today"; each card shows the work item, actor, action, comment text, "Reply" and reactions. Swipe right toggles read, swipe left clears; ••• offers mark all as read and clear all (S13).

**Work item** (image 36): back arrow, breadcrumb (Project / KEY-23 / KEY-123), share, watch, ••• at top; title; status button "Done ⌄"; collapsible "Details" and "Pinned fields".

**Dark mode** (image 38): black background, white text, the "All work" screen with search and + at top, "My open work items ⌄" switcher, "Detailed" and "List" segmented tabs, items grouped by Today/Yesterday.

**Dark theme and snooze.** The iOS help site lists an in-app "Use dark theme" page (S13), so dark mode is a setting in the app rather than only following the phone; the page itself could not be opened. The App Store headline for image 37 advertises snoozing notifications; how snooze works was not documented in the pages read.

**Account:** tapping the account avatar opens account settings and push-notification switches (Mentions, Watching, Assigned, Reported, New work) (S13).

![Jira iPhone Home: site switcher, +, "Hello, Norah", Search, Quick access with Edit, Ops overview, Recent items. Source S14.](img/global-shell-35-jira-ios-home.png)

![Jira iPhone work item: breadcrumb, share/watch/more, status Done, Details, Pinned fields. Source S14.](img/global-shell-36-jira-ios-work-item.png)

![Jira iPhone Notifications: Direct and Unread chips, ••• menu, gear, Today group with comment cards and Reply. Source S14.](img/global-shell-37-jira-ios-notifications.png)

![Jira iPhone in dark mode: "All work", search and +, "My open work items" switcher, Detailed / List tabs. Source S14.](img/global-shell-38-jira-ios-dark-all-work.png)

![Jira iPhone reports screen with the five-icon tab bar at the bottom (Home, Projects selected, All work, Dashboards, Notifications). Source S14.](img/global-shell-39-jira-ios-tab-bar-reports.png)

### 4.2 HubSpot for iPhone and Android

**Navigation pattern.** Two sources disagree, so both are given:
- **Documented path (H13):** the menu button at the top left opens a **left sidebar** listing Contacts, Companies, Deals, Tickets, Projects and custom objects. HubSpot's help mentions the bottom of the screen only for Search (a Search tab at the bottom right on iOS; a search bar at the bottom on Android). The menu also holds account settings, preferences, feedback and HubSpot Support (search summary of the install article; unverified).
- **App Store marketing images (image 64):** a floating rounded bottom bar with four labelled tabs, Home, Contacts, Deals, Tasks, and a separate round search button at the right end; a top bar with the menu button (≡) at left and microphone, bell, "+" and ⋮ at right; a floating "Breeze" pill with a sparkle and a voice button above the bar on Home. This bar is not described in HubSpot's help, so it may be a newer or marketing-only layout.

**Home** (image 64): date, greeting "Good morning, Steve. Here's your top suggested actions.", cards "Prep for 3 upcoming meetings", "Review next steps from 2 meetings".

**Record** (image 65): back, avatar, name and type, ⋮; round action buttons Call, Email, Text, More; tabs Activity, Associations, About, Attachments; "Filter Activity"; "Summarize Contact" (AI); Add Note, Create Task, Log Activity.

**Breeze** (image 66): full-screen chat with × close, "Hi, Steve. How can I help you?", suggested prompts, and "Ask Breeze anything..." with +, microphone and voice buttons.

**Support in dark mode** (image 67): "Contact Support" form in a dark theme with back arrow, Send, "We'll email you in one working day.", Problem overview (Required), Description, attachment, Email, Support team language.

![HubSpot iPhone Home: hamburger, mic, bell, +, ⋮; greeting and suggested actions; Breeze pill; bottom bar Home, Contacts, Deals, Tasks and a round search button. Source H9.](img/global-shell-64-hubspot-ios-home-tab-bar.png)

![HubSpot iPhone contact record: Call, Email, Text, More; Activity, Associations, About, Attachments; Summarize Contact; Add Note, Create Task, Log Activity; same bottom bar with Contacts selected. Source H9.](img/global-shell-65-hubspot-ios-record.png)

![HubSpot iPhone Breeze chat full screen with suggestions and "Ask Breeze anything...". Source H9.](img/global-shell-66-hubspot-ios-breeze.png)

![HubSpot mobile "Contact Support" form in dark theme. Source H6.](img/global-shell-67-hubspot-mobile-contact-support-dark.png)

### 4.3 What the phone apps drop or reorganise

- No sidebar and no app switcher grid. Jira keeps site switching behind the avatar/site name on Home; HubSpot puts everything else behind the hamburger menu.
- Search becomes a field on Jira Home and a separate round button on HubSpot's tab bar.
- Create becomes a "+" in the top bar on both.
- Notifications become a full tab on Jira and a bell in HubSpot's top bar.
- Settings and profile are reached from the account avatar (Jira) or the menu (HubSpot).
- Both apps have a dark appearance (images 38, 67). Jira has an in-app dark theme setting (S13); whether either follows the phone's system setting was not confirmed.

### 4.4 Tablet

Not pictured for either product. Atlassian's layout code turns the sidebar into an overlay below 1024 px, which covers most tablets in portrait (S17); App Store iPad screenshots were not captured (section 8).

---

## 5. Customisation the leaders offer in the shell

| Area | Jira | HubSpot |
|---|---|---|
| Sidebar items | Each user shows, hides and reorders items in "Customize your sidebar"; For you is fixed; hidden items go to More; changes are personal (images 08, 13, 14). | Custom navigation menus (beta; Professional or Enterprise; Super Admin or Partner Admin only) (H7): start from scratch or from a template; add tools, reorder them, group them, "Move to" a group; assign each menu to users or teams, with one menu per user (assigning a second removes the first); Super Admins and Partner Admins cannot be assigned a menu and customise their own; a default navigation applies to everyone unassigned; "Turn on" activates the menus and "Turn off custom navigations" returns everyone to the default without deleting them; deleted menus cannot be restored (images 61 to 63). Every user can bookmark up to ten items (images 43, 44). |
| Space/module tabs | Space and board admins reorder, rename, remove and re-add tabs and set the default for everyone; the default, List and Apps tabs cannot be removed (S22; tab row in image 18). | Not part of the shell. |
| Starred / pinned | Star projects, boards, filters, dashboards, plans; Starred flyout with search and filter (images 05, 07). | Bookmarks; pinned tools in the open sidebar (image 42). |
| Theme | Avatar > Appearance: Match system (default), Light, Dark; global setting synced across Atlassian apps with a per-app override; Original removed; rolling out gradually, so the older "Theme ›" entry can still appear (S16; image 24). Legacy 2023 pictures: images 30, 31. | No dark mode on desktop; "Switch to the classic theme" (image 50). The phone app has a dark appearance (image 67); whether it follows the phone's setting is not confirmed. |
| Site branding | Custom logo and site name in the top bar ("Vitafleet", images 10, 19); top-nav buttons follow custom colours (S17). | Not seen. |
| Keyboard shortcuts | Can be turned off in the shortcut dialog (S10). | Not configurable (H2 only documents Cmd/Ctrl+K). |
| Notifications | Per-user email and in-product notification settings from the settings menu (image 25). | Per-topic, per-channel matrix, channel defaults, sound per notification, admin notification profiles in Enterprise (images 58 to 60). |
| Default landing page | For you is the first item (image 27). | Default page and brand in Profile & Preferences (H5). |

![HubSpot navigation builder: "Sales Team" name with pencil, Setup and Assign tabs, Add tools with search and categories, Organize tools preview with Home, pinned tools and a "Main tools" group. Source H7.](img/global-shell-61-hubspot-custom-nav-builder.png)

![Tool ⋮ menu in the navigation builder: "Create new group", "Unpin from navigation". Source H7.](img/global-shell-62-hubspot-custom-nav-group-menu.png)

![Users & Teams > Navigation tab: banner "Custom navigations for your teams aren't turned on yet" with Turn on, "Create navigation" button, table of Default navigation and Sales Team with users, teams and last updated. Source H7.](img/global-shell-63-hubspot-custom-nav-list.png)

---

## 6. Checklist

Each item describes one behaviour of the **leader's** product (Jira or HubSpot) that the shell should reproduce; a tester performs it in the running product being built and marks Pass or Fail. "Evidence" names the screenshot(s) that show the leader doing it. Where only part of an item is visible in the picture, the item says which part comes from documentation ("Docs:"). Items whose picture shows an older label say so and give the current label.

### 6.1 Shell layout

- [ ] **SHL-001** The page has a full-width top bar, a left sidebar under it, and a main area to the right of the sidebar. Evidence: img/global-shell-02-jira-layout-regions.png
- [ ] **SHL-002** The top bar keeps the same groups in the same order on every page (left: toggle, switcher, logo; centre: Search, Create; right: utilities). Pictures differ by plan and site: image 03 has no chat button and image 02 has an extra Upgrade button. Evidence: img/global-shell-01-jira-nav-overview-annotated.png, img/global-shell-03-jira-nav-numbered-filters-page.png, img/global-shell-02-jira-layout-regions.png
- [ ] **SHL-003** In Jira software and business spaces, module-level navigation (views of the current space) is a row of horizontal tabs inside the main area, not items in the global sidebar. Jira Service Management spaces are the exception (next item). Evidence: img/global-shell-18-jira-horizontal-project-tabs.png, img/global-shell-02-jira-layout-regions.png
- [ ] **SHL-004** In a Jira Service Management space the space's own navigation stays in the sidebar: the starred space expands into Queues, Views, Reports, Operations, Knowledge Base, AI agents (NEW tag), Customers, Channels ›, Raise a request and Customer notification logs, with the breadcrumb "Spaces / … / Knowledge base". Evidence: img/global-shell-72-jira-jsm-space-sidebar-post-rename.png
- [ ] **SHL-005** A breadcrumb sits above the page title ("Projects / Mobile app"). Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-006** The page title has a ••• menu next to it with the record's actions. Evidence: img/global-shell-15-jira-project-more-actions.png
- [ ] **SHL-007** A right-hand AI chat panel opens beside the page content. Not shown: whether it pushes or overlays the page (a single frame); Atlassian's newer layout code gives it a resizable slot (S23). Evidence: img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-008** The shell has a dark appearance: dark top bar and dark page. Pictures are the 2023 old navigation (image 31) and Atlassian's dark top-nav diagram (image 34); no picture shows the 2025 shell in dark mode. Evidence: img/global-shell-34-ads-top-nav-anatomy-dark.png, img/global-shell-31-jira-dark-personal-settings-2023.png

### 6.2 Top bar items and states

- [ ] **SHL-009** The top bar's left group is, in order: sidebar toggle, app switcher, product logo and name. Evidence: img/global-shell-03-jira-nav-numbered-filters-page.png
- [ ] **SHL-010** Search and Create sit together in the centre of the top bar. Evidence: img/global-shell-04-jira-top-bar-old-vs-new.png
- [ ] **SHL-011** The right group is, in order: AI chat button, notifications bell, help, settings gear, profile avatar. Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-012** The Create button is a solid primary-colour button with a plus icon and the word "Create". Evidence: img/global-shell-04-jira-top-bar-old-vs-new.png
- [ ] **SHL-013** The search box shows a magnifier and grey placeholder text "Search". Evidence: img/global-shell-03-jira-nav-numbered-filters-page.png
- [ ] **SHL-014** The site's own logo and name can replace the product logo in the top bar. Evidence: img/global-shell-19-jira-app-switcher.png, img/global-shell-10-jira-collapsed-peek-flyout.png
- [ ] **SHL-015** The sidebar toggle shows a tooltip with its name and shortcut on hover. Docs: every top-bar icon button uses its label as tooltip (S17). Evidence: img/global-shell-11-jira-collapse-tooltip-shortcut.png
- [ ] **SHL-016** A top bar button whose menu is open shows a filled "selected" background until the menu closes. Evidence: img/global-shell-25-jira-settings-menu.png, img/global-shell-19-jira-app-switcher.png
- [ ] **SHL-017** The bell shows a red count of new notifications, capped as "9+". Evidence: img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-018** The AI chat button is an outlined button with a sparkle icon and a text label ("Rovo Chat" in the 2025 video; current help calls it "Ask Rovo", S21). Evidence: img/global-shell-24-jira-profile-menu.png, img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-019** On some plans an outlined "Upgrade" button sits between Create and the AI chat button. Evidence: img/global-shell-02-jira-layout-regions.png

### 6.3 App switcher

- [ ] **SHL-020** Clicking the 2×2 icon opens a two-column popover: sites on the left, apps of the chosen site on the right. Evidence: img/global-shell-19-jira-app-switcher.png
- [ ] **SHL-021** Each site row shows a two-letter tile and the site name; the current site is outlined. Evidence: img/global-shell-19-jira-app-switcher.png
- [ ] **SHL-022** The right column header shows the site name and the signed-in user's email. Evidence: img/global-shell-19-jira-app-switcher.png
- [ ] **SHL-023** Apps that have several instances show a chevron at the right of the row. Evidence: img/global-shell-19-jira-app-switcher.png
- [ ] **SHL-024** The site list fills the column height and is cut off at the bottom when there are more sites than fit (it scrolls). Evidence: img/global-shell-19-jira-app-switcher.png

### 6.4 Global search

- [ ] **SHL-025** Clicking the search box focuses it with a highlighted border and opens a dropdown panel under it. Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-026** The dropdown has tabs for each searchable area, with the current one underlined. Evidence: img/global-shell-20-jira-search-dropdown.png, img/global-shell-21-jira-search-other-app-tab.png
- [ ] **SHL-027** Before typing, the dropdown lists "Recently viewed" items. Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-028** Before typing, the dropdown lists recent containers (boards, projects, filters, plans). Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-029** Typing shows matching records with a count chip ("99+"), each with type icon, key, title, container and "Recently viewed" where true. Evidence: img/global-shell-04-jira-top-bar-old-vs-new.png
- [ ] **SHL-030** A filter column offers "Last updated" chips; visible in the picture: Any time (selected), Today, Past 7 days, Past year, with Yesterday and Past 30 days cut off at the edge. Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-031** The filter column offers project and assignee checkboxes with "Show more", a reporter checkbox ("Reported by me") and status checkboxes (Open visible; the second is cut off). Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-032** The dropdown footer has "Go to all:" shortcuts to directories (Boards, Projects, Filters, Plans, People). Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-033** The footer has "View all work items" that opens the full search results list. Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-034** Search results can be narrowed by object-type chips (Companies, Contacts, Deals). Docs: several chips can be on at once (H2). Evidence: img/global-shell-52-hubspot-search-categories.png
- [ ] **SHL-035** "All filters" opens a filter list with its own search box (picture shows one match, "Landing pages"). Docs: chosen filters join the query and recent ones stay pinned (H2). Evidence: img/global-shell-53-hubspot-search-all-filters.png
- [ ] **SHL-036** Results are grouped by category with a heading and "See more" per group, and "See more categories" at the end. Evidence: img/global-shell-53-hubspot-search-all-filters.png, img/global-shell-56-hubspot-search-email-results.png
- [ ] **SHL-037** Hovering a person or company result opens a preview pane with four quick-action icons (Breeze sparkle, email, call, note pencil) and key fields. Evidence: img/global-shell-54-hubspot-search-preview-actions.png
- [ ] **SHL-038** Search matches text inside emails and highlights the match in the email preview. Docs: notes are also searched (H2). Evidence: img/global-shell-56-hubspot-search-email-results.png
- [ ] **SHL-039** Settings pages and help articles appear as their own result groups. Evidence: img/global-shell-56-hubspot-search-email-results.png, img/global-shell-53-hubspot-search-all-filters.png
- [ ] **SHL-040** An "Ask" AI button sits in the search field and an AI summary of the top record can appear with a suggested action. Evidence: img/global-shell-55-hubspot-search-ask-breeze.png
- [ ] **SHL-041** The search field has a clear (×) button once text is typed. Evidence: img/global-shell-52-hubspot-search-categories.png
- [ ] **SHL-042** The search box shows its keyboard shortcut hint (⌘K / Ctrl K). Evidence: img/global-shell-47-hubspot-collapsed-rail-2024.png, img/global-shell-43-hubspot-bookmarks-empty-tip-2024.png

### 6.5 Global Create

- [ ] **SHL-043** Clicking Create opens a modal dialog over a dimmed page. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-044** The dialog title names the type being created ("Create Story"). Docs: it follows the chosen work type. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-045** The dialog states "Required fields are marked with an asterisk" and marks required labels with *. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-046** The first fields pick the container (Project, now "Space", S20) and the work type. Docs: some fields are pre-filled from configuration and history (S20). Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-047** The initial status is shown as a lozenge with help text "This is the initial status upon creation". Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-048** A field with no available options (Components) is shown disabled with "None" rather than hidden. Why it is disabled is not shown. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-049** The dialog header has minimise, expand, more and close icons. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-050** The dialog footer holds "Create another", Cancel and Create, separated from the form by a rule. A fixed footer with a scrolling form is suggested by the frame, not watched. Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-051** A "Create another" checkbox sits in the footer. Docs: when ticked, the dialog stays open with the same space and work type after saving (S20). Evidence: img/global-shell-22-jira-create-dialog.png
- [ ] **SHL-052** A "+" quick-create icon button sits in the top bar just right of the search box. Evidence: img/global-shell-40-hubspot-top-bar-2025.png, img/global-shell-41-hubspot-top-right-2026.png

### 6.6 Sidebar contents

- [ ] **SHL-053** The sidebar's first item is a personal home ("For you"). Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-054** "Recent" and "Starred" sit under the home item, each with a › chevron. Evidence: img/global-shell-05-jira-starred-flyout.png
- [ ] **SHL-055** Clicking Recent opens a flyout with a "Search recent items" box, time-group headings, relative times and "View all recent items". Evidence: img/global-shell-06-jira-recent-flyout.png
- [ ] **SHL-056** Clicking Starred opens a flyout with "Search starred items", a filter icon, starred rows with filled stars and "View all starred items". Evidence: img/global-shell-05-jira-starred-flyout.png, img/global-shell-07-jira-starred-flyout-filter.png
- [ ] **SHL-057** The Spaces section (labelled "Projects" in these pre-rename images) lists "Starred" and "Recent" sub-lists and ends with "View all projects" (now "View all spaces", S19). Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-058** Selecting a space ("project" in the image) expands it inline to show its boards. Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-059** After the rename the sidebar section is labelled "Spaces" with a planet icon (replacing the rocket) and the directory link reads "View all spaces" (Atlassian's stylised before/after graphic). Evidence: img/global-shell-71-jira-projects-to-spaces-before-after-mock.png, img/global-shell-72-jira-jsm-space-sidebar-post-rename.png
- [ ] **SHL-060** After the rename, the Spaces section ends with a "More spaces ›" row that opens a flyout with a "Search all spaces" box, a Recent group, further spaces and "View all spaces" at the bottom (seen in German: "Weitere Bereiche", "Alle Spaces suchen", "Letzte", "Alle Bereiche anzeigen"). Evidence: img/global-shell-73-jira-more-spaces-flyout-german.png
- [ ] **SHL-061** The selected item has a tinted background, coloured text and a short bar at the left edge. Evidence: img/global-shell-01-jira-nav-overview-annotated.png, img/global-shell-05-jira-starred-flyout.png
- [ ] **SHL-062** Filters expands to "Search work items", "Default filters", starred and recent filters, and "View all filters". Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png, img/global-shell-16-jira-filters-dashboards-sections.png
- [ ] **SHL-063** "Default filters" expands to My open work items, Reported by me, All work items, Open, Done, Viewed recently, Created recently, Resolved recently, Updated recently. Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png
- [ ] **SHL-064** Dashboards expands to starred dashboards and "View all dashboards". Evidence: img/global-shell-16-jira-filters-dashboards-sections.png
- [ ] **SHL-065** Apps expands to "Your apps", "Recommended for your team" and "Explore more apps". Evidence: img/global-shell-17-jira-apps-section.png
- [ ] **SHL-066** Items that open another product show an external-link icon at the row end. Evidence: img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-067** A "More" item at the end holds hidden items and "Customize sidebar". Evidence: img/global-shell-01-jira-nav-overview-annotated.png, img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-068** A fixed footer at the bottom of the sidebar holds "Give feedback on the new navigation" (or "Get help with navigation"). Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png, img/global-shell-01-jira-nav-overview-annotated.png
- [ ] **SHL-069** Hovering a section row reveals "+" (create in that section) and "•••" (section actions) at the row end. Evidence: img/global-shell-16-jira-filters-dashboards-sections.png, img/global-shell-13-jira-nav-item-more-hide.png
- [ ] **SHL-070** Sub-items are indented under their parent with a compact indent. Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png
- [ ] **SHL-071** The sidebar has a fixed footer row ("Give feedback on the new navigation") below the item list; Atlassian's anatomy separates header, content and footer. Scrolling of the content is not shown. Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png, img/global-shell-33-ads-layout-anatomy-light.png
- [ ] **SHL-072** A section can show nested work queues with counts, and a pop-out icon moves them into the main area. Evidence: img/global-shell-32-jsm-queues-pop-out.png

### 6.7 Sidebar item and container menus

- [ ] **SHL-073** A space's ••• menu (the project menu in this pre-rename image) offers Add to starred / Remove from starred, Add people, Project settings (now "Space settings"), Archive, Delete (red). Evidence: img/global-shell-15-jira-project-more-actions.png
- [ ] **SHL-074** The space ••• menu footer shows the space's type ("Team-managed / Software project: Scrum" in the pre-rename image). Evidence: img/global-shell-15-jira-project-more-actions.png
- [ ] **SHL-075** The same container menu is available from the ••• beside the page title. Evidence: img/global-shell-15-jira-project-more-actions.png
- [ ] **SHL-076** A top-level item's ••• menu includes "Hide from sidebar". Evidence: img/global-shell-13-jira-nav-item-more-hide.png
- [ ] **SHL-077** Hiding an item shows a toast "<Item> hidden from sidebar" with a "Move back to sidebar" link and a close ×. Evidence: img/global-shell-14-jira-hidden-toast-move-back.png
- [ ] **SHL-078** A hidden item is still reachable under More. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png

### 6.8 Customize sidebar

- [ ] **SHL-079** More > Customize sidebar opens a modal titled "Customize your sidebar" with a close ×. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-080** Each item row has a drag handle, a show/hide checkbox, its icon and label, and a ••• menu. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-081** The home item ("For you") is ticked and locked: no handle, checkbox disabled. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-082** Dragging a row shows a floating copy and a blue drop line with a dot at its left end. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-083** Unticking an item removes it from the sidebar and lists it under More. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png
- [ ] **SHL-084** Links to other apps are customised in a separate "App shortcuts" section. Evidence: img/global-shell-08-jira-customize-sidebar-dialog.png

### 6.9 Sidebar collapse, peek and resize

- [ ] **SHL-085** Clicking the toggle collapses the sidebar and the main area takes the full width. Evidence: img/global-shell-09-jira-collapse-expand-button.png
- [ ] **SHL-086** The toggle's tooltip reads "Collapse sidebar" or "Expand sidebar" with the shortcut key shown. Evidence: img/global-shell-11-jira-collapse-tooltip-shortcut.png, img/global-shell-10-jira-collapsed-peek-flyout.png
- [ ] **SHL-087** A keyboard shortcut toggles the sidebar; the tooltip shows "[". Docs: the shortcut is Ctrl + [ (S1). Evidence: img/global-shell-11-jira-collapse-tooltip-shortcut.png
- [ ] **SHL-088** With the sidebar collapsed, hovering the toggle shows the full sidebar as a floating overlay over the page content (cards run behind it). Evidence: img/global-shell-10-jira-collapsed-peek-flyout.png
- [ ] **SHL-089** Hovering the sidebar's right edge shows a full-height highlighted line. Evidence: img/global-shell-12-jira-sidebar-resize-handle.png

### 6.10 Settings menu and settings area

- [ ] **SHL-090** The gear opens a menu with "Personal settings" first: general settings and notification settings, each with a one-line description. Evidence: img/global-shell-25-jira-settings-menu.png
- [ ] **SHL-091** The settings menu has a "Jira admin settings" group (System, Products, Projects, Work items, Apps) with descriptions. Docs: shown to admins only. Evidence: img/global-shell-25-jira-settings-menu.png
- [ ] **SHL-092** "User management" under "Atlassian admin settings" carries an external-link icon (it leaves Jira). Evidence: img/global-shell-25-jira-settings-menu.png
- [ ] **SHL-093** The settings menu header has a search button with a keyboard hint. Evidence: img/global-shell-25-jira-settings-menu.png
- [ ] **SHL-094** Opening a settings group replaces the sidebar with a settings sidebar that has a back arrow and a title. Evidence: img/global-shell-26-jira-admin-settings-sidebar.png
- [ ] **SHL-095** The settings sidebar has a "Switch settings" dropdown to jump between settings groups. Evidence: img/global-shell-26-jira-admin-settings-sidebar.png
- [ ] **SHL-096** Settings pages are listed under small group headings in the settings sidebar. Evidence: img/global-shell-26-jira-admin-settings-sidebar.png
- [ ] **SHL-097** Settings forms keep a sticky footer with Save, Cancel and "N unsaved changes". Evidence: img/global-shell-48-hubspot-plum-rail-save-bar.png

### 6.11 Profile menu, preferences and theme

- [ ] **SHL-098** The avatar opens a menu headed by the user's photo, name and email. Evidence: img/global-shell-24-jira-profile-menu.png
- [ ] **SHL-099** The profile menu lists Profile, Account settings and a theme entry ("Theme ›" in the 2025 video; current help calls it Appearance, S16). Evidence: img/global-shell-24-jira-profile-menu.png
- [ ] **SHL-100** The profile menu offers "Switch account" and "Log out" at the bottom. Evidence: img/global-shell-24-jira-profile-menu.png
- [ ] **SHL-101** LEGACY (2023 image): an avatar-menu theme submenu offered Light, Dark, Match system and Original with thumbnails. Current behaviour (Appearance, Match system / Light / Dark, Original removed) is in Unevidenced. Evidence: img/global-shell-30-jira-theme-menu-2023.png
- [ ] **SHL-102** LEGACY (2023 image): the theme choice was also shown as radio cards on the personal settings page. Evidence: img/global-shell-31-jira-dark-personal-settings-2023.png
- [ ] **SHL-103** The profile menu has a "Share navigation feedback" entry. Evidence: img/global-shell-49-hubspot-account-menu-feedback.png
- [ ] **SHL-104** The account menu shows the current account and a › to switch account. Evidence: img/global-shell-49-hubspot-account-menu-feedback.png
- [ ] **SHL-105** Preferences let the user set first and last name and profile image. Evidence: img/global-shell-51-hubspot-profile-language-format.png
- [ ] **SHL-106** Preferences let the user choose Language and "Date, time, and number format", with a live sample of the format. Evidence: img/global-shell-51-hubspot-profile-language-format.png
- [ ] **SHL-107** User time zone is set in preferences, with an option to follow the device location. Evidence: img/global-shell-48-hubspot-plum-rail-save-bar.png

### 6.12 Notifications

- [ ] **SHL-108** The bell opens a floating panel titled "Notifications" and the bell stays selected while it is open. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-109** The panel has "Direct" and "Watching" tabs. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png, img/global-shell-29-jira-notifications-drawer-2021.png
- [ ] **SHL-110** An "Only show unread" switch sits in the panel header. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-111** Notifications are grouped under day headings ("Today"). Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-112** A "Mark all as read" link sat at the right of the first day heading (2021 picture). Its 2025 position (reportedly the ⋮ menu) is not pictured. Evidence: img/global-shell-29-jira-notifications-drawer-2021.png
- [ ] **SHL-113** Each notification shows actor avatar, a bold sentence of what happened, relative time, the item with type icon, a context line, and a quote box for comment text. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-114** Each unread notification has a blue dot at the right; hovering the dot shows "Mark as read" (2021). Evidence: img/global-shell-69-jira-notifications-drawer-2025.png, img/global-shell-29-jira-notifications-drawer-2021.png
- [ ] **SHL-115** The panel header has an open-in-new-tab icon and a ⋮ menu. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-116** Several updates on the same item fold into one card with a "+N update from <name>" link. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-117** While comment text loads, quote boxes show grey skeleton bars. Evidence: img/global-shell-68-jira-notifications-drawer-loading.png
- [ ] **SHL-118** A promotional card with its own ••• menu ("Get instant Jira updates in Microsoft Teams" with "Connect to Teams") can sit at the top of the list. Evidence: img/global-shell-69-jira-notifications-drawer-2025.png
- [ ] **SHL-119** Notification settings show a matrix of topics (rows) by channels (columns: Pop-up, Browser, Bell, Email, Mobile, Teams, Slack). Evidence: img/global-shell-58-hubspot-notification-settings-table.png
- [ ] **SHL-120** Notification settings have a topic search, "Most received / All notifications", a status filter, "Expand all topics" and "Turn off all topics". Evidence: img/global-shell-58-hubspot-notification-settings-table.png
- [ ] **SHL-121** "Set channel defaults" opens a side panel with an on/off toggle per channel and a description under each. Evidence: img/global-shell-59-hubspot-notification-channel-defaults.png
- [ ] **SHL-122** The pop-up channel has a sound choice with a Play preview. Evidence: img/global-shell-59-hubspot-notification-channel-defaults.png
- [ ] **SHL-123** Each notification type has its own page with an "Allow notifications" switch and channel toggles. Evidence: img/global-shell-60-hubspot-notification-manage-topic.png
- [ ] **SHL-124** A per-notification page lists Google Chat as a channel alongside the others. Evidence: img/global-shell-60-hubspot-notification-manage-topic.png

### 6.13 Help

- [ ] **SHL-125** The help icon opens a help panel with close control (docked right panel in Jira; floating panel with drag handle and expand in HubSpot). Evidence: img/global-shell-70-jira-help-panel.png, img/global-shell-57-hubspot-help-center-panel.png
- [ ] **SHL-126** The help panel shows learning content related to the current page ("Videos related to: <topic>"). Evidence: img/global-shell-57-hubspot-help-center-panel.png
- [ ] **SHL-127** The help panel has a search box for help content. Evidence: img/global-shell-57-hubspot-help-center-panel.png
- [ ] **SHL-128** The help panel ends with Support contact options (Chat, Email, Inbox, phone). Evidence: img/global-shell-57-hubspot-help-center-panel.png
- [ ] **SHL-129** The help panel has a dismissible banner about AI support. Evidence: img/global-shell-57-hubspot-help-center-panel.png
- [ ] **SHL-130** The Jira help panel lists: Find out what's changed, Read about the new navigation, Browse complete documentation, Learn with Atlassian University, Ask our community forum, Contact support, Give feedback, Keyboard shortcuts, Get Jira Mobile. Evidence: img/global-shell-70-jira-help-panel.png
- [ ] **SHL-131** Help items that leave the product show an external-link icon. Evidence: img/global-shell-70-jira-help-panel.png
- [ ] **SHL-132** "Keyboard shortcuts" is an entry in the help panel. Evidence: img/global-shell-70-jira-help-panel.png

### 6.14 Command palette and keyboard

- [ ] **SHL-133** The command palette is a floating panel with a search field at the top (picture is a cut-out). Docs: Cmd+K / Ctrl+K opens it (S9; Labs card in image 31). Evidence: img/global-shell-28-jira-command-palette.png, img/global-shell-31-jira-dark-personal-settings-2023.png
- [ ] **SHL-134** The palette's field says "Type a command or "/" to search issues, projects, and more" (pre-rename wording; current Jira says work items and spaces). Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-135** The first suggestion row is "/ Search issues, projects, and more ›". Docs: it moves into record search (S9). Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-136** Commands are grouped (navigation, quick actions) and each shows its direct shortcut key on the right. Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-137** Some commands end with a › chevron. Docs: › means the palette stays open for a second step; without it the command runs and the palette closes (S9). Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-138** The create command shows its direct key C ("Create issue" in the image; now "work item"). Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-139** Navigation commands show number keys for the current module's views (1 backlog, 2 reports, 4 timeline). Evidence: img/global-shell-28-jira-command-palette.png
- [ ] **SHL-140** "Search on current page" shows its key F. Evidence: img/global-shell-28-jira-command-palette.png

### 6.15 AI chat panel

- [ ] **SHL-141** The AI chat button opens a docked right panel with Chat, History and Agents in a slim icon strip. Evidence: img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-142** The chat panel has New, expand to full screen and close controls. Evidence: img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-143** The chat composer has a placeholder "Write a prompt to get started", an add button and mode chips. Evidence: img/global-shell-23-jira-rovo-chat-panel.png
- [ ] **SHL-144** While working the chat shows a progress line; the panel shows "Uses AI. Verify results." Evidence: img/global-shell-23-jira-rovo-chat-panel.png

### 6.16 Personal home page

- [ ] **SHL-145** The home page shows "Recent projects" cards with quick links and counts and a "View all projects" link. Evidence: img/global-shell-27-jira-for-you-page.png
- [ ] **SHL-146** The home page has tabs Worked on, Viewed, Assigned to me (with count), Starred, Boards. Evidence: img/global-shell-27-jira-for-you-page.png
- [ ] **SHL-147** The home page's widgets show an illustrated empty state with a link when they have no data. Evidence: img/global-shell-23-jira-rovo-chat-panel.png

### 6.17 Icon-rail navigation variant (HubSpot)

- [ ] **SHL-148** Collapsed, the sidebar is a narrow rail of icons. Evidence: img/global-shell-47-hubspot-collapsed-rail-2024.png, img/global-shell-48-hubspot-plum-rail-save-bar.png
- [ ] **SHL-149** Hovering a rail icon shows a tooltip and a flyout with the area's heading and items. Evidence: img/global-shell-45-hubspot-flyout-crm-2024.png
- [ ] **SHL-150** Flyout items are separated into groups by dividers. Evidence: img/global-shell-45-hubspot-flyout-crm-2024.png
- [ ] **SHL-151** New items carry a "BETA" tag. Evidence: img/global-shell-46-hubspot-flyout-content-beta-2024.png
- [ ] **SHL-152** Hovering a flyout item shows a bookmark icon with tooltip "Add to bookmarks". Evidence: img/global-shell-44-hubspot-flyout-add-bookmark-2024.png
- [ ] **SHL-153** With no bookmarks, the Bookmarks menu shows a teaching card explaining how to add one. Evidence: img/global-shell-43-hubspot-bookmarks-empty-tip-2024.png
- [ ] **SHL-154** The HubSpot sidebar can be shown open as a labelled list with the current item highlighted. Docs: "Keep navigation open" pins it (H1); the flat list may be an admin custom navigation (section 8). Evidence: img/global-shell-42-hubspot-sidebar-open-2026.png
- [ ] **SHL-155** The pinned sidebar ends with "More ›" for tools not pinned. Evidence: img/global-shell-42-hubspot-sidebar-open-2026.png

### 6.18 Admin-assigned navigation (HubSpot)

- [ ] **SHL-156** Admins see a Navigation tab under Users & Teams listing the default and custom navigations with users, teams and last updated. Evidence: img/global-shell-63-hubspot-custom-nav-list.png
- [ ] **SHL-157** "Create navigation" opens a builder with a name field (pencil), Setup and Assign tabs and Save. Evidence: img/global-shell-61-hubspot-custom-nav-builder.png
- [ ] **SHL-158** The builder's "Add tools" lists tools by area with checkboxes and a search box. Evidence: img/global-shell-61-hubspot-custom-nav-builder.png
- [ ] **SHL-159** The builder shows a live preview of the resulting sidebar next to the tool list. Evidence: img/global-shell-61-hubspot-custom-nav-builder.png
- [ ] **SHL-160** A tool's ⋮ menu offers "Create new group" and "Unpin from navigation". Evidence: img/global-shell-62-hubspot-custom-nav-group-menu.png
- [ ] **SHL-161** Custom navigations stay off until an admin clicks "Turn on" in the banner. Evidence: img/global-shell-63-hubspot-custom-nav-list.png

### 6.19 Phone app

- [ ] **SHL-162** The Jira phone app has a five-icon bottom tab bar without text labels. Docs: Home, Projects (now Spaces), All work, Dashboards, Notifications (S13). Evidence: img/global-shell-39-jira-ios-tab-bar-reports.png
- [ ] **SHL-163** The selected tab's icon is coloured; the others are grey. Evidence: img/global-shell-39-jira-ios-tab-bar-reports.png
- [ ] **SHL-164** Phone Home shows a greeting, a search field, editable Quick access tiles and Recent items. Evidence: img/global-shell-35-jira-ios-home.png
- [ ] **SHL-165** Phone Home's top bar has the site/account switcher at left and "+" (create) at right. Evidence: img/global-shell-35-jira-ios-home.png
- [ ] **SHL-166** The phone Notifications tab has Direct and Unread filter chips, a ••• menu and a gear. Evidence: img/global-shell-37-jira-ios-notifications.png
- [ ] **SHL-167** Phone notifications offer Reply and reactions inline. Evidence: img/global-shell-37-jira-ios-notifications.png
- [ ] **SHL-168** A phone record page has back, share, watch and ••• in the top bar and the status as a button. Evidence: img/global-shell-36-jira-ios-work-item.png
- [ ] **SHL-169** The phone app has a dark appearance (black background, white text). Docs: Jira has an in-app "Use dark theme" setting (S13); following the phone's setting is not confirmed. Evidence: img/global-shell-38-jira-ios-dark-all-work.png, img/global-shell-67-hubspot-mobile-contact-support-dark.png
- [ ] **SHL-170** A list screen on phone has a saved-view switcher and Detailed / List toggle. Evidence: img/global-shell-38-jira-ios-dark-all-work.png
- [ ] **SHL-171** App Store images of the CRM phone app show a floating bottom bar Home, Contacts, Deals, Tasks with labels and a separate round search button. HubSpot's help instead documents Menu > left sidebar for objects (H13). Evidence: img/global-shell-64-hubspot-ios-home-tab-bar.png
- [ ] **SHL-172** The CRM phone top bar has menu (≡), microphone, bell, + and ⋮. Evidence: img/global-shell-64-hubspot-ios-home-tab-bar.png
- [ ] **SHL-173** A floating AI button sits above the tab bar and opens a full-screen chat with suggestions. Evidence: img/global-shell-64-hubspot-ios-home-tab-bar.png, img/global-shell-66-hubspot-ios-breeze.png
- [ ] **SHL-174** A phone contact record shows Call, Email, Text, More buttons and Activity / Associations / About / Attachments tabs. Evidence: img/global-shell-65-hubspot-ios-record.png

### 6.20 Accessibility

- [ ] **SHL-175** The layout is built from fixed slots: banner, top nav (start, middle, end), side nav (header, scrolling content, footer), main, aside, panel. Evidence: img/global-shell-33-ads-layout-anatomy-light.png
- [ ] **SHL-176** The focused search box shows a blue focus ring. Evidence: img/global-shell-20-jira-search-dropdown.png
- [ ] **SHL-177** English post-rename "More spaces ›" flyout (21 Dec 2026): a popover titled "Spaces" with ×, a "Search all spaces" box and "View all spaces"; no Recent group appeared on a site where every space is already in the sidebar. Evidence (signed-in, kept out of git): research-private/shell-s01-jira-more-spaces-flyout.jpg
- [ ] **SHL-178** Notifications drawer (Dec 2026): title "Notifications", "Only show unread" switch, open-in-new-tab icon and ⋮; Direct | Watching tabs; a "Latest" group; each item has an app icon, bold title, age ("2 weeks ago"), a blue unread dot, a quoted body card and inline links; the list ends with an illustration and "That's all your notifications from the last 30 days."; footer "Press ↓ ↑ to move through notifications." with "See all shortcuts". Evidence (signed-in, kept out of git): research-private/shell-s02-jira-notifications-drawer.jpg
- [ ] **SHL-179** Profile menu on this site (21 Dec 2026): avatar, name and email, Profile, Account settings, Theme ›, Usage, Switch account, Log out. "Appearance" had not reached this site yet, which confirms the gradual rollout. The top bar also shows a "See plans" button with a diamond icon on a free plan. Evidence (signed-in, kept out of git): research-private/shell-s03-jira-profile-menu-theme.jpg

**Count:** 176 items, every one with screenshot evidence.

### 6.21 Unevidenced (needs a signed-in check)

These come from help text or Atlassian's published source code. No screenshot shows them. They are not counted above.

- **U-01** Sidebar default width 320 px; minimum 240 px; maximum half the window (S17 source).
- **U-02** Peek opens after 500 ms hover and closes 400 ms after leaving; no peek while another top-bar menu is open (S17 source).
- **U-03** The resize handle works from the keyboard in 20 px steps and announces "% width"; double-clicking it collapses the sidebar (S17 source).
- **U-04** Below 1024 px the sidebar becomes an overlay that closes on outside click and keeps its own open state; the right panel becomes an overlay too (S17).
- **U-05** Below 480 px the search box becomes an icon button; search box max width 680 px (S17 source).
- **U-06** Skip links ("Skip to main content" style menu) appear on first Tab (S17 source).
- **U-07** `?` opens the keyboard shortcut dialog; Help > Keyboard shortcuts also opens it; a "Keyboard shortcuts are enabled" switch turns all shortcuts off (S10).
- **U-08** `o` open, `a` assign, `i` assign to me, `m` comment, `j`/`k` move down/up, `n`/`p` next/previous column (S10).
- **U-09** Watching notifications do not add to the bell count by default (S11).
- **U-10** Layout of Jira's keyboard shortcut dialog (sections Global shortcuts, Navigating work items, Work item actions, app-specific; enable switch). Not pictured.
- **U-11** Avatar > Appearance: app display mode Match system (default), Light, Dark; "Customize display settings" sets a global mode synced across Atlassian apps; each app can override it; changes apply immediately; native mobile apps do not sync; "Original" removed; rolling out gradually (S16).
- **U-12** HubSpot bell panel tabs Unread, All, Trash, AI summary; Type filter; bulk Mark as read / unread / Delete; 30-day history; AI summaries up to three per rolling 24 hours, beta (H3). New notifications sidebar panel (beta): filter icon instead of Type dropdown, ⋮ instead of block icon, "[n] selected" select-all, no single Mark all as read (H3).
- **U-13** HubSpot pop-up and browser desktop notifications; favicon shows the count (H4).
- **U-14** HubSpot Bookmarks > Manage: drag handle reorder, Save; maximum ten (H1).
- **U-15** HubSpot quick-create menu: contact, company, deal, ticket, task (H1, menu not pictured).
- **U-16** HubSpot settings area: "Back to all settings" at the upper left inside a section (H1); opening settings from inside a tool lands on that tool's settings (H1); a settings search box was not found.
- **U-17** Clicking outside the Create dialog, or its Dock icon, minimises it into a dock at the bottom right with the draft kept; selecting the dock reopens it (documented in S20; icon seen in image 22, behaviour not pictured).
- **U-18** Clicking "Move back to sidebar" restores the item to its previous position.
- **U-19** Sidebar customisation applies only to the user who made it.
- **U-20** Moving the pointer away from the peeked sidebar hides it again without changing the collapsed setting.
- **U-21** Dragging the sidebar's edge line changes the sidebar width and the width is kept after reload.
- **U-22** The collapsed or expanded choice is kept when moving between pages.
- **U-23** Choosing Dark switches the whole interface immediately without reload.
- **U-24** Match system follows the operating system's light/dark setting.
- **U-25** Clicking a notification opens the record.
- **U-26** Opening the panel clears the count on the bell.
- **U-27** Up/Down moves the highlight and Return runs the highlighted command.
- **U-28** The palette does not open while the cursor is in a text field.
- **U-29** In search, Down arrow enters results, Shift+Up/Down jumps between result groups, Esc closes.
- **U-30** On phone, swiping a notification right toggles read and swiping left clears it.
- **U-31** Icon-only buttons have an accessible name equal to their tooltip.
- **U-32** Sidebar rows can be reordered in Customize sidebar with the keyboard (up/down arrows).
- **U-33** Jira's sidebar section, directory and menus use "Spaces", "View all spaces" and "Space settings"; the Create dialog's first field is "Space" (S19, S20). The sidebar label and "View all spaces" are pictured (images 71 to 73); "Space settings" and the Create dialog "Space" field are not.
- **U-34** Space tabs: space and board admins Set as default, Rename, Move tab left/right or drag, Remove, and "+" > Add to navigation; the default tab cannot be removed until another is default; List and Apps can never be removed; changes apply to everyone (S22).
- **U-35** Current AI button label "Ask Rovo" near the avatar; a separate floating Rovo button at the bottom right; `/ai` or `/rovo` opens chat inline; a hamburger at the chat's top left lists recent chats (S21).
- **U-36** HubSpot phone: menu button at top left opens a left sidebar with Contacts, Companies, Deals, Tickets, Projects and custom objects; Search is a bottom-right tab on iOS and a bottom search bar on Android (H13).
- **U-37** HubSpot custom navigation rules: Professional/Enterprise; Super Admin or Partner Admin to create; start from scratch or a template; "Move to" a group; one menu per user; Super/Partner Admins cannot be assigned and customise their own; "Turn off custom navigations" keeps saved menus; deleted menus cannot be restored (H7).
- **U-38** HubSpot help options by plan: Free gets knowledge base and community; Starter adds chat and email; Professional/Enterprise add phone and callback; accounts from 5 March 2024 need a paid seat for human support (H6).
- **U-39** Jira "Mark all as read" acts only on loaded notifications, about 20 at a time (S24).
- **U-40** Jira phone notification snooze (advertised on the App Store, image 37 headline; behaviour undocumented in the pages read).
- **U-41** HubSpot role workspaces (Sales workspace, Help desk, Customer success, Prospecting) inside the menus (H1).
- **U-42** A "Search Jira admin" box in the admin settings main area was claimed in an earlier draft; image 26 does not show it. Withdrawn; check in a signed-in site.
- **U-43** English wording of the post-rename "More spaces ›" flyout ("Search all spaces", "Recent", "View all spaces") is translated from a German screenshot (image 73); confirm on an English site.

---

## 7. India and construction-firm notes

These notes are about adapting the leaders' behaviour for Indian interior and architecture firms. They are not part of the leader description. **Every point below is a proposal for Aman to decide, not a settled decision.**

1. **Phone-first.** Site supervisors and designers will use the phone far more than the desktop. Both leaders put five or fewer destinations in the tab bar and push everything else behind a menu or avatar (images 39, 64). Proposal: apply the same discipline, and make the phone Home behave like Jira's (greeting, search, editable Quick access, Recent) rather than a menu of modules.
2. **Search must find phone numbers and partial Indian names.** HubSpot's search indexes phone numbers for contacts (H2). Firms look up clients by mobile number far more than email; Hindi and regional names have many spellings (Mohd./Mohammed, Agarwal/Aggarwal). Proposal: search matches digits without the +91 or spaces and tolerates spelling variants.
3. **Number and date format preference.** HubSpot's "Date, time, and number format" with a live sample (image 51) is a pattern to copy. Proposal: the Indian choice shows lakh/crore grouping (12,34,567.00) and DD/MM/YYYY, and is the default for Indian accounts.
4. **WhatsApp as a notification channel.** HubSpot's channel matrix has Email, Pop-up, Browser, Bell, Mobile, Teams, Slack, and Google Chat on the per-notification page (images 58, 60). For this market WhatsApp is the main channel and Slack and Teams are rare. Proposal: add WhatsApp as a column.
5. **Quick create should include site work.** HubSpot's "+" creates contact, company, deal, ticket, task (H1). Proposal: for these firms offer a lead, a site visit, a task and an expense or purchase request, since those are likely the most frequent creates.
6. **Language.** HubSpot sets interface language per user (H5). Proposal: Hindi (and later regional languages) as a per-user preference that does not affect other users.
7. **Low bandwidth on site.** Jira's peek, flyouts and live search depend on quick responses. Proposal: on 4G at a construction site, show cached Recent and Starred lists immediately and fetch results after.

---

## 8. Open questions and unverified items

1. **Jira notification drawer ⋮ menu.** The 2025 drawer is pictured (images 68, 69) but its ⋮ menu was not opened; community posts say "Mark all as read" and notification settings live there. Needs a signed-in check.
2. **Jira keyboard shortcut dialog.** No picture found; its layout is from help text only (U-07, U-10). The Help panel itself is pictured (image 70). The `/` and `g` then `d` shortcuts from older Jira documentation are not in the current article and were removed from this file.
3. **Few post-rename Jira pictures.** Only images 71 to 73 show the rename (one is a mock, one is in German). A signed-in English site should confirm "Space settings", the Create dialog "Space" field and the English "More spaces" flyout.
4. **Jira Appearance screen.** Current docs (S16) describe avatar > Appearance, rolling out gradually; no picture of it was found. Image 24 (2025) still shows "Theme ›".
5. **HubSpot current bell panel, settings search, quick-create menu and full search results page.** Not pictured on any public page found.
6. **HubSpot sidebar shape in 2026.** The Nimble GTM video (image 42) shows a flat list of pinned tools, which matches the admin navigation beta (H7), while the help article (H1) still describes grouped menus with flyouts. Whether ordinary users now get a flat list by default is not settled.
7. **Tablet.** No tablet screenshots of either product were captured; App Store iPad screenshots should be checked.
8. **Full demo video.** About 100 frames of Atlassian's 25-minute full demo (eg8mxC0aN_k) were captured (0:00 to 5:26, 9:23 to 14:34, 18:23 to 23:47). The parts checked repeat the shorter videos; the uncaptured parts were not reviewed.

### 8a. Ranked gaps (raised by the independent review, with status)

1. **Projects renamed to spaces** (from September 2025). Now described in the header note, sections 3.5, 3.7, 3.8, checklist items with images 71 to 73, and U-33; post-rename pictures: images 71 (stylised mock), 72 and 73 (real sites).
2. **Jira Appearance / global display mode.** Section 3.10 rewritten; U-11; no picture.
3. **Create-dialog docking.** Section 3.4 and U-17; documented, not pictured.
4. **HubSpot beta notifications sidebar panel.** Section 3.20 and U-12; no picture.
5. **Space-tab rules.** Section 3.8 and U-34; tab row pictured, menu not.
6. **Rovo entry points** ("Ask Rovo", bottom-right Rovo button, `/ai`). Sections 3.1, 3.12 and U-35; not pictured in current wording.
7. **HubSpot settings area** ("Back to all settings", tool-context landing). Section 3.18 and U-16; not pictured.
8. **HubSpot custom-navigation rules.** Section 5 table and U-37; builder pictured (images 61 to 63).
9. **HubSpot help options by plan.** Section 3.21 and U-38; one plan pictured (image 57).
10. **HubSpot phone Menu sidebar.** Section 4.2 and U-36; not pictured.
11. **Atlaskit chat-panel slot** (resizable, 320 px minimum). Section 3.12; not pictured.
12. **HubSpot role workspaces.** Section 3.17 and U-41; not pictured.
13. **Jira phone in-app dark theme and notification snooze.** Section 4.1 and U-40; not pictured beyond the dark screen.
14. **Jira "Mark all as read" acts only on loaded items** (bugs). Section 3.11 and U-39.
15. **Plan upsell in the top bar.** Jira "Upgrade" button now a checklist item (image 02); HubSpot free-plan "Upgrade" noted in section 3.16, not saved as an image.
16. **Jira Service Management keeps space navigation in the sidebar.** Section 3.5 and a checklist item with image 72; SHL-003 qualified.
17. **Post-rename "More spaces ›" flyout.** Section 3.5 and a checklist item with image 73 (German UI); English wording in U-43.


Source S26: signed-in check in the owner's Jira Cloud site, 21 Dec 2026, look only. Screenshots stored outside git in research-private/.
