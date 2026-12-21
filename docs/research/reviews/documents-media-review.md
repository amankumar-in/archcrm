# Independent review: documents-media.md

**Reviewed:** 20 December 2026. **File:** `docs/research/documents-media.md` (812 lines, 179 checklist items, 82 screenshots). **Leaders:** Google Drive (main), Houzz Pro, Procore Drawings.

**Method.** I opened all 82 cited screenshots and judged each checklist item against what its cited image actually shows. A helper agent and I checked claims against vendor help centres and release notes; I fetched the two most important contradictions myself. Nothing was signed in to or submitted, and no repo file other than this report was changed.

## Verdict: usable with corrections

The Drive part is thorough, and most of it is backed by real screens; about three quarters of the items are fully supported. But some sharing and permission content describes the 2019 UI as if it were current, Approvals editions are wrong, one scanner screenshot may be from a different Google app, and the Houzz and Procore parts are thin on exactly what an architecture firm needs: client approval of files, drawing upload, revisions and markups carried forward. None of that is a reason to discard the file. Fix the items below before anyone builds from it.

## Counts per mark (179 items)

| Mark | Count |
|---|---|
| Supported | 138 |
| Partly supported (image shows the control; the behaviour comes from text, or the label differs) | 38 |
| Not supported (the cited image does not show it) | 1 |
| Wrong (outdated or contradicted) | 2 |

A further 20 Supported items rest **only** on 2019–2022 screens (CustomGuide or older Workspace posts). They are correct for that era, but a builder should not copy their visual design: DOC-045, 048, 062, 065, 071, 072, 079, 090, 092 (the chip is "Tasks" in the image, "To do" in 2026), 094, 101, 103, 104, 105, 106, 107, 109 (2021 panel), 125 (2020 dialog), 136, 120.

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| DOC-005 | Partly | Breadcrumb ▾ is visible (img 08), but the menu it opens is not shown. |
| DOC-008 | Partly | Img 42 only shows a `/drive/folders/` URL. The search, quota and trash URLs come from text. |
| DOC-009 | Partly | "Welcome to Drive" is shown, but img 05 is a 2024 test build whose rail (Home, Activity, Workspaces) never shipped. "Default landing page" comes from text. |
| DOC-017 | **Not supported** | Cited img 02 has no folders. Imgs 08, 17 and 26 do show "—" for folders, so fix the citation. |
| DOC-018 | Partly | The arrow-in-circle shows in imgs 10, 17, 26 and 37. Reversing on a second click is text only. |
| DOC-021 | Partly | The kebab is visible. "Same menu as right-click" is text only. |
| DOC-024 | Partly | Img 02 shows only today's times. The year-display rule is not evidenced. |
| DOC-025 | Partly | Img 03 has Suggested and Folders sections but no "Files" section. |
| DOC-030 | Partly | Only the "Share" tooltip is shown. |
| DOC-033 | Partly | The × is visible. That clicking it brings the chips back is not shown. |
| DOC-034 | Partly | The location bar appears only in the 2019 img 11. The file says 2026 frames show it, but img 08 (2026, one item selected) has none. It may be gone. |
| DOC-035 | Partly | Only "1 selected" is shown. Ctrl- and Shift-click are not in the visible part of the shortcut dialog. |
| DOC-042 | Partly | The row is selected while the menu is open, but the order of events isn't shown. |
| DOC-044 | Partly | The image is the 2019 menu ("Folder"). The 2026 labels "New folder", Vids and Forms have no evidence. |
| DOC-050 | Partly | The menu items are visible. OS picker and "keeps folder structure" are text only. |
| DOC-051 | Partly | Only the "Drop files here" empty state is shown, not a drop. |
| DOC-056 | Partly | The chevron is visible, but no collapsed panel is shown. |
| DOC-063 | Partly | The evidence is the **Add shortcut** dialog, not the 2026 Move dialog, which was never captured. |
| DOC-064 | Partly | Same: the disabled button is shown on Add shortcut, not Move. |
| DOC-067 | Partly | The Undo button is visible. Its result isn't shown. |
| DOC-068 | Partly | Img 22 shows a move toast. Nothing in it shows the move was a drag. |
| DOC-077 | Partly | The chip is visible. That it is clickable is text only. |
| DOC-078 | Partly | Only the 2019 header icons (img 27) are shown. The 2026 bin selection bar was not captured. |
| DOC-081 | Partly | "/" is not in the visible rows of the shortcut dialog (img 51). It is confirmed in the help text. |
| DOC-105 | Partly | The button is visible. The upload behaviour comes from the help text. |
| DOC-108 | Partly | The cited path is 2019 (More > Manage versions). The 2026 File information › submenu was never expanded. |
| DOC-110 | Partly | The Approvals chip exists on the phone. No approval item is shown in it. |
| DOC-112 | Partly | Both viewers show **"Open"** (a split button), not "Open with". |
| DOC-115 | Partly | The thumbnail rail is visible. Click-to-jump is not shown. |
| DOC-119 | Partly | Esc, +/− and Space are not in the visible shortcut rows. They are confirmed in the help text. |
| DOC-120 | Partly | Only the 2019 floating page bar is shown. The Dec 2025 modern viewer replaced it with a top toolbar (img 43). Treat this as outdated. |
| DOC-126 | Partly | The button is visible. "Without changing access" is text only. |
| DOC-129 | Partly | Only the 2019 "Share with others" view (img 82) is shown, with an eye-icon role control. The caption names role menu labels that are not visible in the image. The 2026 invite view was not captured. |
| **DOC-130** | **Wrong** | It presents the 2019 "Access expires: 7 days / 30 days / Custom date" control and the yellow "Save changes" bar as current. Today expiry is set from a person's role menu, with a date **within one year**, on work/school accounts only, and on folders for Viewers only. (support.google.com/drive/answer/7166529) |
| **DOC-131** | **Wrong** | The labels are the 2019 ones. Current gear options: **"Allow editors to change permissions and share"** and **"People who can download, copy, print, and access"**, with Editors / Commenters / Viewers checkboxes (answer/7166529). Section 3.16 gives a third, also wrong, set of labels. |
| DOC-132 | Partly | The toast is 2019. In the current dialog, general access changes inside the Share dialog. A toast was not seen in a 2026 screen. |
| DOC-151 | Partly | The footer of img 65 reads "Files by Google will have access only to the images you scan". This may be the Files by Google or system scanner, not Drive's own. Manual/Auto capture is confirmed in the Drive help text (answer/3145835). |
| DOC-157 | Partly | Img 81 is a premium upsell with Houzz Files / Google Drive tabs in an illustration. The Upload Files menu (Local / Company / Google Drive) is text only. |
| DOC-158 | Partly | Only the "Not Shared" state is shown. |
| DOC-160 | Partly | The filters are visible. "Only shared files" is text only. |
| DOC-177 | Partly | The zoom buttons are visible. Pan by dragging is text only. |

### Screenshot and caption problems
- **img 05 and img 44**: the rail shows Home / Activity / Workspaces, a 2024 Workspace experiment. These are not the shipped 2026 layout. Mark them as such, and don't use them for navigation.
- **img 43**: the caption says "Open with ▾", but the image shows "Open". It is attributed to the Dec 2025 modern-viewer post (S16), and that post does not mention Comment or Request eSignature, so the image probably comes from a different Workspace post. Re-attribute it.
- **img 65**: the scanner pictured may be Files by Google (see DOC-151).
- **img 82**: the caption lists role menu labels that are not visible in the image.
- **img 67–74 (Houzz, Dec 2023)**: the project nav is older (Selections, Proposals, Time & Expenses) than the 2026 nav in img 81 (Contracts, Estimates, Selection Boards, Tasks & Punchlist, Change Orders, Budget). Section 4.1 correctly gives the 2026 menu, but the captions don't flag that the screens show the older nav.
- **img 76**: this is the classic Procore viewer. Procore now has a "New Drawings Viewer (Open Beta)" (see gaps).
- **img 79**: Section 5.1 lists right-column buttons (Download with Markup, Email, Add Sketch, Delete Revision…) and a version kebab with "Compare to this version". Neither appears in the image.

## Verified-claims sample (46 claims)

C = confirmed, P = partly confirmed, X = contradicted, N = not found on the page.

| # | Claim in the file | Result | URL |
|---|---|---|---|
| 1 | Same-name upload becomes a new version; "Keep both files" option | C | https://support.google.com/drive/answer/2424368 |
| 2 | "Convert uploads to Google Docs editor format" setting | C | same |
| 3 | Folder colour only for your own view | C | https://support.google.com/drive/answer/2375091 |
| 4 | Search chips Type, People, Modified | C | https://support.google.com/drive/answer/2375114 |
| 5 | Location / Title only / To do chips are documented on S3 | N (only on Workspace blog and in screenshots) | same |
| 6 | Operators owner:, type:, before:/after:, is:starred, title: | C (the page also lists creator:, sharedwith:, followup:, is:unorganized, pendingowner:) | same |
| 7 | Old versions deleted after 30 days / 100 newer versions unless Keep forever | C | https://support.google.com/drive/answer/2409045 |
| 8 | New version keeps the same owner | C | same |
| 9 | New version keeps the same link | N | same |
| 10 | Ctrl+/ shortcut list | C | https://support.google.com/drive/answer/2563044 |
| 11 | F2 rename | C | same |
| 12 | Ctrl+Alt+A share, Ctrl+Alt+M move, Ctrl+Alt+S star | C | same |
| 13 | / focuses search | C | same |
| 14 | Ctrl+Alt+P preview | C | same |
| 15 | Alt+V then D/A/E for the details/activity/approvals panes | C | same |
| 16 | Alt+T then Q density | C | same |
| 17 | Alt+C then F/U/I create | P (the Mac key is Control+C, not ⌥) | same |
| 18 | Shift+F10 / Alt+A opens the actions menu | C | same |
| 19 | Trash deleted after 30 days, and still counts toward storage | C | https://support.google.com/drive/answer/2375102 |
| 20 | Non-owner sees "Remove" | C | same |
| 21 | Restore returns the item to its original folder (S7, U-05) | N (the page only says right-click > Restore) | https://support.google.com/drive/answer/1716222 |
| 22 | Roles Viewer / Commenter / Editor; "Notify people" | C | https://support.google.com/drive/answer/7166529 |
| 23 | 600-address limit | C | same |
| 24 | Expiration on work accounts | P (also within 1 year; folders Viewer only) | same |
| 25 | Gear labels (section 3.16, DOC-131) | X (see above) | same |
| 26 | Approvals: Enterprise and Education Plus only | **X**. The admin page lists Business Standard/Plus, Enterprise Standard/Plus, Education Plus, Essentials, Enterprise Essentials (Plus). The user help page is stale. | https://knowledge.workspace.google.com/admin/drive/manage-approvals |
| 27 | Approvals: lock, due date, "Require all approvers to review the same content" | C (June 2026 also added "alignment approvals") | https://support.google.com/drive/answer/9387535 |
| 28 | Offline needs Chrome or Edge plus the Docs Offline extension | C | https://support.google.com/drive/answer/2375012 |
| 29 | Android scan: Crop & Rotate, Filter, Clean, Add, Retake; PDF/JPG; "Drive scan" widget | C | https://support.google.com/drive/answer/3145835 |
| 30 | PDF/JPG choice applies on the phone generally | P (the iOS tab has no format choice and no widget) | same |
| 31 | Home becomes the default page (Nov 2023) | C (with a "Change to My Drive" opt-out) | https://workspaceupdates.googleblog.com/2023/11/introducing-new-homepage-view-in-google-drive.html |
| 32 | Modern viewer post (Dec 2025): thumbnail rail | C | https://workspaceupdates.googleblog.com/2025/12/google-drive-web-modern-file-viewer-interface.html |
| 33 | Same post includes Comment and Request eSignature | N | same |
| 34 | Android multi-page scan, 8 GB RAM devices (June 2026) | C | https://workspaceupdates.googleblog.com/2026/06/quickly-scan-multiple-pages-in-google-Drive-on-Android.html |
| 35 | iOS new video player (Feb 2026) | C | https://workspaceupdates.googleblog.com/2026/02/introducing-new-video-player-experience-in-drive-on-ios-devices.html |
| 36 | Density, Appearance, start page settings (U-18) | N on any Google page (third-party only: 9to5google 2024/04/16) | https://9to5google.com/2024/04/16/google-drive-web-dark-theme |
| 37 | Spam folder in the rail | C | https://support.google.com/drive/answer/13305033 |
| 38 | Houzz Upload Files > Local / Company / Google Drive; Create Folder; Trash Folder | C | https://pro.houzz.com/pro-help/r/how-to-access-and-organize-your-files |
| 39 | Houzz Manage Permissions Published / Not Published; Subcontractor Access; Client/Team comments | C | same |
| 40 | Houzz dashboard link expires 1 year after first share; client not told on revoke | C | https://pro.houzz.com/pro-help/r/how-to-preview-and-share-the-client-dashboard |
| 41 | Client can comment on files (implied in 4.3 and open questions) | N (clients see comments; the page doesn't say they can add them) | https://pro.houzz.com/pro-help/r/how-to-use-your-project-dashboard-for-clients |
| 42 | Selections: Single / Multiple modes; Convert to estimate/invoice/PO | C | https://pro.houzz.com/pro-help/r/how-to-use-selections-in-houzz-pro |
| 43 | Mood board share options; client view-only | C. Client comments on mood boards (4.4) not found. | https://pro.houzz.com/pro-help/r/how-to-share-mood-boards |
| 44 | Houzz mobile Photo / Video / Walkthrough; 2-minute limit; markup tools | C | https://pro.houzz.com/pro-help/r/how-to-add-photos-and-videos-on-the-mobile-app |
| 45 | Procore viewer toolbar; Left/Right drawings, Up/Down revisions | C | https://v2.support.procore.com/product-manuals/drawings-project/tutorials/view-drawings/ |
| 46 | Procore compare: blue added / red removed, PNG download, sizes must match, Compare Set emails a PDF | C. A new beta compare exists (see gaps). | https://v2.support.procore.com/product-manuals/drawings-project/tutorials/compare-drawing-revisions/ |
| 47 | Procore Personal vs Published markup layers; publishing needs Standard/Admin | C (renamed "My Markups" / "Shared Markups" in the beta viewer). The 12 colour names are not in the docs; they are only in img 78. | https://v2.support.procore.com/product-manuals/drawings-project/tutorials/mark-up-a-drawing/ |

**Outdated or invented, in summary:**
- Approvals editions (#26).
- Gear labels and expiry UI (#25, #24).
- "New version keeps the same link" (#9) and "Restore to original folder" (#21) are presented as help-text facts but are not on the cited pages.
- U-18 settings are not on any Google page.
- Houzz client commenting (on files and on mood boards) is asserted without a source.
- Procore's 2025–26 New Drawings Viewer (beta) and its new compare page are not covered.

## Gaps, ranked by importance for this module

1. **Procore: drawing upload with OCR of sheet number, title and discipline; revision split from the number; drawing sets and areas.** This is how architecture revisions get in. https://v2.support.procore.com/product-manuals/drawings-project/tutorials/upload-drawings/ and …/add-a-drawing-area/
2. **Procore: markups carry forward to new revisions** (sketches excepted). Without this, revision markup is unusable. https://v2.support.procore.com/product-manuals/drawings-project/tutorials/mark-up-a-drawing/
3. **Procore New Drawings Viewer (Open Beta):** new compare with Overlay (blue / red / black) and Side-by-side, Link Zoom and Show Semantics; "My / Shared Markups". The file describes only the classic viewer. https://v2.support.procore.com/product-manuals/drawings-project/tutorials/compare-drawings-in-the-drawings-tool-open-beta/
4. **Houzz client-side approval of files and documents.** Approve buttons on Open Docs, contracts view-and-sign, the selection approve/decline flow, and the activity log were not captured. Client commenting rights need to be settled from the source. https://pro.houzz.com/pro-help/r/how-to-use-your-project-dashboard-for-clients, https://pro.houzz.com/pro-help/r/how-to-use-selections-in-houzz-pro
5. **Houzz pro-side Files & Photos page and the Manage Permissions modal**: Published / Not Published, Subcontractor Access, Client/Team comment tabs. These are the core client-sharing control and are text only (U-13). https://pro.houzz.com/pro-help/r/how-to-access-and-organize-your-files
6. **Drive eSignature requests** on PDFs (Business Standard and up). This is the leader's contract-signing flow; it is shown only as a toolbar button. https://support.google.com/docs/answer/12315692
7. **Drive Approvals full flow**: request form, approver view, approved-version history, lock, and the June 2026 alignment approvals. Only the empty state is shown. https://support.google.com/drive/answer/9387535
8. **Procore pins on drawings** (RFI, punch, photo, observation, issue) and **automatic sheet-to-sheet hyperlinks**. https://v2.support.procore.com/product-manuals/drawings-project/tutorials/add-punch-list-items-to-a-drawing/, …/view-drawing-hyperlinks-in-the-new-drawings-viewer-open-beta/
9. **Procore Photos tool**: albums, photo map and location, private photos, comments with @mentions, PDF export, recycle bin. This matters for site photos. https://v2.support.procore.com/product-manuals/photos-project/tutorials/
10. **Procore Documents tool**: check-in/check-out, previous versions, per-folder permissions, recycle bin. https://v2.support.procore.com/product-manuals/documents-project/tutorials/
11. **Drive sharing safeguards**: folder inheritance limits, "Limit access" toggle, External badge, request-access flow (U-07). https://support.google.com/drive/answer/7166529
12. **Drive Details tab** (who has access, file details, description). No screenshot (U-03). https://support.google.com/drive/answer/2409045
13. **Houzz audio notes on photos, dual-camera walkthrough, ruler markup.** Text only (U-16). https://pro.houzz.com/pro-help/r/how-to-add-photos-and-videos-on-the-mobile-app
14. **Drive search: Gemini AI Overview answers** (2025–26) and the newer operators (followup:, is:unorganized, creator:). https://support.google.com/drive/answer/2375114
15. **Drive Spam folder** behaviour: 30-day auto-delete, "Not spam". https://support.google.com/drive/answer/13305033

## Separation of leader description, India notes and build decisions

- Sections 3–7 describe the leaders. They do not describe ArchCRM. Good.
- Section 10 (India notes) is clearly separated. But it holds **build decisions** written as requirements: "must also be offered as Share on WhatsApp", "uploads must resume", "Hindi … must sort", "DD MMM YYYY". These are reasonable, but they belong in a decisions or spec document, labelled as owner decisions. They are not research.
- Section 10's last bullet states a leader fact ("Houzz shows sent financial documents and contracts on the client dashboard automatically") with no source. Move it to section 4 and cite it, or drop it.
- Section 11's third bullet (Drive versions vs a Procore revision table) is correctly marked as an owner decision.

## Fixes required before building (in priority order)

1. Rewrite the sharing settings (3.16, DOC-130, DOC-131) to current labels and behaviour: "Allow editors to change permissions and share"; "People who can download, copy, print, and access" with role checkboxes; expiry from the role menu, within one year, work/school only, folders Viewer only. Mark the 2019 images as history.
2. Correct the Approvals editions (3.14, S9 row) to Business Standard/Plus, Enterprise, Education Plus and Essentials tiers, citing the admin page. Add the alignment-approvals update.
3. Add the Procore drawing upload and OCR, drawing sets and areas, and markups carrying over to new revisions (gaps 1–2). Without them the revision workflow can't be built.
4. Add the Procore New Drawings Viewer (beta): the compare modes and the My/Shared Markups rename (gap 3). Flag img 76 and img 78 as the classic viewer.
5. Capture or source the Houzz client approval and commenting flows, and the pro-side Manage Permissions modal (gaps 4–5). Remove the unsourced claims that clients can comment on mood boards and files, or cite them.
6. Fix the citations and captions: DOC-017 (cite img 17 or 08), DOC-063 and DOC-064 (Add shortcut, not Move), img 43 (label "Open"; re-attribute the source), img 82 (remove the role labels that aren't visible), img 05 and img 44 (a test build, not the shipped rail).
7. Recheck img 65 / DOC-151: confirm it is Drive's scanner, or replace it with a Drive-branded frame.
8. Move "new version keeps the same link" (3.13, U-19) and "Restore returns to the original folder" (U-05) to Unevidenced. The cited help pages do not say either.
9. Mark DOC-034 (location bar) and DOC-120 (floating page bar) as 2019-only and possibly removed. Base the preview spec on the 2025 modern viewer.
10. Move the build requirements in section 10 into a separate decisions file, and cite or remove the unsourced Houzz contracts/financials claim there. Also note the Mac Control+C create shortcut and the iOS scan differences (no PDF/JPG choice, no widget).

---

## Re-check, 21 December 2026

**What I checked:** the revised `documents-media.md` (1,058 lines, 225 items, 117 screenshots). I opened all 35 new screenshots (83–117) and compared each one with the items that cite it. I re-read the rewritten old items and the new sections: 3.14, 3.14a, 3.16, 4.2–4.3a, 5.1–5.7, 9, 10 and 10.1. I also checked three claims on vendor pages:
- **Houzz S31:** estimates, proposals, invoices, change orders and contracts appear on the client dashboard automatically, and there is an Actions › "Hide from Dashboard" option. Confirmed.
- **9to5Google S23:** the Android scanner "is powered by Google Play services and also available in apps like Files by Google". Confirmed.
- **Google admin help:** the Approvals editions list. Confirmed in my first review.

### Status of each fix from the first review

| # | Fix | Status | Note |
|---|---|---|---|
| 1 | Sharing settings to current labels and behaviour | **Fixed** | Section 3.16 now uses "Settings for '<item>'", "Allow editors to change permissions and share", "People who can download, copy, print, and access" and "Limit access to '<folder>'". Expiry is per person, within one year, on work/school accounts, and Viewer-only on folders. New images 83, 84 and 85 show this. The 2019 images 49, 50 and 82 are marked as history. DOC-129 to DOC-132 now match the images. |
| 2 | Approvals editions | **Fixed** | Section 3.14 lists Business Standard and higher, Essentials and Education Plus (S41). The S9 row notes that the user help page is stale. Alignment approvals are added (S40, image 87). The full flow is captured in images 86 to 92. |
| 3 | Procore drawing intake, sets, OCR, markups carried forward | **Fixed** | Section 5.1 with images 108 to 113. Markups carrying forward to new revisions is text only (U-29), and the file says so. |
| 4 | Procore New Drawings Viewer (beta) | **Partly** | Described in 5.4 and 5.5 from Procore help text and listed as unevidenced (U-30). No screenshot exists, and the file says so. This is acceptable for now. Images 76 and 78 are labelled "classic". |
| 5 | Houzz client approval and commenting; pro-side Manage Permissions | **Partly** | The client side is now well evidenced (4.3a, images 99 to 107): Approve/Pay, Decline/Approve, comments on selection items, the "Approved" state, Customize Client Dashboard and the Share dialog. The unsourced claims that clients comment on files or mood boards are softened and moved to U-27. **The pro-side Files & Photos page and its Manage Permissions modal are still not captured.** Image 101 is the Schedule's share modal, used as a stand-in, and the caption says so honestly. |
| 6 | Citations and captions | **Partly** | DOC-017, DOC-063/064, image 82 and the images 05/44 test-build warning are fixed. The image 43 caption is fixed. **But the S16 row in the sources table still says the post text confirms "Comment, Request eSignature, Open with"**, which contradicts the new caption. The row should be corrected to match the caption. |
| 7 | Image 65 scanner origin | **Fixed** | The caption now explains it is the shared Google Play services scanner. I confirmed this in S23. |
| 8 | "Keeps the same link" and "restores to the original folder" | **Fixed** | Both are now unevidenced (U-05, U-19), and the body text says the help page does not state them. |
| 9 | DOC-034 and DOC-120 era | **Fixed** | DOC-034 is reworded as "2019 only, do not build without a check". DOC-120 is now based on the modern viewer (image 43). A "Viewer era" note is added to section 1. |
| 10 | Separate build decisions; source the Houzz contracts claim; Mac Control+C; iOS scan differences | **Fixed** | Section 10.1 holds the decisions, marked as proposals for the owner. The contracts claim is cited to S31 (confirmed). Control+C is in 3.5 and U-20. The iOS scan differences are in 6.3 and U-09. |

### Gaps from the first review

- **Closed:**
  - eSignature: section 3.14a, images 93 to 98.
  - Approvals full flow.
  - Procore pins and sheet links: image 114 plus text.
  - Procore Documents and Photos tools: images 115 to 117 plus text.
  - Spam folder and the newer search operators: text, U-25 and U-26.
- **Partly closed:**
  - Sharing safeguards: Limit access is captured; the External badge, request-access flow and inheritance rule remain text (U-07).
  - Houzz pro-side permissions: still text only (U-13).
- **Still open:**
  - The Drive Details tab (U-03).
  - Houzz phone capture (audio notes, walkthrough mode, ruler markup), which is text only (U-16).

These are now documented honestly as unevidenced, so they no longer make the file misleading.

### New problems found in the revision

1. **DOC-222 is not supported, and the image 79 caption is wrong.** Image 79 is cropped at the right edge. The orange buttons it is said to show (Download, Download with Markup, Email, Add Sketch, Open in Viewer / Markup, Delete Revision) are **not visible** in it. Section 5.2 also states them as seen. Either find a frame that shows them, or move them to U-17 and cite Procore's help text.
2. **DOC-215 is only partly supported.** Image 112 is a simplified Procore figure. It shows download and delete icons, but the "Review" action is an unlabelled grey pill. Reword the item to "download and delete actions", or cite text for Review.
3. **The S16 sources row contradicts the image 43 caption** (see fix 6).

### New mark counts (225 items)

| Mark | Count |
|---|---|
| Supported | 221 |
| Partly supported | 3 (DOC-078 and DOC-108, which the file itself flags as limited; DOC-215) |
| Not supported | 1 (DOC-222) |
| Wrong | 0 |

The rewritten old items now claim only what their images show; behaviour that comes from text has been moved to section 9. I checked every item that cites a new screenshot. I spot-checked the rewritten old items listed in the first review's table, and did not re-read each unchanged one.

### New verdict: **ready to build from**, after three small corrections

The two Wrong items are fixed. Each remaining gap is either clearly labelled as unevidenced or is a product decision for the owner. None of the three remaining problems changes what gets built. Make these corrections before handing the file to builders:

1. Fix DOC-222 and the image 79 caption and section 5.2: remove the "visible" claim for the orange buttons, cite Procore help text, or capture a frame that shows them.
2. Reword DOC-215 to the actions image 112 actually shows.
3. Correct the S16 sources row so it does not say the post text names Comment, Request eSignature or Open with.

**Optional, for completeness:** before building Houzz-style client file permissions, capture the Houzz pro-side Files & Photos page and the Manage Permissions modal (U-13), and the Drive Details tab (U-03).
