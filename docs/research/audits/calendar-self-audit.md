# Calendar: self-audit against docs/research/calendar.md

21 Dec 2026, by the builder, before independent review. Each checklist item is marked **Met**, **Partly**, **Not met** or **N/A** (Google-only features that do not apply, with the reason).
"How checked" says whether I saw it on screen (four review rounds and `web/e2e/calendar-regressions.mjs`) or only read the code.

**Totals:** 101 met, 38 partly, 65 not met, 20 not applicable, of 224.

**Biggest gaps:** appointment schedules and the public booking page, calendar settings and sharing levels, Time Insights, a world clock and several time-zone columns, rooms, rich-text descriptions, guest permissions, search filters, Settings menu items (Trash, Print preview), and drag-to-draw a span.

| Item | Status | How checked | Requirement | Note |
|---|---|---|---|---|
| CAL-001 | N/A | code | The product mark shows today's date number and changes daily. | ArchCRM's own logo. |
| CAL-002 | Met | screen | A hamburger button at the far left collapses and restores the left side panel. |  |
| CAL-003 | Met | screen | "Today" is an outlined pill; clicking it moves the grid to the range containing today. |  |
| CAL-004 | Met | screen | ‹ and › move one range back and forward in the current view. |  |
| CAL-005 | Met | screen | The range title shows one month name when the range is inside a month and a span ("Nov – Dec 2026") when it cr… |  |
| CAL-006 | Met | screen | The view switcher is a pill showing the current view name with ▾ ("Week", "Day", "3 days"). |  |
| CAL-007 | Partly | screen | A two-segment toggle in the top bar switches between the calendar grid and a full-screen Tasks view. | Pending tasks chip opens tasks in place; no full-screen Tasks toggle (tasks live in My work). |
| CAL-008 | Partly | screen | The current top bar right side holds Search, Help, Settings, the view pill, the Calendar / Tasks toggle, the a… | Search, team availability toggle and view pill; help and settings are in the app bar. |
| CAL-009 | N/A | code | A right rail shows companion app icons, a "+" for add-ons and a › to hide the rail. | No companion apps. |
| CAL-010 | Met | screen | "+ Create ▾" is a raised button; its caret opens Event, Task, Appointment schedule. | Create ▾ with icons: New meeting, New site visit, New task. |
| CAL-011 | Met | screen | The mini month shows the month name, ‹ ›, weekday initials, adjacent-month days in grey, and today in a filled… |  |
| CAL-012 | Met | screen | Mini month weekday initials follow the week-start setting (M first when the week starts Monday). |  |
| CAL-013 | Partly | screen | "Meet with..." has a "Search for people" field; choosing a person adds a removable chip outlined in that perso… | "Show team availability" shows the team; no people search with chips. |
| CAL-014 | Partly | screen | Choosing a person under "Meet with..." overlays their events on the Week grid in that person's colour. | Team view shows each person's events; not overlaid on Week. |
| CAL-015 | Met | screen | "My calendars" lists owned calendars with checkboxes filled in each calendar's colour, and the section collaps… | Meetings, Site visits, Tasks, Follow-ups, Project stages, Deliveries in their colours. |
| CAL-016 | Not met | code | "Other calendars" has a "+" to add a calendar and a collapse caret. |  |
| CAL-017 | Met | screen | An unchecked calendar shows as an empty box outlined in its colour. |  |
| CAL-018 | Not met | code | "Time insights" in the side panel shows the range, hours in meetings with an average, a segmented bar and a "M… |  |
| CAL-019 | Not met | code | A "Booking pages" section lists booking pages with "+" and a "New" badge on a new one. |  |
| CAL-020 | Met | screen | Day headers show a short day name above a large date number. |  |
| CAL-021 | Met | screen | Today's header has a blue day name and a filled blue circle behind the date. |  |
| CAL-022 | Met | screen | The time-zone offset label ("GMT+01") sits at the left of the all-day row. |  |
| CAL-023 | Met | screen | Hour labels in the gutter read "7 AM", "12 PM" in 12-hour format. |  |
| CAL-024 | Met | screen | A multi-day all-day item is drawn as one bar across its days. |  |
| CAL-025 | Met | screen | A red now line with a dot at its left edge marks the current time on today's column in Week view. |  |
| CAL-026 | Met | screen | In side-by-side Day view the now line crosses every column. | Team view now line. |
| CAL-027 | Met | screen | Event blocks show bold title, then time, then location on separate lines when tall enough. |  |
| CAL-028 | Met | screen | Short events collapse to one line "Title, start time". |  |
| CAL-029 | Met | screen | Overlapping events sit side by side within the day column. |  |
| CAL-030 | Met | screen | Tasks in the grid show a circled-check icon and a darker colour than events. |  |
| CAL-031 | Partly | screen | Hours outside working hours are drawn with diagonal hatching. | Off-hours are shaded, not hatched. |
| CAL-032 | Partly | screen | An out-of-office day shows an "Out of office" item with an icon in the all-day row and shades the whole column… | Leave shows as an all-day item; the column is not shaded. |
| CAL-034 | Met | screen | Week view can show five days (weekends hidden). | Show Saturday / Sunday. |
| CAL-035 | Met | screen | When a day has more all-day items than the collapsed row shows, the cell reads "N more". |  |
| CAL-036 | Met | screen | Clicking "N more" or the chevron expands the all-day row to show all items and flips the chevron. |  |
| CAL-037 | Partly | code | The all-day expand control has the accessible name "Expand all-day section" (read from the live embed's DOM, n… |  |
| CAL-038 | Met | screen | Clicking an empty slot draws a provisional block in the slot and opens the quick-create popover beside it. |  |
| CAL-039 | Met | screen | Day view can show several people's calendars in separate columns headed by name and avatar. | Team view. |
| CAL-040 | Not met | code | In side-by-side Day view each column shows that person's own working-hours hatching. |  |
| CAL-041 | Met | screen | A custom N-day view (3, 4 or 7 days) is available and named after its length. | 3 days and 4 days. |
| CAL-042 | Met | screen | The grid opens scrolled to the working day and earlier hours are reached by scrolling. |  |
| CAL-043 | Met | screen | The view menu lists Day, Week, Month, Year, Schedule and the custom-days view. |  |
| CAL-044 | Met | screen | Each view in the menu shows its keyboard letter at the right: D, W, M, Y, A, X. |  |
| CAL-045 | Met | screen | The menu has a "Show weekends" toggle with a tick. |  |
| CAL-046 | Not met | code | The menu has a "Show declined events" toggle. |  |
| CAL-047 | Met | screen | The menu has a "Show completed tasks" toggle. |  |
| CAL-048 | Not met | code | The menu has a "Show appointment schedules" toggle. | No appointment schedules. |
| CAL-049 | Met | screen | Month grid shows weekday names in the first row and a date at the top of every cell. |  |
| CAL-050 | Met | screen | The first day of each month in the grid is labelled with the month ("Oct 1", "Jan 1"). |  |
| CAL-051 | Met | screen | Today's date in the month grid sits in a filled blue circle. |  |
| CAL-052 | Met | screen | All-day items appear as coloured chips cut off at the cell edge. | Ellipsis at the cell edge (design pass). |
| CAL-053 | Met | screen | A day with more items than fit shows "N more". |  |
| CAL-054 | Met | screen | Clicking "N more" opens a card for that day headed by weekday and date with × that lists all items. |  |
| CAL-055 | Met | screen | Month view shows as many week rows as the month spans (five or six), filling the first and last rows with days… |  |
| CAL-056 | Met | screen | Schedule view lists each date that has items, with the day number large and "DEC, SUN" beside it. |  |
| CAL-057 | Met | screen | Schedule rows show "All day" or the time, then the title. |  |
| CAL-058 | Met | screen | Today always appears in Schedule view even with no events. |  |
| CAL-059 | Partly | screen | The Schedule view title shows a month range ("Dec 2026 – Jun 2027"). |  |
| CAL-060 | Met | screen | Clicking the range title with ▾ opens a mini month for jumping to a date. |  |
| CAL-061 | Met | screen | The drop-down mini month has its own ‹ › and shows the selected date with a ring. |  |
| CAL-062 | Met | screen | A calendar picker lists each shown calendar by name with a ticked checkbox. |  |
| CAL-063 | Met | screen | Clicking an event opens a popover with Edit, Delete, Options (⋮) and Close icons at the top right. |  |
| CAL-064 | Met | screen | The popover shows a colour square, the title, the date and time, and the repeat rule in words. |  |
| CAL-065 | N/A | code | A "Join with Google Meet" button with the link and a copy icon appears for events with conferencing. | No video conferencing; WhatsApp is the call channel. |
| CAL-066 | N/A | code | "Join by phone" shows a dial-in number and PIN, with "More phone numbers". |  |
| CAL-067 | Not met | code | The popover offers "Take meeting notes" with the hint "Start a new document to capture notes". |  |
| CAL-068 | Met | screen | The guest summary shows the count and the tally "3 yes, 1 no, 2 maybe". | Guest tally, including contact guests (review 4 fix, browser check). |
| CAL-069 | Not met | code | Chat and email icons sit beside the guest summary. |  |
| CAL-070 | Met | screen | Each guest avatar carries a response badge (tick for yes, cross for no). |  |
| CAL-071 | Met | screen | The organiser is labelled "Organizer" under their name. |  |
| CAL-072 | Not met | code | A guest's working location and join method icon appear under their name. |  |
| CAL-073 | Not met | code | A guest who declined because of out of office shows "Declined because I am out of the office". |  |
| CAL-074 | Not met | code | Very large events show "N guests" with yes/no/awaiting counts and groups as one row. |  |
| CAL-075 | Partly | screen | Attachments appear as chips and the reminder appears as "10 minutes before". | Notification shown ("30 minutes before", browser check); no attachments. |
| CAL-076 | Met | screen | The footer reads "Going?" with Yes, No and Maybe and an expand ⌃. |  |
| CAL-077 | Not met | code | Yes is a split button; its ▾ offers "Yes, in a meeting room" (with auto-change option) and "Yes, joining virtu… |  |
| CAL-078 | Not met | code | An info banner can explain an automatic choice and offers "Got it". |  |
| CAL-079 | Partly | screen | The ⋮ menu offers Print, Duplicate, Copy to <calendar>, Publish event, Report as spam, Block <sender>. | Print, Duplicate, Copy link. |
| CAL-080 | N/A | code | Block asks for confirmation in a dialog with Cancel and Block. |  |
| CAL-081 | Not met | code | "Email guests" opens a dialog to choose recipients by response (Yes, No, Awaiting), send a copy to self, and c… |  |
| CAL-082 | Partly | screen | Right-clicking an event opens a menu with RSVP choices, Join meeting, Remove, labels and colour dots (old-UI e… | Right-click opens the event card, not a separate menu. |
| CAL-083 | Not met | code | A read-only event card offers "Copy to my calendar" and "More details". |  |
| CAL-084 | Not met | code | The clicked event chip shows a pressed state (darker with shadow) while its card is open. |  |
| CAL-085 | Partly | screen | The quick-create popover has a drag handle at the top left and a close × at the top right. | × but no drag handle. |
| CAL-086 | Met | screen | The title field shows the placeholder "Add title". |  |
| CAL-087 | Partly | screen | Type tabs Event, Task, Out of office, Focus time, Working location, Appointment schedule switch the form; the … | Meeting, Site visit, Task tabs (India adaptation). |
| CAL-088 | Met | screen | The date-time row shows the day and the start–end times, with "Time zone · Does not repeat" beneath. |  |
| CAL-089 | Partly | screen | "Find a time" and "Suggested times" buttons appear under the time. | Find a time is on the full editor; no Suggested times. |
| CAL-090 | Met | screen | "Add guests" lists the organiser first, labelled "Organizer". |  |
| CAL-091 | Not met | code | "Guest permissions" is collapsed with the summary "Modify event · Invite others · See guest list". | No guest permissions. |
| CAL-092 | N/A | code | Conferencing shows a join button, the link, and copy, settings, expand and remove icons. |  |
| CAL-093 | Partly | screen | "Add rooms", "Add location" and "Add description or attachments" rows appear with icons. | Location and description; no rooms. |
| CAL-094 | Met | screen | The calendar row shows the calendar name and colour dot, and a summary "Busy · Default visibility · Notify 10 … |  |
| CAL-095 | Met | screen | The footer has "More options" and a filled "Save". |  |
| CAL-096 | Partly | screen | The Task tab shows title, date and time, repeat, description, and "Free · Private · Do not disturb is OFF". |  |
| CAL-097 | N/A | code | The Focus time tab shows "Do not disturb — Mute Chat notifications" and "Automatically decline meetings". | No focus time. |
| CAL-098 | N/A | code | The Working location tab offers location chips (Home, offices) and "Other locations ▾". | No working location. |
| CAL-099 | N/A | code | The Working location tab links "Set repeating locations in settings". |  |
| CAL-100 | Met | screen | The popover renders in dark theme with the same layout. |  |
| CAL-101 | Met | screen | "More options" opens a full-page editor with ×, a large title field and Save at the top. |  |
| CAL-102 | Met | screen | The date row has separate start date, start time, end time, end date and a "Time zone" link. |  |
| CAL-103 | Met | screen | "All day" checkbox and "Does not repeat ▾" sit under the date row. |  |
| CAL-104 | Met | screen | The editor has tabs "Event details" and "Find a time". |  |
| CAL-105 | Partly | screen | The right column has tabs "Guests", "Suggested times" and "Rooms". | Guests only. |
| CAL-106 | Met | screen | A notification row has method, number, unit and remove; "Add notification" adds another. |  |
| CAL-107 | Met | screen | Calendar and colour pickers, a Busy/Free picker and a visibility picker appear in the editor. |  |
| CAL-108 | Not met | code | "Get an email when guests respond" is a checkbox with a help icon. |  |
| CAL-109 | Not met | code | The description has a rich-text toolbar: attach, bold, italic, underline, numbered list, bulleted list, link, … | Plain text description. |
| CAL-110 | Not met | code | A group guest shows as "Team name (42) ▾" and expands to its members. |  |
| CAL-111 | Not met | code | Each guest in the editor shows their working location under the name. |  |
| CAL-112 | N/A | code | The Rooms tab searches rooms and filters by capacity, video and features, grouped by building. | No rooms. |
| CAL-113 | N/A | code | Each room row shows name, floor, capacity and equipment, and a "Show other rooms" link. |  |
| CAL-114 | Partly | screen | The event time-zone dialog has "Use separate start and end time zones" and a searchable zone field with city r… | Every time zone; no separate start and end zones. |
| CAL-115 | Partly | screen | The colour picker offers named labels with an edit pencil, about 17 swatches and "Default". | Colour swatches; no named labels. |
| CAL-116 | Met | screen | The repeat menu offers Does not repeat, Daily, Weekly on <weekday>, Monthly on the <nth weekday>, Annually on … |  |
| CAL-117 | Met | screen | A repeating event's detail shows the rule in words ("Repeats weekly on Wednesday"). |  |
| CAL-118 | Not met | code | The grid can show up to three time zones as separate hour columns labelled with abbreviations. | One time zone column. |
| CAL-119 | Partly | screen | "View your calendar in another time zone" changes only the current view, via a city search. |  |
| CAL-120 | Not met | code | After changing the viewed zone a "Time zone saved" toast appears with ×. |  |
| CAL-121 | Met | screen | The embed footer states the display time zone in words ("India Standard Time - Kolkata"). |  |
| CAL-122 | Met | screen | Clicking a task opens a popover with date and time, list name, visibility and "Mark completed". |  |
| CAL-123 | Partly | screen | Task edit offers calendar, list, colour, Free/Busy, Do not disturb, auto-decline (disabled when Free) and visi… |  |
| CAL-124 | Met | screen | A "N pending tasks" chip in the all-day row opens the list of overdue tasks. |  |
| CAL-125 | Partly | screen | Hovering a pending task shows an edit pencil and a tick at the right of the row (2022 image; the header then r… |  |
| CAL-126 | Partly | screen | Full-screen Tasks shows a left list nav (All tasks, Starred, lists, Create new list) and one column per list. | Tasks have their own board and list (Tasks module). |
| CAL-127 | Met | screen | Overdue tasks show a red relative due chip ("3 days ago"). |  |
| CAL-128 | Partly | screen | A list with no open tasks shows an illustration, "All tasks complete" and "Nice work!", with "Completed (N)" b… |  |
| CAL-129 | N/A | code | Focus time blocks show a headphones icon before the title. | No focus time or working location. |
| CAL-130 | N/A | code | Working location appears as a thin chip above the all-day row, and part-day locations as tall blocks. | No focus time or working location. |
| CAL-131 | N/A | code | Out of office spans a week row as a thin bar in phone Month view. | No focus time or working location. |
| CAL-132 | Not met | code | A promo card offers a ready-made booking page with "Edit" and "Preview & share". | No appointment schedules or public booking page yet. |
| CAL-133 | Not met | code | Creating an appointment schedule replaces the side panel with a stepwise form ending in "Next". | No appointment schedules or public booking page yet. |
| CAL-134 | Not met | code | The form asks "Appointment duration" with a minutes drop-down. | No appointment schedules or public booking page yet. |
| CAL-135 | Not met | code | Weekly availability has one row per day with start–end, ⊘ (unavailable), ⊕ (add period) and copy. | No appointment schedules or public booking page yet. |
| CAL-136 | Not met | code | Days without availability read "Unavailable" with ⊕. | No appointment schedules or public booking page yet. |
| CAL-137 | Not met | code | Availability repeat offers Does not repeat, Repeat weekly, Custom…. | No appointment schedules or public booking page yet. |
| CAL-138 | Not met | code | The Scheduling window section summarises the booking range ("60 days to 12 hours before" in Google's example) … | No appointment schedules or public booking page yet. |
| CAL-139 | Not met | code | "Adjusted availability" offers "Change a date's availability". | No appointment schedules or public booking page yet. |
| CAL-140 | Not met | code | "Booked appointment settings" summarises buffer and daily maximum ("No buffer time · No maximum bookings per d… | No appointment schedules or public booking page yet. |
| CAL-141 | Not met | code | "Check calendars for availability" lists calendars to check for conflicts, with "Show all calendars". | No appointment schedules or public booking page yet. |
| CAL-142 | Not met | code | While editing a schedule, bookable time is previewed on the grid as light-blue columns divided into slot tiles… | No appointment schedules or public booking page yet. |
| CAL-143 | Not met | code | Payments step offers "Require payment when booking", amount and currency, and a cancellation policy text. | No appointment schedules or public booking page yet. |
| CAL-144 | Not met | code | The public booking page shows host, title, duration, conferencing note and description. | No appointment schedules or public booking page yet. |
| CAL-145 | Not met | code | The booking page has a time-zone drop-down, a mini month with bookable days highlighted and day columns of slo… | No appointment schedules or public booking page yet. |
| CAL-146 | Not met | code | Days with no slots show a dash in their column. | No appointment schedules or public booking page yet. |
| CAL-147 | Not met | code | The Time Insights panel shows Time breakdown, a By type / By color toggle, a donut, hours per category, and a … |  |
| CAL-148 | Not met | code | Time Insights shows "Remaining" hours based on working hours with "Adjust working hours". |  |
| CAL-149 | Not met | code | Settings opens as a full page with "← Settings", a left nav of General, Add calendar, Import & export, and per… | No calendar settings page. |
| CAL-150 | Not met | code | The selected calendar expands to sub-pages: Calendar settings, Access permissions for events, Share with speci… |  |
| CAL-151 | Partly | code | Sharing with a person offers five levels from "See only free/busy (hide details)" to "Make changes and manage … | Private events show "Busy" to non-guests; no sharing levels. |
| CAL-152 | Not met | code | "Shared with" lists each person with avatar, name, email and their level in a drop-down. |  |
| CAL-153 | Partly | code | A user without rights sees "You do not have permission to edit access for this calendar" and disabled controls… |  |
| CAL-154 | Not met | code | Each calendar's settings have "Event duration & buffer": default duration and a buffer ("Start 5 minutes later… |  |
| CAL-155 | Met | screen | Appearance offers Light, Dark and Device default with thumbnails and radios. | Light, Dark, Device in the profile. |
| CAL-156 | Not met | code | Appearance offers Color set and Information density (Responsive to your screen, Comfortable, Compact). |  |
| CAL-157 | Met | screen | Dark theme applies to the whole grid and side panel. |  |
| CAL-158 | Met | screen | The phone Schedule view lists days with day labels at the left and event cards at the right. |  |
| CAL-159 | Met | screen | The phone top bar has ☰, month name with ▾, search, a today icon showing the date, tasks and avatar. |  |
| CAL-160 | Met | screen | Multi-day all-day items are labelled with their day count ("(Day 1/2)") in Schedule view. |  |
| CAL-161 | Met | screen | A now line with a dot is drawn between Schedule cards at the current time. |  |
| CAL-162 | Met | screen | The drawer lists Schedule, Day, 3 Day, Week, Month, Refresh and per-account calendar checkboxes. |  |
| CAL-163 | Met | screen | Tapping a slot draws a provisional block with handles and opens a bottom sheet with ×, Save, title, time and g… |  |
| CAL-164 | Met | screen | Event detail on the phone is full screen with edit and ⋮ at the top and an RSVP bar pinned to the bottom. |  |
| CAL-165 | Met | screen | Phone month view shows tiny chips per day and today in a filled circle. |  |
| CAL-166 | Met | screen | The phone app has a dark theme. |  |
| CAL-167 | Not met | code | A home-screen widget lists the next events with a "+" to create. |  |
| CAL-168 | N/A | code | The phone create sheet offers a Birthday type with name, birth date and two default reminders. |  |
| CAL-169 | Partly | screen | On iPhone the create sheet uses "Cancel" and "Save" text buttons. |  |
| CAL-170 | Met | screen | On iPhone a floating "+" sits at the bottom right of the grid. | One floating + (review 4 fix, browser check). |
| CAL-171 | Partly | screen | On a large Android screen (foldable) the left pane shows a large mini month with up to three dots under each b… |  |
| CAL-172 | Partly | screen | On a large Android screen the top bar has a four-icon segmented view switcher. |  |
| CAL-173 | Not met | code | On a large Android screen event detail opens as a side panel while the grid stays visible. |  |
| CAL-174 | Met | screen | At phone width the embed shortens the title to "Oct 2026", drops the Today button and moves the time zone to a… |  |
| CAL-175 | Met | screen | At phone width Schedule view keeps one row per day with day name and date. |  |
| CAL-176 | Partly | screen | The embed toolbar has a print button. | Print from the event card. |
| CAL-177 | N/A | code | The embed offers Schedule, Week and Month views from a menu. | No embed. |
| CAL-178 | Met | screen | Dragging the bottom edge of an event block shows a vertical resize cursor and changes the end time. |  |
| CAL-179 | Met | screen | Dragging an event block shows a four-way move cursor and moves it to a new time or day. |  |
| CAL-180 | Met | screen | Moving an event that has guests asks "Would you like to send update emails to existing Google Calendar guests?… | "Send update to guests?" after a move (review 4 fix). |
| CAL-181 | Met | screen | Saving a new event with guests asks "Would you like to send invitation emails to Google Calendar guests?" with… |  |
| CAL-182 | Met | screen | After a move, a snackbar "Event rescheduled to <date, time>" offers Undo and ×. |  |
| CAL-183 | Met | screen | After a save, a snackbar "Event saved" offers Undo and ×. | One toast per save (browser check). |
| CAL-184 | Met | screen | After a delete, a snackbar "Event deleted" offers Undo and ×. |  |
| CAL-185 | Met | screen | Deleting a repeating event opens "Delete recurring event" with This event, This and following events, All even… |  |
| CAL-186 | Met | screen | "Custom…" opens "Custom recurrence": Repeat every N with a unit, Repeat on weekday toggles, Ends Never / On a … |  |
| CAL-187 | Met | screen | Time fields open a scrolling list in 15-minute steps. |  |
| CAL-188 | Partly | screen | Adding a guest overlays the guest's busy time on the grid and flags a "Busy" conflict on the guest row. | Find a time shows busy time; no conflict flag on the guest row. |
| CAL-189 | Partly | screen | Quick create offers "Find a time" and "Suggested times" buttons once guests are added. |  |
| CAL-190 | Not met | code | The full editor header has "More actions ▾" beside Save and, for events with guests, an "RSVP: Yes ▾" chip wit… |  |
| CAL-191 | Partly | screen | The editor's Guests tab summarises responses ("2 guests · 1 yes in a meeting room · 1 awaiting") above Guest p… |  |
| CAL-192 | N/A | code | Where Gemini meeting notes are available and turned on, the editor shows "Gemini will take meeting notes" with… |  |
| CAL-193 | Met | screen | Year view shows twelve small month grids in a 4 × 3 layout with today circled and the year as the title. |  |
| CAL-194 | Met | screen | In web Month view, timed events show a dot, start time and title on one line; all-day events are filled bars. |  |
| CAL-195 | Met | screen | With "Show completed tasks" on, completed tasks stay on the grid in a faded style. |  |
| CAL-196 | Met | screen | Search turns the header into "← Search" with a search field, clear × and a filter ▾. |  |
| CAL-197 | Partly | screen | Typing in Search shows suggestions with matching events, organiser and date. |  |
| CAL-198 | Met | screen | Search results replace the grid with one row per occurrence (date, colour dot, time or "All day", title) and t… |  |
| CAL-199 | Met | screen | Clicking a search result opens the event popover over the results. |  |
| CAL-200 | Not met | code | The search filter panel has Search in (calendars), What, Who, Where, Doesn't have, Date from–to, Reset and Sea… |  |
| CAL-201 | Partly | screen | "?" opens a Keyboard shortcuts dialog with a search field, sections and key chips (Previous period P or K, Nex… | Shortcuts dialog with sections; keys are plain text, not keycaps. |
| CAL-202 | Not met | code | The Settings gear menu offers Settings, Trash, Appearance, Print and Get add-ons. |  |
| CAL-203 | Not met | code | Print opens "Print preview" with print range, font size, orientation, declined events, black and white, descri… |  |
| CAL-204 | Not met | code | Settings > General lists Language and region, Time zone, World clock, Event settings, Notification settings, V… |  |
| CAL-205 | Not met | code | General > Event settings sets default guest permissions, who may add invitations ("Only if the sender is known… |  |
| CAL-206 | Not met | code | Time zone settings offer "Ask to update my primary time zone to current location", a primary zone with a label… |  |
| CAL-207 | Not met | code | A world clock in the side panel lists named zones with current time and a day/night icon. |  |
| CAL-208 | Not met | code | Workspace accounts can show a week-number badge beside the range title ("Week 32"). |  |
| CAL-209 | Not met | code | A calendar's ⋮ in the side panel offers "Display this only", "Settings and sharing" and a colour palette with … |  |
| CAL-210 | Not met | code | A calendar's settings page shows Name, Description, Time zone, Owner, "Export calendar" and a sub-nav includin… |  |
| CAL-211 | N/A | code | Personal accounts show an "Upgrade" button and only Event, Task and Appointment schedule in quick create. |  |
| CAL-212 | Not met | code | An alternate calendar date can be shown under each date in the week header. |  |
| CAL-213 | Partly | screen | The event popover offers "Invite via link" and the trash icon has the tooltip "Delete event". | Copy link; no Invite via link. |
| CAL-214 | Not met | code | The Scheduling window dialog sets Starts (Now or a date) and Ends (Never or a date); the section sets maximum … | No booking pages. |
| CAL-215 | Not met | code | The booking form asks First name, Surname and Email address; "+ Add an item" adds custom questions with a Requ… | No booking pages. |
| CAL-216 | Not met | code | Clicking an appointment schedule on the grid opens a popover with summary, booking form, calendars checked, Pr… | No booking pages. |
| CAL-217 | Not met | code | The owner viewing the booking page sees a "Viewing as … · See what others see" banner with Edit and Share. | No booking pages. |
| CAL-218 | Not met | code | Picking a slot on the booking page opens a dialog with the slot time, "Your contact info" fields and Book. | No booking pages. |
| CAL-219 | Met | screen | The 2026 Android drawer lists Schedule, Day, 3 days, Week, Month, Refresh, Settings, Help & feedback. |  |
| CAL-220 | Partly | screen | Android full-screen create has type chips Event, Task, Birthday, an All-day switch, time zone, repeat, "Add pe… |  |
| CAL-221 | Partly | screen | Android create lower fields: location, notification with ×, Add notification, Default color, description, Driv… |  |
| CAL-222 | N/A | code | Events created from Gmail reservations show reservation details and "View source email". |  |
| CAL-223 | N/A | code | Where Gemini in Calendar is available (Workspace, rolling out late 2026), the top bar has a Gemini sparkle but… |  |
| CAL-224 | Not met | code | Dragging down across empty slots in Week view draws a coloured "(No title)" block for that span (e.g. 9:45 – 1… | Click creates a one-hour block; dragging across slots does not draw a span. |
| CAL-225 | Met | screen | More options opens the full editor (title, Save, date/time row, Time zone, All day, "Does not repeat"). Its "F… | Find a time tab; × asks before discarding only when something changed (browser check). |
