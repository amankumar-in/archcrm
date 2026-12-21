# Independent review: `docs/research/calendar.md` (Google Calendar)

**Reviewed:** 20 December 2026. **Reviewer:** independent agent with no stake in the file.
**Method:**
- I opened all 78 screenshots (`img/calendar-01` to `calendar-78`) and checked each one against the claims that cite it.
- A helper agent and I checked the file's claims against Google's live help centre (`support.google.com/calendar`, desktop version) and the Workspace Updates feed (the Google Calendar label, 2024–2026 posts).
- I did not sign in or submit anything anywhere.

## Verdict: **usable with corrections**

**What holds up:**
- The 177-item main checklist is well evidenced. Most items match what the cited image shows.
- The file stays a description of Google's product. India notes are kept apart in section 7.
- The author was honest about what is missing: section 6.2 lists the behaviour no screenshot shows.

**Why it can't be built from yet:**
- Several of the core interactions the brief cares about have no screenshot at all:
  - drag to move and drag to resize
  - the edit-scope dialog for repeating events
  - the Undo toast
  - Year view
  - Find a time
  - Search
- The file says nothing about Gemini, which the Dec 2026 web UI shows in the top bar.
- A few claims are wrong, or rest on 2021–2022 UI.

## Counts per mark (main checklist, 177 items)

| Mark | Count |
|---|---|
| Supported | 156 |
| Partly supported (the image shows the control; the behaviour comes only from text) | 19 |
| Not supported | 0 |
| Wrong | 2 |

Section 6.2 lists 22 unevidenced items (U-01 to U-22). They are correctly kept out of the main checklist. Five of them are core interactions and must be captured before building (see the fixes).

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| CAL-002 | Partly | The hamburger icon is visible (screen 69). That it collapses the panel comes from text only. |
| CAL-003 | Partly | The Today pill is visible. The jump-to-today behaviour is not shown. |
| CAL-004 | Partly | The ‹ › arrows are visible. Moving by one range is not shown. |
| CAL-009 | Partly | The rail and the › are visible. That › hides the rail is inferred. |
| CAL-012 | Partly | Screen 70 starts the week on M and screen 06 on S, but they come from different calendars or accounts. The link to the week-start setting is text only. |
| CAL-014 | Partly | The cited screen 20 shows the person in a *separate column* (side-by-side Day view), not an overlay. Screen 22, which is not cited, does show Raymond's events overlaid in red in Week view. |
| CAL-015 / CAL-016 | Partly | The carets are visible. Collapsing is not shown. |
| CAL-033 | Partly | The white-fill, outlined style is visible (screens 22, 50, 75). The meaning "unanswered" is from memory, as the file itself admits in 8.2. It should not be a checklist item until confirmed. |
| CAL-037 | Partly | An accessible name can't be seen in a screenshot. It came from the DOM. Keep it, but cite it as a DOM observation. |
| CAL-042 | Partly | The scroll position is visible. "Opens scrolled to the working day" is inferred. |
| **CAL-057** | **Wrong** | Screen 03 shows only "All day" and the title. There is no "Calendar: Holidays in India, Accepted" text anywhere in the image. Caption 3.10 repeats the error. |
| CAL-059 | Partly | The title in screen 03 reads "Dec 2026 – Jun 2027", not "December 2026 – June 2027". That it is the "loaded range" is not shown. |
| CAL-082 | Partly | The right-click menu comes from a 16 Aug 2022 post in the old UI (old Create button, square Today). It isn't shown in the 2024+ style. |
| CAL-115 | Partly | Screen 43 shows about 17 colour dots, not "about 24". The 17 Jun 2026 post behind this image is "Custom event colors": up to 200 custom colours with an RGB picker, which the file never mentions. |
| CAL-116 | Partly | The only evidence is a 205×213-px, 2021 *task* repeat menu from a personal account (tabs: Event, Out of office, Task, Reminders). No event repeat menu in the current UI is shown, and the "Custom…" recurrence dialog isn't shown either. |
| CAL-125 | Partly | Screen 61 shows the pencil and ✓ on hover, but no "Mark completed" tooltip. The header reads "In the past 30 days", while help 9901136 now says 365 days. |
| **CAL-138** | **Wrong** | The image shows "60 days to 12 hours before" as one demo value. Help 10729749 says the default is "a 4-hour minimum lead time". "By default" is not supported. |
| CAL-142 | Partly | Screen 36 previews bookable time as stacked light-blue slot tiles with a grid icon. They are not "hatched", and the screen is a 2022 old-UI capture. |
| CAL-147 | Partly | The panel is shown in a 2022 capture. "More insights opens it" is not shown. The panel also has a "Time in meetings" section (screen 55) that the file leaves out. |
| CAL-158 | Partly | Screen 09 shows Schedule view. That the phone *opens* in Schedule view is not shown. |

### Screenshot and caption problems (not tied to a single item)

- **Old UI presented without a flag.** Section 8.5 lists the 2021–2023 screens, but it misses 36 and 37 (Mar 2022), 38 (Jul 2023), 53 (Jul 2024), 54 (Jan 2024), 64 (Nov 2023) and 65 (Nov 2023). Screens 36, 37, 55, 56, 65 and 77 clearly use the pre-Oct-2024 visual style: square Today button and multicolour Create.
- **The top bar has changed in the current UI.** The Dec 2026 frames (screens 50, 75) show a **Gemini sparkle button** between the Calendar|Tasks toggle and the apps grid. They also have **no circled-check icon**, and the 2025 frames (67, 68) don't have it either. Section 3.1 and CAL-008 describe the Play Store mock (screen 21) instead.
- **Devices.** Screens 15–18 show a foldable (a Pixel Fold-style device), not a tablet.
- **Widget (screen 26).** It shows "Mon Jan 20" and a "+". It does not show a month name.
- **Screen 51.** It is a coach-mark popover anchored to the sidebar entry, not a card.
- **Screen 12.** Today's pill is on Mon 20 while the blue weekday header is Tue. This is a marketing mock, so don't copy the inconsistency.
- **Caption 3.9.** It says screens 01 and 29 show "Dec 1 / Oct 1 / Jan 1". Screen 01 shows "Aug 1" and "Sep 1".
- **Caption 3.8 (screen 35).** The date is correct: the 28 Aug 2026 post, "Suppress email responses to calendar invitations and updates", introduced "Get an email when guests respond". No post covers a "full editor" as such.
- **Screen 34 vs help.** Screen 34 shows "See all event details" and "Make changes and see all event details". Help 37082 now reads "See event details" and "Make changes and see event details". Screen 76 (Feb 2025) still uses the older four-level wording ("Make changes to events"). The file should say which wording is current.

## Claims checked against vendor sources (sample of 46)

C = confirmed, X = contradicted or not found, P = partly. All help URLs have the form `https://support.google.com/calendar/answer/<ID>`, checked on 20 Dec 2026.

| # | Claim in the file | Result | Source |
|---|---|---|---|
| 1 | Keyboard shortcuts must be turned on in settings | C | answer/37034 |
| 2 | j/n next period, t today, c create, e details, / search, s settings, g go to date, z undo, ? list | C | answer/37034 |
| 3 | 1/d, 2/w, 3/m, 4/x view keys | C | answer/37034 |
| 4 | r refresh, + add calendar, Backspace/Delete, Ctrl/⌘+S, Esc | C | answer/37034 |
| 5 | **k/p previous period** (S5, U-10) | **X**: no k/p row on the current page | answer/37034 |
| 6 | 5/a = "Schedule" | **P**: the help page labels it "Agenda view" | answer/37034 |
| 7 | Views Day, Week, Month, Year, Schedule, 4 days | C | answer/6110849 |
| 8 | The last view used becomes the default | C | answer/6110849 |
| 9 | Repeat drop-down "Does not repeat" | C | answer/37115 |
| 10 | Edit scope This event / This and following events / All events; "following" only from the 2nd occurrence | C | answer/37115 |
| 11 | 730-occurrence limit | C | answer/37115 |
| 12 | Trash keeps events 30 days; Restore / Delete forever / Empty trash | C | answer/37113 |
| 13 | "This and following" deletes skip the trash | C | answer/37113 |
| 14 | Up to 200 guests | C | answer/37161 |
| 15 | "Mark optional" | C | answer/37161 |
| 16 | "Get an email when guests respond" | C (introduced 28 Aug 2026) | answer/16713792; Workspace Updates 2026-08-28 |
| 17 | RSVP Yes/No/Maybe; Propose a new time; Add note | C (plus: no proposals for events over 200 guests or all-day events, missing from the file) | answer/37135 |
| 18 | Find a time: up to 50 | C ("up to 50 guests") | answer/6294878 |
| 19 | Setting "View calendars side by side in Day View" | C | answer/6294878 |
| 20 | Search filters (calendars, What, Who, Where, Doesn't have, Date range) | C | answer/37176 |
| 21 | Search capped at 200 results | C | answer/37176 |
| 22 | Focus time only from Day and Week views | C | answer/11190973 |
| 23 | Focus auto-decline options; Do not disturb mutes Chat | C (DND only for blocks under 24 h, missing from the file) | answer/11190973 |
| 24 | Pending tasks cover 365 days | C | answer/9901136 |
| 25 | Task notifications at 9 AM when no time is set; tasks with subtasks can't repeat | C | answer/9901136 |
| 26 | Out of office auto-declines | C | answer/7638168 |
| 27 | Working location Home / Office / Other locations | C | answer/18616218 |
| 28 | Several working-hour periods per day, set from a computer | C (work and school accounts only) | answer/7638168 |
| 29 | Light / Dark / Device default; colour set changes only in Light | C | answer/15240542 |
| 30 | Colour set Modern / Classic; density Responsive / Comfortable / Compact | C | answer/15619910 |
| 31 | Up to three time zones | C (primary, secondary, tertiary) | answer/37064; Workspace Updates 2026-09-25 |
| 32 | "View in another time zone" changes only the current view | C (it resets on reload) | answer/37064; Workspace Updates 2026-12-14 |
| 33 | Up to 200 labels | C | answer/12377581 |
| 34 | Five sharing levels with the file's wording | **P**: five levels confirmed; the current help wording is "See event details" | answer/37082; Workspace Updates 2026-07-07 |
| 35 | Booking: buffer and maximum bookings per day; Stripe payments | C | answer/10729749; answer/13762729 |
| 36 | Scheduling window "60 days to 12 hours before" as the default | **X**: help gives a 4-hour default minimum lead time | answer/10729749 |
| 37 | Holidays: "Public holidays" vs "Other observances" | C | answer/13748345 |
| 38 | Email guests by response, copy to self, delegates | C (the post also lists Maybe; rollout to Scheduled Release domains starts 5 Jan 2027) | answer/37161; Workspace Updates 2026-11-19 |
| 39 | Block sender from the event ⋮ menu | C (computer only) | answer/17208716; Workspace Updates 2026-08-18 |
| 40 | Report as spam | C | answer/13155911 |
| 41 | Birthday create type on Android | C (Android only) | Workspace Updates 2024-09-19; answer/13748346 |
| 42 | Event duration & buffer setting ("Start 5 minutes later") | C (duration 15–120 min; buffer Start later / End earlier / None) | answer/19029742; Workspace Updates 2026-11-16 |
| 43 | Event time zone search by city | C | Workspace Updates 2026-03-16 |
| 44 | Density options post dated 29 Jul 2026 | C | Workspace Updates 2026-07-29 |
| 45 | Undo toast after a move or delete (U-04) | **X**: no help text describes it; only the z shortcut | answer/37034 |
| 46 | Drag to move and drag the bottom edge on a computer (U-01) | **X**: no help text found; the only drag text is for part-day working location | answer/18616218 |

Workspace Updates dates cited in captions: 14 of 16 match a real post on that date. Two don't:

- **17 Jun 2026** is "Custom event colors". The colour-labels post is 28 Jan 2026.
- **23 Oct 2024** is "Introducing a new look and feel for Google Calendar on the web", not a quick-create post. The image is plausible for that post, but the file implies the post was about quick-create tabs.

I couldn't find whether the public booking page (screen 37, 2022) has been visually refreshed since. Treat its layout as unconfirmed for 2026.

## Gaps, ranked by importance

1. **Direct manipulation, with no screenshot at all**:
   - drag to move
   - drag the bottom edge to resize
   - drag across slots to create
   - the move-confirmation and Undo snackbar
   - the "Send update emails to guests?" prompt

   These are the core of a calendar module, and the help centre doesn't document them (claims 45–46). They need a signed-in capture. Source: answer/37034 (z undo).
2. **Repeating events**:
   - the edit and delete scope dialog (This event / This and following / All)
   - the **Custom… recurrence dialog** (repeat every N, on which days, ends never / on a date / after N)
   - "This and following" being available only from the second occurrence

   Sources: answer/37115, answer/37113.
3. **Find a time and Suggested times**: the side-by-side availability grid, the guest filters, and Gemini "Suggested times" plus the reschedule banner when guests decline. Sources: answer/6294878, answer/16690875, Workspace Updates 2026-01-26.
4. **Search**: the search box, the live results list, the filter panel and the empty state. Source: answer/37176.
5. **Year view**: the 12-month grid. Note that Year is not in the print views. Sources: answer/6110849, answer/41067.
6. **Gemini in Calendar**:
   - the sparkle button in the top bar (visible in screens 50 and 75)
   - the "Ask Gemini" side panel, which asks for approval before changing events
   - the "Use Gemini to take meeting notes" / "Take notes for me" toggle (visible in screens 35 and 43, but not in the checklist)

   Sources: answer/15985129, Workspace Updates 2025-10-01.
7. **Trash view**: Restore, Delete forever, Empty trash. Source: answer/37113.
8. **Notifications**: per-calendar defaults, per-event email vs notification, snooze (Chrome only), "Notify me only if I responded Yes or Maybe". Source: answer/37242.
9. **The booker's side of appointment schedules**:
   - the booking form (first name, last name, email, plus custom questions)
   - email verification, confirmation and cancellation emails
   - the booker cancelling from the email
   - the newer setting to show or hide a schedule on the grid (Aug 2025)
   - single-page limits for personal accounts

   Sources: answer/10729749, answer/11902347, answer/10737245, answer/10730791, answer/16287038, Workspace Updates 2025-08-22.
10. **Out of office form**: date range, decline message, which meetings get declined. No screenshot of the form exists. Source: answer/7638168.
11. **Custom event colours**: up to 200, with an RGB picker. Source: Workspace Updates 2026-06-17.
12. **Event visibility** (Default / Public / Private semantics) and **recurring visibility now being series-only**. Sources: answer/34580, Workspace Updates 2026-07-07.
13. **Print** (views and options), **Import/Export ICS**, **Subscribe by URL**. Sources: answer/41067, answer/37118, answer/37111, answer/37100.
14. **Transfer or change owner, and Copy to another calendar**: the 200-guest limit on transfer. Source: answer/78739.
15. **Offline** (last 4 weeks plus the future, read-only) and **world clock**. Sources: answer/1340696, answer/37064.
16. **Details visible in screenshots but not described**:
   - the iOS month view's "•••" overflow marker
   - strikethrough on completed tasks (screen 25)
   - past days struck through on the booking page (screen 37)
   - "(No title)" as the label for untitled events (screen 67)
   - "Time in meetings" and weekly bars in Time Insights (screen 55)
   - the × that removes an extra time zone (screen 75)
   - the iOS back arrow in place of ☰ (screen 23)
17. **Mobile navigation**: the month drop-down opened, swipe between ranges, pinch to zoom the day grid (U-20). Source: answer/6110849 (Android and iOS tabs).
18. **Loading, offline and error states** (U-21). Google doesn't document these, so they need a capture.

## Leader vs ArchCRM separation

- The file describes Google only. It never describes ArchCRM's app. The status line and section 1 say so, and I found no build decisions mixed into sections 3–6.
- India and construction notes are kept in section 7, labelled "adaptations, not part of the leader". Two notes there make claims about Google that need care:
  - Item 8: "Google hides both" Saturday and Sunday is unverified. "Show weekends" is all-or-nothing in the screenshots, but no source states it.
  - Item 1 cites U-18 correctly.
- Section 8.6 asks the builder to decide which account type to copy. That is a fair open question, not a build decision.

## Fixes required before building

1. **Capture, signed in to a test account owned by the owner, the five core interactions**: drag to move and resize (plus drag-create), the Undo snackbar, the repeating-event edit and delete scope dialog, the Custom recurrence dialog, and the "Send update emails?" prompt. Move U-01 to U-04 and U-22 into the main checklist with evidence.
2. **Capture Find a time, Suggested times, the Search results and filters, and the Year view.** Move U-07 to U-09 into the main checklist.
3. **Fix CAL-057 and caption 3.10**: Schedule rows show no calendar name or response status in screen 03. Also fix the title wording in CAL-059.
4. **Fix CAL-138**: drop "by default". State the help-centre default (4-hour minimum lead time) and that the booking-window range is set per schedule.
5. **Update the top bar (3.1, CAL-008) to the Dec 2026 UI** in screens 50 and 75: add the Gemini button, and note the circled-check icon is gone. Add a Gemini section (Ask Gemini panel, meeting-notes toggle, Gemini suggested times) with screenshots.
6. **Fix the keyboard-shortcut claims (S5, U-10)**: remove k/p (not on the current help page), and note that 5/a is labelled "Agenda view" in help.
7. **Fix CAL-115 and caption 3.8**: about 17 swatches shown. Add custom colours (200, RGB picker, 17 Jun 2026 post), and correct the post topic. The colour-labels post is 28 Jan 2026.
8. **Replace the old-UI evidence** for CAL-082, CAL-116, CAL-133/142 and CAL-147 with 2024+ captures, or flag them as old style. Extend section 8.5 to include screens 36, 37, 38, 53, 54, 64 and 65. Re-describe CAL-142 as slot tiles, not hatching.
9. **Mark CAL-033 (unanswered-invitation style) as unverified**, or confirm it. Re-cite CAL-014 to screen 22. Reconcile the sharing-level wording (screen 34) with help 37082 ("See event details").
10. **Add the missing screens**: the Trash view, the out-of-office form, notification settings, the booker's flow (booking form, confirmation, cancel), and Print. Then cover gaps 12–17 above.

---

## Re-check, 21 December 2026

**What I checked:**
- The revised file: 222 active items (CAL-001 to CAL-223; CAL-033 withdrawn) and 120 screenshots.
- I opened every new frame, 79–120, and checked each one against the items that cite it.
- I re-read the changed sections: 2, 3.1, 3.9, 3.13, 3.19–3.21, 4.3a, 6.1 additions, 6.2 and 8.

**Limits:** I did no new web searching and opened no browser. Help-centre facts are as checked on 20 Dec.

### Verdict: **usable with corrections** (close to ready)

The core interactions now have real 2025–2026 evidence:
- drag to move and resize
- the update-email and invitation-email prompts
- three Undo snackbars
- the delete-scope dialog for repeating events
- the Custom recurrence dialog
- Search (suggestions, results, filters)
- Year view
- the signed-in web Month view
- Print
- the booker's flow on the booking page

The file is ready to build from once these are done:
- fix the four wrong statements below
- capture or knowingly defer the few core items still in 6.2: the *edit*-scope dialog, drag-to-create, the Find a time tab grid, and the Suggested times list

### My original 10 fixes

| # | Fix | Status | Note |
|---|---|---|---|
| 1 | Capture the core interactions | **Partly** | Drag move and resize (79, 80, 82), update and invite prompts (83, 85), Undo snackbars (84, 87, 91), delete scope (86) and Custom recurrence (89) are all captured. Still missing: the *edit*-scope dialog (U-02) and drag across slots to create (U-01). |
| 2 | Find a time, Suggested times, Search, Year | **Partly** | Search (95–97) and Year (99) are done. The inline busy overlay with the two buttons is done (81). The Find a time tab grid and the Suggested times list are still uncaptured (U-08, U-26). |
| 3 | CAL-057 / CAL-059 | **Fixed** | |
| 4 | CAL-138 | **Fixed** | Now "in Google's example". Screen 109 shows 60 days maximum and 4 hours minimum, which matches help 10729749. |
| 5 | Top bar and Gemini | **Partly** | The Gemini button (120) and the meeting-notes rows (35, 105) are added, and the Ask Gemini panel is correctly listed as unevidenced (U-25). But the new text that the circled-check icon was "removed" is wrong; see new issue N1. |
| 6 | Shortcut claims | **Fixed** | Keeping k/p is right. The in-product Keyboard shortcuts dialog (screen 92, Nov 2026) shows "Previous period P or K". That is first-hand product evidence and outranks the help page's missing row. The file states both sources, and notes the "Agenda view" label for 5/a. |
| 7 | CAL-115 and custom colours | **Fixed** | 17 swatches. The custom-colours feature is logged as U-24 with no image, and the post topic is corrected. |
| 8 | Old-UI evidence | **Fixed** | Section 8.5 now lists every pre-Oct-2024 screen. CAL-082, 125 and 147 carry an old-UI flag. CAL-116 now cites screen 90 (Nov 2026). CAL-142 is re-described as slot tiles and cites screen 108 (Aug 2026). |
| 9 | CAL-033, CAL-014, sharing wording | **Fixed** | CAL-033 is withdrawn to U-23. CAL-014 now cites screen 22. The sharing-wording note was added after 3.13. |
| 10 | Missing screens | **Partly** | Print (100, 101), the booker's flow (106, 107), the booking form (108), the scheduling window (109), Settings > General (93), time zone settings (94) and calendar settings (113) are added. The Trash page, the Out of office form and notification settings are still only in 6.2 (U-05, U-14, U-16). Import/export, subscribe by URL, visibility, transfer and offline are honestly listed as U-27 to U-31. |

### Checks on the new frames (79–120)

- 43 of the 46 new items (CAL-178 to CAL-223) are **Supported** by their frames.
- **Partly:**
  - CAL-205 (see N4)
  - CAL-223 (see N2)
- **Wrong:**
  - CAL-181 (see N3)
- Where a frame comes from a third-party tutorial video, the frame still shows Google's real UI. The burned-in captions ("7 Does not repeat…") and Chrome's own "Ask Gemini" / "Ask Google" browser buttons are not Calendar UI. The file does not claim they are, but a builder should be told.

### New problems found

- **N1. Circled-check icon "removed": wrong.**
  - What the file says: section 3.1 item 6, the screen 69 caption and section 8.1 say the icon is absent from all 2025–2026 frames and should be treated as removed.
  - What the frames show: the icon is present between Search and Help in screens **100, 101 and 102 (Jul–Aug 2026)** and **103 (Oct 2026)**. It is absent in 67, 82–98, 110–111 and 120.
  - Fix: describe it as present in some accounts or states, purpose unknown. Don't treat it as removed.
- **N2. Gemini button is not universal.**
  - What the frames show: it appears only in the Dec 2026 Workspace frames (50, 75, 120). The Aug 2026 Workspace frames (79–81, 110–112) and the Oct–Nov 2026 personal frames (82–104) don't show it.
  - Fix: CAL-008 and CAL-223 should say "where Gemini in Calendar is available (Workspace, rolling out late 2026)".
- **N3. CAL-181 and the screen 85 caption are worded wrong.**
  - The invitation prompt's middle button reads **"Do not send"**, not "Don't send".
  - The update prompt in screen 83 does read "Don't send", so the two dialogs differ. Copy each exactly.
- **N4. CAL-205 "Speedy meetings" conflicts with CAL-154.**
  - Screen 93 (Nov 2026) shows Speedy meetings under General > Event settings.
  - Help 19029742 and the 16 Nov 2026 post say both settings move into each calendar's "Event duration & buffer", rolling out from 11 Dec 2026.
  - Fix: state the transition and keep only the per-calendar version as current.
- **N5. CAL-055 and section 3.9 "six weeks / six-row month grid": wrong.** I missed this in my first pass.
  - Screens 05, 06 and 07 (embed, Oct 2026) and 98 (signed-in web, Oct 2026) show **five-row** months.
  - The grid shows as many weeks as the month spans, five or six.

### Counts after re-check (222 active items)

| Mark | Count |
|---|---|
| Supported | 205 |
| Partly supported | 15 |
| Not supported | 0 |
| Wrong | 2 (CAL-055, CAL-181) |

The 15 Partly items are 13 older items whose behaviour comes only from text (CAL-002, 003, 004, 009, 012, 015, 016, 037, 042, 082, 125, 147, 158), plus CAL-205 and CAL-223.

### Remaining fixes before building

1. **Correct the four wrong statements:**
   - N1, the circled-check icon
   - N3, "Do not send" in the invitation prompt
   - N4, Speedy meetings moving to "Event duration & buffer"
   - N5, five- or six-row month grid
2. **Qualify the Gemini button (N2)** as Workspace-only and rolling out in CAL-008 and CAL-223.
3. **Capture, or explicitly defer with a build note:**
   - the *edit*-scope dialog for repeating events (U-02); the delete dialog in screen 86 is a reasonable stand-in, but its title and wording may differ
   - drag-to-create (U-01)
   - the Find a time tab grid (U-08)
   - the Suggested times list (U-26)
4. **Lower priority, already flagged honestly:** the Trash page, the Out of office form, notification settings and the Ask Gemini panel (U-05, U-14, U-16, U-25).
