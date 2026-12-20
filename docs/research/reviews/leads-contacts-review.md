# Independent review: `docs/research/leads-contacts.md`

**Reviewed:** 20 December 2026. **Reviewer:** independent agent. I did not sign in to any site, submit any form or edit the reviewed file.
**Method:**
- Opened all 97 screenshots (`img/leads-contacts-01…97.png`) with an image viewer and judged each of the 216 checklist items against the screenshots it cites.
- Checked 99 factual claims against vendor pages. A helper agent fetched about 30 vendor pages through WebFetch, and I fetched two more myself. Some Salesforce Help pages would not render, so those claims rest on search snippets and are marked (S).
- Collected gaps from vendor docs.

---

## 1. Summary verdict

**Usable with corrections. Not ready to build from as it stands.**

What holds up:
- The screenshot evidence is real and mostly honest. 151 of the 216 items (70%) are fully shown by their cited image.
- Almost all the numbers and lists I checked against vendor docs are correct: limits, outcome lists, stage names, duplicate rules, export and import options.

Three things must be fixed before building:

1. **The HubSpot Leads workspace walkthrough is out of date (section 3.11, items LDC-144 to LDC-152).**
   - The Prospects tab, the preset views (Open leads, Target Accounts, Recent Activity, Not In Sequence) and "Start all" belong to the *old* sales workspace.
   - HubSpot's KB now scopes those steps to accounts created before 27 Aug 2025.
   - The workspace review article says the updated workspace became the default for **all** accounts on 27 April 2026. It has a Leads tab built on standard index pages.
   - The file notes the version split (S29, section 8.2) but still presents the old screens as the current product, and section 7 builds on them.
2. **Several screenshots are of Salesforce *Opportunities*, not Leads, and the file doesn't say so.**
   - Affected figures: 73, 74, 85–89 (Kanban), 96 and 97 (mobile record).
   - Figure 90 (Path setup) uses a non-lead picklist (Running, Complete, Initializing…).
   - The checklist files the Kanban items under "Salesforce lead record, Path and conversion".
3. **Core lead-handling behaviour is missing.** There is nothing on:
   - lead routing or assignment (HubSpot rotate-owner, Salesforce assignment rules and queues);
   - lead capture (forms, Web-to-Lead);
   - HubSpot's qualify-to-deal handoff (pipeline rules can force a deal on Qualified);
   - the activity compose windows (no screenshot of the email, call or task composer on desktop);
   - permissions and visibility;
   - deleted-record restore and GDPR delete;
   - lead scoring.

The file keeps the leader description separate from ArchCRM, with two small leaks (see section 6). The India notes are properly fenced off in section 7. One of their premises is overstated (see section 6).

## 2. Counts per mark

| Mark | Count | Meaning |
|---|---|---|
| Supported | 151 | The cited screenshot shows the claimed control and behaviour. |
| Partly supported | 58 | The screenshot shows the control, but the behaviour (or part of the list) comes only from text. |
| Not supported | 5 | The cited screenshot does not show the claim at all. |
| Wrong | 2 | The cited screenshot contradicts the claim. |
| **Total** | **216** | |

Most "Partly" marks are expected: the file itself says the behaviour comes from help text (Sxx) for those items. They are not errors, but a tester can't confirm them from the evidence alone.

## 3. Every item that is not Supported

| Item | Mark | Reason |
|---|---|---|
| LDC-003 | Partly | Fig 4 (and 6) show the "Add contacts ▾" button. The "Create new" menu item is never shown. |
| LDC-004 | Partly | The "⋮" button is shown; its menu (Manage duplicates) is not. |
| LDC-006 | Partly | The tab "×" is shown. "Hides without deleting the view" is from text. |
| LDC-010 | Partly | Only the "Search ( / )" label is shown; the "/" behaviour is inferred. The file says so. |
| LDC-012 | Partly | The "Sort by" button is shown; the property/direction picker is not. |
| LDC-013 | Partly | A blue dot shows on the gear in fig 11. That it means "unsaved changes" is inferred. |
| LDC-014 | Partly | Undo, clone and save icons are visible in figs 2 and 3. That they appear "once the view is changed" is inferred. |
| LDC-015 | Partly | The pipeline dropdown is shown (figs 19, 36). The "All pipelines" option and the filtering are not. |
| LDC-018 | Partly | The "Clear all" link is shown; its effect is not. |
| LDC-019 | Partly | The round "+" is shown. The 10-filter cap is text only (S7, confirmed). |
| LDC-020 | Partly | The pencil is shown; the editor dialog and "Done" are not. |
| LDC-021 | Not supported | A sharing/permission rule. Fig 10 only shows a pencil icon. The rule is confirmed in KB text. |
| LDC-029 | Partly | Fig 2 shows the icons. "Lost on refresh unless saved" is from text (confirmed, S6). |
| LDC-032 | Partly | The menu item is shown; the value picker and Enter are not. |
| LDC-033 | Partly | The "Freeze column" item is shown; the frozen behaviour is not. |
| LDC-040 | Partly | The "Edit columns" button and menu item are shown; the dialog (tick, drag, ×, Apply) is never captured. |
| LDC-042 | **Wrong** | The "Prev 1 Next / 100 per page" in fig 14 is the **outer** table's pagination, below the nested block. The nested associated-records table shows no pagination of its own. |
| LDC-046 | Partly | The Assign button is shown; the owner dialog is not. |
| LDC-047 | Partly | The Edit button is shown; the "Property to update" and Append/Replace/Remove dialog is not. |
| LDC-048 | Partly | The Delete button is shown; the type-the-count and restorable behaviour is text only. |
| LDC-049 | Partly | The "+ Create leads" button is shown; the panel is not. |
| LDC-052 | Not supported | Fig 5 shows the view-type tiles, not the naming step with a tick. |
| LDC-053 | Partly | "Manage sharing" items are shown; the Private/Team/Everyone/Custom options and the private default are not. |
| LDC-054 | Partly | Fig 2 shows five tabs only. The auto-close of a sixth is text only (confirmed). |
| LDC-055 | Partly | Fig 2 shows tabs only; drag-to-default is text only (confirmed). |
| LDC-059 | Partly | The "Recently deleted" tab is shown; restoring is not. The KB adds a 90-day window, which the file omits. |
| LDC-065 | Partly | The "Copy link to view" item is shown; its behaviour is from text. |
| LDC-067 | Partly | Only "CSV" is visible in the format box. XLS/XLSX come from text. |
| LDC-072 | Partly | Only "Create and update Contacts" is visible; the other two modes are text. |
| LDC-078 | Not supported | No key icon appears anywhere in fig 54. |
| LDC-080 | Partly | Fig 55 shows only "Most complete record wins" and "Change merge rule". The alternatives are text. |
| LDC-083 | Partly | "+ Deal" is shown; the pre-filled pipeline and stage are text. |
| LDC-086 | Partly | Drag to change stage is from text (the file says so). No HubSpot drag is shown. |
| LDC-088 | Partly | A "‹" control appears on lane headers (fig 38); collapsing is inferred. |
| LDC-091 | Not supported | Fig 6 shows no selected cards and no bulk bar on the board. |
| LDC-092 | Partly | Only the "Sort by" button is visible; Manual sort is text. |
| LDC-095 | Partly | The owner shows "Test Profile". The screenshot cannot show this is the current user. |
| LDC-096 | Partly | All fields are already filled in fig 17. The locked state is text only (confirmed, S11). |
| LDC-105 | Partly | Owner "Brett Cooper" can't be proven to be the current user. "First status" as default is inferred. |
| LDC-111 | Partly | Grey labels over values are shown; the hover pencil is not. |
| LDC-114 | Partly | The menu item is shown; the 90-day restore list is text (confirmed). |
| LDC-122 | Partly | The search box is shown; the fields it searches are text (confirmed). |
| LDC-124 | Partly | The "Collapse all ▾" button is shown; its menu and effect are not. |
| LDC-128 | **Wrong** | In fig 24 (and fig 21) only "Deal Activity" and "Contact Activity" carry a type icon beside the title. The "Note by …" and "Logged email by …" entries have **no** icon. |
| LDC-129 | Partly | Fig 43 shows "Select an outcome ▾" only. The seven outcomes are text (confirmed, S16). |
| LDC-130 | Partly | The "Follow up task" switch is shown (fig 68); "due after a chosen interval" is text. |
| LDC-132 | Partly | The ">>" button is shown; collapsing is inferred. |
| LDC-141 | Partly | Fig 35 shows the title, internal name and properties (3/6). Filters, quick filters and sort are not visible. |
| LDC-143 | Partly | The "Activate object" button is shown; "no lead screens before activation" is text (confirmed). |
| LDC-152 | Partly | The user switcher "Jillian M ▾" is shown; "View all leads" in Actions is not. This is also the *old* workspace (see section 1). |
| LDC-160 | Not supported | Fig 44 shows only the two automatic rules. Nothing about manual-only Qualified/Disqualified or Super Admin. The rule is confirmed in KB text (S1, S3). |
| LDC-161 | Partly | A switch and pencil are shown. The KB says the two progressions "can't be modified" and apply to the default pipeline only, so "edited" is doubtful. |
| LDC-164 | Partly | Lead Status and Lifecycle Stage are shown (figs 22, 34); editability is not. |
| LDC-165 | Partly | Fig 50 shows the object tabs with counts, the rule list and the create-rule form. The candidate-pair list is never captured. |
| LDC-169 | Partly | The count and "Most recent engagement" are shown; the other four criteria are text. |
| LDC-176 | Partly | Block on create and edit and the alert text are shown (figs 91, 92). The "Allow" option is never shown. |
| LDC-181 | Partly | The button is shown; moving to the next status is from text. |
| LDC-189 | Partly | Pre-filled names and the required Opportunity Name are shown. "Required unless the checkbox is ticked" is inferred. |
| LDC-195 | Partly | Warning triangles are shown. Trailhead does not explain them; "needs attention" is the author's reading. |
| LDC-198 | Partly | Fig 71 shows the hamburger only; the menu contents (Leads, Companies) are not shown. |
| LDC-201 | Partly | The "Reset" chip is shown; clearing is inferred. |
| LDC-203 | Partly | The result count and sort line are shown; tap-to-change is text. |
| LDC-205 | Partly | The "Pipeline" button is shown; switching is inferred. |
| LDC-206 | Partly | Email is greyed in fig 62. "Because there is no address" is inferred. |
| LDC-213 | Partly | The round check control is shown; completing is inferred. |

Other screenshot-versus-prose problems outside the checklist:
- **§3.11, lead stage tracker.** The prose says "a segmented progress bar with one segment per stage". Fig 42 shows 4 segments for a 5-stage pipeline, so segments are not one per stage. Qualified and Disqualified are probably one end state.
- **§3.4, §3.1, §4.2.** Salesforce figs 73, 74, 85–89, 96 and 97 are Opportunity screens and should be labelled as such. Salesforce lead Kanban would group by Lead Status; that is not evidenced.
- **§3.13, Path setup.** Fig 90's step tabs (Running, Complete, Initializing, Paused, Processing, Error) are not Lead Status values. The mechanism is right; the example object is not a lead.
- **Section 7, point 1.** "Both leaders key deduplication … on e-mail" is overstated:
  - HubSpot's duplicates manager also matches on phone, name and company (fig 55, S19).
  - Salesforce's matching rules (fig 93) are field-configurable.
  - Only HubSpot's *automatic* create-time dedupe keys on e-mail.

## 4. Verified-claims sample (vendor docs)

**Totals:** 99 claims checked.
- 74 confirmed. Several of these have extra conditions or plan tiers the file omits; see the table.
- 9 partly confirmed.
- 2 outdated (#26, #64).
- 9 not found in vendor text: the figure is the only evidence.
- 0 invented outright.

(F) means the page was fetched. (S) means search snippet only.

| # | Claim in file | Verdict | URL | Note |
|---|---|---|---|---|
| 1 | Up to 5 view tabs; opening a 6th auto-closes one | Confirmed (F) | https://knowledge.hubspot.com/records/create-and-manage-saved-views | |
| 2 | Drag tab to leftmost = default view | Confirmed (F) | same | |
| 3 | Sharing Private / Team / Everyone / Custom; new views private | Confirmed (F) | same | |
| 4 | "Add view (5/50)", a 50-view cap | Not found | same; …/records/view-and-filter-records | Figure only. |
| 5 | Up to 10 custom quick filters | Confirmed (F) | https://knowledge.hubspot.com/records/customize-quick-filters | |
| 6 | Only Super Admin or view creator saves quick filters | Confirmed (F) | same | |
| 7 | Bulk delete restorable; type the count; Bulk delete permission | Confirmed (F) | https://knowledge.hubspot.com/records/bulk-edit-records | |
| 8 | Bulk Create tasks on current page only | Confirmed (F) | same | Applies even after "Select all". |
| 9 | Add to static segment / Enroll in workflow, 100 at a time | Confirmed (F) | same | |
| 10 | Multi-select edit: Append / Replace / Remove | Confirmed (F) | same | |
| 11 | Cell range selection and copy | Confirmed (F) | same | The file lists this as unevidenced (U-23). It can be promoted to text-verified. |
| 12 | Export link valid 30 days; 300 exports per 24 h, 3 at a time | Confirmed (F) | https://knowledge.hubspot.com/import-and-export/export-records | |
| 13 | Up to 1,000 associated records per column, or all | Confirmed (F) | same | "All" is CSV only. The file doesn't say. |
| 14 | Import duplicate check is beta, under 20,000 rows | Confirmed with omissions (F) | https://knowledge.hubspot.com/import-and-export/import-records-for-a-single-object | Also requires beta enrolment, a single file, contacts or companies only, and Create-and-update mode. |
| 15 | Merge rules: Most complete / HubSpot always / CSV always wins | Confirmed (F) | same | |
| 16 | Import modes; consent checkbox; Don't overwrite | Confirmed (F) | same | |
| 17 | Create panel locked until First+Last name or Email | Confirmed (F) | https://knowledge.hubspot.com/records/create-records-on-the-updated-index-page | |
| 18 | Board "+ record" pre-fills stage; "Add timeline activity" | Confirmed (F) | same | |
| 19 | Create-form Reset requires typing the account number | Confirmed (F) | https://knowledge.hubspot.com/object-settings/set-up-fields-seen-when-manually-creating-records | Reset keeps conditional logic; the file omits this. |
| 20 | Conditional logic and association labels on the create form | Confirmed (F) | same | Needs Professional or Enterprise. |
| 21 | Call outcomes Busy … Wrong number | Confirmed (F) | https://knowledge.hubspot.com/records/manually-log-activities-on-records | |
| 22 | Meeting outcomes Scheduled … Canceled | Confirmed (F) | same | |
| 23 | Lead stages New / Attempting / Connected / Qualified / Disqualified; last two manual | Confirmed (F) | https://knowledge.hubspot.com/records/view-a-lead-record | |
| 24 | Super Admin needed after Qualified/Disqualified | Confirmed (F) | https://knowledge.hubspot.com/records/manage-leads | Re-fetched by me. |
| 25 | Unowned leads hidden from workspace | Confirmed (F) | same | |
| 26 | Preset views Open leads / Target Accounts / … | **Outdated** (F) | same; https://knowledge.hubspot.com/prospecting/review-sales-activity-in-the-sales-workspace | Old workspace only. The updated workspace has been the default for all accounts since 27 Apr 2026. |
| 27 | Automatic progression triggers | Confirmed with omissions (F) | https://knowledge.hubspot.com/object-settings/set-up-lead-pipeline-automation | Can't be modified; default pipeline only. |
| 28 | Manual move back stops automation | Confirmed (F) | same | |
| 29 | Create lead on lifecycle stage; follow-up lead on disqualification | Confirmed (F) | same | |
| 30 | Lead needs a primary contact or company | Confirmed (F) | https://knowledge.hubspot.com/records/create-leads | |
| 31 | Removing **or changing** the primary association deletes the lead | Partly (F) | https://knowledge.hubspot.com/records/view-a-lead-record | The KB says removing the primary *contact* association. "Changing" is not stated. |
| 32 | Leads object must be activated in Data Model | Confirmed (F) | https://knowledge.hubspot.com/records/create-leads | |
| 33 | Previous activities 5; Recent communications 3 | Confirmed (F) | https://knowledge.hubspot.com/records/view-a-lead-record | |
| 34 | Engagement properties freeze after Qualified/Disqualified | Confirmed (F) | same | |
| 35 | Lead label defaults Cold / Warm / Hot | Not found | https://knowledge.hubspot.com/properties/hubspots-default-lead-properties | Figure only. Labels are editable. |
| 36 | Only one deal per lead | Confirmed (F) | same | |
| 37 | Lifecycle stage list; automatic moves forward only | Confirmed (F) | https://knowledge.hubspot.com/records/use-lifecycle-stages | |
| 38 | Lead Status default options | Confirmed (F) | same | |
| 39 | Duplicate properties (first and last name, email, IP country, phone, postal code, company) | Confirmed (F) | https://knowledge.hubspot.com/records/manage-duplicate-records | Fig 55 matches. |
| 40 | Scanned on creation and daily | Confirmed (F) | same | |
| 41 | 2 custom rules per object, up to 9 properties | Confirmed (F) | same | Also printed in the UI (fig 50). |
| 42 | Undo rejection within 14 days | Confirmed with condition (F) | same | Only if neither record was edited since. |
| 43 | Warning when a rule matches over 10% of records | Partly (F) | same | Also needs an average group size over 3. |
| 44 | Merge can't be undone; Merged Contact IDs | Confirmed (F) | https://knowledge.hubspot.com/records/merge-records | |
| 45 | 250-merge limit | Confirmed (F) | same | Combined across both records. |
| 46 | Restore activity within 90 days | Confirmed (F) | https://knowledge.hubspot.com/records/work-with-records | |
| 47 | Actions menu list | Partly (F) | same | The KB list has Review associations. Summarize and Send opt-in email come from the figure only. |
| 48 | Universal header holds up to 5 properties | Confirmed (F) | https://knowledge.hubspot.com/records/understand-the-default-record-layout | Still a private beta. |
| 49 | Association card up to 6 properties and 5 quick filters | Confirmed (F) | same | |
| 50 | Record layout up to 50 cards | Confirmed (F) | https://knowledge.hubspot.com/object-settings/customize-records | Across all columns. The KB also caps record tabs at 5; the file omits this. |
| 51 | Property list card up to 24 properties | Not found | same | Source unknown. |
| 52 | Association filter unavailable above 2 million | Confirmed (F) | https://knowledge.hubspot.com/records/view-and-filter-records | |
| 53 | AND within a group, OR between groups | Confirmed (F) | same | |
| 54 | Row Preview on hover | Confirmed (F) | same | The file lists this as unevidenced (U-21). |
| 55 | Lane summaries up to 3; card contents up to 15; beta | Confirmed (F) | https://knowledge.hubspot.com/object-settings/select-properties-to-show-on-records-in-board-view | Needs the "CRM Views: Auto-Save" beta. |
| 56 | Mobile Add Views up to 5 | Not found | https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app | Figure only. |
| 57 | Mobile syncs first 20 columns; quick filters don't sync | Confirmed (F) | same | |
| 58 | Mobile board one stage at a time | Confirmed (F) | same | |
| 59 | Mobile card and QR scan; no offline edit | Confirmed (F) | same | |
| 60 | Mobile lead overview Call / Email / Sequences / Meeting | Not found | https://knowledge.hubspot.com/prospecting/manage-leads-using-the-hubspot-mobile-app | Figure only. |
| 61 | Salesforce Path: 5 key fields, 1,000 characters guidance | Confirmed (F) | https://trailhead.salesforce.com/content/learn/modules/leads_opportunities_lightning_experience/visualize-success-with-path-and-kanban | |
| 62 | Kanban Summarize By / Group By; card menu Edit / Delete / Change Owner | Confirmed (F) | same | Opportunity example. |
| 63 | Select list display Table / Kanban / Split View | Partly (F + S) | same | Split View confirmed by snippet only. |
| 64 | HubSpot "updated workspace for accounts after 27 Aug 2025" | **Outdated** (F) | https://knowledge.hubspot.com/sales-workspace/manage-sales-activities-in-the-updated-sales-workspace | Default for all accounts since 27 Apr 2026. |
| 65 | Intelligence View metric definitions (Idle = none completed in 30 days, etc.) | Confirmed (F) | https://trailhead.salesforce.com/content/learn/modules/leads_opportunities_lightning_experience/create-and-convert-leads-lightning | |
| 66 | Intelligence View bulk buttons | Not found | same | Figure only. |
| 67 | Convert Lead: account, contact, opportunity, Record Owner, Converted Status | Confirmed (F) | same | |
| 68 | "Don't create an opportunity upon conversion" | Not found in text | same | Fig 84 shows it, so it is figure-evidenced. |
| 69 | Person account when the lead has no company | Confirmed (F) | same | |
| 70 | Lead tabs Activity / Details / Chatter / Related | Confirmed (F) | same | |
| 71 | Matching Exact / Fuzzy; Match Blank Fields | Partly (F) | https://trailhead.salesforce.com/content/learn/modules/sales_admin_duplicate_management/sales_admin_duplicate_management_unit_2 | The text says Exact and Edit Distance; "Fuzzy:" appears in the figure. |
| 72 | 3 matching rules per duplicate rule; 5 active per object | Confirmed (F) | same | |
| 73 | Salesforce mobile bottom bar = first four menu items; swipe left; action bar 3–4 | Confirmed (F) | https://trailhead.salesforce.com/content/learn/modules/lex_salesforce1_basics/lex_salesforce1_basics_getting_started | |
| 74 | Converted leads need "View and Edit Converted Leads" | Confirmed (S) | help.salesforce.com leads_convert.htm (snippet; the page would not render) | |
| 75 | Editor hint "email, first name or last name must be required" | Partly | KB (F) says only "cannot be removed" | **But fig 57 prints this exact hint in the UI**, so it is figure-supported. |

The rest of the 99 (items 76–99 in the helper's log) were confirmations of the same pages: card settings names, All views More menu, lead-owner sync, team views (Pro+), Revenue and Intelligence tabs (Pro+) and segment naming. No contradictions.

## 5. Gaps, ranked by importance for building a leads/contacts module

| Rank | Gap | Vendor evidence | Why it matters |
|---|---|---|---|
| 1 | **Current HubSpot sales workspace / Leads tab** (updated workspace, CRM index pages, "Start all" gone) | https://knowledge.hubspot.com/sales-workspace/manage-sales-activities-in-the-updated-sales-workspace (F); https://knowledge.hubspot.com/prospecting/review-sales-activity-in-the-sales-workspace (F) | The file's leads workspace describes a screen HubSpot retired as the default in April 2026. |
| 2 | **Qualify-to-deal handoff**: pipeline rules can require creating a deal when a lead reaches Qualified (Sales Hub Pro+). Also how the lead links to its one deal. | https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules (S) | This is HubSpot's "conversion" step, the counterpart of Salesforce Convert Lead. The file covers Salesforce conversion in depth but not HubSpot's. |
| 3 | **Lead routing / assignment**: HubSpot rotate record to owner (round robin, skip Away); Salesforce lead assignment rules and **queues** (fig 72 even shows "GeneralQueue" owners) | https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows (S); https://salesforce.com/products/guide/lead-gen/routing-assignment-rules/ (S) | Who gets a new lead is the first thing a multi-person firm needs. |
| 4 | **Lead capture**: HubSpot forms (including non-HubSpot forms) creating contacts; Salesforce Web-to-Lead and auto-response rules | https://knowledge.hubspot.com/forms/use-non-hubspot-forms (S); https://www.salesforce.com/products/guide/lead-gen/web-to-lead/ (S) | Most leads arrive this way; the file marks it unevidenced only. |
| 5 | **Activity composers on desktop**: e-mail compose and send with tracking, call from record (calling tool, recording consent), log-call/meeting form, task create form, meetings link. No desktop composer screenshot exists in the file. | https://knowledge.hubspot.com/records/manually-log-activities-on-records (F); https://knowledge.hubspot.com/one-to-one-email/send-and-reply-to-one-to-one-emails (S); https://knowledge.hubspot.com/calling/review-call-recordings-and-transcripts (S) | Logging touches is the daily core of a leads module. Field-level layout of the compose window is not evidenced. |
| 6 | **Tasks from the record and task queues** | https://knowledge.hubspot.com/tasks/create-tasks (S); https://knowledge.hubspot.com/tasks/use-task-queues (S) | Follow-up discipline on leads. |
| 7 | **Permissions and visibility**: record access (own/team/all), teams, field-level property permissions, View record access screen, Salesforce sharing and converted-lead visibility | https://knowledge.hubspot.com/properties/restrict-view-edit-access-for-properties (S); https://knowledge.hubspot.com/records/work-with-records (F) | Section 5 has one row. A builder needs the model. |
| 8 | **Delete, restore and privacy**: restore deleted records within 90 days; GDPR permanent delete (separate permission, blocks re-creation) | https://knowledge.hubspot.com/records/restore-deleted-records (F); https://knowledge.hubspot.com/privacy-and-consent/how-do-i-perform-a-gdpr-delete-in-hubspot (F) | Soft versus hard delete design. Relevant to India's DPDP Act. |
| 9 | **Lead scoring**: HubSpot lead scoring tool (fit/engagement, decay); Einstein Lead Scoring (fig 86 even shows an Einstein Scoring popover) | https://knowledge.hubspot.com/scoring/build-lead-scores (S) | Prioritising leads beyond a manual Hot/Warm label. |
| 10 | **Salesforce Map Lead Fields** (custom field mapping on conversion) and Lead Status "converted" flag | https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/meta_leadconvertsettings.htm (S) | Decides what carries over when a lead becomes a client or project. Section 7 point 10 relies on it. |
| 11 | **Property history screen**; association/activity auto-roll-up to the primary company | https://knowledge.hubspot.com/records/work-with-records (F); https://knowledge.hubspot.com/records/associate-records (F) | Audit trail; how activities appear on company records. |
| 12 | **Sequences enrolment** details (contacts only, bulk limits) | https://knowledge.hubspot.com/sequences/enroll-contacts-in-a-sequence (S) | Mentioned as a button only. |
| 13 | **Company auto-create/associate by e-mail domain** | https://knowledge.hubspot.com/object-settings/automatically-create-and-associate-companies-with-contacts (S) | Default behaviour on contact create; the file mentions it in one clause. |
| 14 | **Salesforce Campaign History / lead source attribution; Split View; Data Import Wizard; mass transfer** | Trailhead create-and-convert unit (F); https://trailhead.salesforce.com/content/learn/projects/import-and-export-with-data-management-tools/use-the-data-import-wizard (S) | Secondary list and data tools. |
| 15 | **Mobile**: card/QR scan screens, HubSpot Mobile Notetaker (visible in fig 67, not described), Salesforce offline (Briefcase) | https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app (F); https://trailhead.salesforce.com/content/learn/modules/offline-briefcase/build-a-briefcase (S) | Site and expo capture; poor-signal sites. |
| 16 | **Empty, error and loading states; undo toasts** | None captured (the file admits it) | Needed for build specs; needs a signed-in check. |

## 6. Leader-only description and India notes

- **Stays a leader description: mostly yes.** Sections 1–6 describe HubSpot and Salesforce, not ArchCRM. Two small leaks:
  - Section 8.1 records a build decision ("Match HubSpot's classic three-column record … decided 20 Dec 2026").
  - The §3.9 heading says "not the build target".
  - These are ArchCRM decisions. Move them to the module spec, or mark them clearly as "project decision, not leader fact".
- **India notes are kept separate: yes.** Section 7 is fenced and says nothing in it is leader behaviour. Problems inside it:
  - Point 1 overstates that both leaders dedupe on e-mail (see section 3 above).
  - Point 3 maps to the "Recent Activity / Not in Sequence" presets, which are outdated (old workspace).
  - Point 10 relies on Salesforce field mapping at conversion, which the file never describes (gap 10).
- **Unevidenced list (6.17) is partly stale.** U-21 (row Preview), U-22 (association filter), U-23 (cell selection) and U-25 (timeline entry actions) are confirmed in KB text. They can move to "text-verified, no screenshot".

## 7. Fixes required before building

1. **Rewrite §3.11 and LDC-144…152 for HubSpot's updated sales workspace** (default for all accounts since 27 Apr 2026). Keep the old Prospects-tab material only as "legacy". Update S29 and section 7 point 3.
2. **Label every Salesforce Opportunity screenshot as such** (figs 73, 74, 85–89, 96, 97; and fig 90's non-lead picklist). Move Kanban items LDC-193…195 out of "lead record". If possible, capture a Leads Kanban grouped by Lead Status.
3. **Fix the two Wrong items:**
   - LDC-042: the nested table has no own pagination. Drop or re-evidence it.
   - LDC-128: only system entries show a type icon. Reword.
   Also fix the §3.11 "one segment per stage" prose.
4. **Re-evidence or downgrade the 5 Not-supported items** (LDC-021, 052, 078, 091, 160). Either cite KB text explicitly as the only evidence or capture the screen (key icon in import mapping, board multi-select, naming a new view).
5. **Add HubSpot's qualify-to-deal behaviour** (pipeline rules requiring a deal on Qualified; one deal per lead; disqualification reason entry) next to the Salesforce Convert Lead section.
6. **Add lead routing and capture sections:** HubSpot rotate-owner, Salesforce assignment rules and queues, forms and Web-to-Lead with auto-response.
7. **Add desktop activity composer and task-create evidence** (log call, log meeting, send e-mail, create task forms with their fields). The current evidence is phone-only (figs 68, 69).
8. **Add conditions the file drops:**
   - Import dedupe: beta, single file, create-and-update only.
   - 10% rule warning also needs an average group size over 3.
   - 14-day undo only if the records were unedited.
   - 250 merges are combined across both records.
   - Lead progressions can't be modified and cover the default pipeline only.
   - Record layouts have at most 5 tabs.
   - Deleted views are restorable for 90 days.
   - Export "all associations" is CSV only.
   Correct "removing or changing" to removing the primary contact association.
9. **Mark figure-only limits as such:** the 50-view cap, mobile 5 views, Cold/Warm/Hot defaults, Intelligence View bulk buttons, mobile lead overview buttons. Find a source for, or delete, the "property list card up to 24 properties" claim.
10. **Add a permissions, delete and restore section** (record visibility, field-level permissions, 90-day restore, GDPR delete). Fix section 7 point 1's dedupe premise. Move the section 8.1 build decision out of the leader file.

---

## Re-check, 20 December 2026 (revised file: 256 items, 130 screenshots)

**What I checked:**
- Read the revised sections 1, 2, 3.11 and 3.13–3.22, plus 4, 5, 6, 7, 7A and 8.
- Opened all 33 new screenshots (figs 98–130) and judged every item that cites them.
- Re-judged the items that were reworded or renumbered.
- Fetched three vendor pages to check new claims: preview-a-record, the updated sales workspace article, and the pipeline rules article.

I edited only this review file.

### New verdict: **ready to build from, after one small correction**

There are no Not-supported or Wrong items left in the checklist. All 10 earlier fixes are done or done as far as public sources allow. Before building, change the "Analytics" tab name (new error 1 below). The other remaining points are minor or need a signed-in check; they do not block the build.

### Status of the 10 fixes

| # | Fix | Status | Notes |
|---|---|---|---|
| 1 | Rewrite the sales workspace (§3.11, LDC-144…152) | **Fixed** | The current workspace comes first: Summary Tasks card, Feed, Leads tab as an index table, preview-only leads, no "View as". The old workspace is labelled legacy (old items moved to LDC-152 and LDC-217…221). S29 and S38 are updated and section 7 point 3 is rewritten. The Leads tab itself still has no screenshot; the file says so (U-28). One new error: see new error 1. |
| 2 | Label the Salesforce Opportunity screenshots | **Fixed** | Figs 73, 74, 85–89, 96 and 97 are captioned "Opportunity screen, not Leads". Fig 90 is captioned "Not a lead picklist". Kanban items now sit in a new §6.16 headed "Opportunity examples". |
| 3 | The two Wrong items and the progress-bar prose | **Fixed** | LDC-042 is reworded (nested headers and "+"; fig 14 shows this). LDC-128 is reworded (system entries only). §3.11 now says four segments for five stages. |
| 4 | The five Not-supported items | **Fixed** | LDC-021, 052, 078 and 091 are retired to text-verified items T-03…T-06. LDC-160 is reworded to what fig 44 shows. |
| 5 | HubSpot qualify-to-deal handoff | **Fixed** | §3.16 covers pipeline rules with figs 103–105: rule list, bypass note, editing access, blocked-stage message. The "Require a deal to be created" rule is confirmed in KB text. The disqualify-reason screen is still not captured (U-26); a signed-in check is needed. |
| 6 | Lead routing and capture | **Fixed** | HubSpot rotate-owner has screenshots (figs 106, 107). HubSpot forms and the non-HubSpot forms settings have screenshots (figs 108, 109). Salesforce assignment rules, queues, Web-to-Lead and auto-response are covered from text only (T-09…T-12), and the file says so. |
| 7 | Desktop composers | **Partly** | E-mail, task and call composers are now evidenced (figs 110–116). The desktop Log call and Log meeting dialogs are still missing (U-27); the file says so. |
| 8 | Conditions the file dropped | **Fixed** | All are now in the file: import dedupe beta conditions, 10% rule plus group size over 3, 14-day undo only if unedited, 250 merges combined, progressions not modifiable and default pipeline only, 5 record tabs, 90-day view restore, "all associations" export CSV-only, and primary *contact* removal. A tier table was added (§3.22). |
| 9 | Mark figure-only limits | **Fixed** | Marked as figure-only: 50-view cap, mobile 5 views, Cold/Warm/Hot, Intelligence View bulk buttons, mobile lead-overview buttons. The 24-property limit is marked unverified. |
| 10 | Permissions, delete and restore; section 7 point 1; move the build decision | **Fixed** | §3.20 has screenshots (figs 117–120): delete dialog, restore page, property access, hidden-value icon. HubSpot record-level access settings are still unevidenced (U-31). Section 7 point 1 is corrected. The build decision moved to a new section 7A. |

### Marks for the revised checklist (256 items)

| Mark | Count |
|---|---|
| Supported | 199 |
| Partly supported | 57 |
| Not supported | 0 |
| Wrong | 0 |

All 44 new items (LDC-217…260) are Supported by their screenshots. Most of the Partly marks are the same items as before: the screenshot shows the control and the behaviour is in help text, which the file states. Three items became Partly in the rewrite:

| Item | Mark | Reason |
|---|---|---|
| LDC-145 | Partly | Fig 98 shows the buttons and tiles. "Clicking a count starts working through only those tasks" is from text (S38). |
| LDC-148 | Partly | Uses the shared index screenshots, not a Leads-tab screenshot. The file says so (U-28). |
| LDC-149 | Partly | "No full lead record page" is from text. I confirmed it on preview-a-record: the leads object "supports preview only, so View record is not available." |

Re-marked from earlier: LDC-067, 161 and 195 are now Supported because the reworded items claim only what the images show.

### New problems found

1. **Wrong tab name (fix before building).** §3.11 and the S38 row in §1 list the current workspace tabs as "Summary, Companies, Leads, Deals, Tasks, Schedule, and Analytics". The fetched KB article lists Summary, Companies, Leads, Deals, Tasks, Schedule and an **optional Dashboard** tab. Feed and Insights are tabs in the right panel. There is no "Analytics" tab. Source: https://knowledge.hubspot.com/sales-workspace/manage-sales-activities-in-the-updated-sales-workspace
2. **Minor: closed-stage exception.** §3.16 says skipping "is still allowed into a closed stage (for leads, Qualified or Disqualified)". The KB, read through WebFetch's summary, names the lead closed stages as Qualified or *Unqualified*. HubSpot's own stage naming differs between pages. Keep the claim, but quote the KB wording. Source: https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules
3. **Minor: "Restore" on property history rows.** §3.21 says property-history rows offer "Restore". Fig 122 shows only the panel's intro text ("You can restore property values"); no row-level Restore control is visible. Mark it text-only, or note it as hover-only.
4. **Note: object in fig 103.** Fig 103 shows pipeline rules on the Projects object. It is labelled as such, which is acceptable. No screenshot shows the lead-specific "Require a deal to be created" row, so that rule stays text-verified (T-08). The file already handles it that way.

### Remaining fixes

1. Replace "Analytics" with "Dashboard (optional)" in §3.11 and the S38 row. Mention the right-panel Feed and Insights tabs there too.
2. Quote the KB wording for the closed-stage skip exception in §3.16.
3. Mark the property-history row "Restore" as text-only in §3.21.
4. Optional, needs a signed-in check: the current workspace Leads tab (U-28), the disqualify-reason and create-deal prompt screens (U-26), the desktop Log call and Log meeting dialogs (U-27), a Salesforce Leads Kanban (U-29), and HubSpot record-level access settings (U-31). These are already listed as unevidenced and do not block building.
