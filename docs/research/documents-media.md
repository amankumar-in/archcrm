# Documents and media: research on the leaders' real products

**Prepared:** 20 December 2026 (revised the same day after an independent review: sharing settings, approvals, eSignature, Houzz client approvals and Procore drawing intake added; outdated claims corrected). **Module slug:** `documents-media`. **Checklist ID prefix:** `DOC`.

**Leaders:** Google Drive (main leader for file management, upload, preview, versions, sharing, search, trash, phone app and document scanning). Houzz Pro (leader for design-firm use: project Files & Photos, the client dashboard, mood boards and client approvals). Procore Drawings (secondary leader for drawing sheets, revisions, markup and revision comparison).

**Scope.** This file describes what these three products really do for drawings, photos, videos, contracts and other project files, and for getting a client to see and approve them. It covers the desktop web app screen by screen, the phone apps, dark mode, customisation, and a checklist a reviewer can run against a built product. It does not describe ArchCRM. India notes are kept in their own section at the end and are not part of the leader description.

---

## 1. How to read this file

- Every screenshot is a capture of the leader's real screen. Sources are of four kinds: Google's own Workspace Updates blog and App Store listing, the CustomGuide interactive Drive tutorial (real 2019 Drive screens with orange numbered callouts added by CustomGuide), press articles by 9to5Google (real screens captured by the reporter), and frames from YouTube walkthroughs recorded by users in 2025 and 2026. Each caption says which.
- **Interface era matters.** Drive's web interface was redesigned in 2023 (Material 3). Screens marked *2019* show the older layout. Use them only for dialogs whose content has not changed (manage versions, rename, move warning, delete forever, advanced search fields, folder colour palette). For layout, spacing and visual style, follow the *2023–2026* screens.
- **Locale.** The 2026 screens come from two recorders. One uses US English ("Trash", "Organize", "Move to trash"). The other uses UK English ("Bin", "Organise", "Move to bin"). Both are the same product.
- **YouTube zoom.** Some 2026 frames were recorded with zoom-in effects added by the video creator (for example the share dialog close-ups). The UI itself is unchanged.
- **Viewer era.** Google replaced the Drive file viewer in December 2025 (S16). Screens with a floating "Page n / N" bar at the bottom (images 45, 93) show the older viewer; the current PDF viewer has the page counter and zoom in a top toolbar (image 43). Build the viewer from the current one.
- **Houzz era.** Images 67–74 come from Houzz's December 2023 videos and show an older project menu (Selections, Proposals, Time & Expenses). Images 81 and 99–102 (2026) and 103–107 (2025) show the current menus.
- Checklist items each cite at least one screenshot (`Evidence: img/...`). Behaviour that is documented in help text but not visible in any screenshot is listed separately in section 9 ("Unevidenced").

## 2. Sources checked

All URLs below were opened on 20 December 2026 unless marked otherwise.

| # | Source | What it confirmed |
|---|---|---|
| S1 | https://support.google.com/drive/answer/2424368 (Upload files & folders, computer and Android tabs) | New > File upload / Folder upload; drag into a folder; same-name upload becomes a revision unless you click "Keep both files"; "Convert uploads to Google Docs editor format" setting; Android "Transfer files only over Wi-Fi" setting |
| S2 | https://support.google.com/drive/answer/2375091 (Organize your files) | New > Folder; Organize > Move; folder colour applies only to your own view; star via Organize > Add to starred; rich-text descriptions in the Details panel |
| S3 | https://support.google.com/drive/answer/2375114 (Search for files, computer and Android) | Filter chips Type, People, Modified; chips also inside the search dropdown; typing "doc" suggests a Documents chip; remove one chip or "Clear filters"; results sorted by relevance; full search-operator table (owner:, to:, from:, type:, before:/after:, is:starred, is:trashed, title:, etc.); find files by size via Storage |
| S4 | https://support.google.com/drive/answer/2409045 (Check activity & file versions) | Info button opens Details/Activity; Manage versions; versions may be deleted after 30 days or after 100 newer versions unless "Keep forever"; upload new version; download/delete a version; owner stays the same when someone else uploads a version |
| S5 | https://support.google.com/drive/answer/2563044 (Keyboard shortcuts for Drive on the web) | Full shortcut list: Ctrl+/ shows list; arrow selection; Shift+arrow extend; Enter open; F2 rename; Ctrl+Alt+A share; Ctrl+Alt+M move; Ctrl+Alt+S star; Delete/# remove; Ctrl+Z undo; / search; preview Ctrl+Alt+P, Esc close, Space play/pause, +/- zoom; Alt+V then D/A/E toggles details/activity/approvals panes; Alt+T then Q density |
| S6 | https://support.google.com/drive/answer/2375102 (Delete files) | Move to Trash vs Remove (not owner); trash still counts to storage; deleted forever after 30 days; Empty trash > Delete forever |
| S7 | https://support.google.com/drive/answer/2405957 (Recover a deleted file) | Trash lists deleted files; sort by trashed date; right-click > Restore; 30-day retention |
| S8 | https://support.google.com/drive/answer/2494822 (Share and manage access, computer and Android) | Viewer/Commenter/Editor; folder inheritance; 600-address limit; Notify people checkbox; General access Restricted / Anyone with the link / your organisation; Copy link; Remove access; Add expiration (work accounts); prevent download/copy/print; prevent editors from sharing; transfer ownership; "Limit access" for folders; External badge |
| S9 | https://support.google.com/drive/answer/9387535 (Get approvals on files) | Approval request with approvers, due date, message, optional lock; "Require all approvers to review the same content"; Approve/Reject with note; approval sidebar; change approver, add approvers, change due date, cancel; search Approvals: Awaiting my approval / Requested by me. (This user page still says "Enterprise and Education Plus only"; that is out of date, see S41.) |
| S10 | https://support.google.com/drive/answer/2375012 (Use files offline, computer and Android) | Offline needs Chrome/Edge and the Docs Offline extension; Android "Make available offline" from the file's More menu; Menu > Offline lists offline files |
| S11 | https://support.google.com/drive/answer/3145835 (Scan documents, Android tab) | Camera button bottom right; blue outline crop; Manual / Auto capture; Crop & Rotate, Filter, Clean, Add page, Retake, Delete; Done; file name or suggested title; PDF or JPG; Location; Save; "Drive scan" home-screen widget |
| S12 | https://workspaceupdates.googleblog.com/2023/11/introducing-new-homepage-view-in-google-drive.html | Home becomes the default landing page; Material 3 |
| S13 | https://workspaceupdates.googleblog.com/2022/02/search-chips-in-google-drive-generally-available.html and .../2021/11/Google-Drive-Search-Chips-Beta.html and .../2023/03/find-files-quicker-with-search-chips-in-google-drive.html | Search chips: Location, File type, People, Last modified, Title only, To do/Tasks (Approvals: Awaiting my approval, Requested by me; Follow-ups); Clear all; date presets and custom range |
| S14 | https://workspaceupdates.googleblog.com/2020/04/new-file-sharing-dialog-google-drive.html | Share dialog separated into people list and "Get link" section with Copy link |
| S15 | https://workspaceupdates.googleblog.com/2024/10/modern-video-player-in-google-drive.html, .../2025/07/thumbnail-previews-show-video-progress-google-drive-videos.html, .../2026/02/introducing-new-video-player-experience-in-drive-on-ios-devices.html | Modern video player: play/pause, 10-second back and forward, time, volume, captions, speed, settings, full screen; scrub-bar thumbnails for new uploads; same player on iOS |
| S16 | https://workspaceupdates.googleblog.com/2025/12/google-drive-web-modern-file-viewer-interface.html | Modern viewer for PDF, video, image, audio: page thumbnails rail, page counter, zoom, print, download, Share; image 43 shows an "Open ▾" button, and its Comment and Request eSignature labels are read from the image, not named in the post |
| S17 | https://workspaceupdates.googleblog.com/2023/11/updates-to-google-drive-scanner-on-android-and-ios.html and .../2026/06/quickly-scan-multiple-pages-in-google-Drive-on-Android.html | Scanner auto capture, viewfinder, import from camera roll; multi-page capture in one shot on Android (8 GB RAM devices) |
| S18 | https://9to5google.com/2023/02/23/google-drive-docs-material-you-redesign/ and https://9to5google.com/2023/03/17/google-drive-material-you-rollout/ | Material 3 web layout; row hover actions Share / Download / Rename / Add to starred; grid view |
| S19 | https://9to5google.com/2023/03/30/google-drive-search-filters/ | File type chip menu list; chip applied state with check and X |
| S20 | https://9to5google.com/2023/11/07/google-drives-new-home-screen-how-to/ and https://9to5google.com/2024/03/22/google-drive-home-search/ | Home: Suggested Files / Folders toggle, Reason suggested column, Location column, "Show more files"; "Welcome to Drive" with search box in the page |
| S21 | https://9to5google.com/2023/11/10/google-drive-new-homepage-mobile/ | Phone Home with Suggested and Activity tabs; Activity chips All, Access requests, Approvals, Recent; bottom bar Home, Starred, Shared, Files |
| S22 | https://9to5google.com/2025/08/27/google-drive-material-3-expressive-redesign/ and https://9to5google.com/2026/01/06/google-drive-m3-expressive-redesign-complete/ | Android: list/grid button group, FAB menu (Folder, Upload, Scan, Google Docs, Google Sheets, Google Slides), short bottom bar |
| S23 | https://9to5google.com/2026/05/29/google-drive-document-scanner-wide/ | Scanner screen: "Position document in frame", Manual / Auto capture, gallery import, "Move document edges into view" |
| S24 | https://apps.apple.com/us/app/google-drive/id507874739 | Official iPhone screenshots: Home list, New sheet (Upload file, Scan document, Take photo, Create folder, Docs/Sheets/Slides), search chips, Activity tab |
| S25 | https://www.customguide.com/course/google-drive/ (lessons: views, search, open files, create folder, move, star and colour code, delete and restore, share, change general access, upload and download, file versions) | 2019 Drive screens of: New menu, Create in a shared folder?, Rename, Move to picker, "Some people may lose access", folder colour palette, Starred view, Trash, Delete forever?, advanced search panel, full right-click menu, preview bar, manage versions, version row menu, sharing settings with expiry, link toast with Undo, Settings |
| S26 | https://www.torontomu.ca/google/getting-started/google-drive/google-approvals/ | Drive Approvals tab in the right panel: "No approved versions", "Make a request" |
| S27 | YouTube "Google Drive Complete Beginners Guide 2026", Think Tutorial, https://www.youtube.com/watch?v=PHlIoOGKreA (published 10 Mar 2026). Frames at 2:00 (Search results), 2:50 (Storage), 4:55 (empty folder), 5:20 (Uploading panel), 5:45 (4 uploads complete), 6:10 (move toast with Undo), 7:25 (selection bar and right-click menu with Organize submenu), 8:40 and 9:05 (Share dialog, General access role menu), 11:10 and 11:35 (iPhone empty folder, New sheet) | Current US-English web UI and iPhone app |
| S28 | YouTube "Google Drive Tutorial for Beginners 2026 – FULL Course", Aura Guides, https://www.youtube.com/watch?v=ZF1tvt6VpaI (published 15 Dec 2026). Frames at 24:27 (dark Home), 35:46 (dark right-click Share submenu), 52:14 (search dropdown), 1:26:56 (Bin), 1:47:56 (upload cancelled), 1:50:36 (Add shortcut dialog), 1:53:26 (Download ready), 2:02:16 (Last 7 days chip and loading), 2:14:06 (Activity panel), 2:18:31 (upload "Version 2"), 2:36:07 (Settings menu), 2:36:57 (Keyboard shortcuts dialog) | Current UK-English web UI in dark mode |
| S29 | YouTube "How To Use Google Drive On iPhone", Howfinity, https://www.youtube.com/watch?v=76QmViYFFz0 (28 Sep 2025). Frames at 1:55 (camera permission and scan view), 2:55 (Upload to Drive naming screen), 3:15 and 4:15 (file action sheet) | iPhone action sheet labels, scan flow |
| S30 | https://pro.houzz.com/pro-help/r/how-to-access-and-organize-your-files (text via fetch; the page refuses automated browsers) | Files & Photos under Management; Upload Files > From Local Files / From Company Files / From Google Drive; drag and drop; Create Folder; search, filter by upload date, file type, attached-to document; "Show Starred only"; list and grid; preview with Client/Team comments; Manage Permissions with Published / Not Published and Subcontractor Access; Trash Folder; restore and delete permanently; right-click actions |
| S31 | https://pro.houzz.com/pro-help/r/how-to-preview-and-share-the-client-dashboard (text) | Client dashboard sharing by email or Copy Link; link expires one year after first share; unshare from Dashboards panel; client not notified on revoke; Files & Photos shared via Manage Permissions > Published |
| S32 | https://pro.houzz.com/pro-help/r/how-to-use-your-project-dashboard-for-clients (text) | What the client sees: Files & Photos search, filter, sort, list/grid, open, download, preview with comments and info panel, zoom; Selections approve/decline with comments; Contracts "View" and sign |
| S33 | https://pro.houzz.com/pro-help/r/how-to-use-selections-in-houzz-pro, .../how-can-i-create-a-mood-board, .../how-to-share-mood-boards, .../how-to-add-photos-and-videos-on-the-mobile-app (text) | Selection board approvals (Single / Multiple selection modes, notifications, Convert); mood board canvas tools and share options (Print, Download PDF/JPEG, Present, Publish, Email, Copy Link; view-only for client); mobile capture: Photo / Video / Walkthrough, 2-minute video limit, audio notes, markup (arrows, rulers, drawing, stickers, text), Upload |
| S34 | YouTube "Houzz Pro: Client Dashboard", Houzz Pro, https://www.youtube.com/watch?v=HX9qL5Pd9FI (11 Dec 2023). Frames at 0:50, 1:35, 2:05, 2:35, 3:05 | Preview Client Dashboard screen, Files tab, Share as Email / Link, Link sharing toggle, Copy link, client email with "View Dashboard", project overview tiles |
| S35 | YouTube "Houzz Pro: Creating Mood Boards", Houzz Pro, https://www.youtube.com/watch?v=NL9UTfqEzC8 (11 Dec 2023). Frames at 0:10, 1:00, 2:40 | Mood Boards list, empty board, item context menu |
| S36 | YouTube "Houzz Pro Tutorial (2026)", Mindly Nova, https://www.youtube.com/watch?v=o2FnMQK2HsU (7 Aug 2026). Frames at 6:00, 7:00 | Project overview right panel (Upload Files, Dashboards "Not Shared"), left menu, "Import Google Drive Files Fast" premium prompt |
| S37 | https://apps.apple.com/us/app/houzz-pro/id1488002482 | Houzz Pro iPhone home: Create New (Take a Photo, 3D Room Scan, Message, Task, Estimate, Invoice, Lead, Daily Log), Projects list |
| S38 | https://v2.support.procore.com/product-manuals/drawings-project/tutorials/view-drawings/ and .../compare-drawing-revisions/ and .../mark-up-a-drawing/ (text and figures) | Drawing viewer toolbar (Download, Markup, Filter, Info, Search, Activity, exit), arrow-key navigation between drawings and revisions, zoom; compare two revisions with legend (Added in this revision / Removed in this revision); Compare Set emails a PDF; markup tools, Personal vs Published layers |
| S39 | YouTube "Procore – Drawings Tool – View Drawings" and "– Mark Up Drawings", https://www.youtube.com/watch?v=IRPJk76dKSM and https://www.youtube.com/watch?v=nMzU0ezrqro (2025). Frames at 0:56 and 1:10 | Drawing info page with Versions table; markup toolbar and colour palette |
| S40 | https://workspaceupdates.googleblog.com/2026/06/request-lightweight-document-alignment-with%20approvals%20in%20Google%20Drive.html | Alignment approvals (June 2026): unticking "Require all approvers to review the same content" in the Request approval dialog shows "Approvals are not reset by edits to the file"; with it ticked, "Edits during the approval process will reset any recorded approvals. The file is locked once it is fully approved." Off by default for users. |
| S41 | https://knowledge.workspace.google.com/admin/drive/manage-approvals (admin help) | Editions with Drive approvals: Business Standard, Business Plus, Enterprise Standard, Enterprise Plus, Education Plus, Essentials, Enterprise Essentials, Enterprise Essentials Plus (and legacy G Suite Business) |
| S42 | https://workspaceupdates.googleblog.com/2024/12/esignature-for-pdf-files-google-drive.html and https://support.google.com/drive/answer/12315692 | eSignature on PDFs in Drive (Dec 2024): fields Signature, Initials, Name, Text field, Date signed; More > eSignature; add signers; Request signature; a separate copy is created and shared with signers; signers can only sign; requests can be cancelled. Editions: Business Standard/Plus, Enterprise Starter/Standard/Plus, Essentials, Enterprise Essentials Plus, Education Plus, Workspace Individual; admin must enable |
| S43 | https://support.google.com/drive/answer/7166529 (Share files from Google Drive) | Current sharing settings labels: "Allow editors to change permissions and share"; "People who can download, copy, print, and access" with Editors / Commenters / Viewers checkboxes; "Add expiration" from the arrow beside a person's name (work or school accounts only; folders: Viewer role only); "Limit access" on folders. S8 adds "Select a date within one year". |
| S44 | YouTube "Request Approval for Drive Files (Google Drive)", CITC TAR UMT, https://www.youtube.com/watch?v=ISLjdaM-Dj4 (15 Jun 2026). Frames at 0:56, 1:44, 2:32, 2:56, 3:20, 3:32 | Full approval flow: Request approval dialog, "Someone needs access" prompt, approval email, "Pending approval" banner with Reject / Approve, Approvals sidebar with View changes, "Approve request?" dialog |
| S45 | YouTube "Use eSignature for PDF Files in Drive (Google Drive)", CITC TAR UMT, https://www.youtube.com/watch?v=0NPCq27vaQY (18 Dec 2024). Frames at 0:52, 1:34, 2:16, 2:44, 2:58, 3:12 | eSignature panel, field placement, Request eSignature dialog, signer email, signer banner, "Adopt your signature" |
| S46 | YouTube "Using Expiration Dates in Google Drive Sharing – 2025 Update", The Gmail Playbook, https://www.youtube.com/watch?v=ur7VAaHZY5g (17 Jan 2025). Frames at 0:58, 1:28, 1:48 | Invite view with role menu, "Access expires <date, time>" row with edit and delete icons and a date/time picker |
| S47 | YouTube "How To Disable Download Option On Shared Files In Google Drive (Updated 2026)", AI Mastery, https://www.youtube.com/watch?v=e0elvwDCqCY (8 Apr 2026). Frames at 0:58, 1:22, 1:34 | Folder settings page "Settings for '<folder>'": "Allow editors to change permissions and share", "Limit access to '<folder>'", toasts "Access updated" and "Access to Project has been changed.", banner "This folder has limited access." |
| S48 | YouTube "How to Use Your Project Dashboard (For Clients)", Houzz Pro, https://www.youtube.com/watch?v=-MsKFFanfPo (31 Mar 2025). Frames at 0:06, 0:36, 1:46, 2:36, 3:06 | Client side of Houzz Pro: invite email, Home banners "Review Estimate" / "Go to Payment", Financials with Approve and Pay, Files & Photos with All / Houzz Files / Google Drive, selection board with Decline / Approve and an Approved mood board |
| S49 | YouTube "How to Set Up Your Client Experience in Houzz Pro", Houzz Pro, https://www.youtube.com/watch?v=CY85fMfBvt4 (9 Dec 2026). Frames at 3:30, 6:30, 15:30, 17:00 | Customize Client Dashboard toggles, Share Client Dashboard dialog, "Share Schedule – Who has access: Publish to Client Dashboard / Published, Subcontractor Access", client selection view with comments and Decline / Approve |
| S50 | Procore v2 support: https://v2.support.procore.com/product-manuals/drawings-project/tutorials/ pages upload-drawings, review-and-confirm-drawings, upload-drawing-revisions, add-a-drawing-area, create-a-drawing-set, automatic-drawing-sheet-linking, mark-up-a-drawing, compare-drawings-in-the-drawings-tool-open-beta, view-drawing-hyperlinks-in-the-new-drawings-viewer-open-beta, pinning-and-connected-items-in-the-drawings-tool-open-beta, create-and-manage-private-and-public-markup-layers-in-the-drawings-tool-open-beta (text and figures) | Drawing upload to a set (PDF 1.6+), OCR of number/title/discipline, revision from the number (after first decimal or underscore), "Get From Filename", Items to review, Confirm New Drawings page, Confirm All; drawing areas; automatic sheet links on callouts; markups carry over to new revisions; New Drawings Viewer (Beta): Compare with Overlay (blue/red/black) and Side-by-side (Link Zoom, Show Semantics), Hyperlinks layer, Connected Items pins, My Markups / public and private layers |
| S51 | Procore v2 support: documents-project and photos-project tutorials (check-files-in-or-out, download-a-previous-version, manage-permissions, retrieve-from-recycle-bin; view-photos, upload-photos, mark-a-photo-as-private, mention-someone-in-a-photo-comment, export-photos-as-a-pdf; procore-maps view-photos-on-the-map) | Documents: check out/in with new version and comment, previous versions, per-folder Make Private, recycle bin. Photos: albums, private photos, comments with @mentions, PDF export, map of photo locations |
Not opened: help.houzz.com page images (the site returned "429 Too Many Requests" to the headless browser, so Houzz screens come from Houzz's own YouTube videos and App Store listing instead). support.procore.com main site (blocked by CloudFront; the v2 site was used). Google Play listing (iPhone listing used instead).

---

## 3. Screen-by-screen walkthrough: Google Drive (web)

### 3.1 App shell (present on every Drive screen)

**How you get there:** `drive.google.com`. Since November 2023 the default landing page is **Home** (S12); My Drive is one click away in the left rail. Folder URLs follow `drive.google.com/drive/folders/<id>`; My Drive is `/drive/my-drive`; search is `/drive/search?q=...`; Storage is `/drive/quota`; Trash is `/drive/trash` (seen in the address bar in S27 frames).

**Regions (desktop, about 1400 px wide):**

- **Top bar (about 64 px tall).** Left: hamburger (older layouts), Drive logo and the word "Drive". Centre-left: a wide rounded search field with a magnifier icon, placeholder "Search in Drive", and a "search options" icon (sliders) at its right end. Right: Ready for offline / support (?) icon, Settings (gear), Gemini (sparkle) in 2025–2026 builds, Google apps grid, account avatar.
- **Left rail (about 256 px).** A large **+ New** button at the top (raised, rounded rectangle). Below it, in order (2026): Home, My Drive (with expand caret), Computers (with caret), a gap, Shared with me, Recent, Starred, a gap, Spam, Trash (or "Bin" in UK English), Storage. Under Storage: a thin usage bar and text such as "402.73 GB of 2 TB used", then a pill button "Get more storage" (older: "Buy storage"). The selected item has a pill-shaped light-blue fill.
- **Main card.** The content area is a white rounded card on a pale grey-blue page (light mode) or dark grey card (dark mode). Its header holds the location title with a dropdown caret (for example "My Drive ▾" or a breadcrumb "My Drive › Google Drive Tutorial Fo… ▾"), and on the right a segmented **list / grid** toggle (the active side shows a check mark) and an **(i)** View details button.
- **Right side panel (collapsible strip, about 56 px).** Calendar, Keep, Tasks, Contacts icons and a "+" for add-ons, with a "›" to hide it.

![My Drive in the 2023 Material 3 layout: left rail with New, Priority, My Drive, Shared drives, Computers, Shared with me, Recent, Starred, Spam, Trash, Storage and the storage meter; chips File type / Last modified / People; Suggested cards; list with Name, Owner, Last modified, Size and a kebab per row. Source: 9to5Google, S18.](img/documents-media-01-drive-web-mydrive-list-suggested-chips.png)

![My Drive in March 2026 (US English): chips Type, People, Modified, Source; columns Name, Owner, Date modified (sorted, arrow), File size, and a "Sort" control at the far right; the upload panel "4 uploads complete" is docked bottom right. Source: YouTube S27, 5:45.](img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png)

### 3.2 Home

**Purpose:** a starting page that predicts what you need. **Path:** left rail > Home (default landing page).

**Layout (2026):** heading **"Welcome to Drive"** with its own large search field centred under it in some builds (S20), then chips **Type, People, Modified, Location**. Two collapsible sections: **Suggested folders** (a row of folder cards, each with name, location such as "in My Drive" or "in Shared with me", and a kebab) and **Suggested files**. Suggested files is a list with columns **Name, Reason suggested, Owner, Location**, or a grid of thumbnail cards; a list/grid toggle sits at the right of the section. "Reason suggested" text reads like "You opened • 3:45 PM", "Jessie Williams shared with you • 7:05 AM", "You edited • Jan 22, 2022", "So Duri commented • 1:10 PM", "You often open around this time". "View more" / "Show more files" appears at the bottom.

**Interactions:** Files/Folders segmented toggle in the 2023 layout; hovering a row shows the same quick actions as My Drive; rows have kebab menus.

![Home in 2023 with "Suggested" and a Files / Folders toggle, chips Type, People, Modified, Location, and columns Name, Reason suggested, Owner, Location; a hovered row shows quick actions; "Show more files" button. Source: 9to5Google, S20.](img/documents-media-04-drive-web-home-suggested-files.png)

![Home with "Welcome to Drive" and the search field moved into the page; left rail shows Home, Activity, Workspaces: this was a 2024 test build and that rail did not ship; do not use it for navigation. Source: 9to5Google, S20 (2024).](img/documents-media-05-drive-web-home-welcome-search.png)

![Home in dark mode (December 2026, UK English): Suggested folders cards and Suggested files list with Reason suggested and Location columns. Source: YouTube S28, 24:27.](img/documents-media-06-drive-web-dark-home.png)

### 3.3 My Drive and folder list view

**Purpose:** browse your own files and folders. **Path:** left rail > My Drive, then double-click folders. The header shows a breadcrumb; the last crumb has a ▾ that opens the current folder's action menu (same items as the right-click menu for that folder).

**Filter chips row (2026):** Type ▾, People ▾, Modified ▾, Source ▾ on My Drive; Home adds Location ▾; search results add Location, Title only, To do. Chips are outlined pills; when a value is chosen the chip turns filled blue, shows a check mark at the left and an **×** at the right, and a text button **"Clear filters"** appears after the chips (S28 frame).

**Columns (2026):** Name (folder or file-type icon, name, then inline badges: shared-people icon, star, offline), Owner (avatar plus "me" or a name), Date modified (with "me" or editor name in older builds), File size ("—" for folders), and at the far right a **Sort** control (lines icon). Clicking a column header sorts by it; the active sort shows an arrow (↑ or ↓) in a filled circle. Each row has a kebab (⋮) "More actions" at the right. Folders are listed first by default ("Folders on top" is a sort option, unverified label).

**Density:** rows about 48 px in the default density. The Settings page offers Density (2019 screen shows "Comfortable" with a dropdown); keyboard shortcut Alt+T then Q cycles density (S5).

**Grid view:** toggled from the list/grid control. Shows a "Suggested" row of large cards, then a **Folders** section of compact folder tiles (icon, name, kebab), then a **Files** section of thumbnail cards. A "Last modified ↑" sort control sits at the right of the Folders heading. A selected tile shows a blue outline.

![Grid view: "Suggested" cards with "You created yesterday" etc., a "Folders" section with folder tiles and kebabs, the "Work" folder selected with a blue outline, and "Last modified ↑" sort at right. Source: 9to5Google, S18.](img/documents-media-03-drive-web-grid-view-folders.png)

**Row hover:** on wide screens, hovering a list row reveals four icon buttons before the kebab: **Share** (person+), **Download**, **Rename** (pencil), **Add to starred** (star). Each has a dark tooltip ("Share").

![Row hover quick actions Share, Download, Rename, Add to starred with a "Share" tooltip. Source: 9to5Google, S18.](img/documents-media-07-drive-web-row-hover-actions.png)

**Selection and multi-select:** clicking a row selects it (light-blue fill). Ctrl/Cmd-click adds, Shift-click selects a range, Ctrl+A selects all visible (S5). When anything is selected, the chips row is replaced by a **selection bar**: **×** (clear), "**1 selected**" (or "3 selected"), then icon buttons **Share**, **Download**, **Move**, **Move to trash**, **Copy link**, and a kebab for more. In 2026 builds a "Summarize this file" pill (Gemini) can appear in the bar. In the **2019** layout, selecting one item showed its **location path** at the bottom of the list (for example "My Drive › Files › Meeting Documents › Discover Canada Meeting Memo.docx"). No 2026 frame shows this bar (image 08 has one item selected and no bar), so it may have been removed; the 2026 Search results page shows a Location column instead.

![Selection bar "1 selected" with Share, Download, Move, Trash, Copy link and More, plus the right-click menu open on "Untitled document" with the Organize submenu (Move ⌥⌘M, Add shortcut, Add to starred ⌥⌘S). Source: YouTube S27, 7:25.](img/documents-media-08-drive-web-2026-selection-bar-context-menu.png)

### 3.4 Right-click menu (More actions)

**Path:** right-click a file or folder, click its kebab, use the breadcrumb ▾ for the current folder, or press Shift+F10 / Alt+A (S5).

**Items in order (2026, file):** Open with ›; separator; **Download**; **Rename** (shortcut shown ⌥⌘E / Ctrl+Alt+E); **Make a copy** (⌘C ⌘V); separator; Summarize this file (badge "New", Gemini builds); separator; **Share ›** (submenu: **Share** Ctrl+Alt+A, **Copy link**); **Organize ›** (submenu: **Move** ⌥⌘M, **Add shortcut** ⌥⌘R, **Add to starred** ⌥⌘S); **File information ›** (submenu: Details, Activity, Manage versions, per S4); **Make available offline** (greyed when not possible); separator; **Move to trash** (shortcut "Delete"). For folders the Organize submenu also has **Change color**, and there is "Search within <folder>" (2019 menu). For files you do not own, Move to trash becomes **Remove** (S6).

![Close-up of the 2026 right-click menu: Open with, Download, Rename, Make a copy, Summarize this file (New), Share ›, Organize › (Move, Add shortcut, Add to starred), File information ›, Make available offline (disabled), Move to trash. Source: YouTube S27, 7:25.](img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png)

![Dark-mode right-click menu with the Share submenu open: Share (Ctrl+Alt+A) and Copy link; "Organise" and "Move to bin" in UK English. Source: YouTube S28, 35:46.](img/documents-media-10-drive-web-dark-context-menu-share-submenu.png)

![2019 menu for comparison, showing the full older item list (Preview, Open with, Share, Get shareable link, Add to workspace, Show file location, Move to, Add to Starred, Rename, View details, Manage versions, Make a copy, Report abuse, Download, Remove) and the location path bar at the bottom after selecting a search result. Source: CustomGuide, S25.](img/documents-media-11-drive-web-2019-context-menu-full-location-bar.png)

### 3.5 New menu, create folder, empty folder

**New menu (click + New, or Alt+N):** **New folder** (2026 label; older "Folder"), separator, **File upload**, **Folder upload**, separator, Google Docs ›, Google Sheets ›, Google Slides ›, (2026: Google Vids, Google Forms), **More ›**. Shortcut letters: Alt+C then F (folder), U (file upload), I (folder upload); on a Mac the prefix is Control+C, not Option (S5). The 2026 labels "New folder", Google Vids and Google Forms are from the help text; the menu captured here is the 2019 one.

![New menu: Folder, File upload, Folder upload, Google Docs/Sheets/Slides with submenu arrows, More. Source: CustomGuide 2019, S25.](img/documents-media-12-drive-web-new-menu.png)

**New folder dialog:** title "New folder", one text field prefilled "Untitled folder" and selected, buttons Cancel / Create (S2; dialog not captured, see Rename dialog for the same pattern).

**Empty folder state (2026):** centred illustration (a person holding papers on a stack, with green triangle and yellow square accents), heading **"Drop files here"**, sub-text **"or use the "New" button."** The chip row stays visible above.

![Empty folder: illustration, "Drop files here", "or use the "New" button." Source: YouTube S27, 4:55.](img/documents-media-13-drive-web-2026-empty-folder-drop-files.png)

**Create in a shared folder:** when you create an item inside a folder shared with others, a dialog asks **"Create in a shared folder?"** with text "The created item will have the same sharing permissions as the selected folder." and buttons **Cancel** / **Create and share**.

![Dialog "Create in a shared folder?" with Cancel and Create and share. Source: CustomGuide 2019, S25.](img/documents-media-18-drive-web-create-in-shared-folder-dialog.png)

### 3.6 Upload (drag and drop, progress panel)

**Ways to upload:** New > File upload / Folder upload (opens the OS file picker); drag files or folders from the desktop onto the file list or onto a folder in the list or left rail (S1). During drag the target folder highlights and a blue drop banner appears (behaviour visible in product, not captured; see section 9).

**Progress panel (docked bottom right, about 360 px wide):** header text "**Uploading 2 items**" with a collapse chevron (⌄) and close (×). A sub-header strip "**Less than a minute left**" with a blue **Cancel** link. One row per file: file-type icon, file name (truncated with "…"), and a status at right: grey spinner ring while uploading, green check when done, grey ring for queued. When finished the header becomes "**4 uploads complete**" (or "1 upload complete"). Hovering a finished row shows a folder icon to "Show file location" (unverified label). A cancelled upload shows "**1 upload cancelled**" and the row text "Upload cancelled". Uploading a file with the same name as an existing file adds a new version and the row shows "**Version 2**" next to the name (S1, S4).

![Upload panel during upload: "Uploading 2 items", "Less than a minute left", Cancel, two rows done (green check), one in progress (spinner), one queued. The creator zoomed in on the panel. Source: YouTube S27, 5:20.](img/documents-media-14-drive-web-2026-uploading-panel-cancel.png)

![Dark mode: "1 upload cancelled" panel with "Upload cancelled" on the cancelled row and a green check on a completed one. Source: YouTube S28, 1:47:56.](img/documents-media-15-drive-web-dark-upload-cancelled.png)

![Uploading Book.pdf again created a new version: panel shows "1 upload complete" and the row "Book.pdf … Version 2". Source: YouTube S28, 2:18:31.](img/documents-media-16-drive-web-dark-upload-version-2.png)

**Download:** single files download directly. Folders or multiple items are zipped first: a toast at the top "**Download started. To see it, press and hold Esc.**" and the bottom-right panel "**Download ready**" with the row "1 file zipped" and a green check (S28).

![Download of a folder: "Download started…" toast and "Download ready / 1 file zipped" panel. Source: YouTube S28, 1:53:26.](img/documents-media-17-drive-web-dark-download-zip-ready.png)

### 3.7 Rename, move, shortcut, copy, undo

**Rename (F2 or menu):** small dialog "Rename", one field with the current name selected (extension kept outside the selection in current builds, unverified), buttons Cancel / OK.

![Rename dialog with the name field and Cancel / OK. Source: CustomGuide 2019, S25.](img/documents-media-19-drive-web-rename-dialog.png)

**Move (Organize > Move, Ctrl+Alt+M, the selection bar Move icon, or drag onto a folder):** a popover/dialog titled with the current folder (2019: "← Meeting Documents ×"), listing sub-folders with a "›" to drill in, a "new folder" icon at the bottom left and a blue **Move** button. The 2026 Move dialog was not captured. The 2026 **Add shortcut** dialog (below) has tabs **Suggested / Starred / All locations** and a search icon; the Move dialog is expected to match it, but that is unverified. If moving items out of a shared folder changes who can see them, Drive warns: "**Some people may lose access**", explaining who will lose access, with **OK** / **Cancel**. After any move, a black toast at the bottom left says what happened, for example "**3 files have been moved from New Folder 1 to "Untitled folder"**" with an **Undo** button and ×.

![Move picker: current folder header with back arrow, sub-folders with drill-in arrows, new-folder icon and blue Move button. Source: CustomGuide 2019, S25.](img/documents-media-20-drive-web-move-to-picker.png)

![Warning "Some people may lose access" when moving items out of a shared folder, with OK and Cancel. Source: CustomGuide 2019, S25.](img/documents-media-21-drive-web-move-lose-access-warning.png)

![Toast after a drag-and-drop move: "3 files have been moved from New Folder 1 to "Untitled folder"" with Undo and ×. Source: YouTube S27, 6:10.](img/documents-media-22-drive-web-2026-move-toast-undo.png)

**Add shortcut:** dialog "**Add shortcut to <item name>**" with tabs **Suggested**, **Starred**, **All locations**, a search icon, a folder list, the hint "Select a location to show the folder path", and buttons **Cancel** / **Add** (Add disabled until a folder is chosen). A shortcut appears in the target folder with a small arrow badge on its icon.

![Add shortcut dialog with Suggested / Starred / All locations tabs, folder list, path hint and disabled Add button. Source: YouTube S28, 1:50:36.](img/documents-media-23-drive-web-dark-add-shortcut-dialog.png)

**Make a copy:** creates "Copy of <name>" in the same folder (visible in the CustomGuide rename screen, S25).

### 3.8 Star, folder colour, Starred view

- Star: Organize > Add to starred, the hover star, or Ctrl+Alt+S. Starred items show a small black star after the name in every list.
- Folder colour: Organize > Change color (2019: "Change color ›") opens a palette of 24 swatches in a 6×4 grid; the current colour has a check. The colour applies only to your own view (S2).
- **Starred** view lists all starred items; its menu offers "Remove from Starred".

![Folder colour palette: 24 swatches, current colour checked. Source: CustomGuide 2019, S25.](img/documents-media-24-drive-web-folder-color-palette.png)

![Starred view with a folder selected and the menu showing Show folder location, Move to, Remove from Starred, Rename, Change color, Search within, View details, Download. Source: CustomGuide 2019, S25.](img/documents-media-25-drive-web-starred-view.png)

### 3.9 Trash (Bin), restore, delete forever

**Path:** left rail > Trash (Bin). **Layout (2026):** title "Bin"/"Trash", chips Type, Modified, Source; a grey banner "**Items in the bin will be deleted forever after 30 days**" (US: "Items in trash are deleted forever after 30 days") with an **Empty bin** / **Empty trash** text button at its right. Columns: **Name, Owner, Date binned** (US "Date trashed"), **File size, Original location** (a folder chip that links to the original folder). Selecting an item shows **Restore** and **Delete forever** icons in the selection bar (2019 shows them as a clock-arrow icon and a bin icon in the header). Right-click > Restore restores the file (S7). That it returns to its original folder is likely, given the Original location column, but the help page does not say so (section 9).

**Delete forever confirmation:** dialog "**Delete forever?**" with text "1 file or folder is about to be permanently deleted. **Learn more**" and "**Warning: You can't undo this action.**", buttons **Delete forever** (primary) and **Cancel**.

**Empty state (unverified wording):** an illustration with "Nothing in trash" and "Move items you don't need to trash. Items in trash will be deleted forever after 30 days."

![Bin in dark mode: 30-day banner with "Empty bin", columns Name, Owner, Date binned, File size, Original location. Source: YouTube S28, 1:26:56.](img/documents-media-26-drive-web-dark-bin-view.png)

![Delete forever? confirmation with the permanent-deletion warning. Source: CustomGuide 2019, S25.](img/documents-media-27-drive-web-delete-forever-dialog.png)

### 3.10 Search, filter chips, advanced search

**Search field:** press **/** to focus (S5). Typing shows a dropdown under the field: matching **chip suggestions** first (typing "photos & images" shows a red "Photos & images" chip with a "tab" key hint), then matching files and folders with their location ("Horizon Sk", "My Drive") and modified date, and at the bottom **Advanced search** (left) and "← **All results**" (right). Enter runs the full search. An × clears the query.

![Search dropdown: typed text, suggested "Photos & images" chip with Tab hint, file and folder matches with owner and date, "Advanced search" and "All results". Source: YouTube S28, 52:14.](img/documents-media-33-drive-web-dark-search-dropdown-suggestions.png)

**Search results page:** title "Search results", chips **Type, People, Modified, Source, Location, Title only, To do**, list/grid toggle, columns **Name, Date modified, Owner, Location**, Sort at right. Results default to relevance; clicking a header sorts by that column (S3).

![Search results (2026): chips Type, People, Modified, Source, Location, Title only, To do; columns Name, Date modified, Owner, Location; hover actions on the first row. Source: YouTube S27, 2:00.](img/documents-media-32-drive-web-2026-search-results-chips.png)

**Chip menus:**

- **Type / File type:** Documents, Spreadsheets, Presentations, Forms, Photos & images, PDFs, Videos, Shortcuts, Folders, Sites, Audio, Drawings, Archives (zip), each with its coloured type icon. Choosing one applies at once; the chip shows "✓ PDFs ×".
- **Modified / Last modified:** Today, Last 7 days, Last 30 days, This year (2022), Last year (2021), Custom date range ›; footer Clear all, Cancel, Apply.
- **People:** a list of frequent people plus a search field (not captured).
- **Location:** Anywhere in Drive, My Drive, Shared with me, Starred, Trash, a specific folder (S13; not captured).
- **To do / Tasks:** heading APPROVALS with Awaiting my approval, Requested by me; heading FOLLOW-UPS with Any follow-ups, Suggestions, Action items.

While results reload after a chip change, a small circular spinner shows in the list (S28 frame).

![Type chip menu with the full list of file types and coloured icons. Source: 9to5Google, S19.](img/documents-media-28-drive-web-type-chip-menu.png)

![PDFs chip applied: filled blue chip with check and ×; list now shows only PDFs. Source: 9to5Google, S19.](img/documents-media-29-drive-web-type-chip-applied.png)

![Last modified chip menu on search results: Today, Last 7 days, Last 30 days, This year, Last year, Custom date range, with Clear all / Cancel / Apply. Source: Google Workspace Updates, S13.](img/documents-media-30-drive-web-search-modified-chip-menu.png)

![Tasks chip menu: Approvals (Awaiting my approval, Requested by me) and Follow-ups (Any follow-ups, Suggestions, Action items). Source: Google Workspace Updates, S13.](img/documents-media-31-drive-web-search-tasks-chip-approvals.png)

![Last 7 days chip active with ×, "Clear filters" link, and a loading spinner while the list refreshes. Source: YouTube S28, 2:02:16.](img/documents-media-34-drive-web-dark-chip-last7days-loading.png)

**Advanced search panel** (search-options sliders icon): fields **Type** (dropdown), **Owner** (Anyone / Owned by me / Not owned by me / Specific person), **Location** (Anywhere / My Drive / Shared with me / folder; checkboxes **In trash**, **Starred**), **Date modified** (Any time / presets / custom), **Item name**, **Has the words**, **Shared with**, (2026 also Follow up, Approvals), footer **Learn more**, **Reset**, **Search**. Text operators also work in the field (owner:, type:, before:, after:, is:starred, title:, etc., full table in S3).

![Advanced search panel: Type, Owner, Location with In trash / Starred, Date modified, Item name, Has the words, Shared with; Reset and Search. Source: CustomGuide 2019, S25.](img/documents-media-35-drive-web-advanced-search-panel.png)

**No results (unverified wording):** illustration and "None of your files or folders matched this search" with a suggestion to try other words or Advanced search.

### 3.11 Storage view

**Path:** left rail > Storage. Header "Storage", chips Type, Modified, Source, links **Backups** at the right. A large total "**402.65 GB** of 2 TB used", a coloured usage bar split by product (Google Drive blue, Google Photos yellow, Gmail red) with a legend, buttons **Get more storage** and **Clean up space**. Below, a list of files sorted by **Storage used** (largest first), each with shared icon where relevant. This is how users find big videos.

![Storage view: total used, product-split bar, Get more storage, Clean up space, files sorted by Storage used (largest videos first). Source: YouTube S27, 2:50.](img/documents-media-36-drive-web-2026-storage-view.png)

### 3.12 Details and Activity panel

**Path:** select an item and click **(i)** in the header (or Alt+V then D / A; or File information > Details / Activity). A right panel about 320 px wide slides in, pushing the list narrower. Header: item icon and name, **×**. Tabs: **Details** | **Activity** (Approvals tab appears when approvals are available).

- **Details** (from S2, S4, S8): preview thumbnail; **Who has access** with avatars and **Manage access** button; **File details**: Type, Size, Storage used, Location (folder chip), Owner, Modified (date and by whom), Opened by me, Created (date and with which app), Download permissions; **Description** (rich text, editable). Not captured in a current screenshot; see section 9.
- **Activity:** grouped by day ("Today", "Last week"). Each entry: avatar, sentence ("You moved an item to", "You created an item in", "You shared an item", "You restricted access to an item"), timestamp ("16:42 26 Mar"), and item/folder chips showing what moved where, including the destination folder chip and the moved file chip. For sharing events the person and role ("Can edit") are shown.

![Activity tab for folder "photos X": entries "You moved an item to", "You created an item in" with folder and file chips and timestamps. Source: YouTube S28, 2:14:06.](img/documents-media-37-drive-web-dark-details-activity-panel.png)

![2019 Activity panel showing "You shared an item" with "Can edit" and "You restricted access to an item". Source: CustomGuide, S25.](img/documents-media-38-drive-web-2019-activity-panel.png)

### 3.13 Manage versions (non-Google files: PDF, images, video, DWG, etc.)

**Path:** File information > **Manage versions** (2019: More > Manage versions). **Dialog "Manage versions":** explanatory text "Older versions of '<file>' may be deleted after 30 days or after 100 versions are stored. To avoid deletion, select **Keep forever** in the file's context menu. Learn more"; a button **UPLOAD NEW VERSION**; a list: **Current version** (file name, date, uploader), then **Version 3**, **Version 2**, **Version 1** with original file names, dates and uploader names; each row has a kebab with **Download**, **Keep forever** (checkbox, shows a check when on), **Delete**. Footer **Close**. Uploading a new version keeps the same owner (S4). That it also keeps the same link is reported by third parties, not by the cited Google page (section 9).

![Manage versions dialog: retention text, UPLOAD NEW VERSION, Current version and older versions with uploader names, Close. Source: CustomGuide 2019, S25.](img/documents-media-40-drive-web-manage-versions-dialog.png)

![Version row menu: Download, Keep forever (checkbox), Delete. Source: CustomGuide 2019, S25.](img/documents-media-41-drive-web-version-row-menu.png)

![2019 More menu with Manage versions highlighted. Source: CustomGuide, S25.](img/documents-media-39-drive-web-2019-more-menu-manage-versions.png)

### 3.14 Approvals (Business Standard and higher, Essentials and Education Plus)

**Editions:** Business Standard, Business Plus, Enterprise Standard, Enterprise Plus, Education Plus, Essentials, Enterprise Essentials and Enterprise Essentials Plus (S41). The user help page (S9) still says Enterprise and Education Plus only; that is out of date.

**Path:** right-click a file > **File information › Approvals** (or the right panel **Approvals** tab, Alt+V then E). Empty state: illustration (folder with green check), "**No approved versions**" / "Request approval", and a **Make a request** button.

**Request approval dialog (2026):** title "Request approval" with a stamp icon. Fields: **Add approvers** (people chips; hint "Everyone will need to approve the request"), **Message (optional)**, an **Add due date** pill button, and three checkboxes: **Allow approvers to edit this file**, **Lock file before sending approval request**, **Require all approvers to review the same content** (ticked by default). Under the checkboxes an info strip explains the choice: ticked: "Edits during the approval process will reset any recorded approvals. The file is locked once it is fully approved."; unticked (an **alignment approval**, June 2026): "Approvals are not reset by edits to the file" (green). Footer: Send feedback to Google, Cancel, **Send request** (disabled until an approver is added).

**Approver without access:** if an approver cannot open the file, Drive asks "**Someone needs access to "<file>"**" with radio buttons **Share with people** (the approver chip and a role dropdown, default **Commenter**) or **Don't give access**, and Cancel / **Send**.

**Approver's experience:** an email "Approval request for "<file>"" from "<requester> (via Google Workspace Approvals)" with a card "**New approval request**", the requester's message in quotes and a file chip. Opening the file shows a blue banner "**Pending approval.** View details" with **Reject** and **Approve** buttons and ×. The **Approvals** sidebar shows "**Pending your approval**" with **Approve** (filled) and **Reject** (outlined); **View changes** with a dropdown **Since approval started / Since you last viewed / Since you last approved** and a **View** button; a status list ("Pending"); **Approval activity** with "Leave a comment…" and a send arrow, then the history ("<requester> requested approval from <approver>", time, quoted message). Clicking Approve opens "**Approve request?**" with **Optional message** and Cancel / **Approve** (green, with a check). Reject works the same way with an optional note (S9).

**After approval:** the file is locked if the request required it; anyone with edit access can unlock (File > Unlock); during an active review, unlocking resets approvals. Approved versions are listed under "View approved versions" in version history (Docs, Sheets, Slides) (S9; not captured).

![Request approval dialog (2026): Add approvers chip, message, Add due date, the three checkboxes and the reset explanation, Send request. Source: YouTube S44, 0:56.](img/documents-media-86-drive-web-2026-request-approval-dialog.png)

![Standard approval (left: "Require all approvers to review the same content" ticked, reset warning) and alignment approval (right: unticked, "Approvals are not reset by edits to the file"). Source: Google Workspace Updates, S40.](img/documents-media-87-drive-web-2026-approval-alignment-checkbox.png)

![Prompt when an approver lacks access: "Someone needs access to …", Share with people (Commenter) or Don't give access, Send. Source: YouTube S44, 1:44.](img/documents-media-88-drive-web-2026-approval-approver-needs-access.png)

![Approval request email: "New approval request", requester, quoted message, file chip. Source: YouTube S44, 2:32.](img/documents-media-89-drive-web-2026-approval-request-email.png)

![Banner in the file: "Pending approval. View details" with Reject and Approve. Source: YouTube S44, 2:56.](img/documents-media-90-drive-web-2026-approval-pending-banner.png)

![Approvals sidebar: Pending your approval, Approve / Reject, View changes dropdown (Since you last viewed / Since you last approved / Since approval started), Pending status, Approval activity with Leave a comment. Source: YouTube S44, 3:20.](img/documents-media-91-drive-web-2026-approvals-sidebar-view-changes.png)

![Approve request? dialog with Optional message and a green Approve button; history entry below. Source: YouTube S44, 3:32.](img/documents-media-92-drive-web-2026-approve-request-dialog.png)

![Approvals tab: "No approved versions" with a "Make a request" button. Source: Toronto Metropolitan University guide, S26.](img/documents-media-42-drive-web-approvals-panel-empty.png)

### 3.14a eSignature requests on PDFs (Business Standard and higher)

**Editions:** Business Standard/Plus, Enterprise Starter/Standard/Plus, Essentials, Enterprise Essentials Plus, Education Plus and Workspace Individual; an admin must turn it on (S42). This is the leader's contract-signing flow.

**Requester (S42, S45):** open the PDF in the viewer and choose **More (⋮) > eSignature** (the 2025 viewer toolbar also has a **Request eSignature** button, image 43). A right panel "**eSignature**" opens: **INSERT FIELDS FOR** a signer selector ("Signer 1"); **FILLABLE FIELDS**: **Signature**, **Initials**, **Name**, **Text field**; **AUTO FILLED FIELDS**: **Date signed**; a **Request signature** button (disabled until fields are placed). Fields are dragged (grip handles) onto the page; a placed field shows its icon in a tinted box with resize handles, and clicking it shows "**ASSIGNED TO** Signer 1" and "**Edit eSignature fields**". A **Save changes** button appears in the top bar after editing.

**Request eSignature dialog:** **Document Name*** (defaults to "<file>.pdf - <date>, <time>"), one row per signer ("Signer 1" with an **Add signer** people field; hint "Everyone will need to sign the document"), **Message (optional)**, **Audit trail language** dropdown ("English (United States)"), an info strip "Once requested, a copy of this PDF will be created and shared with recipients to sign. Note: Your Google account primary email address … will be viewable by others with access to the PDF.", and Cancel / **Send request**.

**Signer (S45):** receives an email "eSignature request for "<file>"" from "<requester> (via Google Workspace eSignatures)" with a card "**New eSignature request**" and an **Open** button. The copy opens with a blue banner "**Signature pending**" and buttons **Mark complete** (enabled after all fields are filled), **Reject**, **View details**; the file name carries the timestamp and a lock icon. Clicking a signature field opens "**Adopt your signature** – Confirm your name, initials, and signature" with **Your full name**, **Your initials**, **Signature preview**, **Initials preview**, a consent paragraph, and Cancel / **Adopt and sign**. The original PDF stays editable; requests can be cancelled (S42).

![eSignature panel beside the PDF: Insert fields for Signer 1; Signature, Initials, Name, Text field; Date signed; Request signature. Older viewer with floating page bar. Source: YouTube S45, 0:52.](img/documents-media-93-drive-web-2024-esignature-fields-panel.png)

![A placed field with resize handles and its menu "ASSIGNED TO Signer 1 / Edit eSignature fields". Source: YouTube S45, 1:34.](img/documents-media-94-drive-web-2024-esignature-field-assigned.png)

![Request eSignature dialog: Document Name, Signer 1 with Add signer, Message, Audit trail language, copy-and-share notice, Send request. Source: YouTube S45, 2:16.](img/documents-media-95-drive-web-2024-esignature-request-dialog.png)

![Signer's email: "New eSignature request" with an Open button. Source: YouTube S45, 2:44.](img/documents-media-96-drive-web-2024-esignature-request-email.png)

![Signer's view: "Signature pending" banner with Mark complete, Reject, View details; timestamped copy with lock icon. Source: YouTube S45, 2:58.](img/documents-media-97-drive-web-2024-esignature-signer-pending-banner.png)

![Adopt your signature dialog: full name, initials, previews, consent text, Adopt and sign. Source: YouTube S45, 3:12.](img/documents-media-98-drive-web-2024-esignature-adopt-signature.png)

### 3.15 Preview viewer (images, PDF, video)

**Path:** double-click a non-Google file, select and press Enter or Ctrl+Alt+P, or click the eye "Preview" icon (2019). The viewer covers the window with a dark translucent overlay; the file list is dimmed behind it.

**Top bar (December 2025 modern viewer):** file-type icon and file name, a File / View / Insert / Tools / Help menu row for PDFs, **Open ▾** (outlined split button; the arrow lists other apps), **Share ▾** (blue split button), Gemini sparkle, avatar. Older and video viewer top bar: back arrow "←", file name, add comment icon, print, download, kebab, **Open** ▾.

**PDF toolbar:** "Page [1] / 4" box, download, print, zoom − "100 %" ▾ +, **Comment**, **Request eSignature**, collapse ^. A left rail of **page thumbnails** with page numbers; a table-of-contents toggle. Right side: Gemini **Summary** panel and comment cards (avatar, name, time, text, @mentions).

**Older viewer (before December 2025):** a floating bar at the bottom centre "Page [1] / N" with − magnifier + (images 45 and 93). It is replaced by the top toolbar above; do not build it.

**Navigation:** "‹" and "›" circle buttons at the left and right edges move to the previous/next file in the folder; Left/Right arrow keys do the same; Esc closes; +/- zoom; Space plays/pauses video (S5).

**Video player:** large frame with a scrub bar (thumbnail preview with timestamp on hover, e.g. "5:20"), play/pause, 10-second back and forward, "3:00 / 8:00", volume, captions (CC), speed "1X", settings (gear) and full screen. Videos must finish processing before they play; until then a "still processing" message shows (unverified wording).

![Modern PDF viewer: "Open ▾" and "Share ▾" split buttons, page counter, zoom, Comment, Request eSignature, page thumbnails rail, Gemini summary panel and a comment card. Source: image published in the Google Workspace Updates post S16 (December 2025); the post text describes the thumbnail rail and toolbar but does not name Comment or Request eSignature, which are read from the image.](img/documents-media-43-drive-web-2025-pdf-viewer.png)

![Video preview (the dimmed rail behind it is the 2024 test build with Home / Activity / Workspaces): dark overlay over the file list, file name, Open / Share split buttons, previous/next circle buttons at the edges, scrub-bar thumbnail at 5:20, controls 10 s back/forward, 3:00 / 8:00, volume, CC, 1X, settings, full screen. Source: Google Workspace Updates, S15.](img/documents-media-44-drive-web-video-player-preview.png)

![2019 preview of a .docx with the old floating page bar "Page 1 / 1" and zoom − / + (replaced in December 2025; history only). Source: CustomGuide, S25.](img/documents-media-45-drive-web-2019-preview-page-zoom-bar.png)

### 3.16 Share dialog and link settings

**Path:** Share icon in the selection bar or hover row, right-click > Share > Share (Ctrl+Alt+A), or Share button in the viewer.

**Dialog (2026):** title **Share "<item name>"**, right icons help (?) and settings (gear). A text field "**Add people, groups, spaces, and calendar events**". Section **People with access**: each person row has avatar, name ("Dusty Porter (you)"), email, and at the right either "Owner" (grey) or a role dropdown (Viewer / Commenter / Editor, plus "Add expiration", "Transfer ownership", "Remove access" per S8). Section **General access**: a lock icon (grey) with "**Restricted ▾**" and "Only people with access can open with the link", or a globe icon (green) with "**Anyone with the link ▾**" and "Anyone on the internet with the link can view", plus a role dropdown at right ("Viewer ▾") whose menu has heading ROLE and items **Viewer** (check), **Commenter**, **Editor** "Organize, add, and edit files". Footer: **Copy link** (outlined, link icon) on the left, **Done** (filled blue) on the right.

**Invite view (2025–2026):** typing a name or email switches the dialog to an invite view: title with a back arrow "← Share "<item>"", the help and gear icons, a field holding the invitee chip(s), a role dropdown at its right (**Viewer / Commenter / Editor**, current role checked), a **Notify people** checkbox (ticked by default), a **Message** box, and Cancel / **Send** at the bottom.

**Access expiry (current):** expiry is set per person. On work or school accounts, open the arrow beside the person's role and choose **Add expiration**; for folders it is offered only for the **Viewer** role; the date must be within one year (S8, S43). In the invite view the person gets a row with a timer icon "**Access expires Feb 20, 11:59 PM**" plus a pencil (edit) and a bin (remove) icon; editing opens a date picker with a time list (12:00 AM, 1:00 AM …). Personal Gmail accounts do not get this option (S43).

**Sharing settings (gear), current labels (S43):** clicking the gear opens a page "**Settings for '<item>'**" with a back arrow and an **Access** section:
- **Allow editors to change permissions and share** (checkbox, ticked by default) with "Learn more about editors sharing settings".
- **People who can download, copy, print, and access** (files) with checkboxes **Editors**, **Commenters**, **Viewers** (S43; not captured for a file).
- For folders: **Limit access to '<folder>'** with the note "Some people may lose access. Only the owner and people added directly to this folder can open it. Its name and icon will still be visible in its parent folder. Learn more." When on, the Share dialog shows a blue banner "**This folder has limited access.** Learn more".
- Each change is saved at once and confirmed by a dark toast ("Access updated", "Access to Project has been changed."); there is no Save button.

**Copy link** copies the link; the 2020 launch post (S14) describes it as not changing access. The 2019 "link toast with UNDO" and the 2019 expiry dropdown with a "Save changes" bar (images 49, 50) are history only.

![Folder sharing settings (2026): "Settings for 'Project'", Allow editors to change permissions and share, Limit access to 'Project' with its explanation, and the "Access updated" / "Access to Project has been changed." toasts. Source: YouTube S47, 0:58 and 1:22.](img/documents-media-83-drive-web-2026-folder-share-settings-limit-access.png)

![Share dialog for a folder with Limit access on: "This folder has limited access. Learn more" banner, People with access, Restricted general access, Copy link, Done. Source: YouTube S47, 1:34.](img/documents-media-84-drive-web-2026-share-limited-access-banner.png)

![Invite view (dark theme, 2025): invitee chip, role menu Viewer / Commenter / Editor; then the "Access expires Feb 20, 11:59PM" row with edit and delete icons and the time picker; then the edited expiry. Notify people and Message below. Source: YouTube S46, 0:58, 1:28, 1:48.](img/documents-media-85-drive-web-2025-invite-role-menu-access-expiry.png)

![2026 Share dialog: title, add-people field, People with access (Owner), General access "Restricted", Copy link and Done. Zoom effect added by the creator. Source: YouTube S27, 8:40.](img/documents-media-46-drive-web-2026-share-dialog.png)

![General access set to "Anyone with the link" with the role menu open: ROLE Viewer (checked), Commenter, Editor "Organize, add, and edit files". Source: YouTube S27, 9:05.](img/documents-media-47-drive-web-2026-share-general-access-menu.png)

![2020 dialog: "Share with people" list with Owner / Editor / Commenter / Viewer dropdowns, Done, and a separate "Get link" card ("Restricted – Only people added can open with this link", Copy link, Change to <org>). Source: Google Workspace Updates, S14.](img/documents-media-48-drive-web-2020-share-people-list.png)

![2019 invite view (history): person chip, an eye-icon role control, "Add more people…", a note box, Notify people checkbox, Send / Cancel. Source: CustomGuide, S25.](img/documents-media-82-drive-web-2019-share-invite-notify.png)

![2019 sharing settings (history, replaced): access expiry dropdown and a "Save changes" bar. Current behaviour is described above. Source: CustomGuide, S25.](img/documents-media-49-drive-web-2019-access-expiration.png)

![2019 link popover and toast with UNDO (history). Source: CustomGuide, S25.](img/documents-media-50-drive-web-2019-link-toast-undo.png)

### 3.17 Keyboard shortcuts dialog

Ctrl+/ (Cmd+/) or Settings > Keyboard shortcuts opens a modal "**Keyboard shortcuts**" with a **Search** field, then rows of action and key caps ("Select 'left' item ←", "Select/deselect item Shift Space", "Extend selection down Shift ↓", "Move down without changing selection Ctrl ↓"), and a link "**View all in Help Centre**". Full list in S5.

![Keyboard shortcuts dialog with search, action rows and key caps, "View all in Help Centre". Source: YouTube S28, 2:36:57.](img/documents-media-51-drive-web-dark-keyboard-shortcuts.png)

### 3.18 Settings

The gear menu has **Settings**, **Restore file versions** (UK build), **Sync files between the cloud and your computer** (Drive for desktop), **Keyboard shortcuts**. The Settings page has a left nav **General / Notifications / Privacy / Manage apps**. General includes Storage, **Convert uploads** ("Convert uploaded files to Google Docs editor format"), Language, **Offline** and **Density** (2019 screen, image 53). Appearance (Light / Dark / Device default), start page and the Density values Comfortable / Cozy / Compact are reported by 9to5Google (2024), not on a Google page (section 9). Notifications has an Email checkbox "Get all updates about Google Drive items via email".

![Gear menu: Settings, Restore file versions, Sync files…, Keyboard shortcuts. Source: YouTube S28, 2:36:07.](img/documents-media-52-drive-web-dark-settings-menu.png)

![2019 Settings page: Storage, Convert uploads checkbox, Language, Offline, Density "Comfortable"; Done. Source: CustomGuide, S25.](img/documents-media-53-drive-web-2019-settings-convert-uploads.png)

### 3.19 Offline (web)

Settings > Offline must be on (Chrome or Edge plus the Docs Offline extension). Then right-click > **Make available offline** on a file; offline files show an offline badge. The menu item is greyed out when not possible (see the 2026 menu, image 09). Non-Google files are made offline through Drive for desktop (S10).

---

## 4. Screen-by-screen walkthrough: Houzz Pro (design-firm files and client approvals)

### 4.1 Project overview: where files live

**Path:** Projects > a project. **Left project menu** (2026): project name with ▾, three quick icons, then **Planning** (Contracts, Estimates, Takeoffs, 3D Floor Plans, Mood Boards, Selection Boards, Selections Tracker, Bids), **Management** (**Files & Photos**, Schedule, Tasks & Punchlist, **Client Dashboard**, Daily Logs, Time, Expenses), **Finance** (Invoices, Purchase Orders, Change Orders, Retainers & Credits, Budget, Financial Overview). Locked items show a padlock (higher plan).

**Overview body:** tiles per tool. The **Files & Photos** tile shows "Upload Files ▾" (dashed drop area with cloud icon and "Upload images, files and more to share with your team.") or the latest folders (e.g. folders named by date "Oct 10", "Oct 11"). Mood Boards, Selection Boards and 3D Floor Plans tiles each start with a "Create New" card. A right panel holds Team / Client / Subs notes, Project Location, Client Details, Collaborators (Managers, Team, Subcontractors with + buttons), **Dashboards**: **Client Dashboard** "Edit and share project client dashboard" with a status pill (yellow "**Not Shared**" or "Shared") and an arrow, and **Subcontractor Dashboard**.

![Houzz Pro project overview: left menu (Planning, Management with Files & Photos and Client Dashboard, Finance), tiles for Mood Boards, Selection Boards, 3D Floor Plans and Files & Photos (Upload Files, folders Oct 10 / Oct 11), Team/Client/Subs notes on the right. December 2023 menu (older than the 2026 menu in 4.1). Source: Houzz Pro YouTube, S34, 2:05.](img/documents-media-67-houzz-project-overview-tiles.png)

![Project overview right panel (creator zoom): Files & Photos "Upload Files ▾" drop area, Collaborators, Dashboards with Client Dashboard "Not Shared" pill and Subcontractor Dashboard. Source: YouTube S36, 6:00.](img/documents-media-80-houzz-project-panel-upload-files-dashboards.png)

![Project left menu (2026) and a "PREMIUM FEATURE – Import Google Drive Files Fast" upsell with "Get a Demo"; its illustration shows a Files & Photos page with Houzz Files / Google Drive tabs. The Upload Files menu itself (Local / Company / Google Drive) is from text, S30. Source: YouTube S36, 7:00.](img/documents-media-81-houzz-project-nav-google-drive-import.png)

### 4.2 Files & Photos (pro side)

From S30 (text). The pro-side Files & Photos page and its Manage Permissions modal were **not captured**; the client-side Files page (images 68, 105) mirrors the filters, and the 2026 **Share Schedule** modal (image 101) shows the same "Who has access" pattern Houzz uses for sharing (Publish to Client Dashboard: Published ▾; Subcontractor Access ›).

- **Toolbar:** **Upload Files ▾** (From Local Files, From Company Files, From Google Drive), **Create Folder**, list/grid toggle, Sort (grid), **Trash Folder** link (upper right). Drag and drop several files onto the page to upload.
- **Filters:** Search (by name), **Uploaded** date filter, **File Type** filter, **Attached To** filter (estimate, proposal, invoice, daily log), toggle **Show Starred Only**.
- **List columns:** checkbox, Title (thumbnail + name + star), uploader, Uploaded date, File Type, File Size, sharing status, attachments. Column headers sort.
- **Row actions:** hover > kebab or right-click: Open, **Manage Permissions**, Move, Duplicate, Star, Download, Rename, Delete. Select checkboxes for bulk actions in the upper right (team/people icon for permissions).
- **Manage Permissions modal:** client access **Published / Not Published** (controls whether the item appears on the client dashboard); **Subcontractor Access** list with Access / No Access per sub, "View More", "Invite Subcontractor". Sharing a folder shares everything in it.
- **Preview:** click a file; top bar icons Comments, Star, Download, (i) details (dates, owner, size, sharing, location); kebab with Manage Permissions, Move, Duplicate, Star/Unstar, Rename, Delete. A **Comments** panel with **Client** and **Team** tabs, "@" mentions, **Submit**. Commented files show a red dot on the title for the recipient.
- **Trash Folder:** deleted files; hover kebab Restore / Delete permanently; checkboxes with bulk buttons at the bottom of the modal.
- **HEIC** thumbnails only when uploaded from the phone app.

![Houzz 2026 share modal pattern (shown here for the Schedule): "Who has access" with "Publish to Client Dashboard – Published ▾" and "Subcontractor Access ›". The Files & Photos Manage Permissions modal uses Published / Not Published and Subcontractor Access per S30 but was not captured. Source: YouTube S49, 17:00.](img/documents-media-101-houzz-2026-share-who-has-access-published.png)

### 4.3 Client dashboard and sharing files with the client

**Path:** project > Client Dashboard (or Dashboards in the right panel). Screen title "**Preview Client Dashboard**" with "‹ Back to Project" at the left. The dashboard preview shows the firm logo, a **Send Message** button and the project address; left tabs **Home, Messages, Financial, Schedule, Files, Daily Logs, Selections**; firm name and phone at the bottom left.

- **Home:** "Open Docs (1)" with a document row (e.g. "Proposal for Jones Residence ES-10045") and a black **Approve** button; "Selections Boards (1)" card (image, "12 items", name, total, green progress bar, "Last updated"); "Messages" with "View All".
- **Files:** breadcrumb "‹ Files & Photos / Oct 10", **Search**, "**Uploaded: 01/01/20… ▾**", "**File Type: All ▾**", "**Attached To: All**", toggle **Show Starred Only**; columns checkbox, **Title**, **Uploaded**, **File Type**, **File Size** (each sortable), rows with thumbnail, name, star, and a kebab on hover.
- **Right share panel:** "**Share as ◉ Email ○ Link**". "Would you like to share totals?" checkboxes (Total outstanding, Total paid, Total retainer balance, Total available credit). **Email:** To (client email prefilled), CC, Subject (required) "Your project dashboard", editable message, "Send a copy to my email", **Send**. **Link:** "**Link sharing on**" toggle, help text "Turn link sharing on to allow anyone with the link to view the client dashboard", the URL field, **Copy link**.
- The client receives an email "Your project dashboard" with the firm logo, message and a blue **View Dashboard** button.
- Links expire one year after first sharing; unsharing is done from Dashboards > Client Dashboard > Shared > Unshare; the client is not told, and gets an error if they open the old link (S31).
- **What appears automatically (S31):** estimates, proposals, invoices, change orders and contracts appear on the client dashboard once sent; a document can be hidden with Actions > Hide from Dashboard. Other items (selection boards, mood boards, 3D floor plans, schedule, daily logs, files) appear only when published.
- **2026 layout (S49):** the pro edits the dashboard on "Edit Client Dashboard" with a **Customize** button that opens "**Customize Client Dashboard** – Choose what your client can see on their Client Dashboard" with one toggle per feature (Messages, Project Updates, Contracts, Financials, Budget, Claims, Warranties, Online Payment Records, Selection Boards, Mood Boards, 3D Floor Plans, Tasks & Punchlist, Schedule, Files & Photos, Daily Logs) and **Save**. **Share** opens "**Share Client Dashboard**" with recipient chips, Subject* ("<firm> invited you to a project on Houzz Pro!"), an editable message, **Copy Link** and **Send**.

![Houzz 2026: Customize Client Dashboard with one toggle per feature and Save. Source: YouTube S49, 3:30.](img/documents-media-99-houzz-2026-customize-client-dashboard.png)

![Houzz 2026: Share Client Dashboard dialog with recipient, Subject, message, Copy Link and Send. Source: YouTube S49, 6:30.](img/documents-media-100-houzz-2026-share-client-dashboard-dialog.png)

![Client dashboard preview (December 2023 layout), Files tab: Search, Uploaded date, File Type, Attached To filters, Show Starred Only, columns Title / Uploaded / File Type / File Size; Share as Email panel with To, CC, Subject, message, Send. Source: Houzz Pro YouTube, S34, 1:35.](img/documents-media-68-houzz-client-dashboard-files.png)

![Client dashboard Home with "Open Docs" and Approve, Selections Boards card, Messages; Share as Link with "Link sharing on" toggle, URL and Copy link. Source: Houzz Pro YouTube, S34, 3:05.](img/documents-media-69-houzz-client-dashboard-home-link-share.png)

![Client dashboard Messages tab and the email share panel (totals checkboxes, To, CC, Subject, message, Send). Source: Houzz Pro YouTube, S34, 0:50.](img/documents-media-70-houzz-client-dashboard-email-share.png)

![What the client receives: email "Your project dashboard" with the firm's message and a "View Dashboard" button. Source: Houzz Pro YouTube, S34, 2:35.](img/documents-media-71-houzz-client-email-view-dashboard.png)

### 4.3a What the client sees and approves (2025 client view)

- **Invitation:** email "<firm> invited you to a project on Houzz Pro!" with the firm logo, an illustration, the message and a black **Go To Project Dashboard** button. Opening it may ask the client to verify by SMS or email code, or to sign in.
- **Home:** firm banner (logo, name, email, phone), then green action banners with a button at the right: "**You have a payment due soon for IN-10019** – Go to Payment" and "**You have a new estimate (ES-10079) to review** – Review Estimate"; a project photo strip with a play button for video; the latest project update text; Messages.
- **Left menu (client):** Home, Messages, Financials, Selection Boards, Mood Boards, 3D Floor Plans, Tasks, Schedule, Files & Photos, Daily Logs, and Help Center at the bottom.
- **Financials:** summary tiles Total Outstanding / Total Paid; Search and "Status: None ▾"; rows with Title, Code, Type (Estimate / Invoice), Balance, Status ("• Sent") and an action button: **Approve** for an estimate, **Pay** for an invoice.
- **Files & Photos:** Search, "Uploaded: 01/01/2020 – 12/31/2030 ▾", "File Type: All ▾", "Attached To: All ▾", Sort, grid/list toggle; source tabs **All / Houzz Files / Google Drive**; a Folders section of tiles with a ⋯ menu offering **Open**. Per S32 the client can open, download, see comments and zoom; whether the client can add comments to files is not stated (section 9).
- **Selection boards:** a board dropdown ("Kitchen ▾") and **Export as PDF**; each item card has price, quantity and two buttons **Decline** (red ×) and **Approve** (green ✓); after a decision the card shows a status strip (green "**Approved**"). Mood boards can be placed on a selection board and approved the same way. Each item has info (i), link and **Comments** icons; the Comments popover lists comments with author and time and an "Add comment" field, and the client can comment (image 102 shows the client, Leighton Breck, commenting).

![Client invitation email "Atwood Construction invited you to a project on Houzz Pro!" with Go To Project Dashboard. Source: YouTube S48, 0:36.](img/documents-media-107-houzz-2025-client-invite-email.png)

![Client Home: firm banner, "You have a payment due soon… Go to Payment", "You have a new estimate (ES-10079) to review – Review Estimate", photos and the project update. Source: YouTube S48, 0:06.](img/documents-media-103-houzz-2025-client-home-review-estimate.png)

![Client Financials: Total Outstanding / Total Paid, Estimate row with Approve, Invoice row with Pay. Source: YouTube S48, 1:46.](img/documents-media-104-houzz-2025-client-financials-approve-pay.png)

![Client Files & Photos: filters, Sort, grid/list, All / Houzz Files / Google Drive tabs, folder tiles with Open. Source: YouTube S48, 2:36.](img/documents-media-105-houzz-2025-client-files-photos.png)

![Client selection board: item with Decline / Approve, and a mood board item marked "Approved"; Export as PDF. Source: YouTube S48, 3:06.](img/documents-media-106-houzz-2025-client-selection-mood-board-approved.png)

![Client selection view (2026): items with Approved / Placeholder status, Decline / Approve buttons, and the Comments popover with the client's comment. Source: YouTube S49, 15:30.](img/documents-media-102-houzz-2026-client-selection-approve-decline-comments.png)

### 4.4 Mood boards

- **Mood Boards page:** "How would you like to start?" with **Create from Scratch** and saved templates ("Template 1"), then board cards (thumbnail, name, project, "Last modified 1 minute ago").
- **Empty board:** breadcrumb "Jones Residence / Powder Room / New Mood Board", "Last Saved today at 10:40 AM", toolbar (select, pan, multi-select, zoom −/+, pencil, arrow, ruler, settings), **Background ▾**, **Size: Standard ▾**, Undo; right header **Actions**, **Print/PDF**, **Share**. Centre: "**Start your Mood Board**" with four buttons **Add a Product, Add a Swatch, Add a Floor Plan, Add an Image**. Right panel "Source" with product categories and a rail of panels (Project Items, Library, Source, Ideabooks, Images, Paint Colors, 3D Floor Plans).
- **Item menu:** click an item to get blue handles and a menu **Duplicate, Flip, Info, Crop, Edit Background, Skew, Front, Back, Delete**.
- **Sharing (S33):** Print, Download PDF/JPEG, **Present** (arrow keys, zoom, Esc), **Share** > Published to client dashboard (view-only), email, Copy Link. The mood-board help page mentions comments for in-context feedback on items or pages, but does not say whether the client can add them. Client approval happens on Selection Boards (a mood board can be placed on a selection board and approved there, image 106).

![Mood Boards page: "How would you like to start?" with Create from Scratch, Template 1, and board cards with last-modified text. December 2023 layout. Source: Houzz Pro YouTube, S35, 0:10.](img/documents-media-72-houzz-mood-boards-list.png)

![Empty mood board: "Start your Mood Board" with Add a Product / Swatch / Floor Plan / Image, toolbar, Background, Size: Standard, Print/PDF, Share, Source panel. Source: Houzz Pro YouTube, S35, 1:00.](img/documents-media-73-houzz-mood-board-empty.png)

![Mood board item menu: Duplicate, Flip, Info, Crop, Edit Background, Skew, Front, Back, Delete; Library panel at right. Source: Houzz Pro YouTube, S35, 2:40.](img/documents-media-74-houzz-mood-board-item-menu.png)

### 4.5 Selection boards: pro-side approval settings (S33; client side in 4.3a)

Sections with an approval mode: **Single Selection** (approving one item declines the rest) or **Multiple Selections**. **Preview and Share** controls what the client sees (Pricing, Item Details, Attachments, Approvals). The client approves or declines items and comments online; the pro gets a notification; the (i) Activity tab logs changes, approvals, comments and client views. Approved items can be converted to an estimate, invoice or purchase order. Not captured in this research; see section 9.

### 4.6 Houzz Pro phone app (capture)

Home has **Create New** with **Take a Photo**, 3D Room Scan, Message, Task, Estimate, Invoice, Lead, Daily Log, then a Projects list with coloured left borders. Take a Photo > choose project > camera with **Photo / Video / Walkthrough** modes; videos up to 2 minutes; microphone for voice notes converted to text; thumbnails queue under the shutter; **Upload**; then choose Daily Log, Notes and Files, or Save Only Photos/Videos. Markup tools: arrows, rulers with measurements, freehand drawing, stickers, text; Undo, Save (S33).

![Houzz Pro iPhone home: Create New grid with Take a Photo, 3D Room Scan, Message, Task, Estimate, Invoice, Lead, Daily Log; Projects list. Source: App Store, S37.](img/documents-media-75-houzz-ios-appstore-create-new.png)

---

## 5. Screen-by-screen walkthrough: Procore (drawings, documents, photos)

Procore has two drawing viewers in 2026: the **classic viewer** (images 76, 78) and the **New Drawings Viewer (Open Beta)**. No screenshot of the beta viewer was found; its features are described from Procore's help text (S50) and are listed as unevidenced in section 9.

### 5.1 Drawing intake: upload, sets, OCR, review and confirm

**Upload (S50):** Drawings tool > **Upload Drawings** > Attach Files > Upload Files > **Attach**. Drawings must be PDF version 1.6 or later. Fields:
- **Drawing Set*** "Group and label drawings into a collection as they are issued to keep them organized." A combo box "**Select or Create set**": typing filters existing sets; if none match it shows "No results" and an orange button **Create Set "<typed name>"**.
- **Set Date**, **Default Drawing Date** ("the date the drawing was authored"), **Default Received Date** ("the date the drawings were received from the design team").
- **Advanced Options** (collapsed): **Default Revision** (a number or letter for every drawing in the upload); **Drawing No. Contains Rev** dropdown: No Rev in Drawing Number / Rev is After First Decimal (A203.01) / Rev is After First Underscore (A203_01) / Rev is After Last Underscore; **Drawing Number – Get From Filename** checkbox (bypasses OCR; filename patterns such as Number_Title.pdf); **Drawing Language** (English, French, German, Spanish for OCR).
- **Process** starts it; a progress indicator shows in a side panel; an email arrives when processing ends.

**Items to review:** a dark pop-up panel "**Items to review**" lists uploads with a green check when processed, and **Review**, download and delete (bin) icons on hover.

**Confirm New Drawings page:** left, a list "**0 of 29 confirmed**" with **Confirm All**, each row the drawing number and title (for example "A001 COVER SHEET") and "Viewed" once opened; a red dot marks a drawing with an unresolved error (for example blank Revision). Centre, a zoomed thumbnail of the title block (default focus lower right; drag to move). Right, **GENERAL INFORMATION**: **Drawing No.***, **Discipline*** (from the letters before the number), **Drawing Title**; **VERSION INFORMATION** table: Revision No., Drawing Date, Received Date, Drawing Set, with the new version highlighted and draggable to reorder; buttons **Delete** and **Confirm**. Rotate clockwise/anticlockwise before confirming. Up/Down arrows move through the list; Shift and Ctrl/Cmd multi-select. For uploads of 8+ sheets a "Help Procore Auto-Label Your Upload" step asks the user to pick the correct number and title once (S50, not captured).

**Revisions:** uploading a sheet whose number already exists makes it the next revision automatically; alphanumeric revisions are accepted (A1, 1A, A.1); a duplicate revision triggers a warning. Previous markups carry forward to the new revision (except sketches) (S50).

**Drawing areas:** large projects can split the log into areas (for example buildings or zones), shown as numbered regions on a site image (S50).

![Drawing Set combo box: typing "Electrical" with no match shows "No results" and "Create Set "Electrical"". Source: Procore support, S50 (upload-drawing-revisions).](img/documents-media-108-procore-upload-drawing-set-create.png)

![Upload form lower part: drawing and received dates, Advanced Options with Default Revision, Drawing No. Contains Rev ("No Rev in Drawing Number"), Get From Filename, Drawing Language, and Process. Source: Procore support, S50.](img/documents-media-109-procore-upload-advanced-options-revision.png)

![Items to review pop-up: processed uploads with green checks; hover shows download and delete icons. Source: Procore support, S50 (review-and-confirm-drawings).](img/documents-media-112-procore-items-to-review-panel.png)

![Confirm New Drawings list: "0 of 29 confirmed", Confirm All, sheets with numbers and titles, "Viewed" marks and a red dot on a sheet with an error. Source: Procore support, S50.](img/documents-media-111-procore-review-confirm-list-viewed.png)

![Confirm a drawing: title-block thumbnail (A001 COVER SHEET) beside the OCR-filled Drawing No., Discipline, Drawing Title and the Version Information table (revisions 1, 0 and the new 2), with Delete and Confirm. Source: Procore support, S50.](img/documents-media-110-procore-review-confirm-ocr-fields.png)

![Drawing areas drawn as numbered regions on a site image. Source: Procore support, S50 (add-a-drawing-area).](img/documents-media-113-procore-drawing-areas.png)

### 5.2 Drawing info page and revisions

**Path:** Drawings > Info next to a drawing. Breadcrumb "Drawings › A112: FIRST FLOOR - ANNOTATED PLAN - Revision #1a" with ‹ › to step to neighbouring drawings. Title "A112: FIRST FLOOR - ANNOTATED PLAN - Revision #1a". Tabs **General, Sketches (0), Download Log (0), Related Items (0), Emails (0), Change History (14)**. GENERAL INFORMATION: Number, Title, Discipline, Obsolete, **Edit**. **VERSIONS** table: grip handle (drag to reorder revisions), Open, Info, **Revision**, **Drawing Set**, **Drawing Date**, **Received Date**, **Status** ("Published"), and a kebab per version. Right column orange buttons (seen in the video at S39, cropped out of image 79): **Download, Download with Markup, Email, Add Sketch, Open in Viewer / Markup, Delete Revision**. The version kebab contains **Compare to this version** (S38; the open menu was not captured).

![Procore drawing info page: tabs, general information, the Versions table (Revision, Drawing Set, Drawing Date, Received Date, Status) (the action buttons on the right are cropped out). Source: YouTube S39, 0:56.](img/documents-media-79-procore-drawing-info-revisions.png)

### 5.3 Drawing viewer (classic)

Full-screen viewer. Top bar: ‹ › arrows, drawing dropdown ("A123: SECOND FLOOR – REFLECTED CEILING PLAN"), revision dropdown ("Rev. 2 – IFC"), then **Download, Markup, Filter, Info, Search, Activity** and **×**. Zoom + / − at the lower left; pan by dragging (S38). Arrow keys: Left/Right previous/next drawing; Up/Down newer/older revision (S38).

![Procore classic drawing viewer with drawing and revision dropdowns, toolbar (Download, Markup, Filter, Info, Search, Activity) and zoom controls. Source: Procore support, S38.](img/documents-media-76-procore-drawing-viewer-toolbar.png)

### 5.4 Markup, pins and sheet links

Markup opens a vertical toolbar: Select, Pen, Ellipse (and Cloud/Box), Arrow, Text, Distance, Drawing (link to sheet), Pins, colour swatch, Size, Fill. Colour palette (read from the screenshot): Black, Maroon, Red, Orange, Yellow, Lime, Green, Sky, Blue, Navy, Purple, Magenta. In the classic viewer new markups go to the **Personal** layer and become visible to others only after **Publish** (Standard or Admin permission). Markups carry forward to newer revisions, except sketches (S50).

**Pins:** Photos, Punch, Issue and Observation pins (and RFIs) link project items to a spot on the sheet; pins appear as small labelled markers (for example "RFI 3", "PL 13"). In the New Drawings Viewer pins are added from a **Connected Items** tab ("+ Pin" on an item card, then click the sheet); only Coordination Issues and Observations can be created new from there (S50).

**Automatic sheet links:** after drawings are published, Procore's OCR finds detail, section and elevation callouts that cite another sheet number and turns them into links (a turquoise box on vector callouts, a circle on raster ones). Clicking one opens the referenced sheet. In the New Drawings Viewer these sit on a read-only **Hyperlinks** layer that can be hidden with an eye icon and are kept in "Download with Markups" exports (S50).

**Layers in the New Drawings Viewer:** a **My Markups** panel with private and public layers replaces Personal / Published (S50).

![Procore classic markup toolbar with the colour palette open. Source: YouTube S39, 1:10.](img/documents-media-78-procore-markup-toolbar.png)

![A sheet carrying RFI and PL (punch list) pins, with a sheet-link preview card "A2.2: STAFF RESTROOMS" open over it. Source: Procore support, S50 (automatic-drawing-sheet-linking).](img/documents-media-114-procore-sheet-with-item-pins.png)

### 5.5 Compare revisions

**Classic:** Info > Versions > ⋮ > **Compare to this version** overlays the two revisions; a legend reads **Added in this revision** (blue) and **Removed in this revision** (red); Download saves a PNG. **Compare Set** emails a PDF comparing every sheet to its previous revision. Drawings of different sizes cannot be compared (S38).

**New Drawings Viewer (Beta), text only (S50):** a **Compare** button in the bottom control panel (or Version ▾ > Compare) opens "Compare document versions" with two modes. **Overlay**: pick a version in "Compare against"; blue = only in the second file, red = only in the base file, black = in both. **Side-by-side**: two sheets or versions next to each other, with **Link Zoom** (synchronised pan and zoom) and **Show Semantics** (text differences highlighted in yellow with a written list); "Exit Comparison" leaves.

![Classic compare of revisions 1a and 0: overlay with blue (added) and red (removed) and the legend. Source: Procore support, S38.](img/documents-media-77-procore-compare-revisions-legend.png)

### 5.6 Documents tool (contracts, specs and other files)

Folder tree on the left, file list in the middle, a details panel on the right (General Information, Permissions, versions). **Check out** a file to lock it for editing; **Check In File** dialog: "Checked out file <name> – Expires 07:15 pm today", **New Version** ("Attach a file or Drag & Drop"), **Comments** ("Add a comment"), **Reset**, Cancel, **Check In**. Previous versions can be downloaded from the details panel ("Version 2"). A folder or file can be made private (**Permissions › Make Private**, "This folder is public to everybody in: …") and shared with chosen people. Deleted items go to a **Recycle Bin** from which they can be retrieved (S51).

![Procore Documents: Check In File dialog with the checked-out file and its lock expiry, New Version drop area, Comments, Reset / Cancel / Check In. Source: Procore support, S51.](img/documents-media-115-procore-documents-check-in-dialog.png)

![Procore Documents details panel (simplified figure): Permissions section with "Make Private" and "This folder is public to everybody in:". Source: Procore support, S51.](img/documents-media-116-procore-documents-folder-make-private.png)

### 5.7 Photos tool (site photos)

Albums with cover photos and reorder; upload by drag and drop or from the phone; photo details (description, location, trade); **star**; **mark a photo or album as private**; **comments with @mentions** (the mentioned person is notified); move between albums; bulk edit; **export photos as a PDF**; photos with location appear on a project **map**; deleted photos go to a **Recycle Bin** (S51). Only the comment view was captured.

![Procore photo comments with @mentions ("@Pat Project Manager Yes. Please reference change order #41."). Source: Procore support, S51.](img/documents-media-117-procore-photo-comments-mentions.png)

---

## 6. Phone apps (Google Drive iOS and Android), tablet and dark mode

### 6.1 Navigation

- **Top:** a rounded search bar "Search in Drive" with a hamburger (account, Settings, Offline, Spam, Trash, Storage) at the left, Gemini sparkle and avatar at the right.
- **Bottom bar (4 tabs):** **Home, Starred, Shared, Files**. The active tab icon sits in a filled pill.
- **Files tab:** sub-tabs **My Drive | Computers** (and Shared drives on work accounts), sort row "Name ↑", list/grid button group.
- **Floating buttons:** a round **+** FAB (multicolour plus on iOS; blue on Android) and above it a smaller **scan/camera** button. On Android 2025+ the FAB opens a vertical **FAB menu**: Folder, Upload, Scan, Google Docs, Google Sheets, Google Slides, with × to close. On iOS the + opens a **bottom sheet**: Upload file, Scan document, Take photo, Create folder, Google Docs, Google Sheets, Google Slides.
- **Home tab:** sub-tabs **Suggested | Activity**. Activity has chips **All, Access requests, Approvals, Recent**, and cards such as "Kevin Roberts asked to be a viewer" with **Manage access**.

![iPhone Home list (App Store): search bar, Suggested / Activity, "Name ↑" with grid toggle, rows with type icon, name, reason line ("So Duri commented • 1:10 PM"), ⋯ menus; scan and + buttons. Source: App Store, S24.](img/documents-media-54-drive-ios-appstore-home-list.png)

![iPhone New sheet over My Drive grid: Upload file, Scan document, Take photo, Create folder, Google Docs, Sheets, Slides. Source: App Store, S24.](img/documents-media-55-drive-ios-appstore-new-sheet.png)

![iPhone search with chips Type, People, ✓ Last 7 days, Clear; sort "Most relevant". Source: App Store, S24.](img/documents-media-56-drive-ios-appstore-search-chips.png)

![iPhone Activity tab with chips All, Access requests, Approvals, Recent and access-request cards with Manage access. Source: App Store, S24.](img/documents-media-57-drive-ios-appstore-activity.png)

![Android (Material 3 Expressive): Starred tab, sort "Name ↑", list/grid button group, camera and + FABs, bottom bar Home, Starred, Shared, Files. Source: 9to5Google, S22.](img/documents-media-62-drive-android-files-list-fab-bottom-bar.png)

![Android FAB menu open: Google Slides, Google Sheets, Google Docs, Scan, Upload, Folder, and × to close. Source: 9to5Google, S22.](img/documents-media-63-drive-android-fab-menu-open.png)

![Android Home before/after 2023: Notifications became Activity, chips All / Access requests / Approvals / Recent, "Manage access" on a request card, bottom bar Home / Starred / Shared / Files. Source: 9to5Google, S21.](img/documents-media-64-drive-android-home-activity-before-after.png)

![Android Home in dark mode with Suggested / Activity tabs, Files list/grid toggle, rows with reason lines, scan and + FABs. Source: Google Workspace Updates, S17.](img/documents-media-66-drive-android-home-suggested-dark.png)

### 6.2 Empty folder, file actions

- **Empty folder (iOS):** header "‹ 2 Areas | Mobile | search | sparkle | ⋯", illustration, "**This folder is empty**", "**Tap the + button to upload a file or create something new**". A snackbar "Folder created" appears after creating a folder.
- **File action sheet (iOS, tap ⋯ on a row):** header with file icon and name, then **Share**, **Manage access**, **Add to starred / Remove from starred**, **Make available offline**, **Download**, **Copy link**, **Send a copy**, **Open in**, **Rename**, **Move**, **Make a copy**, **Details & activity**, **Add shortcut to Drive**, **Remove**. The sheet starts half height and drags up to full height.

![iPhone empty folder ("This folder is empty", "Tap the + button…", "Folder created" snackbar) and the New sheet. Source: YouTube S27, 11:10 and 11:35.](img/documents-media-58-drive-ios-empty-folder-and-new-sheet.png)

![iPhone file action sheet at half height (Share, Manage access, Add to starred, Make available offline, Download, Copy link, Send a copy) and expanded (… Open in, Rename, Move, Make a copy, Details & activity, Add shortcut to Drive, Remove). Source: YouTube S29, 3:15 and 4:15.](img/documents-media-59-drive-ios-file-action-sheet.png)

### 6.3 Upload, scan and photos

- Upload file opens the iOS Photos / Files picker; uploads show progress in a snackbar and the file list (unverified detail). Android setting "Transfer files only over Wi-Fi" (S1).
- **Scan (iOS):** first use asks camera permission ("Drive" Would Like to Access the Camera); viewfinder "Position the document in view." with a shutter, flash and filter icons, Cancel and Auto. After capture: "**Upload to Drive**" screen with page preview (expand icon), **Name** (default "Scanned Aug 6, 2025 at 1:12:09 PM.pdf"), **Location** (My Drive ›), **Upload** at top right.
- **Scan (Android):** "Position document in frame" hint, **Manual / Auto capture** toggle, gallery import, shutter; then Crop & Rotate, Filter, Clean, Add page, Retake, Delete, Done; file name, PDF/JPG, Location, Save (S11). The iOS help tab has no PDF/JPG choice and no home-screen widget; those are Android only. Since 2026 it can capture several pages in one shot (S17).

![iPhone scan: camera permission prompt and the "Upload to Drive" screen with Name and Location. Source: YouTube S29, 1:55 and 2:55.](img/documents-media-60-drive-ios-scan-camera-and-save.png)

![Android scanner opened from Drive: "Position document in frame", gallery button, shutter, Manual / Auto capture. The footer names Files by Google because the scanner is the shared Google Play services document scanner used by Drive and other Google apps (S23); Drive's help confirms Manual / Auto capture (S11). Source: 9to5Google, S23.](img/documents-media-65-drive-android-scanner-manual-auto.png)

### 6.4 Video on the phone

Full-screen player with × and file name, comments icon, ⋯, exit-full-screen, centre controls 10 s back / play-pause / 10 s forward, time "3:00 / 8:00" and scrub bar (S15).

![iPhone video player (landscape): name, comments, more, 10 s back/forward, pause, time and scrub bar. Source: Google Workspace Updates, S15.](img/documents-media-61-drive-ios-video-player.png)

### 6.5 What changes from desktop

- Dropped on phone: hover actions, right-click menu (replaced by ⋯ action sheet), multi-column list (phone rows show name plus one secondary line: owner/reason/modified), keyboard shortcuts, Storage chart detail, advanced search panel.
- Added on phone: scan document, take photo, Make available offline per file, Send a copy / Open in, bottom tabs, FAB.
- Multi-select: long-press a row to enter selection mode with checkboxes and a top action bar (unverified; not captured).
- Pull to refresh on lists (unverified; not captured).

### 6.6 Tablet

On Android tablets (2024+) Drive uses a navigation rail on the left and wider lists with more columns; drag and drop between apps is supported (S13 search listing "Enhancing Google Drive usability on large screen Android devices"; not captured, see section 9). iPad uses the same layout as iPhone with a split view when wide (unverified).

### 6.7 Dark mode

Web dark mode (images 06, 10, 15–17, 23, 26, 33, 34, 37, 51, 52): page background near-black (#1f1f1f-ish), main card dark grey, selected rail item and selected rows in a deep blue fill (#004a77-ish) with white text, chips with grey outlines, primary buttons light blue on dark. Toasts and panels keep the same layout. Phone dark mode: image 66. Colour values are estimates from screenshots.

---

## 7. Customisation the leaders offer

| Area | Google Drive | Houzz Pro | Procore |
|---|---|---|---|
| Views | List / grid per user; sort by name, modified, modified by me, opened by me, size; folders-on-top; density (Comfortable / Cozy / Compact); start page Home or My Drive; light/dark/device theme | List / grid; sort columns; Show Starred Only | Drawing sets, areas, thumbnails or list; filters |
| Organisation | Folders, shortcuts, folder colours (personal), stars, rich-text descriptions; Workspace: labels (admin-defined metadata fields), shared drives | Folders, stars, attach files to estimates/invoices/daily logs/tasks | Drawing sets, disciplines, areas, revision ordering by drag |
| Permissions | Viewer / Commenter / Editor; link access levels; expiry (work); block download/print/copy; stop editors resharing; limit folder access; transfer ownership; admin policies | Per file/folder Published (client) / Not Published; subcontractor Access / No Access; team roles | Tool permissions (None/Read/Standard/Admin); publish markups needs Standard/Admin |
| Workflow | Approvals (Business Standard and up, Essentials, Education Plus) with standard or alignment mode; eSignature requests on PDFs; Gemini summaries | Selection-board approval modes; client dashboard features chosen per project; templates for mood boards and selection boards | Revision upload with OCR of sheet number, title and discipline; default revision and revision-in-number rules; compare sets; Documents check-in/out; private photos and albums |
| Notifications | Email notifications on/off; comment notification settings | Email + in-app when client opens dashboard, comments, approves | Emails on new revisions (not covered) |

---

## 8. Checklist

Each item is one behaviour a tester can perform and mark Pass / Fail. `Evidence` names the screenshot(s) that show the leader doing it. "Leader:" notes which product the item comes from when it is not Drive.

### 8.1 App shell and navigation

- [ ] **DOC-001** The left rail shows, in order: New button, Home, My Drive, Computers, Shared with me, Recent, Starred, Spam, Trash, Storage. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-002** The selected rail item has a pill-shaped filled highlight. Evidence: img/documents-media-01-drive-web-mydrive-list-suggested-chips.png
- [ ] **DOC-003** A storage meter under the rail shows a usage bar, "<used> of <quota> used" and a "Get more storage" pill button. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-004** The top bar has a wide search field with placeholder "Search in Drive" and a search-options (sliders) icon at its right end. Evidence: img/documents-media-01-drive-web-mydrive-list-suggested-chips.png
- [ ] **DOC-005** The last breadcrumb shows a ▾ (folder actions). Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png
- [ ] **DOC-006** A segmented list/grid toggle sits at the top right of the content; the active option shows a check mark. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-007** An (i) button at the top right opens and closes the details panel. Evidence: img/documents-media-37-drive-web-dark-details-activity-panel.png
- [ ] **DOC-008** Folder views have their own URL (drive.google.com/drive/folders/<id>) that reopens the same folder. Evidence: img/documents-media-42-drive-web-approvals-panel-empty.png

### 8.2 Home

- [ ] **DOC-009** Home shows the heading "Welcome to Drive" with Suggested folders and Suggested files. Evidence: img/documents-media-06-drive-web-dark-home.png
- [ ] **DOC-010** Home shows a collapsible "Suggested folders" row of folder cards with name, location text and a kebab. Evidence: img/documents-media-06-drive-web-dark-home.png
- [ ] **DOC-011** Home shows a collapsible "Suggested files" list with columns Name, Reason suggested, Owner, Location. Evidence: img/documents-media-04-drive-web-home-suggested-files.png
- [ ] **DOC-012** "Reason suggested" shows a human sentence plus time (for example "You opened • 3:45 PM", "<name> shared with you • 7:05 AM"). Evidence: img/documents-media-05-drive-web-home-welcome-search.png
- [ ] **DOC-013** Suggested files can switch between list and thumbnail grid with its own toggle. Evidence: img/documents-media-06-drive-web-dark-home.png
- [ ] **DOC-014** A "Show more files" / "View more" control loads more suggestions. Evidence: img/documents-media-04-drive-web-home-suggested-files.png
- [ ] **DOC-015** Home has Type, People, Modified and Location chips. Evidence: img/documents-media-05-drive-web-home-welcome-search.png

### 8.3 List view, columns, sorting

- [ ] **DOC-016** The list shows columns Name, Owner, Date modified, File size and a Sort control at the right. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-017** Folders show "—" in the File size column. Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png, img/documents-media-17-drive-web-dark-download-zip-ready.png
- [ ] **DOC-018** The active sort column shows an up or down arrow in a filled circle. Evidence: img/documents-media-26-drive-web-dark-bin-view.png, img/documents-media-37-drive-web-dark-details-activity-panel.png
- [ ] **DOC-019** Names carry inline badges: a shared-people icon for shared items and a star for starred items. Evidence: img/documents-media-29-drive-web-type-chip-applied.png
- [ ] **DOC-020** Owner shows an avatar plus "me" or the owner's name. Evidence: img/documents-media-32-drive-web-2026-search-results-chips.png
- [ ] **DOC-021** Each row ends with a kebab (⋮) "More actions" button. Evidence: img/documents-media-01-drive-web-mydrive-list-suggested-chips.png
- [ ] **DOC-022** Each file type has its own coloured icon (PDF red, sheet green, doc blue, video red clapper, image red, folder grey). Evidence: img/documents-media-28-drive-web-type-chip-menu.png
- [ ] **DOC-023** Long names truncate with an ellipsis rather than wrapping. Evidence: img/documents-media-14-drive-web-2026-uploading-panel-cancel.png, img/documents-media-04-drive-web-home-suggested-files.png
- [ ] **DOC-024** Items changed today show a time (for example "18:22"); older items show day and month ("19 Mar"). Evidence: img/documents-media-17-drive-web-dark-download-zip-ready.png

### 8.4 Grid view

- [ ] **DOC-025** Grid view shows a "Suggested" row of cards and a "Folders" section of compact tiles. Evidence: img/documents-media-03-drive-web-grid-view-folders.png
- [ ] **DOC-026** Folder tiles show icon, name and kebab; a selected tile has a blue outline. Evidence: img/documents-media-03-drive-web-grid-view-folders.png
- [ ] **DOC-027** Grid view keeps a sort control (for example "Last modified ↑") at the right of the Folders heading. Evidence: img/documents-media-03-drive-web-grid-view-folders.png
- [ ] **DOC-028** Thumbnail cards show the real first page or image of the file, not just an icon. Evidence: img/documents-media-01-drive-web-mydrive-list-suggested-chips.png

### 8.5 Hover, selection, multi-select

- [ ] **DOC-029** Hovering a row reveals Share, Download, Rename and Add to starred icon buttons before the kebab. Evidence: img/documents-media-07-drive-web-row-hover-actions.png
- [ ] **DOC-030** Hover icons have dark tooltips (shown for "Share"). Evidence: img/documents-media-07-drive-web-row-hover-actions.png
- [ ] **DOC-031** Clicking a row selects it with a light-blue (dark mode: deep blue) fill. Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png, img/documents-media-17-drive-web-dark-download-zip-ready.png
- [ ] **DOC-032** With a selection, the chips row is replaced by a bar: ×, "N selected", Share, Download, Move, Trash, Copy link, More. Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png, img/documents-media-17-drive-web-dark-download-zip-ready.png
- [ ] **DOC-033** The selection bar starts with an × that clears the selection. Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png
- [ ] **DOC-034** *2019 layout only, possibly removed:* selecting one item showed its folder path at the bottom of the list. Do not build without a current check. Evidence: img/documents-media-11-drive-web-2019-context-menu-full-location-bar.png
- [ ] **DOC-035** The selection bar shows the count ("1 selected"). Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png
- [ ] **DOC-036** Shift+Arrow extends the selection; Ctrl+Arrow moves focus without changing selection; Shift+Space toggles the focused item. Evidence: img/documents-media-51-drive-web-dark-keyboard-shortcuts.png

### 8.6 Right-click / More actions menu

- [ ] **DOC-037** Right-clicking a file opens a custom menu (not the browser menu) with: Open with ›, Download, Rename, Make a copy, Share ›, Organize ›, File information ›, Make available offline, Move to trash. Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png
- [ ] **DOC-038** Menu items show their keyboard shortcut at the right (Rename, Make a copy, Move, Add to starred, Delete). Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png, img/documents-media-10-drive-web-dark-context-menu-share-submenu.png
- [ ] **DOC-039** Share › opens a submenu with Share and Copy link. Evidence: img/documents-media-10-drive-web-dark-context-menu-share-submenu.png
- [ ] **DOC-040** Organize › opens a submenu with Move, Add shortcut, Add to starred. Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png
- [ ] **DOC-041** Items that cannot be used are shown greyed out rather than hidden (for example Make available offline). Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png
- [ ] **DOC-042** While the right-click menu is open the row is shown selected and the selection bar is visible. Evidence: img/documents-media-08-drive-web-2026-selection-bar-context-menu.png
- [ ] **DOC-043** The menu groups items with separators. Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png

### 8.7 New menu, folders, empty state

- [ ] **DOC-044** + New opens a menu with Folder, File upload, Folder upload and create options (2019 labels; 2026 labels in section 3.5 are from text). Evidence: img/documents-media-12-drive-web-new-menu.png
- [ ] **DOC-045** Creating an item inside a shared folder asks "Create in a shared folder?" with Cancel and Create and share. Evidence: img/documents-media-18-drive-web-create-in-shared-folder-dialog.png
- [ ] **DOC-046** An empty folder shows an illustration, "Drop files here" and "or use the "New" button." Evidence: img/documents-media-13-drive-web-2026-empty-folder-drop-files.png
- [ ] **DOC-047** The chips row stays visible above the empty state. Evidence: img/documents-media-13-drive-web-2026-empty-folder-drop-files.png
- [ ] **DOC-048** Rename opens a dialog with the current name in a field and Cancel / OK. Evidence: img/documents-media-19-drive-web-rename-dialog.png
- [ ] **DOC-049** Make a copy is offered in the file menu with its shortcut. Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png

### 8.8 Upload and download

- [ ] **DOC-050** The New menu offers both File upload and Folder upload. Evidence: img/documents-media-12-drive-web-new-menu.png
- [ ] **DOC-051** An empty folder invites dropping files ("Drop files here"). Evidence: img/documents-media-13-drive-web-2026-empty-folder-drop-files.png
- [ ] **DOC-052** Uploads show a docked panel at the bottom right with header "Uploading N items", collapse and close buttons. Evidence: img/documents-media-14-drive-web-2026-uploading-panel-cancel.png
- [ ] **DOC-053** The panel shows a time estimate ("Less than a minute left") and a Cancel link. Evidence: img/documents-media-14-drive-web-2026-uploading-panel-cancel.png
- [ ] **DOC-054** Each file row shows a spinner while uploading, an empty ring while queued and a green check when done. Evidence: img/documents-media-14-drive-web-2026-uploading-panel-cancel.png
- [ ] **DOC-055** When done the header changes to "N uploads complete" and the panel stays until closed. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-056** The upload panel header has a collapse chevron and a close ×. Evidence: img/documents-media-15-drive-web-dark-upload-cancelled.png
- [ ] **DOC-057** Cancelling shows "1 upload cancelled" and "Upload cancelled" on the row; completed rows keep their check. Evidence: img/documents-media-15-drive-web-dark-upload-cancelled.png
- [ ] **DOC-058** Uploading a file with the same name into the same folder adds it as a new version, and the panel row shows "Version 2". Evidence: img/documents-media-16-drive-web-dark-upload-version-2.png
- [ ] **DOC-059** New uploads appear in the list immediately with today's time. Evidence: img/documents-media-02-drive-web-2026-mydrive-list-upload-panel.png
- [ ] **DOC-060** Downloading a folder or several items zips them; a toast says "Download started…" and the panel shows "Download ready / N file zipped". Evidence: img/documents-media-17-drive-web-dark-download-zip-ready.png
- [ ] **DOC-061** Download is available from hover actions, selection bar and menu. Evidence: img/documents-media-07-drive-web-row-hover-actions.png, img/documents-media-08-drive-web-2026-selection-bar-context-menu.png, img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png

### 8.9 Move, shortcut, undo

- [ ] **DOC-062** Move opens a folder picker that starts in the current folder, lets you drill into sub-folders, create a folder, and confirm with Move. Evidence: img/documents-media-20-drive-web-move-to-picker.png
- [ ] **DOC-063** The 2026 Add shortcut picker has tabs Suggested, Starred, All locations and a search icon. Evidence: img/documents-media-23-drive-web-dark-add-shortcut-dialog.png
- [ ] **DOC-064** In the Add shortcut picker the Add button is disabled until a destination is chosen, with the hint "Select a location to show the folder path". Evidence: img/documents-media-23-drive-web-dark-add-shortcut-dialog.png
- [ ] **DOC-065** Moving items out of a shared folder warns "Some people may lose access" and lists the effect, with OK / Cancel. Evidence: img/documents-media-21-drive-web-move-lose-access-warning.png
- [ ] **DOC-066** After a move (menu or drag), a toast says "<N> files have been moved from <A> to <B>" with Undo. Evidence: img/documents-media-22-drive-web-2026-move-toast-undo.png
- [ ] **DOC-067** The move toast has an Undo button and a ×. Evidence: img/documents-media-22-drive-web-2026-move-toast-undo.png
- [ ] **DOC-068** The move toast names the source and destination folders. Evidence: img/documents-media-22-drive-web-2026-move-toast-undo.png
- [ ] **DOC-069** Add shortcut opens "Add shortcut to <name>" with a location hint and Cancel / Add. Evidence: img/documents-media-23-drive-web-dark-add-shortcut-dialog.png

### 8.10 Star and colour

- [ ] **DOC-070** Add to starred puts a star next to the item name everywhere it is listed. Evidence: img/documents-media-29-drive-web-type-chip-applied.png
- [ ] **DOC-071** The Starred view lists all starred items and offers Remove from Starred. Evidence: img/documents-media-25-drive-web-starred-view.png
- [ ] **DOC-072** Folder Change color shows a 24-swatch palette with the current colour checked. Evidence: img/documents-media-24-drive-web-folder-color-palette.png
- [ ] **DOC-073** A coloured folder shows its colour in list and grid icons. Evidence: img/documents-media-01-drive-web-mydrive-list-suggested-chips.png (red and blue folder icons)

### 8.11 Trash

- [ ] **DOC-074** Move to trash is the last item of the file menu (shortcut Delete) and the bin icon in the selection bar. Evidence: img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png, img/documents-media-08-drive-web-2026-selection-bar-context-menu.png
- [ ] **DOC-075** Trash shows a banner "Items in trash are deleted forever after 30 days" with an Empty trash button. Evidence: img/documents-media-26-drive-web-dark-bin-view.png
- [ ] **DOC-076** Trash columns are Name, Owner, Date trashed, File size, Original location. Evidence: img/documents-media-26-drive-web-dark-bin-view.png
- [ ] **DOC-077** Original location shows a folder chip with its icon. Evidence: img/documents-media-26-drive-web-dark-bin-view.png
- [ ] **DOC-078** Selecting a trashed item offers Restore and Delete forever (2019 header icons; the 2026 bin selection bar was not captured). Evidence: img/documents-media-27-drive-web-delete-forever-dialog.png
- [ ] **DOC-079** Delete forever asks for confirmation: "Delete forever?", count text, "Warning: You can't undo this action.", Delete forever / Cancel. Evidence: img/documents-media-27-drive-web-delete-forever-dialog.png
- [ ] **DOC-080** Trash has its own Type, Modified and Source chips. Evidence: img/documents-media-26-drive-web-dark-bin-view.png

### 8.12 Search and filters

- [ ] **DOC-081** The search results page keeps the list/grid toggle. Evidence: img/documents-media-32-drive-web-2026-search-results-chips.png
- [ ] **DOC-082** Typing shows a dropdown with matching files and folders, each with owner/location and date. Evidence: img/documents-media-33-drive-web-dark-search-dropdown-suggestions.png
- [ ] **DOC-083** Typing a type word suggests a filter chip in the dropdown (for example "Photos & images") that can be accepted with Tab. Evidence: img/documents-media-33-drive-web-dark-search-dropdown-suggestions.png
- [ ] **DOC-084** The dropdown ends with "Advanced search" and "All results". Evidence: img/documents-media-33-drive-web-dark-search-dropdown-suggestions.png
- [ ] **DOC-085** The results page shows chips Type, People, Modified, Source, Location, Title only, To do. Evidence: img/documents-media-32-drive-web-2026-search-results-chips.png
- [ ] **DOC-086** Results show a Location column so the user knows which folder each match is in. Evidence: img/documents-media-32-drive-web-2026-search-results-chips.png
- [ ] **DOC-087** The Type chip lists Documents, Spreadsheets, Presentations, Forms, Photos & images, PDFs, Videos, Shortcuts, Folders, Sites, Audio, Drawings, Archives (zip) with icons. Evidence: img/documents-media-28-drive-web-type-chip-menu.png
- [ ] **DOC-088** A chosen chip turns filled with a check and an × that removes it. Evidence: img/documents-media-29-drive-web-type-chip-applied.png
- [ ] **DOC-089** A "Clear filters" link appears after the chips when any is active. Evidence: img/documents-media-34-drive-web-dark-chip-last7days-loading.png
- [ ] **DOC-090** The Modified chip offers Today, Last 7 days, Last 30 days, This year, Last year, Custom date range, with Clear all / Cancel / Apply. Evidence: img/documents-media-30-drive-web-search-modified-chip-menu.png
- [ ] **DOC-091** Chips work on folder views too (filter My Drive without typing a query). Evidence: img/documents-media-29-drive-web-type-chip-applied.png
- [ ] **DOC-092** A tasks chip (labelled "Tasks" in the 2022 screen, "To do" in 2026) filters Approvals (Awaiting my approval, Requested by me) and Follow-ups. Evidence: img/documents-media-31-drive-web-search-tasks-chip-approvals.png, img/documents-media-32-drive-web-2026-search-results-chips.png
- [ ] **DOC-093** A spinner shows while results refresh after a filter change. Evidence: img/documents-media-34-drive-web-dark-chip-last7days-loading.png
- [ ] **DOC-094** Advanced search offers Type, Owner, Location (with In trash and Starred), Date modified, Item name, Has the words, Shared with, Reset and Search. Evidence: img/documents-media-35-drive-web-advanced-search-panel.png
- [ ] **DOC-095** The search field shows an × to clear the query. Evidence: img/documents-media-30-drive-web-search-modified-chip-menu.png

### 8.13 Storage

- [ ] **DOC-096** A Storage page shows total used, a usage bar and a list of files sorted by size, largest first. Evidence: img/documents-media-36-drive-web-2026-storage-view.png
- [ ] **DOC-097** Storage offers Get more storage and Clean up space actions. Evidence: img/documents-media-36-drive-web-2026-storage-view.png

### 8.14 Details and activity

- [ ] **DOC-098** The details panel slides in from the right and narrows the list; it has the item name and ×. Evidence: img/documents-media-37-drive-web-dark-details-activity-panel.png
- [ ] **DOC-099** The panel has Details and Activity tabs. Evidence: img/documents-media-37-drive-web-dark-details-activity-panel.png
- [ ] **DOC-100** Activity lists events grouped by day, each with avatar, sentence, timestamp and chips for the files and folders involved. Evidence: img/documents-media-37-drive-web-dark-details-activity-panel.png
- [ ] **DOC-101** Sharing events show the person and the role given ("Can edit"). Evidence: img/documents-media-38-drive-web-2019-activity-panel.png
- [ ] **DOC-102** Activity chips show each folder and file with its type icon (folder, image, PDF). Evidence: img/documents-media-37-drive-web-dark-details-activity-panel.png

### 8.15 Versions

- [ ] **DOC-103** Manage versions opens a dialog listing Current version and older versions with file name, date and uploader. Evidence: img/documents-media-40-drive-web-manage-versions-dialog.png
- [ ] **DOC-104** The dialog explains retention (30 days / 100 versions unless Keep forever). Evidence: img/documents-media-40-drive-web-manage-versions-dialog.png
- [ ] **DOC-105** The Manage versions dialog has an UPLOAD NEW VERSION button. Evidence: img/documents-media-40-drive-web-manage-versions-dialog.png
- [ ] **DOC-106** Each version row has Download, Keep forever (checkbox) and Delete. Evidence: img/documents-media-41-drive-web-version-row-menu.png
- [ ] **DOC-107** Older version rows keep their original file names (for example "Version 1 Book.xlsx"). Evidence: img/documents-media-40-drive-web-manage-versions-dialog.png
- [ ] **DOC-108** Manage versions is reachable from the file menu (2019 path shown; in 2026 it sits under File information ›, which was not expanded). Evidence: img/documents-media-39-drive-web-2019-more-menu-manage-versions.png, img/documents-media-09-drive-web-2026-context-menu-organize-closeup.png

### 8.16 Approvals

- [ ] **DOC-109** An Approvals tab in the details panel shows "No approved versions" and a Make a request button when none exist. Evidence: img/documents-media-42-drive-web-approvals-panel-empty.png
- [ ] **DOC-110** The phone Activity tab has an Approvals chip. Evidence: img/documents-media-57-drive-ios-appstore-activity.png, img/documents-media-64-drive-android-home-activity-before-after.png

### 8.17 Preview

- [ ] **DOC-111** Opening an image, PDF or video shows an in-app viewer over a dimmed list, not a download. Evidence: img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-112** The viewer top bar shows file icon, name, an "Open ▾" split button and a "Share ▾" split button. Evidence: img/documents-media-43-drive-web-2025-pdf-viewer.png, img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-113** Previous/next circle buttons at the left and right edges step through the folder's files. Evidence: img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-114** PDF preview shows "Page n / N", zoom − % +, print and download. Evidence: img/documents-media-43-drive-web-2025-pdf-viewer.png
- [ ] **DOC-115** PDF preview shows a rail of numbered page thumbnails with the current page outlined. Evidence: img/documents-media-43-drive-web-2025-pdf-viewer.png
- [ ] **DOC-116** PDF preview has a Comment button and shows comment cards with author, time and text. Evidence: img/documents-media-43-drive-web-2025-pdf-viewer.png
- [ ] **DOC-117** Video preview has play/pause, 10-second back/forward, elapsed/total time, volume, captions, speed, settings and full screen. Evidence: img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-118** Hovering the video scrub bar shows a thumbnail and timestamp. Evidence: img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-119** A back arrow at the top left of the viewer returns to the file list. Evidence: img/documents-media-44-drive-web-video-player-preview.png
- [ ] **DOC-120** The modern PDF viewer puts the page counter and zoom in a top toolbar (the 2019–2024 floating bottom bar is history). Evidence: img/documents-media-43-drive-web-2025-pdf-viewer.png

### 8.18 Sharing

- [ ] **DOC-121** The Share dialog title names the item: Share "<name>". Evidence: img/documents-media-46-drive-web-2026-share-dialog.png
- [ ] **DOC-122** The dialog has an add-people field, a "People with access" list (Owner marked) and a "General access" section. Evidence: img/documents-media-46-drive-web-2026-share-dialog.png
- [ ] **DOC-123** General access offers Restricted (lock icon, "Only people with access can open with the link") and Anyone with the link (globe icon). Evidence: img/documents-media-46-drive-web-2026-share-dialog.png, img/documents-media-47-drive-web-2026-share-general-access-menu.png
- [ ] **DOC-124** When the link is open, a role dropdown offers Viewer, Commenter, Editor. Evidence: img/documents-media-47-drive-web-2026-share-general-access-menu.png
- [ ] **DOC-125** Each person has a role dropdown (Editor, Commenter, Viewer) except the owner. Evidence: img/documents-media-48-drive-web-2020-share-people-list.png
- [ ] **DOC-126** A Copy link button sits at the bottom left of the dialog. Evidence: img/documents-media-46-drive-web-2026-share-dialog.png
- [ ] **DOC-127** Done closes the dialog. Evidence: img/documents-media-46-drive-web-2026-share-dialog.png
- [ ] **DOC-128** The dialog has a settings gear for sharing restrictions and a help icon. Evidence: img/documents-media-46-drive-web-2026-share-dialog.png
- [ ] **DOC-129** Typing a person switches to an invite view with the invitee chip, a role dropdown (Viewer / Commenter / Editor), a Notify people checkbox (ticked) and a Message box. Evidence: img/documents-media-85-drive-web-2025-invite-role-menu-access-expiry.png
- [ ] **DOC-130** On work accounts a person can be given an access expiry, shown as a row "Access expires <date>, <time>" with edit (pencil) and remove (bin) icons; editing opens a date and time picker. Evidence: img/documents-media-85-drive-web-2025-invite-role-menu-access-expiry.png
- [ ] **DOC-131** The gear opens "Settings for '<item>'" with "Allow editors to change permissions and share" (and, for folders, "Limit access to '<folder>'"); each change saves at once with a toast ("Access updated"). Evidence: img/documents-media-83-drive-web-2026-folder-share-settings-limit-access.png
- [ ] **DOC-132** With Limit access on, the folder's Share dialog shows a banner "This folder has limited access. Learn more". Evidence: img/documents-media-84-drive-web-2026-share-limited-access-banner.png
- [ ] **DOC-133** Shared items show a people icon after the name in lists. Evidence: img/documents-media-29-drive-web-type-chip-applied.png

### 8.19 Keyboard, settings, offline

- [ ] **DOC-134** Ctrl+/ opens a searchable keyboard shortcuts dialog with key caps and a link to the full list. Evidence: img/documents-media-51-drive-web-dark-keyboard-shortcuts.png
- [ ] **DOC-135** The gear menu has Settings and Keyboard shortcuts. Evidence: img/documents-media-52-drive-web-dark-settings-menu.png
- [ ] **DOC-136** Settings has a "Convert uploads" option, Offline option and Density option. Evidence: img/documents-media-53-drive-web-2019-settings-convert-uploads.png
- [ ] **DOC-137** The whole web app works in dark mode with the same layout. Evidence: img/documents-media-06-drive-web-dark-home.png, img/documents-media-26-drive-web-dark-bin-view.png

### 8.20 Phone app

- [ ] **DOC-138** The phone app has a bottom bar Home, Starred, Shared, Files with the active tab in a pill. Evidence: img/documents-media-62-drive-android-files-list-fab-bottom-bar.png, img/documents-media-58-drive-ios-empty-folder-and-new-sheet.png
- [ ] **DOC-139** A round + FAB and a smaller scan button float above the bottom bar. Evidence: img/documents-media-54-drive-ios-appstore-home-list.png, img/documents-media-62-drive-android-files-list-fab-bottom-bar.png
- [ ] **DOC-140** Tapping + on iPhone opens a bottom sheet: Upload file, Scan document, Take photo, Create folder, Docs, Sheets, Slides. Evidence: img/documents-media-55-drive-ios-appstore-new-sheet.png
- [ ] **DOC-141** Tapping + on Android opens a FAB menu (Folder, Upload, Scan, Docs, Sheets, Slides) with × to close. Evidence: img/documents-media-63-drive-android-fab-menu-open.png
- [ ] **DOC-142** Phone list rows show icon, name and one secondary line (reason or modified date) with a ⋯ menu. Evidence: img/documents-media-54-drive-ios-appstore-home-list.png
- [ ] **DOC-143** Phone lists have a sort row ("Name ↑") and a list/grid toggle. Evidence: img/documents-media-62-drive-android-files-list-fab-bottom-bar.png
- [ ] **DOC-144** Phone search shows chips (Type, People, date) with a Clear option, and "Most relevant" sort. Evidence: img/documents-media-56-drive-ios-appstore-search-chips.png
- [ ] **DOC-145** Phone Home has Suggested and Activity tabs; Activity has chips All, Access requests, Approvals, Recent and inline Manage access buttons. Evidence: img/documents-media-57-drive-ios-appstore-activity.png
- [ ] **DOC-146** A phone empty folder shows "This folder is empty" and "Tap the + button to upload a file or create something new". Evidence: img/documents-media-58-drive-ios-empty-folder-and-new-sheet.png
- [ ] **DOC-147** Creating a folder on the phone shows a "Folder created" snackbar. Evidence: img/documents-media-58-drive-ios-empty-folder-and-new-sheet.png
- [ ] **DOC-148** Tapping ⋯ on a phone row opens an action sheet: Share, Manage access, Add to starred, Make available offline, Download, Copy link, Send a copy, Open in, Rename, Move, Make a copy, Details & activity, Add shortcut, Remove. Evidence: img/documents-media-59-drive-ios-file-action-sheet.png
- [ ] **DOC-149** The action sheet opens at half height and drags up to full height. Evidence: img/documents-media-59-drive-ios-file-action-sheet.png
- [ ] **DOC-150** Scan asks for camera permission the first time, then shows a viewfinder with a hint and shutter. Evidence: img/documents-media-60-drive-ios-scan-camera-and-save.png
- [ ] **DOC-151** The scanner opened from Drive on Android has Manual / Auto capture, a gallery import button and a framing hint. Evidence: img/documents-media-65-drive-android-scanner-manual-auto.png
- [ ] **DOC-152** After scanning, an "Upload to Drive" screen shows the page preview, a default name with date and time, Location, and Upload. Evidence: img/documents-media-60-drive-ios-scan-camera-and-save.png
- [ ] **DOC-153** Phone video plays full screen with 10-second back/forward, play/pause, time and scrub bar. Evidence: img/documents-media-61-drive-ios-video-player.png
- [ ] **DOC-154** The phone app supports dark mode. Evidence: img/documents-media-66-drive-android-home-suggested-dark.png

### 8.21 Client sharing and approvals (Leader: Houzz Pro)

- [ ] **DOC-155** Each project has a Files & Photos area reachable from the project menu (Management group). Evidence: img/documents-media-67-houzz-project-overview-tiles.png, img/documents-media-81-houzz-project-nav-google-drive-import.png
- [ ] **DOC-156** The project overview has a Files & Photos tile with an "Upload Files ▾" drop area and recent folders. Evidence: img/documents-media-67-houzz-project-overview-tiles.png, img/documents-media-80-houzz-project-panel-upload-files-dashboards.png
- [ ] **DOC-157** Files & Photos lists files by source with tabs All / Houzz Files / Google Drive. Evidence: img/documents-media-105-houzz-2025-client-files-photos.png, img/documents-media-81-houzz-project-nav-google-drive-import.png
- [ ] **DOC-158** The project panel shows the Client Dashboard sharing state as a pill ("Not Shared"). Evidence: img/documents-media-80-houzz-project-panel-upload-files-dashboards.png
- [ ] **DOC-159** The pro can preview the client dashboard exactly as the client sees it ("Preview Client Dashboard", "Back to Project"). Evidence: img/documents-media-68-houzz-client-dashboard-files.png
- [ ] **DOC-160** The client's Files tab has Search, Uploaded date, File Type and Attached To filters and Show Starred Only. Evidence: img/documents-media-68-houzz-client-dashboard-files.png, img/documents-media-105-houzz-2025-client-files-photos.png
- [ ] **DOC-161** Client Files columns Title, Uploaded, File Type, File Size are sortable. Evidence: img/documents-media-68-houzz-client-dashboard-files.png
- [ ] **DOC-162** The dashboard can be shared by email (To, CC, Subject required, editable message, "Send a copy to my email", Send). Evidence: img/documents-media-68-houzz-client-dashboard-files.png, img/documents-media-70-houzz-client-dashboard-email-share.png
- [ ] **DOC-163** The dashboard can be shared by link: a "Link sharing on" toggle, the URL and Copy link. Evidence: img/documents-media-69-houzz-client-dashboard-home-link-share.png
- [ ] **DOC-164** The client email has the firm's branding, the message and a "View Dashboard" button. Evidence: img/documents-media-71-houzz-client-email-view-dashboard.png
- [ ] **DOC-165** The client dashboard Home lists open documents with an Approve button. Evidence: img/documents-media-69-houzz-client-dashboard-home-link-share.png
- [ ] **DOC-166** The client dashboard shows selection boards as cards with item count, total and progress bar. Evidence: img/documents-media-69-houzz-client-dashboard-home-link-share.png
- [ ] **DOC-167** The dashboard has a Send Message button so the client can reply in context. Evidence: img/documents-media-69-houzz-client-dashboard-home-link-share.png
- [ ] **DOC-168** Mood boards page offers Create from Scratch and templates, and lists boards with last-modified text. Evidence: img/documents-media-72-houzz-mood-boards-list.png
- [ ] **DOC-169** An empty mood board shows "Start your Mood Board" with Add a Product, Add a Swatch, Add a Floor Plan, Add an Image. Evidence: img/documents-media-73-houzz-mood-board-empty.png
- [ ] **DOC-170** Mood board items have a menu: Duplicate, Flip, Info, Crop, Edit Background, Skew, Front, Back, Delete. Evidence: img/documents-media-74-houzz-mood-board-item-menu.png
- [ ] **DOC-171** Mood boards have Print/PDF and Share in the header and autosave ("Last Saved today at 10:40 AM"). Evidence: img/documents-media-73-houzz-mood-board-empty.png
- [ ] **DOC-172** The phone app home has a one-tap "Take a Photo" in Create New. Evidence: img/documents-media-75-houzz-ios-appstore-create-new.png

### 8.22 Drawings and revisions (Leader: Procore)

- [ ] **DOC-173** A drawing has an info page with a Versions table: Revision, Drawing Set, Drawing Date, Received Date, Status. Evidence: img/documents-media-79-procore-drawing-info-revisions.png
- [ ] **DOC-174** The drawing title includes the current revision ("Revision #1a"). Evidence: img/documents-media-79-procore-drawing-info-revisions.png
- [ ] **DOC-175** The info page has tabs including Download Log and Change History with counts. Evidence: img/documents-media-79-procore-drawing-info-revisions.png
- [ ] **DOC-176** The drawing viewer has drawing and revision dropdowns and Download, Markup, Filter, Info, Search, Activity. Evidence: img/documents-media-76-procore-drawing-viewer-toolbar.png
- [ ] **DOC-177** The classic drawing viewer has zoom + / − buttons at the lower left. Evidence: img/documents-media-76-procore-drawing-viewer-toolbar.png
- [ ] **DOC-178** Markup offers pen, shapes, arrow, text, distance and a 12-colour palette. Evidence: img/documents-media-78-procore-markup-toolbar.png
- [ ] **DOC-179** Two revisions can be compared as an overlay with a legend "Added in this revision" / "Removed in this revision". Evidence: img/documents-media-77-procore-compare-revisions-legend.png


### 8.23 Approvals flow (added after review)

- [ ] **DOC-180** The Request approval dialog has Add approvers (chips, "Everyone will need to approve the request"), Message (optional) and an Add due date button. Evidence: img/documents-media-86-drive-web-2026-request-approval-dialog.png
- [ ] **DOC-181** It has three checkboxes: Allow approvers to edit this file, Lock file before sending approval request, Require all approvers to review the same content (ticked by default). Evidence: img/documents-media-86-drive-web-2026-request-approval-dialog.png, img/documents-media-87-drive-web-2026-approval-alignment-checkbox.png
- [ ] **DOC-182** The info strip changes with the last checkbox: ticked shows the reset-and-lock warning; unticked shows "Approvals are not reset by edits to the file". Evidence: img/documents-media-87-drive-web-2026-approval-alignment-checkbox.png
- [ ] **DOC-183** Send request stays disabled until an approver is added. Evidence: img/documents-media-87-drive-web-2026-approval-alignment-checkbox.png, img/documents-media-86-drive-web-2026-request-approval-dialog.png
- [ ] **DOC-184** If an approver lacks access, a prompt offers Share with people (role, default Commenter) or Don't give access before sending. Evidence: img/documents-media-88-drive-web-2026-approval-approver-needs-access.png
- [ ] **DOC-185** The approver gets an email "New approval request" with the requester, the quoted message and a file chip. Evidence: img/documents-media-89-drive-web-2026-approval-request-email.png
- [ ] **DOC-186** Opening the file shows a banner "Pending approval. View details" with Reject and Approve buttons. Evidence: img/documents-media-90-drive-web-2026-approval-pending-banner.png
- [ ] **DOC-187** The Approvals sidebar shows "Pending your approval" with Approve and Reject. Evidence: img/documents-media-91-drive-web-2026-approvals-sidebar-view-changes.png
- [ ] **DOC-188** A View changes dropdown offers Since approval started, Since you last viewed, Since you last approved, with a View button. Evidence: img/documents-media-91-drive-web-2026-approvals-sidebar-view-changes.png
- [ ] **DOC-189** Approve opens "Approve request?" with an Optional message and Cancel / Approve. Evidence: img/documents-media-92-drive-web-2026-approve-request-dialog.png
- [ ] **DOC-190** The sidebar has Approval activity with a "Leave a comment…" box and the request history. Evidence: img/documents-media-91-drive-web-2026-approvals-sidebar-view-changes.png, img/documents-media-92-drive-web-2026-approve-request-dialog.png

### 8.24 eSignature (added after review)

- [ ] **DOC-191** An eSignature panel offers fillable fields Signature, Initials, Name, Text field and the auto-filled field Date signed, for a chosen signer. Evidence: img/documents-media-93-drive-web-2024-esignature-fields-panel.png
- [ ] **DOC-192** Fields are placed on the page with resize handles; clicking one shows "ASSIGNED TO Signer 1" and "Edit eSignature fields". Evidence: img/documents-media-94-drive-web-2024-esignature-field-assigned.png
- [ ] **DOC-193** The Request eSignature dialog has Document Name, one row per signer with Add signer, Message and Audit trail language. Evidence: img/documents-media-95-drive-web-2024-esignature-request-dialog.png
- [ ] **DOC-194** The dialog states that a copy of the PDF will be created and shared with signers. Evidence: img/documents-media-95-drive-web-2024-esignature-request-dialog.png
- [ ] **DOC-195** Signers get an email "New eSignature request" with an Open button. Evidence: img/documents-media-96-drive-web-2024-esignature-request-email.png
- [ ] **DOC-196** The signer sees a "Signature pending" banner with Mark complete, Reject and View details. Evidence: img/documents-media-97-drive-web-2024-esignature-signer-pending-banner.png
- [ ] **DOC-197** Signing asks the signer to adopt a signature: full name, initials, previews, consent text, Adopt and sign. Evidence: img/documents-media-98-drive-web-2024-esignature-adopt-signature.png

### 8.25 Sharing, current behaviour (added after review)

- [ ] **DOC-198** The role dropdown in the invite view lists Viewer, Commenter, Editor with a check on the current role. Evidence: img/documents-media-85-drive-web-2025-invite-role-menu-access-expiry.png
- [ ] **DOC-199** The expiry time can be set to the hour from a time list. Evidence: img/documents-media-85-drive-web-2025-invite-role-menu-access-expiry.png
- [ ] **DOC-200** "Limit access to '<folder>'" explains who keeps access ("Only the owner and people added directly to this folder can open it…"). Evidence: img/documents-media-83-drive-web-2026-folder-share-settings-limit-access.png
- [ ] **DOC-201** Folder settings open as a page inside the Share dialog with a back arrow. Evidence: img/documents-media-83-drive-web-2026-folder-share-settings-limit-access.png

### 8.26 Client dashboard and client approvals (Leader: Houzz Pro, added after review)

- [ ] **DOC-202** "Customize Client Dashboard" has one on/off toggle per feature (including Files & Photos, Selection Boards, Mood Boards, Contracts, Financials) and Save. Evidence: img/documents-media-99-houzz-2026-customize-client-dashboard.png
- [ ] **DOC-203** "Share Client Dashboard" has recipient chips, a prefilled subject and message, Copy Link and Send. Evidence: img/documents-media-100-houzz-2026-share-client-dashboard-dialog.png
- [ ] **DOC-204** Sharing a feature uses a "Who has access" modal with "Publish to Client Dashboard – Published ▾" and "Subcontractor Access ›". Evidence: img/documents-media-101-houzz-2026-share-who-has-access-published.png
- [ ] **DOC-205** The client's invitation email has a "Go To Project Dashboard" button. Evidence: img/documents-media-107-houzz-2025-client-invite-email.png
- [ ] **DOC-206** The client's Home shows action banners ("You have a new estimate … to review – Review Estimate", "payment due soon – Go to Payment"). Evidence: img/documents-media-103-houzz-2025-client-home-review-estimate.png
- [ ] **DOC-207** The client's Financials list shows an Approve button on estimates and a Pay button on invoices. Evidence: img/documents-media-104-houzz-2025-client-financials-approve-pay.png
- [ ] **DOC-208** The client's Files & Photos shows folders as tiles with a ⋯ menu that offers Open. Evidence: img/documents-media-105-houzz-2025-client-files-photos.png
- [ ] **DOC-209** Each selection item shows Decline and Approve buttons to the client. Evidence: img/documents-media-102-houzz-2026-client-selection-approve-decline-comments.png, img/documents-media-106-houzz-2025-client-selection-mood-board-approved.png
- [ ] **DOC-210** After a decision the item shows a status strip such as "Approved". Evidence: img/documents-media-106-houzz-2025-client-selection-mood-board-approved.png, img/documents-media-102-houzz-2026-client-selection-approve-decline-comments.png
- [ ] **DOC-211** The client can open a Comments popover on an item, read comments with author and time, and add one. Evidence: img/documents-media-102-houzz-2026-client-selection-approve-decline-comments.png
- [ ] **DOC-212** The client can switch boards with a dropdown and Export as PDF. Evidence: img/documents-media-106-houzz-2025-client-selection-mood-board-approved.png, img/documents-media-102-houzz-2026-client-selection-approve-decline-comments.png

### 8.27 Drawing intake, documents and photos (Leader: Procore, added after review)

- [ ] **DOC-213** Uploading drawings requires a Drawing Set chosen from a "Select or Create set" box that offers Create Set "<name>" when nothing matches. Evidence: img/documents-media-108-procore-upload-drawing-set-create.png
- [ ] **DOC-214** Advanced Options let the uploader set a Default Revision, where the revision sits in the drawing number, and Get From Filename. Evidence: img/documents-media-109-procore-upload-advanced-options-revision.png
- [ ] **DOC-215** Processed uploads appear in an "Items to review" panel; the image shows download and delete icons and an unlabelled grey pill (help text calls it Review). Evidence: img/documents-media-112-procore-items-to-review-panel.png
- [ ] **DOC-216** The confirm page lists sheets with "N of M confirmed" and a Confirm All button. Evidence: img/documents-media-111-procore-review-confirm-list-viewed.png
- [ ] **DOC-217** Opened sheets are marked "Viewed"; a sheet with an error shows a red dot. Evidence: img/documents-media-111-procore-review-confirm-list-viewed.png
- [ ] **DOC-218** Each sheet shows its title-block thumbnail beside OCR-filled Drawing No., Discipline and Drawing Title for checking. Evidence: img/documents-media-110-procore-review-confirm-ocr-fields.png
- [ ] **DOC-219** The new revision appears in a Version Information table under earlier revisions (Revision No., Drawing Date, Received Date, Drawing Set), with Delete and Confirm. Evidence: img/documents-media-110-procore-review-confirm-ocr-fields.png
- [ ] **DOC-220** Large projects can split drawings into numbered drawing areas. Evidence: img/documents-media-113-procore-drawing-areas.png
- [ ] **DOC-221** Item pins (RFI, punch list) appear as labelled markers on the sheet. Evidence: img/documents-media-114-procore-sheet-with-item-pins.png
- [ ] **DOC-222** The drawing info page shows General information and a Versions table (Revision, Drawing Set, Drawing Date, Received Date, Status); the action buttons (Download, Download with Markup, Email, Add Sketch, Open in Viewer / Markup, Delete Revision) are from the video, not visible in this crop. Evidence: img/documents-media-79-procore-drawing-info-revisions.png
- [ ] **DOC-223** A checked-out document is checked in with a new version file, a comment, and shows when the checkout expires. Evidence: img/documents-media-115-procore-documents-check-in-dialog.png
- [ ] **DOC-224** A folder can be made private from its Permissions section. Evidence: img/documents-media-116-procore-documents-folder-make-private.png
- [ ] **DOC-225** Photo comments support @mentions. Evidence: img/documents-media-117-procore-photo-comments-mentions.png

---

## 9. Unevidenced (needs a signed-in check)

These are documented in help text (source in brackets) or known from use, but no screenshot in this research shows them. Do not treat them as audited items until someone captures them.

**Google Drive**
- **U-01** Drag-over feedback during desktop upload: target folder highlight and a drop banner (product behaviour, wording unverified). Dragging rows onto a folder to move them, and that the same move toast appears after a drag.
- **U-02** Same-name upload choice "Keep both files" vs replace (S1).
- **U-03** Details tab contents: Who has access, Manage access, Type, Size, Storage used, Location, Owner, Modified, Opened, Created, Description (rich text) (S2, S4, S8).
- **U-04** Approvals after completion: lock on full approval, File > Unlock, unlocking during review resets approvals, "View approved versions" in version history (S9). Rejecting with a note.
- **U-05** Restore from Trash via right-click > Restore (S7). That Restore returns the item to its original folder is **not** stated on the cited page. Move-to-trash toast with Undo. The 2026 bin selection bar (Restore / Delete forever icons).
- **U-06** Trash empty-state wording; search no-results wording; video "still processing" message.
- **U-07** Transfer ownership; Remove access; External badge; request-access flow; folder inheritance rule (cannot give less access to a file than its folder) (S8, S43).
- **U-08** Drive for desktop, offline toggles and offline badge (S10).
- **U-09** Android scanner editing: Crop & Rotate, Filter, Clean, Add page, Retake, Delete, Done, PDF/JPG, Location, Save; "Drive scan" widget (Android only); multi-page capture (S11, S17).
- **U-10** Android "Transfer files only over Wi-Fi" setting (S1).
- **U-11** Phone multi-select by long-press, pull to refresh, upload progress on phone.
- **U-12** Android tablet navigation rail layout.
- **U-18** Drive Settings: Appearance (Light / Dark / Device default), start page choice, Density values Comfortable / Cozy / Compact (third-party report only, 9to5Google 2024).
- **U-19** Make a copy names the copy "Copy of <name>"; selecting another item while the details panel is open switches the panel to it; **a new version keeps the same link** (third-party claim, not on S4).
- **U-20** Keyboard: "/" focuses search; Esc closes the viewer, + / − zoom, Space plays or pauses; Ctrl/Cmd-click and Shift-click selection; on a Mac the create prefix is Control+C (S5). These are confirmed in Google's help text but not visible in a screenshot.
- **U-21** Clicking a column header a second time reverses the sort; the row kebab opens the same menu as right-click; Copy link does not change access (S3, S8).
- **U-22** Sharing settings checkboxes for files: "People who can download, copy, print, and access" with Editors / Commenters / Viewers (S43). Expiry only on work/school accounts, folders Viewer-only, date within one year (S8, S43).
- **U-23** The 2026 Move dialog (expected to match the Add shortcut dialog's Suggested / Starred / All locations tabs).
- **U-24** eSignature: cancelling a pending request; the original PDF stays editable (S42).
- **U-25** Search: Gemini "AI Overview" answers for natural-language questions; operators creator:, sharedwith:, followup:, is:unorganized, pendingowner: (S3).
- **U-26** Spam folder: items auto-deleted after 30 days; "Not spam" action (https://support.google.com/drive/answer/13305033).

**Houzz Pro**
- **U-13** The pro-side Files & Photos page: Upload Files menu (From Local Files / From Company Files / From Google Drive), Create Folder, Trash Folder, the Manage Permissions modal (Published / Not Published, Subcontractor Access), Client/Team comment tabs with @mentions, red comment dot, HEIC note (S30).
- **U-14** Client dashboard link expiry one year after first share; Unshare; client not notified on revoke (S31).
- **U-15** Selection board approval modes Single / Multiple Selection, notifications to the pro, Convert to estimate/invoice/PO (S33).
- **U-16** Mobile capture: Photo / Video / Walkthrough modes, 2-minute limit, dual-camera walkthrough, voice notes converted to text, markup tools (arrows, rulers with measurements, drawing, stickers, text) (S33).
- **U-27** Whether clients can add comments to **files** or **mood boards** (S32 says clients see file comments; neither page says clients can add them). Client commenting on selection items is evidenced (DOC-211).

**Procore**
- **U-17** Classic viewer arrow keys (Left/Right drawings, Up/Down revisions); pan by dragging; Personal vs Published layers; Compare Set PDF by email; reorder revisions by drag; version kebab "Compare to this version" (S38).
- **U-28** "Help Procore Auto-Label Your Upload" step for uploads of 8+ sheets; Discipline taken from the sheet-number prefix; duplicate-revision warning; rotate before confirming (S50).
- **U-29** Markups carry forward to new revisions, except sketches (S50).
- **U-30** New Drawings Viewer (Beta): Compare with Overlay (blue / red / black) and Side-by-side (Link Zoom, Show Semantics); Hyperlinks layer with an eye toggle; Connected Items tab with "+ Pin"; My Markups with private and public layers (S50).
- **U-31** Automatic sheet links on detail, section and elevation callouts (turquoise box on vector, circle on raster) (S50).
- **U-32** Documents tool: download a previous version; recycle bin; per-user permissions (S51).
- **U-33** Photos tool: albums, cover photo, private photos and albums, description / location / trade, star, move, bulk edit, export as PDF, map view, recycle bin (S51).

## 10. India / construction-firm notes (context, not leader behaviour)

These notes describe how Indian interior and architecture firms work, so the reader can see where the leaders' behaviour fits or falls short. They are observations, not requirements.

- **Drawing revisions R0, R1, R2.** Firms label revisions R0 (first issue), R1, R2… and often add a purpose ("R2 – GFC", "R1 – For client approval"). Procore's Versions table (Revision, Drawing Set, Drawing Date, Received Date, Status) and its alphanumeric revisions are the closest leader pattern; Drive's "Version 2" counter has no label of the firm's choosing.
- **Client approval over WhatsApp.** Clients often do not open email; WhatsApp is the main channel. Houzz's "Share as Link" with "Link sharing on" + Copy link is the closest leader pattern; neither leader offers a WhatsApp share action.
- **Large site videos on poor networks.** Site supervisors upload walkthrough videos over 4G with drops. Drive's upload panel shows per-file progress, time left, cancel and a cancelled state; Houzz caps phone video at 2 minutes (S33); Drive Android has a "Wi-Fi only" transfer setting (S1).
- **Phone-first users.** Many site users only use the phone; Drive puts scan on the main screen and Houzz puts "Take a Photo" in Create New.
- **Names and dates.** Hindi and other Indian-language file names are common; Indian users read dates as DD MMM YYYY rather than the US "Aug 3, 2020".
- **Storage cost.** Firms pay for storage per GB in INR; Drive's Storage view (largest files first) is the leader pattern for finding big videos.
- **GST invoices and agreements.** Houzz puts sent estimates, invoices and contracts on the client dashboard automatically (S31, section 4.3); Indian firms send GST tax invoices and signed agreements the same way.

### 10.1 ArchCRM build decisions (proposals for the owner; not research)

These are suggestions drawn from the notes above. They are not leader behaviour and need the owner's decision before anyone builds them.

- Let the revision label be free text that accepts "R0", "R1 – GFC", and show it wherever a drawing is listed.
- Offer "Share on WhatsApp" next to Copy link for client links; the linked page should work in a phone browser without sign-in and offer Approve / Request changes with a comment.
- Make uploads resumable after a network drop and continue in the background on the phone; allow site videos longer than 2 minutes.
- Sort and search Indian-language file names correctly; show dates as DD MMM YYYY.
- Show sizes in MB / GB and a largest-first storage view.

## 11. Open questions

- The Drive Details tab, the 2026 Move dialog, the bin selection bar and several phone gestures were not captured; a signed-in session is needed (section 9).
- Houzz help-centre pages refused the headless browser. The client side is now captured from Houzz's own 2025 and 2026 videos, but the pro-side Files & Photos page and its Manage Permissions modal are still text only.
- Procore's New Drawings Viewer (Beta) has no public screenshots in the sources found; its compare, hyperlinks, pins and layers are text only.
- Which version model to follow for drawings: Drive keeps one file with hidden versions; Procore keeps every revision visible in a table with set and dates. This is a product decision for the owner.
- Whether clients should be able to comment on files: Houzz's client help page does not say; clients can comment on selection items (DOC-211).
- Drive's colour values for dark mode are estimates from video frames.
