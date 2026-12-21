# Calendar: research on the leader's real product (Google Calendar)

**Prepared:** 20 December 2026. **Module slug:** `calendar`. **Checklist ID prefix:** `CAL`.
**Leader:** Google Calendar (web at calendar.google.com, the Android app, the iOS app, the Android tablet layout, and the public embed).
**Revision:** 21 December 2026, after the independent review in `docs/research/reviews/calendar-review.md`: added 2025–2026 YouTube frames for the core interactions, corrected wrong claims, flagged old-UI evidence.
**Status:** research only. Nothing here describes ArchCRM. Everything below describes Google's product as seen in the sources listed in section 2.

## 1. Scope

This file describes how Google Calendar looks and behaves, screen by screen, so that a builder can copy the behaviour and a reviewer can audit the copy item by item. It covers the web app (top bar, side panel, Day, Week, Month, Year, Schedule and custom "4 days"/"7 days" views, the quick-create popover and its six entry types, the full event editor, the event detail popover, guests and RSVP, rooms, recurrence, time zones, tasks, out of office, focus time, working location, appointment schedules and the public booking page, Time Insights, settings, appearance and dark theme, keyboard shortcuts), the Android and iOS apps (schedule view, day, 3-day, week, month, navigation drawer, floating create button, bottom-sheet create, event detail, widget), the Android tablet layout, and the public embed (which is the only live surface that can be operated without signing in). Section 7 lists only the changes an Indian interior or architecture firm needs. Behaviour that is described in Google's help centre but that no screenshot in this file shows is kept out of the main checklist and listed in section 6.2 as "Unevidenced (needs a signed-in check)".

How the screenshots were taken (all without signing in, no forms submitted):
- **Live public embed** (`calendar.google.com/calendar/embed?src=...`), driven with headless Playwright using Google's public "Holidays in India" calendar plus four public religious/US holiday calendars. These are real, interactive renders.
- **Google Play and App Store listings** for Google Calendar: Google's own phone, tablet and Chromebook screenshots. The Chromebook images are the full current web UI at 2489×1400.
- **Google Workspace Updates blog** (Google's official product announcements): images and animated GIFs of the real UI. Frames were captured from the GIFs. Each caption gives the post date because some older posts show the pre-October-2024 visual style; the behaviour shown is still current unless noted.
- **YouTube walkthroughs from 2025–2026** (sources S20–S21 and S23–S33). Frames were captured at 1080p by seeking the public watch page in headless Chromium and copying the paused video frame; no video was downloaded. These are real signed-in screens recorded by other people, and they are now the evidence for drag, Undo, recurrence dialogs, the send-update prompt, Search, Year view, Print, keyboard shortcuts, settings, the booker flow and the 2026 Android app. Some use personal Google accounts, which show an "Upgrade" button and fewer quick-create tabs; captions say so.
- **Google Calendar Help** articles (text only; their few figures are wireframe animations) for exact labels and limits.

Demo names that appear in Google's images (Lori Cole, Camille Walsh, Raymond Santos, Janice Castro, "Dwelling Fund") are Google's fictional marketing data.

## 2. Sources checked

| # | Source (opened on 20 Dec 2026) | What it confirmed |
|---|---|---|
| S1 | https://calendar.google.com/calendar/embed?src=en.indian%23holiday%40group.v.calendar.google.com&ctz=Asia%2FKolkata (modes MONTH, WEEK, AGENDA; 1280×860, 1000×440 and 390×844 viewports) | Live embed toolbar (Today, arrows, month title drop-down, feedback, calendar picker, print, view menu Schedule/Week/Month), event bubble, "N more" overflow, all-day expand/collapse, today line, IST footer, phone layout. Screens 01–08, 27–31 |
| S2 | Same embed with five `src` calendars (India, Hindu, Muslim, Christian, US holidays) | Calendar picker with one checkbox per calendar; overflow behaviour with several all-day items per day |
| S3 | https://play.google.com/store/apps/details?id=com.google.android.calendar (20 screenshots) | Android phone screens (schedule, quick create sheet, event detail, month, dark day, drawer, widget), Android tablet screens, Chromebook web screens (3-day dark, Day side-by-side, Week, quick-create popover). Screens 09–22, 26 |
| S4 | https://apps.apple.com/in/app/google-calendar-get-organised/id909319292 (6 iPhone screenshots) | iOS schedule, day with create sheet, event detail with guest list, flight card, month with FAB, dark day. Screens 23–25 |
| S5 | https://support.google.com/calendar/answer/37034 (Computer and Android tabs) | Web shortcuts j/n, r, t, +, /, s, g, 1/d, 2/w, 3/m, 4/x, 5/a (the help page calls 5/a "Agenda view"; the product menu calls it "Schedule"), c, e, Backspace/Delete, z, Ctrl/⌘+s, Esc, ?. The help page has no k/p row; the in-product Keyboard shortcuts dialog (screen 92, Nov 2026) lists "Previous period P or K". Android external-keyboard shortcuts |
| S6 | https://support.google.com/calendar/answer/6110849 (Computer, Android, iOS) | Views Day, Week, Month, Year, Schedule, 4 days; last view becomes default; mini-calendar navigation; phone month drop-down and "Jump to today" |
| S7 | https://support.google.com/calendar/answer/72143 (Computer, Android, iOS) | Create from Create button or empty slot; shared-calendar picker; All day; guest permissions rules; event colour; drag to move on phone |
| S8 | https://support.google.com/calendar/answer/37115 | "Does not repeat" drop-down; edit scope "This event / This and following events / All events"; 730-occurrence limit |
| S9 | https://support.google.com/calendar/answer/37113 (Computer, Android) | Delete, remove invitation, recurring delete scope, 30-day trash, Restore / Delete forever / Empty trash |
| S10 | https://support.google.com/calendar/answer/37161 and /16713792 | Up to 200 guests, Mark optional, "Get an email when guests respond", guest list Yes/No/Maybe, chat/email guests, review proposed time |
| S11 | https://support.google.com/calendar/answer/37135 | RSVP Yes/No/Maybe, Propose a new time, Add note |
| S12 | https://support.google.com/calendar/answer/6294878 | Search for people, Find a time, up to 50 schedules, Filter and view, side-by-side Day view setting |
| S13 | https://support.google.com/calendar/answer/7638168 and /18616218 | Working hours, Out of office (auto-decline), working location (Home/Office/Other locations, location chip, part-day location) |
| S14 | https://support.google.com/calendar/answer/11190973 | Focus time: Day/Week views only, Do not disturb, auto-decline options, headphones icon |
| S15 | https://support.google.com/calendar/answer/9901136 | Tasks in Calendar: Task tab, deadline, task list, Free/Busy, Mark completed, Pending tasks (365 days), Show completed tasks, 9 AM default notification |
| S16 | https://support.google.com/calendar/answer/37176 | Search box, live results, filters (calendars, What, Who, Where, Doesn't have, Date range), 200-result cap |
| S17 | https://support.google.com/calendar/answer/6084644, /15240542, /15619910, /37242, /37064, /37095, /13748345, /12377581 | Settings sections, Appearance (Light/Dark/Device default, colour set, density), notifications, time zones, creating calendars, holidays, labels |
| S18 | https://support.google.com/calendar/answer/10729749 | Appointment schedule creation (wireframe animation only; not used as evidence) |
| S19 | Workspace Updates feed, label "Google Calendar" (https://workspaceupdates.googleblog.com/feeds/posts/default/-/Google%20Calendar), posts dated 2021-10-20 to 2026-12-14 (titles in the image captions) | Real UI images for quick create (light/dark), task flow, settings, full editor, rooms, time zones, appearance, colour labels, event menus, booking pages, Time Insights, focus time, working location, pending tasks, tasks full screen, large guest lists. Screens 32–66, 75–78 |
| S20 | https://www.youtube.com/watch?v=RG7fI0GP-Wk (frame at 0:30) | Create drop-down: Event, Task, Appointment schedule. Screens 68, 73 |
| S21 | https://www.youtube.com/watch?v=qey4D-LcoP8 (frame at 1:00) | Dark theme view menu: Day D, Week W, Month M, Year Y, Schedule A, 4 days X, plus Show weekends / declined events / completed tasks / appointment schedules. Screens 67, 74 |
| S22 | https://www.youtube.com/watch?v=Y3QiLfUGkBA | Opened; frames after 0:20 did not decode in headless mode, so nothing from it is used |
| S23 | https://www.youtube.com/watch?v=hKOMA8AzH3g ("How to Use Google Calendar: A Step-by-Step Guide for Beginners (2026)", Kimbley IT, published 5 Aug 2026, Workspace account). Frames at 0:29, 2:38, 2:42, 2:44, 4:05, 4:40, 5:18, 5:41, 9:17, 14:17, 15:53, 16:05, 16:17 | Aug 2026 web UI: world clock and week-number badge, guest busy overlay with Suggested times, drag to resize and move a new event, "send invitation emails" prompt, full editor with "Gemini will take meeting notes", calendar options menu, calendar settings page and share dialog, scheduling-window dialog, booking-form "Add an item", appointment popover, 2026 booking page and booking form. Screens 79–81, 85, 105–113 |
| S24 | https://www.youtube.com/watch?v=Lq86M9nWRkI ("How To Reschedule A Meeting In Google Calendar (2026)", 8 Oct 2026). Frames at 0:26, 0:29, 0:42 | Drag an existing event, "Would you like to send update emails to existing Google Calendar guests?", "Event rescheduled to Oct 9, 12:00am · Undo". Screens 82–84 |
| S25 | https://www.youtube.com/watch?v=70c5aKPjx-U ("How to Delete Recurring Events in Google Calendar (Full Guide)", 29 Sep 2025). Frames at 1:05, 1:15, 1:45 | Event popover with "Invite via link" and "Delete event" tooltip, "Delete recurring event" dialog, "Event deleted · Undo". Screens 86–88 |
| S26 | https://www.youtube.com/watch?v=a-_cHT61fPM ("How to Create an Event That Repeats Every Two Weeks…", 7 Nov 2026). Frame at 1:06 | "Custom recurrence" dialog (dark theme, personal account). Screen 89 |
| S27 | https://www.youtube.com/watch?v=qwaxrh1RrGw ("Google Calendar Full Tutorial for Beginners", 28 Nov 2026). Frames at 1:26, 1:38, 2:30, 3:04, 3:14 | Event saved · Undo, repeat menu in the full editor, Keyboard shortcuts dialog, Settings > General, Time zone settings. Screens 90–94 |
| S28 | https://www.youtube.com/watch?v=J7WdabtmVgc ("How To Search In Google Calendar (2026)", 10 Oct 2026). Frames at 0:20, 0:36, 0:44, 0:58 | Month view with timed events, search suggestions, results page, advanced filters. Screens 95–98 |
| S29 | https://www.youtube.com/watch?v=qey4D-LcoP8 ("How To Get Year View In Google Calendar", 10 Sep 2025). Frames at 1:00, 1:24 | View menu and Year view in dark theme. Screens 67, 74, 99 |
| S30 | https://www.youtube.com/watch?v=hYBTLUPADxI ("How to Print Calendar Views in Google Calendar (Updated 2026)", 2 Aug 2026). Frames at 0:18, 0:44, 0:56 | Month view with "2 more" and the view menu, Settings gear menu, Print preview. Screens 100–102 |
| S31 | https://www.youtube.com/watch?v=lVhbvsKqAnE ("How to Set Up an Out of Office Block in Google Calendar (Full 2026 Tutorial)", 14 Nov 2026). Frames at 0:30, 0:56 | Personal account, dark theme: quick create offers only Event, Task, Appointment schedule (the creator used an ordinary event); time drop-down in 15-minute steps. Screens 103–104 |
| S32 | https://www.youtube.com/watch?v=cpjuFrOuj44 ("How to Use the Google Calendar App [2026 Full Guide]", 6 Oct 2026). Frames at 0:24, 0:48, 1:28, 1:52, 2:40 | Android app 2026: drawer, month, full-screen create, event detail from a Gmail reservation. Screens 114–118 |
| S34 | Signed-in check in the owner's Google Calendar (personal account), 21 Dec 2026, look only: an event was drafted and closed without saving. Screenshots are stored outside git in research-private/ | CAL-224 drag-to-create popover; CAL-225 Find a time tab; no Suggested times tab on a personal account |
| S33 | https://www.youtube.com/watch?v=Jr8VWzCuivY ("How to Use Gemini AI with Google Calendar (Working 2026 Guide)", 25 Nov 2026). Frame at 3:15 | Gemini app (gemini.google.com) with the Google Calendar connector creating an event; not Calendar's own side panel. Screen 119 |

Not used: the help centre's own animations (they are grey wireframes without real labels), and anything from memory. Where this file states something from memory it says "unverified".

---

## 3. Screen-by-screen walkthrough (web)

### 3.1 Application frame: top bar, side panel, right rail

**How you get there.** `calendar.google.com` opens the last view used (help S6: "it becomes your default view"). The URL encodes the view and date, for example `calendar.google.com/calendar/u/0/r/week/2025/9/2` (visible in the browser address bar of the walkthrough frame, screen 67; low resolution).

![Week view, light theme, full frame](img/calendar-21-web-week-light.png)
*Screen 21. Current web UI (Google Play Chromebook screenshot, S3). Proves the whole frame: top bar, left side panel, week grid, right rail.*

![Top bar crop](img/calendar-69-crop-web-top-bar.png)
*Screen 69. Crop of screen 21 (Google Play mock): the top bar, including a circled-check icon whose purpose is unconfirmed; it still appears in some 2026 frames (screens 100–103) and not in others.*

![Top bar, December 2026, with the Gemini button](img/calendar-120-crop-web-topbar-dec-2026-gemini.png)
*Screen 120. Crop of screen 75 (Workspace Updates, 14 Dec 2026): Search, Help, Settings, "Week ▾", Calendar | Tasks toggle, the four-colour Gemini sparkle, apps grid, account badge.*

![Week view, August 2026, with world clock](img/calendar-111-web-aug-2026-week-world-clock.png)
*Screen 111. S23 frame at 0:29 (Aug 2026, Workspace account): "August 2026 Week 32" badge; the side panel shows a world clock ("Austria Time 3:57pm, India Time 7:27pm, China Time 9:57pm" with day/night icons) above "Meet with..."; a working-location chip "Office" and a "1 pending task" chip in Monday's all-day row.*

**Top bar, left to right** (screens 21, 69; height about 64 px at 1× judging by the 2489-px-wide image):
1. Hamburger icon: collapses or expands the left side panel.
2. Product mark: a calendar tile that shows **today's date number** (it reads "18" on 18 January in screen 21 and "20" on the 20th in screen 77), then the word "Calendar".
3. **Today**: outlined pill button. Returns the grid to the range that contains today.
4. **‹ ›**: previous and next range (day, week, month or year depending on the view).
5. **Range title**: "January" when the visible week sits inside one month; when the range crosses months the title becomes a span such as "Nov – Dec 2026" (screen 50) or "Aug – Sep 2025" (screen 67).
6. Right side (current, December 2026, screen 120): Search (magnifier), Help (?), Settings (gear), the **view switcher** pill, a two-segment Calendar | Tasks toggle, a **Gemini** sparkle button, the Google apps grid, and the account badge. A circled-check icon sits between Search and Help in some accounts or states (screen 21; 2023 posts; screens 100–103, Jul–Oct 2026) and is absent in others (screens 67, 82–98, 110–111, 120); its purpose is not confirmed. The **Gemini** button appears only in the December 2026 Workspace frames (screens 50, 75, 120), so treat it as present where Gemini in Calendar is available (Workspace, rolling out late 2026). In tutorial frames, the "Ask Gemini" and "Ask Google" buttons at the far top right belong to the Chrome browser, not to Calendar, and the numbered captions burned into some videos are not Calendar UI. Personal (non-Workspace) accounts show a filled **Upgrade** button before the apps grid (screens 98, 100, 103). Workspace accounts can show a week-number badge beside the title ("August 2026 Week 32", screen 111). Description of screen 21 for reference: the **view switcher** pill ("Week ▾", "Day ▾", "3 days ▾"), a two-segment toggle (calendar icon | check icon) that switches between the Calendar grid and the full-screen Tasks view (screen 64 shows the check segment selected and the Tasks layout), the Google apps grid, and the account or organisation badge with avatar.

![Side panel crop](img/calendar-70-crop-web-side-panel.png)
*Screen 70. Crop of screen 21: the left side panel.*

![Create drop-down, full frame](img/calendar-68-web-create-dropdown.png)
*Screen 68. 2025 walkthrough frame (S20): the Create caret open with Event, Task, Appointment schedule. Screen 73 is the crop.*

**Left side panel, top to bottom** (screens 21, 70, 51):
- **+ Create ▾**: a raised rounded button with a plus and a caret. The caret opens a menu: **Event**, **Task**, **Appointment schedule** (screens 68, 73).
- **Mini month**: "January 2027" with ‹ › arrows; weekday initials (M T W T F S S when the week starts on Monday); days of adjacent months in grey; today in a filled blue circle (screen 70).
- **Meet with...** heading with a **Search for people** field (people icon). After choosing a person, the person appears as a removable chip with an × and an outline in the colour their calendar takes in the grid (screen 20 shows "Raymond Santos ×" with a red outline and his events in red).
- **Booking pages** section with "+" and a collapse caret, listing pages such as "30 min with Lori" with a "New" badge (screen 51, Aug 2025).
- **Time insights** (work accounts): collapsible; shows the range ("Jan 18 – 22, 2027"), "18 hr in meetings (avg: 12 hr)", a segmented bar whose first segment carries a headphones icon (focus time), and a **More insights** pill button with a trend-line icon (screen 70).
- **My calendars** (collapsible): one row per owned calendar with a checkbox filled in that calendar's colour: "Work", "Personal", "Tasks" (screen 70); "Birthdays" also appears (screen 39).
- **Other calendars** with **+** (add) and a collapse caret: "Holidays", people's calendars ("Raymond Santos" checked red; "Janice Castro" unchecked, shown as an empty box outlined in its colour) (screens 21, 22).

**Right rail** (screen 21): icons for Keep (yellow bulb), Tasks (blue check), Contacts (people), Maps (pin), a divider, a **+** for add-ons, and at the bottom right a **›** chevron that hides the rail.

States and density:
- Unchecking a calendar hides its events from the grid (help S6, S13; screen 20 shows Raymond's calendar checked and his column present). 
- The frame follows the Appearance setting (section 3.13); screens 19 and 33 show the dark theme of the same frame.

### 3.2 Week view (default work view)

![Week header and all-day row crop](img/calendar-72-crop-web-week-header-allday.png)
*Screen 72. Crop of screen 21: day headers, time-zone label, all-day row with a multi-day bar and an out-of-office column.*

Layout (screens 21, 72):
- **Day headers**: three-letter day name above a large date number ("MON 18"). Today's day name is blue and its number sits in a filled blue circle.
- **Time-zone label** at the left of the all-day row ("GMT+01"). With extra time zones the gutter shows one column of hour labels per zone, headed "PST BST CET" (screen 46).
- **All-day row**: all-day and multi-day items as bars. "Zürich design days" spans Monday to Tuesday as one bar (screen 72). An **Out of office** all-day item shows an icon and the label, and shades the whole day column (light blue in screen 21; light red when the out-of-office entry is in a red calendar, screen 22).
- **Hour gutter**: "7 AM", "8 AM"... The grid opens scrolled to the working day; earlier hours are reached by scrolling (screen 20 starts at 5 AM; screen 21 at 7 AM).
- **Now line**: a red horizontal line with a red dot at the left, drawn across today's column only in Week view (screen 21) and across all columns in side-by-side Day view (screen 20).
- **Event blocks**: rounded rectangles filled with the event or calendar colour, white text. Line 1 bold title; line 2 time ("7 – 9 AM"); line 3 location ("Zürich ZRH", "Meeting room 4a"). Short events collapse to one line: "Project update, 10 AM" (screen 21).
- **Tasks in the grid** show a circled-check icon before the title and use a darker indigo: "Finalize presentation, 10:30 AM" (screen 21).
- **Overlapping events** sit side by side, each narrower (screen 22: "Project update" and a red "Project update, 10–10:30" overlap on Monday).
- **Outside working hours** is drawn with diagonal hatching (screens 20 and 22: early morning and evening hatched; in screen 20 each person's column has its own hatched hours).
- **Unanswered invitation**: an event drawn with a white fill and a coloured outline and coloured text ("Marketing recap, 10 – 11 AM", screen 22). That this style means "not yet responded" is from memory (unverified).
- **Weekends**: screen 21 shows a five-day week (Mon–Fri). The view menu has "Show weekends" (screen 52).

![Week view in the public embed, with today and the all-day row collapsed](img/calendar-27-embed-week-today-allday-collapsed.png)
*Screen 27. Live embed, week of 20 December 2026 in IST (S2). Today (Sun 20) in a blue circle with a blue day name; the red now line at about 3:20 PM on today's column only; the all-day row collapsed showing one chip and "3 more" on Thursday and Friday; a "⌄" control at the left of the all-day row.*

![All-day row expanded in the embed](img/calendar-28-embed-week-allday-expanded.png)
*Screen 28. Live embed after clicking "3 more" (S2): the all-day row grows to show every all-day item (three per day here) and the control flips to "⌃". The control's accessible name is "Expand all-day section".*

Interactions confirmed by screenshots:
- Clicking an empty slot opens the quick-create popover anchored beside the grid, with a provisional block drawn in the slot (screens 22, 39).
- Clicking an event opens the event detail popover (section 3.6; screen 57 and the embed bubble in screen 05).
- Right-clicking an event opens a context menu (section 3.6, screen 55).
- Clicking "N more" in the all-day row expands the row (screen 28).

Direct manipulation (2025–2026 frames):

![Resize a new event by its bottom edge](img/calendar-79-web-drag-resize-new-event.png)
*Screen 79. S23 frame at 2:42: with the quick-create popover open, hovering the bottom edge of the provisional block shows a vertical resize cursor; the guest's busy blocks are drawn in purple beside it.*

![Move a new event](img/calendar-80-web-drag-move-new-event.png)
*Screen 80. S23 frame at 2:44: dragging the provisional block shows a four-way move cursor and the popover hides while dragging; in the next captured frame the block sits at 12:30.*

![Drag an existing event](img/calendar-82-web-drag-existing-event.png)
*Screen 82. S24 frame at 0:26 (Oct 2026): grabbing an existing event ("Remittance 12:30 – 1:30am") shows the four-way move cursor on the block.*

![Send update emails prompt](img/calendar-83-web-send-update-emails-dialog.png)
*Screen 83. S24 frame at 0:29: dropping an event that has guests opens a modal "Would you like to send update emails to existing Google Calendar guests?" with a text area "Add an optional message for all guests", a help icon, and Cancel / Don't send / Send.*

![Rescheduled snackbar with Undo](img/calendar-84-web-rescheduled-undo-snackbar.png)
*Screen 84. S24 frame at 0:42: after the move a dark snackbar at the bottom of the grid reads "Event rescheduled to Oct 9, 12:00am" with **Undo** and ×.*

Keyboard shortcuts are in section 3.20.

### 3.3 Day view and side-by-side Day view

![Day view with another person's calendar side by side](img/calendar-20-web-day-side-by-side.png)
*Screen 20. Current web UI (S3). Day view with "Meet with... Raymond Santos" chosen: one column per person, each headed by name and avatar; red now line across both columns; hatched non-working hours per person; the chosen person's events in red.*

- Day view shows one date column. With "Meet with..." people chosen, or with the setting "View calendars side by side in Day View" (help S12), each calendar gets its own column headed by the person's name and avatar (screen 20).
- The all-day bar sits only in the column of the calendar that owns it (screen 20: "Zürich design days" only under Camille Walsh).
- Grey blocks with no text appear in the shared columns at 1:30 PM (screen 20); their meaning is not stated in any source (unverified; probably busy time without details).

![Guest busy time overlaid while creating](img/calendar-81-web-guest-busy-overlay-suggested-times.png)
*Screen 81. S23 frame at 2:38: after adding a guest in quick create, the guest's busy time is drawn in the grid as purple "Busy" blocks, the guest row shows a warning icon with "Busy conflict", and the popover offers "Find a time" and "Suggested times".*

### 3.4 Custom range views: 3 days, 4 days, 7 days

![3-day view, dark theme](img/calendar-19-web-3day-dark.png)
*Screen 19. Current web UI in dark theme (S3). View switcher reads "3 days"; three day columns Mon 18 – Wed 20.*

- The view menu's last range item is a custom number of days whose label follows the setting: "7 days" (screen 52), "4 days" (screen 74) or "3 days" (screen 19), all bound to the **X** key.
- In dark theme the page background is near-black, panels dark grey, event blocks keep saturated colours with dark-on-light legibility kept (screens 19, 33).

### 3.5 View menu

![View menu with shortcut letters and toggles](img/calendar-52-web-view-menu-shortcut-letters.png)
*Screen 52. Workspace Updates, 3 Oct 2023 (S19). Open view menu: Day D, Week W, Month M, Year Y, Schedule A, 7 days X; then check items "Show weekends", "Show declined events", "Show appointment schedules".*

![Dark theme view menu, full frame](img/calendar-67-web-dark-view-menu-4days.png)
*Screen 67. 2025 walkthrough frame (S21): dark-theme Week view with the view menu open; range title "Aug – Sep 2025". Screen 74 is the crop.*

![Dark theme view menu, 2025](img/calendar-74-crop-web-dark-view-menu.png)
*Screen 74. Crop of a 2025 walkthrough frame (S21), dark theme: Day D, Week W, Month M, Year Y, Schedule A, 4 days X; Show weekends, Show declined events, Show completed tasks, Show appointment schedules, each ticked.*

- The menu lists the views with their single-letter shortcut right-aligned in grey.
- A divider separates the four display toggles; each shows a tick when on.
- Year view (Y) shows twelve small month grids in four columns and three rows, with today circled; the title becomes the year ("2025") and the view pill reads "Year" (screen 99).

![Year view](img/calendar-99-web-year-view-dark.png)
*Screen 99. S29 frame at 1:24 (Sep 2025, dark theme): Year view.*

### 3.6 Event detail popover, context menu and RSVP

![Event detail popover with join method banner](img/calendar-57-web-event-detail-join-method.png)
*Screen 57. Workspace Updates, 10 Aug 2022 (S19). Event detail popover.*

Popover layout (screens 57, 65, 45):
- **Header icons** at the top right: Edit (pencil), Delete (trash), Options (⋮), Close (×).
- Colour square and **title** ("Weekly update"), then "Wednesday, January 22 · 5–6 PM", then the recurrence summary "Repeats weekly on Wednesday".
- **Join with Google Meet** filled button with the meeting link under it and a copy icon at the right.
- **Join by phone** with the dial-in number and PIN; **More phone numbers**.
- **Take meeting notes** link with the hint "Start a new document to capture notes".
- Room ("Meeting room 4a").
- **Guests**: "6 guests" with the tally "3 yes, 1 no, 2 maybe", and two icons at the right: chat with guests and email guests. Under it each guest with avatar, an RSVP badge on the avatar (green tick = yes, red × = no), "Organizer" under the organiser, the guest's working location under the name ("Home", "CH-ZRH-EURA") with a small icon showing how they join (camera = virtually, building = in a room), and a decline reason ("Declined because I am out of the office").
- Description text, attachment chips ("Document", "Preso"), reminder ("10 minutes before") and the calendar owner (screen 65).
- **Footer**: "Going?" with **Yes** (split button with ▾), **No**, **Maybe**, and a ⌃ that expands more options.
- An assistive banner can appear under the footer: "Calendar set your join method to In a meeting room because your working location is CH-ZRH-EURA" with **Got it** (screen 57).

![Event popover with Invite via link](img/calendar-88-web-event-popover-invite-via-link.png)
*Screen 88. S25 frame at 1:05 (Dec 2025): a repeating event's popover with a header illustration, "Daily" under the time, an "Invite via link" pill, "30 minutes before" and the calendar name; hovering the trash icon shows the tooltip "Delete event".*

![Delete recurring event dialog](img/calendar-86-web-delete-recurring-scope-dialog.png)
*Screen 86. S25 frame at 1:15: deleting a repeating event asks "Delete recurring event" with radio buttons This event / This and following events / All events, and Cancel / OK.*

![Event deleted snackbar](img/calendar-87-web-event-deleted-undo-snackbar.png)
*Screen 87. S25 frame at 1:45: "Event deleted · Undo · ×" snackbar.*

![Large event: thousands of guests](img/calendar-65-web-large-guest-list.png)
*Screen 65. Workspace Updates, 10 Nov 2023 (S19). Guest summary "2234 guests · 123 yes, 99 no, 2012 awaiting" and a group "EMEA Cloud Team" shown as one row.*

![Yes split-button menu](img/calendar-58-web-rsvp-yes-split-menu.png)
*Screen 58. Workspace Updates, 10 Aug 2022 (S19). The ▾ beside Yes opens: "Yes, in a meeting room — Automatically change how I join if my working location changes", "Yes, in a meeting room", "Yes, joining virtually".*

![Options menu of an event](img/calendar-45-web-event-detail-more-menu.png)
*Screen 45. Workspace Updates, 18 Aug 2026 (S19). ⋮ menu in the event popover: Print, Duplicate, Copy to Marketing calendar, Publish event, Report as spam, Block 222larabrown@gmail.com.*

![Block user confirmation](img/calendar-78-web-block-user-dialog.png)
*Screen 78. Workspace Updates, 18 Aug 2026 (S19). "Block user" dialog with the address, an explanation that the event is deleted and future invitations from that person are not shown, Cancel and Block.*

![Right-click menu on an event](img/calendar-55-web-right-click-menu.png)
*Screen 55. Workspace Updates, 16 Aug 2022 (S19). Right-click on an event in the grid: "Going?" with Yes, Yes in a meeting room, Yes joining virtually, No, Maybe; Join meeting; Remove; colour labels (Important, Personal, Strategy 2022, +) and a row of colour dots.*

![Email guests dialog](img/calendar-48-web-email-guests-dialog.png)
*Screen 48. Workspace Updates, 19 Nov 2026 (S19). "Email guests": checkboxes Yes (1), No (1), Awaiting response (1), Send copy to me; guest chips; "Email calendar delegates instead"; Cancel; Compose in Gmail.*

The embed's read-only version of the popover:

![Embed event bubble](img/calendar-05-embed-event-bubble.png)
*Screen 05. Live embed (S1): clicking "Dussehra" opens a card with colour square, title, "Tuesday, October 20", a description line "Public holiday", a close ×, and two actions: "More details" (opens the event in a new tab) and "Copy to my calendar". The clicked chip darkens and gains a shadow while the card is open.*

### 3.7 Quick-create popover (all six entry types)

![Quick create popover filled](img/calendar-22-web-quick-create-popover.png)
*Screen 22. Current web UI (S3). Quick-create popover over the Week view.*

![Quick create fields crop](img/calendar-71-crop-web-quick-create-fields.png)
*Screen 71. Crop of screen 22.*

**How you get there.** Click an empty slot, press **c**, or click **+ Create** (help S5, S7). The popover floats over the grid near the slot, has a drag handle ("=") at the top left so it can be moved, and a close × (screen 71).

Controls in order (screen 71):
1. **Title**: "Add title" placeholder, large type with an underline.
2. **Type tabs** as tonal chips: **Event | Task | Out of office | Focus time | Working location | Appointment schedule**. The selected tab has a light blue fill. (The order was different in October 2024: Event, Focus time, Out of office, Working location, Task, Appointment schedule, screen 32. Personal accounts show fewer tabs; a 2021 personal example shows Event, Out of office, Task, Reminders in screen 62.)
3. **When**: clock icon, "Wednesday, January 20   9:00am – 9:30am"; second line "Time zone · Does not repeat" (both are links that open the time-zone dialog and the recurrence menu).
4. **Find a time** (tonal button) and **Suggested times** (button with a clock icon).
5. **Guests**: people icon, "Add guests" field; the list shows the organiser ("Camille Walsh · Organizer") and added people; **Guest permissions** collapsed, with the summary "Modify event · Invite others · See guest list" and a ⌄.
6. **Conferencing**: Meet icon, **Join with Google Meet** filled button, the link, and icons copy, settings, ⌄ and × (remove conferencing).
7. **Add rooms**, **Add location**.
8. **Add description or attachments**.
9. **Calendar row**: calendar icon, owner name with a colour dot ("Lori Cole ●"), and the summary "Busy · Default visibility · Notify 10 minutes before".
10. Footer: **More options** (text button, opens the full editor carrying over what was typed) and **Save** (filled).

![Quick create empty, light](img/calendar-32-web-quick-create-empty-light.png)
*Screen 32. Workspace Updates, 23 Oct 2024 (S19). Empty popover: rows "Add guests", "Add Google Meet video conferencing", "Add rooms or location", "Add description or attachments".*

![Quick create empty, dark](img/calendar-33-web-quick-create-empty-dark.png)
*Screen 33. Same post, dark theme of the same popover.*

![Task tab](img/calendar-39-web-quick-create-task-tab.png)
*Screen 39. Workspace Updates, 17 Nov 2025 (S19), frame at 3 s. Task tab selected: title "Finalize presentation", "Monday, January 20 11:00am – 11:30am", "Does not repeat", "Add description", "Lori Cole ● Free · Private · Do not disturb is OFF", Save. A provisional task block appears in the grid at 11 AM.*

![Out of office / Focus time](img/calendar-59-web-focus-time-form.png)
*Screen 59. Workspace Updates, 28 Jun 2023 (S19). Focus time tab: "Do not disturb — Mute Chat notifications" (ticked, red minus icon), "Automatically decline meetings" (unticked), "Add rooms or location", "Add description or attachments", calendar row "Busy · Default visibility · Notify 10 minutes before", note "Availability might be shown in other Google apps", More options, Save.*

![Working location tab](img/calendar-60-web-working-location-form.png)
*Screen 60. Workspace Updates, 27 Feb 2023 (S19). Working location tab: "Wed, Jan 22 - Wed, Jan 22", "Set repeating locations in settings" (link), "Choose a location" chips Home, Building A, Building B, and "Other locations ▾" opening Another office / Somewhere else.*

![Send invitation emails prompt](img/calendar-85-web-send-invitation-emails-dialog.png)
*Screen 85. S23 frame at 4:05: saving a new event with guests opens "Would you like to send invitation emails to Google Calendar guests?" with Back to editing / Do not send / Send (note: the update prompt in screen 83 says "Don't send"; copy each exactly).*

![Quick create, personal account, dark](img/calendar-103-web-quick-create-personal-dark.png)
*Screen 103. S31 frame at 0:30 (Nov 2026, personal account, dark theme): the tabs are only Event, Task and Appointment schedule (with a "New" badge). The week header shows an alternate (Chinese lunar) calendar date under each day.*

![Event saved snackbar](img/calendar-91-web-event-saved-undo-snackbar.png)
*Screen 91. S27 frame at 1:26: after Save, a snackbar "Event saved · Undo · ×".*

Type-specific rules from help text (S13, S14, S15): focus time can be created only from Day and Week views and needs a start and end time; out of office declines meetings during the period and can be part-day by unticking All day; tasks have a list, an optional deadline and Free/Busy.

### 3.8 Full event editor ("More options")

![Full event editor](img/calendar-35-web-full-event-editor.png)
*Screen 35. Image from the Workspace Updates post of 28 Aug 2026, "Suppress email responses to calendar invitations and updates" (S19), which introduced "Get an email when guests respond". Full-page editor.*

![Full editor, August 2026](img/calendar-105-web-full-editor-aug-2026.png)
*Screen 105. S23 frame at 4:40 (Aug 2026): full editor with "More actions ▾" beside Save, an "RSVP: Yes ▾" chip and "Add note/guests", "Gemini will take meeting notes — Notes and transcript will be shared based on your settings. Manage settings", notification "30 minutes", "Availability might be shown in other Google apps", Guests tab summary "2 guests · 1 yes in a meeting room · 1 awaiting", and Guest permissions checkboxes Modify event / Invite others / See guest list.*

![Repeat menu in the editor](img/calendar-90-web-repeat-menu-full-editor.png)
*Screen 90. S27 frame at 1:38 (Nov 2026): "Does not repeat ▾" opens Does not repeat, Daily, Weekly on Monday, Monthly on the second Monday, Annually on November 9, Every weekday (Monday to Friday), Custom…*

![Custom recurrence dialog](img/calendar-89-web-custom-recurrence-dialog-dark.png)
*Screen 89. S26 frame at 1:06 (Nov 2026, dark theme): "Custom recurrence": Repeat every [1 ▴▾] [week ▾]; Repeat on S M T W T F S toggles with Tuesday selected; Ends: Never / On [Jan 26, 2027] / After [13 occurrences]; Cancel / Done. A later frame of the same video shows the repeat chip reading "Every 2 weeks on Tuesday".*

![Time drop-down](img/calendar-104-web-full-editor-time-picker-dark.png)
*Screen 104. S31 frame at 0:56: the start-time field opens a scrolling list in 15-minute steps.*

Layout (screen 35):
- **Header**: × (close, back to the grid), title in large type ("Marketing team all-hands") with an underline, **Save** filled button; Help and apps icons at the right.
- **Date row**: start date "Jan 21, 2021", start time "3:30pm", "to", end time "4:00pm", end date "Jan 21, 2021", **Time zone** link.
- **All day** checkbox and **Does not repeat ▾**.
- Left column tabs: **Event details | Find a time**.
- Event details: Meet block (Join with Google Meet, link, copy, settings, ⌄, ×); "Use Gemini to take meeting notes" with a toggle; **Add location**; notification row **Notification ▾ | 5 | minutes ▾ | ×** with **Add notification**; calendar picker **Lori Cole ▾** with a colour picker ▾; **Busy ▾**, **Default visibility ▾** with a help icon; checkbox **Get an email when guests respond** with help icon; description editor with toolbar (Drive attach, Bold, Italic, Underline, numbered list, bulleted list, link, remove formatting), a **Create meeting notes** chip and the "Add description" placeholder.
- Right column tabs: **Guests | Suggested times | Rooms**. Guests tab: "Add guests" field; organiser; a group row "Marketing team (42) ▾" that expands; each person with their working location under the name ("Home", "CH-ZRH-GAMMA") and a status emoji where set.

![Rooms tab](img/calendar-49-web-rooms-tab-filter.png)
*Screen 49. Workspace Updates, 11 Dec 2026 (S19). Rooms tab: "Search room or resource"; building heading "CH-ZRH-EURG" with filter chips (capacity "2 ▾", video, filter ▾) and an open filter menu (Floor ▸, Chromebook, Dual Screen, External Guests, GEMS Managed, Ionic GVC, No Phone); rooms listed as "Stockel 2-B · 6 · GVC"; "Show other rooms".*

![Event time zone dialog](img/calendar-42-web-event-time-zone-dialog.png)
*Screen 42. Workspace Updates, 16 Mar 2026 (S19). "Event time zone": checkbox "Use separate start and end time zones"; "Event start time zone" search field with clear ×; results "Mountain View, CA, USA — Pacific Time - Los Angeles (GMT-08:00)" and others; swap icon; OK.*

![Colour and label picker](img/calendar-43-web-color-label-picker.png)
*Screen 43. Image from the Workspace Updates post of 17 Jun 2026, "Custom event colors" (S19); that post also adds up to 200 custom colours with a colour picker, which this image does not show (U-24). Labels were extended to more users on 28 Jan 2026. Colour picker opened from the calendar row: named labels (Project Omega ✓, Team meetings, Team leads, Project Alpha) with an edit pencil, a palette of about 17 colour dots, and "Default".*

Find a time grid, "Suggested times" content, the "Send update emails to guests?" prompt and the edit-scope dialog for repeating events are described in help text but no screenshot was obtained (6.2).

### 3.9 Month view and the "N more" overflow

![Month view in embed](img/calendar-01-embed-month-holidays.png)
*Screen 01. Live embed, August 2026, IST (S1).*

![Month view with overflow](img/calendar-29-embed-month-n-more.png)
*Screen 29. Live embed, December 2026, short viewport (S2): when a day has more items than fit, the cell shows the ones that fit and a "2 more" link.*

![More popover](img/calendar-30-embed-month-more-popover.png)
*Screen 30. Live embed after clicking "2 more" (S2): a card anchored on the day, headed "THU 24" with ×, listing every item for that day as chips.*

- Month grid with as many week rows as the month spans (five or six; screens 05 and 98 show five); day names "SUN" … "SAT" in the first row's cells, each cell headed by its date; the first day of a month reads "Aug 1" and "Sep 1" (screen 01), "Oct 1" (screen 04), "Dec 1" and "Jan 1" (screen 29).
- Today is a filled blue circle on the date (screen 29: "20").
- All-day items are full-width coloured chips; text that does not fit is cut at the cell edge without ellipsis (screen 04 "Mahatm…", screen 01).
- In the signed-in web app, timed events in Month view are a coloured dot, the start time and the title on one line ("● 11:45am Check up"), while all-day events are filled bars (screen 98). Overflow shows "2 more" (screen 102).

![Web Month view](img/calendar-98-web-month-view-timed-events.png)
*Screen 98. S28 frame at 0:20 (Oct 2026): Month view, signed in.*

![Month view with 2 more and the view menu](img/calendar-102-web-month-view-menu-2more.png)
*Screen 102. S30 frame at 0:18 (Jul 2026): Month view with "2 more", a "5 pending tasks" chip, a faded completed task ("Sales Report", Thu 9), and the view menu open (Day D, Week W, Month M, Year Y, Schedule A, 4 days X; Show weekends, Show declined events, Show completed tasks).*

### 3.10 Schedule (agenda) view

![Schedule view in embed](img/calendar-03-embed-agenda.png)
*Screen 03. Live embed, Schedule mode from today (S1). Each date with events is a row: large day number, "DEC, SUN" label, then each item with "All day" (or the time) and the title. The calendar name and response ("Calendar: Holidays in India, Accepted") exist only in the accessible label read from the page, not on screen. Days without events are skipped except today, which always shows. The title reads "Dec 2026 – Jun 2027".*

### 3.11 Date navigation: title drop-down and mini month

![Title drop-down mini month](img/calendar-06-embed-title-minimonth.png)
*Screen 06. Live embed (S1): clicking "October 2026 ▾" opens a mini month with its own ‹ ›, S M T W T F S initials, a six-row grid including days of adjacent months, and a focus ring on the selected date. Picking a date jumps the grid there.*

![Embed toolbar view menu](img/calendar-07-embed-view-menu.png)
*Screen 07. Live embed: view menu with Schedule, Week, Month (the embed offers three views).*

![Embed calendar picker](img/calendar-08-embed-select-calendar-menu.png)
*Screen 08. Live embed with five calendars (S2): the calendar icon opens a checklist (Holidays in India, Hindu Holidays, Muslim Holidays, Christian Holidays, Holidays in United States); the boxes are ticked for shown calendars (unticking was not tested).*

### 3.12 Time zones

![Three time zones](img/calendar-46-web-three-time-zones.png)
*Screen 46. Workspace Updates, 25 Sep 2026 (S19). Week view with three hour columns in the gutter labelled PST, BST, CET.*

![View in another time zone](img/calendar-50-web-view-in-another-time-zone.png)
*Screen 50. Workspace Updates, 14 Dec 2026 (S19), frame at 10 s. Clicking the gutter's time-zone control opens "View your calendar in another time zone" with the note that it only changes the current view, a search field ("chicago") and city results.*

![Time zone saved toast](img/calendar-75-web-time-zone-saved-toast.png)
*Screen 75. Same post, frame at 15 s: the grid re-labels and a dark toast "Time zone saved" with × appears at the bottom.*

### 3.13 Settings, appearance and sharing

![Settings: sharing permissions](img/calendar-34-web-settings-share-permissions.png)
*Screen 34. Workspace Updates, 7 Jul 2026 (S19).*

Settings page layout (screen 34):
- Header "← Settings" with the apps grid and account badge.
- Left navigation: **General**, **Add calendar ▾**, **Import & export**; heading **Settings for my calendars** with each owned calendar (colour dot + name); the selected one ("Work") expands to: Calendar settings, Access permissions for events, Share with specific people, Event notifications, All-day event notifications, Other notifications, Integrate calendar, Remove calendar. Then Birthdays, Personal, and **Settings for other calendars**.
- Content pane scrolls; checkboxes "Make available for Google.com" with "See all event details ▾" and "Show calendar info in other Google apps, limited by calendar access permissions".
- **Share with specific people** dialog: explanation that some options may be turned off by the administrator; person chips; **Permissions** drop-down with five levels: **See only free/busy (hide details)**, **See all event details**, **Make changes (see private events as free/busy)**, **Make changes and see all event details**, **Make changes and manage sharing**.

![Access permissions and Shared with list](img/calendar-76-web-settings-access-permissions.png)
*Screen 76. Workspace Updates, 4 Feb 2025 (S19). "Access permission for events": "Make available to public" and "Make available for Google.com" each with a level drop-down ("See only free/busy (hide details)"); a read-only notice "You do not have permission to edit access for this calendar"; "Shared with" list: each person with avatar, name, email and their level ("Make changes and manage sharing", "Make changes to events").*

![Event duration and buffer](img/calendar-47-web-settings-duration-buffer.png)
*Screen 47. Workspace Updates, 16 Nov 2026 (S19). Calendar setting "Event duration & buffer": "Duration 30 minutes ▾", "Buffer Start 5 minutes later ▾".*

![Appearance dialog](img/calendar-44-web-appearance-density.png)
*Screen 44. Workspace Updates, 29 Jul 2026 (S19). "Appearance": three thumbnails with radios Light / Dark / Device default; "Color set: Modern (with white text)"; "Information density" open with Responsive to your screen, Comfortable, Compact.*

![Settings > General: event settings](img/calendar-93-web-settings-general-event-settings.png)
*Screen 93. S27 frame at 3:04 (Nov 2026): Settings left nav General (Language and region, Time zone, World clock, Event settings, Notification settings, View options, Google Workspace smart features, Keyboard shortcuts, Offline), Add calendar ▾, Import & export; Event settings: "Default duration 60 minutes ▾", "Speedy meetings — End 30 minute meetings 5 minutes early and longer meetings 10 minutes early", default guest permissions (Modify event, Invite others, See guest list), "Add invitations to my calendar: Only if the sender is known ▾", "Let others see all invitations if they have permission to view or edit my events", "Automatically add Google Meet video conferences to events I create"; Notification settings with "Notifications ▾" and "Play notification sounds". Per help 19029742 and the 16 Nov 2026 post, Default duration and Speedy meetings move from here into each calendar's "Event duration & buffer" (screen 47), rolling out from 11 Dec 2026.*

![Settings > Time zone](img/calendar-94-web-settings-time-zone.png)
*Screen 94. S27 frame at 3:14: Language and region (Language, Country, Date format 12/31/2026, Time format 1:00pm); Time zone: "Ask to update my primary time zone to current location", primary zone "(GMT-05:00) Eastern Time - New York" with × and a "Label" field, "Show additional time zones"; World clock below.*

![Calendar options menu in the side panel](img/calendar-112-web-calendar-list-options-menu.png)
*Screen 112. S23 frame at 5:18: the ⋮ beside a calendar in "My calendars" opens "Display this only", "Settings and sharing" and a colour palette with a "+" for a custom colour.*

![Calendar settings and share dialog, August 2026](img/calendar-113-web-share-permission-levels-2026.png)
*Screen 113. S23 frame at 5:41: a calendar's settings page (Name, Description, Time zone, "Set my primary time zone", Owner, Organisation, "Export calendar"; sub-nav Calendar settings, Shared with, Access permissions for events, Event labels, Event notifications, All-day event notifications, Other notifications, Integrate calendar, Delete calendar) with the "Share with specific people" dialog and its permission list open.*

Sharing wording: screens 34 (Jul 2026) and 113 (Aug 2026) read "See all event details" and "Make changes and see all event details"; help 37082 (checked 20 Dec 2026) reads "See event details" and "Make changes and see event details"; screen 76 (Feb 2025) still shows the older "Make changes to events". Treat the help-page wording as current and confirm in the product.

![Settings gear menu](img/calendar-100-web-settings-gear-menu.png)
*Screen 100. S30 frame at 0:44: the gear opens Settings, Trash, Appearance, Print, Get add-ons.*

![Print preview](img/calendar-101-web-print-preview.png)
*Screen 101. S30 frame at 0:56: "Print preview": Print range (from–to dates), Font size, Orientation, "Show events you have declined", "Black and white"; More options: Print descriptions, Print end times, Print attendees, Print your response; live preview on the right; Cancel / Print.*

Help text (S17) adds: Settings > General holds Language and region, Time zone, World clock, Event settings, Notification settings, View options, Working hours & location, Appointment schedules, Keyboard shortcuts, Offline. Colour set can be changed only in the Light background.

### 3.14 Tasks inside Calendar

![Task detail popover](img/calendar-40-web-task-detail-mark-completed.png)
*Screen 40. Workspace Updates, 17 Nov 2025 (S19), frame at 10 s. Clicking a task block opens a popover: title, "Monday, January 20 · 11:00am – 12:00pm", "My Tasks", "Visible to only me", and a tonal **Mark completed** button; header icons edit, delete, close.*

![Task edit expanded](img/calendar-41-web-task-edit-availability.png)
*Screen 41. Same post, frame at 15 s. Task edit: calendar "Lori Cole ▾", list "My Tasks ▾", colour ▾, "Free ▾", "Do not disturb — Mute chat notifications", "Automatically decline meetings — Unavailable for 'Free' time entries" (disabled), "Private ▾" with help icon, Save.*

![Pending tasks](img/calendar-61-web-pending-tasks-popover.png)
*Screen 61. Workspace Updates, 7 Feb 2022 (S19), frame at 3 s. A "5 pending tasks" chip in today's all-day row opens "Pending tasks — In the past 30 days": rows with date (DEC 21), title and repeat rule; hover shows edit and a ✓ with tooltip "Mark completed". (Help S15 says the current window is 365 days.)*

![Task repeat menu](img/calendar-62-web-task-repeat-menu.png)
*Screen 62. Workspace Updates, 7 Dec 2021 (S19). Recurrence menu: Does not repeat, Daily, Weekly on Wednesday, Monthly on the third Wednesday, Annually on April 21, Every weekday (Monday to Friday), Custom… The options are generated from the chosen date.*

![Tasks full screen](img/calendar-64-web-tasks-fullscreen-empty-list.png)
*Screen 64. Workspace Updates, 16 Nov 2023 (S19), frame at 6 s. Tasks full screen (toggle in the top bar): left nav Create, All tasks, Starred, Lists (Project Acme, Project Phoenix, Planned, Future ideas) with checkboxes, "+ Create new list"; one column per list with "Add a task", tasks with stars and due chips (red "3 days ago"), "Completed (23)"; an empty list shows an illustration with "All tasks complete" and "Nice work!".*

### 3.15 Focus time, out of office, working location

![Focus time block](img/calendar-63-web-focus-time-chip.png)
*Screen 63. Workspace Updates, 20 Oct 2021 (S19). A focus time block shows a headphones icon before the title.*

![Working location in the week](img/calendar-77-web-working-location-week.png)
*Screen 77. Workspace Updates, 7 Jul 2023 (S19), older visual style. Working location shown as a thin chip above the all-day row ("⌂ Home") and as a part-day block ("Office") down the column; the editor "Working location: Office" with tabs Event, Focus time, Out of office, Working location; "Tuesday, January 21 11:00am – 6:00pm", "Does not repeat", "Choose a location" chips Home, Office, ⊕.*

Out of office in the grid: screens 21 and 22 (column shading with an icon and "Out of office" label in the all-day row); in the phone month view it spans the week row as "Out of office" (screen 12).

### 3.16 Appointment schedules and the public booking page

![Booking page promo card and sidebar section](img/calendar-51-web-booking-page-card-sidebar.png)
*Screen 51. Workspace Updates, 22 Aug 2025 (S19). A coach-mark popover anchored to the sidebar entry, "Help people book time with you" explaining that Calendar made a booking page from working hours and busy times, with Edit and Preview & share; sidebar section "Booking pages" with "30 min with Lori" and a "New" badge.*

![Appointment schedule side panel](img/calendar-36-web-appointment-schedule-panel.png)
*Screen 36. Workspace Updates, 25 Mar 2022 (S19). Creating a schedule replaces the left panel: "BOOKABLE APPOINTMENT SCHEDULE", title "Free consultation with Janice", "Appointment duration — How long should each appointment last?" with "30 minutes ▾", "Availability" with weekday circles M T W T F S S, one row per day "9:00 AM to 5:00 PM" with ⊕ and copy, "Repeat weekly ▾", "Scheduling window — 60 days to 12 hours before", Next. The grid previews bookable time as hatched light-blue blocks with a calendar icon.*

![Availability repeat menu](img/calendar-53-web-appointment-availability-repeat.png)
*Screen 53. Workspace Updates, 9 Jul 2024 (S19). "General availability — Set when you're regularly available for appointments. Learn more"; "Repeat weekly ▾" open with Does not repeat / Repeat weekly / Custom…; day rows with start – end and three icons (⊘ unavailable, ⊕ add a period, copy to other days); "Sat Unavailable" with ⊕.*

![Calendars and settings section](img/calendar-54-web-appointment-calendars-settings.png)
*Screen 54. Workspace Updates, 30 Jan 2024 (S19). Further sections: time zone "(GMT+02:00) Central European Time - Zurich ▾", "Scheduling window — 60 days to 12 hours before", "Adjusted availability — Change a date's availability", "Booked appointment settings — No buffer time · No maximum bookings per day", "Calendars & settings" with "Check calendars for availability" and a list of calendars to check, "Show all calendars"; header buttons "Take a tour" and "Feedback"; Next.*

![Payments and cancellation](img/calendar-38-appointment-payments-policy.png)
*Screen 38. Workspace Updates, 10 Jul 2023 (S19). "Payments & cancellation policy": "Payments through Stripe", "Require payment when booking", amount and currency, "Manage your payment options in Settings", "Cancellation policy" rich-text box; Back and Save.*

![Public booking page](img/calendar-37-public-booking-page.png)
*Screen 37. Workspace Updates, 25 Mar 2022 (S19). The page a client sees: host avatar and name, title, "30 min appointments", "Google Meet video conference info added after booking", description; "Select an appointment time" with time-zone drop-down; a mini month with bookable days highlighted and today circled; day columns with slot buttons ("2:00 PM"), a dash where a day has no slots, ‹ › to page; footer "Powered by Google Calendar appointment scheduling".*

![Scheduling window dialog](img/calendar-109-web-scheduling-window-dialog.png)
*Screen 109. S23 frame at 9:17 (Aug 2026): "Scheduling window start and end dates": Starts Now / a date; Ends Never / a date; Cancel / Done. Behind it the "Scheduling window" section offers "Available now" or "Start and end dates", "Maximum time in advance that an appointment can be booked [60] days" and "Minimum time before the appointment start that it can be booked". Help 10729749 gives a default minimum lead time of 4 hours.*

![Booking form: add a question](img/calendar-108-web-booking-form-add-question.png)
*Screen 108. S23 frame at 14:17: schedule side panel sections Booking page photo and name, Location and conferencing, Description, Booking form, Payments and cancellation policy, Booking confirmations and reminders. Booking form shows "First name*", "Surname*", "Email address*", "+ Add an item", "Require email verification"; the "Add an item" dialog has "Custom item ▾", a text field, a "Required" checkbox, Cancel / Add item. The grid previews bookable time as light-blue columns divided into slot tiles.*

![Appointment schedule on the grid](img/calendar-110-web-appointment-popover-grid.png)
*Screen 110. S23 frame at 15:53: clicking the schedule on the grid opens a popover: title, "30 min bookable appointments · Weekly on Monday, Wednesday, Thursday, Friday", a tip "Copy link to share this booking page…", Meet, "Booking form — First name · Surname · Email address", "Calendars checked for availability", owner, and Preview / Copy link.*

![Booking page, 2026](img/calendar-106-public-booking-page-2026.png)
*Screen 106. S23 frame at 16:05: the booking page in 2026, opened by its owner, so a banner "Viewing as Lauren Kimbley IT · See what others see" with Edit and Share shows at the top: host, title, "30 min appointments", Meet note; "Select an appointment time" with time zone; mini month with bookable days tinted; day columns with slot pills ("9:00am") and dashes on days without slots; footer "Powered by Google Calendar appointment scheduling" and "Send feedback to Google".*

![Booking form dialog](img/calendar-107-public-booking-form-dialog.png)
*Screen 107. S23 frame at 16:17: picking a slot opens a dialog: title, "Wednesday, 5 August · 11:00 – 11:30am", time zone, Meet note, "Your contact info": First name, Surname, Email address; Cancel / Book.*

The view menu has a toggle "Show appointment schedules" (screen 52); that it hides these blocks is inferred from its name.

### 3.17 Time Insights

![Time Insights panel](img/calendar-56-web-time-insights-panel.png)
*Screen 56. Workspace Updates, 16 Aug 2022 (S19). Right panel "JANUARY 20 – 24 Time Insights" with lock icon (only you can see it): "Time breakdown" with edit pencil; "By type | By color" toggle; donut chart; legend rows with hours (Important 2 hr, Personal 5 hr, Strategy 2022 3 hr, Other 15 hr, Remaining 4.5 hr "Based on your working hours"); "Adjust working hours".*

### 3.19 Search

![Search suggestions](img/calendar-95-web-search-suggestions.png)
*Screen 95. S28 frame at 0:36 (Oct 2026): Search turns the page header into "← Search" with a search field (× clear, ▾ filters); typing shows suggestions: the typed text, then matching events with organiser address and date at the right.*

![Search results](img/calendar-96-web-search-results.png)
*Screen 96. S28 frame at 0:44: Enter replaces the grid with a results list (one row per occurrence: day number, "OCT 2026, SAT", colour dot, "All day" or time, title); the URL is `.../r/search?q=renewal`; clicking a row opens the normal event popover over the list.*

![Search filters](img/calendar-97-web-search-filter-panel.png)
*Screen 97. S28 frame at 0:58: ▾ opens the advanced panel: Search in "Active calendars ▾", What, Who ("Enter a participant, organizer, or creator"), Where ("Enter a location or room"), Doesn't have ("Keywords not contained in event"), Date (From date to To date), Reset / Search.*

Help S16 adds that results are capped at 200 events.

### 3.20 Keyboard shortcuts dialog

![Keyboard shortcuts dialog](img/calendar-92-web-keyboard-shortcuts-dialog.png)
*Screen 92. S27 frame at 2:30 (Nov 2026): "?" opens "Keyboard shortcuts" with a search field and sections: Navigation — Previous period "P or K", Next period "N or J", Today "T", Go to date "G"; Views — Day view "1 or D"; and "View all in help center".*

### 3.21 Gemini

- **Top-bar button** (where Gemini in Calendar is available: Workspace, rolling out late 2026; absent in the Aug 2026 Workspace and Oct–Nov 2026 personal frames): a four-colour sparkle between the Calendar | Tasks toggle and the apps grid (screen 120, Dec 2026). The side panel it opens ("Ask Gemini") was not captured; see U-25.
- **Meeting notes**: the editor shows "Use Gemini to take meeting notes" with a toggle (screen 35) or, once on, "Gemini will take meeting notes — Notes and transcript will be shared based on your settings. Manage settings" (screen 105).
- **Gemini app with the Calendar connector** (outside Calendar):

![Gemini app adds an event](img/calendar-119-gemini-app-calendar-connector.png)
*Screen 119. S33 frame at 3:15 (Nov 2026): in gemini.google.com, "add exam for tomorrow noon 12-3 pm" is answered "I've added the exam to your Google Calendar for tomorrow" with a Google Calendar card "Exam · Mon, Nov 23, 2026, 12:00 PM – 3:00 PM". This is the Gemini app, not Calendar's own panel.*

### 3.18 Public embed (live surface)

![Embed week](img/calendar-02-embed-week.png)
*Screen 02. Live embed, week mode (S1).*

The embed has: Today, ‹ ›, title with ▾ (screen 06), a feedback icon, the calendar picker (screen 08), a print icon, and the view menu (screen 07). Its footer names the calendar, states "Events shown in time zone: (GMT+05:30) India Standard Time - Kolkata", and links "Add to Google Calendar" (screen 01). The embed ignores the browser's dark preference (tested; always light).

---

## 4. Phone and tablet apps

### 4.1 Android phone

![Android schedule view](img/calendar-09-android-schedule-view.png)
*Screen 09. Google Play (S3). Schedule view: top bar ☰, "January ▾", search, a day icon showing "20" (Jump to today), the tasks icon and avatar. Day label "Mon 20" with today circled; all-day items as full-width bars ("Zurich design days (Day 1/2)"); timed events as rounded cards with title and time; a now line with dot between cards; some events carry an illustration banner chosen from the title ("Dinner with Gloria", "Flight to Barcelona"); tasks show a check icon.*

![Android quick create sheet](img/calendar-10-android-quick-create-sheet.png)
*Screen 10. Google Play (S3). Day view; tapping a slot draws a provisional block with drag handles at both ends and raises a bottom sheet with a grab bar, × and Save, title "Raymond/Camille", "Tomorrow · 10–10:30 AM", and guest chips "You" and "Raymond".*

![Android event detail](img/calendar-11-android-event-detail.png)
*Screen 11. Google Play (S3). Full-screen detail: × at top left, edit pencil and ⋮ at top right; colour square, title, date and time, repeat rule; "Join with Google Meet" with share icon; "Join by phone"; "More phone numbers"; room; reminder; "6 guests · 3 yes, 1 no, 2 maybe" with chat and email icons; guest rows; a fixed bottom bar "Yes ▾ | No | Maybe | ⌄".*

![Android month](img/calendar-12-android-month-view.png)
*Screen 12. Google Play (S3), a marketing mock (its today pill is on Mon 20 while Tue is the blue weekday; do not copy that). Month view: Mon–Sun headers with today's weekday in blue, tiny coloured chips with truncated titles, "Out of office" as a thin bar across a week, today's date in a filled circle.*

![Android day, dark](img/calendar-13-android-day-dark.png)
*Screen 13. Google Play (S3). Day view in dark theme.*

![Android navigation drawer](img/calendar-14-android-drawer-views.png)
*Screen 14. Google Play (S3). Drawer from ☰: "Google Calendar" wordmark; views Schedule, Day, 3 Day, Week, Month (each with an icon); Refresh; per account: email, Events and Tasks checkboxes, "Show more"; then the next account.*

![Android widget](img/calendar-26-android-widget.png)
*Screen 26. Google Play (S3). Home-screen widget: "Mon Jan 20", a "+" button and the next events as coloured rows.*

![Android birthday create](img/calendar-66-android-birthday-create.png)
*Screen 66. Workspace Updates, 19 Sep 2024 (S19). Create sheet with type chips Event, Task, Birthday; Birthday fields "Add name", "Add birth date", notifications "1 week before at 9 am" and "On the day at 9 am" each with ×, "Add notification", "Default color"; the saved birthday shows a cake banner, date "14 Oct", notifications, "Only me", calendar "Birthdays".*

Phone navigation rules (help S6, S7): tapping the month name in the top bar drops down a month grid; swiping left/right in it changes month; tapping a date jumps there; the day icon at the top right returns to today; Create is the floating "+" at the bottom right; events can be dragged to a new time on the phone.

### 4.2 iPhone

![iOS day with create sheet](img/calendar-23-ios-day-create-sheet.png)
*Screen 23. App Store (S4). Day view with an "Out of office" all-day chip in red and a provisional block with round handles; bottom sheet with "Cancel" and "Save" (iOS uses text buttons where Android uses × and a filled Save), title, "Mon, 20 Jan · 3.30 – 4 p.m.", guest chips, "Add room".*

![iOS event detail with guests](img/calendar-24-ios-event-detail-guests.png)
*Screen 24. App Store (S4). Event detail with guest list (avatars with RSVP badges) and the bottom bar "Yes ▾ | No | Maybe | ⌃".*

![iOS month with FAB](img/calendar-25-ios-month-fab.png)
*Screen 25. App Store (S4). Month view; the floating create button is a white circle with a four-colour "+" at the bottom right; "Out of office" bars; chips stack per day.*

### 4.3 Android large screen (the Play images show a foldable, Pixel Fold-style device, not a tablet)

![Tablet schedule with mini month](img/calendar-15-tablet-schedule-minimonth.png)
*Screen 15. Google Play (S3). Two panes: a large mini month on the left (with dots under busy days and a seasonal illustration) and the schedule list on the right. The top bar holds ☰, ‹ ›, "January", a four-icon segmented view switcher (schedule, day, week, month), search, the today icon, tasks and avatar.*

![Tablet event detail panel](img/calendar-16-tablet-event-detail-panel.png)
*Screen 16. Google Play (S3). On tablet the event detail opens as a left-side panel over the mini month while the day grid stays visible on the right; a "+" FAB sits at the bottom right of the grid.*

![Tablet month](img/calendar-17-tablet-month.png)
*Screen 17. Google Play (S3). Month view across the full width with event chips readable.*

![Tablet drawer](img/calendar-18-tablet-drawer.png)
*Screen 18. Google Play (S3). Drawer on tablet: Refresh, accounts with Events and Tasks, Birthdays, Holidays, Settings.*

### 4.3a Android app, October 2026 frames

![Android drawer 2026](img/calendar-114-android-drawer-2026.png)
*Screen 114. S32 frame at 0:24: drawer with Schedule, Day, 3 days, Week, Month (selected), Refresh, Settings, Help & feedback.*

![Android month 2026](img/calendar-117-android-month-2026.png)
*Screen 117. S32 frame at 0:48: Month view with "October ▾", search, today icon, tasks, account; small chips; "+" FAB at the bottom right.*

![Android full-screen create](img/calendar-115-android-full-create-2026.png)
*Screen 115. S32 frame at 1:28: full-screen create: × and Save; "Add title"; chips Event, Task, Birthday; account and "My calendar ▾"; All-day switch; start and end date and time rows; time zone ("Manila"); "Does not repeat"; "Add people" with a "View schedules" button; "Add Google Meet video conferencing".*

![Android create, lower fields](img/calendar-116-android-full-create-lower-2026.png)
*Screen 116. S32 frame at 2:40: lower fields: Add location; "1 hour before" with ×; Add notification; Default color; Add description; Add Google Drive attachment; Default visibility; Busy.*

![Android event detail from Gmail](img/calendar-118-android-event-detail-gmail-2026.png)
*Screen 118. S32 frame at 1:52: an event created from a Gmail reservation: illustrated header with edit and ⋮, title, reservation detail, address, "Confirmation number … View source email", "30 minutes before", "Only me", calendar.*

### 4.4 What changes from desktop to phone

- Side panel becomes a drawer (☰) holding views and calendar checkboxes (screen 14). "Meet with...", Time insights and booking pages do not appear in the phone drawer (screen 14 shows none of them).
- View choice moves from the top-bar drop-down to the drawer; the phone adds **3 Day** and keeps Schedule as the opening view (screens 09, 14).
- Create moves from the top-left button to a floating "+" (screens 25, 16) and the quick-create popover becomes a bottom sheet (screens 10, 23).
- The event popover becomes a full-screen page with the RSVP bar pinned to the bottom (screens 11, 24).
- Month view keeps tiny chips; the schedule view is the readable list (screens 09, 12).

### 4.5 Dark theme

Web: Settings > Appearance > Dark (screen 44); shown on the grid (screen 19), quick create (screen 33) and the view menu (screen 74). Phone: screen 13 shows the Android day view in dark theme (the App Store listing has an iOS equivalent that was not saved). The public embed has no dark theme (section 3.18).

---

## 5. Customisation the leader offers in this module

| Area | What can be configured | Evidence |
|---|---|---|
| Calendars | Create more calendars, name, colour, hide, show/hide via checkbox, subscribe to others' and holiday calendars | Screens 70, 08, 34; help S17 |
| Sharing | Per person or group: five permission levels; public and organisation-wide availability levels | Screens 34, 76 |
| Event types | Event, Task, Out of office, Focus time, Working location, Appointment schedule, Birthday (phone) | Screens 71, 66 |
| Colours and labels | Per-event colour from ~24 swatches; named labels (up to 200, help S17) used in Time Insights | Screens 43, 55, 56 |
| Views | Default view, custom N-day view, show weekends, declined events, completed tasks, appointment schedules | Screens 52, 74 |
| Appearance | Light/Dark/Device default; colour set Modern/Classic; density Responsive/Comfortable/Compact | Screen 44 |
| Time | Primary time zone, up to three displayed zones, per-event start/end zones | Screens 42, 46, 50 |
| Defaults | Default event duration and buffer; default reminder ("Notify 10 minutes before") | Screens 47, 71 |
| Working hours and location | Working days and hours (hatched outside), default location per day, part-day location | Screens 20, 60, 77; help S13 |
| Booking | Duration, weekly availability with split periods, scheduling window, adjusted dates, buffers and daily caps, calendars checked for conflicts, co-hosts, payments, cancellation policy, guest permissions | Screens 36, 53, 54, 38 |
| Admin | Some sharing options can be turned off by the administrator (shown as a notice) | Screen 34 |

Google Calendar has **no custom fields on events** and no workflow automations inside the calendar; this is a deliberate gap in the leader, not something to invent.

---

## 6. Checklist

Each item is one behaviour a tester can perform in a running product and mark Pass or Fail. Every item cites at least one screenshot of the leader showing the behaviour.

### 6.1 Main checklist (evidenced)

**Top bar and frame**
- [ ] **CAL-001** The product mark shows today's date number and changes daily. Evidence: img/calendar-21-web-week-light.png, img/calendar-77-web-working-location-week.png
- [ ] **CAL-002** A hamburger button at the far left collapses and restores the left side panel. Evidence: img/calendar-69-crop-web-top-bar.png
- [ ] **CAL-003** "Today" is an outlined pill; clicking it moves the grid to the range containing today. Evidence: img/calendar-69-crop-web-top-bar.png, img/calendar-27-embed-week-today-allday-collapsed.png
- [ ] **CAL-004** ‹ and › move one range back and forward in the current view. Evidence: img/calendar-69-crop-web-top-bar.png, img/calendar-02-embed-week.png
- [ ] **CAL-005** The range title shows one month name when the range is inside a month and a span ("Nov – Dec 2026") when it crosses months. Evidence: img/calendar-69-crop-web-top-bar.png, img/calendar-50-web-view-in-another-time-zone.png
- [ ] **CAL-006** The view switcher is a pill showing the current view name with ▾ ("Week", "Day", "3 days"). Evidence: img/calendar-21-web-week-light.png, img/calendar-20-web-day-side-by-side.png, img/calendar-19-web-3day-dark.png
- [ ] **CAL-007** A two-segment toggle in the top bar switches between the calendar grid and a full-screen Tasks view. Evidence: img/calendar-69-crop-web-top-bar.png, img/calendar-64-web-tasks-fullscreen-empty-list.png
- [ ] **CAL-008** The current top bar right side holds Search, Help, Settings, the view pill, the Calendar | Tasks toggle, the apps grid and the account badge, plus a Gemini button where Gemini in Calendar is available (Workspace, rolling out late 2026). Evidence: img/calendar-120-crop-web-topbar-dec-2026-gemini.png
- [ ] **CAL-009** A right rail shows companion app icons, a "+" for add-ons and a › to hide the rail. Evidence: img/calendar-21-web-week-light.png

**Left side panel**
- [ ] **CAL-010** "+ Create ▾" is a raised button; its caret opens Event, Task, Appointment schedule. Evidence: img/calendar-73-crop-web-create-dropdown.png
- [ ] **CAL-011** The mini month shows the month name, ‹ ›, weekday initials, adjacent-month days in grey, and today in a filled circle. Evidence: img/calendar-70-crop-web-side-panel.png
- [ ] **CAL-012** Mini month weekday initials follow the week-start setting (M first when the week starts Monday). Evidence: img/calendar-70-crop-web-side-panel.png, img/calendar-06-embed-title-minimonth.png
- [ ] **CAL-013** "Meet with..." has a "Search for people" field; choosing a person adds a removable chip outlined in that person's calendar colour. Evidence: img/calendar-20-web-day-side-by-side.png
- [ ] **CAL-014** Choosing a person under "Meet with..." overlays their events on the Week grid in that person's colour. Evidence: img/calendar-22-web-quick-create-popover.png
- [ ] **CAL-015** "My calendars" lists owned calendars with checkboxes filled in each calendar's colour, and the section collapses with a caret. Evidence: img/calendar-70-crop-web-side-panel.png
- [ ] **CAL-016** "Other calendars" has a "+" to add a calendar and a collapse caret. Evidence: img/calendar-70-crop-web-side-panel.png
- [ ] **CAL-017** An unchecked calendar shows as an empty box outlined in its colour. Evidence: img/calendar-21-web-week-light.png
- [ ] **CAL-018** "Time insights" in the side panel shows the range, hours in meetings with an average, a segmented bar and a "More insights" button. Evidence: img/calendar-70-crop-web-side-panel.png
- [ ] **CAL-019** A "Booking pages" section lists booking pages with "+" and a "New" badge on a new one. Evidence: img/calendar-51-web-booking-page-card-sidebar.png

**Week and day grid**
- [ ] **CAL-020** Day headers show a short day name above a large date number. Evidence: img/calendar-72-crop-web-week-header-allday.png
- [ ] **CAL-021** Today's header has a blue day name and a filled blue circle behind the date. Evidence: img/calendar-72-crop-web-week-header-allday.png, img/calendar-27-embed-week-today-allday-collapsed.png
- [ ] **CAL-022** The time-zone offset label ("GMT+01") sits at the left of the all-day row. Evidence: img/calendar-72-crop-web-week-header-allday.png
- [ ] **CAL-023** Hour labels in the gutter read "7 AM", "12 PM" in 12-hour format. Evidence: img/calendar-21-web-week-light.png
- [ ] **CAL-024** A multi-day all-day item is drawn as one bar across its days. Evidence: img/calendar-72-crop-web-week-header-allday.png
- [ ] **CAL-025** A red now line with a dot at its left edge marks the current time on today's column in Week view. Evidence: img/calendar-21-web-week-light.png, img/calendar-27-embed-week-today-allday-collapsed.png
- [ ] **CAL-026** In side-by-side Day view the now line crosses every column. Evidence: img/calendar-20-web-day-side-by-side.png
- [ ] **CAL-027** Event blocks show bold title, then time, then location on separate lines when tall enough. Evidence: img/calendar-21-web-week-light.png
- [ ] **CAL-028** Short events collapse to one line "Title, start time". Evidence: img/calendar-21-web-week-light.png
- [ ] **CAL-029** Overlapping events sit side by side within the day column. Evidence: img/calendar-22-web-quick-create-popover.png
- [ ] **CAL-030** Tasks in the grid show a circled-check icon and a darker colour than events. Evidence: img/calendar-21-web-week-light.png
- [ ] **CAL-031** Hours outside working hours are drawn with diagonal hatching. Evidence: img/calendar-20-web-day-side-by-side.png, img/calendar-22-web-quick-create-popover.png
- [ ] **CAL-032** An out-of-office day shows an "Out of office" item with an icon in the all-day row and shades the whole column. Evidence: img/calendar-21-web-week-light.png, img/calendar-22-web-quick-create-popover.png
- **CAL-033** Withdrawn after review: the white-fill outline style is visible, but its meaning (unanswered invitation) is unverified. See U-23.
- [ ] **CAL-034** Week view can show five days (weekends hidden). Evidence: img/calendar-21-web-week-light.png, img/calendar-52-web-view-menu-shortcut-letters.png
- [ ] **CAL-035** When a day has more all-day items than the collapsed row shows, the cell reads "N more". Evidence: img/calendar-27-embed-week-today-allday-collapsed.png
- [ ] **CAL-036** Clicking "N more" or the chevron expands the all-day row to show all items and flips the chevron. Evidence: img/calendar-28-embed-week-allday-expanded.png
- [ ] **CAL-037** The all-day expand control has the accessible name "Expand all-day section" (read from the live embed's DOM, not visible in the image). Evidence: img/calendar-27-embed-week-today-allday-collapsed.png
- [ ] **CAL-038** Clicking an empty slot draws a provisional block in the slot and opens the quick-create popover beside it. Evidence: img/calendar-39-web-quick-create-task-tab.png, img/calendar-22-web-quick-create-popover.png
- [ ] **CAL-039** Day view can show several people's calendars in separate columns headed by name and avatar. Evidence: img/calendar-20-web-day-side-by-side.png
- [ ] **CAL-040** In side-by-side Day view each column shows that person's own working-hours hatching. Evidence: img/calendar-20-web-day-side-by-side.png
- [ ] **CAL-041** A custom N-day view (3, 4 or 7 days) is available and named after its length. Evidence: img/calendar-19-web-3day-dark.png, img/calendar-52-web-view-menu-shortcut-letters.png, img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-042** The grid opens scrolled to the working day and earlier hours are reached by scrolling. Evidence: img/calendar-20-web-day-side-by-side.png, img/calendar-21-web-week-light.png

**View menu**
- [ ] **CAL-043** The view menu lists Day, Week, Month, Year, Schedule and the custom-days view. Evidence: img/calendar-52-web-view-menu-shortcut-letters.png, img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-044** Each view in the menu shows its keyboard letter at the right: D, W, M, Y, A, X. Evidence: img/calendar-52-web-view-menu-shortcut-letters.png, img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-045** The menu has a "Show weekends" toggle with a tick. Evidence: img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-046** The menu has a "Show declined events" toggle. Evidence: img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-047** The menu has a "Show completed tasks" toggle. Evidence: img/calendar-74-crop-web-dark-view-menu.png
- [ ] **CAL-048** The menu has a "Show appointment schedules" toggle. Evidence: img/calendar-52-web-view-menu-shortcut-letters.png

**Month view**
- [ ] **CAL-049** Month grid shows weekday names in the first row and a date at the top of every cell. Evidence: img/calendar-01-embed-month-holidays.png
- [ ] **CAL-050** The first day of each month in the grid is labelled with the month ("Oct 1", "Jan 1"). Evidence: img/calendar-04-embed-phone-month.png, img/calendar-29-embed-month-n-more.png
- [ ] **CAL-051** Today's date in the month grid sits in a filled blue circle. Evidence: img/calendar-29-embed-month-n-more.png
- [ ] **CAL-052** All-day items appear as coloured chips cut off at the cell edge. Evidence: img/calendar-04-embed-phone-month.png, img/calendar-01-embed-month-holidays.png
- [ ] **CAL-053** A day with more items than fit shows "N more". Evidence: img/calendar-29-embed-month-n-more.png
- [ ] **CAL-054** Clicking "N more" opens a card for that day headed by weekday and date with × that lists all items. Evidence: img/calendar-30-embed-month-more-popover.png
- [ ] **CAL-055** Month view shows as many week rows as the month spans (five or six), filling the first and last rows with days of the adjacent months. Evidence: img/calendar-01-embed-month-holidays.png, img/calendar-98-web-month-view-timed-events.png

**Schedule view**
- [ ] **CAL-056** Schedule view lists each date that has items, with the day number large and "DEC, SUN" beside it. Evidence: img/calendar-03-embed-agenda.png
- [ ] **CAL-057** Schedule rows show "All day" or the time, then the title. Evidence: img/calendar-03-embed-agenda.png
- [ ] **CAL-058** Today always appears in Schedule view even with no events. Evidence: img/calendar-03-embed-agenda.png
- [ ] **CAL-059** The Schedule view title shows a month range ("Dec 2026 – Jun 2027"). Evidence: img/calendar-03-embed-agenda.png

**Date navigation**
- [ ] **CAL-060** Clicking the range title with ▾ opens a mini month for jumping to a date. Evidence: img/calendar-06-embed-title-minimonth.png
- [ ] **CAL-061** The drop-down mini month has its own ‹ › and shows the selected date with a ring. Evidence: img/calendar-06-embed-title-minimonth.png
- [ ] **CAL-062** A calendar picker lists each shown calendar by name with a ticked checkbox. Evidence: img/calendar-08-embed-select-calendar-menu.png

**Event detail popover**
- [ ] **CAL-063** Clicking an event opens a popover with Edit, Delete, Options (⋮) and Close icons at the top right. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-064** The popover shows a colour square, the title, the date and time, and the repeat rule in words. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-065** A "Join with Google Meet" button with the link and a copy icon appears for events with conferencing. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-066** "Join by phone" shows a dial-in number and PIN, with "More phone numbers". Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-067** The popover offers "Take meeting notes" with the hint "Start a new document to capture notes". Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-068** The guest summary shows the count and the tally "3 yes, 1 no, 2 maybe". Evidence: img/calendar-57-web-event-detail-join-method.png, img/calendar-11-android-event-detail.png
- [ ] **CAL-069** Chat and email icons sit beside the guest summary. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-070** Each guest avatar carries a response badge (tick for yes, cross for no). Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-071** The organiser is labelled "Organizer" under their name. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-072** A guest's working location and join method icon appear under their name. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-073** A guest who declined because of out of office shows "Declined because I am out of the office". Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-074** Very large events show "N guests" with yes/no/awaiting counts and groups as one row. Evidence: img/calendar-65-web-large-guest-list.png
- [ ] **CAL-075** Attachments appear as chips and the reminder appears as "10 minutes before". Evidence: img/calendar-65-web-large-guest-list.png
- [ ] **CAL-076** The footer reads "Going?" with Yes, No and Maybe and an expand ⌃. Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-077** Yes is a split button; its ▾ offers "Yes, in a meeting room" (with auto-change option) and "Yes, joining virtually". Evidence: img/calendar-58-web-rsvp-yes-split-menu.png
- [ ] **CAL-078** An info banner can explain an automatic choice and offers "Got it". Evidence: img/calendar-57-web-event-detail-join-method.png
- [ ] **CAL-079** The ⋮ menu offers Print, Duplicate, Copy to <calendar>, Publish event, Report as spam, Block <sender>. Evidence: img/calendar-45-web-event-detail-more-menu.png
- [ ] **CAL-080** Block asks for confirmation in a dialog with Cancel and Block. Evidence: img/calendar-78-web-block-user-dialog.png
- [ ] **CAL-081** "Email guests" opens a dialog to choose recipients by response (Yes, No, Awaiting), send a copy to self, and compose. Evidence: img/calendar-48-web-email-guests-dialog.png
- [ ] **CAL-082** Right-clicking an event opens a menu with RSVP choices, Join meeting, Remove, labels and colour dots (old-UI evidence, 2022). Evidence: img/calendar-55-web-right-click-menu.png
- [ ] **CAL-083** A read-only event card offers "Copy to my calendar" and "More details". Evidence: img/calendar-05-embed-event-bubble.png
- [ ] **CAL-084** The clicked event chip shows a pressed state (darker with shadow) while its card is open. Evidence: img/calendar-05-embed-event-bubble.png

**Quick-create popover**
- [ ] **CAL-085** The quick-create popover has a drag handle at the top left and a close × at the top right. Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-086** The title field shows the placeholder "Add title". Evidence: img/calendar-32-web-quick-create-empty-light.png
- [ ] **CAL-087** Type tabs Event, Task, Out of office, Focus time, Working location, Appointment schedule switch the form; the selected tab is filled. Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-088** The date-time row shows the day and the start–end times, with "Time zone · Does not repeat" beneath. Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-089** "Find a time" and "Suggested times" buttons appear under the time. Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-090** "Add guests" lists the organiser first, labelled "Organizer". Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-091** "Guest permissions" is collapsed with the summary "Modify event · Invite others · See guest list". Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-092** Conferencing shows a join button, the link, and copy, settings, expand and remove icons. Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-093** "Add rooms", "Add location" and "Add description or attachments" rows appear with icons. Evidence: img/calendar-71-crop-web-quick-create-fields.png, img/calendar-32-web-quick-create-empty-light.png
- [ ] **CAL-094** The calendar row shows the calendar name and colour dot, and a summary "Busy · Default visibility · Notify 10 minutes before". Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-095** The footer has "More options" and a filled "Save". Evidence: img/calendar-71-crop-web-quick-create-fields.png
- [ ] **CAL-096** The Task tab shows title, date and time, repeat, description, and "Free · Private · Do not disturb is OFF". Evidence: img/calendar-39-web-quick-create-task-tab.png
- [ ] **CAL-097** The Focus time tab shows "Do not disturb — Mute Chat notifications" and "Automatically decline meetings". Evidence: img/calendar-59-web-focus-time-form.png
- [ ] **CAL-098** The Working location tab offers location chips (Home, offices) and "Other locations ▾". Evidence: img/calendar-60-web-working-location-form.png
- [ ] **CAL-099** The Working location tab links "Set repeating locations in settings". Evidence: img/calendar-60-web-working-location-form.png
- [ ] **CAL-100** The popover renders in dark theme with the same layout. Evidence: img/calendar-33-web-quick-create-empty-dark.png

**Full event editor**
- [ ] **CAL-101** "More options" opens a full-page editor with ×, a large title field and Save at the top. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-102** The date row has separate start date, start time, end time, end date and a "Time zone" link. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-103** "All day" checkbox and "Does not repeat ▾" sit under the date row. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-104** The editor has tabs "Event details" and "Find a time". Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-105** The right column has tabs "Guests", "Suggested times" and "Rooms". Evidence: img/calendar-35-web-full-event-editor.png, img/calendar-49-web-rooms-tab-filter.png
- [ ] **CAL-106** A notification row has method, number, unit and remove; "Add notification" adds another. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-107** Calendar and colour pickers, a Busy/Free picker and a visibility picker appear in the editor. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-108** "Get an email when guests respond" is a checkbox with a help icon. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-109** The description has a rich-text toolbar: attach, bold, italic, underline, numbered list, bulleted list, link, remove formatting. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-110** A group guest shows as "Team name (42) ▾" and expands to its members. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-111** Each guest in the editor shows their working location under the name. Evidence: img/calendar-35-web-full-event-editor.png
- [ ] **CAL-112** The Rooms tab searches rooms and filters by capacity, video and features, grouped by building. Evidence: img/calendar-49-web-rooms-tab-filter.png
- [ ] **CAL-113** Each room row shows name, floor, capacity and equipment, and a "Show other rooms" link. Evidence: img/calendar-49-web-rooms-tab-filter.png
- [ ] **CAL-114** The event time-zone dialog has "Use separate start and end time zones" and a searchable zone field with city results and GMT offsets. Evidence: img/calendar-42-web-event-time-zone-dialog.png
- [ ] **CAL-115** The colour picker offers named labels with an edit pencil, about 17 swatches and "Default". Evidence: img/calendar-43-web-color-label-picker.png

**Recurrence**
- [ ] **CAL-116** The repeat menu offers Does not repeat, Daily, Weekly on <weekday>, Monthly on the <nth weekday>, Annually on <date>, Every weekday (Monday to Friday), Custom…, worded from the chosen date. Evidence: img/calendar-90-web-repeat-menu-full-editor.png, img/calendar-62-web-task-repeat-menu.png
- [ ] **CAL-117** A repeating event's detail shows the rule in words ("Repeats weekly on Wednesday"). Evidence: img/calendar-57-web-event-detail-join-method.png, img/calendar-11-android-event-detail.png

**Time zones**
- [ ] **CAL-118** The grid can show up to three time zones as separate hour columns labelled with abbreviations. Evidence: img/calendar-46-web-three-time-zones.png
- [ ] **CAL-119** "View your calendar in another time zone" changes only the current view, via a city search. Evidence: img/calendar-50-web-view-in-another-time-zone.png
- [ ] **CAL-120** After changing the viewed zone a "Time zone saved" toast appears with ×. Evidence: img/calendar-75-web-time-zone-saved-toast.png
- [ ] **CAL-121** The embed footer states the display time zone in words ("India Standard Time - Kolkata"). Evidence: img/calendar-01-embed-month-holidays.png

**Tasks**
- [ ] **CAL-122** Clicking a task opens a popover with date and time, list name, visibility and "Mark completed". Evidence: img/calendar-40-web-task-detail-mark-completed.png
- [ ] **CAL-123** Task edit offers calendar, list, colour, Free/Busy, Do not disturb, auto-decline (disabled when Free) and visibility. Evidence: img/calendar-41-web-task-edit-availability.png
- [ ] **CAL-124** A "N pending tasks" chip in the all-day row opens the list of overdue tasks. Evidence: img/calendar-61-web-pending-tasks-popover.png
- [ ] **CAL-125** Hovering a pending task shows an edit pencil and a tick at the right of the row (2022 image; the header then read "In the past 30 days", help now says 365 days). Evidence: img/calendar-61-web-pending-tasks-popover.png
- [ ] **CAL-126** Full-screen Tasks shows a left list nav (All tasks, Starred, lists, Create new list) and one column per list. Evidence: img/calendar-64-web-tasks-fullscreen-empty-list.png
- [ ] **CAL-127** Overdue tasks show a red relative due chip ("3 days ago"). Evidence: img/calendar-64-web-tasks-fullscreen-empty-list.png
- [ ] **CAL-128** A list with no open tasks shows an illustration, "All tasks complete" and "Nice work!", with "Completed (N)" below. Evidence: img/calendar-64-web-tasks-fullscreen-empty-list.png

**Focus time, out of office, working location**
- [ ] **CAL-129** Focus time blocks show a headphones icon before the title. Evidence: img/calendar-63-web-focus-time-chip.png
- [ ] **CAL-130** Working location appears as a thin chip above the all-day row, and part-day locations as tall blocks. Evidence: img/calendar-77-web-working-location-week.png
- [ ] **CAL-131** Out of office spans a week row as a thin bar in phone Month view. Evidence: img/calendar-12-android-month-view.png, img/calendar-25-ios-month-fab.png

**Appointment schedules and booking page**
- [ ] **CAL-132** A promo card offers a ready-made booking page with "Edit" and "Preview & share". Evidence: img/calendar-51-web-booking-page-card-sidebar.png
- [ ] **CAL-133** Creating an appointment schedule replaces the side panel with a stepwise form ending in "Next". Evidence: img/calendar-36-web-appointment-schedule-panel.png
- [ ] **CAL-134** The form asks "Appointment duration" with a minutes drop-down. Evidence: img/calendar-36-web-appointment-schedule-panel.png
- [ ] **CAL-135** Weekly availability has one row per day with start–end, ⊘ (unavailable), ⊕ (add period) and copy. Evidence: img/calendar-53-web-appointment-availability-repeat.png
- [ ] **CAL-136** Days without availability read "Unavailable" with ⊕. Evidence: img/calendar-53-web-appointment-availability-repeat.png
- [ ] **CAL-137** Availability repeat offers Does not repeat, Repeat weekly, Custom…. Evidence: img/calendar-53-web-appointment-availability-repeat.png
- [ ] **CAL-138** The Scheduling window section summarises the booking range ("60 days to 12 hours before" in Google's example) and opens a start and end dates dialog. Evidence: img/calendar-54-web-appointment-calendars-settings.png, img/calendar-109-web-scheduling-window-dialog.png
- [ ] **CAL-139** "Adjusted availability" offers "Change a date's availability". Evidence: img/calendar-54-web-appointment-calendars-settings.png
- [ ] **CAL-140** "Booked appointment settings" summarises buffer and daily maximum ("No buffer time · No maximum bookings per day"). Evidence: img/calendar-54-web-appointment-calendars-settings.png
- [ ] **CAL-141** "Check calendars for availability" lists calendars to check for conflicts, with "Show all calendars". Evidence: img/calendar-54-web-appointment-calendars-settings.png
- [ ] **CAL-142** While editing a schedule, bookable time is previewed on the grid as light-blue columns divided into slot tiles. Evidence: img/calendar-108-web-booking-form-add-question.png, img/calendar-36-web-appointment-schedule-panel.png
- [ ] **CAL-143** Payments step offers "Require payment when booking", amount and currency, and a cancellation policy text. Evidence: img/calendar-38-appointment-payments-policy.png
- [ ] **CAL-144** The public booking page shows host, title, duration, conferencing note and description. Evidence: img/calendar-37-public-booking-page.png
- [ ] **CAL-145** The booking page has a time-zone drop-down, a mini month with bookable days highlighted and day columns of slot buttons. Evidence: img/calendar-37-public-booking-page.png
- [ ] **CAL-146** Days with no slots show a dash in their column. Evidence: img/calendar-37-public-booking-page.png

**Time Insights**
- [ ] **CAL-147** The Time Insights panel shows Time breakdown, a By type / By color toggle, a donut, hours per category, and a "Time in meetings" section with weekly bars (old-UI evidence, 2022). Evidence: img/calendar-56-web-time-insights-panel.png, img/calendar-55-web-right-click-menu.png
- [ ] **CAL-148** Time Insights shows "Remaining" hours based on working hours with "Adjust working hours". Evidence: img/calendar-56-web-time-insights-panel.png

**Settings and sharing**
- [ ] **CAL-149** Settings opens as a full page with "← Settings", a left nav of General, Add calendar, Import & export, and per-calendar sections. Evidence: img/calendar-34-web-settings-share-permissions.png
- [ ] **CAL-150** The selected calendar expands to sub-pages: Calendar settings, Access permissions for events, Share with specific people, Event notifications, All-day event notifications, Other notifications, Integrate calendar, Remove calendar. Evidence: img/calendar-34-web-settings-share-permissions.png
- [ ] **CAL-151** Sharing with a person offers five levels from "See only free/busy (hide details)" to "Make changes and manage sharing". Evidence: img/calendar-34-web-settings-share-permissions.png
- [ ] **CAL-152** "Shared with" lists each person with avatar, name, email and their level in a drop-down. Evidence: img/calendar-76-web-settings-access-permissions.png
- [ ] **CAL-153** A user without rights sees "You do not have permission to edit access for this calendar" and disabled controls. Evidence: img/calendar-76-web-settings-access-permissions.png
- [ ] **CAL-154** Each calendar's settings have "Event duration & buffer": default duration and a buffer ("Start 5 minutes later"); from 11 Dec 2026 this replaces the General default duration and Speedy meetings. Evidence: img/calendar-47-web-settings-duration-buffer.png
- [ ] **CAL-155** Appearance offers Light, Dark and Device default with thumbnails and radios. Evidence: img/calendar-44-web-appearance-density.png
- [ ] **CAL-156** Appearance offers Color set and Information density (Responsive to your screen, Comfortable, Compact). Evidence: img/calendar-44-web-appearance-density.png
- [ ] **CAL-157** Dark theme applies to the whole grid and side panel. Evidence: img/calendar-19-web-3day-dark.png

**Android phone**
- [ ] **CAL-158** The phone Schedule view lists days with day labels at the left and event cards at the right. Evidence: img/calendar-09-android-schedule-view.png
- [ ] **CAL-159** The phone top bar has ☰, month name with ▾, search, a today icon showing the date, tasks and avatar. Evidence: img/calendar-09-android-schedule-view.png
- [ ] **CAL-160** Multi-day all-day items are labelled with their day count ("(Day 1/2)") in Schedule view. Evidence: img/calendar-09-android-schedule-view.png
- [ ] **CAL-161** A now line with a dot is drawn between Schedule cards at the current time. Evidence: img/calendar-09-android-schedule-view.png
- [ ] **CAL-162** The drawer lists Schedule, Day, 3 Day, Week, Month, Refresh and per-account calendar checkboxes. Evidence: img/calendar-14-android-drawer-views.png
- [ ] **CAL-163** Tapping a slot draws a provisional block with handles and opens a bottom sheet with ×, Save, title, time and guest chips. Evidence: img/calendar-10-android-quick-create-sheet.png
- [ ] **CAL-164** Event detail on the phone is full screen with edit and ⋮ at the top and an RSVP bar pinned to the bottom. Evidence: img/calendar-11-android-event-detail.png
- [ ] **CAL-165** Phone month view shows tiny chips per day and today in a filled circle. Evidence: img/calendar-12-android-month-view.png
- [ ] **CAL-166** The phone app has a dark theme. Evidence: img/calendar-13-android-day-dark.png
- [ ] **CAL-167** A home-screen widget lists the next events with a "+" to create. Evidence: img/calendar-26-android-widget.png
- [ ] **CAL-168** The phone create sheet offers a Birthday type with name, birth date and two default reminders. Evidence: img/calendar-66-android-birthday-create.png

**iPhone and tablet**
- [ ] **CAL-169** On iPhone the create sheet uses "Cancel" and "Save" text buttons. Evidence: img/calendar-23-ios-day-create-sheet.png
- [ ] **CAL-170** On iPhone a floating "+" sits at the bottom right of the grid. Evidence: img/calendar-25-ios-month-fab.png
- [ ] **CAL-171** On a large Android screen (foldable) the left pane shows a large mini month with up to three dots under each busy day, beside the schedule. Evidence: img/calendar-15-tablet-schedule-minimonth.png
- [ ] **CAL-172** On a large Android screen the top bar has a four-icon segmented view switcher. Evidence: img/calendar-15-tablet-schedule-minimonth.png
- [ ] **CAL-173** On a large Android screen event detail opens as a side panel while the grid stays visible. Evidence: img/calendar-16-tablet-event-detail-panel.png

**Embed and responsive**
- [ ] **CAL-174** At phone width the embed shortens the title to "Oct 2026", drops the Today button and moves the time zone to a footer "GMT+5:30". Evidence: img/calendar-04-embed-phone-month.png
- [ ] **CAL-175** At phone width Schedule view keeps one row per day with day name and date. Evidence: img/calendar-31-embed-phone-schedule.png
- [ ] **CAL-176** The embed toolbar has a print button. Evidence: img/calendar-02-embed-week.png
- [ ] **CAL-177** The embed offers Schedule, Week and Month views from a menu. Evidence: img/calendar-07-embed-view-menu.png

**Added after review (2025–2026 video evidence)**
- [ ] **CAL-178** Dragging the bottom edge of an event block shows a vertical resize cursor and changes the end time. Evidence: img/calendar-79-web-drag-resize-new-event.png
- [ ] **CAL-179** Dragging an event block shows a four-way move cursor and moves it to a new time or day. Evidence: img/calendar-80-web-drag-move-new-event.png, img/calendar-82-web-drag-existing-event.png
- [ ] **CAL-180** Moving an event that has guests asks "Would you like to send update emails to existing Google Calendar guests?" with an optional message, Cancel, Don't send and Send. Evidence: img/calendar-83-web-send-update-emails-dialog.png
- [ ] **CAL-181** Saving a new event with guests asks "Would you like to send invitation emails to Google Calendar guests?" with Back to editing, Do not send and Send. Evidence: img/calendar-85-web-send-invitation-emails-dialog.png
- [ ] **CAL-182** After a move, a snackbar "Event rescheduled to <date, time>" offers Undo and ×. Evidence: img/calendar-84-web-rescheduled-undo-snackbar.png
- [ ] **CAL-183** After a save, a snackbar "Event saved" offers Undo and ×. Evidence: img/calendar-91-web-event-saved-undo-snackbar.png
- [ ] **CAL-184** After a delete, a snackbar "Event deleted" offers Undo and ×. Evidence: img/calendar-87-web-event-deleted-undo-snackbar.png
- [ ] **CAL-185** Deleting a repeating event opens "Delete recurring event" with This event, This and following events, All events, Cancel and OK. Evidence: img/calendar-86-web-delete-recurring-scope-dialog.png
- [ ] **CAL-186** "Custom…" opens "Custom recurrence": Repeat every N with a unit, Repeat on weekday toggles, Ends Never / On a date / After N occurrences, Cancel and Done. Evidence: img/calendar-89-web-custom-recurrence-dialog-dark.png
- [ ] **CAL-187** Time fields open a scrolling list in 15-minute steps. Evidence: img/calendar-104-web-full-editor-time-picker-dark.png
- [ ] **CAL-188** Adding a guest overlays the guest's busy time on the grid and flags a "Busy" conflict on the guest row. Evidence: img/calendar-81-web-guest-busy-overlay-suggested-times.png
- [ ] **CAL-189** Quick create offers "Find a time" and "Suggested times" buttons once guests are added. Evidence: img/calendar-81-web-guest-busy-overlay-suggested-times.png
- [ ] **CAL-190** The full editor header has "More actions ▾" beside Save and, for events with guests, an "RSVP: Yes ▾" chip with "Add note/guests". Evidence: img/calendar-105-web-full-editor-aug-2026.png
- [ ] **CAL-191** The editor's Guests tab summarises responses ("2 guests · 1 yes in a meeting room · 1 awaiting") above Guest permissions checkboxes. Evidence: img/calendar-105-web-full-editor-aug-2026.png
- [ ] **CAL-192** Where Gemini meeting notes are available and turned on, the editor shows "Gemini will take meeting notes" with "Manage settings". Evidence: img/calendar-105-web-full-editor-aug-2026.png
- [ ] **CAL-193** Year view shows twelve small month grids in a 4 × 3 layout with today circled and the year as the title. Evidence: img/calendar-99-web-year-view-dark.png
- [ ] **CAL-194** In web Month view, timed events show a dot, start time and title on one line; all-day events are filled bars. Evidence: img/calendar-98-web-month-view-timed-events.png
- [ ] **CAL-195** With "Show completed tasks" on, completed tasks stay on the grid in a faded style. Evidence: img/calendar-102-web-month-view-menu-2more.png
- [ ] **CAL-196** Search turns the header into "← Search" with a search field, clear × and a filter ▾. Evidence: img/calendar-95-web-search-suggestions.png
- [ ] **CAL-197** Typing in Search shows suggestions with matching events, organiser and date. Evidence: img/calendar-95-web-search-suggestions.png
- [ ] **CAL-198** Search results replace the grid with one row per occurrence (date, colour dot, time or "All day", title) and the URL holds the query. Evidence: img/calendar-96-web-search-results.png
- [ ] **CAL-199** Clicking a search result opens the event popover over the results. Evidence: img/calendar-96-web-search-results.png
- [ ] **CAL-200** The search filter panel has Search in (calendars), What, Who, Where, Doesn't have, Date from–to, Reset and Search. Evidence: img/calendar-97-web-search-filter-panel.png
- [ ] **CAL-201** "?" opens a Keyboard shortcuts dialog with a search field, sections and key chips (Previous period P or K, Next period N or J, Today T, Go to date G, Day view 1 or D). Evidence: img/calendar-92-web-keyboard-shortcuts-dialog.png
- [ ] **CAL-202** The Settings gear menu offers Settings, Trash, Appearance, Print and Get add-ons. Evidence: img/calendar-100-web-settings-gear-menu.png
- [ ] **CAL-203** Print opens "Print preview" with print range, font size, orientation, declined events, black and white, descriptions, end times, attendees, your response, a live preview, Cancel and Print. Evidence: img/calendar-101-web-print-preview.png
- [ ] **CAL-204** Settings > General lists Language and region, Time zone, World clock, Event settings, Notification settings, View options, Workspace smart features, Keyboard shortcuts and Offline, plus Add calendar and Import & export. Evidence: img/calendar-93-web-settings-general-event-settings.png
- [ ] **CAL-205** General > Event settings sets default guest permissions, who may add invitations ("Only if the sender is known") and automatic Meet links; screen 93 (Nov 2026) also shows Default duration and "Speedy meetings" there, but from 11 Dec 2026 those two move into each calendar's "Event duration & buffer" (CAL-154, help 19029742), which is the current place. Evidence: img/calendar-93-web-settings-general-event-settings.png, img/calendar-47-web-settings-duration-buffer.png
- [ ] **CAL-206** Time zone settings offer "Ask to update my primary time zone to current location", a primary zone with a label, and "Show additional time zones". Evidence: img/calendar-94-web-settings-time-zone.png
- [ ] **CAL-207** A world clock in the side panel lists named zones with current time and a day/night icon. Evidence: img/calendar-111-web-aug-2026-week-world-clock.png
- [ ] **CAL-208** Workspace accounts can show a week-number badge beside the range title ("Week 32"). Evidence: img/calendar-111-web-aug-2026-week-world-clock.png
- [ ] **CAL-209** A calendar's ⋮ in the side panel offers "Display this only", "Settings and sharing" and a colour palette with a custom "+". Evidence: img/calendar-112-web-calendar-list-options-menu.png
- [ ] **CAL-210** A calendar's settings page shows Name, Description, Time zone, Owner, "Export calendar" and a sub-nav including Event labels and Delete calendar. Evidence: img/calendar-113-web-share-permission-levels-2026.png
- [ ] **CAL-211** Personal accounts show an "Upgrade" button and only Event, Task and Appointment schedule in quick create. Evidence: img/calendar-103-web-quick-create-personal-dark.png
- [ ] **CAL-212** An alternate calendar date can be shown under each date in the week header. Evidence: img/calendar-103-web-quick-create-personal-dark.png
- [ ] **CAL-213** The event popover offers "Invite via link" and the trash icon has the tooltip "Delete event". Evidence: img/calendar-88-web-event-popover-invite-via-link.png
- [ ] **CAL-214** The Scheduling window dialog sets Starts (Now or a date) and Ends (Never or a date); the section sets maximum days in advance and minimum notice. Evidence: img/calendar-109-web-scheduling-window-dialog.png
- [ ] **CAL-215** The booking form asks First name, Surname and Email address; "+ Add an item" adds custom questions with a Required checkbox; "Require email verification" is a checkbox. Evidence: img/calendar-108-web-booking-form-add-question.png
- [ ] **CAL-216** Clicking an appointment schedule on the grid opens a popover with summary, booking form, calendars checked, Preview and Copy link. Evidence: img/calendar-110-web-appointment-popover-grid.png
- [ ] **CAL-217** The owner viewing the booking page sees a "Viewing as … · See what others see" banner with Edit and Share. Evidence: img/calendar-106-public-booking-page-2026.png
- [ ] **CAL-218** Picking a slot on the booking page opens a dialog with the slot time, "Your contact info" fields and Book. Evidence: img/calendar-107-public-booking-form-dialog.png
- [ ] **CAL-219** The 2026 Android drawer lists Schedule, Day, 3 days, Week, Month, Refresh, Settings, Help & feedback. Evidence: img/calendar-114-android-drawer-2026.png
- [ ] **CAL-220** Android full-screen create has type chips Event, Task, Birthday, an All-day switch, time zone, repeat, "Add people" with "View schedules", and Meet. Evidence: img/calendar-115-android-full-create-2026.png
- [ ] **CAL-221** Android create lower fields: location, notification with ×, Add notification, Default color, description, Drive attachment, Default visibility, Busy. Evidence: img/calendar-116-android-full-create-lower-2026.png
- [ ] **CAL-222** Events created from Gmail reservations show reservation details and "View source email". Evidence: img/calendar-118-android-event-detail-gmail-2026.png
- [ ] **CAL-223** Where Gemini in Calendar is available (Workspace, rolling out late 2026), the top bar has a Gemini sparkle button between the Calendar | Tasks toggle and the apps grid. Evidence: img/calendar-120-crop-web-topbar-dec-2026-gemini.png
- [ ] **CAL-224** Dragging down across empty slots in Week view draws a coloured "(No title)" block for that span (e.g. 9:45 – 11:45am) and opens the quick-create popover beside it: drag handle, close ×, "Add title", Event | Task | Appointment schedule (New) tabs, the date and time line with "Time zone · Does not repeat", Add guests, Add Google Meet video conferencing, Add location, Add description or a Google Drive attachment, the calendar row (calendar name and colour dot) with "Busy · Default visibility · Notify 10 minutes before", More options and Save. Closing it without saving leaves nothing on the grid. Evidence (signed-in, kept out of git): research-private/calendar-121-signed-in-drag-to-create-popover.png
- [ ] **CAL-225** More options opens the full editor (title, Save, date/time row, Time zone, All day, "Does not repeat"). Its "Find a time" tab shows a one-column Day grid for the event date with Today, ‹ ›, the date, a Day | Week toggle (Day ticked), a settings icon and the proposed slot as a grey band; the right side keeps Guests with "Add guests" and Guest permissions (Modify event ticked, Invite others, See guest list). Closing with × and no changes returns to the grid without a discard prompt. Evidence (signed-in, kept out of git): research-private/calendar-122-signed-in-find-a-time-tab.png

Item count in 6.1: **222** active items (CAL-001 to CAL-223; CAL-033 withdrawn). Items whose only evidence is pre-October-2024 UI say "old-UI evidence".

### 6.2 Unevidenced (needs a signed-in check)

These come from Google's help text (source in brackets). No screenshot in this file shows them, so they are not in the main checklist. A reviewer with a Google account should capture each before building relies on it.

- U-01 Moved to main as CAL-224 (signed-in check, 21 Dec 2026; screenshot kept private).
- U-02 **Build note:** build the edit-scope dialog from help text (37115), using the delete dialog (screen 86) as the visual stand-in; its title and wording may differ, so capture it signed in before final UI polish. (the delete version is in CAL-185; the edit version is still unevidenced) Editing a repeating event asks "This event / This and following events / All events"; "This and following" appears only from the second occurrence. (S8) Signed-in check (21 Dec 2026) not done: the dialog only appears when a change to a repeating event is saved, which the look-only rule forbids.
- U-03 (dialog moved to main as CAL-185) Deleting a repeating event asks the same three choices; "This and following" deletions skip the trash. (S9)
- U-04 (moved to main as CAL-182 to CAL-184) After delete or move, a snackbar with **Undo** appears; **z** undoes (S5).
- U-05 Trash page (the gear-menu entry is in CAL-202; the page itself is not captured): per calendar, 30 days, with Restore, Delete forever, Empty trash. (S9)
- U-06 Repeating events stop at 730 occurrences. (S8)
- U-07 (moved to main as CAL-193) Year view. Help 41067 says Year cannot be printed.
- U-08 Moved to main as CAL-225 (signed-in check, 21 Dec 2026; screenshot kept private).
- U-09 (moved to main as CAL-196 to CAL-200; the 200-result cap and the no-results state remain unevidenced) Search: live results while typing, filter drop-down (calendars, What, Who, Where, Doesn't have, Date range), 200-result cap. (S16)
- U-10 Keyboard shortcuts beyond the view letters: j/n next, k/p previous (in the product dialog, screen 92, but not on help 37034), r refresh, t today, + add calendar, / search, s settings, g go to date, c create, e details, Backspace/Delete delete, Ctrl/⌘+s save, Esc back, ? shortcut list; shortcuts must be enabled in settings. (S5)
- U-11 Propose a new time and Add note from the RSVP ▾; organiser sees "Review proposed time". (S11, S10)
- U-12 Up to 200 guests per event; "Mark optional" on hover; guests on Holidays/Birthdays calendars cannot be invited. (S10)
- U-13 Guest permission rule: ticking "Modify event" forces "Invite others" and "See guest list" on. (S7)
- U-14 Out of office form (Workspace accounts only; personal accounts lack the tab, screen 103): date range, decline message, which meetings get declined. Out of office declines new and existing meetings with an editable decline message; repeats via "Does not repeat ▾". (S13)
- U-15 Focus time only from Day and Week views; default "New and existing meetings" decline. (S14)
- U-16 Notification settings (only the section header and "Play notification sounds" are visible, screen 93): per calendar defaults, per event overrides, email vs notification, snooze on Chrome, "Notify me only if I have responded Yes or Maybe". (S17/37242)
- U-17 Task notifications at 9 AM local time when no time is set; tasks with subtasks cannot repeat. (S15)
- U-18 Holiday calendar options: "Public holidays" vs "Other observances", hide one holiday from its trash icon. (S17/13748345)
- U-19 Working hours with multiple periods per day ("Add"), only from a computer. (S13)
- U-20 Phone: tap the month name to drop down a month grid; swipe left/right to change month; "Jump to today" icon. (S6) Screens 09 and 14 show the controls but not the opened drop-down.
- U-21 Loading skeletons, offline banner and error states of the web app. (Not documented)
- U-22 (moved to main as CAL-180, CAL-181) "Send update emails" prompt.
- U-23 The white-fill, coloured-outline event style (screens 22, 50, 75) means an unanswered invitation. (From memory)
- U-24 Custom event colours: up to 200 custom colours with a colour picker (Workspace Updates, 17 Jun 2026). No image of the picker.
- U-25 "Ask Gemini" side panel in Calendar: suggested prompts; asks for approval before changing events (help 15985129). Only the button is evidenced (screen 120).
- U-26 **Build note:** the Suggested times list is built from help text (16690875); capture it signed in before final UI polish. Gemini "Suggested times" list and the reschedule banner when guests decline (help 16690875; Workspace Updates 26 Jan 2026). Signed-in check (21 Dec 2026, personal Google account): the full editor shows only a "Guests" tab beside Event details | Find a time, with no Suggested times tab, so the list is a Workspace/Gemini feature and stays unevidenced here.
- U-27 Import & export: import .ics/.csv into a chosen calendar; export a zip of .ics files (help 37118, 37111). Only the nav entries (screen 93) and "Export calendar" (screen 113) are evidenced.
- U-28 Subscribe by URL: Other calendars "+" > From URL (help 37100).
- U-29 Event visibility semantics (Default / Public / Private) and recurring visibility applying to the whole series (help 34580; Workspace Updates 7 Jul 2026). The "Default visibility ▾" control is evidenced (screens 35, 105, 116).
- U-30 Change owner / transfer events and calendars, 200-guest limit on transfer (help 78739). "Copy to <calendar>" in the ⋮ menu is evidenced (screen 45).
- U-31 Offline: last 4 weeks and the future, read-only (help 1340696). The Settings nav "Offline" entry is evidenced (screen 93).
- U-32 Booker side after booking: confirmation and cancellation emails, email verification flow, cancel from the email, personal-account single-page limit (help 10729749, 11902347, 10737245, 16287038).
- U-33 No proposals for events over 200 guests or all-day events; Do not disturb only for focus blocks under 24 hours (help 37135, 11190973).
- U-34 Phone gestures: month drop-down opened, swipe between ranges, pinch to zoom the day grid.

---

## 7. India and construction-firm notes (adaptations, not part of the leader)

These are changes needed for Indian interior and architecture firms. They are kept apart from the description above.

1. **Holidays**: Google already ships a "Holidays in India" calendar with both public holidays and observances (screens 01, 03, 05, 08: Dussehra "Public holiday", Mahatma Gandhi Jayanti, Maha Saptami, Karaka Chaturthi). An Indian firm needs the same choice at state level (for example Maharashtra vs Karnataka bank holidays), because site work stops on state holidays. Google's own UI offers "Public holidays" vs "Other observances" (U-18), not states.
2. **Time zone**: default IST (GMT+05:30) with the footer wording seen in screen 01. Most firms work in one zone, so the three-zone gutter (screen 46) is a low priority; a second zone matters only for NRI clients.
3. **Event types**: Google's "Working location" chips (Home, Office, Other locations, screen 60) map naturally to "Office / Site / Client home"; a site visit is the most common event type and should carry the project and site address. Out of office and Focus time are less important for small studios.
4. **Guests and RSVP**: clients rarely use Google Calendar. Google sends email invitations; in India the confirmation channel is WhatsApp. The guest RSVP model (screen 57) still applies, but the invitation and the reminder must go out on WhatsApp with a confirm link.
5. **Booking page**: Google's booking page (screen 37) fits "book a site visit / design consultation". Payments are through Stripe in USD in Google's example (screen 38); an Indian product needs INR and UPI, and amounts in lakh/crore grouping (₹1,50,000).
6. **Phone first**: site staff use phones; Schedule view on the phone (screen 09) and the bottom-sheet create (screen 10) are the primary surfaces, not the desktop week grid. Phone dates should use Indian formats ("Mon, 20 Jan") as Google's iOS screen already does (screen 23).
7. **Names**: guest rows must show Indian names in full without truncation of initials; Google truncates long titles in Month view (screen 04), so phone month chips will cut Hindi or long names; Schedule view should be the default on phones.
8. **Working days**: many studios work Monday to Saturday; "Show weekends" (screen 52) must allow showing Saturday but hiding Sunday, which Google does not appear to offer: "Show weekends" is a single toggle in every screenshot (screens 52, 74, 102), but no source states that it hides both days together (unverified).

## 8. Open questions and unverified items

1. The circled-check icon between Search and Help: present in some accounts or states (screens 21, 69, 100–103), absent in others (67, 82–98, 110–111, 120); purpose unknown.
2. That a white-filled, outlined event means "not yet responded" (screen 22) is from memory.
3. The grey text-less blocks in side-by-side Day view (screen 20) are probably busy time without details; unconfirmed.
4. Items still in 6.2 need a signed-in capture, most importantly the edit-scope dialog (the delete version is captured), drag-to-create, the Find a time tab grid, Suggested times, the Trash page, the Out of office form and the Ask Gemini panel.
5. These screenshots predate the October 2024 redesign (square Today button, multicolour Create): 36, 37 (Mar 2022), 52 (Oct 2023), 55, 56 (Aug 2022), 57, 58 (Aug 2022), 59 (Jun 2023), 60 (Feb 2023), 61 (Feb 2022), 62 (Dec 2021), 63 (Oct 2021), 64, 65 (Nov 2023), 77 (Jul 2023); close-up panels 38 (Jul 2023), 53 (Jul 2024) and 54 (Jan 2024) also predate it. 2026 replacements now exist for the booking page (106, 107), the schedule panel (108–110) and the repeat menu (90); the controls they show still exist per the help centre, but exact spacing and icon style should follow the 2024+ screens (19–22, 32–35, 43–50).
6. Personal (non-Workspace) accounts see fewer quick-create tabs (no Focus time, Working location; screen 62 shows "Reminders" in 2021). The builder should decide which set to copy.
7. Year view and the signed-in web Month view are now captured from 2025–2026 videos (screens 98, 99).
