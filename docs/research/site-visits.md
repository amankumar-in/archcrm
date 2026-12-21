# Site visits and measurements: leader research

**Prepared:** 20 December 2026. **Module slug:** `site-visits`. **ID prefix:** `SIT`. **Status:** research for build and independent review. Nothing here describes ArchCRM's own app.

**Leaders:**
- **Houzz Pro** for booking the site visit (on-site meeting type and calendar invite), phone room scan, 3D floor planner, takeoffs from drawings, daily/site logs with weather, and sharing to the client dashboard.
- **magicplan** for measuring the site and documenting it in place: projects → floors → rooms → walls/objects; LiDAR, camera and manual capture; dimensions in feet-inches-fractions or metric; areas, perimeters, wall heights; doors, windows, objects; photos and notes pinned to plan locations; forms; statistics; report, sketch, CAD and 3D exports; share links; phone and tablet layouts.
- **CompanyCam** as the secondary benchmark for photo capture (GPS-located sites, tags in the camera, annotation, before/after, galleries and live timelines, offline upload queue).

## 1. Scope

This file describes how the leading products handle a designer's or architect's **site visit**: booking it with the client, travelling to the site, measuring rooms (by scan, by tape/laser, or by tracing an existing drawing), recording doors, windows, ceiling heights and fixtures, taking photos and notes attached to the exact room or wall, filling a site checklist, writing a site log with weather, and turning the result into a plan, a quantity takeoff, an estimate, a PDF report or a link for the client. It walks through each leader screen region by region, lists every control with the label the product uses, and ends with a checklist of 185 testable behaviours, each tied to a screenshot of the leader's real screen. India-specific adaptations are kept separate in section 9.

## 2. Sources checked

All pages below were opened on 20 December 2026. "Text" means the page was read as text (WebFetch or a headless browser); "Frames" means screenshots were captured from it. Houzz Pro's help site returns HTTP 429 to headless browsers, so Houzz help pages were read as text only and Houzz screens come from Houzz's own YouTube videos and the App Store.

### 2.1 Houzz Pro

| Source | Type | What it confirmed |
|---|---|---|
| https://pro.houzz.com/pro-help/r/how-to-offer-various-meeting-types-on-your-houzz-profile | Text | Calendar connection (Cronofy; iCloud, Google, Office 365, Exchange, Outlook), video integrations, meeting type fields, default 30-min phone / 60-min video / 60-min on-site, booking link creates a lead at "Meeting Scheduled" |
| https://pro.houzz.com/pro-help/r/how-to-schedule-meetings-with-clients-and-leads | Text | Meeting icon on a lead (needs email), Schedule a Meeting vs Copy Link, fields incl. project address, notifications, lead stage change, project right-rail Create Meeting and Manage |
| https://pro.houzz.com/pro-help/r/creating-and-sharing-daily-logs | Text | Desktop daily log: Overview, weather, schedule, time entries, to-dos, Customize, Actions, Preview, AI Write for Me / Refine / Suggest Tasks, defaults, Share modal (client, subcontractor), comments, all-logs search and filters |
| https://pro.houzz.com/pro-help/r/how-to-use-daily-logs-from-your-mobile-device | Text | Phone daily log: Create from Scratch, Camera Walkthrough with AI, Refine, attachments, sections, Apply as Default, share, comment, list filter and sort |
| https://pro.houzz.com/pro-help/r/using-the-3d-floor-plan-measurement-tool-on-houzz-pro | Text | Non-LiDAR point-by-point room measurement: + Add corners, Door/Window, Next Room, Finish, edit and save, viewing a saved scan |
| https://pro.houzz.com/pro-help/r/how-to-scan-a-room-using-lidar-technology | Text | LiDAR requirements, Camera during scan, Next / Next Room / I'm Done, save furniture, Create Estimate from 3D Scan with AI options |
| https://pro.houzz.com/pro-help/r/how-can-i-create-a-3d-floor-plan | Text | Desktop planner entry points, four creation methods, upload 2D plan + scale, AI vs manual trace, editing tools, view modes |
| https://pro.houzz.com/pro-help/r/how-can-i-create-a-3d-floor-plan-on-mobile | Text | Mobile cannot edit plans; view settings (units, rulers, wall dimensions, grid); ruler tool |
| https://pro.houzz.com/pro-help/r/how-to-create-accurate-wall-lengths-angles-and-connections | Text | Draw Wall, typed lengths (centreline), end-direction arrows, New/Existing and load-bearing labels, units (ft, in, m, cm, mm) |
| https://pro.houzz.com/pro-help/r/how-to-adjust-3d-floor-plan-settings | Text | Gear settings: units, dimension text size, rotate, view checkboxes, Dollhouse cutaway; mobile subset |
| https://pro.houzz.com/pro-help/r/how-to-use-takeoffs-on-houzz-pro | Text | Takeoff entry points, PDF-only, Page Settings scale, Review & Estimate, Views, Columns, Create Estimate, delete is permanent |
| https://pro.houzz.com/pro-help/r/how-to-use-the-takeoffs-toolbar | Text | Every takeoff tool, length separation types, groups, counts, AI search, settings |
| https://pro.houzz.com/pro-help/f/3d-floor-planner and https://pro.houzz.com/pro-help | Text | Article index (30 planner articles; no help article named "site visit") |
| https://pro.houzz.com/for-pros/feature-file-management | Text | Files & Photos tab features (folders, permissions, comments, voice notes, trash) |
| https://pro.houzz.com/pro-help/r/adjusting-takeoff-measurements-in-the-measurements-drawer, …/how-to-share-and-collaborate-on-a-3d-floor-plan | Text (failed) | Body is rendered by script; no text returned. Not used. |
| https://apps.apple.com/us/app/houzz-pro/id1488002482 (iPhone and `?platform=ipad`) | Text + Frames | App description (AI daily logs, offline mode), 5 iPhone and 4 iPad screenshots: home Create New grid, room scan, schedule, Add Meeting to Calendar |
| YouTube x7V7cBBjV2M "Houzz Pro: Daily Logs" (72 s, 2020-era UI) | Frames 0:11, 0:18, 0:33, 0:40, 0:47, 0:54 | Daily log list with Draft/Sent, Create New → New Daily Log / Create from Template, editor toolbar, template headings, client portal, Settings → Calendar tile |
| YouTube e3gXUfA6h3g "Project Tracking - Schedule, Tasks, Daily logs - Houzz Pro Bootcamp" (58 min, 2024 UK) | Frames 30:00, 40:00, 43:20 | Schedule calendar; current daily log editor (autosave, date range, Customise, Attach Files, Weather by location with per-day cards) |
| YouTube T2rNuiQHbGA "Houzz Pro 3D Floor Plan - Scan the space" (5.5 min, 2022) | Frames 2:00, 2:30, 3:00, 3:30, 4:00, 4:30 | LiDAR calibration, live scan, "Building your walls", Measurement Preview with Hide furniture, 3D Floor Plans list, Create sheet with Measure |
| YouTube KyMssAN61oE "Houzz Pro App: 3D Floor Plan Scans" (8 min) | Frames 0:30, 1:15, 2:45, 4:15, 6:30, 7:15, 8:00 | Side menu, non-LiDAR instructions, corner points, Door/Window, window points with dimension, 2D and 3D result |
| YouTube 8quYkAF_aGk "Houzz Pro Takeoffs Deep Dive" (37 min) | Frames 4:30, 12:00, 19:30, 22:00, 32:00 | Takeoff canvas, toolbar, Measurements drawer, empty state, Create New Group, Add Dimension, estimate |
| YouTube ehYjW8WpVFA "Keeping clients in the loop… client dashboard" (41 s) | Frames 0:10, 0:15 | Client dashboard: schedule, room plans, daily log cards, files & photos |
| https://pro.houzz.com/pro-help/r/geo-location-for-time-tracking-on-mobile | Text | Location access options; 10 km "Near You" badge and sort; 150 m clock in/out prompt (in-app and push) |
| https://pro.houzz.com/pro-help/r/how-to-track-time-with-the-stopwatch-on-the-mobile | Text | Time Clocks section, Clock In, project and activity, pause/resume, multiple clocks, iOS lock screen, Clock Out, desktop stopwatch |
| https://www.constructiondive.com/press-release/20260616-houzz-pro-simplifies-project-documentation-and-communication-with-new-ai-po/ | Text | June 2026: AI note-taking, Two-Way Video Daily Logs, translation in 10 languages for Messages and Daily Logs, Offline Mode |
| https://www.constructionowners.com/press-release/houzz-pro-brings-greater-clarity-and-collaboration-to-residential-projects-with-new-visualization-tools | Text | May 2026: 3D Floor Plan Elevations, Custom Finishes, Annotations |
| YouTube Xt0o66W4k08 "Houzz Pro App: Tracking Time with the Stopwatch" (2021 UI) | Frames 0:15, 0:25, 0:55 | New Stopwatch, running stopwatch, Log Stopwatch |
| YouTube 5gWb8XVtZtY "How to Run Project Management in Houzz Pro" (November 2026) | Frames 14:00, 20:40, 24:40 | Dashboard preview, phone daily log in dark mode, project overview with Project Location |
| YouTube xyqGOAA7SdQ "Daily Logs" | Frames (discarded) | Turned out to be a different vendor's product; not used |

### 2.2 magicplan

| Source | Type | What it confirmed |
|---|---|---|
| https://help.magicplan.app/ and six category pages (getting started, create a project, creating a report, export & share, collaborate, estimator) | Text | Full article index (about 130 articles) |
| 61 help articles, including: the-magicplan-menu-structure, the-new-magicplan, create-your-first-floor-plan, creating-rooms-in-magicplan, auto-scan-your-floor-plan, scan-a-room-in-seconds-using-lidar, create-a-room-with-the-define-corners-feature, create-a-room-with-the-square-room-feature, add-a-new-floor-ios, assemble-your-rooms-to-a-floor-plan, change-dimensions-of-your-floor-plan, setting-the-ceiling-height-for-a-specific-floor, add-furniture-objects, edit-furniture-objects, add-information-and-photos-on-floor-level, add-details-to-your-project-floors-rooms-and-objects, details-photos-notes-and-forms-update-version-9.5.0, custom-forms, how-to-use-custom-forms-in-the-magicplan-app, magicplans-photo-markup-tools, magicplans-enhanced-photo-features, how-to-group-and-sort-your-photos, creating-photo-reports-in-magicplan, export-formats, export-your-projects, customize-your-exports, publish-floor-plans-on-the-web, magicplan-cloud-overview, creating-a-project-in-the-magicplan-cloud, magicplan-web-estimator-overview, export-statistics, how-to-use-the-project-activity-feed, magicplan-files-section, your-account-profile-and-other-settings-in-the-app, create-custom-attributes, laser-distance-meters, undo, magicplan-floor-plan-editor-faq, files-and-sharing-version-9.5.0-update, roles-and-permissions-in-workspaces-and-teams, how-to-add-video-documentation-in-magicplan, the-magicplan-app-vs.-the-magicplan-cloud, import-and-digitalize-an-existing-floor-plan, magicplan-diagonal-measurements, split-rooms, merge-rooms, how-to-create-angled-walls, add-partial-walls, change-exterior-and-interior-wall-thickness, elevation-of-windows-doors-…, measure-the-distance-between-objects-and-walls…, synchronize-your-projects-between-two-devices, export-an-estimate, how-to-use-magicplans-pdf-editor, supported-devices, creating-floor-plans-…-android-device, mark-a-project-as-a-favorite…, how-to-duplicate-a-project…, delete-rooms-and-objects, the-magicplan-object-library | Text + Frames | Every behaviour in section 4 marked "(help)"; help-centre figures captured from auto-scan-your-floor-plan (tips, room not closed) and the-new-magicplan (dashboard, project details, statistics, editor toolbar, phone details sheet, files, PDF editor) |
| https://help.magicplan.app/what-do-the-statistics-mean-in-magicplan, /estimate-plan, /estimate-materials-and-costs | Text | Statistic definitions; estimator scope (the plan-to-quantity link is not described, see section 10) |
| https://apps.apple.com/us/app/magicplan/id427424432 (iPhone and iPad) | Frames | 5 iPhone and 5 iPad screenshots; phone floor Details sheet with Photos & Notes |
| magicplan YouTube tutorials embedded in those help articles (all opened as watch pages; frames at the timestamps in each image file name): 08adEbtBamo Home screen; Nh5nFOrdAsk Dashboard Menu; -2OWnbXR76c Floor Level Menu; zONaetyvfz0 Room Level Menu; q2qI0fEBR_w Object Level Menu; X-ve8VZqyGg LiDAR Auto-Scan; vaIgKaWI9hI Manual-Scan open space; 9hG0eAS8gfw How to Create a Room; -3eLaK11vko Draw Room; uRZs3znaB-I Add Floor; D2AP1XiaRC8 Add a Room; sOGIZIr2rHE Assembling Rooms; DsE10xp7w8o Wall Dimensions; awP89G3BXLg / 29eQ2V4hePE Photos & Notes; Nt36GCqgD6Q Photos & Notes; gGoCzjJWJKk Forms; e_mqHvxpD2g / jJm8Eyi1g90 / 97m-Hq4f83c photo caption, crop, annotate; o4N2MAorgbY / iRI7j6ykB1U sort and select photos; itRGTpefWqM photo reports; XqeUQNzvTrE / PWJNPI9-IXc exports; PYqtzy3JCT0 share link; XhZALLoVAFg fields; Oa9u8XcnTh8 diagonal; wl3JOdnGnAI set distance; y6-WDt32J7k elevation; pcz_r36ENE0 laser; kPJKRtuVkUE import & draw; OMVLjm23wGo split; PcO4TwfkEvs partial wall; STt0GJeiJQo favourites; aSMZVh-Q-NM cloud project; f047zJR2ugQ settings; NQjuDyUnxxQ details; saAF0TdwsFs statistics export | Frames | All magicplan app screenshots in section 4 |

### 2.3 CompanyCam

| Source | Type | What it confirmed |
|---|---|---|
| https://help.companycam.com/ and collections Capture, Organize, Communicate, Share | Text | Article index |
| https://help.companycam.com/en/articles/12383831-taking-photos-in-the-mobile-app | Text + Frames | Camera, flash modes |
| …/6828430-editing-and-annotating-photos | Text + Frames | Editor tools web and app |
| …/6971244-organizing-photos-using-tags, …/6828445-using-tags-in-companycam | Text + Frames | Tags in camera, AND/OR filter, Untagged, bulk tag |
| …/16879590-galleries-and-timelines-explained | Text + Frames | Gallery vs live Timeline |
| …/6828345-using-the-project-map, …/17890045-viewing-project-photos-on-a-map, …/9011233-using-map-this-photo | Text + Frames | Project map, photo map |
| …/6828373-creating-a-new-project, …/6828351-creating-a-project-without-a-street-address | Text + Frames | GPS pin, GeoFence |
| …/6828372-creating-a-before-after-photo | Text + Frames | Overlay capture |
| …/17590887-viewing-and-adding-weather-conditions | Text + Frames | Weather on project |
| …/15307537-completing-advanced-checklists, …/6828390-using-project-labels | Text + Frames | Checklists, labels |
| https://apps.apple.com/us/app/companycam-job-site-photos/id960460128 | Failed | "Page can't be found" (wrong ID); not used |
| https://help.companycam.com/en/articles/6828443-access-offline-mode | Text + Frames | Offline Mode: phone only, 60 cached projects, what works offline, Offline camera tab |
| https://help.companycam.com/en/articles/6828388-troubleshooting-photo-and-video-upload-issues-in-the-mobile-app | Text + Frames | Offline home banner, Upload Status queue, Retry All / Save All, do-not-delete warning, error messages |
| https://help.companycam.com/en/articles/7048115-create-a-report and …/6828448-create-and-use-report-templates | Search summaries only (pages 404 in a browser and to WebFetch) | Report builder fields, cover page toggles, Generate PDF, templates, 30-day link expiry |
| https://help.magicplan.app/change-units | Text | Units are workspace-wide, set in App Preferences, not in the Cloud |
| YouTube 5sFn3v0pooU "How to Add Tags and Labels to a Project" | Frames 0:04, 0:26, 0:34 | Project page, tag chip in camera, upload queue banner |

### 2.4 Not verified

- No signed-in session was used for any product (brief forbids sign-up). Settings pages, permission-denied screens and error states inside the products are known only from help text.
- Houzz Pro's current desktop 3D Floor Planner and Files & Photos tab were not captured as frames; their labels come from help text.
- Dark mode was not observed in any captured screen of any of the three products.

## 3. Screen-by-screen walkthrough: Houzz Pro (site visit scheduling, room scan, plans, takeoff, daily logs, client view)

Houzz Pro is the leader for the "book the visit, go to site, record what happened, share it with the client" half of the module. It does not have one screen called "Site visit". A site visit in Houzz Pro is made of these pieces, which this section walks through in the order a visit happens:

1. An **on-site meeting** booked from a lead or project (meeting type, calendar invite, lead stage change).
2. A **3D Room Scan** on the phone at the site (LiDAR or point-by-point), saved to the lead or project.
3. The **3D Floor Planner** and **Takeoffs** on desktop to correct dimensions, add walls, doors, windows, and quantities, then **Create Estimate**.
4. A **Daily Log** written on site (text, photos, video, voice, weather, schedule, time, tasks) and shared to the **client dashboard**.
5. **Files & Photos** on the project, where every photo and attachment lands.

Houzz Pro's help site blocks automated browsers, so screen detail below comes from help-article text fetched as text (exact labels quoted), Houzz Pro's own YouTube tutorials (frames captured), and the App Store listing. Where a frame comes from an older video, the caption says so.

### 3.1 Phone app home and the "Create New" entry points

**Purpose.** The phone home screen is where a field user starts every site action.

**Current app (App Store, December 2026)** ([fig 1](img/site-visits-01-hz-phone-home-create-new.png)):

![Fig 1. Houzz Pro iPhone home: search, notifications, "Create New" grid (Take a Photo, 3D Room Scan, Message, Task, Estimate, Invoice, Lead, Daily Log) and Projects list. Source: App Store listing, December 2026.](img/site-visits-01-hz-phone-home-create-new.png)
*Fig 1. Houzz Pro iPhone home: search, notifications, "Create New" grid (Take a Photo, 3D Room Scan, Message, Task, Estimate, Invoice, Lead, Daily Log) and Projects list. Source: App Store listing, December 2026.*

- Top: search field "Search Houzz Pro", bell (notifications) with a red count badge, inbox icon.
- **Create New ›** card with an 8-tile grid of round-cornered icons: `Take a Photo`, `3D Room Scan`, `Message`, `Task`, `Estimate`, `Invoice`, `Lead`, `Daily Log`.
- **Projects (10) ›** list with a drag handle and a `+` button; each row has a coloured left bar, project name ("146 Main St. Kitchen Remodel") and client name.
- Further down (from help text): a "Daily Logs" section (tap the section title to see all logs) and a "3D Floor Plans" section.
- Bottom navigation (help text): `Projects`, `Create` (centre), `More` (holds "3D Floor Plans" and other lists).
- iPad shows the same layout with a wider canvas ([fig 2](img/site-visits-02-hz-ipad-home.png)).

![Fig 2. Houzz Pro iPad home with the same Create New grid and project list. Source: App Store (iPad).](img/site-visits-02-hz-ipad-home.png)
*Fig 2. Houzz Pro iPad home with the same Create New grid and project list. Source: App Store (iPad).*


**Earlier app versions** (2022 video): a "Create" sheet with large tiles including `Measure` and `Invoice`, a `Show more` bar, "Recent Leads" list with `See All Leads`, and a floating `+ Create` button ([fig 3](img/site-visits-03-hz-phone-create-sheet-2022.png)). An older build's home shows a greeting, "Recent Leads" (`See All Leads`), "Active Projects" (`View All Projects`) and a floating `+` button ([fig 4](img/site-visits-04-hz-phone-add-sheet-old.png)), and a side menu with `Home`, `Leads`, `Projects`, `Clients`, `Floor plans`, `Contact Support` ([fig 5](img/site-visits-05-hz-phone-side-menu-old.png)). This shows the entry points move between versions but a measure or scan entry is always one tap from home.

![Fig 3. Older UI (2022). Houzz Pro phone, 2022 build: Create sheet with Measure and Invoice tiles, Show more, recent leads and a floating "+ Create" button. Source: YouTube T2rNuiQHbGA at 4:30.](img/site-visits-03-hz-phone-create-sheet-2022.png)
*Fig 3. Older UI (2022). Houzz Pro phone, 2022 build: Create sheet with Measure and Invoice tiles, Show more, recent leads and a floating "+ Create" button. Source: YouTube T2rNuiQHbGA at 4:30.*


![Fig 4. Older UI (about 2020). Houzz Pro phone, older build: home with greeting ("Good Morning, Sally's Designs"), Recent Leads with See All Leads, Active Projects with View All Projects, and a floating "+" button. Source: YouTube KyMssAN61oE, opening seconds.](img/site-visits-04-hz-phone-add-sheet-old.png)
*Fig 4. Older UI (about 2020). Houzz Pro phone, older build: home with greeting ("Good Morning, Sally's Designs"), Recent Leads with See All Leads, Active Projects with View All Projects, and a floating "+" button. Source: YouTube KyMssAN61oE, opening seconds.*


![Fig 5. Older UI (about 2020). Houzz Pro phone, older build: side menu with Home, Leads, Projects, Clients, Floor plans, Contact Support. Source: YouTube KyMssAN61oE at 0:30.](img/site-visits-05-hz-phone-side-menu-old.png)
*Fig 5. Older UI (about 2020). Houzz Pro phone, older build: side menu with Home, Leads, Projects, Clients, Floor plans, Contact Support. Source: YouTube KyMssAN61oE at 0:30.*


### 3.2 Booking the site visit (meetings)

**Setup (desktop, Settings → Integrations → Calendar).** The user must connect a calendar first: `Connect Calendar` → choose iCloud, Google, Office 365, Exchange or Outlook → `Link Account` → allow Cronofy access. The Settings page shows tiles `Account`, `Profile`, `Billing`, `Calendar` ("Calendar integration and video consultation") ([fig 6](img/site-visits-06-hz-settings-calendar.png)). In **Calendar Settings**:

![Fig 6. Older UI (2020). Houzz Pro Settings page with Account, Profile, Billing and Calendar ("Calendar integration and video consultation") tiles. Source: YouTube x7V7cBBjV2M at 0:54.](img/site-visits-06-hz-settings-calendar.png)
*Fig 6. Older UI (2020). Houzz Pro Settings page with Account, Profile, Billing and Calendar ("Calendar integration and video consultation") tiles. Source: YouTube x7V7cBBjV2M at 0:54.*

- `Add Integrations` for Zoom, Microsoft Teams, GoTo Meeting (`Add` / `Remove`).
- Meeting types list with a three-dot menu (`Duplicate`, `Delete`), `Edit Settings`, `Create Meeting Type`.
- Meeting type fields: `Event type name`, `Meeting format` (phone, in-person or video), `Meeting length` (15 minutes to 4 hours), `Meeting description`, `Business availability` (days and times bookable). `Save` / `Create`.
- **Defaults:** a 30-minute phone call, a 60-minute video call and a **60-minute on-site visit**.
- `Copy Link` produces a personal booking link per meeting type. A homeowner who books through it enters contact details and a project message; both sides get calendar invitations and a new lead is created with stage **Meeting Scheduled**.
(All from help text: "How to Set Up Meetings in Houzz Pro".)

**Booking from a lead.** Leads → select lead → lead overview → **Meeting** icon (shown only if the lead has an email address) → dropdown:
- `Schedule a Meeting`: pick meeting type (`Settings` link at the top to change types), confirm or edit meeting name, length, phone number, **project address** and/or video app, add a description or notes, choose date and time from availability that respects the connected calendar, `Send Invite`.
- `Copy Link`: share the booking link by Houzz Pro message, SMS or email; the lead picks a time and clicks `Send Invite`.
- After booking: in-app confirmation, mobile push, email, and calendar invitation for the pro; confirmation, email and calendar invite for the lead. The meeting appears at the top of the lead overview and in Messages; the lead stage changes automatically to **Meeting Scheduled**. `Edit` in that top notification reschedules or cancels; the lead can also reschedule or cancel.

**Booking from a project (client).** Projects → project overview → right rail `Create Meeting` → `Schedule New Meeting` or `Copy Link`. Meetings show at the top of the overview and in the right rail; pencil icon edits; `Manage` lists all meetings with a meeting-type filter, upcoming/previous toggle and `Create Meeting`.

**From a message thread** the iPad app offers `Add Meeting to Calendar` as a floating action over the conversation ([fig 7](img/site-visits-07-hz-ipad-add-meeting.png)).

![Fig 7. Marketing composite (App Store). Houzz Pro iPad conversation with a client, attachments, and the floating "Add Meeting to Calendar" action. Source: App Store (iPad).](img/site-visits-07-hz-ipad-add-meeting.png)
*Fig 7. Marketing composite (App Store). Houzz Pro iPad conversation with a client, attachments, and the floating "Add Meeting to Calendar" action. Source: App Store (iPad).*


**Schedule Overview on desktop** (`/manage/projects/schedulingOverview`) shows every project's tasks in one month calendar with coloured bars and a project list on the left ([fig 8](img/site-visits-08-hz-schedule-calendar-desktop.png)); each project also has its own Schedule with a Gantt view.

![Fig 8. Houzz Pro desktop Schedule Overview across all projects (URL /manage/projects/schedulingOverview): project list on the left, month calendar with coloured task bars. Source: YouTube e3gXUfA6h3g at 30:00.](img/site-visits-08-hz-schedule-calendar-desktop.png)
*Fig 8. Houzz Pro desktop Schedule Overview across all projects (URL /manage/projects/schedulingOverview): project list on the left, month calendar with coloured task bars. Source: YouTube e3gXUfA6h3g at 30:00.*


**Project schedule on phone.** The App Store shows the project **Schedule** view: back chevron, project name and "Schedule ⌄" title, filters `Assignees: All` and `Items: All`, a month header ("January ⌄", `Today`), a month grid with coloured bars spanning days (Carpentry, Plumbing, Electrical, Flooring, Drywall, Inspection), then a day agenda ("Jan 4") with items, assignee avatars and a dark `New Item` pill button ([fig 9](img/site-visits-09-hz-phone-schedule.png)).

![Fig 9. Houzz Pro phone project Schedule: Assignees and Items filters, month grid with multi-day bars, day agenda with avatars and a "New Item" button. Source: App Store.](img/site-visits-09-hz-phone-schedule.png)
*Fig 9. Houzz Pro phone project Schedule: Assignees and Items filters, month grid with multi-day bars, day agenda with avatars and a "New Item" button. Source: App Store.*


### 3.3 3D Room Scan on the phone (measuring the site)

**Entry.** Home → `3D Room Scan`, or Create → `3D Room Scan`, or inside a project or lead → `+` / `Create New` → `3D Room Scan`. The scan is attached to that lead or project.

**Two capture methods depending on device** (help text):

*A. LiDAR devices* (iPhone 12 Pro or newer, iPad Pro 4th generation or newer, iOS 16+):
1. Calibration screen "Move device to start" ([fig 10](img/site-visits-10-hz-lidar-move-device.png)).

![Fig 10. Older UI (2022). Houzz Pro LiDAR room scan calibration prompt ("Move device to start"). Source: YouTube T2rNuiQHbGA at 2:00.](img/site-visits-10-hz-lidar-move-device.png)
*Fig 10. Older UI (2022). Houzz Pro LiDAR room scan calibration prompt ("Move device to start"). Source: YouTube T2rNuiQHbGA at 2:00.*

2. Scan slowly, moving the device up and down; walls, floor, ceiling edges and furniture are captured live and drawn as white outlines over the camera image ([fig 11](img/site-visits-11-hz-lidar-scanning.png)).

![Fig 11. Older UI (2022). Houzz Pro LiDAR scan in progress with live outlines over the camera view. Source: YouTube T2rNuiQHbGA at 2:30.](img/site-visits-11-hz-lidar-scanning.png)
*Fig 11. Older UI (2022). Houzz Pro LiDAR scan in progress with live outlines over the camera view. Source: YouTube T2rNuiQHbGA at 2:30.*

3. `Camera` icon takes a photo without stopping the scan; the photo is pinned to the scan and saved to the project's Files and Photos.
4. `Next` at the top when done; `Next Room` to scan another; `I'm Done` to finish.
5. Processing screen with an isometric room illustration and "Building your walls…" ([fig 12](img/site-visits-12-hz-lidar-building-walls.png)).

![Fig 12. Older UI (2022). Houzz Pro processing screen after a scan: isometric room and "Building your walls…". Source: YouTube T2rNuiQHbGA at 3:00.](img/site-visits-12-hz-lidar-building-walls.png)
*Fig 12. Older UI (2022). Houzz Pro processing screen after a scan: isometric room and "Building your walls…". Source: YouTube T2rNuiQHbGA at 3:00.*

6. **Measurement Preview**: `2D` | `3D` toggle, a 3D model, a "Hide furniture" toggle at the bottom, `Finish` top-right ([fig 13](img/site-visits-13-hz-measurement-preview.png)). Also pencil (rename), 90° icon (rotate), gear (settings).

![Fig 13. Older UI (2022). Houzz Pro "Measurement Preview" with 2D/3D toggle, Finish, and a hide-furniture toggle. Source: YouTube T2rNuiQHbGA at 3:30.](img/site-visits-13-hz-measurement-preview.png)
*Fig 13. Older UI (2022). Houzz Pro "Measurement Preview" with 2D/3D toggle, Finish, and a hide-furniture toggle. Source: YouTube T2rNuiQHbGA at 3:30.*

7. Save: `Yes` to save furniture or `No`; name the plan; associate with a lead or project; `Save`.
8. Next action: `View Floor Plan` or `Create Estimate from 3D Scan`. The AI estimate lets the user tap `Customize` to pick a project type (Full Remodel, Painting, Flooring, Interior Design, Furnishings), toggle `Group by Room`, tick groups and line items, include labour and materials, then `Create Estimate with AI`, add extra details by typing or microphone, `Create Estimate`.
- Known limitation from help: scans can stretch kitchen cabinets to the full run width; resize on desktop.

*B. Non-LiDAR iOS and Android* (point-by-point measurement):
1. Instruction at the bottom: "Scan the floor of the room by slowly tilting your device", with an animated phone icon ([fig 14](img/site-visits-14-hz-scan-tilt-floor.png)).

![Fig 14. Older UI (about 2020). Houzz Pro non-LiDAR measurement: "Scan the floor of the room by slowly tilting your device". Source: YouTube KyMssAN61oE at 1:15.](img/site-visits-14-hz-scan-tilt-floor.png)
*Fig 14. Older UI (about 2020). Houzz Pro non-LiDAR measurement: "Scan the floor of the room by slowly tilting your device". Source: YouTube KyMssAN61oE at 1:15.*

2. A white target ring appears on the floor. Instruction: "Tap the target to drop points at the corners of your room". A round `+` button labelled "Point" sits at the bottom with an undo arrow at the left ([fig 15](img/site-visits-15-hz-scan-drop-corners.png)). Ignore doors and windows at this stage.

![Fig 15. Older UI (about 2020). Houzz Pro non-LiDAR measurement: target ring, "Tap the target to drop points at the corners of your room", Point and undo buttons. Source: YouTube KyMssAN61oE at 2:45.](img/site-visits-15-hz-scan-drop-corners.png)
*Fig 15. Older UI (about 2020). Houzz Pro non-LiDAR measurement: target ring, "Tap the target to drop points at the corners of your room", Point and undo buttons. Source: YouTube KyMssAN61oE at 2:45.*

3. When the corners enclose the room, the bottom bar switches to `Door` and `Window` buttons and a blue `Next` button appears top-right ([fig 16](img/site-visits-16-hz-scan-door-window.png)).

![Fig 16. Older UI (about 2020). Houzz Pro: room enclosed, bottom bar now shows Door and Window buttons and a Next button. Source: YouTube KyMssAN61oE at 4:15.](img/site-visits-16-hz-scan-door-window.png)
*Fig 16. Older UI (about 2020). Houzz Pro: room enclosed, bottom bar now shows Door and Window buttons and a Next button. Source: YouTube KyMssAN61oE at 4:15.*

4. Aim at a door or window and tap its button; corner points appear around the opening with live dimension labels; drag the points to fit; `Undo`, `Delete`, `Duplicate` act on that opening; `Done` ([fig 17](img/site-visits-17-hz-scan-window-points.png)).

![Fig 17. Older UI (about 2020). Houzz Pro: window marked with adjustable corner points and a live dimension label. Source: YouTube KyMssAN61oE at 6:30.](img/site-visits-17-hz-scan-window-points.png)
*Fig 17. Older UI (about 2020). Houzz Pro: window marked with adjustable corner points and a live dimension label. Source: YouTube KyMssAN61oE at 6:30.*

5. `Next Room` to continue, `Finish` → `Yes` to confirm.
6. Result opens as a plan with a `2D` | `3D` toggle; 2D shows the room on a grid ([fig 18](img/site-visits-18-hz-scan-result-2d.png)), 3D shows a rendered dollhouse and a "Loading furniture… This may take a few seconds" message ([fig 19](img/site-visits-19-hz-scan-result-3d.png)). Rename (pencil), rotate (90° icon), gear for settings, tap a wall to type its exact length, `Next` → name, attach to lead/project, `Save`.

![Fig 18. Older UI (about 2020). Houzz Pro scan result plan view with the 2D/3D switch (3D tab selected), room shown on a grid. Source: YouTube KyMssAN61oE at 7:15.](img/site-visits-18-hz-scan-result-2d.png)
*Fig 18. Older UI (about 2020). Houzz Pro scan result plan view with the 2D/3D switch (3D tab selected), room shown on a grid. Source: YouTube KyMssAN61oE at 7:15.*


![Fig 19. Older UI (about 2020). Houzz Pro scan result in 3D with "Loading furniture…" message. Source: YouTube KyMssAN61oE at 8:00.](img/site-visits-19-hz-scan-result-3d.png)
*Fig 19. Older UI (about 2020). Houzz Pro scan result in 3D with "Loading furniture…" message. Source: YouTube KyMssAN61oE at 8:00.*


**Viewing a saved scan on the phone.** Saved scans appear in the project or lead's **3D Floor Plans** section and in More → 3D Floor Plans: a list with plan name, date, an `AR` badge and a `…` menu (`Share`, `Rename`, `Delete`, create estimate), and a blue `+` floating button ([fig 20](img/site-visits-20-hz-3d-floor-plans-list.png)). Inside a plan:

![Fig 20. Older UI (2022). Houzz Pro phone 3D Floor Plans list: names, dates, AR badge, "…" menu, floating "+". Source: YouTube T2rNuiQHbGA at 4:00.](img/site-visits-20-hz-3d-floor-plans-list.png)
*Fig 20. Older UI (2022). Houzz Pro phone 3D Floor Plans list: names, dates, AR badge, "…" menu, floating "+". Source: YouTube T2rNuiQHbGA at 4:00.*

- pencil to rename, share icon, `AR` icon (AR experience), `2D` / `3D` toggle;
- eye icon → view settings: `Recenter`, `Measurement Units` (Feet, Inches, Meters, Centimeters, Millimeters), `Show Rulers`, `Show Wall Dimensions`, `Show Grid`, camera-icon visibility;
- photos taken during the scan are shown as camera pins where they were taken;
- pinch to zoom; ruler icon at the bottom to measure any distance on the plan.
- **Mobile cannot edit an existing plan's measurements or design**; all editing is on desktop (help: 3D Floor Planner on Mobile).

App Store marketing frame "Scan to measure and create 3D models" shows the LiDAR outline over a bedroom and the resulting white 3D model ([fig 21](img/site-visits-21-hz-phone-room-scan-marketing.png)).

![Fig 21. Marketing composite (App Store). Houzz Pro App Store frame "Scan to measure and create 3D models": LiDAR outline over a bedroom and the 3D result. Source: App Store.](img/site-visits-21-hz-phone-room-scan-marketing.png)
*Fig 21. Marketing composite (App Store). Houzz Pro App Store frame "Scan to measure and create 3D models": LiDAR outline over a bedroom and the 3D result. Source: App Store.*


### 3.4 3D Floor Planner (desktop)

**Paths.** Projects/Leads → item → left menu `3D Floor Plans`; or Home → Create New → `3D Floor Plan`; or Search → `All 3D Floor Plans`.

**Create options at the top of the page:** `Create from Scratch`; templates (Kitchen, Bathroom, Living Room, Bedroom, Dining Room, Home Office, Closet, Electrical/Lighting Plans; 4-6 designs each, magnifier to preview, `Use Template`); scan in the app; `Upload 2D Plan` (PDF, JPG, PNG, max 50 MB; `Houzz AI` or `Manual`).
- Upload scale: confirm a detected scale, or `Measure Manually` - drag the blue ruler ends onto a known length and type it in `Length`.
- AI path: enter default wall height, `Convert to 3D Floor Plan`, fix errors with `Draw Wall`, or `Discard Results` to go manual.
- Manual path: wall height, `Convert to 3D Floor Plan` (plan becomes an image layer), `Trace Mode` toggle, `Draw Wall`, transparency slider, `Rescale`, `Reupload`, trash, `Done`, lock icon to move the image.

**Editing.**
- `Draw Wall` in the top toolbar: click to start, click to end; `Pointer` or `Esc` to stop. Type a length while drawing to fix it exactly (centreline length).
- Click a wall's measurement label, type the length, then choose which end moves: double arrow (both ends, keep centred), left, right, top, bottom arrows; hover to preview before clicking. When shortening, the arrows flip inward.
- Red tracking lines show parallel and perpendicular alignment; wall angles show on the grid.
- Drag a wall to move it (stays attached, keeps angle); drag a corner to change an angle.
- Right panel for a selected wall: `New` / `Existing` (new walls solid black, existing grey with black outline; scans and imports default to Existing), `Load-Bearing` / `Non-Load Bearing` (no default), wall height and thickness; `Side` (Interior/Exterior) only in Dollhouse.
- Room labels once a room is enclosed (click the floor); flooring per space; `Structures` (wall heights, ceilings, doors, windows, stairs); `Generic Products`; `Source` (Houzz catalogue, Sparkle icon = converted by other pros); `My Products` (convert own 2D product image to 3D, monthly limit); annotations (text boxes and arrows); scale bar and compass objects (visual only; scaled printing such as 1/4" = 1'-0" is not available).
- **Gear → settings:** `Unit of Measurement` (Feet, Inches, Meters, Centimeters, Millimeters), `Dimension Text Size` (Small, Medium, Large), `Rotate Floor Plan` (90° steps or custom angle), view checkboxes `Grids`, `Rulers`, `Room Labels`, `Room Area`, `Room Scan Photos`, `Wall Dimensions`, `Window/Door Dimensions`, `Interior Dimensions`, `Outer Dimensions`, `Room Splits`, `Warnings`, `Annotations`, `New/Existing Walls`; Dollhouse `Show Cutaway Walls`. Mobile supports only Rulers, Wall Dimensions and Grids.
- **View modes** at the top: `Floor Plan` (2D, black-and-white or colour), `Dollhouse` (3D from above), `Walkthrough` (first person). Left-drag rotates, right-drag pans.
- Share with clients for comments; print; duplicate; multiple floors; elevations; photorealistic renders; saved camera views; `Create an Estimate or Proposal` from the plan; `Convert to Takeoffs`.

**May 2026 additions** (press release, 27 May 2026; no screenshot, see U-38): **Elevations** generated from the 3D plan with cabinetry, built-ins and dimensions; **Custom Finishes** (AI turns a clipped image of a finish into a 3D material for walls, floors, backsplashes, counters and products); built-in **Annotations** (notes, dimensions, callouts) on plans and elevations. Every 3D scan and plan screenshot in this file predates these changes.

(Source: help text "How to Create a 3D Floor Plan", "How to Create Accurate Wall Lengths, Angles, and Connections", "How to Adjust 3D Floor Plan Settings". No desktop planner frame was captured; see Unevidenced list.)

### 3.5 Takeoffs (measuring from drawings)

**Paths.** Lead → `Takeoff` (left menu or Quick Create) → `Create Takeoff`; Project → `Takeoffs` → `Create a Takeoff`; Home → Create New → `Takeoff`; Search → `All Takeoffs` → `Create Takeoff`. A takeoff needs an uploaded PDF; it cannot start from scratch. URL pattern seen in the video: `pro.houzz.com/manage/tjp/canvas/<id>/page/1.0`.

**Layout** ([fig 22](img/site-visits-22-hz-takeoff-canvas.png)):

![Fig 22. Houzz Pro takeoff canvas: page panel, AutoMate toggle, toolbar (Rectangle, Polygon, Length, Deduct, Count, Move, Annotate, Undo, Rotate), coloured areas, Measurements drawer with groups, Save To Files and Review & Estimate. Source: YouTube 8quYkAF_aGk at 12:00.](img/site-visits-22-hz-takeoff-canvas.png)
*Fig 22. Houzz Pro takeoff canvas: page panel, AutoMate toggle, toolbar (Rectangle, Polygon, Length, Deduct, Count, Move, Annotate, Undo, Rotate), coloured areas, Measurements drawer with groups, Save To Files and Review & Estimate. Source: YouTube 8quYkAF_aGk at 12:00.*

- Global left rail (dark): `Search`, `Projects`, `Leads`, `Company`, `Settings`.
- Breadcrumb "Keith's build project / Takeoffs / <plan file name> ⌄". Right: `Learning Hub`, `Save To Files`, black `Review & Estimate`.
- Left **PAGE** panel: collapse chevron, `Search Keywords`, tabs for pages / AI / pinned, page thumbnails with names ("ground floor plan", "2", "3") and a pin icon.
- Above the canvas: `AutoMate` toggle (AI suggestions), `Upload`, `Manage Favorites`.
- Floating toolbar: `Rectangle`, `Polygon`, `Length`, `Deduct`, `Count`, `Move`, `Annotate`, `Undo`, `Rotate`; second row for annotation: text `T`, draw, `Arrow`, `Cloud`, fill colour, line style.
- Right **MEASUREMENTS** drawer with eye toggle: columns `Name`, `Result`, assembly icon, `Total`; grouped rows ("Finishes: door 4 Count"; "Uncategorized: rect 1 210.01 ft2, polygon 2 487.88 ft2, polyline 3 37.20 ft"); `Review & Estimate`; `Delete` at the bottom.
- Measured areas are filled in the group colour with the value; callout notes are yellow labels ("All space for trim").

**Empty takeoff**: the drawer shows an icon, "No Measurements Yet" and "Your results will show up here"; `Save To Files` and `Review & Estimate` are greyed out ([fig 23](img/site-visits-23-hz-takeoff-empty.png)).

![Fig 23. Houzz Pro takeoff before measuring: drawer empty state "No Measurements Yet / Your results will show up here", header buttons disabled. Source: YouTube 8quYkAF_aGk at 4:30.](img/site-visits-23-hz-takeoff-empty.png)
*Fig 23. Houzz Pro takeoff before measuring: drawer empty state "No Measurements Yet / Your results will show up here", header buttons disabled. Source: YouTube 8quYkAF_aGk at 4:30.*


**Tools** (help: "How to Use the Takeoffs Toolbar"): Page Settings (page list, pin page, page scale at bottom); Move (resize via corner or mid dots; delete via drawer); Pan (hold Space); Textbox/Draw/Arrow/Revision Cloud annotations; Area `Rectangle` (drag corner to corner) and `Polygon` (click points, double-click to finish), with Houzz AI auto-detect (hover a space and double-click); Length (click points, double-click to finish) with separation types `No Separation`, `Door Centerline`, `Window Centerline`, `Door & Window Separation`, `Door & Junction Separation`, `Door, Window & Junction Separation`; `Deduct` (subtract openings from an area); Groups (`Add Group`: name, category, colour, `Create`); Count (`Create New Count`: name, category, colour, icon; icon size adjustable); Search (draw a box round a symbol to AI-count all matches); Settings (`AI Suggestions` on by default, `Cursor Hints` off by default, `Keyboard Shortcuts` list); Undo.

**Create New Group dialog** ([fig 24](img/site-visits-24-hz-takeoff-new-group.png)) and **Add Dimension** dialog (feet and inches inputs, a quantity multiplier and the resulting total, for example 610.94 ft2) ([fig 25](img/site-visits-25-hz-takeoff-add-dimension.png)).

![Fig 24. Houzz Pro "Create New Group" dialog: Group Name, Category, Color. Source: YouTube 8quYkAF_aGk at 19:30.](img/site-visits-24-hz-takeoff-new-group.png)
*Fig 24. Houzz Pro "Create New Group" dialog: Group Name, Category, Color. Source: YouTube 8quYkAF_aGk at 19:30.*


![Fig 25. Houzz Pro "Add Dimension" dialog on an existing area (feet/inch inputs, quantity multiplier, total 610.94 ft2; inputs empty), grouped Measurements drawer behind. Source: YouTube 8quYkAF_aGk at 22:00.](img/site-visits-25-hz-takeoff-add-dimension.png)
*Fig 25. Houzz Pro "Add Dimension" dialog on an existing area (feet/inch inputs, quantity multiplier, total 610.94 ft2; inputs empty), grouped Measurements drawer behind. Source: YouTube 8quYkAF_aGk at 22:00.*


**Review & Estimate** → **Takeoff Summary** with `Views` (`+` to create a view controlling which plans/pages appear; views are shared at project level) and `Columns` (per-user show/hide) → `Create Estimate` (new or duplicate existing) → estimate line items with quantities from the takeoff ([fig 26](img/site-visits-26-hz-takeoff-estimate.png)). Deleting a takeoff removes the plan and all measurements permanently.

![Fig 26. Houzz Pro estimate built from takeoff quantities. Source: YouTube 8quYkAF_aGk at 32:00.](img/site-visits-26-hz-takeoff-estimate.png)
*Fig 26. Houzz Pro estimate built from takeoff quantities. Source: YouTube 8quYkAF_aGk at 32:00.*


### 3.6 Daily Logs (the site visit record)

**Desktop path.** Projects → project → `Daily Logs`. First time: `New Daily Log` button in the centre or `Create Daily Log` top-right. Across projects: Search → `Daily Logs` with a search bar and `Projects` / `Date Created` filters.

**List** (older 2020 video, labels differ slightly from today): project header with tabs `Messages`, `Notes`, `Files`, `Estimates`, `Payment Requests`, `Change Orders`, `Timeline`, `Daily Logs`; left list "8 Daily Logs" with a `Create New` dropdown offering `New Daily Log` and `Create from Template`; each row shows the date ("Thursday, July 16, 2020"), first line of text and status **Sent** or **Draft**; the selected log shows on the right ([fig 27](img/site-visits-27-hz-dl-list.png), [fig 28](img/site-visits-28-hz-dl-create-menu.png)).

![Fig 27. Older UI (2020). Houzz Pro daily logs list (2020-era UI): project tabs, "8 Daily Logs", rows with date, text and Draft/Sent status, selected log on the right. Source: YouTube x7V7cBBjV2M at 0:11.](img/site-visits-27-hz-dl-list.png)
*Fig 27. Older UI (2020). Houzz Pro daily logs list (2020-era UI): project tabs, "8 Daily Logs", rows with date, text and Draft/Sent status, selected log on the right. Source: YouTube x7V7cBBjV2M at 0:11.*


![Fig 28. Older UI (2020). Houzz Pro "Create New" menu: New Daily Log and Create from Template. Source: YouTube x7V7cBBjV2M at 0:18.](img/site-visits-28-hz-dl-create-menu.png)
*Fig 28. Older UI (2020). Houzz Pro "Create New" menu: New Daily Log and Create from Template. Source: YouTube x7V7cBBjV2M at 0:18.*


**Editor, current desktop version** (2024 UK bootcamp video, [fig 29](img/site-visits-29-hz-dl-editor-current.png)): URL pattern `pro.houzz.co.uk/manage/projects/<projectId>/daily-logs/<logId>/edit`. Global dark left rail (`Search`, `Projects`, `Leads`, `Company`, `Settings`). Breadcrumb "Tully Coburn / Daily Logs / Mon, 27 May - Fri, 31 May ⌄" (the dropdown switches between logs) with "Last Saved Today at 11:37 am" underneath, which shows the log autosaves. Toolbar buttons `Customise` and `Attach Files`. The log date is a **date range** ("Mon, 27 May - Fri, 31 May 2024") with a calendar button, so one log can cover several days. `Overview` box with placeholder "Type details of your project progress" and a toolbar `Attach Files`, bold, italic, underline, bullets, numbers, link. **Weather** section: "Location: Berkshire, SE22 8DF" with a pencil to change the location, then one card per day of the range showing the date, a text condition ("Patchy light drizzle"), an icon, high and low temperature ("H 17° L 9°"), `Precipitation`, `Humidity` and `Wind` ("13 km/h") ([fig 30](img/site-visits-30-hz-dl-weather-cards.png)).

![Fig 29. 2024 UI, before the June 2026 daily-log update. Houzz Pro current daily log editor (UK, 2024): breadcrumb with log switcher, "Last Saved Today at 11:37 am", Customise, Attach Files, date range with calendar, Overview placeholder, Weather by location. Source: YouTube e3gXUfA6h3g at 43:20.](img/site-visits-29-hz-dl-editor-current.png)
*Fig 29. 2024 UI, before the June 2026 daily-log update. Houzz Pro current daily log editor (UK, 2024): breadcrumb with log switcher, "Last Saved Today at 11:37 am", Customise, Attach Files, date range with calendar, Overview placeholder, Weather by location. Source: YouTube e3gXUfA6h3g at 43:20.*


![Fig 30. 2024 UI, before the June 2026 daily-log update. Houzz Pro daily log (same log as the current-editor figure) with the global Search panel open over the left; per-day weather cards visible. Source: YouTube e3gXUfA6h3g at 40:00.](img/site-visits-30-hz-dl-weather-cards.png)
*Fig 30. 2024 UI, before the June 2026 daily-log update. Houzz Pro daily log (same log as the current-editor figure) with the global Search panel open over the left; per-day weather cards visible. Source: YouTube e3gXUfA6h3g at 40:00.*


**Editor details** (help text, plus older frames):
- `Overview` rich-text box (bold, italic, underline, bullets, numbered list, link; attach file, attach picture) ([fig 31](img/site-visits-31-hz-dl-editor.png)). Header line shows project name and address.

![Fig 31. Older UI (2020). Houzz Pro daily log editor toolbar (attach file, attach picture, bold, italic, underline, lists, link, delete), project name and address, attachments with remove buttons. Source: YouTube x7V7cBBjV2M at 0:33.](img/site-visits-31-hz-dl-editor.png)
*Fig 31. Older UI (2020). Houzz Pro daily log editor toolbar (attach file, attach picture, bold, italic, underline, lists, link, delete), project name and address, attachments with remove buttons. Source: YouTube x7V7cBBjV2M at 0:33.*

- Attachments: photos, videos, files; attachments also save to the project's Files.
- Sections below Overview: **weather**, **project schedule**, **team time entries**, **to-do list** (tasks/issues), and **Follow-Up Tasks**.
- `Customize` turns sections on/off; `Apply as Default` saves that set for future logs. `Save as Default` under Overview stores default text, giving a template like "Overview – Share details about today's work", "Pending Actions", "Recaps", "Weather" ([fig 32](img/site-visits-32-hz-dl-template.png)).

![Fig 32. Older UI (2020). Houzz Pro daily log template text with headings Overview, Pending Actions, Recaps, Weather. Source: YouTube x7V7cBBjV2M at 0:40.](img/site-visits-32-hz-dl-template.png)
*Fig 32. Older UI (2020). Houzz Pro daily log template text with headings Overview, Pending Actions, Recaps, Weather. Source: YouTube x7V7cBBjV2M at 0:40.*

- Purple Houzz AI icon: `Write for Me` (prompt → `Generate` → `Refine` → `Insert`) when empty; `Refine` (shorten, elaborate, casual/formal tone, spelling and grammar) when text exists.
- `Suggest Tasks`: AI reads the Overview and proposes tasks with due date and assignee; tick and `Create Tasks`; thumbs up/down to rate. Created tasks appear under Follow-Up Tasks and in the project's Tasks & Punchlist.
- `Actions` dropdown: `Duplicate and Edit`, `Publish to Client Dashboard`, `Delete`. `Preview` shows the client's view.
- Share icon → Share modal: assigned team members have access by default; **Client Access** (client dashboard must be shared first; client gets an email); **Subcontractor Access** (`Access` / `No Access` per sub, `View More` for uninvited subs, `Invite Subcontractor`).
- Comment icon → panel with tabs for client or team; Enter to send; recipients are notified; clients see comments in the dashboard's daily-log section.
- Row three-dot menu in lists: `Edit`, `Duplicate and Edit`, `Share`, `Publish to Client Dashboard`, `Delete`.

**Phone** (help text): Create New → `Daily Log` → `Create from Scratch` or `Camera Walkthrough with AI`.
- From scratch: pick project; date auto-filled (calendar icon to change); Overview with formatting and keyboard dictation; purple AutoMate icon → `Refine` → `Insert` or `Replace`; add photos/videos from camera, device, project files, or by scanning; review weather, schedule, time entries, to-dos; `+` in a section to add a time entry or task; Settings wheel to show/hide sections → `Apply as Default`.
- Camera Walkthrough with AI (also Camera → `Walkthrough`): allow camera, microphone, speech recognition; record video/photos while talking; `Upload`; AI transcribes speech into Overview and attaches media; then edit and share.
- View all: tap "Daily Logs" on home; filter by project (top-left); sort by log date, last updated or first updated (top-right); tap to view, edit, delete.
- App Store text also lists two-way video daily logs and offline mode (unverified in screenshots).

**Phone daily log view, November 2026** ([fig 33](img/site-visits-33-hz-phone-daily-log-2026-dark.png), shown in dark mode): back chevron, title "Daily Log", comment icon and `Edit`; `Share` button; the date ("Fri, Nov 6, 2026"); project name and site address; "Creator: <name>" with avatar; Overview text; photo thumbnails; a Weather section titled with the site address and a card (date, "Overcast", H/L in °F, precipitation); "Last modified on <date> at <time> by <name>"; and a comment bar "Tap to add comments – Use @ to mention clients or team members".

![Fig 33. Houzz Pro phone daily log view in dark mode (November 2026): Share, date, project and address, creator, Overview, photo, Weather card, last modified, "Tap to add comments". Source: YouTube 5gWb8XVtZtY at 20:40.](img/site-visits-33-hz-phone-daily-log-2026-dark.png)
*Fig 33. Houzz Pro phone daily log view in dark mode (November 2026): Share, date, project and address, creator, Overview, photo, Weather card, last modified, "Tap to add comments". Source: YouTube 5gWb8XVtZtY at 20:40.*


**June 2026 daily-log update** (press release, 16 June 2026; no screenshot, see U-35-U-37): **Two-Way Video Daily Logs** record the jobsite and the speaker at the same time, and Houzz AI transcribes the video into the project files; built-in **translation** of Messages and Daily Logs in 10 languages, automatic or manual, shown beside the original or replacing it; and an app **Offline Mode** for project information and typed or voice notes. The desktop daily-log screenshots in this section (2020 and 2024) predate this update; the November 2026 phone view postdates it but does not show the translate or video controls.

**Client portal view** (older video): the client sees the firm's logo and a left menu (Home, Messages, Financial, Timeline, Attachments, Daily Logs) and the shared logs with their photos ([fig 34](img/site-visits-34-hz-dl-client-portal.png)).

![Fig 34. Older UI (2020). Houzz Pro client portal (firm branding) with a Daily Logs menu item showing shared logs and photos. Source: YouTube x7V7cBBjV2M at 0:47.](img/site-visits-34-hz-dl-client-portal.png)
*Fig 34. Older UI (2020). Houzz Pro client portal (firm branding) with a Daily Logs menu item showing shared logs and photos. Source: YouTube x7V7cBBjV2M at 0:47.*


### 3.7 Client dashboard and project files

**Project overview (November 2026)** ([fig 35](img/site-visits-35-hz-project-overview-2026.png)): project switcher at the top of the left menu; "Planning" group (Contracts, Estimates, Takeoffs, 3D Floor Plans, Mood Boards, Selection Boards, Selections Tracker, Bids) and "Management" group (Files & Photos, Schedule, Tasks & Punchlist, Client Dashboard, Daily Logs, Client Updates…). Body: "Upcoming" with `Today`, `This Week`, `Next Week` chips and an empty state "Upcoming Due Dates / See your upcoming due dates here"; Project Profitability; Files & Photos strip with `Upload Files` and a Google Drive upload banner; Tasks & Punchlist. Right rail: status chip ("In Progress"), **Project Location** (address, map thumbnail with a `Maps ↗` link, `Edit`), Client Details, Collaborators (Managers, Team, Subcontractors, `Manage`), Dashboards (Client Dashboard "Not Shared", Subcontractor Dashboard). A dashboard preview toggles `Desktop` / `Mobile` and shows shared Daily Logs as cards ([fig 36](img/site-visits-36-hz-dashboard-preview-2026.png)).

![Fig 35. Houzz Pro desktop project overview (November 2026): Planning and Management menu (incl. Takeoffs, 3D Floor Plans, Files & Photos, Schedule, Daily Logs), Upcoming, Profitability, Files & Photos, Tasks; right rail status, Project Location map with Maps link, Client Details, Collaborators, Client/Subcontractor Dashboard share state. Source: YouTube 5gWb8XVtZtY at 24:40.](img/site-visits-35-hz-project-overview-2026.png)
*Fig 35. Houzz Pro desktop project overview (November 2026): Planning and Management menu (incl. Takeoffs, 3D Floor Plans, Files & Photos, Schedule, Daily Logs), Upcoming, Profitability, Files & Photos, Tasks; right rail status, Project Location map with Maps link, Client Details, Collaborators, Client/Subcontractor Dashboard share state. Source: YouTube 5gWb8XVtZtY at 24:40.*


![Fig 36. Houzz Pro subcontractor dashboard preview (2026) with Desktop/Mobile toggle, Daily Logs (1) card and Schedule. Source: YouTube 5gWb8XVtZtY at 14:00.](img/site-visits-36-hz-dashboard-preview-2026.png)
*Fig 36. Houzz Pro subcontractor dashboard preview (2026) with Desktop/Mobile toggle, Daily Logs (1) card and Schedule. Source: YouTube 5gWb8XVtZtY at 14:00.*



The client dashboard (shared per project) shows the **Schedule** (phases such as Rough In → Electrical, Plumbing; Framing & Drywall → Install new framing…), **Room Plans** thumbnails, **Daily Logs** as photo cards with dates ("Mon, July 29", "Wed, July 24"), and **Files & Photos** (contract and documents as file icons) ([fig 37](img/site-visits-37-hz-client-dashboard-schedule.png), [fig 38](img/site-visits-38-hz-client-dashboard-dailylogs.png)).

![Fig 37. Houzz Pro client dashboard: Schedule phases and Room Plans. Source: YouTube ehYjW8WpVFA at 0:10.](img/site-visits-37-hz-client-dashboard-schedule.png)
*Fig 37. Houzz Pro client dashboard: Schedule phases and Room Plans. Source: YouTube ehYjW8WpVFA at 0:10.*


![Fig 38. Houzz Pro client dashboard: Daily Logs photo cards with date and title, Files & Photos. Source: YouTube ehYjW8WpVFA at 0:15.](img/site-visits-38-hz-client-dashboard-dailylogs.png)
*Fig 38. Houzz Pro client dashboard: Daily Logs photo cards with date and title, Files & Photos. Source: YouTube ehYjW8WpVFA at 0:15.*


**Files & Photos tab** (feature page text): uploads from computer, Google Drive, Dropbox, OneDrive or the phone; daily-log photos and selection images land here automatically; nested folders, star, list/grid view; search and filter by name, date, type; per-file access for team, subs and client; publish photos to client and sub dashboards; comments on any file with a per-comment "client can see" choice and teammate tagging; photo markup; voice notes while taking a photo; audio notes with transcripts and AI summaries; deleted files go to a recoverable trash.

### 3.8 Time Clock with location (site check-in)

Houzz Pro's own site check-in is the **Time Clock / stopwatch**, which becomes location-aware when the app has location access.

- **Start:** home "Time Clocks" section → `Clock In` or `+`, or Create → `Clock In`. Pick project and activity/service, optional description, `Start` (help). The 2021 capture shows the form as **New Stopwatch** with required `Project` and `Service`, `Hourly Rate`, `Billable` and `Taxable` toggles, `Description` and `Start` ([fig 39](img/site-visits-39-hz-time-stopwatch-new.png)).

![Fig 39. Older UI (2021). Houzz Pro phone "New Stopwatch": Project, Service, Hourly Rate, Billable and Taxable toggles, Description, Start. Source: YouTube Xt0o66W4k08 at 0:15.](img/site-visits-39-hz-time-stopwatch-new.png)
*Fig 39. Older UI (2021). Houzz Pro phone "New Stopwatch": Project, Service, Hourly Rate, Billable and Taxable toggles, Description, Start. Source: YouTube Xt0o66W4k08 at 0:15.*

- **Running:** a green full-width timer with project and service names, a pause button, "Started on <date>", and `Add Another Stopwatch`; several clocks can run at once; on iOS running clocks appear on the lock screen ([fig 40](img/site-visits-40-hz-time-stopwatch-running.png)).

![Fig 40. Older UI (2021). Houzz Pro running stopwatch: project and service, elapsed timer, pause, "Started on", "Add Another Stopwatch". Source: YouTube Xt0o66W4k08 at 0:25.](img/site-visits-40-hz-time-stopwatch-running.png)
*Fig 40. Older UI (2021). Houzz Pro running stopwatch: project and service, elapsed timer, pause, "Started on", "Add Another Stopwatch". Source: YouTube Xt0o66W4k08 at 0:25.*

- **Stop:** `Clock Out` opens **Log Stopwatch** with date and editable `Hours`, then `Log Time`; the entry lands in Time ([fig 41](img/site-visits-41-hz-time-stopwatch-log.png)). Desktop has a stopwatch icon in the left navigation showing entries clocked out in the past 24 hours.

![Fig 41. Older UI (2021). Houzz Pro "Log Stopwatch": project, service, date, Hours, rate, toggles, Log Time. Source: YouTube Xt0o66W4k08 at 0:55.](img/site-visits-41-hz-time-stopwatch-log.png)
*Fig 41. Older UI (2021). Houzz Pro "Log Stopwatch": project, service, date, Hours, rate, toggles, Log Time. Source: YouTube Xt0o66W4k08 at 0:55.*

- **Location triggers** (help: "Geo-Location for Time Tracking on Mobile"; no screenshot, see U-33): the user allows location ("While Using the App" or, recommended, "Always"). Projects within **10 km (6 mi)** get a **"Near You"** badge and move to the top of the projects list. Within **150 m (500 ft)** of a project the app shows a clock in/out prompt in-app and, if push is on, as a push notification. "Allow Once" limits this to one session.
- The project's location comes from the Project Location card on the overview ([fig 35](img/site-visits-35-hz-project-overview-2026.png)).

### 3.9 Which Houzz screens are dated

- 2020 UI: daily-log list, create menu, editor, template, client portal, Settings tiles.
- About 2020 (old blue app): non-LiDAR measurement flow and side menu.
- 2021 UI: stopwatch screens.
- 2022 UI: LiDAR scan, Measurement Preview, 3D Floor Plans list, home Create block.
- 2024 UI: desktop daily log editor with weather; Schedule Overview.
- November 2026: project overview, phone daily log view, dashboard preview, App Store screens.
- All 3D scan/plan screenshots predate the May 2026 3D changes; all desktop daily-log screenshots predate the June 2026 daily-log update.

### 3.10 States, motion and interaction summary (Houzz Pro)

- **Loading / processing:** after a LiDAR scan a dedicated processing screen with an illustration and progress text replaces the camera ([fig 12](img/site-visits-12-hz-lidar-building-walls.png)); the 3D result shows "Loading furniture… This may take a few seconds" while assets stream ([fig 19](img/site-visits-19-hz-scan-result-3d.png)).
- **Empty states:** takeoff drawer "No Measurements Yet / Your results will show up here" with disabled header actions ([fig 23](img/site-visits-23-hz-takeoff-empty.png)). Daily-log first use shows a centred `New Daily Log` button (help text).
- **Autosave:** the daily log saves continuously and shows "Last Saved Today at <time>" ([fig 29](img/site-visits-29-hz-dl-editor-current.png)); there is no Save button in the current editor.
- **Status:** logs are Draft until sent/published ([fig 27](img/site-visits-27-hz-dl-list.png)).
- **Hover:** in the planner, hovering an end-direction arrow previews the wall change before clicking (help text).
- **Keyboard (desktop):** Esc stops wall drawing; typing a number while drawing sets the length; Space held pans in takeoffs (help text).
- **Drag:** walls and corners drag while staying connected; takeoff measurements resize by corner or mid-point dots (help text).
- **Permission-denied / errors:** not observed (no signed-in session).

## 4. Screen-by-screen walkthrough: magicplan (measurement, plan and on-site documentation)

magicplan is the leader for the "measure the site and document it" half of this module. It has two surfaces:

- **The app** (iOS and Android, phone and tablet). This is where all on-site capture happens: scanning, drawing, measuring, photos, notes and forms. Almost every screenshot below is from the iPad app, because magicplan's own tutorials are recorded on iPad. The phone differences are listed in section 5.
- **The magicplan Cloud** (cloud.magicplan.app, any browser). Used to prepare projects before the visit, build forms and fields, manage the workspace, view and export projects, and run the estimator. Desktop floor-plan editing exists only as an optional beta toggle.

Data model, in the order the app nests it: **Workspace / Team → Project → Floor → Room → Wall / Object**. Every level has the same three-tab **Details** panel (`Details`, `Photos & Notes`, `Forms`). This single pattern is the most important thing to copy: whatever the user has selected, the same panel shows that element's measurements, its own photos and notes, and the forms attached to that level.

### 4.1 Home screen (project list)

**Purpose and path.** First screen after opening the app. Bottom navigation has two items: `Projects` and `My Account` ([fig 42](img/site-visits-42-mp-ipad-home-workspace-switcher.png)).

![Fig 42. magicplan iPad home: workspace name, All / Assigned to me / Favorites / Archived tabs, New Project tile with quota, project cards with avatars, and the Switch Workspace sheet. Source: YouTube 08adEbtBamo at 0:04.](img/site-visits-42-mp-ipad-home-workspace-switcher.png)
*Fig 42. magicplan iPad home: workspace name, All / Assigned to me / Favorites / Archived tabs, New Project tile with quota, project cards with avatars, and the Switch Workspace sheet. Source: YouTube 08adEbtBamo at 0:04.*


**Layout (tablet).**
- Top-left: workspace name with a small up/down chevron (for example "Mitigation Team") and project count underneath ("3 projects"). Tapping it opens the **Switch Workspace** sheet: a radio list of workspaces with their teams indented underneath, and a disabled `Select a Workspace` button at the bottom until a choice is made ([fig 42](img/site-visits-42-mp-ipad-home-workspace-switcher.png)).
- Top-right: a cloud icon (sync state) and a `Search` field. Search covers every project the user can find in the current workspace, not only those assigned to them (help: menu structure).
- Filter tabs as pills under the header: `All`, `Assigned to me`, `Favorites`, `Archived`. A Limited-role user does not see `Assigned to me` (help: menu structure).
- Body: a grid of project cards. The first card is always a dashed **New Project** tile with a large `+`, the label "New Project" and the remaining quota for the plan ("67 left / Included in Pro 24") ([fig 42](img/site-visits-42-mp-ipad-home-workspace-switcher.png)).
- Each project card: plan thumbnail, stacked assignee avatars with a "+2" overflow, a `…` button bottom-right, the project name, the address (or "No Address") and the created date and time ("Nov 26 • 12:30 PM").
- A "New" badge appears on a card when someone has assigned the user to a project they have not opened yet (help, unverified visually).
- Favourite projects show a yellow star on the thumbnail ([fig 43](img/site-visits-43-mp-home-favorites-tab.png)).

![Fig 43. Older UI (before the 2024 redesign). magicplan home with the All tab selected; favourited cards carry a yellow star; older layout with four bottom tabs (My Projects, Community, Academy, My Account). Source: YouTube STt0GJeiJQo at 0:14.](img/site-visits-43-mp-home-favorites-tab.png)
*Fig 43. Older UI (before the 2024 redesign). magicplan home with the All tab selected; favourited cards carry a yellow star; older layout with four bottom tabs (My Projects, Community, Academy, My Account). Source: YouTube STt0GJeiJQo at 0:14.*


**Interactions.**
- Tap card → project dashboard.
- Long-press card, or tap `…` → pop-up menu with `Favorite`, `Duplicate`, `Move` (to another workspace/team) and `Archive` ([fig 44](img/site-visits-44-mp-home-long-press-menu.png)). Delete was replaced by Archive in the 2024 redesign (help: The New magicplan).

![Fig 44. Older UI (before the 2024 redesign). magicplan home (older four-tab layout): long-press menu on a project card (Favorite, Duplicate, Move, Archive). Source: YouTube STt0GJeiJQo at 0:02.](img/site-visits-44-mp-home-long-press-menu.png)
*Fig 44. Older UI (before the 2024 redesign). magicplan home (older four-tab layout): long-press menu on a project card (Favorite, Duplicate, Move, Archive). Source: YouTube STt0GJeiJQo at 0:02.*

- `Duplicate` asks for a new name, the target workspace and whether to include the project's data (photos, forms, details) or only the plan (help: duplicate project).
- Pull down on the list to refresh and sync from the cloud (help: sync, forms).
- Offline: a cloud icon on a card means the minimum data to open it is not on the device; only favourited projects are guaranteed offline (help: favorite).

**States.** The `Archived` tab lists archived projects. Its empty state is an archive-box icon, bold "Nothing archived yet." and the body "Archived projects are stored indefinitely. You can either recover them or permanently delete them at any time." ([fig 45](img/site-visits-45-mp-home-archived-empty.png)). Loading a project shows a centred spinner with "Preparing Project…" ([fig 46](img/site-visits-46-mp-preparing-project-loading.png)).

![Fig 45. magicplan Archived tab empty state: "Nothing archived yet." with explanation. Source: YouTube 08adEbtBamo at 0:06.](img/site-visits-45-mp-home-archived-empty.png)
*Fig 45. magicplan Archived tab empty state: "Nothing archived yet." with explanation. Source: YouTube 08adEbtBamo at 0:06.*


![Fig 46. magicplan loading state "Preparing Project…" when opening a project. Source: YouTube NQjuDyUnxxQ at 0:55.](img/site-visits-46-mp-preparing-project-loading.png)
*Fig 46. magicplan loading state "Preparing Project…" when opening a project. Source: YouTube NQjuDyUnxxQ at 0:55.*


### 4.2 Project dashboard (the hub for one site)

**Purpose and path.** Tap a project card. This is the page a site visit opens to. Tablet layout is two columns ([fig 47](img/site-visits-47-mp-project-dashboard-ipad.png), [fig 48](img/site-visits-48-mp-project-dashboard-closeup.png)).

![Fig 47. magicplan iPad project dashboard: description, stats, address, Forms, Files and Sharing, Favorite, Move, Duplicate, Archive; Floor Plans, Photos, Estimates, Files sections. Source: YouTube Nh5nFOrdAsk at 0:13.](img/site-visits-47-mp-project-dashboard-ipad.png)
*Fig 47. magicplan iPad project dashboard: description, stats, address, Forms, Files and Sharing, Favorite, Move, Duplicate, Archive; Floor Plans, Photos, Estimates, Files sections. Source: YouTube Nh5nFOrdAsk at 0:13.*


![Fig 48. magicplan project dashboard, a different project and build from the iPad dashboard figure (shows "Delete This Project…"): stats strip, address with map, Forms, Favorite "Make available offline", Move, Duplicate; Floor Plans, Photos with location captions, empty Estimates. Source: help.magicplan.app "The New magicplan".](img/site-visits-48-mp-project-dashboard-closeup.png)
*Fig 48. magicplan project dashboard, a different project and build from the iPad dashboard figure (shows "Delete This Project…"): stats strip, address with map, Forms, Favorite "Make available offline", Move, Duplicate; Floor Plans, Photos with location captions, empty Estimates. Source: help.magicplan.app "The New magicplan".*


**Top bar.** Back chevron, project name with a dropdown chevron ("Unit #583 ⌄"). The dropdown holds project actions (favourite, show project info). Top-right icons: help `?` and export (square with up arrow).

**Left column, top to bottom** ([fig 48](img/site-visits-48-mp-project-dashboard-closeup.png)):
1. Project description (first lines, truncated) with an `ⓘ` button that opens **Project Info**.
2. Statistics strip: "1780 sq ft Floor Area", "4824 sq ft Wall Area", "3 # Floors", "19 # Rooms", then `See All` (opens the statistics popover, 4.3).
3. Address card with a small Google map thumbnail and the street, city, state and postcode; chevron opens address editing.
4. `Forms` row (project-level forms).
5. Grey action group: `Favorite` (subtitle "Make available offline"), `Move`, `Duplicate`. Older builds also show `Files and Sharing` here ([fig 47](img/site-visits-47-mp-project-dashboard-ipad.png)).
6. Red `Delete This Project…` with subtitle "This project will be permanently deleted" (newer builds show `Archive` instead).
7. In the Cloud version the left column also shows `Assigned To`, `Created By` and `Last Modification` with avatars and times ([fig 49](img/site-visits-49-mp-cloud-project-page.png)).

![Fig 49. magicplan Cloud (browser) project page: Address, Forms, Assigned To, Created By, Last Modification, Move Project, Archive; left nav Projects, API & Integrations, Back Office. Source: YouTube aSMZVh-Q-NM at 0:07.](img/site-visits-49-mp-cloud-project-page.png)
*Fig 49. magicplan Cloud (browser) project page: Address, Forms, Assigned To, Created By, Last Modification, Move Project, Archive; left nav Projects, API & Integrations, Back Office. Source: YouTube aSMZVh-Q-NM at 0:07.*


**Right column: content sections.** Each section has a title with a chevron, a grey subtitle explaining the sort order, a `See All (n)` link at the right, a round `+` button at the left, then a horizontal strip of thumbnails:
- **Floor Plans** - "Sorted by floor level". Thumbnails labelled "Basement • Level 1", "Ground Floor", "1st Floor", each with a `…` menu (duplicate, delete floor).
- **Photos** - "Sorted by last modified". Each thumbnail is captioned with where it is attached ("Garage • Humidity / Tem…", "On This Project", "Ground Floor • Bathroom") and the time.
- **Estimates** - "Create Estimates using your floor plan data." Empty state is a row of dashed placeholder cards with a `+` ([fig 48](img/site-visits-48-mp-project-dashboard-closeup.png)).
- **Files** - "Sorted by last modified". File thumbnails carry a file-type tag (PDF, PNG, SVG) and the file name, for example "Unit#583-Water(copy)" ([fig 50](img/site-visits-50-mp-project-dashboard-files-row.png)).

![Fig 50. magicplan dashboard Files section with file-type tags (ESX, FML) and file names. Source: YouTube Nh5nFOrdAsk at 0:48.](img/site-visits-50-mp-project-dashboard-files-row.png)
*Fig 50. magicplan dashboard Files section with file-type tags (ESX, FML) and file names. Source: YouTube Nh5nFOrdAsk at 0:48.*


**Activity feed and assignees.** Current builds add an `Assignees` section (tap to see and add teammates) and an activity feed with comments and @mentions (requires internet). The feed records: project created/archived/recovered/moved/reassigned, assignee added/removed, floor plan added/updated, photos or videos added, files added/updated/deleted, photo export generated, plan export generated or updated, access requests submitted/declined/expired, and comments. Comments cannot be edited or deleted, have no threads, reactions, attachments, filter, search or export. Mentioned teammates get a mention email; other assignees get a new-comment email; the author gets none (help: activity feed; not seen in a screenshot, see Unevidenced list).

**Read-only state.** A project the user is not assigned to may open read-only with a banner and a `Request access` button (help: menu structure).

### 4.3 Project Info and Statistics

**Project Info** opens full-screen from the `ⓘ` ([fig 51](img/site-visits-51-mp-project-info.png)). Grouped rows:

![Fig 51. magicplan Project Info: Project Name, Project Description, Author, Project creation date, Living Area Calculation, + New Field. Source: YouTube Nh5nFOrdAsk at 0:04.](img/site-visits-51-mp-project-info.png)
*Fig 51. magicplan Project Info: Project Name, Project Description, Author, Project creation date, Living Area Calculation, + New Field. Source: YouTube Nh5nFOrdAsk at 0:04.*

- `Project Name` (right-aligned value, editable), `Project Description` (multi-line).
- Section "General": `Author`, `Project creation date` (date chip with calendar icon, for example "August 27, 2024"), `Living Area Calculation` (disclosure).
- Section with `+ New Field` and grey help text "Collect important information and improve your reports by creating your own fields." (custom fields, 6.2).
- Older builds also show `Address` and a "Project Details → Status: Select" row.

`Living Area Calculation` lets the user include or exclude interior and exterior walls, set a minimum ceiling height for a room to count, and set the percentage of each room type that counts (help: floor-plan editor FAQ).

**Statistics popover** ([fig 52](img/site-visits-52-mp-statistics-popover.png)): title "Statistics", close `×`, segmented control `Rooms` | `Objects`. Under "Summary": `Floors`, `Rooms`, `Doors`, `Windows`, `Ground surface with all walls`, `Ground surface with interior walls`, `Ground surface without walls`, `Walls with openings`, `Walls without openings`, `Ceiling perimeter`, and more on scroll; every value has an `ⓘ` that explains how it is calculated. The `Objects` tab lists the count of each object type (no dimensions). Help definitions:

![Fig 52. magicplan Statistics popover with Rooms/Objects tabs and summary figures with info icons. Source: help.magicplan.app "The New magicplan".](img/site-visits-52-mp-statistics-popover.png)
*Fig 52. magicplan Statistics popover with Rooms/Objects tabs and summary figures with info icons. Source: help.magicplan.app "The New magicplan".*

- Ground surface with all walls = footprint to the outside of exterior walls.
- Ground surface with interior walls = to the inside face of exterior walls.
- Ground surface without walls = usable floor, excluding all walls and structural objects.
- Walls with / without openings = interior wall area including / excluding doors and windows.
- Ceiling perimeter = total interior wall length; Ground perimeter = the same minus door widths.
- Above grade, below grade and total living area; Volume (help: statistics meaning).

The same figures appear per floor, per room (strip of "55.1 sq ft Floor Area · 220 sq ft Wall Area · 27' 5 3/4" Perimeter · 441 ft³ Volume · See All", [fig 53](img/site-visits-53-mp-room-selected-details.png)) and in the Statistics export (4.17).

![Fig 53. magicplan room selected: corner handles, feet-inch-fraction dimensions, actions Insert / Set Size / Edit Layout / Duplicate / Delete, Details panel (stats, ceiling height, living area %, floor, room type, name, colour, Flooring field), undo/redo, floor and 2D View pickers. Source: YouTube -2OWnbXR76c at 0:07.](img/site-visits-53-mp-room-selected-details.png)
*Fig 53. magicplan room selected: corner handles, feet-inch-fraction dimensions, actions Insert / Set Size / Edit Layout / Duplicate / Delete, Details panel (stats, ceiling height, living area %, floor, room type, name, colour, Flooring field), undo/redo, floor and 2D View pickers. Source: YouTube -2OWnbXR76c at 0:07.*


### 4.4 Add a floor

From the dashboard `+` next to Floor Plans, an **Add Floor** sheet opens ([fig 54](img/site-visits-54-mp-add-floor-picker.png)). It has two groups: "Most common" (the next logical floors, for example "3rd Floor", "4th Floor") and "Other floors" ("Basement • Level 3", "Basement • Level 2", "Semi-Basement", "Higher Ground Floor", "5th Floor" … "9th Floor"). Tapping one creates the floor and opens the empty floor editor. Floors can later be renamed (`Floor Name` field), duplicated, deleted, or copied to another project.

![Fig 54. magicplan "Add Floor" sheet: Most common and Other floors lists. Source: YouTube uRZs3znaB-I at 0:02.](img/site-visits-54-mp-add-floor-picker.png)
*Fig 54. magicplan "Add Floor" sheet: Most common and Other floors lists. Source: YouTube uRZs3znaB-I at 0:02.*


### 4.5 Floor-level editor

**Layout (tablet)** ([fig 55](img/site-visits-55-mp-floor-editor-forms-empty.png), [fig 56](img/site-visits-56-mp-floor-details-panel.png)):

![Fig 55. magicplan floor editor with rooms and areas; Forms tab empty state "No forms yet." with Learn more. Source: YouTube Nh5nFOrdAsk at 0:31.](img/site-visits-55-mp-floor-editor-forms-empty.png)
*Fig 55. magicplan floor editor with rooms and areas; Forms tab empty state "No forms yet." with Learn more. Source: YouTube Nh5nFOrdAsk at 0:31.*


![Fig 56. magicplan floor selected: Details tab with stats, Ceiling Height, Interior/Exterior Wall Thickness, Floor Name, + New Field. Source: YouTube -2OWnbXR76c at 0:02.](img/site-visits-56-mp-floor-details-panel.png)
*Fig 56. magicplan floor selected: Details tab with stats, Ceiling Height, Interior/Exterior Wall Thickness, Floor Name, + New Field. Source: YouTube -2OWnbXR76c at 0:02.*

- Top bar: back chevron plus a plan icon, then the current selection title ("Ground Floor", or "Bathroom" with "Ground Floor" as subtitle when a room is selected). Right: share/export icon and a blue `ⓘ` that opens or closes the Details panel.
- Canvas: dotted grid; rooms drawn as thick black walls with the room name and area centred ("Workshop 143.90 sq ft"). Doors show their swing arc; stairs show treads and an arrow. Objects with attached photos/notes carry a yellow paper-clip bubble.
- Undo / redo pair at the top-right of the canvas (tablet). On phone they sit top-left (help: undo).
- Left floating action column (context-sensitive, see 4.8-4.12). With nothing selected: `+ Insert` (with a small chevron) and `Rotate`.
- Bottom-left pill controls: floor switcher ("Ground Floor ⌃⌄") and view switcher ("2D View ⌃⌄"; options 2D, 3D, and Elevation View when a wall is selected).
- Right Details panel (≈ 30 % width) with the three tabs.

**Floor Details tab** ([fig 56](img/site-visits-56-mp-floor-details-panel.png)): statistics strip ("770 sq ft · 2140 sq ft · 6171 ft³ · 8 # Rooms · See All"), "Dimensions": `Ceiling Height` (8'), `Interior Wall Thickness` (4 3/4"), `Exterior Wall Thickness` (9 3/4"); "General": `Floor Name` (placeholder "Add Text"); `+ New Field`. Wall thickness can only be set per floor, not per wall or room (help).

**Forms tab, empty state** ([fig 55](img/site-visits-55-mp-floor-editor-forms-empty.png)): a small document icon, bold "No forms yet.", body text about reducing paperwork with report templates, forms, questionnaires and checklists, and a `Learn more ↗` link.

**Insert menu** ([fig 57](img/site-visits-57-mp-insert-menu.png)): tapping `+ Insert` opens a popover with `Room`, `Object`, `Note`, `Photo`, `Form`, each with an icon at the right.

![Fig 57. magicplan "+ Insert" popover: Room, Object, Note, Photo, Form. Source: YouTube D2AP1XiaRC8 at 0:01.](img/site-visits-57-mp-insert-menu.png)
*Fig 57. magicplan "+ Insert" popover: Room, Object, Note, Photo, Form. Source: YouTube D2AP1XiaRC8 at 0:01.*


### 4.6 Add a room: choosing the capture method

`Insert → Room` opens **Add a room** ([fig 58](img/site-visits-58-mp-add-a-room-methods.png)): a back chevron and a list of methods, each with an icon, a bold title and one-line explanation:

![Fig 58. Older UI (about 2023). magicplan "Add a room": Start Auto-Scan, Start Manual-Scan, Add a square room, Define corners, Import and draw, each with a one-line explanation. Source: YouTube 9hG0eAS8gfw at 0:25.](img/site-visits-58-mp-add-a-room-methods.png)
*Fig 58. Older UI (about 2023). magicplan "Add a room": Start Auto-Scan, Start Manual-Scan, Add a square room, Define corners, Import and draw, each with a one-line explanation. Source: YouTube 9hG0eAS8gfw at 0:25.*

- `Start Auto-Scan` - "Scan multiple rooms and objects in one session using LiDAR" (iOS with LiDAR only).
- `Start Manual-Scan` - "Manually scan a single room and add objects" (iOS with ARKit).
- `Add a square room` - "Start with a rectangular shaped room in the editor".
- `Define corners` (renamed `Draw Room` in later builds) - "Draw a free-form room by marking corner in the editor".
- `Import and draw` - "Load the image of an existing plan and trace it".

A later build shows the list as "Add Room - Choose a method" with `Manual-Scan`, `Add Square Room` ("Start with a template. Then tweak the shape."), `Draw Room` ("…points to build the room shape"), `Add Filler…` ("…fill the space between rooms") and a dismissible "DID YOU KNOW?" tip at the bottom: on a LiDAR-capable device you can scan several rooms in one session and furniture is detected automatically ([fig 59](img/site-visits-59-mp-add-room-methods-newer.png)). On Android only the non-scan methods appear (help: Android).

![Fig 59. magicplan newer "Add Room" list: Manual-Scan, Add Square Room, Draw Room, Add Filler…, and a "Did you know?" tip about multi-room LiDAR scanning. Source: YouTube -3eLaK11vko at 0:06.](img/site-visits-59-mp-add-room-methods-newer.png)
*Fig 59. magicplan newer "Add Room" list: Manual-Scan, Add Square Room, Draw Room, Add Filler…, and a "Did you know?" tip about multi-room LiDAR scanning. Source: YouTube -3eLaK11vko at 0:06.*


After picking a method the user picks a **room type** in **Select Room Type** with a `Residential` | `Commercial` segmented control ([fig 60](img/site-visits-60-mp-select-room-type-residential.png), [fig 61](img/site-visits-61-mp-select-room-type-commercial.png)). Residential list includes Kitchen, Dining Room, Living Room, Bedroom, Bathroom, Balcony, `See more` (expands to Laundry Room, Playroom, Cellar, Den, Workshop, Stairway, Storage, Furnace Room, Toilet, Vestibule, Deck, Patio…). Commercial includes Private Office, Shared Office, Open Space, Meeting Room, Conference Room, Reception, Kitchenette, Cafeteria, Hall, Closet, Balcony. The room type sets the default room name and the living-area percentage.

![Fig 60. magicplan "Select Room Type" with Residential/Commercial switch, common residential types and See more. Source: YouTube D2AP1XiaRC8 at 0:05.](img/site-visits-60-mp-select-room-type-residential.png)
*Fig 60. magicplan "Select Room Type" with Residential/Commercial switch, common residential types and See more. Source: YouTube D2AP1XiaRC8 at 0:05.*


![Fig 61. magicplan "Select Room Type", Commercial list (Private Office, Shared Office, Open Space, Meeting Room…). Source: YouTube D2AP1XiaRC8 at 0:14.](img/site-visits-61-mp-select-room-type-commercial.png)
*Fig 61. magicplan "Select Room Type", Commercial list (Private Office, Shared Office, Open Space, Meeting Room…). Source: YouTube D2AP1XiaRC8 at 0:14.*


**Add a square room** drops a rectangular room in the middle of the canvas with blue dimension labels on all sides and a toast at the bottom: "Tap outside the plan to exit the room." ([fig 62](img/site-visits-62-mp-square-room-created.png)).

![Fig 62. magicplan square room just added, dimensions on all sides, toast "Tap outside the plan to exit the room." Source: YouTube D2AP1XiaRC8 at 0:18.](img/site-visits-62-mp-square-room-created.png)
*Fig 62. magicplan square room just added, dimensions on all sides, toast "Tap outside the plan to exit the room." Source: YouTube D2AP1XiaRC8 at 0:18.*


**Draw Room** opens a full-screen drawing mode titled "Draw Room" with the subtitle "Close the shape to save", a `Cancel` link top-left and undo/redo top-right. Existing rooms show in light grey for reference. Each tap places a corner; a blue crosshair marks the last point; a thick line joins the points; closing the shape on the first corner saves the room ([fig 63](img/site-visits-63-mp-draw-room-mode.png)). Grid tiles equal 1 m² in metric and 9 sq ft in imperial (help).

![Fig 63. magicplan Draw Room mode: Cancel, "Close the shape to save", corner crosshair, other rooms greyed. Source: YouTube -3eLaK11vko at 0:14.](img/site-visits-63-mp-draw-room-mode.png)
*Fig 63. magicplan Draw Room mode: Cancel, "Close the shape to save", corner crosshair, other rooms greyed. Source: YouTube -3eLaK11vko at 0:14.*


**Import and draw** asks for a photo or a JPG from the library, then shows "Import & Draw - Place the scale on a known dimension" with a blue dotted measuring bar with two handles, `Hide image` at the top-left and `Done` at the top-right ([fig 64](img/site-visits-64-mp-import-draw-set-scale.png)). After `Done` the user enters the real length (or measures it with a laser). The scale cannot be changed later. Rooms are then added on top of the image with Square Room or Draw Room; `Hide image` / `Show image` controls whether the image appears in exports.

![Fig 64. magicplan Import & Draw: imported plan image, two-handle scale bar, "Place the scale on a known dimension", Hide image, Done. Source: YouTube kPJKRtuVkUE at 0:12.](img/site-visits-64-mp-import-draw-set-scale.png)
*Fig 64. magicplan Import & Draw: imported plan image, two-handle scale bar, "Place the scale on a known dimension", Hide image, Done. Source: YouTube kPJKRtuVkUE at 0:12.*


**Filler rooms/walls** fill gaps between assembled rooms (closets, corridors missed by a scan).

### 4.7 Scanning (iOS)

**Auto-Scan (LiDAR).** Before recording, a full-screen camera view shows "For best results…" tips: turn on the lights, stop the scan after every room and stay on the same floor, close all doors, use Manual AR Scan for open plans, avoid more than about 2000 sq ft per session; a red record button and `Begin` sit at the right ([fig 65](img/site-visits-65-mp-autoscan-tips.png)). While scanning, white lines trace detected walls; walls turn green when captured; a white shutter button takes photos that are pinned to the location on the plan; `2D` / `3D` buttons toggle a live mini-map ([fig 66](img/site-visits-66-mp-autoscan-phone-in-use.png)). Tapping record again ends a room and shows a review: green walls are good, orange walls were not captured. If the room cannot be closed a **Preview** dialog shows a red alert icon, "Room shape is not closed", body "No closed room detected. This room may not be imported in the final floor.", a red `Confirm Scan anyway` button and a `Discard & Rescan` link ([fig 67](img/site-visits-67-mp-autoscan-room-not-closed.png)). After `Done`, a **Configure Floor Plan** screen offers `Include Objects` (Plumbing Fixtures, Appliances, Furniture) with "Remember my choices", and `Session Replay` (save a video recording of the scan), then `Generate Floor Plan` (help).

![Fig 65. magicplan Auto-Scan "For best results…" tips before recording. Source: help.magicplan.app "Scan a Floor Plan with LiDAR Auto-Scan".](img/site-visits-65-mp-autoscan-tips.png)
*Fig 65. magicplan Auto-Scan "For best results…" tips before recording. Source: help.magicplan.app "Scan a Floor Plan with LiDAR Auto-Scan".*


![Fig 66. Marketing video. magicplan Auto-Scan being used on an iPhone in a room (live camera view with shutter controls). Source: YouTube X-ve8VZqyGg at 0:33.](img/site-visits-66-mp-autoscan-phone-in-use.png)
*Fig 66. Marketing video. magicplan Auto-Scan being used on an iPhone in a room (live camera view with shutter controls). Source: YouTube X-ve8VZqyGg at 0:33.*


![Fig 67. magicplan scan Preview dialog "Room shape is not closed" with Confirm Scan anyway and Discard & Rescan. Source: help.magicplan.app "Scan a Floor Plan with LiDAR Auto-Scan".](img/site-visits-67-mp-autoscan-room-not-closed.png)
*Fig 67. magicplan scan Preview dialog "Room shape is not closed" with Confirm Scan anyway and Discard & Rescan. Source: help.magicplan.app "Scan a Floor Plan with LiDAR Auto-Scan".*


**Manual-Scan.** Calibration prompt "Move iPad to start" with an animated device-over-floor illustration ([fig 68](img/site-visits-68-mp-manualscan-move-ipad-to-start.png)), then point at the feet and the ceiling. *Wall Mode* (LiDAR) detects walls, doors, windows and outlets as the camera points at them, each turning green with a check. *Corner Mode* (AR) places corners on the floor with a green indicator and a white grid, then the user sets the ceiling height by sliding the grid up, then taps doors and windows; `Exit AR` → "Yes, I'm sure" builds the room. Undo is top-right; a camera button takes photos during the scan (help).

![Fig 68. magicplan Manual-Scan calibration "Move iPad to start". Source: YouTube vaIgKaWI9hI at 0:53.](img/site-visits-68-mp-manualscan-move-ipad-to-start.png)
*Fig 68. magicplan Manual-Scan calibration "Move iPad to start". Source: YouTube vaIgKaWI9hI at 0:53.*


### 4.8 Room selected: editing and measuring

Tapping a room selects it (blue outline, four white corner handles, blue dimension chains outside every wall) ([fig 53](img/site-visits-53-mp-room-selected-details.png)).

**Left action column for a room:** `+ Insert`, `Set Size`, `Edit Layout`, `Duplicate` (with chevron), red `Delete…`. In `Edit Layout`, the column changes to `Insert`, `Merge Rooms`, `Duplicate`, `Delete…`, the room gets green corner indicators and a blue four-way move handle, and it can be dragged to snap against neighbours ([fig 69](img/site-visits-69-mp-merge-rooms-mode.png), [fig 70](img/site-visits-70-mp-assemble-snap-indicators.png)). In Merge mode, rooms that can merge show a green arrow; tapping it merges the two (help).

![Fig 69. magicplan Edit Layout: room with green corner indicators and move handle; action column shows Merge Rooms. Source: YouTube -2OWnbXR76c at 0:16.](img/site-visits-69-mp-merge-rooms-mode.png)
*Fig 69. magicplan Edit Layout: room with green corner indicators and move handle; action column shows Merge Rooms. Source: YouTube -2OWnbXR76c at 0:16.*


![Fig 70. magicplan assembling rooms: dragged room snapping with green indicators. Source: YouTube sOGIZIr2rHE at 0:19.](img/site-visits-70-mp-assemble-snap-indicators.png)
*Fig 70. magicplan assembling rooms: dragged room snapping with green indicators. Source: YouTube sOGIZIr2rHE at 0:19.*


**Room Details tab** ([fig 53](img/site-visits-53-mp-room-selected-details.png)): statistics strip; "Dimensions": `Ceiling Height` (stepper value "8'"), `Living Area (%)` ("100"); "General": `Floor` ("Ground Floor ›"), `Room type` ("Bathroom ›"), `Room name` (free text), `Room color` (colour dropdown); "Room Data": custom fields such as `Flooring` ("Add Text") and `Air Movers Needed`; `Toggle Debug` in small grey text at the bottom.

**Dimension labels.** Every wall length is shown in blue in feet, inches and fractions to 1/4" ("8' 9 1/4"", "2' 7 1/2"") or in metres to two decimals ("2.61", "0.70") depending on units ([fig 71](img/site-visits-71-mp-set-distance.png)). Tapping a blue label opens **Change Measurement** ([fig 72](img/site-visits-72-mp-change-measurement-popup.png)):

![Fig 71. magicplan Set Distance on an object in metric units: highlighted corners, bottom hint "Tap highlighted corners or edges to create dimensions", Done. Source: YouTube wl3JOdnGnAI at 0:07.](img/site-visits-71-mp-set-distance.png)
*Fig 71. magicplan Set Distance on an object in metric units: highlighted corners, bottom hint "Tap highlighted corners or edges to create dimensions", Done. Source: YouTube wl3JOdnGnAI at 0:07.*


![Fig 72. magicplan "Change Measurement" popup: Change Unit…, Laser, Reset, "Pick a value or use laser measure", feet/inch/fraction wheels, Apply. Source: YouTube -2OWnbXR76c at 0:25.](img/site-visits-72-mp-change-measurement-popup.png)
*Fig 72. magicplan "Change Measurement" popup: Change Unit…, Laser, Reset, "Pick a value or use laser measure", feet/inch/fraction wheels, Apply. Source: YouTube -2OWnbXR76c at 0:25.*

- Header "Change Measurement", subtitle with the current unit and a `Change Unit…` link, close `×`.
- Two buttons: `Laser` (connect a Bluetooth meter) and `Reset`.
- Hint "Pick a value or use laser measure".
- Three picker wheels: feet, inches, fraction (for example 0' · 4" · 3/4"). In metric a single value wheel.
- Black full-width `Apply` button (or `Next` when chaining several walls).
- A manually set dimension becomes **locked** (lock icon beside it) and will not change when other walls move; `Unlock` is offered in the same popup; dragging a locked wall asks to `Confirm` unlocking (help).

**Change Units** ([fig 73](img/site-visits-73-mp-change-units.png)): `Metric` | `Feet` | `Inches` segmented control; a precision wheel (1/2", 1/4", 1/8", 1/16"); blue `Apply Changes`. Units are **workspace-wide**, not per project: the same setting is in My Account → App Preferences → Units, it applies to every project in the workspace, it cannot be changed in the Cloud, and existing plans may need an edit to pick up the change (help: change units). The help names the metric option only as "Metric"; the captures show metres to two decimals.

![Fig 73. magicplan "Change Units": Metric/Feet/Inches switch, precision wheel, Apply Changes. Source: YouTube DsE10xp7w8o at 0:21.](img/site-visits-73-mp-change-units.png)
*Fig 73. magicplan "Change Units": Metric/Feet/Inches switch, precision wheel, Apply Changes. Source: YouTube DsE10xp7w8o at 0:21.*


**Wall selected** ([fig 74](img/site-visits-74-mp-wall-selected.png)): the wall turns blue with a diamond drag handle in the middle and small triangles marking split points. Left column: `+ Insert`, `Add Corner`, `Add Wall`, `Split Room`, `Delete…`. Wall Details: `Length` ("13' 10 1/2""), "Settings": `Display elevation in report` (toggle), `Load bearing wall` (toggle), `+ New Field`.

![Fig 74. magicplan wall selected: blue wall with drag handle and split markers; actions Insert, Add Corner, Add Wall, Split Room, Delete; Wall details Length, Display elevation in report, Load bearing wall. Source: YouTube zONaetyvfz0 at 0:35.](img/site-visits-74-mp-wall-selected.png)
*Fig 74. magicplan wall selected: blue wall with drag handle and split markers; actions Insert, Add Corner, Add Wall, Split Room, Delete; Wall details Length, Display elevation in report, Load bearing wall. Source: YouTube zONaetyvfz0 at 0:35.*

- `Add Corner` inserts a corner at the triangle position so the wall can bend.
- `Split Room` divides the room at the marker ([fig 75](img/site-visits-75-mp-split-room-markers.png)).

![Fig 75. magicplan wall with a split marker before Split Room. Source: YouTube OMVLjm23wGo at 0:04.](img/site-visits-75-mp-split-room-markers.png)
*Fig 75. magicplan wall with a split marker before Split Room. Source: YouTube OMVLjm23wGo at 0:04.*

- `Add Wall` adds a partial wall attached at that point; it can be dragged, pinched to resize or given an exact length ([fig 76](img/site-visits-76-mp-partial-wall.png)).

![Fig 76. magicplan partial wall added from a point on the wall. Source: YouTube PcO4TwfkEvs at 0:10.](img/site-visits-76-mp-partial-wall.png)
*Fig 76. magicplan partial wall added from a point on the wall. Source: YouTube PcO4TwfkEvs at 0:10.*

- Dragging a corner creates an angled wall; dragging a wall moves it and keeps it attached.

**Diagonal.** Tap a corner → `Set Diagonal` → tap the opposite corner; a diagonal line with its own blue length label appears and can be set by laser. Used to square up rooms that are not rectangles; lock wall lengths first ([fig 77](img/site-visits-77-mp-diagonal-measurement.png)).

![Fig 77. Older UI (about 2023). magicplan diagonal measurement drawn corner to corner with its length. Source: YouTube Oa9u8XcnTh8 at 0:13.](img/site-visits-77-mp-diagonal-measurement.png)
*Fig 77. Older UI (about 2023). magicplan diagonal measurement drawn corner to corner with its length. Source: YouTube Oa9u8XcnTh8 at 0:13.*


**Elevation View.** With a wall selected, the view switcher offers `Elevation View`. The wall is shown face-on with the neighbouring walls in perspective at each side; wall objects (doors, windows, cabinets, a crib in the example) can be dragged along and up the wall; dimension chains show offsets from each end and from the floor; arrows at each side move to the next wall ([fig 78](img/site-visits-78-mp-elevation-view.png)).

![Fig 78. magicplan Elevation View of one wall with an object placed and dimensioned, "Elevation View" picker. Source: YouTube y6-WDt32J7k at 0:11.](img/site-visits-78-mp-elevation-view.png)
*Fig 78. magicplan Elevation View of one wall with an object placed and dimensioned, "Elevation View" picker. Source: YouTube y6-WDt32J7k at 0:11.*


**Laser meters (PrecisionLink).** In Change Measurement, `Laser` opens **Connect Laser Measures**: "My Devices" (empty state "No Bluetooth Devices"), "Nearby Devices" (each with model name, serial and a `Connect` button that becomes "Connecting…"), and `Learn how to use lasers ↗` ([fig 79](img/site-visits-79-mp-connect-laser.png)). Supported brands listed in help: Bosch, DeWalt, Leica DISTO, Mileseey, Stabila, Stanley, Hilti, Johnson Level, and REEKON digital tapes. After connection, pressing the laser's button fills the current field and moves to the next.

![Fig 79. magicplan "Connect Laser Measures": My Devices ("No Bluetooth Devices"), Nearby Devices with Connect / Connecting…, "Learn how to use lasers". Source: YouTube pcz_r36ENE0 at 0:03.](img/site-visits-79-mp-connect-laser.png)
*Fig 79. magicplan "Connect Laser Measures": My Devices ("No Bluetooth Devices"), Nearby Devices with Connect / Connecting…, "Learn how to use lasers". Source: YouTube pcz_r36ENE0 at 0:03.*


**Ceiling height** is set per floor (applies to all rooms) or per room (overrides the floor). Default 8 ft / 2.44 m; a non-default height is printed in PDFs and shows as "wall height" in statistics. Sloped or vaulted ceilings are not supported (help).

### 4.9 Objects (doors, windows, fixtures, furniture)

`Insert → Object` opens **All Objects** ([fig 80](img/site-visits-80-mp-object-library.png)): `Edit` (top-left, to hide/show categories), title, close `×`, a `Search` field, a dismissible "DID YOU KNOW? You can now tap & hold to drag and drop the objects directly onto the canvas." tip, and categories with item counts: Company Objects 8, Annotations 25, COVID-19 Response 15, Doors 17, Windows 15, Structural 28, Plumbing 42, Appliances 28, Kitchen Cabinets 31, Furniture 136, Electrical 87, Outdoors 60, HVAC…; more below (Garage, Fire & Safety, Restoration, Medical, School, Office, Alarm & Security, Retail, Flat Roof). Some categories need a higher plan.

![Fig 80. magicplan "All Objects" library: Edit, Search, drag-and-drop tip, categories with counts. Source: YouTube zONaetyvfz0 at 0:08.](img/site-visits-80-mp-object-library.png)
*Fig 80. magicplan "All Objects" library: Edit, Search, drag-and-drop tip, categories with counts. Source: YouTube zONaetyvfz0 at 0:08.*


- Floor objects move freely and rotate with a curved arrow; wall objects snap to walls and cut openings that are deducted in statistics.
- **Object selected** ([fig 81](img/site-visits-81-mp-object-details.png)): left column `+ Insert`, `Set Distance`, `Duplicate`, `Delete…`. Details: `Width`, `Depth`, `Height` (each a stepper chip such as "4' 11""), `Distance to Floor` for wall objects, link `Apply measures to…` (apply the same size to other chosen objects), an `Include in PDF` toggle ("The dimensions above will not be included in a PDF export." when off; turning it on adds a yellow bubble on the object), "Settings": `Display Label` ("Never ›"), `Mirror Object` for asymmetric items, `+ New Field`.

![Fig 81. magicplan object selected: Set Distance action; Width, Depth, Height, Apply measures to…, Include in PDF, Display Label. Source: YouTube q2qI0fEBR_w at 0:07.](img/site-visits-81-mp-object-details.png)
*Fig 81. magicplan object selected: Set Distance action; Width, Depth, Height, Apply measures to…, Include in PDF, Display Label. Source: YouTube q2qI0fEBR_w at 0:07.*

- Pinch with two fingers to resize; drag to move.
- **Set Distance** shows a bottom bar "Done · Tap highlighted corners or edges to create dimensions"; the object's corners and nearby walls highlight; tapping two creates a blue distance dimension that can be edited or measured by laser ([fig 71](img/site-visits-71-mp-set-distance.png)).
- Doors and windows detected by a scan can be changed with `Swap`.

### 4.10 Details panel on phone

On a phone there is no side panel. The selected element's name sits in a bottom bar; swiping it up opens a bottom sheet with the same `Details` | `Photos & Notes` | `Forms` tabs ([fig 82](img/site-visits-82-mp-phone-details-access.png), [fig 83](img/site-visits-83-mp-phone-details-sheet.png)). The insert and rotate actions sit in the bottom bar. The App Store screenshot shows the same "1st Floor" sheet with a 3×2 photo grid (first cell is a `+`, last is `See All`) and a Notes box ([fig 84](img/site-visits-84-mp-phone-floor-photos-notes.png)).

![Fig 82. magicplan iPhone floor editor; swipe up the bottom bar to open Details. Source: help.magicplan.app "The New magicplan".](img/site-visits-82-mp-phone-details-access.png)
*Fig 82. magicplan iPhone floor editor; swipe up the bottom bar to open Details. Source: help.magicplan.app "The New magicplan".*


![Fig 83. magicplan iPhone Details bottom sheet with Details / Photos & Notes / Forms tabs. Source: help.magicplan.app "The New magicplan".](img/site-visits-83-mp-phone-details-sheet.png)
*Fig 83. magicplan iPhone Details bottom sheet with Details / Photos & Notes / Forms tabs. Source: help.magicplan.app "The New magicplan".*


![Fig 84. magicplan iPhone floor Photos & Notes sheet with photo grid, See All and Notes. Source: App Store.](img/site-visits-84-mp-phone-floor-photos-notes.png)
*Fig 84. magicplan iPhone floor Photos & Notes sheet with photo grid, See All and Notes. Source: App Store.*


### 4.11 Photos and notes attached to a place

Every level (project, floor, room, wall, object) has a `Photos & Notes` tab ([fig 85](img/site-visits-85-mp-room-photos-notes-tab.png)): a "Photos" grid whose first cell is a `+`, then thumbnails; a "Notes" box with placeholder "Add notes here". Tapping the notes box opens an **Add Text** sheet with `Cancel`, title, `Save`, a text area ("Type something…") and the keyboard with dictation ([fig 86](img/site-visits-86-mp-add-text-note.png)). Adding a photo or note to an object shows the yellow paper-clip bubble on the plan.

![Fig 85. magicplan room Photos & Notes tab: photo grid with + and "Add notes here". Source: YouTube zONaetyvfz0 at 0:19.](img/site-visits-85-mp-room-photos-notes-tab.png)
*Fig 85. magicplan room Photos & Notes tab: photo grid with + and "Add notes here". Source: YouTube zONaetyvfz0 at 0:19.*


![Fig 86. magicplan "Add Text" sheet for a note with Cancel/Save and keyboard. Source: YouTube zONaetyvfz0 at 0:13.](img/site-visits-86-mp-add-text-note.png)
*Fig 86. magicplan "Add Text" sheet for a note with Cancel/Save and keyboard. Source: YouTube zONaetyvfz0 at 0:13.*


**Capture flow.**
1. `+` → `Camera` ("Take Photo") or `Photo Library` ("Choose Photo") ([fig 87](img/site-visits-87-mp-add-photo-source-menu.png)). First use triggers the iOS permission prompt ([fig 88](img/site-visits-88-mp-camera-permission.png)).

![Fig 87. magicplan Photos "+" popover: Camera (Take Photo) and Photo Library (Choose Photo). Source: YouTube awP89G3BXLg at 0:01.](img/site-visits-87-mp-add-photo-source-menu.png)
*Fig 87. magicplan Photos "+" popover: Camera (Take Photo) and Photo Library (Choose Photo). Source: YouTube awP89G3BXLg at 0:01.*


![Fig 88. magicplan iOS camera permission prompt on first use. Source: YouTube Nt36GCqgD6Q at 0:13.](img/site-visits-88-mp-camera-permission.png)
*Fig 88. magicplan iOS camera permission prompt on first use. Source: YouTube Nt36GCqgD6Q at 0:13.*

2. In-app camera: lens switch, zoom, focus, aspect ratio, `Torch` (keeps the light on), settings for `Timestamp` overlay, `GPS Coordinates` overlay and resolution; `Photo` / `Video` mode switch (video max 5 minutes, 500 MB); a paper-clip chooser above the shutter to change what the photo attaches to.
3. `Next` opens **Review** ("1 of n"): `Cancel` top-left, yellow `Save All` top-right, the photo, an **Attach To…** card (Project, or any floor thumbnail) and the current attachment "On This Project ⌃⌄" with file size and format ("1890 × 1106 • 509.93 KB • JPG"), and four round buttons `Caption`, `Edit`, `Markup`, red `Delete…` ([fig 89](img/site-visits-89-mp-photo-review-attach-to.png)).

![Fig 89. magicplan photo Review: Save All, "Attach To…" (Project or a floor), current attachment, size/format, Caption, Edit, Markup, Delete. Source: YouTube awP89G3BXLg at 0:07.](img/site-visits-89-mp-photo-review-attach-to.png)
*Fig 89. magicplan photo Review: Save All, "Attach To…" (Project or a floor), current attachment, size/format, Caption, Edit, Markup, Delete. Source: YouTube awP89G3BXLg at 0:07.*

4. **Markup** (title "Annotate"): tools `Sharpie`, `Arrow`, `Text`, `Rectangle`, `Eraser`, `Path`, `Line`, `Ellipse`, plus `Redact` (pixelate). Above the tools: `Fill color`, `Line color`, `Line width` (dropdown, "Medium small"), `Corner radius` (5 %) ([fig 90](img/site-visits-90-mp-photo-annotate-tools.png)).

![Fig 90. magicplan photo Annotate: Sharpie, Arrow, Text, Rectangle, Eraser, Path, Line, Ellipse; fill/line colour, line width, corner radius. Source: YouTube 97m-Hq4f83c at 0:26.](img/site-visits-90-mp-photo-annotate-tools.png)
*Fig 90. magicplan photo Annotate: Sharpie, Arrow, Text, Rectangle, Eraser, Path, Line, Ellipse; fill/line colour, line width, corner radius. Source: YouTube 97m-Hq4f83c at 0:26.*

5. **Edit**: `Crop`, `Rotate`, `Flip`, `Scale`, and **Finetune** sliders `Brightness`, `Contrast`, `Saturation`, `Exposure`, `Temperature`, `Gamma`, `Clarity`, `Vignette` with a ruler-style slider and numeric value ([fig 91](img/site-visits-91-mp-photo-finetune.png)).

![Fig 91. magicplan photo Finetune sliders: Brightness, Contrast, Saturation, Exposure, Temperature, Gamma, Clarity, Vignette. Source: YouTube jJm8Eyi1g90 at 0:42.](img/site-visits-91-mp-photo-finetune.png)
*Fig 91. magicplan photo Finetune sliders: Brightness, Contrast, Saturation, Exposure, Temperature, Gamma, Clarity, Vignette. Source: YouTube jJm8Eyi1g90 at 0:42.*

6. `Save All` saves every photo of the session and syncs it.

Photos taken during Auto-Scan are pinned automatically to their place on the plan.

**Photo viewer** (tap any photo): right panel with the file name and size, `Caption`, "Attached To" (project and location), "Created By" (avatar, name, time), then `Markup`, `Edit`, `Move`, `Download`, `Share`, `Delete…` ([fig 92](img/site-visits-92-mp-photo-viewer-panel.png)).

![Fig 92. magicplan photo viewer side panel: Caption, Attached To, Created By, Markup, Edit, Move, Download, Share, Delete. Source: YouTube e_mqHvxpD2g at 0:34.](img/site-visits-92-mp-photo-viewer-panel.png)
*Fig 92. magicplan photo viewer side panel: Caption, Attached To, Created By, Markup, Edit, Move, Download, Share, Delete. Source: YouTube e_mqHvxpD2g at 0:34.*


### 4.12 Photos section (all photos of the site)

Opened from the dashboard Photos title or `See All`. Header "All Photos" with count, `Select`, a view-options button and export ([fig 93](img/site-visits-93-mp-all-photos-by-date.png)).

![Fig 93. magicplan All Photos grouped by date with location chips. Source: YouTube Nt36GCqgD6Q at 0:01.](img/site-visits-93-mp-all-photos-by-date.png)
*Fig 93. magicplan All Photos grouped by date with location chips. Source: YouTube Nt36GCqgD6Q at 0:01.*


- **Group by date** (default): date headers ("Dec 9, 2024"), and under each date a row of location chips (`All`, `On This Project`, `Basement • Level 1`, `Ground Floor`, `1st Floor`) that filter that day's photos ([fig 93](img/site-visits-93-mp-all-photos-by-date.png)).
- **Group by floor**: View Options → Group By → Floors gives headers per floor, then per room (help; the switch is shown in [fig 94](img/site-visits-94-mp-photos-view-options.png)). A scrolled date view shows a floor header within the day ([fig 95](img/site-visits-95-mp-all-photos-by-floor.png)).

![Fig 94. magicplan photo View Options: Group By, Sort By, Sub-group Photos. Source: YouTube o4N2MAorgbY at 0:10.](img/site-visits-94-mp-photos-view-options.png)
*Fig 94. magicplan photo View Options: Group By, Sort By, Sub-group Photos. Source: YouTube o4N2MAorgbY at 0:10.*


![Fig 95. magicplan All Photos scrolled to a "Ground Floor" header (probably the date view scrolled down, not the floor grouping). Source: YouTube Nt36GCqgD6Q at 0:05.](img/site-visits-95-mp-all-photos-by-floor.png)
*Fig 95. magicplan All Photos scrolled to a "Ground Floor" header (probably the date view scrolled down, not the floor grouping). Source: YouTube Nt36GCqgD6Q at 0:05.*

- **View Options** panel: `Group By` (Date Created / Floors), `Sort By` (newest/oldest), `Sub-group Photos` toggle (by rooms or objects), `Hide Empty Floors & Rooms` toggle, explanatory text ([fig 94](img/site-visits-94-mp-photos-view-options.png)).
- **Select mode**: `Select All`, title "Select" with "n items hidden • Reset Filters", `Done`; tapping thumbnails adds a blue border and check; bottom toolbar `Move`, `Download`, `Share`, `Delete`. `Move n items` opens a sheet to pick a new location (Project or a floor/room) ([fig 96](img/site-visits-96-mp-photos-select-mode.png)).

![Fig 96. magicplan photo Select mode: Select All, checked photos, Move n items sheet, bottom bar Move/Download/Share/Delete. Source: YouTube iRI7j6ykB1U at 0:08.](img/site-visits-96-mp-photos-select-mode.png)
*Fig 96. magicplan photo Select mode: Select All, checked photos, Move n items sheet, bottom bar Move/Download/Share/Delete. Source: YouTube iRI7j6ykB1U at 0:08.*

- Floating blue `+ Add` button bottom-right.
- Each thumbnail caption shows its location and time.

### 4.13 Forms (checklists and site reports)

Built in the Cloud (`Forms` → `Create Form`), filled in the app.

- **Builder (Cloud):** rename with a pencil; `Apply this form to` Project / All Floors / All Walls / All Rooms / Objects or Object Categories; `Add Question` (question text, answer type, `Mandatory` toggle, `Add a default value` for Text, Number and Distance); `Add Instructions` (internal, not printed); `New Section` (drag questions in); six-dot drag handles to reorder; `–` to delete; `Add Logic` on Yes/No questions to show a child question; blue `Publish` to send to a workspace. Answer types: Yes / No, List (single), Multi-select, Text, Signature (with date and time), Distance (imperial and metric), Number, Photo, Color, Date and Time (help: custom forms).
- **Filling (app):** project-level forms from the dashboard `Forms` row, which opens a full-screen **Forms** list titled "Forms / Project Level Only" with rows such as "Initial Assessment - Water Damage" and the note "Only forms assigned to the project level are displayed here." ([fig 97](img/site-visits-97-mp-forms-page.png)). Floor/room/wall/object forms are in the `Forms` tab of the Details panel. Forms are sorted alphabetically (prefix numbers to reorder).

![Fig 97. magicplan project-level Forms page ("Initial Assessment - Water Damage") with the project-level note. Source: YouTube gGoCzjJWJKk at 0:01.](img/site-visits-97-mp-forms-page.png)
*Fig 97. magicplan project-level Forms page ("Initial Assessment - Water Damage") with the project-level note. Source: YouTube gGoCzjJWJKk at 0:01.*

- Mandatory questions must be answered before the form can be saved and exited; export is still allowed with empty mandatory answers unless support turns on blocking.
- Completed forms print as pages in the Report PDF.

**Fields** are short custom attributes that appear in the Details tab of the level they are applied to (only one field group per level). Built in the Cloud (shown under the older name "Custom Attributes": `Add attribute`, `Apply this Custom Attributes group to` with chips "Project", "All Floors", "All Walls", "All Rooms", a dropdown with Project / All Floors / All Walls / All Rooms / Categories & Objects, `Undo`, `Redo`, `Save changes`, `Publish`) ([fig 98](img/site-visits-98-mp-cloud-fields-builder.png)). In the app they show as rows like `Flooring` and `Air Movers Needed` under "Room Data" ([fig 53](img/site-visits-53-mp-room-selected-details.png)).

![Fig 98. Older UI (2024, "Custom Attributes"). magicplan Cloud fields builder (older name "Custom Attributes"): Add attribute, apply-to chips and dropdown, Undo/Redo, Save changes, Publish; Back Office navigation. Source: YouTube XhZALLoVAFg at 0:18.](img/site-visits-98-mp-cloud-fields-builder.png)
*Fig 98. Older UI (2024, "Custom Attributes"). magicplan Cloud fields builder (older name "Custom Attributes"): Add attribute, apply-to chips and dropdown, Undo/Redo, Save changes, Publish; Back Office navigation. Source: YouTube XhZALLoVAFg at 0:18.*


### 4.14 Export menu and report settings

The export icon (top-right of dashboard or editor) opens **Export Floor Plans** with tabs `Exports` | `Integrations` ([fig 99](img/site-visits-99-mp-export-floor-plans-menu.png)). The Exports list shows integrations and custom export buttons at the top (Verisk "Export this project as an Xactimate® ESX file", a company's custom button, "Report – Export", "Sketch – Export Button"), then the standard exports, each with a description and a settings icon:

![Fig 99. magicplan "Export Floor Plans": Exports/Integrations tabs, integration and custom export buttons, Report PDF, Sketch PDF, Sketch Files. Source: YouTube XqeUQNzvTrE at 0:05.](img/site-visits-99-mp-export-floor-plans-menu.png)
*Fig 99. magicplan "Export Floor Plans": Exports/Integrations tabs, integration and custom export buttons, Report PDF, Sketch PDF, Sketch Files. Source: YouTube XqeUQNzvTrE at 0:05.*

- `Report PDF` - "Get your project report in PDF format" (plan, photos, notes, details, forms).
- `Sketch PDF` - "Get your sketch in PDF format".
- `Sketch Files` - "Get your sketch in various file formats" (SVG, JPG, PNG, DXF; DXF without dimensions).
- `3D Model` (IFC, OBJ, USDZ; the only 3D format with objects).
- `Statistics` (PDF or CSV).
- At the bottom: `Send a copy via email` and `Get Shareable Link`.

**Report PDF settings** ([fig 100](img/site-visits-100-mp-report-pdf-settings.png)): `Cancel`, title, `Done`; sections:

![Fig 100. magicplan Report PDF settings: Page Layout, Page Size, Room Labels, Scale. Source: YouTube XqeUQNzvTrE at 0:08.](img/site-visits-100-mp-report-pdf-settings.png)
*Fig 100. magicplan Report PDF settings: Page Layout, Page Size, Room Labels, Scale. Source: YouTube XqeUQNzvTrE at 0:08.*

- Page Layout - `Select Page Layout`: all floors on one page; one floor per page; one floor per page then two rooms per page; one floor and one room per page.
- Page Size - US Letter, US Legal, US Tabloid, A4, A3, A2; Portrait or Landscape.
- Room Labels - Show all room names / main room names only / hide.
- Scale - `Display scale` toggle; Floor scale and Room scale (maximise, closest standard scale, or a fixed scale from 1:1 to 1:1000); `Rotate plan to maximize scale`; `Use the same scale for all floors`.
- Floor Plan Dimensions - detailed (each wall, door, window), main (length and width per room), area, only manually set.
- Room Plan Dimensions - all, two main, manually set only, none.
- Include Attachments - Dimensions, Fields, Photos/360/Videos, Notes, Forms (each All / None).
- Pictures - place photos on dedicated pages, size Small / Medium / Large, show captions.
- Disclaimer text; Title Block with company logo, contact, address, property photo, number of rooms and area (help: customize exports).

When generated, the PDF opens in an in-app viewer with markup and download icons, here at page 2 of 38 showing the water-damage form answers ([fig 101](img/site-visits-101-mp-report-pdf-output.png)). The cover page shows the company logo, project name, "Submitted by", "Created on", "Location" and a map ([fig 102](img/site-visits-102-mp-pdf-editor-tools.png)). In the Cloud the same list shows each generated file as a blue link with `Update` / `Export` buttons and a green "Success!" badge ([fig 103](img/site-visits-103-mp-cloud-export-list.png)). By default a new export overwrites the old file of the same type; a workspace setting keeps versions ("Sketch 2", "Sketch 3"). PDFs do not auto-update when the plan changes.

![Fig 101. magicplan generated Report PDF open in the viewer at page 2 of 38 (water-damage form answers). Source: YouTube XqeUQNzvTrE at 0:21.](img/site-visits-101-mp-report-pdf-output.png)
*Fig 101. magicplan generated Report PDF open in the viewer at page 2 of 38 (water-damage form answers). Source: YouTube XqeUQNzvTrE at 0:21.*


![Fig 102. magicplan PDF editor in Annotation mode on the report cover page (company logo, "Unit #583", Submitted by, Created on, Location, map) with the annotation tool bar. Source: help.magicplan.app "The New magicplan".](img/site-visits-102-mp-pdf-editor-tools.png)
*Fig 102. magicplan PDF editor in Annotation mode on the report cover page (company logo, "Unit #583", Submitted by, Created on, Location, map) with the annotation tool bar. Source: help.magicplan.app "The New magicplan".*


![Fig 103. magicplan Cloud export list: generated files as links, Update/Export buttons, "Success!" badge, 3D and Statistics files. Source: YouTube PWJNPI9-IXc at 0:13.](img/site-visits-103-mp-cloud-export-list.png)
*Fig 103. magicplan Cloud export list: generated files as links, Update/Export buttons, "Success!" badge, 3D and Statistics files. Source: YouTube PWJNPI9-IXc at 0:13.*


### 4.15 Share link and photo reports

**Get Shareable Link** ([fig 104](img/site-visits-104-mp-shareable-link.png)): "Anyone in my workgroup" and "Anyone with the link", each with a permission chip (`Can comment` / `Can view` / `No access`); the link (`https://cloud.magicplan.app/plan/<id>`) with a copy button; `Allow anonymous comments`; "Select features that will be visible on the public project page" with toggles `Details`, `Notes`, `360° images`, `Files & Integrations`, `Elevation`, `Photos`, `Forms`, `Estimate`, `Company logo`. Viewers see the plan in 2D, 3D and 360 without an account. Changing toggles needs `Update` to regenerate.

![Fig 104. magicplan "Get Shareable Link": workgroup and anyone-with-link permissions, link, Allow anonymous comments, feature visibility toggles. Source: YouTube PYqtzy3JCT0 at 0:21.](img/site-visits-104-mp-shareable-link.png)
*Fig 104. magicplan "Get Shareable Link": workgroup and anyone-with-link permissions, link, Allow anonymous comments, feature visibility toggles. Source: YouTube PYqtzy3JCT0 at 0:21.*


**Photo report** (from All Photos → export icon): `Share Your Photos` chooser with `Web Gallery` or `PDF`.
- **Web Gallery Options** ([fig 105](img/site-visits-105-mp-web-gallery-options.png)): info banner, `Title` ("Untitled Gallery"), `Description`, "Photo info" toggles `Show Date & Time Created`, `Show "Created By"`, `Show Captions`, button `Publish to Web`. Result is a link that can be copied or shared, and the gallery stays in the Photos section.

![Fig 105. magicplan "Web Gallery Options": title, description, photo-info toggles, Publish to Web; "+ Add" button on the photo list behind. Source: YouTube itRGTpefWqM at 0:07.](img/site-visits-105-mp-web-gallery-options.png)
*Fig 105. magicplan "Web Gallery Options": title, description, photo-info toggles, Publish to Web; "+ Add" button on the photo list behind. Source: YouTube itRGTpefWqM at 0:07.*

- **PDF Options** ([fig 106](img/site-visits-106-mp-photo-pdf-options.png)): Title, Description, "Page Layout": `Page Size` (US Letter…), `Rows per Sheet` (3), same photo-info toggles, `Generate PDF`. Photos are printed in the current sort/group order or in selection order; videos and 360 photos are clickable in the PDF; the PDF carries a QR code that opens the online gallery (help).

![Fig 106. magicplan photo "PDF Options": Page Size, Rows per Sheet, photo-info toggles, Generate PDF. Source: YouTube itRGTpefWqM at 0:13.](img/site-visits-106-mp-photo-pdf-options.png)
*Fig 106. magicplan photo "PDF Options": Page Size, Rows per Sheet, photo-info toggles, Generate PDF. Source: YouTube itRGTpefWqM at 0:13.*


### 4.16 Files section and PDF editor

`Files` on the dashboard accepts PDF, CSV, XLS/XLSX, DOC/DOCX, PPT/PPTX, SVG, USDZ via `Import`, or `Scan Document` (auto-edge detection, auto shutter, multi-page, saved as PDF). Every generated export also lands here. Files can be renamed, deleted, opened in the PDF editor; details editable only in the app ([fig 107](img/site-visits-107-mp-files-section.png)).

![Fig 107. magicplan project dashboard with the Files section highlighted (scan or upload documents). Source: help.magicplan.app "The New magicplan".](img/site-visits-107-mp-files-section.png)
*Fig 107. magicplan project dashboard with the Files section highlighted (scan or upload documents). Source: help.magicplan.app "The New magicplan".*


**PDF editor** (squiggle icon in the PDF viewer): title "Edit", `Cancel` / `Save`, a mode dropdown "Annotation ⌄" / "Content Editor", and a bottom toolbar: text `T`, draw/highlighter, signature pen, arrow, ellipse, rectangle, line, photo ([fig 102](img/site-visits-102-mp-pdf-editor-tools.png)). Content Editor lets the user change any text box (with AI "Writing Tools": proofread, rewrite, tone, summary, key points, list, table), and the page view lets them insert, replace, extract, copy, rotate and delete pages. Edits are saved as a copy.

### 4.17 Statistics export

A paginated PDF (or CSV) titled with the project name and address: a "Statistics – Summary" grey box (floors, rooms, bedrooms, bathrooms, windows, doors, ground surfaces, exterior perimeter, total living area), then per floor a table of rooms with columns Volume, Ground surface without walls, Walls with opening, Walls without opening, Ground perimeter, Ceiling perimeter, Surface of windows, Surface of doors; per-room ceiling height printed under the room name; a disclaimer and page numbers ([fig 108](img/site-visits-108-mp-statistics-pdf.png)).

![Fig 108. magicplan Statistics export PDF: summary and per-room table. Source: YouTube saAF0TdwsFs at 0:07.](img/site-visits-108-mp-statistics-pdf.png)
*Fig 108. magicplan Statistics export PDF: summary and per-room table. Source: YouTube saAF0TdwsFs at 0:07.*


### 4.18 Cloud (browser)

Left navigation: workspace switcher ("TotalClean Restoration ⌄"), `Projects`, `API & Integrations`, `Back Office` (Price Lists, Custom Forms, Custom Attributes/Fields, Custom Objects, Members, Teams, Statistics, Billing, Settings, Company Profile), `Help`, `Profile`; plan box at the bottom ("Report Plan (Yearly)… 1 of 1 seats used", `Manage Plan`) ([fig 98](img/site-visits-98-mp-cloud-fields-builder.png)). The project page mirrors the app dashboard and adds `Address` (Google Maps search or manual), `Assigned To` (multiple), `Created By`, `Last Modification`, `Move Project`, `Archive` ([fig 49](img/site-visits-49-mp-cloud-project-page.png)). Creating a project here lets the office prepare the visit (name, address, assignees) before the field user opens it on site; scan-based methods still need the device.

### 4.19 Account and settings (app)

**My Account** ([fig 109](img/site-visits-109-mp-my-account.png)): `Profile` (name, email); "Workspace" name with role badge ("Admin"); `Company Profile`; `Subscription` ("Pro 12"); `Invite Members ↗`; `App Preferences` (workspace-wide units Metric/Feet/Inches, `Make Local Copies` of photos, `Cloud Backup`); `Privacy`; `Help & Support`, `Create & Share Diagnostics`, `Report a Bug ↗`, `Suggest a Feature ↗`, `What's New ↗`; `Rate App`, `Share App`; red `Log Out`.

![Fig 109. magicplan "My Account" screen. Source: YouTube f047zJR2ugQ at 0:02.](img/site-visits-109-mp-my-account.png)
*Fig 109. magicplan "My Account" screen. Source: YouTube f047zJR2ugQ at 0:02.*


**Company Profile** ([fig 110](img/site-visits-110-mp-company-profile.png)): logo placeholder, `Add Name…`, phone, email, website, fax, address, and a "Watermark Preview" showing how the logo is stamped on exports.

![Fig 110. magicplan "Company Profile" with watermark preview. Source: YouTube f047zJR2ugQ at 0:07.](img/site-visits-110-mp-company-profile.png)
*Fig 110. magicplan "Company Profile" with watermark preview. Source: YouTube f047zJR2ugQ at 0:07.*


### 4.20 Roles, sync and offline

- Roles per workspace or team: **Limited** (sees and edits only assigned projects), **Standard** (default; finds all, edits assigned, can request access), **Manager** (edits all, cannot delete), **Admin** (plus delete projects and manage people, teams, billing, settings, forms, fields, objects, price lists), **Owner** (plus delete workspace) (help).
- Sync is automatic when the user leaves a project with a connection. No simultaneous editing of the same part of a project. Offline changes stay on the device until reconnection; the help warns users not to leave the project while offline. Only favourited projects are guaranteed offline. The activity feed and comments need a connection (help).

### 4.21 States, motion and interaction summary (magicplan)

- **Loading:** "Preparing Project…" spinner when opening a project ([fig 46](img/site-visits-46-mp-preparing-project-loading.png)).
- **Empty states:** Archived tab "Nothing archived yet." ([fig 45](img/site-visits-45-mp-home-archived-empty.png)); Forms tab "No forms yet." with Learn more ([fig 55](img/site-visits-55-mp-floor-editor-forms-empty.png)); Estimates dashed placeholder cards ([fig 48](img/site-visits-48-mp-project-dashboard-closeup.png)); laser "No Bluetooth Devices" ([fig 79](img/site-visits-79-mp-connect-laser.png)).
- **Error / warning:** scan "Room shape is not closed" dialog with a destructive-looking confirm and a rescan link ([fig 67](img/site-visits-67-mp-autoscan-room-not-closed.png)); overlapping rooms draw dotted walls and break 3D (help).
- **Hints and toasts:** bottom toast "Tap outside the plan to exit the room." ([fig 62](img/site-visits-62-mp-square-room-created.png)); "Close the shape to save" ([fig 63](img/site-visits-63-mp-draw-room-mode.png)); "Tap highlighted corners or edges to create dimensions" ([fig 71](img/site-visits-71-mp-set-distance.png)); dismissible "Did you know?" tips ([fig 80](img/site-visits-80-mp-object-library.png), [fig 59](img/site-visits-59-mp-add-room-methods-newer.png)).
- **Selection feedback:** selected room turns blue with white corner handles; selected wall blue with a diamond handle; snapping shows green corner indicators ([fig 53](img/site-visits-53-mp-room-selected-details.png), [fig 74](img/site-visits-74-mp-wall-selected.png), [fig 70](img/site-visits-70-mp-assemble-snap-indicators.png)).
- **Attachment indicator:** yellow paper-clip bubble on any element with photos, notes or forms ([fig 53](img/site-visits-53-mp-room-selected-details.png)).
- **Long text:** project description truncates with an ellipsis on the dashboard ([fig 48](img/site-visits-48-mp-project-dashboard-closeup.png)); photo captions truncate ("Garage • Humidity / Tem…").
- **Many items:** section strips scroll horizontally with `See All (n)`; object categories show counts (Furniture 136) ([fig 80](img/site-visits-80-mp-object-library.png)).
- **Motion:** the Details panel slides in from the right on tablet and up from the bottom on phone; dialogs (Change Measurement, Add Floor) appear centred over a dimmed canvas ([fig 72](img/site-visits-72-mp-change-measurement-popup.png), [fig 54](img/site-visits-54-mp-add-floor-picker.png)). Exact animation timing was not measured.
- **Undo / redo:** always visible, works across rooms and floors; changes save automatically when leaving a room or floor (help).

## 5. Secondary benchmark: CompanyCam (photo capture with location, tags, annotation, timeline)

CompanyCam is not a measurement tool, but it is the reference for how fast and how well-organised site photo capture should be. Only the behaviours that a site-visit module needs are listed. All screenshots are from help.companycam.com articles (real product screenshots with the help team's blue arrows) or CompanyCam's YouTube channel.

### 5.1 Project = a site with a location

- **Create Project** (app): `+` → `Create Project`. If the user is standing at the site, the map opens on their GPS location with an address card ("350 Canopy St, Lincoln, NE 68501" with latitude/longitude underneath) and `Cancel` / `Confirm`. A `Type Address` search bar finds an address or business name instead. Sites without a street address are created by dragging the pin to the exact spot; on the web a **GeoFence** polygon can be drawn for large or linear sites ([fig 111](img/site-visits-111-cc-new-project-pin.png)).

![Fig 111. CompanyCam create project from the phone: map pin at the user's location, address card with coordinates, Cancel/Confirm. Source: help.companycam.com "Creating a Project without a Street Address".](img/site-visits-111-cc-new-project-pin.png)
*Fig 111. CompanyCam create project from the phone: map pin at the user's location, address card with coordinates, Cancel/Confirm. Source: help.companycam.com "Creating a Project without a Street Address".*

- **Project page** (app): close `×`, star, share and `…` at the top; project name; tappable address (opens directions); label chips ("Bid Won", "Lead"); contact phone and date; `Collaborators`; tabs `Photos (298)` and `Docs (11)`; photos grouped under date headers ("Today • Jun 3, 2021"); each thumbnail shows the photographer's avatar and a tag icon when tagged; a blue `+` and a filter button float bottom-right; the latest comment shows in a bar at the bottom ([fig 112](img/site-visits-112-cc-project-page-phone.png)).

![Fig 112. Older UI (2021). CompanyCam project page: address, labels, contact, Collaborators, Photos/Docs tabs, date-grouped photos with avatars. Source: YouTube 5sFn3v0pooU at 0:04.](img/site-visits-112-cc-project-page-phone.png)
*Fig 112. Older UI (2021). CompanyCam project page: address, labels, contact, Collaborators, Photos/Docs tabs, date-grouped photos with avatars. Source: YouTube 5sFn3v0pooU at 0:04.*

- Newer project page: optional current temperature at the top ("59°F") when the user turns on Weather in Settings → Preferences → Location → Weather (US Standard or Metric); tapping it shows temperature, wind, precipitation, humidity and feels-like; `3 dots → Add Weather Conditions` inserts a snapshot block into a document. Tiles `To-Dos` ("12 Remaining"), `Documents` ("14 Total"), `Sales`, and `Project Recaps` ("Your daily summary of project activity"); bottom floating bar with comment, camera and AI buttons ([fig 113](img/site-visits-113-cc-weather-on-project.png)).

![Fig 113. CompanyCam project page with current temperature, To-Dos, Documents, Sales, Project Recaps, floating camera bar. Source: help.companycam.com "Viewing and Adding Weather Conditions".](img/site-visits-113-cc-weather-on-project.png)
*Fig 113. CompanyCam project page with current temperature, To-Dos, Documents, Sales, Project Recaps, floating camera bar. Source: help.companycam.com "Viewing and Adding Weather Conditions".*

- **Project Map** (web): left nav `Map`; search "Search for an address"; filters `Date Range`, `Users`, `User Groups`, `Labels`; result count ("5 results") and project cards on the left; pins and cluster bubbles ("3 projects") on the map; up to 50 projects at a time ([fig 114](img/site-visits-114-cc-project-map-web.png)). The app has a `Map` tab centred on the user's location with a slide-up project card. A separate photo map view plots each photo's own location (web).

![Fig 114. CompanyCam web Project Map with filters, result list and pins/clusters. Source: help.companycam.com "Using the Project Map".](img/site-visits-114-cc-project-map-web.png)
*Fig 114. CompanyCam web Project Map with filters, result list and pins/clusters. Source: help.companycam.com "Using the Project Map".*


### 5.2 Camera

- Opened from the camera icon or a project; photos always belong to a project ([fig 115](img/site-visits-115-cc-phone-camera.png)).

![Fig 115. CompanyCam camera: tag, flip, flash, settings; zoom; Done; modes SCAN, WALKTHRU, PHOTO, VIDEO, DUAL VIDEO. Source: help.companycam.com "Taking Photos in the Mobile App".](img/site-visits-115-cc-phone-camera.png)
*Fig 115. CompanyCam camera: tag, flip, flash, settings; zoom; Done; modes SCAN, WALKTHRU, PHOTO, VIDEO, DUAL VIDEO. Source: help.companycam.com "Taking Photos in the Mobile App".*

- Top icons: tag, flip camera, flash (cycles `Flash Off`, `Auto-Flash`, `Flash On`, `Flashlight` for continuous light), settings gear.
- Zoom pills (".5x", "1x", "2x"), gallery thumbnail at left, large shutter, `Done` at right.
- Mode strip: `SCAN`, `WALKTHRU`, `PHOTO`, `VIDEO`, `DUAL VIDEO` (older: `PHOTO`, `VIDEO`, `SCAN`, `B/A`) ([fig 115](img/site-visits-115-cc-phone-camera.png), [fig 116](img/site-visits-116-cc-camera-tag-chip.png)).

![Fig 116. Older UI (2021). CompanyCam camera with project name, live GPS coordinates and a session tag chip; modes PHOTO, VIDEO, SCAN, B/A. Source: YouTube 5sFn3v0pooU at 0:26.](img/site-visits-116-cc-camera-tag-chip.png)
*Fig 116. Older UI (2021). CompanyCam camera with project name, live GPS coordinates and a session tag chip; modes PHOTO, VIDEO, SCAN, B/A. Source: YouTube 5sFn3v0pooU at 0:26.*

- The camera header shows the project name and the live GPS coordinates ("34.424033° N 119.689789° W") ([fig 116](img/site-visits-116-cc-camera-tag-chip.png)).
- **Tags while shooting:** tap the tag icon, search or pick tags, `Save`; the chosen tag shows as a chip on the viewfinder ("new tag here ⊗") and stays applied to every photo of the session until removed ([fig 116](img/site-visits-116-cc-camera-tag-chip.png)).
- Date/time and GPS stamps can be burned into photos (settings article, not captured).

### 5.3 Photo viewer, annotation and tags

- Viewer: project name in the header, info `ⓘ`; photographer avatar, name, date and time; `Add a description…`; bottom toolbar: comment, tag, draw (editor), checklist/task, map ("Map This Photo"), and `…` ([fig 117](img/site-visits-117-cc-photo-viewer-annotated.png)). The example photo carries yellow measurement annotations ("83"", "35"") drawn on a kitchen counter.

![Fig 117. CompanyCam photo viewer: measurements annotated on the photo, photographer and time, Add a description, comment/tag/draw/task/map actions. Source: help.companycam.com "Using Tags in CompanyCam".](img/site-visits-117-cc-photo-viewer-annotated.png)
*Fig 117. CompanyCam photo viewer: measurements annotated on the photo, photographer and time, Add a description, comment/tag/draw/task/map actions. Source: help.companycam.com "Using Tags in CompanyCam".*

- Editor (app): quick tools `Text`, `Arrow`, `Line`, `Draw`; expanded grid `Circle`, `Quad`, `Timestamp`, `Sticker`, `Rotate`, `Crop`, `Adjust` (brightness, contrast, saturation); rows `Add description`, `Add comment`, `Add tags`; colour dot; `Undo`, `Redo`, `Reset`, `Save` ([fig 118](img/site-visits-118-cc-annotate-tools-phone.png)). Web adds `Select`, `Poly Line`, `Thickness`, `Clear All`.

![Fig 118. CompanyCam phone editor tool grid (Text, Arrow, Line, Draw, Circle, Quad, Timestamp, Sticker, Rotate, Crop, Adjust) and description/comment/tags rows. Source: help.companycam.com "Editing and Annotating Photos".](img/site-visits-118-cc-annotate-tools-phone.png)
*Fig 118. CompanyCam phone editor tool grid (Text, Arrow, Line, Draw, Circle, Quad, Timestamp, Sticker, Rotate, Crop, Adjust) and description/comment/tags rows. Source: help.companycam.com "Editing and Annotating Photos".*

- **Before & After**: from a "before" photo choose `Take After Photo`; the camera shows the before image as an overlay with an opacity slider and a `HIDDEN` / `IMAGE` / `OUTLINE` switch to line up the shot; then pick a side-by-side template and `Save` ([fig 119](img/site-visits-119-cc-before-after-overlay.png)).

![Fig 119. CompanyCam "Take After Photo" with the before photo as overlay, opacity slider and Hidden/Image/Outline switch. Source: help.companycam.com "Creating a Before & After Photo".](img/site-visits-119-cc-before-after-overlay.png)
*Fig 119. CompanyCam "Take After Photo" with the before photo as overlay, opacity slider and Hidden/Image/Outline switch. Source: help.companycam.com "Creating a Before & After Photo".*

- **Tag filter** (web Photos feed and inside a project): filter bar `Date Range`, `Projects`, `Users`, `User Groups`, `Tags`, `Clear All`; the Tags dropdown has an `AND` / `OR` switch, search, `Untagged`, and checkboxes per tag ([fig 120](img/site-visits-120-cc-photo-tag-filter-web.png)). Bulk tag/untag via selection → `Actions` → `Tag` / `Remove Tags`.

![Fig 120. CompanyCam web Photos feed tag filter with AND/OR, search, Untagged and tag checkboxes. Source: help.companycam.com "Organizing Photos Using Tags".](img/site-visits-120-cc-photo-tag-filter-web.png)
*Fig 120. CompanyCam web Photos feed tag filter with AND/OR, search, Untagged and tag checkboxes. Source: help.companycam.com "Organizing Photos Using Tags".*

- **Project labels** (status/type chips): sheet "Labels" with `Create New Label` and coloured checkboxes ("Active", "Bid", "Complete", "In Progress"…), pencil to edit name and colour ([fig 121](img/site-visits-121-cc-project-labels-phone.png)).

![Fig 121. CompanyCam phone Labels sheet with Create New Label and coloured label checkboxes with edit pencils. Source: help.companycam.com "Using Project Labels".](img/site-visits-121-cc-project-labels-phone.png)
*Fig 121. CompanyCam phone Labels sheet with Create New Label and coloured label checkboxes with edit pencils. Source: help.companycam.com "Using Project Labels".*


### 5.4 Sharing and checklists

- **Gallery** (hand-picked snapshot) and **Timeline** (live link that updates as new photos are taken) open in a browser with no account; a Gallery page has a branded header, "Download All Photos", and photo cards with date, address and photographer ([fig 122](img/site-visits-122-cc-gallery-share-page.png)). Timeline photos download one at a time; only a Gallery downloads all at once (help).

![Fig 122. CompanyCam shared photo gallery in a browser with "Download All Photos". Source: help.companycam.com "Galleries and Timelines Explained".](img/site-visits-122-cc-gallery-share-page.png)
*Fig 122. CompanyCam shared photo gallery in a browser with "Download All Photos". Source: help.companycam.com "Galleries and Timelines Explained".*

- **PDF Reports** (help text only; no screenshot captured, see U-41/U-42): a report builder with title and subtitle, page header, page layout (changeable later), photo-detail toggles, a Cover Page with Cover Photo, Company Logo and cover-detail toggles, report sections, `Generate PDF` and `Download PDF`; reports can be saved as templates (structure and section summaries only, web only). Shared report links **expire after 30 days**; if the recipient has not downloaded the report by then, a new link must be generated. This is CompanyCam's main way to turn a site visit into a client document.
- **Checklist** on phone: title, description, "0/13 complete" progress bar; sections with a `Mark N/A` chip; each field has a circle to complete, a question, `Add Response…` with a microphone, or `Yes` / `No` / `N/A` buttons, a `…` menu (capture, add from device, add from project, assign, duplicate, delete), and `Capture` / `Upload` buttons for required photos ([fig 123](img/site-visits-123-cc-checklist-phone.png)). Marking a section N/A clears its answers after a warning. Export to PDF (all / completed / incomplete fields) or into a document.

![Fig 123. CompanyCam phone checklist: progress, section Mark N/A, Yes/No/N/A answers, typed/dictated response, Capture/Upload. Source: help.companycam.com "Completing Advanced Checklists".](img/site-visits-123-cc-checklist-phone.png)
*Fig 123. CompanyCam phone checklist: progress, section Mark N/A, Yes/No/N/A answers, typed/dictated response, Capture/Upload. Source: help.companycam.com "Completing Advanced Checklists".*


## 6. Phone app and tablet: what changes versus desktop

### 6.1 magicplan

- **The app is the primary tool**; the Cloud is secondary. All scanning, drawing and photo capture is phone/tablet only.
- **Tablet:** two-column dashboard; floor editor with a floating left action column, top-right `ⓘ` to show the right-hand Details panel, undo/redo at the top right of the canvas, floor and view pickers bottom-left ([fig 53](img/site-visits-53-mp-room-selected-details.png)).
- **Phone:** dashboard stacks vertically; the Details panel becomes a bottom sheet opened by swiping up the bottom bar, which shows the selected element's name ([fig 82](img/site-visits-82-mp-phone-details-access.png), [fig 83](img/site-visits-83-mp-phone-details-sheet.png)); editor actions (`Insert`, `Rotate`, `Set Diagonal`, `Split Room`, `Edit Layout`) move to the bottom navigation bar; undo/redo move to the top-left; the bottom bar of the home screen has `Projects` and `My Account`.
- **Estimator is tablet (online) and desktop only**; not on phones.
- **Gestures:** long-press a project card for its menu; pull to refresh; pinch an object to resize; two-finger pan/zoom canvas; long-press a room to move it (Edit Layout); tap and hold an object in the library to drag it onto the canvas; swipe up for Details.
- **Android:** no Auto-Scan or Manual-Scan; Square Room, Draw Room and Import & Draw only (JPG import).
- **Offline:** favourited projects are available offline; changes sync on reconnection; activity feed unavailable offline.
- **Dark mode:** every captured magicplan screen is light. The camera, scan, photo Review and Annotate screens are dark by design ([fig 89](img/site-visits-89-mp-photo-review-attach-to.png)). No evidence was found of a dark theme for the rest of the app (unverified).

### 6.2 Houzz Pro

- **Phone is for capture**, desktop for editing: room scans, photos, daily logs and meetings are created on the phone; 3D plans cannot be edited on mobile, only viewed, renamed, shared, measured with the ruler and opened in AR.
- **Navigation:** home with Create New grid, bottom bar (`Projects`, `Create`, `More`), Daily Logs and 3D Floor Plans sections on home ([fig 1](img/site-visits-01-hz-phone-home-create-new.png)).
- **Daily log on phone** adds `Camera Walkthrough with AI` (video + narration → transcript) and talk-to-text; sort and filter in the list.
- **iPad** mirrors phone layout, larger ([fig 2](img/site-visits-02-hz-ipad-home.png)).
- **Dark mode:** the phone app has a dark appearance; a November 2026 capture shows the daily log view in dark mode ([fig 33](img/site-visits-33-hz-phone-daily-log-2026-dark.png)). Desktop dark mode was not seen.

### 6.3 CompanyCam

- **Offline Mode (phone only).** When there is no signal the home screen says "You seem to be offline" and shows "n items waiting to upload" with `View` ([fig 124](img/site-visits-124-cc-offline-home-banner.png)). The camera has an `Offline` tab listing the starred, assigned and recent projects cached on the device (up to 60) and `+ New Project` ([fig 125](img/site-visits-125-cc-offline-camera-projects.png)). Offline the user can take photos and videos, clock in/out with a photo, create a project, complete checklist fields that were opened before losing signal, complete existing tasks, and create documents and walkthroughs; checklists cannot be created or edited offline (help).

![Fig 124. CompanyCam home while offline: "You seem to be offline", "3 items waiting to upload" with View, project tabs Nearby/Recent/Starred/Company. Source: help.companycam.com "Troubleshooting Photo and Video Upload Issues".](img/site-visits-124-cc-offline-home-banner.png)
*Fig 124. CompanyCam home while offline: "You seem to be offline", "3 items waiting to upload" with View, project tabs Nearby/Recent/Starred/Company. Source: help.companycam.com "Troubleshooting Photo and Video Upload Issues".*


![Fig 125. CompanyCam camera Offline tab: starred, assigned and recent projects available offline, + New Project. Source: help.companycam.com "Access Offline Mode".](img/site-visits-125-cc-offline-camera-projects.png)
*Fig 125. CompanyCam camera Offline tab: starred, assigned and recent projects available offline, + New Project. Source: help.companycam.com "Access Offline Mode".*

- **Upload Status queue.** Tapping the banner opens "Upload Status" ("Keep this screen active for quickest results. You can download photos to your device anytime."); each item shows "Upload failed. Waiting to retry" with a retry icon and a save-to-device icon ([fig 126](img/site-visits-126-cc-upload-status-retry.png)); the `…` menu has `Retry All`, `Save All`, `Delete All Comments and Tags`, `Delete All` ([fig 127](img/site-visits-127-cc-upload-status-menu.png)). Help warns not to delete the app while items are queued, because unsynced photos are lost.

![Fig 126. CompanyCam Upload Status list: each item "Upload failed. Waiting to retry" with retry and save icons. Source: same article.](img/site-visits-126-cc-upload-status-retry.png)
*Fig 126. CompanyCam Upload Status list: each item "Upload failed. Waiting to retry" with retry and save icons. Source: same article.*


![Fig 127. CompanyCam Upload Status menu: Retry All, Save All, Delete All Comments and Tags, Delete All. Source: same article.](img/site-visits-127-cc-upload-status-menu.png)
*Fig 127. CompanyCam Upload Status menu: Retry All, Save All, Delete All Comments and Tags, Delete All. Source: same article.*


- Phone-first; the camera is one tap away from anywhere; map tab; photos taken without a connection queue on the device, and the project page shows a banner "2 items waiting to upload" with a settings gear above the photo grid until they upload ([fig 128](img/site-visits-128-cc-upload-queue-banner.png)).

![Fig 128. Older UI (2021). CompanyCam project page with "2 items waiting to upload" banner above the photos. Source: YouTube 5sFn3v0pooU at 0:34.](img/site-visits-128-cc-upload-queue-banner.png)
*Fig 128. Older UI (2021). CompanyCam project page with "2 items waiting to upload" banner above the photos. Source: YouTube 5sFn3v0pooU at 0:34.*


## 7. Customisation the leaders offer in this module

| Area | magicplan | Houzz Pro | CompanyCam |
|---|---|---|---|
| Custom fields | **Fields** per level (project, all floors, all walls, all rooms, object categories/objects); types Yes/No, List, Multi-select, Text, Distance, Number, Photo, Color, Date and Time; one field group per level; published per workspace/team ([fig 98](img/site-visits-98-mp-cloud-fields-builder.png)) | Not in this module (project custom fields exist elsewhere, unverified) | **Custom Fields** on projects (article listed, not captured) |
| Forms / checklists | **Forms** builder with sections, instructions, mandatory, default values, Yes/No logic, signature; applied per level; alphabetical ([fig 97](img/site-visits-97-mp-forms-page.png)) | Daily log sections on/off and default Overview text ("Save as Default", "Apply as Default") ([fig 32](img/site-visits-32-hz-dl-template.png)) | Classic and Advanced checklists with conditional logic, reference photos, templates, community templates, AI template builder ([fig 123](img/site-visits-123-cc-checklist-phone.png)) |
| Templates | Duplicate a project as a template; estimate templates; export presets | 3D floor plan templates by room type; daily log "Create from Template" ([fig 28](img/site-visits-28-hz-dl-create-menu.png)) | Project templates, document templates, text snippets |
| Object library | Custom objects (Object Manager), SVG import, custom 3D objects, hide/show categories, favourites synced ([fig 80](img/site-visits-80-mp-object-library.png)) | Generic products, Houzz catalogue, convert own 2D product to 3D | n/a |
| Room types | Residential and Commercial lists ([fig 60](img/site-visits-60-mp-select-room-type-residential.png)) | Room labels on enclosed rooms | n/a |
| Meeting types | n/a | Name, format (phone, in-person, video), length 15 min-4 h, availability; defaults include a 60-minute on-site visit | n/a |
| Exports | Export configuration per workspace, custom export buttons, company profile and watermark, title block, disclaimer, export file versioning ([fig 100](img/site-visits-100-mp-report-pdf-settings.png), [fig 110](img/site-visits-110-mp-company-profile.png)) | PDF export of plans; daily log preview/publish | Branded galleries and timelines |
| Tags / labels | Photo location tagging is automatic (floor/room/object) | Folders and stars in Files | Photo tags (AND/OR filter), project labels with colours ([fig 121](img/site-visits-121-cc-project-labels-phone.png)) |
| Units | Metric / Feet / Inches with 1/2-1/16" precision, **workspace-wide** (My Account → App Preferences → Units or Change Unit…; not in the Cloud) ([fig 73](img/site-visits-73-mp-change-units.png)) | Feet, Inches, Meters, Centimeters, Millimeters, set per floor plan in the plan's gear settings | Weather units US Standard/Metric per user |
| Permissions | Limited / Standard / Manager / Admin / Owner per workspace and per team; read-only with Request access | Team permissions; per-log client and subcontractor access | Restricted users see only their projects; guests and collaborators |
| Automations | Integrations (Xactimate ESX, CoreLogic, QuickBooks for estimates), API | AI: Write for Me, Refine, Suggest Tasks, AI estimate from scan, AI takeoff detection | AI walkthrough notes, project recaps |

## 8. Checklist (SIT)

Each item is one behaviour a tester can perform in the running ArchCRM module and mark **Pass / Fail / Partial / Out of scope**. Every item cites the leader screenshot that shows the behaviour (`Evidence:`). Behaviours known only from help text are in 8.15 "Unevidenced", not here. "Leader" in an item means the product in the evidence.

### 8.1 Booking the site visit (Houzz Pro)

- [ ] **SIT-001** A client message thread offers an `Add Meeting to Calendar` action (App Store marketing composite; booking flow detail is from help text). Evidence: img/site-visits-07-hz-ipad-add-meeting.png (marketing composite (App Store))
- [ ] **SIT-002** Calendar integration and meeting settings live under Settings in a tile labelled for calendar and video consultation. Evidence: img/site-visits-06-hz-settings-calendar.png (older UI (2020))
- [ ] **SIT-003** A cross-project Schedule Overview shows every project's tasks as coloured bars in a month calendar, and the phone shows a single project's schedule the same way. Evidence: img/site-visits-08-hz-schedule-calendar-desktop.png, img/site-visits-09-hz-phone-schedule.png
- [ ] **SIT-004** On phone, the schedule has `Assignees` and `Items` filters, a month picker, a `Today` button, a month grid and a day agenda below it. Evidence: img/site-visits-09-hz-phone-schedule.png
- [ ] **SIT-005** On phone, a `New Item` button floats over the schedule agenda. Evidence: img/site-visits-09-hz-phone-schedule.png
- [ ] **SIT-006** Agenda rows show the assignee's initials avatar at the right. Evidence: img/site-visits-09-hz-phone-schedule.png

### 8.2 Phone home and create entry points

- [ ] **SIT-007** The phone home screen has a "Create New" grid with one-tap tiles that include taking a photo, starting a room scan/measurement, and starting a daily (site) log. Evidence: img/site-visits-01-hz-phone-home-create-new.png
- [ ] **SIT-008** The same grid includes Message, Task, Estimate, Invoice and Lead, so a visit can end in a follow-up without leaving the home screen. Evidence: img/site-visits-01-hz-phone-home-create-new.png
- [ ] **SIT-009** Home lists the user's projects with a count in the header and a `+` to add one. Evidence: img/site-visits-01-hz-phone-home-create-new.png
- [ ] **SIT-010** A global search field, a notifications bell and an inbox (envelope) icon with an unread badge are at the top of the phone home. Evidence: img/site-visits-01-hz-phone-home-create-new.png
- [ ] **SIT-011** The phone home includes a Create block with a "Measure" tile and a floating `+ Create` button. Evidence: img/site-visits-03-hz-phone-create-sheet-2022.png (older UI (2022))
- [ ] **SIT-012** The tablet layout shows the same create grid and project list in a wider canvas. Evidence: img/site-visits-02-hz-ipad-home.png
- [ ] **SIT-013** The app's main menu has a dedicated "Floor plans" entry alongside Leads, Projects and Clients. Evidence: img/site-visits-05-hz-phone-side-menu-old.png (older UI (about 2020))

### 8.3 Room scan and point-by-point measurement on the phone (Houzz Pro)

- [ ] **SIT-014** Starting a scan on a LiDAR device shows a calibration prompt ("Move device to start") before capture begins. Evidence: img/site-visits-10-hz-lidar-move-device.png (older UI (2022))
- [ ] **SIT-015** During a LiDAR scan, detected walls and furniture are outlined live over the camera image. Evidence: img/site-visits-11-hz-lidar-scanning.png (older UI (2022)), img/site-visits-21-hz-phone-room-scan-marketing.png (marketing composite (App Store))
- [ ] **SIT-016** After the scan a processing screen shows progress text ("Building your walls…") with an illustration, not a blank spinner. Evidence: img/site-visits-12-hz-lidar-building-walls.png (older UI (2022))
- [ ] **SIT-017** The scan result opens in a "Measurement Preview" with a 2D/3D toggle and a `Finish` action. Evidence: img/site-visits-13-hz-measurement-preview.png (older UI (2022))
- [ ] **SIT-018** The preview has a toggle to hide detected furniture. Evidence: img/site-visits-13-hz-measurement-preview.png (older UI (2022))
- [ ] **SIT-019** On a device without LiDAR, the first instruction tells the user to scan the floor by slowly tilting the phone, with an animated phone icon. Evidence: img/site-visits-14-hz-scan-tilt-floor.png (older UI (about 2020))
- [ ] **SIT-020** The user taps a target ring on the floor to drop a point at each room corner; a round "Point" button and an undo arrow sit at the bottom. Evidence: img/site-visits-15-hz-scan-drop-corners.png (older UI (about 2020))
- [ ] **SIT-021** Once the corners enclose the room, the bottom bar switches to `Door` and `Window` buttons and a `Next` button appears. Evidence: img/site-visits-16-hz-scan-door-window.png (older UI (about 2020))
- [ ] **SIT-022** Marking a window places adjustable corner points around it with a live dimension label. Evidence: img/site-visits-17-hz-scan-window-points.png (older UI (about 2020))
- [ ] **SIT-023** The measured room opens as a plan on a grid with a 2D/3D switch. Evidence: img/site-visits-18-hz-scan-result-2d.png (older UI (about 2020))
- [ ] **SIT-024** The 3D view renders the room and shows a loading message while furniture loads. Evidence: img/site-visits-19-hz-scan-result-3d.png (older UI (about 2020))
- [ ] **SIT-025** Saved scans are listed under 3D Floor Plans with name, last-updated date, an `AR` badge and a `…` menu, plus a floating `+`. Evidence: img/site-visits-20-hz-3d-floor-plans-list.png (older UI (2022))

### 8.4 Takeoff from drawings (Houzz Pro)

- [ ] **SIT-026** A takeoff opens on an uploaded drawing with a left page panel listing page thumbnails and names. Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-027** The toolbar offers Rectangle, Polygon, Length, Deduct, Count, Move, Annotate, Undo and Rotate. Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-028** Measured areas are filled with the group colour on the drawing. Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-029** A Measurements drawer lists items grouped (with a collapse chevron and a visibility eye per group) and shows each result with its unit (ft2, ft, Count). Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-030** Measurements not in a group appear under "Uncategorized". Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-031** Before any measurement the drawer shows an empty state ("No Measurements Yet / Your results will show up here") and the export/estimate buttons are disabled. Evidence: img/site-visits-23-hz-takeoff-empty.png
- [ ] **SIT-032** "Create New Group" asks for a group name, a category and a colour. Evidence: img/site-visits-24-hz-takeoff-new-group.png
- [ ] **SIT-033** An "Add Dimension" dialog on an existing area measurement takes extra dimensions in feet and inches with a quantity multiplier and shows the area total (inputs empty in the capture; recalculation is from help text). Evidence: img/site-visits-25-hz-takeoff-add-dimension.png
- [ ] **SIT-034** Text callouts can be placed on the drawing as annotations. Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-035** An estimate screen lists line items with item name, quantity, unit and cost, built in the same takeoff webinar (the takeoff shown in the canvas frame is not the one in the estimate frame; the conversion itself is from help text). Evidence: img/site-visits-26-hz-takeoff-estimate.png
- [ ] **SIT-036** A `Save To Files` button sits next to `Review & Estimate` in the takeoff header. Evidence: img/site-visits-22-hz-takeoff-canvas.png
- [ ] **SIT-037** An AI auto-detect toggle ("AutoMate") sits above the canvas. Evidence: img/site-visits-22-hz-takeoff-canvas.png

### 8.5 Site log / daily log (Houzz Pro)

- [ ] **SIT-038** Each project has a Daily Logs tab listing logs by date with the first line of text and a status (Draft or Sent), and a count in the header ("8 Daily Logs"). Evidence: img/site-visits-27-hz-dl-list.png (older UI (2020))
- [ ] **SIT-039** A create menu offers a blank log or creating from a template. Evidence: img/site-visits-28-hz-dl-create-menu.png (older UI (2020))
- [ ] **SIT-040** Selecting a log in the list shows its content on the right without leaving the list. Evidence: img/site-visits-27-hz-dl-list.png (older UI (2020))
- [ ] **SIT-041** The log editor has a rich-text Overview (bold, italic, underline, bullets, numbered list, link) and buttons to attach files and pictures. Evidence: img/site-visits-31-hz-dl-editor.png (older UI (2020)), img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-042** The daily log body can start with the project name and site address (template text). Evidence: img/site-visits-31-hz-dl-editor.png (older UI (2020))
- [ ] **SIT-043** Attached files and photos show as removable chips/thumbnails with an `×`. Evidence: img/site-visits-31-hz-dl-editor.png (older UI (2020))
- [ ] **SIT-044** A log can use default template text with headings (for example Overview, Pending Actions, Recaps, Weather). Evidence: img/site-visits-32-hz-dl-template.png (older UI (2020))
- [ ] **SIT-045** The current daily log editor shows "Last Saved Today at <time>" under the breadcrumb and has no Save button (autosave is inferred from this label; the help text does not mention it). Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-046** A log covers a date or a date range chosen with a calendar button. Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-047** The Overview box shows a placeholder prompt when empty. Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-048** A `Customise` button controls which sections appear in the log. Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-049** A Weather section fills automatically from the site location, with the location shown and editable (pencil). Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-050** Weather shows one card per day with condition text, icon, high/low temperature, precipitation, humidity and wind, (metric units in the UK example: °C and km/h). Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update), img/site-visits-30-hz-dl-weather-cards.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-051** A breadcrumb dropdown on the log title switches to another log of the same project. Evidence: img/site-visits-29-hz-dl-editor-current.png (2024 UI, before the June 2026 daily-log update)
- [ ] **SIT-052** Shared logs appear in the client's portal under a Daily Logs menu item with their text and photos. Evidence: img/site-visits-34-hz-dl-client-portal.png (older UI (2020))
- [ ] **SIT-053** Daily logs appear as photo cards with the date and a short title (help text places these on the client dashboard; the crop itself does not show the client portal). Evidence: img/site-visits-38-hz-client-dashboard-dailylogs.png
- [ ] **SIT-054** Schedule phases, room plans and shared files are shared to the client dashboard (help text; the crops do not show the client portal itself). Evidence: img/site-visits-37-hz-client-dashboard-schedule.png, img/site-visits-38-hz-client-dashboard-dailylogs.png

### 8.5a Time clock and current screens (Houzz Pro)

- [ ] **SIT-176** A time clock is started from a "New Stopwatch" form with required Project and Service, an hourly rate, Billable and Taxable toggles and a description. Evidence: img/site-visits-39-hz-time-stopwatch-new.png (older UI (2021))
- [ ] **SIT-177** A running stopwatch shows the project and service, a large elapsed timer with a pause button, the start date, and "Add Another Stopwatch" (several can run at once). Evidence: img/site-visits-40-hz-time-stopwatch-running.png (older UI (2021))
- [ ] **SIT-178** Stopping a clock opens "Log Stopwatch" with date and editable Hours before `Log Time`. Evidence: img/site-visits-41-hz-time-stopwatch-log.png (older UI (2021))
- [ ] **SIT-179** The phone daily log view (2026) shows Share, date, project and address, creator, Overview, photos, a Weather card for the site address, "Last modified … by", and "Tap to add comments – Use @ to mention clients or team members". Evidence: img/site-visits-33-hz-phone-daily-log-2026-dark.png
- [ ] **SIT-180** The phone app supports a dark appearance (daily log shown in dark mode). Evidence: img/site-visits-33-hz-phone-daily-log-2026-dark.png
- [ ] **SIT-181** The project overview shows the site location with a map, a Maps link and Edit, plus client details, collaborators and the share state of the client and subcontractor dashboards. Evidence: img/site-visits-35-hz-project-overview-2026.png
- [ ] **SIT-182** The subcontractor dashboard preview toggles Desktop and Mobile and shows the shared Daily Logs as cards with date and first line. Evidence: img/site-visits-36-hz-dashboard-preview-2026.png

### 8.6 Site project list (magicplan home)

- [ ] **SIT-055** The site list shows project cards with a plan thumbnail, name, address (or "No Address") and created date/time. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png
- [ ] **SIT-056** The first tile is a dashed "New Project" tile with a `+` and remaining plan quota. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png
- [ ] **SIT-057** Filter tabs `All`, `Assigned to me`, `Favorites`, `Archived` sit above the project grid. Evidence: img/site-visits-45-mp-home-archived-empty.png
- [ ] **SIT-058** Each card shows stacked assignee avatars with a "+n" overflow. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png
- [ ] **SIT-059** A search field searches all projects the user can see. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png
- [ ] **SIT-060** The workspace/team name at top-left opens a "Switch Workspace" sheet with teams indented under workspaces and a disabled confirm button until one is chosen. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png
- [ ] **SIT-061** Long-press (or `…`) on a card opens Favorite, Duplicate, Move and Archive. Evidence: img/site-visits-44-mp-home-long-press-menu.png (older UI (before the 2024 redesign))
- [ ] **SIT-062** Favourited projects show a yellow star on the card (the capture has the All tab selected; Favorites-tab contents are from help text). Evidence: img/site-visits-43-mp-home-favorites-tab.png (older UI (before the 2024 redesign))
- [ ] **SIT-063** The Archived tab's empty state shows an icon, "Nothing archived yet." and an explanation that archived projects are kept and can be recovered or deleted. Evidence: img/site-visits-45-mp-home-archived-empty.png
- [ ] **SIT-064** Opening a project shows a "Preparing Project…" loading state. Evidence: img/site-visits-46-mp-preparing-project-loading.png
- [ ] **SIT-065** Bottom navigation on the app has Projects and My Account. Evidence: img/site-visits-42-mp-ipad-home-workspace-switcher.png, img/site-visits-109-mp-my-account.png

### 8.7 Site dashboard (magicplan project dashboard)

- [ ] **SIT-066** The project page has a left column (description, stats, address, forms, actions) and a right column of content sections. Evidence: img/site-visits-47-mp-project-dashboard-ipad.png, img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-067** A statistics strip shows floor area, wall area, number of floors and rooms with `See All`. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-068** The site address shows with a small map thumbnail and opens for editing. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-069** Each content section (Floor Plans, Photos, Estimates, Files) has a title, a sort subtitle, `See All (n)`, a `+` and a horizontal thumbnail strip. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png, img/site-visits-50-mp-project-dashboard-files-row.png
- [ ] **SIT-070** Floor plan thumbnails are labelled with the floor name and have a `…` menu. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-071** Photo thumbnails are captioned with where they are attached (project, floor • room) and the time. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-072** Estimates empty state shows dashed placeholder cards and the line "Create Estimates using your floor plan data." Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-073** File thumbnails show a file-type tag (the capture shows ESX and FML) and the file name. Evidence: img/site-visits-50-mp-project-dashboard-files-row.png
- [ ] **SIT-074** A Favorite action is labelled "Make available offline". Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-075** A destructive project action is red and has a subtitle warning that it is permanent. Evidence: img/site-visits-48-mp-project-dashboard-closeup.png
- [ ] **SIT-076** Project Info has name, description, author, creation date, living-area calculation and `+ New Field`. Evidence: img/site-visits-51-mp-project-info.png
- [ ] **SIT-077** The statistics popover has Rooms/Objects tabs and lists floors, rooms, doors, windows, three ground-surface figures, wall areas with/without openings and perimeter, each with an info icon. Evidence: img/site-visits-52-mp-statistics-popover.png
- [ ] **SIT-078** The browser version of the project page shows Address, Forms, Assigned To, Created By, Last Modification, Move Project and Archive. Evidence: img/site-visits-49-mp-cloud-project-page.png

### 8.8 Floors and rooms

- [ ] **SIT-079** Adding a floor offers "Most common" next floors and an "Other floors" list (basement levels, semi-basement, higher floors). Evidence: img/site-visits-54-mp-add-floor-picker.png
- [ ] **SIT-080** The floor editor shows the floor name in the top bar, a canvas with a dotted grid, and floor and view pickers at the bottom-left. Evidence: img/site-visits-56-mp-floor-details-panel.png
- [ ] **SIT-081** Rooms show their name and area in the centre. Evidence: img/site-visits-55-mp-floor-editor-forms-empty.png
- [ ] **SIT-082** `+ Insert` offers Room, Object, Note, Photo and Form. Evidence: img/site-visits-57-mp-insert-menu.png
- [ ] **SIT-083** "Add Room" lists the capture methods with a title and one-line explanation each (current: Manual-Scan, Add Square Room, Draw Room, Add Filler; older sheet also shows Start Auto-Scan and Import and draw). Evidence: img/site-visits-59-mp-add-room-methods-newer.png, img/site-visits-58-mp-add-a-room-methods.png (older UI (about 2023))
- [ ] **SIT-084** A filler-room option fills gaps between rooms, and a dismissible tip promotes multi-room scanning on capable devices. Evidence: img/site-visits-59-mp-add-room-methods-newer.png
- [ ] **SIT-085** Choosing a room type uses a Residential / Commercial switch with common types first and `See more`. Evidence: img/site-visits-60-mp-select-room-type-residential.png, img/site-visits-61-mp-select-room-type-commercial.png
- [ ] **SIT-086** A square room appears with dimension labels on every side and a hint "Tap outside the plan to exit the room." Evidence: img/site-visits-62-mp-square-room-created.png
- [ ] **SIT-087** Draw Room is a full-screen mode with `Cancel`, undo/redo, the hint "Close the shape to save", and other rooms greyed for reference. Evidence: img/site-visits-63-mp-draw-room-mode.png
- [ ] **SIT-088** Import and draw shows the imported image with a two-handle scale bar, the hint "Place the scale on a known dimension", `Hide image` and `Done`. Evidence: img/site-visits-64-mp-import-draw-set-scale.png
- [ ] **SIT-089** Rooms can be moved and snapped together; snapping shows green corner indicators. Evidence: img/site-visits-70-mp-assemble-snap-indicators.png, img/site-visits-69-mp-merge-rooms-mode.png
- [ ] **SIT-090** Edit Layout mode offers Merge Rooms. Evidence: img/site-visits-69-mp-merge-rooms-mode.png
- [ ] **SIT-091** Floor details show ceiling height, interior wall thickness, exterior wall thickness and floor name. Evidence: img/site-visits-56-mp-floor-details-panel.png
- [ ] **SIT-092** Undo and redo buttons are always visible in the editor. Evidence: img/site-visits-53-mp-room-selected-details.png

### 8.9 Scanning (magicplan)

- [ ] **SIT-093** Before a multi-room scan the app shows best-practice tips (lights on, one room at a time, close doors, use manual scan for open plans, size limit). Evidence: img/site-visits-65-mp-autoscan-tips.png
- [ ] **SIT-094** If a scanned room is not closed, a dialog explains it may not be imported and offers "Confirm Scan anyway" or "Discard & Rescan". Evidence: img/site-visits-67-mp-autoscan-room-not-closed.png
- [ ] **SIT-095** Scanning is done by walking the room with the phone held up; the live camera view with shutter controls stays on screen. Evidence: img/site-visits-66-mp-autoscan-phone-in-use.png (marketing video)
- [ ] **SIT-096** Manual scan starts with a calibration prompt ("Move iPad to start") and an illustration. Evidence: img/site-visits-68-mp-manualscan-move-ipad-to-start.png

### 8.10 Measuring and editing (magicplan)

- [ ] **SIT-097** Selecting a room outlines it, shows corner handles and dimension chains on every wall. Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-098** Room actions are Insert, Set Size, Edit Layout, Duplicate and Delete (red). Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-099** Imperial dimensions are shown in feet, inches and fractions (to 1/4"). Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-100** Metric dimensions are shown in metres to two decimals. Evidence: img/site-visits-71-mp-set-distance.png
- [ ] **SIT-101** Room details show floor area, wall area, perimeter and volume in a strip with `See All`. Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-102** Room details include ceiling height, living area %, floor, room type, room name and room colour. Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-103** Custom room fields (for example Flooring) appear under "Room Data" with an "Add Text" placeholder. Evidence: img/site-visits-53-mp-room-selected-details.png
- [ ] **SIT-104** Tapping a dimension opens "Change Measurement" with Laser and Reset buttons, a hint, picker wheels for feet / inches / fraction, and Apply. Evidence: img/site-visits-72-mp-change-measurement-popup.png
- [ ] **SIT-105** "Change Unit…" opens a Metric / Feet / Inches switch with a precision picker (1/2, 1/4, 1/8, 1/16) and Apply Changes. Evidence: img/site-visits-73-mp-change-units.png
- [ ] **SIT-106** Selecting a wall highlights it, shows a drag handle and split markers, and offers Add Corner, Add Wall, Split Room and Delete. Evidence: img/site-visits-74-mp-wall-selected.png
- [ ] **SIT-107** Wall details show length, "Display elevation in report" and "Load bearing wall" toggles. Evidence: img/site-visits-74-mp-wall-selected.png
- [ ] **SIT-108** A room can be split at a marker on a wall. Evidence: img/site-visits-75-mp-split-room-markers.png
- [ ] **SIT-109** A partial wall can be added from a point on a wall and positioned. Evidence: img/site-visits-76-mp-partial-wall.png
- [ ] **SIT-110** A diagonal measurement can be drawn corner to corner and shows its own length. Evidence: img/site-visits-77-mp-diagonal-measurement.png (older UI (about 2023))
- [ ] **SIT-111** Elevation View shows one wall face-on with neighbouring walls in perspective and lets the user place and dimension wall objects. Evidence: img/site-visits-78-mp-elevation-view.png
- [ ] **SIT-112** A Bluetooth laser can be connected from the measurement popup: "My Devices", "Nearby Devices", per-device Connect/"Connecting…", and a help link. Evidence: img/site-visits-79-mp-connect-laser.png
- [ ] **SIT-113** "My Devices" shows "No Bluetooth Devices" when none are paired. Evidence: img/site-visits-79-mp-connect-laser.png

### 8.11 Objects (magicplan)

- [ ] **SIT-114** The object library has search, an Edit option, a dismissible tip, and categories with item counts. Evidence: img/site-visits-80-mp-object-library.png
- [ ] **SIT-115** A firm can have its own "Company Objects" category at the top of the library. Evidence: img/site-visits-80-mp-object-library.png
- [ ] **SIT-116** Categories include Doors, Windows, Structural, Plumbing, Appliances, Kitchen Cabinets, Furniture, Electrical, Outdoors. Evidence: img/site-visits-80-mp-object-library.png
- [ ] **SIT-117** Object details show width, depth and height as editable values. Evidence: img/site-visits-81-mp-object-details.png
- [ ] **SIT-118** "Apply measures to…" copies an object's size to other objects. Evidence: img/site-visits-81-mp-object-details.png
- [ ] **SIT-119** An "Include in PDF" toggle controls whether object dimensions print, with an explanation when off. Evidence: img/site-visits-81-mp-object-details.png
- [ ] **SIT-120** "Display Label" controls whether the object's label shows on the plan. Evidence: img/site-visits-81-mp-object-details.png
- [ ] **SIT-121** Object actions are Insert, Set Distance, Duplicate and Delete. Evidence: img/site-visits-81-mp-object-details.png
- [ ] **SIT-122** Set Distance highlights corners/edges and shows the hint "Tap highlighted corners or edges to create dimensions" with a Done button. Evidence: img/site-visits-71-mp-set-distance.png
- [ ] **SIT-123** Elements with attached photos or notes show a yellow paper-clip bubble on the plan. Evidence: img/site-visits-53-mp-room-selected-details.png, img/site-visits-74-mp-wall-selected.png

### 8.12 Details panel, photos and notes (magicplan)

- [ ] **SIT-124** Whatever is selected (floor, room, wall, object), the side panel has the same three tabs: Details, Photos & Notes, Forms. Evidence: img/site-visits-56-mp-floor-details-panel.png, img/site-visits-53-mp-room-selected-details.png, img/site-visits-74-mp-wall-selected.png, img/site-visits-81-mp-object-details.png
- [ ] **SIT-125** On phone the panel is a bottom sheet opened by swiping up the bar that shows the selection name. Evidence: img/site-visits-82-mp-phone-details-access.png, img/site-visits-83-mp-phone-details-sheet.png
- [ ] **SIT-126** The Forms tab empty state shows an icon, "No forms yet.", an explanation and "Learn more". Evidence: img/site-visits-55-mp-floor-editor-forms-empty.png
- [ ] **SIT-127** Photos & Notes shows a photo grid with a `+` first cell and a Notes box. Evidence: img/site-visits-85-mp-room-photos-notes-tab.png, img/site-visits-84-mp-phone-floor-photos-notes.png
- [ ] **SIT-128** Notes open in an "Add Text" sheet with Cancel and Save and support dictation. Evidence: img/site-visits-86-mp-add-text-note.png
- [ ] **SIT-129** Adding a photo offers Camera or Photo Library. Evidence: img/site-visits-87-mp-add-photo-source-menu.png
- [ ] **SIT-130** The first camera use asks for camera permission with an explanation. Evidence: img/site-visits-88-mp-camera-permission.png
- [ ] **SIT-131** After capture, a Review screen lets the user change what the photo is attached to (project or a floor) before saving. Evidence: img/site-visits-89-mp-photo-review-attach-to.png
- [ ] **SIT-132** Review shows resolution, size and format, and offers Caption, Edit, Markup and Delete, with Save All. Evidence: img/site-visits-89-mp-photo-review-attach-to.png
- [ ] **SIT-133** Markup tools: Sharpie, Arrow, Text, Rectangle, Eraser, Path, Line, Ellipse, with fill colour, line colour, line width and corner radius. Evidence: img/site-visits-90-mp-photo-annotate-tools.png
- [ ] **SIT-134** Finetune sliders: Brightness, Contrast, Saturation, Exposure, Temperature, Gamma, Clarity, Vignette. Evidence: img/site-visits-91-mp-photo-finetune.png
- [ ] **SIT-135** The photo viewer shows caption, "Attached To" location, "Created By" with time, and Markup, Edit, Move, Download actions. Evidence: img/site-visits-92-mp-photo-viewer-panel.png
- [ ] **SIT-136** All Photos groups photos by date with location chips per day (All, project, each floor). Evidence: img/site-visits-93-mp-all-photos-by-date.png
- [ ] **SIT-137** View Options can switch Group By from Date Created to Floors. Evidence: img/site-visits-94-mp-photos-view-options.png
- [ ] **SIT-138** View Options has Group By, Sort By and Sub-group toggles. Evidence: img/site-visits-94-mp-photos-view-options.png
- [ ] **SIT-139** Select mode supports Select All, multi-select with checkmarks, and bulk Move, Download, Share, Delete. Evidence: img/site-visits-96-mp-photos-select-mode.png
- [ ] **SIT-140** Moving photos asks for a new location (project or a floor). Evidence: img/site-visits-96-mp-photos-select-mode.png
- [ ] **SIT-141** A floating "+ Add" button adds photos from the photo list. Evidence: img/site-visits-105-mp-web-gallery-options.png

### 8.13 Forms, fields, exports and sharing (magicplan)

- [ ] **SIT-142** Project-level forms open in a full-screen list with the note that only project-level forms show there. Evidence: img/site-visits-97-mp-forms-page.png
- [ ] **SIT-143** Admins define custom fields in the browser and apply them to project, floors, walls, rooms or object categories, with Save changes and Publish. Evidence: img/site-visits-98-mp-cloud-fields-builder.png (older UI (2024, "Custom Attributes"))
- [ ] **SIT-144** The export menu has Exports and Integrations tabs and lists Report PDF, Sketch PDF, Sketch Files and other formats with descriptions. Evidence: img/site-visits-99-mp-export-floor-plans-menu.png
- [ ] **SIT-145** Company-specific custom export buttons appear at the top of the export list. Evidence: img/site-visits-99-mp-export-floor-plans-menu.png
- [ ] **SIT-146** Report PDF settings include page layout, page size, room labels and scale options. Evidence: img/site-visits-100-mp-report-pdf-settings.png
- [ ] **SIT-147** The generated report has a branded cover with project name, "Submitted by", "Created on", location and a map. Evidence: img/site-visits-102-mp-pdf-editor-tools.png
- [ ] **SIT-148** In the browser, generated files are links with Update/Export buttons and a success badge; 3D model files are listed per floor and Statistics as one CSV and one PDF for the project. Evidence: img/site-visits-103-mp-cloud-export-list.png
- [ ] **SIT-149** A shareable link has separate permissions for the workgroup and for anyone with the link (can comment / can view / no access). Evidence: img/site-visits-104-mp-shareable-link.png
- [ ] **SIT-150** The share link can allow anonymous comments. Evidence: img/site-visits-104-mp-shareable-link.png
- [ ] **SIT-151** The share link has toggles for what is visible: details, notes, 360 images, files, elevation, photos, forms, estimate, company logo. Evidence: img/site-visits-104-mp-shareable-link.png
- [ ] **SIT-152** A web photo gallery can be published with title, description and toggles for date/time, created-by and captions. Evidence: img/site-visits-105-mp-web-gallery-options.png
- [ ] **SIT-153** A photo PDF can be generated with page size, rows per sheet and the same toggles. Evidence: img/site-visits-106-mp-photo-pdf-options.png
- [ ] **SIT-154** The project has a Files section for uploaded and generated documents. Evidence: img/site-visits-107-mp-files-section.png
- [ ] **SIT-155** PDFs can be annotated in-app (text, draw, signature, arrow, shapes, photo). Evidence: img/site-visits-102-mp-pdf-editor-tools.png
- [ ] **SIT-156** A statistics export lists per-floor, per-room volume, surfaces, wall areas, perimeters and window/door surfaces. Evidence: img/site-visits-108-mp-statistics-pdf.png
- [ ] **SIT-157** My Account shows profile, workspace with role badge, company profile, subscription, invite members, app preferences, help, and log out. Evidence: img/site-visits-109-mp-my-account.png
- [ ] **SIT-158** Company Profile holds logo, name, phone, email, website, address, and previews the watermark on exports. Evidence: img/site-visits-110-mp-company-profile.png

### 8.14 Photo capture benchmarks (CompanyCam)

- [ ] **SIT-159** Creating a site from the phone centres a map on the user's GPS position with the resolved address and Confirm/Cancel, and allows dragging the pin. Evidence: img/site-visits-111-cc-new-project-pin.png
- [ ] **SIT-160** The current site page shows name, address, assignee, group, `+ Label`, `+ Description`, To-Dos, Documents, Sales, Project Recaps and a Photos count. Evidence: img/site-visits-113-cc-weather-on-project.png
- [ ] **SIT-161** Site photos are grouped under date headers and show the photographer's avatar. Evidence: img/site-visits-112-cc-project-page-phone.png (older UI (2021))
- [ ] **SIT-162** Current weather temperature can be shown on the site page. Evidence: img/site-visits-113-cc-weather-on-project.png
- [ ] **SIT-163** A map of all sites shows pins and clusters with date, user, group and label filters and a list of results. Evidence: img/site-visits-114-cc-project-map-web.png
- [ ] **SIT-164** The camera offers photo, video, walkthrough and dual video modes, zoom presets, flash cycling and a Done button. Evidence: img/site-visits-115-cc-phone-camera.png
- [ ] **SIT-165** The camera shows the site name and live GPS coordinates. Evidence: img/site-visits-116-cc-camera-tag-chip.png (older UI (2021))
- [ ] **SIT-166** Tags chosen in the camera stay applied to every photo in the session and show as a removable chip. Evidence: img/site-visits-116-cc-camera-tag-chip.png (older UI (2021))
- [ ] **SIT-167** Photo annotation includes text, arrow, line, draw, circle, quad, timestamp, sticker, rotate, crop and adjust, plus description, comment and tags. Evidence: img/site-visits-118-cc-annotate-tools-phone.png
- [ ] **SIT-168** Measurements can be written onto photos as annotations. Evidence: img/site-visits-117-cc-photo-viewer-annotated.png
- [ ] **SIT-169** The photo viewer shows who took it and when, a description field, and comment/tag/draw/map actions. Evidence: img/site-visits-117-cc-photo-viewer-annotated.png
- [ ] **SIT-170** "After" photos can be lined up with a translucent or outline overlay of the "before" photo. Evidence: img/site-visits-119-cc-before-after-overlay.png
- [ ] **SIT-171** Photos can be filtered by tags with AND/OR and an "Untagged" option. Evidence: img/site-visits-120-cc-photo-tag-filter-web.png
- [ ] **SIT-172** Sites carry coloured status labels that can be created and edited from the phone. Evidence: img/site-visits-121-cc-project-labels-phone.png
- [ ] **SIT-173** A shared gallery opens in the browser without login and offers "Download All Photos". Evidence: img/site-visits-122-cc-gallery-share-page.png
- [ ] **SIT-174** A site checklist shows progress ("0/13 complete"), sections with Mark N/A, Yes/No/N/A answers, typed or dictated responses, and photo capture per item. Evidence: img/site-visits-123-cc-checklist-phone.png
- [ ] **SIT-175** When offline, the home screen says "You seem to be offline" and shows a banner "n items waiting to upload" with `View`. Evidence: img/site-visits-124-cc-offline-home-banner.png

- [ ] **SIT-183** The upload queue ("Upload Status") lists each pending photo with "Upload failed. Waiting to retry", a retry icon and a save-to-device icon. Evidence: img/site-visits-126-cc-upload-status-retry.png
- [ ] **SIT-184** The upload queue menu offers Retry All, Save All, Delete All Comments and Tags, and Delete All. Evidence: img/site-visits-127-cc-upload-status-menu.png
- [ ] **SIT-185** The camera's Offline tab lists starred, assigned and recent projects available without a connection and offers `+ New Project`. Evidence: img/site-visits-125-cc-offline-camera-projects.png

### 8.15 Unevidenced (needs a signed-in check)

These come from vendor help text only; no screenshot of the behaviour was captured. Do not count them as passed or failed until someone checks them in the product.

- U-01 Houzz Pro meeting types: name, format (phone/in-person/video), length 15 min to 4 h, availability; default 60-minute on-site visit. (help: set up meetings)
- U-02 Booking a meeting from a lead needs the lead to have an email; booking changes the lead stage to "Meeting Scheduled" automatically. (help)
- U-03 Lead self-booking via a copied link creates a lead and sends calendar invites to both. (help)
- U-04 Meeting fields include project address and notes; reschedule/cancel via Edit; both sides can reschedule. (help)
- U-05 Project meetings: right rail `Create Meeting`, `Manage` list with type filter and upcoming/previous. (help)
- U-06 Houzz daily log: AI `Write for Me`, `Refine`, `Suggest Tasks` → `Create Tasks`, tasks appear in Tasks & Punchlist. (help)
- U-07 Houzz daily log `Actions`: Duplicate and Edit, Publish to Client Dashboard, Delete; `Preview` as client. (help)
- U-08 Houzz daily log Share modal with Client Access and Subcontractor Access per sub; email on share. (help)
- U-09 Houzz daily log comments with Client/Team tabs. (help)
- U-10 Houzz daily log sections: schedule, team time entries, to-do list, Follow-Up Tasks; `+` in sections on phone. (help)
- U-11 Houzz phone daily log `Camera Walkthrough with AI` (video + narration transcribed into Overview). (help)
- U-12 Houzz phone daily log list filter by project and sort by log date / last updated / first updated. (help)
- U-13 Houzz scan: photos taken during a scan are pinned on the plan and saved to project Files and Photos. (help)
- U-14 Houzz scan save flow: keep furniture Yes/No, name, attach to lead/project; then View Floor Plan or Create Estimate from 3D Scan (AI estimate customisation). (help)
- U-15 Houzz mobile plan view settings: Recenter, units (ft, in, m, cm, mm), Show Rulers, Show Wall Dimensions, Show Grid; ruler tool. (help)
- U-16 Houzz desktop 3D planner: Draw Wall, typed lengths, end-direction arrows, New/Existing and load-bearing labels, Floor Plan/Dollhouse/Walkthrough views, settings list. (help)
- U-17 Houzz takeoff length separation types and AI count Search. (help)
- U-18 Houzz Files & Photos: nested folders, star, per-file permissions, client-visible comments, voice notes, trash recovery. (feature page)
- U-19 magicplan activity feed and @mentions with email rules; comments cannot be edited. (help)
- U-20 magicplan Auto-Scan Configure Floor Plan (Include Objects, Session Replay). (help)
- U-21 magicplan Manual-Scan corner mode, ceiling height by grid, Exit AR. (help)
- U-22 magicplan locked dimensions (lock icon) and Unlock. (help)
- U-23 magicplan in-app camera Torch, timestamp and GPS overlay, resolution settings; video up to 5 minutes. (help)
- U-24 magicplan Forms builder details (sections, mandatory, default values, Yes/No logic, signature type). (help)
- U-25 magicplan Report PDF include/exclude attachments, picture size, disclaimer, title block. (help)
- U-26 magicplan export versioning setting (keep "Sketch 2" instead of overwrite). (help)
- U-27 magicplan roles Limited/Standard/Manager/Admin/Owner and read-only "Request access" banner. (help)
- U-28 magicplan offline behaviour (favourites only; do not leave project while offline). (help)
- U-29 magicplan living-area calculation settings and above/below-grade living area statistics. (help)
- U-30 magicplan estimator: item libraries, cost rules, templates, statuses Sent/Accepted/Approved/Rejected, PDF/XLSX/QuickBooks export; tablet with internet or desktop only. (help)
- U-31 CompanyCam GeoFence project boundary on web; weather snapshot block in documents; photo map view. (help)
- U-32 Dark mode in magicplan and CompanyCam (no evidence found; Houzz phone dark mode is evidenced in SIT-180).
- U-33 Houzz Time Clock geolocation: with location set to "Always", projects within 10 km (6 mi) get a "Near You" badge and move to the top of the projects list; within 150 m (500 ft) the app prompts to clock in or out (in-app and push). (help: geo-location for time tracking on mobile)
- U-34 Houzz stopwatch from home "Time Clocks" section or Create → Clock In; select project and activity; pause/resume; iOS lock-screen controls; desktop stopwatch icon with last-24-hours entries. (help: stopwatch)
- U-35 Houzz June 2026: Two-Way Video Daily Logs (jobsite and speaker recorded together, AI transcript stored in project files). (press release 16 June 2026)
- U-36 Houzz June 2026: translation of Messages and Daily Logs in 10 languages, automatic or manual, shown beside or replacing the original. (press release)
- U-37 Houzz June 2026: app Offline Mode for project information and typed/voice notes. (press release)
- U-38 Houzz May 2026 3D Floor Plans: Elevations generated from plans, AI Custom Finishes, Annotations with notes, dimensions and callouts. (press release 27 May 2026)
- U-39 CompanyCam Offline Mode is phone-only; up to 60 recent, starred or assigned projects are cached; checklists can be completed only for fields opened before going offline and cannot be created or edited offline; clock in/out with photo works offline. (help: access offline mode)
- U-40 CompanyCam warns not to delete the app while items are queued; error "Contact your admin to gain access to this project" when access changed during upload. (help: troubleshooting uploads)
- U-41 CompanyCam PDF Reports: report title/subtitle, page header, page layout (changeable later), photo details toggles, Cover Page with Cover Photo / Company Logo / details toggles, report sections, `Generate PDF`, `Download PDF`; report templates saved from a report (structure and section summaries only, web only). (help search summaries; article pages returned 404 in a browser)
- U-42 CompanyCam shared report links expire after 30 days; a new link must be generated if not downloaded in time. (help search summary)
- U-43 CompanyCam Gallery links allow "Download All Photos"; Timeline photos download one at a time. (help: galleries and timelines)
- U-44 magicplan units are workspace-wide, set in My Account → App Preferences → Units or from Change Unit…; not changeable in the Cloud. (help: change units)

## 9. India adaptations and proposed decisions

These are adaptations and proposed ArchCRM decisions (not leader facts) based on the leader behaviour above for Indian interior-design and architecture firms. They are not descriptions of any leader. Each note says which leader behaviour it changes.

**Units and measurement display** (changes magicplan Change Measurement / Change Units, Houzz units)
- Indian site teams measure in **feet and inches** on site (carpenters, civil contractors) but drawings and vendor quotes often use **millimetres**. magicplan sets units once per workspace (Metric / Feet / Inches with a fraction precision) and Houzz sets them per floor plan (ft, in, m, cm, mm). For Indian firms a workspace default with a per-project override fits better, because one firm mixes feet-inch sites and mm drawings; add **mm** as a first-class unit (Houzz has mm; magicplan's help names only "Metric" and its captures show metres). Show the secondary unit in small text under each dimension (for example `10' 6"` with `3200 mm` below) because both parties read the same plan.
- Fractions: Indian tape readings are usually to the nearest 1/4" or 1/2"; keep magicplan's fraction wheel but default to 1/2".
- Areas: show **sq ft** by default; offer sq m. Never show acres or cents in this module.

**Carpet, built-up and super built-up area** (changes magicplan Statistics and Living Area Calculation)
- magicplan's three "ground surface" figures map to Indian terms as follows (unverified mapping, see section 10): **carpet area** under RERA is the net usable floor area inside the external walls, *including* internal partition walls and excluding balconies, verandahs and open terraces, which is closest to magicplan's *Ground surface with interior walls* with balcony rooms set to 0 %. magicplan's *Ground surface without walls* (excludes internal walls too) is the "usable/inner" figure some designers quote. *Ground surface with all walls* ≈ **built-up area**. **Super built-up area** (built-up plus a share of common areas) cannot be measured on site; it comes from the builder's documents and should be a typed field on the project.
- Show these three figures, labelled with the Indian terms, in the statistics strip and the report, with the definition in the info tooltip, as magicplan does with its `ⓘ`.
- Room-type percentages (magicplan Living Area %) should allow balconies, utility and dry balcony at 0 % for carpet area.

**BHK and room types** (changes magicplan Select Room Type)
- Add an India residential list: Living, Dining, Kitchen, Master Bedroom, Bedroom 2/3, Kids' Bedroom, Guest Bedroom, Pooja Room, Utility, Dry Balcony, Balcony, Toilet (attached/common), Powder Room, Store, Servant Room, Foyer, Passage, Study, Terrace. Project details should carry **BHK** (1RK, 1BHK, 2BHK, 2.5BHK, 3BHK, 4BHK+, Villa, Row house) and derive it from room types when possible.
- Commercial list should include Cabin, Workstation area, Conference, Pantry, Server room, Reception.

**Site address with landmark** (changes Houzz meeting "project address", magicplan project Address, CompanyCam GPS pin)
- Indian addresses need a **Landmark** field ("near Hanuman Mandir") and flat/tower/floor/society fields, plus PIN code. Use CompanyCam's pin-drop pattern to store exact coordinates, because many sites (new towers, villas under construction) have no reliable street address. Show a "Navigate" action that opens Google Maps.
- Society gate entry: add an optional "Gate pass / security contact" note on the visit.

**Visit booking and outcome** (changes Houzz meeting types and lead stage change)
- Default meeting types: **Site measurement** (60-90 min, in person), **Design presentation at site**, **Site supervision visit**, **Handover inspection**. The on-site type is the default, unlike Houzz where phone is first.
- The client invite must go by **WhatsApp** (text with date, time, address and map link) as well as email and calendar; most Indian clients will not open a calendar invite. Reminders on WhatsApp the evening before and two hours before.
- After the visit, record a **visit outcome**: Measured, Partially measured (access issue), Client not available, Rescheduled, Site not ready (civil work pending), Cancelled. Houzz only changes the lead stage on booking; the outcome should also move the lead or project stage (for example "Measurement done → Design").
- **Check-in at site, based on the leader pattern:** Houzz Pro's location-aware Time Clock badges projects within 10 km as "Near You" and prompts clock in/out within 150 m of the project location (section 3.8). Adapt it for visits: when the assigned person is within about 150 m of the visit's pinned location, prompt "Start visit" (check-in with time and GPS) and on leaving prompt "End visit". Record who went (designer, site supervisor, carpenter), because firms bill or pay site staff per visit. CompanyCam's clock-in with an optional photo, which works offline, is a useful addition for sites without signal.

**Offline and poor network** (changes magicplan sync rules and CompanyCam upload queue)
- Basements, new towers and lift lobbies often have no signal. The site-visit screen, room capture, photos, notes and checklists must work fully offline for an assigned visit, with CompanyCam's visible "n items waiting to upload" queue and per-item retry. magicplan's rule that only favourites are offline is too weak; any visit scheduled for today should be pre-downloaded automatically.
- Photos should be compressed on the device before upload on mobile data; keep originals for Wi-Fi upload.

**Photos and reports** (changes magicplan photo Review and CompanyCam camera)
- Keep magicplan's "attach to room" step and CompanyCam's GPS + timestamp stamp: Indian clients and builders dispute site condition (seepage, cracks, uneven floors) and a stamped photo pinned to a room is the evidence.
- Report and share-link text in English by default; allow Hindi labels on the client view later. Names may be in Devanagari; do not restrict text fields to ASCII.
- Share the report link over WhatsApp first; magicplan's share link already works without login, which suits clients who will not create an account.

**Money in estimates from measurements** (changes Houzz Create Estimate from takeoff/scan, magicplan Estimates)
- Amounts in INR with lakh/crore grouping (₹12,50,000), GST lines (CGST/SGST or IGST by place of supply), and rates per sq ft / running ft / nos, which are the units Indian carpentry, false ceiling, painting and flooring are quoted in. Running foot (rft) must be a unit for skirting, cornice, wardrobes and kitchen counters measured on site.

**Phone-first** (changes the leaders' tablet-first editing)
- magicplan is tablet-first and Houzz edits on desktop; Indian site staff carry Android phones (often without LiDAR). Every capture method that does not need LiDAR (square room, draw room, manual dimension entry, laser via Bluetooth, import and trace a builder's plan photo) must work on a mid-range Android phone in portrait, one-handed.

## 10. Open questions and unverified items

1. **Plan-to-estimate link in magicplan.** The help articles say estimates use "floor plan data" but do not show whether line items pull quantities (floor area, wall area, object counts) automatically. Needs a signed-in check of the Estimator.
2. **Houzz Pro "site visit" object.** Houzz has no entity called site visit; it is a meeting type plus scan plus daily log. Confirm whether the meeting record links to the later daily log or scan (no evidence either way).
3. **Houzz Pro desktop 3D planner and Files & Photos tab** were not captured as screenshots; all labels in 3.4 and 3.7 (Files) come from help text and need a visual check, including the May 2026 Elevations, Custom Finishes and Annotations.
4. **Houzz Pro daily log screens**: the desktop list is from a 2020 video and the desktop editor from a 2024 video, both before the June 2026 update (two-way video, translation, offline). The phone view is November 2026. A current desktop daily-log list was not captured.
5. **Houzz help says "Customize"**, the 2024 UK screen says "Customise" (regional spelling). Use the user's locale.
6. **magicplan dashboard differences between builds**: some frames show `Files and Sharing` and `Delete This Project…` in the left column, newer help says `Archive` replaced delete and exports moved to the export icon. The Archived-tab empty state confirms archive exists in current builds.
7. **magicplan "Define corners" vs "Draw Room"**: two names for the same method in different builds.
8. **Dark mode**: Houzz Pro's phone app has a dark appearance (SIT-180); not observed in magicplan or CompanyCam.
9. **Error states** (failed upload, sync conflict, scan failure other than "Room shape is not closed") were not observed beyond the CompanyCam upload banner.
10. **Keyboard shortcuts**: Houzz documents a few: in the 3D planner, Esc stops wall drawing and typing a number while drawing sets the wall length; in takeoffs, holding Space pans and Settings has a Keyboard Shortcuts list. The magicplan app is touch only. No full shortcut list was captured.
11. RERA carpet-area definition note in section 9 is from general knowledge, not from a source opened today; verify against the RERA Act text before labelling.
12. **Houzz Time Clock location prompt** (150 m / "Near You") and **CompanyCam PDF Reports** were not captured as screenshots (U-33, U-41).

### 10.1 Build decisions (ArchCRM, not leader facts)

- **Dark mode:** ArchCRM needs light and dark for every screen in this module (owner rule). Houzz's phone dark mode is a reference; magicplan and CompanyCam give no pattern.
- **Keyboard shortcuts:** desktop shortcuts for this module will be ArchCRM's own, since no leader publishes a full set; reuse Esc to cancel drawing and number entry while drawing from Houzz.

