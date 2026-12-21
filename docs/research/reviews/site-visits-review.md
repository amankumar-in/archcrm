# Independent review: `docs/research/site-visits.md`

**Reviewed:** 20 December 2026. **Reviewer:** an independent agent. I did not sign in to any site, submit any form or edit the reviewed file.

**Method**
- **Screenshots.** Helper agents opened every image cited by the 175 checklist items (`img/site-visits-01…118.png`). Each item was judged against its own cited image or images. The work was split into three ranges: SIT-001–054, 055–123 and 124–175.
- **Vendor claims.** I checked 53 factual claims myself against vendor help centres, feature pages and 2025–2026 release coverage, using WebFetch and WebSearch.
- **Houzz help.** Houzz Pro help pages on `pro.houzz.com/pro-help/r/...` loaded fine through WebFetch, so the Houzz claims below are checked against the live help text.

---

## 1. Verdict

**Usable with corrections. Not ready to build from until the fixes in section 7 are made.**

**What holds up**
- **The screenshot evidence is real and almost all honest.** 139 of the 175 items (79%) are fully shown by their cited image. Only 3 items are Not supported or Wrong.
- **The help-text detail is very accurate.** Of the 53 claims I checked, 49 match the vendor docs word for word or nearly so. These include labels, limits, defaults, role lists, statistic definitions, toolbar tools, save flows and device requirements.
- **The India notes are fenced off.** They sit in section 9 and are worded as adaptations, not as leader behaviour.

**What is wrong or weak**
1. **Old UI is presented as current.** Many checklist items cite old captures but are written in the present tense. Section 3 flags some of them as old; the checklist items do not.
   - Houzz: daily-log frames from 2020 (blue UI), 3D-scan and home frames from a 2022 webinar, and the old blue-brand app for the non-LiDAR flow.
   - CompanyCam: 2021 project-page, camera and upload-banner frames.
   - magicplan: an older home layout with four bottom tabs, an older "Add a room" sheet, and an older diagonal-measurement editor.
2. **Captions name the wrong screen in several places.** Fig 8 is the cross-project Schedule Overview, not a project schedule. Fig 18 has the 3D tab selected but is called "2D". Fig 25 is "Add Dimension", not a measurement edit. Fig 88 is probably the date view scrolled down, not "by floor". Fig 95 is page 2/38 of the report, not its cover (the cover is fig 101).
3. **One fact about magicplan is wrong.** Units are workspace-wide, set in My Account → App Preferences → Units (help: change-units). The file treats them as per-project or per-plan (section 7 table and the section 9 India note: "per-project unit").
4. **Behaviours that matter for a site visit are missing.** The biggest is Houzz Pro's location-aware **Time Clock**, which prompts at about 150 m from the project and shows "Near You" projects. That is the leader's own site check-in. Others: CompanyCam's Offline Mode limits and Retry All, CompanyCam PDF Reports, and Houzz's 2026 daily-log changes (translation, two-way video).

## 2. Counts per mark

| Mark | SIT-001–054 | SIT-055–123 | SIT-124–175 | Total |
|---|---|---|---|---|
| Supported | 37 | 61 | 41 | **139** |
| Partly supported | 16 | 7 | 10 | **33** |
| Not supported | 0 | 0 | 1 | **1** |
| Wrong | 1 | 1 | 0 | **2** |
| **Total** | 54 | 69 | 52 | **175** |

"Partly supported" mostly means the control is visible but the behaviour (autosave, auto-fill, persistence, what a toggle does) is known only from help text. Those are not errors, but a tester cannot confirm them from the image.

## 3. Every item that is not Supported

| Item | Mark | Reason |
|---|---|---|
| SIT-010 | **Wrong** | Fig 01: the bell has no badge. The red "2" is on the envelope (inbox) icon next to it. |
| SIT-073 | **Wrong** | Fig 44 shows file-type tags **ESX, FML, ESX**. PDF, PNG and SVG, as the item claims, do not appear. Tags on thumbnails are real; the listed types are not. |
| SIT-147 | **Not supported** | Fig 95 is report page "2/38" (water-damage form answers). There is no cover, map, "Submitted by" or "Created on". The cover is in fig 101; cite that instead. |
| SIT-001 | Partly | Fig 07 is an App Store marketing composite: an "Add Meeting to Calendar" chip pasted over a thread. "Without leaving the thread" is not shown. |
| SIT-011 | Partly | Fig 03 (2022): the Create block is part of the home screen, not a sheet opened by "+ Create". |
| SIT-019 | Partly | Fig 14 is a still image, so "animated" cannot be seen. "Non-LiDAR device" comes from text only. |
| SIT-021 | Partly | Fig 16: Door/Window/Next are visible, but only two points are placed, so the trigger "once corners enclose the room" is not shown. (The help text confirms the behaviour.) |
| SIT-025 | Partly | Fig 20 is the top-level "3D Floor Plans" list, not a per-project list. Rows show the *updated* date, not the created date. 2022 frame. |
| SIT-028 | Partly | Fig 22: the fill belongs to an Uncategorized item's own swatch, not a group colour. Figs 24/25 would support the claim better. |
| SIT-033 | Partly | Fig 25 is an "Add Dimension" dialog (height/depth/pitch plus multiplier) on an existing area, with empty inputs. It is not an edit of the measurement, and recalculation is not shown. |
| SIT-035 | Partly | Fig 26's estimate ("Door 6") is not linked to the fig 22 takeoff ("door 4"). The conversion is claimed in text only. |
| SIT-037 | Partly | The "AutoMate" toggle is visible. That it is AI auto-detect comes from text. AutoMate is Houzz's AI brand name (help uses "Refine with AutoMate AI"); the toolbar help calls the setting "AI Suggestions". |
| SIT-042 | Partly | Fig 31: the address is the first line of the log *body* (template text), not a header. The current editor header (fig 29) has no address. |
| SIT-045 | Partly | "Last Saved Today at 11:37 am" is visible. Autosave is inferred; the help article does not mention autosave. |
| SIT-048 | Partly | The "Customise" button is visible. What it toggles is not shown. |
| SIT-049 | Partly | "Location: Berkshire, SE22 8DF" plus a pencil is visible. Auto-fill from the site is text only (and the postcode/county mismatch suggests manual entry). |
| SIT-051 | Partly | The caret on the breadcrumb is visible. Switching to another log is not shown. |
| SIT-053 | Partly | Fig 35 is a tight crop of Daily Log cards. Nothing shows it is the *client* dashboard. |
| SIT-054 | Partly | Figs 34/35 have no client-portal chrome. The "Room Plans" thumbnails are photos or renders, not measured plans. |
| SIT-057 | Partly | No cited image shows all four tabs: fig 36 hides "Archived" and fig 37 lacks "Assigned to me". Fig 39 (not cited) shows all four. |
| SIT-059 | Partly | The Search field is visible. "Searches all projects" is from text (help confirms it). |
| SIT-062 | Partly | Fig 37: stars are visible, but the **All** tab is selected. The Favorites tab content is not shown. |
| SIT-068 | Partly | The address card with map is visible. Opening it for editing is not shown. |
| SIT-090 | Partly | Fig 63 shows Merge Rooms and move arrows. Nothing marks "Edit Layout" mode. |
| SIT-108 | Partly | Fig 69 shows the Split Room button. The split result is not shown. |
| SIT-118 | Partly | The "Apply measures to…" link is visible. What it does is text only. |
| SIT-137 | Partly | Fig 88 has only a "Ground Floor" header and no per-room headers. The clock and header match fig 87, so this is probably the date view scrolled down. Fig 89 does show Group By → Floors. |
| SIT-145 | Partly | Fig 93's Verisk/Report/Sketch buttons are not marked as company-specific custom buttons, and Verisk is an integration. |
| SIT-148 | Partly | 3D model files are per floor, but Statistics is one CSV/PDF per project, not per floor. |
| SIT-149 | Partly | Both permission rows are visible, but only "Can comment" shows. "Can view" and "No access" are not shown. |
| SIT-154 | Partly | Fig 100 is an empty Files section ("Scan or upload documents"). Generated files are not shown; fig 97 would show them. |
| SIT-159 | Partly | The pin, address and Confirm are visible. Centring on GPS and dragging the pin are text only. |
| SIT-160 | Partly | 2021 UI ("Jun 3, 2021", "Collaborators NEW"). The current project page (fig 107) has no Photos/Docs tabs. |
| SIT-166 | Partly | The tag chip is visible. Persistence across the session is text only. 2021 camera UI. |
| SIT-173 | Partly | "Download All Photos" is visible. "Without login" is inferred (help confirms no account is needed). |
| SIT-175 | Partly | The banner "2 items waiting to upload" is visible. The offline cause is text only. 2021 UI. |

### Mislabelled or outdated screenshots

| Image | Problem |
|---|---|
| 07-hz-ipad-add-meeting | A marketing composite, not a real screen. |
| 08-hz-schedule-calendar-desktop | The cross-project **Schedule Overview** (`/manage/projects/schedulingOverview`), not a project schedule. |
| 18-hz-scan-result-2d | The **3D** tab is selected. |
| 21-hz-phone-room-scan-marketing | A marketing render. |
| 25-hz-takeoff-add-dimension | The dialog title is "Add Dimension"; the caption calls it an edit dialog. |
| 30-hz-dl-weather-cards | A duplicate of fig 29, with the Search panel covering it. |
| 34/35-hz-client-dashboard | Crops with no client-portal context. |
| 05, 14–19 (Houzz) | Old blue-brand app. |
| 03, 10–13, 20 (Houzz) | 2022 webinar frames. |
| 06, 27, 28, 31–33 (Houzz) | 2020 UI. The checklist does not say so. |
| 37, 38 (magicplan) | Older home with four bottom tabs (My Projects/Community/Academy/My Account). Fig 37 is named "favorites-tab" but All is selected. |
| 42 (magicplan) | A different project and build from 41 ("Delete This Project…"), not a close-up of it. |
| 52 (magicplan) | Older "Add a room" sheet (Auto-Scan BETA, Define corners) with the presenter's overlay. SIT-083's "Import and draw" rests on it. |
| 71 (magicplan) | Clearly older editor UI ("‹ Dashboard", "Project 1"). |
| 88 (magicplan) | Probably the date view, not "by floor". |
| 95 (magicplan) | Report page 2/38, not the cover. |
| 92 (magicplan) | Older "Custom Attributes" builder (2024). The caption already says so. |
| 106, 110, 118 (CompanyCam) | 2021 UI with no "older" note. |
| 60, 78 | Marketing composites (acceptable, but should be labelled). |

No image from the wrong product was found.

## 4. Verified claims sample (53 checked: 49 correct, 2 wrong, 2 imprecise)

| # | Claim in file | Result | Source |
|---|---|---|---|
| 1 | Houzz calendars: iCloud, Google, Office 365, Exchange, Outlook | Correct | https://pro.houzz.com/pro-help/r/how-to-offer-various-meeting-types-on-your-houzz-profile |
| 2 | Calendar access via Cronofy | Correct | same |
| 3 | Meeting type fields (name, format, length, description, availability) | Correct | same |
| 4 | Length 15 min to 4 h | Correct | same |
| 5 | Defaults 30-min phone / 60-min video / 60-min on-site | Correct | same |
| 6 | Booking link creates a lead at "Meeting Scheduled" | Correct | same |
| 7 | Meeting icon on a lead needs an email | Correct | https://pro.houzz.com/pro-help/r/how-to-schedule-meetings-with-clients-and-leads |
| 8 | Scheduling moves the lead to Meeting Scheduled | Correct | same |
| 9 | Reschedule/cancel via Edit; the lead can also reschedule | Correct | same |
| 10 | Project right rail `Create Meeting`; Schedule vs Copy Link | Correct | same |
| 11 | Meeting form includes project address and notes | Correct | same |
| 12 | LiDAR: iPhone 12 Pro+, iPad Pro 4th gen+, iOS 16+ | Correct | https://pro.houzz.com/pro-help/r/how-to-scan-a-room-using-lidar-technology |
| 13 | Scan buttons: camera, Next, Next Room, I'm Done | Correct | same |
| 14 | Save: furniture Yes/No, name, link to lead/project, Save | Correct | same |
| 15 | View Floor Plan / Create Estimate from 3D Scan; project types Full Remodel, Painting, Flooring, Interior Design, Furnishings; Group by Room | Correct | same |
| 16 | Mobile cannot edit plans (desktop needed) | Correct | same |
| 17 | Non-LiDAR: + Add corners, Door/Window, Next Room, Finish → Yes | Correct | https://pro.houzz.com/pro-help/r/using-the-3d-floor-plan-measurement-tool-on-houzz-pro |
| 18 | Door/Window menu appears once corners enclose the room | Correct | same |
| 19 | Daily log sections: Overview, weather, schedule, time entries, to-do, Follow-Up Tasks | Correct | https://pro.houzz.com/pro-help/r/creating-and-sharing-daily-logs |
| 20 | Actions: Duplicate and Edit, Publish to Client Dashboard, Delete; Preview | Correct | same |
| 21 | AI: Write for Me → Generate → Insert; Refine options; Suggest Tasks → Create Tasks; thumbs | Correct | same |
| 22 | Share modal: Client Access, Subcontractor Access per sub | Correct | same |
| 23 | All-logs search plus Projects / Date Created filters | Correct | same |
| 24 | Daily log autosaves | **Not in docs** (inferred from "Last Saved" label) | same |
| 25 | Phone: Create from Scratch / Camera Walkthrough with AI; Refine → Insert/Replace | Correct | https://pro.houzz.com/pro-help/r/how-to-use-daily-logs-from-your-mobile-device |
| 26 | Phone list: filter by project; sort by log date / last updated / first updated | Correct | same |
| 27 | Takeoffs accept PDF only; Page Settings scale | Correct | https://pro.houzz.com/pro-help/r/how-to-use-takeoffs-on-houzz-pro |
| 28 | Deleting a takeoff is permanent | Correct | same |
| 29 | Toolbar: Page Settings, Move, Pan (hold Space), Textbox/Draw/Arrow/Revision Cloud, Area + Deduct, Length, Count, Search (AI), Settings, Undo | Correct | https://pro.houzz.com/pro-help/r/how-to-use-the-takeoffs-toolbar |
| 30 | Length separation types; AI count Search | Correct | same |
| 31 | 3D planner: four creation methods; templates Kitchen…Electrical/Lighting | Correct (help text itself says "six" but lists eight) | https://pro.houzz.com/pro-help/r/how-can-i-create-a-3d-floor-plan |
| 32 | Upload 2D plan → AI or Manual; Trace Mode, Rescale, Reupload, Discard Results | Correct | same |
| 33 | View modes Floor Plan / Dollhouse / Walkthrough | Correct | same |
| 34 | Typed wall length applies to the centreline; end-direction arrows | Correct | https://pro.houzz.com/pro-help/r/how-to-create-accurate-wall-lengths-angles-and-connections |
| 35 | New walls solid black, Existing grey; scans and imports default to Existing; load-bearing has no default | Correct | same |
| 36 | Units Feet, Inches, Meters, Centimeters, Millimeters; Esc stops wall drawing | Correct | same |
| 37 | Files & Photos: nested folders, star, per-file permissions, client-visible comments, voice notes, trash restore | Correct | https://pro.houzz.com/for-pros/feature-file-management |
| 38 | magicplan statistic definitions (three ground-surface figures, walls with/without openings, ceiling/ground perimeter, living areas, volume) | Correct | https://help.magicplan.app/what-do-the-statistics-mean-in-magicplan |
| 39 | Home tabs All / Assigned to me / Favorites / Archived; search covers all projects | Correct | https://help.magicplan.app/the-magicplan-menu-structure |
| 40 | Read-only project with `Request access` banner | Correct | same |
| 41 | Delete replaced by Archive in the 2024 redesign (v2024.24.0+) | Correct | https://help.magicplan.app/the-new-magicplan |
| 42 | "Share Project" → `Get Shareable Link`; exports from the toolbar export icon | Correct | same |
| 43 | Auto-Scan: Confirm Scan / Discard & Rescan; Include Objects; Session Replay | Correct | https://help.magicplan.app/auto-scan-your-floor-plan |
| 44 | Roles Limited/Standard/Manager/Admin/Owner with the stated rights; Standard can request access | Correct | https://help.magicplan.app/roles-and-permissions-in-workspaces-and-teams |
| 45 | Android: no Auto-Scan/Manual-Scan; Square Room, Draw Room, Import & Draw | Correct | https://help.magicplan.app/creating-floor-plans-in-magicplan-on-your-android-device |
| 46 | Video max 5 minutes | Correct | https://help.magicplan.app/how-to-add-video-documentation-in-magicplan |
| 47 | Camera torch, timestamp overlay; markup incl. pixelate/redact; captions | Correct | https://help.magicplan.app/magicplans-enhanced-photo-features |
| 48 | Units Metric/Feet/Inches with fraction precision… **per project** (section 7, section 9) | **Wrong**: units apply to every project in the Workspace; set in My Account → App Preferences → Units | https://help.magicplan.app/change-units |
| 49 | "magicplan offers metric metres, not mm" (section 9) | **Unverified / likely overstated**: help says only "Metric" | same |
| 50 | CompanyCam flash cycle Off / Auto / On / Flashlight | Correct | https://help.companycam.com/en/articles/12383831-taking-photos-in-the-mobile-app |
| 51 | CompanyCam Create Project: Confirm when on site; Place a Pin / GeoFence | Correct | https://help.companycam.com/en/articles/6828373-creating-a-new-project |
| 52 | Gallery and Timeline open with no account; both show "Download All Photos" | **Imprecise**: Timeline photos download one at a time; only Gallery downloads all | https://help.companycam.com/en/articles/16879590-galleries-and-timelines-explained |
| 53 | Before/After: Take After Photo with overlay; template; Save | Correct (help names the overlay modes "blurry image / outline"; the file's Hidden/Image/Outline comes from the screenshot) | https://help.companycam.com/en/articles/6828372-creating-a-before-after-photo |

**Other observations**
- **Internal contradiction.** Section 10 item 10 says only Houzz *takeoffs* document keyboard shortcuts. Section 3.8 and the wall-length help both document Esc in the 3D planner. Fix item 10.
- **Fetch notes.** Section 2.1 says Houzz help returns HTTP 429 to headless browsers. The `pro.houzz.com/pro-help/r/...` pages did fetch as text for this review, consistent with the file's "Text" sources.

## 5. Gaps (ranked by importance for a site-visit module)

1. **Houzz Pro Time Clock with geolocation.** This is the leader's own site check-in. The app prompts the user to clock in or out when within about 150 m of a project location (location set to "Always"). "Near You" projects appear at the top of the list, and there is a Clock In/Clock Out stopwatch on the home Time Clocks section. Section 9 invents GPS check-in as an India note without citing this leader pattern. https://pro.houzz.com/pro-help/r/geo-location-for-time-tracking-on-mobile, https://pro.houzz.com/pro-help/r/how-to-track-time-with-the-stopwatch-on-the-mobile
2. **CompanyCam Offline Mode rules.** Offline Mode is mobile only. Up to 60 recent, starred or assigned projects are cached. The banner reads "(#) items waiting to upload – waiting for connection". The upload queue has **Retry All**. Users are warned not to delete the app while photos are queued. The file shows only the banner, from a 2021 frame. https://help.companycam.com/en/articles/6828443-access-offline-mode, https://help.companycam.com/en/articles/6828388-photos-are-not-uploading-on-the-mobile-app
3. **Houzz Pro 2026 daily-log changes.** Two-way video walkthrough (jobsite plus speaker, auto-transcribed) and built-in translation across 10 languages in Daily Logs and Messages (June 2026). The file mentions two-way video only as unverified App Store text and omits translation entirely. https://www.constructiondive.com/press-release/20260616-houzz-pro-simplifies-project-documentation-and-communication-with-new-ai-po/
4. **Houzz Pro 3D Floor Plan May 2026 additions.** Elevations generated from plans, in-plan annotations, AI custom finishes, multi-floor support. Line 264 lists "multiple floors; elevations" in passing, with no screens or controls. https://www.constructionowners.com/press-release/houzz-pro-brings-greater-clarity-and-collaboration-to-residential-projects-with-new-visualization-tools
5. **CompanyCam PDF Reports.** The report builder covers title, page layout, cover photo/logo toggles, photo details, saved report templates and Generate PDF. Shared report links expire after 30 days. This is the main way a site visit becomes a client document in CompanyCam, and the file covers only Gallery/Timeline. https://intercom.help/companycamapp/en/articles/7048115-create-a-report
6. **magicplan units scope.** Units are workspace-wide and changed in App Preferences or from the measurement popup. They cannot be changed in the Cloud, and existing plans may need an edit to pick up the change. https://help.magicplan.app/change-units
7. **magicplan living-area standards.** Living-area statistics follow ANSI Z765 or DIN 277. The editor's "Total Area" uses Ground Surface with All Walls, not living-area settings. This matters for the India carpet-area mapping. https://help.magicplan.app/what-do-the-statistics-mean-in-magicplan
8. **magicplan Auto-Scan wall colours.** Walls show green (scanned) or orange (not scanned) before Confirm Scan. There is a "Remember my choices" toggle in Include Objects, and a `Generate Floor Plan` step. https://help.magicplan.app/auto-scan-your-floor-plan
9. **magicplan photo-report QR code** linking the PDF to the web gallery, and 360 photos that are interactive in PDFs. https://help.magicplan.app/magicplans-enhanced-photo-features
10. **CompanyCam user permission roles** (what Restricted, Standard, Manager and Admin can do with photos, tags and projects). Only Admins and Managers manage tags. https://help.companycam.com/en/articles/14010242-user-permission-roles-explained, https://help.companycam.com/en/articles/6971244-organizing-photos-using-tags
11. **Current Houzz Daily Logs list page and desktop 3D planner screens.** The file itself admits it never captured them (section 10 items 3–4). They are still needed before building those screens.

## 6. Leader description versus ArchCRM, and the India notes

- **Separation is mostly kept.** Sections 3–7 describe the leaders. Section 9 is explicitly "adaptations… not descriptions of any leader", and each note names the leader behaviour it changes.
- **Small leaks.** Section 10 items 8 and 10 state ArchCRM decisions ("treat dark mode as ArchCRM's own requirement", "Desktop shortcuts in ArchCRM will be our own"). Move them to a build-decisions note. The checklist intro frames items as tests of "the running ArchCRM module". That is acceptable for a test checklist, but the items should not be read as leader facts where they are Partly supported.
- **Section 9 contains build decisions, not just India facts.** Examples: "must work fully offline", default meeting types, a WhatsApp-first invite, visit outcomes, GPS check-in. That is fine because it is fenced, but label the subsection "India adaptations and proposed decisions".
- **Premises in section 9 to correct:**
  - "per-project unit" is wrong (magicplan is workspace-wide).
  - "magicplan offers metric metres, not mm" is unverified.
  - GPS check-in should cite Houzz Time Clock as the leader pattern.
  - The RERA carpet-area wording matches RERA Act s.2(k) as I know it. The file correctly flags it as unverified; cite the Act text.

## 7. Fixes required before building

1. **SIT-010:** move the badge claim to the envelope/inbox icon (or cite fig 03 and mark it 2022 UI).
2. **SIT-073:** change the file types to what fig 44 shows (ESX, FML) or find evidence for PDF/PNG/SVG.
3. **SIT-147:** cite fig 101 for the report cover. Fix the fig 95 caption and line 854 ("page 2/38 of form answers").
4. **Fix the captions:**
   - fig 8: Schedule Overview, all projects;
   - fig 18: 3D tab;
   - fig 25: Add Dimension;
   - fig 37: All tab, older layout;
   - fig 42: separate build;
   - fig 88: probably date view.
   Then re-mark SIT-003, 033, 057, 062 and 137 against the right images (use fig 39 for SIT-057).
5. **Add an "older UI (year)" note to every checklist item citing old captures.** That covers Houzz figs 03, 05, 06, 10–20, 27, 28, 31–33; CompanyCam figs 106, 110, 118; and magicplan figs 37, 38, 52 and 71. Replace these with current captures where possible: the Houzz Daily Logs list, the CompanyCam project page and upload queue, and the magicplan "Add Room" sheet.
6. **Correct magicplan units** to workspace-wide (section 7 table, section 9 premise). Remove or verify "metres, not mm".
7. **Add the Houzz Time Clock geolocation** as the leader pattern for visit check-in (walkthrough plus a U-item). Re-base the section 9 GPS check-in note on it.
8. **Add CompanyCam Offline Mode details** (60 cached projects, mobile only, Retry All, the do-not-delete warning) and the PDF Reports builder (30-day link expiry).
9. **Add the 2026 Houzz changes:** daily-log translation and two-way video, and the 3D plan elevations, annotations and multi-floor support. State which screens in the file predate them.
10. **Tighten the remaining items:**
    - SIT-035: prove or drop the takeoff → estimate link from screenshots.
    - SIT-045: mark autosave as inferred.
    - SIT-148: Statistics are per project, not per floor.
    - Gallery vs Timeline download: only Gallery downloads all.
    - Fix section 10 item 10 (Houzz planner Esc).
    - Move the ArchCRM decisions out of section 10.

---

## Re-check (21 December 2026)

This is a single pass over the revised file: 185 items and 128 screenshots, with image numbers shifted. I did no new web research. I spot-checked these images: fig 33 (phone daily log 2026, dark), fig 35 (project overview 2026), fig 36 (dashboard preview), fig 45 (magicplan home, Archived tab), fig 102 (report cover) and fig 125 (CompanyCam Offline tab).

**Verdict: usable with corrections, now very close to ready.** All ten fixes are made except two small checklist items (SIT-053/054 and SIT-182 below). Building can start once they are corrected.

| # | Fix from the first review | Status | Notes |
|---|---|---|---|
| 1 | SIT-010 badge | Fixed | Now "inbox (envelope) icon with an unread badge". |
| 2 | SIT-073 file types | Fixed | Now says ESX and FML. |
| 3 | SIT-147 report cover | Fixed | Now cites fig 102, which shows Unit #583, SUBMITTED BY, CREATED ON, LOCATION and a Google map. The fig 101 text now says page 2 of 38. |
| 4 | Wrong captions | Fixed | Fig 8 is now Schedule Overview, fig 18 now names the 3D tab, and fig 25 is now Add Dimension. The All Photos capture (now fig 95) is now "probably the date view". SIT-003 and SIT-033 are reworded. SIT-057 now cites the Archived image (all four tabs visible). SIT-062 has a caveat. SIT-137 now cites only the View Options image. |
| 5 | "Older UI" notes | Fixed | 96 "older UI" notes added across captions and checklist items. |
| 6 | magicplan units are workspace-wide | Fixed | Section 4, the section 7 table and U-44 updated. The unverified "metres, not mm" claim is removed. |
| 7 | Houzz Time Clock | Fixed | New section 3.8 and SIT-176 to 178. These are 2021 stopwatch screens, marked as older. The 150 m prompt and the 10 km "Near You" badge are U-33 (help text, no screenshot). The section 9 check-in note now cites this leader pattern. |
| 8 | CompanyCam offline mode and reports | Fixed / Partly | Offline mode is fixed with screenshots: SIT-183 to 185 (Upload Status, Retry All menu, Offline tab, fig 125 checked). The upload-queue and offline-mode articles were added as sources. PDF Reports and 30-day link expiry are help text only (U-41/U-42). That is acceptable, and the file says so. |
| 9 | Houzz 2026 changes | Fixed | The June 2026 daily-log update and the May 2026 3D plan additions are in the walkthrough and U-35 to U-38. A new 2026 phone daily log is added (fig 33, SIT-179/180), along with the 2026 project overview (fig 35, SIT-181). Section 10 says which screens predate the update. |
| 10 | Smaller items | Fixed | SIT-035 and SIT-045 caveated. SIT-148 now says one Statistics file per project. Gallery vs Timeline download is corrected (U-43). Section 10 item 10 now includes the planner Esc. The ArchCRM decisions moved to a new section 10.1, and section 9 is renamed "India adaptations and proposed decisions". |

**Still to fix (minor)**
1. **SIT-053 and SIT-054** still cite the two "client dashboard" crops (figs 37/38) with no caveat that nothing in the images shows client-portal chrome. Either add the caveat, or replace them with a 2026 client-dashboard preview from the same video as fig 36.
2. **SIT-182** says "A dashboard preview". Fig 36 is the **subcontractor** dashboard preview: the URL is `/cd/sub-project-preview/`, the dashboard is "Rose Plumbing", and there is a "Resend Invite" button. The caption already says this; the checklist item should too, so a tester does not assume it is the client view.

**Nothing new is wrong** in the images I spot-checked:
- fig 33 shows the 2026 log, dark appearance, Weather card, "Last modified … by" and "Use @ to mention…";
- fig 35 shows the Project Location map with Maps and Edit links, Client Details, Collaborators, and the Client Dashboard marked "Not Shared";
- fig 125 shows the Offline tab text and "+ New Project".
