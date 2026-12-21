# Independent review: `docs/research/projects.md`

**Reviewed:** 20 December 2026. **Reviewer:** independent agent. I did not sign in to any site, submit any form or edit the reviewed file.

**Method:**
- Opened every screenshot the checklist cites (`img/projects-01…103.png`, 101 images) and judged each of the 200 checklist items against them.
- Checked 48 factual claims against current vendor pages (Procore help centre `v2.support.procore.com` and its release-notes search API; Buildertrend `buildertrend.com/help-article/…` read with headless Playwright, because plain fetches get HTTP 403). A helper agent fetched the pages; I checked its results against the screenshots.
- Collected gaps from vendor docs and from things visible in the file's own screenshots that the text leaves out.

---

## 1. Verdict

**Usable with corrections. Not ready to build from as it stands.**

What holds up:
- The evidence is real and mostly honest: 154 of 200 items (77%) are fully shown by their cited image. The Procore Daily Log, RFI and punch create/item screens come from 2025–2026 in-product video frames, and the Buildertrend daily log, schedule and warranty screens come from the current help centre.
- 34 of 48 vendor claims checked are fully confirmed and 13 more are mostly right. The punch workflow (9 statuses, 4 responses, 45-day overdue emails), RFI rules (required fields, no duplicate numbers, 90-day Secure Link, 8 email events), calendar colours, completion rules, Buildertrend job fields, weather source and schedule features all match.
- Section 6 (India notes) is clearly marked as adaptation and kept apart. Sections 1–5 describe the leaders, not ArchCRM.

What must be fixed before building:
1. **Buildertrend To-Do's are gone.** On 6 May 2026 Tasks replaced To-Do's for every account. The new Tasks feature has My Tasks / All Tasks / custom tabs, subtasks, inline editing, bulk edit and watchers, and a **Punch list tab**; accounts created before 11 Nov 2026 keep that tab. The file mentions the rename in one line, then builds 9 checklist items (PRJ-123–131) and the whole "Buildertrend snag list" section (2.9) on the retired To-Do screens. It also says "Buildertrend has no separate punch-list tool", which the Tasks article contradicts. Due dates linked to a schedule item ("n days before/after", PRJ-125) are not described in the Tasks article.
2. **Broken or wrong evidence.** `projects-92` is a solid black image: PRJ-115 has no evidence and PRJ-114 is weakened. The `projects-96` caption claims "Description* rich text, Attachments drop zone", but the image stops at the Private checkbox (PRJ-106, PRJ-107). `projects-93` is a narrow crop of the right edge: no titles, numbers or status pills are visible, although its caption lists "Work Required / Ready to Close pills". The "Related Items side panel with trash icon" (PRJ-067) is not in `projects-17`.
3. **Old UI presented as current.** Legacy Project Home figures (`projects-05/06/07/08/12`, with data from 2017–2019) back PRJ-035, 036, 039, 040 and 041, and the checklist does not say they are legacy. Project Overview went GA for all customers on 21 Jul 2026 and replaced Project Home. The Daily Log date picker (`projects-14`, 2018) and header buttons / Change History (`projects-21`, 2021) come from older UIs. In `projects-21`, Change History is a collapsible section inside List, not the tab that PRJ-072 describes.
4. **Factual errors in the body.** Procore has **20** daily log types, not 21; the file's own list has 20 entries. RFIs also have a **Closed – Revised** status. Revisions have been on by default since 23 Sep 2025, so "Enable Revisions (one-way)" applies only to older projects. The **RFI Agent** comes from Agent Builder, which is now legacy and closed to new activations. Buildertrend **does** document RFIs (under Messaging), and its change-orders article lives at `/change-order-overview/`.
5. **Important gaps** (section 6): Buildertrend Tasks; the Client Portal and Client Updates (AI-drafted weekly owner updates); Buildertrend RFIs; Procore project creation and project templates; the project Directory; Procore AI Shortcuts (Summarize / Translate / Extract on RFIs and daily logs); Daily Log changes from Oct–Dec 2026; Procore lookahead schedules; Meetings; Photos.

---

## 2. Counts per mark (200 checklist items)

| Mark | Count | % |
|---|---|---|
| Supported | 154 | 77% |
| Partly supported | 42 | 21% |
| Not supported | 4 | 2% |
| Wrong | 0 | 0% |

Of the 42 Partly items, 17 are marked down only because the UI they show is outdated: PRJ-035, 036, 039–042, 047, 048, 073 and 123–131 (the reason column names them). The other Partly items show the control, but the behaviour comes from text only.

Other screenshot findings:
- Several Procore images are marketing composites rather than product screens: `projects-02`, `03`, `24`, `26`, `27`, `33`, `36`, `43`, `45` and the App Store images. They use mock data, some dated 2027. They prove what the vendor ships, but not exact layout.
- `projects-24` (Daily Log types art) shows "Meetings" and "Observations" tiles, which are not Daily Log types.
- Buildertrend iPad images `projects-80` and `81` carry 2022 data.

---

## 3. Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| PRJ-003 | Partly | `projects-01` shows the Search box only; filtering as the user types comes from text. |
| PRJ-004 | Partly | Status dropdown "Active" is visible; that it changes the list comes from text. |
| PRJ-005 | Partly | Only the "More Filters" button is visible. The drawer and "Clear All Filters" are not in any image. |
| PRJ-007 | Partly | The "Select a column to group" control is visible; no grouped table is shown. |
| PRJ-008 | Partly | The Configure button is visible; no column panel is shown for the projects table. |
| PRJ-009 | Partly | A sort arrow on Number is visible; the click behaviour is inferred. |
| PRJ-011 | Partly | "+ Notes" is visible; the outcome (note saved, toast) is unverified, as the file admits. |
| PRJ-014 | Partly | Wrong image. `projects-46` shows "Original client price: $0.00" and only a ZIP code, not an address or running total. The described card is in `projects-55`. |
| PRJ-016 | Partly | `projects-48` shows Title*, Type*, Contract type*, Prefix and Job group, but not Status. |
| PRJ-019 | Partly | Zip code* is shown with an **info** icon, not a map pin. "Zip/PIN" brings India wording into a leader item. |
| PRJ-025 | Partly | Pending + Resend Invite is shown; the change to Active comes from text. |
| PRJ-028 | Partly | The Quick Create button is visible; its menu and behaviour are not shown (the file admits this). |
| PRJ-035 | Partly (outdated) | Legacy Project Home bar chart (2017-era figure). Project Home was replaced by Project Overview (GA for all customers 21 Jul 2026). The item does not say "legacy". |
| PRJ-036 | Partly (outdated) | Legacy My Open Items table (data dated 06/29/17). The current equivalent is the Open Items card. |
| PRJ-039 | Partly (outdated) | Legacy Project Team table. In Project Overview, team is a "Team Members" link / Team page (`projects-02`). |
| PRJ-040 | Partly (outdated) | Legacy Project Links sidebar. The current layout shows "+ Project Links" chips (`projects-03`, `99`). |
| PRJ-041 | Partly (outdated) | Legacy "Project Home Settings". Project Overview has its own card settings and admin-standardised layouts (release 16 Jun 2026). |
| PRJ-042 | Partly (outdated) | The "Introducing Hubs" toggle banner belongs to the opt-in period. After full GA (21 Jul 2026) Project Overview replaces Project Home; whether the toggle still exists is unverified. |
| PRJ-047 | Partly (outdated) | Date control from a 2018 figure. The 2021 figure (`projects-21`) adds a **Today** button that the file omits. The current control is cropped out of `projects-90/98`. |
| PRJ-048 | Partly (outdated) | Same 2018 popover. Single Day / Date Range is confirmed by the help text, but the current look is not shown. |
| PRJ-068 | Partly | `projects-20` (wireframe) shows a "Copy Daily Log" button; that it copies the previous day comes from text. |
| PRJ-072 | Partly | In `projects-21`, Change History is a collapsible section inside the List view (2021 UI), not a tab. The current tab exists (`projects-90`), but its table is not shown. |
| PRJ-073 | Partly (outdated) | Export / Reports / Email / Copy come from the 2021 figure. These buttons are not visible in the 2025 frames (cropped). |
| PRJ-100 | Partly | `projects-25` shows the flow and roles but no status names. The 9 statuses come from the FAQ text, which is correct. |
| PRJ-114 | Partly | `projects-92` is black. `projects-93` shows Filter and the "All" tab only; Search and "Ball in Court" are not visible. |
| PRJ-116 | Partly | `projects-93` is cropped: no number, title or status pill is visible. The pattern is visible in the App Store map sheet (`projects-26`). |
| PRJ-120 | Partly | `projects-27` is marketing art (a caption over a photo), not an app screen. The flow (Review [#] Items, Send to Punch) comes from help text. |
| PRJ-123 | Partly (outdated) | Buildertrend To-Do form, replaced by Tasks on 6 May 2026. |
| PRJ-124 | Partly (outdated) | Same; Tasks still link to schedule items, but the form differs. |
| PRJ-125 | Partly (outdated) | The "n days Before/After a schedule item" due date belongs to the To-Do model; the Tasks article does not describe it. |
| PRJ-126 | Partly (outdated) | To-Do checklist; Tasks use **subtasks** instead. |
| PRJ-127 | Partly (outdated) | Same. |
| PRJ-128 | Partly (outdated) | Same. The kebab is visible but its menu (Add Assignees / Attachments) is not. |
| PRJ-129 | Partly (outdated) | App Store To-Do screen (retired feature). |
| PRJ-130 | Partly (outdated) | Same. |
| PRJ-131 | Partly (outdated) | iPad To-Do's with 2022 data (retired feature). |
| PRJ-141 | Partly | `projects-82` and `84` both start below the Request section. Subject/Question are visible only on the detail page (`projects-83`), not on the create form. |
| PRJ-145 | Partly | Schedule Impact and Cost Impact show "*" because this company's fieldset made them required (`projects-86` shows "Schedule Impact – Required" ticked). Procore's own required set for Open is Number, Subject, Assignees, Due Date, Question. |
| PRJ-157 | Partly | Assist "Draft RFI with AI (Beta)" is current. The "RFI Agent" (`projects-36`) is an Agent Builder agent; Agent Builder is legacy and closed to new activations. Procore now sells "Procore AI" / Digital Coworker packages. |
| PRJ-184 | Partly | The tab bar differs by app version. `projects-33` (phone) shows **Overview, Tools, Drawings, Camera, Conversations**; `projects-42` shows Tools, Drawings, Create, Camera, Dashboard; `projects-23` shows a different set again. "Tools, Drawings, Camera, Conversations" is just one version. |
| PRJ-190 | Partly | Marketing illustration; its tiles include Meetings and Observations, which are not Daily Log types. |
| PRJ-196 | Partly | Camera / Choose Media / More are shown; the multi-select picker ("Show Selected (4)") is not in either image. |
| PRJ-067 | **Not supported** | `projects-17` shows only the Add Related Items form. No list panel or trash icon appears. |
| PRJ-106 | **Not supported** | `projects-96` ends at Private. Description is not visible, although the caption claims it. |
| PRJ-107 | **Not supported** | Same: no attachments drop zone in `projects-96`. |
| PRJ-115 | **Not supported** | `projects-92` is an all-black 500×1900 image (2.8 KB). The empty state "No Punch Items" is not visible. |

Minor caption and body mismatches (items still Supported):
- `projects-91`: the file writes "Delay Type*", but the column has no required marker in the image.
- `projects-31`: shows five role columns (Creator, Punch Item Manager, Assignee, Final Approver, Distribution Group) and a **Reset to Default** button. The text says "further role columns" and omits Reset to Default.
- `projects-84`: shows a red "Response Required" tag beside the assignee, which the text does not mention.
- `projects-78/80`: Equipment and Approval are Buildertrend **custom fields**, not built-in fields (PRJ-199).

---

## 4. Claims checked against current vendor docs (48)

Procore URLs below start with `https://v2.support.procore.com`; PM = `/product-manuals`. Buildertrend URLs start with `https://buildertrend.com/help-article`.

| # | Claim in the file | Result | Source |
|---|---|---|---|
| 1 | Project Overview replaces Project Home; Home sunsets in 2027 | Confirmed (GA for new customers 21 Apr 2026, all 21 Jul 2026) | PM/home-project/tutorials/about-the-project-home-page; release notes API |
| 2 | 21 daily log types; DCR, Plan Revisions, Delays off by default | **Partly**: there are 20 types; the off-by-default set is right | PM/daily-log-project/tutorials/daily-log-types |
| 3 | Calendar colours blue/green/yellow/grey; no future dates | Confirmed | PM/daily-log-project/tutorials/view-daily-logs-in-the-calendar-view |
| 4 | Complete needs an entry other than weather/photos; pending entries approved first; Complete & Distribute | Confirmed (Distribute appears only with a Default Distribution) | PM/daily-log-project/tutorials/mark-a-daily-log-as-complete |
| 5 | Missing Companies banner, Default Distribution, Segments, zero hours on copy | Confirmed (the old settings URL now returns 404) | PM/daily-log-project/tutorials/configure-daily-log-advanced-settings |
| 6 | Total Hours = workers × hours, read-only | Confirmed | PM/daily-log-project/tutorials/create-manpower-entries |
| 7 | Weather Delay tick sends an alert by phone call or email | Confirmed | PM/daily-log-project/tutorials/create-observed-weather-entries |
| 8 | Workforce Hours categories | Confirmed | PM/daily-log-project/tutorials/create-daily-construction-report-entries |
| 9 | 9 punch statuses, 4 responses | Confirmed | /faq-what-is-the-punch-list-work-flow |
| 10 | Overdue emails for 45 days | Confirmed | PM/punch-list-project/tutorials/create-a-punch-list-item |
| 11 | Manager / Final Approver default to the creator | Confirmed, but **only for Admin creators**; the field is now labelled "Punch Manager" | PM/punch-list-project/tutorials/configure-advanced-settings-punch-list |
| 12 | Cost/Schedule Impact values; Priority L/M/H | Confirmed (Category and Template were added to the web form 8 Dec 2026) | create-a-punch-list-item |
| 13 | Row height S/M/L, Shift-click sort, P/P/C views | Confirmed (modernised list released 10 Nov 2026) | PM/punch-list-project/tutorials/navigate-the-modernized-punch-list-view |
| 14 | Dashboard: Status, Items by Company, Avg Response Time, Total Overdue | Confirmed | PM/punch-list-project/tutorials/view-the-punch-list-dashboard |
| 15 | Bulk Edit / Delete / Retrieve / Close / Reopen | Confirmed | PM/punch-list-project/tutorials/perform-bulk-actions-on-punch-list-items |
| 16 | Unsent banners with Send All / Send Only My Items | Confirmed | PM/punch-list-project/tutorials/send-punch-list-items-to-assignees |
| 17 | My Items / All Items tabs | Confirmed | view-the-punch-list-dashboard |
| 18 | Quick Capture 60 s, Review [#] Items, Send to Punch | Confirmed | PM/punch-list-ios/tutorials/create-a-punch-list-item-with-quick-capture-ios |
| 19 | RFI statuses Draft, Open, Closed, Closed-Draft | Confirmed, **plus "Closed – Revised"**, which the file omits | /faq-what-is-a-draft-rfi; PM/rfi-project/tutorials/revise-an-rfi |
| 20 | Required fields for Open; no duplicate numbers | Confirmed | PM/rfi-project/tutorials/create-an-rfi |
| 21 | Secure Link expires after 90 days | Confirmed (Secure Link 2.0, 10 Nov 2026) | PM/rfi-project/tutorials/access-rfi-email-attachments-with-secure-link |
| 22 | Return to Assignee's / Manager's Court; Forward for Review | Confirmed | PM/rfi-project/tutorials/shift-the-ball-in-court-on-an-rfi; …/forward-an-rfi-for-review |
| 23 | 8 RFI email events | Confirmed | /faq-when-does-the-rfis-tool-send-email-notifications |
| 24 | "Only Show Official Response…", "Responses Required by Default" | Confirmed | PM/rfi-project/tutorials/configure-advanced-settings-rfis |
| 25 | Enable Revisions is one-way; Copy to Current | **Partly**: revisions have been on by default since 23 Sep 2025, so the switch matters only for older projects. Copy to Current is visible in `projects-33` | revise-an-rfi |
| 26 | 10 custom fields per fieldset; 255-character limit | **Partly**: 10 confirmed; 255 not found | /faq-what-are-custom-fields-and-which-procore-tools-support-them |
| 27 | AI drafting of RFIs; RFI Agent | **Partly**: "Draft an RFI with AI (Beta)" is current; Agent Builder is legacy (closed to new activations) | PM/rfi-project/tutorials/draft-an-rfi-with-ai; PM/agent-builder-project |
| 28 | RFI prefix by project stage | Confirmed | PM/rfi-project/tutorials/configure-a-prefix-and-starting-number-for-rfis |
| 29 | Ctrl/Cmd K search that takes questions | Confirmed (results capped at 100) | PM/home-project/tutorials/search-for-items-within-a-project-using-procore-search |
| 30 | iOS Complete Day / Reopen Day / Review Pending | Confirmed | PM/daily-log-ios/tutorials/mark-a-daily-log-as-complete-ios; …/approve-or-reject-pending-entries-ios |
| 31 | Daily Log list with inline entry rows is current | Confirmed (no Daily Log redesign announced). Missing from the file: attach existing photos from the Photos tool (13 Oct 2026); reject reason required, bulk reject on mobile and new custom field types (15 Dec 2026) | release notes API |
| 32 | BT Prefix on financial/RFI/warranty numbers; statuses; Zip required | Confirmed ("Fixed price" is shown in `projects-48`, not in the text) | /job-management/ |
| 33 | New Job: From scratch / Your templates | Confirmed | /job-management/ |
| 34 | Weather from Aeris by ZIP; Share audiences; Publish | Confirmed | /daily-logs-overview/ |
| 35 | Mobile drafts stay on the device; no future dates | Confirmed | /daily-logs-on-mobile/ |
| 36 | Tasks replace To-Do's 6 May 2026 | Confirmed. The file does not describe Tasks or its Punch list tab | /to-dos-overview/; /tasks-overview/ |
| 37 | To-Do due date linked n days before/after; per-item checklist assignee | Confirmed, but **legacy** | /to-dos-overview/ |
| 38 | Schedule views, online/offline, baseline, FS/SS with lag, shift reason, workday exceptions | Confirmed | /schedule-overview/ |
| 39 | Critical Path and Phases toggles | Confirmed | /advanced-schedule-overview/ |
| 40 | Warranty fields and service appointments | Confirmed | /warranty-overview/ |
| 41 | "No public Buildertrend RFI screens" | **Contradicted in effect**: RFIs are documented with fields, flow and portal access | /messaging-overview/; /project-management-settings/ |
| 42 | Client portal shows logs, schedule, photos, change orders, warranty | Confirmed | /client-portal-faqs/; /navigating-the-client-portal/ |
| 43 | Mobile tabs Home, Schedule, Time Clock, Daily Logs, More | **Partly**: confirmed by screenshots `projects-60/63`, not by text. A new mobile app was announced 29 Sep 2026 | /introduction-to-mobile-navigation/ |
| 44 | No 2025–26 Buildertrend redesign of these screens | Partly: no Daily Logs, Job or Gantt redesign found. Added since: Client Updates (Mar 2025), AI Client Updates (29 Sep 2026), Specifications (Mar 2026), Submittals (May 2026) | https://buildertrend.com/product-updates/ |
| 45 | Daily log reactions and read receipts | **Partly**: the article section is "Read Receipts and Reactions"; the "Seen by" label is visible only in `projects-56/59` | /daily-logs-overview/ |
| 46 | Jobs List saved views; Only Show Deleted / Restore | Confirmed | /job-management/; /job-customization/ |
| 47 | Change orders article returned 404 | **Wrong**: the page exists at `/change-order-overview/` (the file's tool probably got a 403 or used a wrong slug) | /change-order-overview/ |
| 48 | Punch template > tool default > creator | Confirmed | configure-advanced-settings-punch-list |

Totals: 34 confirmed, 13 partly or with caveats, 1 wrong.

---

## 5. Does the file stay a description of the leaders?

Yes, with small leaks:
- Sections 1–5 and 7 describe Procore and Buildertrend only. Section 6 is labelled "adaptations, not leader behaviour" and holds the build recommendations (default phase template, simplified snag statuses, the "Site queries (RFIs)" label, WhatsApp share). That separation is correct.
- **Leak:** PRJ-019 says "Zip/PIN code"; PIN is the India adaptation. Write "Zip code" in the checklist and keep PIN in section 6.
- **Leak:** the checklist uses neutral wording ("The company home shows…") and does not always name which leader an item comes from. That is acceptable for a test list, but a builder cannot tell whether an item belongs to the Procore or the Buildertrend model. Tag each item [Procore] or [BT].

---

## 6. Gaps, most important first

1. **Buildertrend Tasks (replaced To-Do's 6 May 2026), including the Punch list tab.** My Tasks / All Tasks / custom tabs, subtasks with "all subtasks done first", inline edit, bulk edit, watchers, @mentions, subs and clients as assignees, tasks created from daily logs. https://buildertrend.com/help-article/tasks-overview/
2. **Buildertrend Client Portal (the owner's view of the job)** and **Client Updates (weekly, AI-drafted from logs, schedule, change orders and invoices).** The brief names the client portal as a leader area, but the file only covers the invite prompt. https://buildertrend.com/help-article/client-portal-faqs/, https://buildertrend.com/help-article/navigating-the-client-portal/, https://buildertrend.com/help-article/client-updates-overview/
3. **Procore project creation and project templates** (the Create Project form, template apply, stages). The file shows the button but never the form. https://v2.support.procore.com/product-manuals/procore-home/tutorials/create-a-new-project/, https://v2.support.procore.com/faq-what-is-a-project-template
4. **Buildertrend RFIs.** Fields Title, ID #, Assignee, Viewers, Due Date, Reminder, Related, Question; Save then Send; closed by Approve on a response or Mark Complete; subs raise RFIs from their portal. https://buildertrend.com/help-article/messaging-overview/
5. **Procore Project Overview as it is now** (hub cards, admin-standardised layout, the "Recently Changed Items" card added 15 Dec 2026, Procore Home replacing Company Portfolio). The company list in 2.1 may be the pre-Procore-Home page. https://v2.support.procore.com/product-manuals/project-overview-project, https://v2.support.procore.com/faq-what-is-the-difference-between-the-legacy-project-home-page-and-the-new-project-overview
6. **Procore project Directory**, the source of every company and person picker in the daily log, punch and RFI forms. https://v2.support.procore.com/product-manuals/directory-project
7. **Procore AI Shortcuts** (Summarize, Translate, Extract details on RFIs, submittals and daily logs, 10 Nov 2026) and the Procore AI packaging that replaces Agent Builder. https://v2.support.procore.com/faq-what-are-ai-shortcuts-in-procore-tools
8. **Daily Log changes Oct–Dec 2026**: attach existing photos from the Photos tool; a reason is required to reject a collaborator entry; bulk reject on mobile; new custom field types. Also the per-section summary "0 Workers | 0 Total Hours" and the **Today** button seen in `projects-21`. Procore release notes: https://v2.support.procore.com/api/search-release-notes?query=daily%20log
9. **RFI "Closed – Revised" status and revisions on by default.** https://v2.support.procore.com/product-manuals/rfi-project/tutorials/revise-an-rfi
10. **Procore lookahead schedules** (the "Lookahead" selector is visible in `projects-40` but never explained). https://v2.support.procore.com/product-manuals/schedule-project/tutorials/create-a-lookahead-schedule
11. **Procore Photos tool** (albums, where daily log photos land). https://v2.support.procore.com/product-manuals/photos-project
12. **Procore Meetings** (agenda, minutes, follow-ups; a source of open items, shown in `projects-05`/`09`). https://v2.support.procore.com/product-manuals/meetings-project
13. **Buildertrend Job Summary / Activity Feed** (the mobile project home) and Global Search. https://buildertrend.com/help-article/introduction-to-mobile-navigation/
14. **Buildertrend Time Clock** (in the PM menu and the mobile tab bar, but not described). https://buildertrend.com/help-article/time-clock-overview/
15. **Buildertrend AI agent panel and Reports menu.** `projects-51` and `71` show a "Jordan, AI Agent" chat panel, and `projects-51/101/102` show a **Reports** top-menu item. The file lists neither. (Seen in the file's own screenshots; no vendor article checked.)
16. **Procore mobile "Overview" tab and new navigation** (`projects-33`), and the Procore AI Go mobile app (open beta 21 Oct 2026). Release notes API, as in item 8.
17. **Error and permission-denied states** for every screen (the file admits only empty and loading states were captured).

---

## 7. Fixes required before building

1. Rewrite section 2.9 and PRJ-123–131 against **Buildertrend Tasks** (tasks-overview), including the Punch list tab. Mark the To-Do screens as legacy. Delete the sentence "Buildertrend has no separate punch-list tool", or qualify it.
2. Replace `projects-92`, which is all black, and re-capture the phone punch list un-cropped (`projects-93`), or downgrade PRJ-114, 115 and 116.
3. Fix the `projects-96` caption, and either capture the lower form (Description, Attachments) or move PRJ-106 and 107 to the Unevidenced list. Do the same for PRJ-067 (Related Items list panel).
4. Mark PRJ-035, 036 and 039–042 as **legacy Project Home** (replaced 21 Jul 2026), or replace them with Project Overview card equivalents. Re-check whether the Hubs toggle banner still exists after GA.
5. Change "21 log sections" to **20** in section 1, section 2.6 and anywhere else it appears.
6. Add the RFI **Closed – Revised** status. State that revisions are on by default for projects created after 23 Sep 2025.
7. Mark the RFI Agent and Agent Builder as legacy, and describe the current Procore AI features (Draft RFI with AI, AI Shortcuts, Construction Expert).
8. Replace "No public Buildertrend RFI screens" with the Messaging > RFIs description, and fix the change-order URL to `/change-order-overview/`.
9. Fix PRJ-145: Schedule/Cost Impact are required only when a company fieldset makes them so. The Procore default required set is Number, Subject, Assignees, Due Date, Question, plus RFI Manager.
10. Fix PRJ-184 (the tab bar varies; include the newer Overview tab), PRJ-014 (cite `projects-55`), PRJ-016 (cite an image with Status, or drop Status), PRJ-019 (info icon, not map pin; "Zip", not "PIN"), PRJ-072 (Change History was a section in the 2021 UI) and the 2018 date picker items PRJ-047 and 048 (re-capture, and add the Today button).
11. Add the top gaps from section 6: Client Portal / Client Updates, Procore project creation and templates, Directory, the Daily Log changes from late 2026 and Project Overview hub cards.
12. Tag each checklist item with its leader ([Procore] / [BT]), and label marketing composites as such in their captions.

---

## Re-check, 21 December 2026

**Scope.** One pass over the revised file: 206 items and 119 screenshots. I opened the new images 104–119 and the re-cropped 92, 93 and 96, and checked every changed item against its images. There was no new web research, and I edited no file other than this one.

### Verdict: ready to build from

The scope is the screens the file evidences. Three areas the review asked for are still described only in short text and sit on the Unevidenced list (PRJ-U36, U37, U39, U40):
- the Buildertrend Client Portal and Client Updates;
- the Procore Create Project form and project templates;
- the Procore Directory.

They need a signed-in check before anyone builds those parts. The file says so itself, so this does not block the rest.

### New counts (206 items)

| Mark | Count |
|---|---|
| Supported | 192 (93%) |
| Partly supported | 14 |
| Not supported | 0 |
| Wrong | 0 |

The 14 Partly items each show a control, but the behaviour comes from help text: PRJ-003, 004, 005, 007, 008, 009, 011, 025, 028, 068, 100, 120, 141, 190. Only PRJ-141 still needs a fix; the rest are acceptable as they are.

### Status of each fix from section 7

| # | Fix | Status | Note |
|---|---|---|---|
| 1 | Rewrite 2.9 and PRJ-123–131 for Buildertrend Tasks | **Fixed** | Section 2.9 is rebuilt on Tasks, and items 123–131 are now Tasks items backed by images 105–113, all Supported. "No separate punch-list tool" is gone. Image 109 shows the schedule-linked "n Days Before/After" due date in Tasks, so my earlier remark that it was To-Do only is withdrawn. |
| 2 | Replace black 92 and cropped 93 | **Fixed** | 92 now shows Search, Filter, the Ball in Court / All tabs, "No Punch Items" and the + button. 93 shows full rows with titles, Ball in Court, due dates, Work Required / Ready to Close pills and check marks. PRJ-114, 115 and 116 are Supported. |
| 3 | Fix the 96 caption; evidence for PRJ-067 | **Fixed** | 96 now shows Description* with a rich-text toolbar and the "Attach Files or Drag & Drop" zone (PRJ-106, 107). 104 (wireframe) shows the Related Items panel with a trash icon (PRJ-067). |
| 4 | Label legacy Project Home items | **Fixed** | PRJ-035, 036 and 039–042 and their captions say "Legacy Project Home (replaced 21 Jul 2026)". PRJ-042 is framed as the opt-in period. |
| 5 | 21 → 20 log types | **Fixed** | Section 1 and 2.6 both say 20. |
| 6 | Closed – Revised; revisions on by default | **Fixed** | Both appear in 2.10.1 and 2.10.5, plus PRJ-U33. |
| 7 | Mark the RFI Agent as legacy; describe current AI | **Fixed** | 2.10.3, the section 4 table and PRJ-157 (now Assist "Draft an RFI with AI (Beta)"), plus PRJ-U34 for AI Shortcuts. |
| 8 | Buildertrend RFIs; change-order URL | **Fixed** | New 2.10.7 and PRJ-201–205 are backed by images 114–118, all Supported. The URL is corrected in section 1 and in section 7 item 6. |
| 9 | PRJ-145 fieldset wording | **Fixed** | — |
| 10 | Small item fixes | **Mostly fixed** | PRJ-014 (now cites 55), 016, 019, 072, 073, 184 and 196 are fixed. PRJ-047/048 are labelled as a 2018 figure but not re-captured (acceptable). The body text at line 116 still says the job address has a "map pin icon"; the image shows an info icon. |
| 11 | Add the top gaps | **Partly** | New section 2.13 and PRJ-U35–U43 cover Project Overview hub cards, Client Portal / Client Updates (only the counter is captured, image 119 / PRJ-206), project creation, Directory and the Oct–Dec 2026 Daily Log changes, all as text. Lookahead, Meetings, Photos, Time Clock, Job Summary and the Buildertrend AI agent panel are named as not covered. |
| 12 | Leader tags; label marketing images | **Fixed** | Every item carries [Procore] or [BT], and the marketing composites are labelled in their captions. |

### New and re-cropped images

All match their items: 92, 93, 96, 104 (wireframe), 105–113 (Tasks), 114–118 (Buildertrend RFIs) and 119 (Client Updates counter). The Buildertrend RFI form in 116 also shows "Link to Schedule item, n Days Before/After" and a Reminder, both described correctly.

### Remaining fixes (small)

1. **PRJ-141.** Neither 82 nor 84 shows the Request (Subject, Question) section of the create form. Cite 83, which shows Request on the detail page, and reword the item, or capture the top of the create form.
2. **Line 116 (section 2.2).** Change "map pin icon" to "info icon" for the Zip code field.
3. **Line 96.** The cross-reference "Punch List Configure panel, section 2.7" should read 2.8.
4. **Optional.** In 2.9, the bulk action bar in image 110 also has print and download icons. Image 112 shows a Start date field beside Due date in the task panel.
5. **Before building those parts:** check the Client Portal, Create Project / templates and Directory signed in (PRJ-U36, U37, U39, U40).
