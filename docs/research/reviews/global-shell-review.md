# Review: global-shell.md (Jira Cloud 2025 navigation, HubSpot navigation)

**Reviewer:** independent agent, 20 December 2026. **File reviewed:** `docs/research/global-shell.md` (172 checklist items SHL-001 to SHL-172, 70 screenshots `img/global-shell-01` to `-70`).
**Method:** I opened all 70 screenshots with the image reader and judged every checklist item against its cited images. I checked 44 factual claims against vendor help centres, the Atlaskit npm package and Atlassian Community posts. HubSpot KB pages were read as raw server HTML, atlassian.com with headless Chromium, the rest with a page fetcher. I signed in nowhere and submitted nothing, and I did not edit the research file.

## Verdict

**Usable with corrections.** The image evidence is unusually strong: 140 of 172 items are fully shown by the cited picture. No item is outright wrong. But the file presents some outdated Jira UI and wording as current:

- It never mentions that Jira renamed **projects to spaces** (Sep to Nov 2025, no opt-out).
- It describes the theme as a "Theme ›" submenu that includes "Original". The current entry point is **Appearance**, with a global display mode, and Original has been removed.
- It calls the AI button "Rovo Chat"; current docs call it **"Ask Rovo"**.
- It marks Create-dialog docking as unverified, although Atlassian documents it.
- One item (SHL-093) cites a control the screenshot does not show.
- Several prose captions describe things that are not in their images.

Fix these before building.

## Counts per mark

| Mark | Count |
|---|---|
| Supported | 140 |
| Partly supported | 31 |
| Not supported | 1 |
| Wrong | 0 |
| **Total** | **172** |

There are also **outdated-UI flags** on items whose image is accurate but older than the current product: SHL-017, SHL-098, SHL-099, SHL-130, SHL-131, SHL-134 and SHL-055/056/069/070 (the "project" wording). See the table below.

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| SHL-002 | Partly | No picture can prove "identical on every page". The cited images differ: img 03 has no Chat button, and img 02 has an extra "Upgrade" button between Create and Chat. The top bar varies by plan and site. |
| SHL-006 | Partly | A single frame (img 23) cannot show whether the panel pushes or overlays the page. Rovo docs don't say either. |
| SHL-007 | Partly | There is no picture of the 2025 Jira shell in dark mode. Img 31 is the 2023 old top nav, and img 34 is a design-system diagram. |
| SHL-014 | Partly | Only the sidebar-toggle tooltip is pictured (img 11). "Every icon button" comes from source code (S17). |
| SHL-028 | Partly | In img 20, "Yesterday" and "Past 30 days" are cut off at the right edge. Only Any time, Today, Past 7 days, Past 3… and Past year are visible. |
| SHL-029 | Partly | In img 20 the status filter shows "Open" and a cut-off second checkbox. "Done" is not visible. |
| SHL-032 | Partly | The chips are shown (img 52). That "several can be on at once" comes from text only. |
| SHL-033 | Partly | Img 53 shows the All filters search box with one match ("Landing pages"). It does not show the list of all filter types that §3.19 names (Pinned, Companies … Calls), or chosen filters turning into chips. |
| SHL-035 | Partly | The preview icons in img 54 are a Breeze sparkle, email, call and a pencil. There is no "add" action. The KB says "log call, email or note; summarise with Breeze". |
| SHL-036 | Partly | Img 56 shows email body matches highlighted. Matches in notes are not shown. |
| SHL-042 | Partly | The title "Create Story" is shown. That it updates when the type changes comes from text. |
| SHL-044 | Partly | The project and type fields are shown. Defaulting to the current context comes from text. |
| SHL-046 | Partly | Components is disabled with "None". Reading that as "not applicable, so disabled rather than hidden" is an inference; the field may simply have no options. |
| SHL-048 | Partly | A single frame. The fixed footer and scrolling body are inferred. |
| SHL-049 | Partly | The checkbox is shown. Keeping the dialog open comes from text, and Atlassian docs confirm it. |
| SHL-067 | Partly | Neither image shows scrolling. Img 33 labels 3b "content" but does not say it scrolls. |
| SHL-083 | Partly | The tooltip shows only "[" (img 11). Ctrl comes from S1. |
| SHL-084 | Partly | Img 10 shows the sidebar overlaying full-width content, since the cards run behind it. But the whole video frame is grey, so a separate dimmed page cannot be seen. |
| SHL-087 | Partly | The group is shown. "Admins only" comes from text. |
| SHL-088 | Partly | The external-link icon is shown. That it opens a separate admin area is inferred. |
| **SHL-093** | **Not supported** | Img 26 shows "System settings" with no "Search Jira admin" box anywhere in the visible main area. §3.9 describes the box as if it were seen. |
| SHL-098 | Partly / outdated | Img 30 is a 2023 menu under the old top nav. Current docs: avatar > **Appearance** > display mode Match system / Light / Dark (default Match system), synced across Atlassian apps, with a per-app override. **"Original" is gone.** |
| SHL-099 | Partly / outdated | Img 31 is the 2023 personal settings page under the old navigation. This is not where the choice lives now (Appearance). |
| SHL-109 | Partly | The 2025 position (⋮ menu) is never shown. Only the 2021 link is pictured (img 29). |
| SHL-115 | Partly | The promo card and its ••• are shown. "Dismissible" is inferred. |
| SHL-129 | Partly | Img 28 is a cut-out graphic, so "centred" is not shown. Img 31 is the 2023 Labs toggle. |
| SHL-131 | Partly | The row is shown. "Moves into record search" comes from text. |
| SHL-133 | Partly | The chevron is shown. Its meaning comes from S9. |
| SHL-150 | Partly | Img 42 shows an open labelled list. The "Keep navigation open" action is not shown, and the flat list may be an admin custom navigation rather than the default (the file's own §8 Q6). |
| SHL-158 | Partly | Img 39 shows five unlabelled icons. The tab names come from iOS docs, which still say "Projects". |
| SHL-165 | Partly | The images show dark screens. "Follows the phone's setting" is inferred. The Jira iOS help site also lists an in-app "Use dark theme" setting (§1 S13), which contradicts "follows the phone". |
| SHL-172 | Partly | The search focus ring is fine. The outlined "Vi" tile in img 19 marks the current site under the hovering pointer; it is not a keyboard focus ring. |

**Outdated-UI flags on Supported items** (the image is right, but it shows an older label):
- **SHL-017**: the button reads "Rovo Chat" in the 2025 video. The current Rovo docs call it "Ask Rovo" near the avatar, and there is also a Rovo button at bottom right.
- **SHL-130, SHL-131, SHL-134**: the palette image says "issues", "Create issue" and "Search issues, projects". Current Jira says work items and spaces.
- **SHL-055, 056, 069, 070** and all sidebar items labelled "Projects": since Nov 2025 Jira says **Spaces** ("Space settings", "View all spaces"). Of the docs, only the iOS docs and the navigation overview guide still say Projects.

**Prose errors outside the checklist** (each was checked against its image):
- §3.17 and the img 42 caption describe a trial card ("1 day left in trial / Service Hub Professional") and a black recorder toolbar. Neither is visible in img 42.
- §3.11 mixes two notification cards. "Atlassian Home • On track" belongs to "Demos for new navigation" (Charlie Sutton). The "Admin Hub IA/Nav GTM Launch Plan" card's context line is "Betty Sheu".
- §3.4 says docking is "unverified". Atlassian documents it: the dialog "minimizes into a dock at the bottom of your screen", and clicking outside the dialog also docks it.
- §3.13 says the On-call card shows "We couldn't list the schedules". Img 23 and img 27 show a populated schedule list.
- §3.16: H1 lists the menus as Global Home, …, **Revenue** (Commerce is gone), …, Partners. The file's "Commerce/Revenue" and "Workspaces/Home" mix eras. Img 44 (Commerce flyout) is 2024 and should be labelled as such in the text.
- §3.20 / H4: the channel list omits **Google Chat**, which img 60 shows as a channel.
- §3.1 omits the **Upgrade** button visible in img 02's top bar.
- U-08 (`/` focuses search; `g` then `d`): neither appears in the current keyboard-shortcuts article. Remove it, or label it as legacy.

## Verified-claims sample (44 claims)

C = Confirmed, P = Partly, X = Contradicted or outdated.

| # | Claim in file | Result | Source |
|---|---|---|---|
| 1 | New navigation rollout started 17 Mar 2025 | C | community.atlassian.com/forums/Navigation-Refresh-articles/Atlassian-s-new-navigation-General-availability/ba-p/2974657 |
| 2 | On all sites by end of July 2025 | P (the plan targets it; reaching it is not confirmed) | same |
| 3 | Sidebar items For you, Recent, Starred, Apps | C | https://support.atlassian.com/navigation/docs/what-is-the-new-navigation-in-jira/ |
| 4 | Sidebar item "Projects" | X (now **Spaces**) | same; https://community.atlassian.com/forums/Jira-articles/Evolving-Jira-terminology-Projects-will-soon-be-Spaces/ba-p/3034977 |
| 5 | Customize sidebar is personal | C | what-is-the-new-navigation-in-jira |
| 6 | Ctrl + [ toggles the sidebar | C | same |
| 7 | "Give feedback" at the bottom of the sidebar | C | same |
| 8 | Search and Create grouped and centred | C | https://www.atlassian.com/software/jira/guides/navigation/overview |
| 9 | Notifications, Help, Settings, Account on the right | C | same |
| 10 | Your work became For you | C | https://support.atlassian.com/navigation/docs/old-vs-new-navigation-in-jira/ |
| 11 | Project nav moved to horizontal tabs | C | same |
| 12 | Project settings behind More actions (•••) | C | same |
| 13 | Command palette opens with Cmd/Ctrl+K | C | https://support.atlassian.com/jira-software-cloud/docs/what-is-the-command-palette/ |
| 14 | Palette doesn't open while typing; same keys insert a link in text fields | C | same |
| 15 | "/" scopes the palette to records; a chevron means a follow-up step | C | same |
| 16 | "?" opens the shortcut dialog, also Help > Keyboard shortcuts | C | https://support.atlassian.com/jira-software-cloud/docs/use-keyboard-shortcuts/ |
| 17 | "Keyboard shortcuts are enabled" toggle | C | same |
| 18 | `/` search and `g` `d` shortcuts | X (not listed) | same |
| 19 | Bell counts Direct notifications until the drawer opens | C | https://support.atlassian.com/atlassian-cloud/kb/overview-of-in-app-notifications-in-atlassian-cloud-products/ |
| 20 | Watching notifications don't add to the count | C (unless custom config) | same |
| 21 | "Mark all as read" sits in the drawer's ⋮ menu (2025) | Not found in docs | same |
| 22 | iOS tabs Home, Projects, All work, Dashboards, Notifications | C | https://support.atlassian.com/jira-cloud-ios/docs/manage-your-notifications/ |
| 23 | iOS swipe right read/unread, swipe left clear | C | same |
| 24 | Theme entry "Theme ›" with Original | X (Appearance; Original removed) | https://support.atlassian.com/jira-product-discovery/docs/change-your-display-mode-in-jira-product-discovery-and-sync-across-other |
| 25 | Global display mode synced across apps; mobile apps don't sync | C | same |
| 26 | Create another checkbox | C | https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/ |
| 27 | Minimise docks the dialog (file says unverified) | C (docks bottom-right; clicking outside also docks) | same |
| 28 | Side nav default width 320 px, min 240, max 50vw | C | @atlaskit/navigation-system 12.3.3 (npm tarball, `side-nav/*`) |
| 29 | Peek opens after 500 ms, closes after 400 ms | C | same |
| 30 | Overlay below 64rem (1024 px) | C | same |
| 31 | Admins reorder, rename and remove tabs and set the default for everyone | C (now "space admins"; default, List and Apps tabs can't be removed) | https://support.atlassian.com/jira-software-cloud/docs/manage-and-customize-the-project-navigation/ |
| 32 | AI chat button labelled "Rovo Chat" | X (docs: "Ask Rovo") | https://support.atlassian.com/rovo/docs/accessing-chat/ |
| 33 | Gear menu has Personal / Jira admin / Atlassian admin sections | P (sections confirmed; sub-items only from the video) | Atlassian Community Learning, "How do you administer Jira?" |
| 34 | HubSpot top bar order: sprocket, search, +, calling, marketplace, help, settings, bell, Assistant, account | C | https://knowledge.hubspot.com/help-and-resources/a-guide-to-hubspots-navigation (updated 15 Sep 2026) |
| 35 | Account menu items incl. Projects, Training & Services, Sign out, Privacy policy | C | same |
| 36 | Sidebar collapsed by default; hover opens it; "Keep navigation open" | C | same |
| 37 | Bookmarks up to ten; Manage; drag to reorder; Save | C | same |
| 38 | Quick create makes a contact, company, deal, ticket or task | C | same |
| 39 | Search Cmd/Ctrl+K, Esc, Shift+Up/Down between sections, All filters, 100-result cap, hover preview, Ask Breeze | C | https://knowledge.hubspot.com/contacts/search-within-your-hubspot-account (updated 22 Sep 2026) |
| 40 | Bell tabs Unread, All, Trash, AI summary; bulk actions; 30 days | C | https://knowledge.hubspot.com/user-management/review-and-manage-bell-notifications (updated 16 Dec 2026) |
| 41 | AI summary "three per day" | P (up to three per rolling 24 hours, beta) | same |
| 42 | Channels Pop-up, Browser, Bell, Email, Mobile, Teams/Slack; Set channel defaults; Most received; Turn off all topics | C | https://knowledge.hubspot.com/user-management/how-to-set-up-user-notifications-in-hubspot |
| 43 | Profile & Preferences: image, language, format, phone, default page and brand; time zone under Users & Teams > Preferences > Working hours | C | https://knowledge.hubspot.com/user-management/profile-and-preferences (updated 22 Oct 2026) |
| 44 | Custom navigation menus (beta): Navigation tab, Add/Organize tools, Assign tab, Turn on, Default navigation | C (KB text doesn't name the "Setup" tab or "Unpin from navigation", but the KB's own screenshots, img 61 and 62, show both) | https://knowledge.hubspot.com/account-management/create-and-manage-custom-navigation-menus (updated 7 Dec 2026) |

Other checks:
- **HubSpot desktop dark mode:** none, confirmed. The Night-mode idea is still open (community.hubspot.com/t5/HubSpot-Ideas/Night-mode/idi-p/306624). No help text mentions "Switch to the classic theme", but the KB's own screenshot (img 50) shows it, so the claim stands on that image.
- **HubSpot mobile:** the records KB (knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app, updated 24 Nov 2026) says to reach Contacts, Deals and so on via **Menu (top left) > left sidebar**. It never mentions the Home/Contacts/Deals/Tasks bottom bar seen in the App Store screenshot (img 64). The file should say the tab bar comes from App Store marketing images, and describe the Menu sidebar as the documented path.

## Gaps (ranked by importance)

1. **Jira "projects" are now "spaces"** (rollout from 1 Sep 2025, 100% on 10 Nov 2025, no opt-out): sidebar label, "View all spaces", "Space settings", the space ••• menu, Create dialog "Space*" field. The file never mentions it. https://community.atlassian.com/forums/Jira-articles/Evolving-Jira-terminology-Projects-will-soon-be-Spaces/ba-p/3034977
2. **Jira Appearance / display settings**: avatar > Appearance > Customize display settings; global display mode (default Match system); per-app override; mobile apps not synced; Original removed. The file leans on the 2023 Theme submenu. https://support.atlassian.com/jira-product-discovery/docs/change-your-display-mode-in-jira-product-discovery-and-sync-across-other
3. **Create-dialog docking**: the dialog docks bottom-right instead of closing, and clicking outside it docks too. Important for a global Create. https://support.atlassian.com/jira-software-cloud/docs/create-a-work-item-and-a-subtask/
4. **HubSpot's new notifications sidebar panel (beta)**: a filter icon replaces the Type dropdown, a ⋮ replaces the block icon, an "[n] selected" select-all, and no single "Mark all as read" button. The file has no picture and only a hint of the classic and new panels. https://knowledge.hubspot.com/user-management/review-and-manage-bell-notifications
5. **Space-navigation rules**: tab changes apply to everyone in the space; the default tab, List and Apps can't be removed; "Set as default"; reorder by drag or More actions. https://support.atlassian.com/jira-software-cloud/docs/manage-and-customize-the-project-navigation/
6. **Rovo entry points**: an "Ask Rovo" top-bar button plus a floating Rovo button at bottom right. The file has only "Rovo Chat". https://support.atlassian.com/rovo/docs/accessing-chat/
7. **HubSpot settings area**: "Back to all settings" at upper left, and Settings opened from inside a tool lands on that tool's settings. Neither is described (only in U-17). https://knowledge.hubspot.com/help-and-resources/a-guide-to-hubspots-navigation
8. **HubSpot custom-navigation rules**: Pro/Enterprise plus Super Admin or Partner Admin; start from scratch or a template; one menu per user; Super Admins customise their own; "Move to"; "Turn off custom navigations". https://knowledge.hubspot.com/account-management/create-and-manage-custom-navigation-menus
9. **HubSpot help panel by plan**: Free gets Knowledge Base and Community; Starter adds chat and email; Pro/Enterprise adds phone and callback; accounts from 5 Mar 2024 need a paid seat for human support. https://knowledge.hubspot.com/help-and-resources/get-help-with-hubspot
10. **HubSpot mobile navigation via Menu sidebar** (Contacts, Companies, Deals, Tickets, Projects, custom objects). https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app
11. **Atlaskit chat-panel layout slot**: the AI panel is now a first-class resizable area (min 320 px), and side-nav bounds are configurable. Relevant to SHL-006 and SHL-171. https://www.npmjs.com/package/@atlaskit/navigation-system
12. **HubSpot Workspaces** (Sales workspace, Help desk, Customer success, Prospecting) as role hubs inside the menus. https://knowledge.hubspot.com/help-and-resources/a-guide-to-hubspots-navigation
13. **Jira mobile in-app dark theme setting and notification snooze**. The snooze is advertised in img 37's App Store headline, and "Use dark theme" is listed on the iOS help site. https://support.atlassian.com/jira-cloud-ios/docs/manage-your-notifications/
14. **Jira "mark all as read" limit**: it acts only on loaded notifications (bug JRACLOUD-85017 and -85043). It is an edge case a builder should decide on deliberately. https://jira.atlassian.com/browse/JRACLOUD-85017
15. **Top-bar plan upsell ("Upgrade" button)** in Jira (img 02), and the HubSpot trial card. Small, but part of the real shell.

## Leader-only description and separation of India notes

- **Passes.** Sections 1 to 6 and 8 describe Jira and HubSpot only. ArchCRM is not described. India and construction notes are confined to §7, which is clearly labelled as separate from the leader description.
- **Minor issues:** §7 contains build decisions ("the matrix should carry WhatsApp", "search should match digits without +91", "phone Home should behave like Jira's"). They are in the right section, but should be labelled as proposals for the owner, not settled decisions. The checklist preamble says "a tester can perform in the running product", which is ambiguous between the leader's product and ArchCRM's. Say explicitly that each item describes a leader behaviour to reproduce.

## Fixes required before building

1. Add the **Projects → Spaces** rename everywhere Jira is described: sidebar, menus, Create dialog, tabs, checklist items SHL-055/056/069/070/158. Keep "project" only where quoting older images, and label it as such.
2. Rewrite **§3.10 theme**: current path avatar > Appearance, global display mode Match system/Light/Dark (default Match system), per-app override, Original removed. Mark img 30 and img 31 as 2023/legacy, and change SHL-098/099 to match.
3. Rename **"Rovo Chat" to "Ask Rovo"** (SHL-017, SHL-137, §3.1, §3.12) and add the bottom-right Rovo button.
4. **§3.4 / U-18**: move docking from unverified to confirmed, and add "clicking outside the dialog docks it" (docs).
5. **SHL-093**: drop it, or find a screenshot that actually shows the "Search Jira admin" box. Remove the box from the §3.9 prose.
6. Fix the **prose captions** that describe things not in the images: img 42 trial card and recorder toolbar, the §3.11 context-line mix-up, the §3.13 "We couldn't list the schedules" text, the §3.19 All-filters type list, and the SHL-035 "add" action (it is Breeze, email, call, note).
7. **HubSpot mobile (§4.2, SHL-167)**: state that the bottom tab bar comes from App Store marketing images, and add the documented Menu > left sidebar path for objects.
8. **HubSpot notifications**: add Google Chat to the channel list (img 60). Describe the new notifications sidebar panel (beta) next to the classic one. Correct "three AI summaries per day" to "up to three per rolling 24 hours (beta)".
9. **HubSpot menus**: use the current KB list (Global Home, Bookmarks, CRM, Marketing, Content, Sales, Revenue, Service, Data management, Automations, Reporting, Breeze, Development, Partners) and label the img 44 Commerce flyout as 2024. Add the settings area ("Back to all settings", tool-context settings) and the custom-navigation rules (plans, roles, templates, one menu per user).
10. **Unevidenced list**: drop U-08 (`/` and `g` `d` aren't documented). Add the space-tab rules (default, List and Apps tabs can't be removed) and the "Upgrade" top-bar button. Reword the 31 Partly items so the checklist says which part the picture shows and which part comes from docs.

---

## Re-check, 20 December 2026 (revised file: 173 items, 42 unevidenced)

I read the revised file, compared it against my ten fixes, checked the image numbers the new text cites, and made one attempt to find post-rename and Appearance screenshots. I did not edit the research file.

### Status of the ten fixes

| # | Fix | Status | Notes |
|---|---|---|---|
| 1 | Projects → Spaces rename | **Fixed** | Added to the header note, §1 (S19), §3.4/3.5/3.7/3.8, SHL-045/056/057/070/071/159 and U-33. Pre-rename images are labelled. Two captions still say "Project" without a pre-rename label (img 15 caption at line 218, img 01 caption). This is minor. |
| 2 | Theme becomes Appearance; Original removed | **Fixed** | §3.10 is rewritten, img 30/31 are marked LEGACY, SHL-096/098 are reworded and U-11 is added. One addition is still needed: Atlassian's page says Appearance is "rolling out gradually", so some sites still show the old Theme entry. That is why img 24 shows "Theme ›". Say both exist during rollout. |
| 3 | "Ask Rovo" | **Fixed** | §3.1, §3.12, SHL-017 and U-35, plus the bottom-right Rovo button and `/ai`. |
| 4 | Create-dialog docking | **Fixed** | §3.4 and U-17 now cite S20. |
| 5 | SHL-093 search box | **Fixed** | Withdrawn to U-42. SHL-093 is now the grouped-headings item, which img 26 supports. |
| 6 | Captions that don't match images | **Fixed** | The img 42 caption no longer mentions the trial card or recorder. The §3.11 context lines are corrected. §3.13 now matches img 23/27; it mentions an error state "at 3:14" that is not saved and that I can't verify. The §3.19 All-filters text and SHL-036 icons (Breeze, email, call, note) are corrected. |
| 7 | HubSpot mobile tab bar vs Menu sidebar | **Fixed** | New source H13, §4.2 split into "App Store images" and "documented path", SHL-168 and U-36. |
| 8 | HubSpot notifications | **Partly** | Google Chat (SHL-121), the beta sidebar panel and "up to three per rolling 24 hours" are in the body and U-12. But the §1 source row H3 still says "three per day". |
| 9 | HubSpot menus, settings, custom nav | **Fixed** | The current menu list with Revenue, the img 44 caption marked 2024, the settings area (§3.18, U-16) and the custom-nav rules (U-37). |
| 10 | U-08 removal, space-tab rules, Upgrade button, Partly rewording | **Fixed** | `/` and `g` then `d` are removed. Space-tab rules are in §3.8, §5 and U-34. Upgrade is SHL-018. The Partly items now say what comes from "Docs:", e.g. SHL-029/030/033/043/047/068/084/085/088/130/132/134/151/166. |

### New problems in the revision

1. **§8a cross-references point to the wrong U-numbers.** Most gap entries are off by one or more. The rename is cited as U-34 but is U-33. Appearance is cited as U-12 but is U-11. Docking: U-18 vs U-17. HubSpot panel: U-13 vs U-12. Space tabs: U-35 vs U-34. Rovo: U-36 vs U-35. HubSpot settings: U-17 vs U-16. Phone menu: U-37 vs U-36. Custom nav: U-38 vs U-37. Help by plan: U-39 vs U-38. Workspaces: U-42 vs U-41; U-42 is actually the withdrawn admin search box. The "Mark all as read" bug is cited as U-40 but is U-39. Renumber them.
2. **This review (R1) is cited as a source for vendor facts.** Examples: SHL-006 "per R1", §3.18 "per R1", U-39 "per R1", "confirmed by R1". A review is not primary evidence. Cite the vendor pages directly instead:
   - Appearance: S16.
   - Atlaskit chat panel: https://www.npmjs.com/package/@atlaskit/navigation-system.
   - Tool-context settings: H1.
   - Mark-all bug: https://jira.atlassian.com/browse/JRACLOUD-85017.
   R1 can stay in §1 as a pointer to the review.
3. **The §5 Theme row contradicts §4.3.** The HubSpot column still says "Phone app follows the phone's theme (image 67)", while §4.3 and SHL-166 now correctly say this is not confirmed.
4. **New gap found while searching: Jira Service Management spaces keep their navigation in the sidebar.** A public post-rename screenshot (spaces.jpg, below) shows a JSM space expanded in the sidebar into Queues, Views, Reports, Operations, Knowledge Base, AI agents (NEW), Customers, Channels, Raise a request and Customer notification logs, with the breadcrumb "Spaces / … / Knowledge base". So SHL-003's rule that module navigation is horizontal tabs, not sidebar items, holds for Jira software spaces but not for JSM. Add this as a variant.
5. **New gap: post-rename "More spaces ›" flyout.** A user screenshot from Oct 2025 (2025-10-02_001.png, below; German UI) shows the Spaces section with + and •••, Starred and Recent sub-lists, then "Weitere Bereiche ›" (More spaces). That opens a flyout with an "Alle Spaces suchen" (Search all spaces) box, a "Letzte" (Recent) group and "Alle Bereiche anzeigen" (View all spaces) at the bottom. This replaces the inline "View all projects" row the file describes. It needs a signed-in check on an English site.

### Screenshot search (one attempt)

**Post-rename Jira (found):**
- Atlassian's announcement graphic showing the sidebar before and after: "Projects" (rocket icon) becomes "Spaces" (planet icon), and "View all projects" becomes "View all spaces". It is a stylised marketing mock that still uses the old "Your work" item, so it is useful for the label and icon only. https://us.v-cdn.net/6038660/uploads/images/409451i988353C632C188B7/blog-project-spaces.png, from https://community.atlassian.com/forums/Jira-articles/Jira-Spaces-have-landed/ba-p/3117620. The same graphic appears in the S19 article.
- A real JSM site after the rename, posted in a comment on the same article: sidebar "Spaces" with + and •••, space sub-navigation in the sidebar, breadcrumb "Spaces /", and a "Space" field in the right panel. https://us.v-cdn.net/6038660/uploads/images/410629iDF36DC9DD39199C9/spaces.jpg
- A real site in German, from the same article's comments: "Bereiche" (Spaces), the "Weitere Bereiche ›" flyout, "Alle Spaces suchen" and "Alle Bereiche anzeigen". https://us.v-cdn.net/6038660/uploads/images/409937i3BFC122C25B908B4/2025-10-02_001.png
- The article also hosts Timeline.png, 2025-10-02_002.png and 21032.png, which I did not inspect.

All of these are publicly hosted and can be saved as evidence with attribution. My copies are in /private/tmp/claude-501/s/875366547838/scratchpad/recheck-shell/.

**Appearance menu: no screenshot found.** The help page describes the path: avatar > Appearance > App display mode, "Synced across apps", then Customize display settings > Global display mode, rolling out gradually. https://support.atlassian.com/jira-product-discovery/docs/change-your-display-mode-in-jira-product-discovery-and-sync-across-other. A third-party walkthrough, https://supademo.com/tutorials/jira/how-to-change-the-theme-in-jira, may have pictures; I did not open it.

### New verdict

**Usable with corrections.** It is close to ready. The substantive fixes are all done, and the image evidence is strong. What remains is mostly bookkeeping, plus two new leader behaviours that a builder needs.

### Remaining fixes

1. Renumber the U-references in §8a so each one points to the right item.
2. Cite vendor URLs instead of "R1" in SHL-006, §3.18, U-39 and §8 item 4.
3. Correct the §1 H3 row to "up to three per rolling 24 hours (beta)".
4. Correct the §5 Theme row: say HubSpot's phone app has a dark appearance and that following the phone's setting is not confirmed.
5. Add the JSM variant (space navigation in the sidebar, not tabs) and qualify SHL-003. Save spaces.jpg as evidence.
6. Add the post-rename "More spaces ›" flyout (search, Recent, View all spaces) as unevidenced in English. Save the German screenshot and the Atlassian before/after graphic as evidence for the Spaces label, icon and "View all spaces".
7. In §3.10, note that Appearance is rolling out gradually and the older Theme entry (img 24) can still appear.
8. Optional: label the img 01 and img 15 captions "pre-rename".

---

## Final check, 20 December 2026 (176 items, 73 screenshots)

I checked only the eight re-check fixes and the three new images.

| Re-check fix | Status |
|---|---|
| 1. §8a U-references | **Fixed.** I checked all 17 entries against the U list (U-11, U-12, U-16, U-17, U-33 to U-41, U-43). |
| 2. Vendor sources instead of "R1" | **Fixed.** New sources S23 (Atlaskit npm, for the chat-panel slot in SHL-007) and S24 (JRACLOUD-85017/-85043, for U-39). §3.18 now cites H1. R1 remains only as a pointer row in §1, which is fine. |
| 3. H3 row "three per day" | **Fixed.** It now says "up to three per rolling 24 hours (beta)" and mentions the beta sidebar panel. |
| 4. §5 Theme row | **Fixed.** It says HubSpot's phone app has a dark appearance and that following the phone's setting is not confirmed. |
| 5. JSM variant and SHL-003 | **Fixed.** SHL-003 is limited to software and business spaces, and the new SHL-004 is backed by image 72. |
| 6. "More spaces ›" flyout | **Fixed.** SHL-060 is backed by image 73, and U-43 keeps the English wording as unconfirmed. |
| 7. Appearance rollout | **Fixed.** §3.10, §5 and §8 say the rollout is gradual and that "Theme ›" (image 24) can still appear. |
| 8. Pre-rename captions | **Fixed.** The image 01 and image 15 captions are labelled "Pre-rename". |

**New images.** All three match their captions and the items that cite them. I compared them with the copies I fetched from the Atlassian Community post; they are the same pictures, with image 71 scaled to 1600 px.
- **Image 71** is Atlassian's stylised before/after graphic: Projects (rocket icon) and "View all projects" become Spaces (planet icon) and "View all spaces". It is captioned as a marketing mock. It still shows the older "Your work" item, so use it for the label and icon only, as SHL-059 does.
- **Image 72** is a real Jira Service Management site after the rename. It shows Spaces with + and •••, the service space expanded in the sidebar (Queues … Customer notification logs, with "AI agents" tagged NEW), the "Spaces / … / Knowledge base" breadcrumb and a "Space" field in the right panel. It supports SHL-004 and SHL-059.
- **Image 73** is a real German-language site showing Bereiche, "Weitere Bereiche ›", a flyout with "Alle Spaces suchen", Letzte and "Alle Bereiche anzeigen". It supports SHL-060. The red boxes and arrow were added by the person who posted it.

I found no new errors.

**Verdict: ready to build from.**

These items stay open and are already listed in the file's §8 and the unevidenced list:
- Confirm on a signed-in English site: "Space settings", the Create dialog's "Space" field and the English wording of the "More spaces" flyout.
- No picture yet of the Appearance screen, of the HubSpot bell panel, or of the HubSpot quick-create menu.
