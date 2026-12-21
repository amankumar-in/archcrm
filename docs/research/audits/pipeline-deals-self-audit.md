# Pipeline and Deals: self-audit against docs/research/pipeline-deals.md

21 Dec 2026, by the builder, before independent review. Each checklist item is marked **Met**, **Partly**, **Not met** or **N/A** (does not apply to an Indian interior or architecture firm, with the reason).
"How checked" says whether I saw it on screen (local and live, often by the browser check script `web/e2e/pipeline-regressions.mjs`) or only read the code. Items checked only in the code are less certain.

**Totals:** 109 met, 56 partly, 77 not met, 6 not applicable, of 248.

**Biggest gaps:** products on deals (left to quotations), automations and reports, deal labels, followers and participants, custom and required fields per stage, saved board filters with a builder, pinned notes, forecast categories and goals, the sidebar's customisation.

| Item | Status | How checked | Requirement | Note |
|---|---|---|---|---|
| PIP-001 | Partly | screen | The Deals page shows four view buttons in one segmented control: pipeline, list, forecast, archive; the curren… | Board, list and forecast are one segmented control; the Archive view is a button in the list, not a fourth segment. |
| PIP-002 | Partly | screen | A green "+ Deal" button sits next to the view buttons. | "+ Deal" is next to the views, in the brand blue (green is reserved for Won). |
| PIP-003 | Not met | code | The caret on "+ Deal" opens "Import deals to this pipeline" and "Import data". | No caret with "Import deals"; deals are created from leads, imports go through Leads. |
| PIP-004 | Met | screen | The toolbar shows the number of deals in the current board ("13 deals"). | "3 deals". |
| PIP-005 | Met | screen | An "i" button next to the count opens a summary with total value, weighted value and deal count. | Info popover with total, weighted and count. |
| PIP-006 | N/A | code | The summary popover breaks totals down by currency, one row per currency with total, weighted and count. | One currency (INR) per firm. |
| PIP-007 | N/A | code | In an older layout, the toolbar shows "total · ⚖ weighted · N deals" inline (current layout: count plus "i"). | Older layout. |
| PIP-008 | Met | screen | The pipeline selector button shows a kanban icon, the pipeline name (truncated with an ellipsis if long) and a… | Kanban icon, name with ellipsis, caret. |
| PIP-009 | Met | screen | A pencil button sits next to the pipeline selector; it opens the pipeline editor. | Pencil opens the pipeline editor. |
| PIP-010 | Partly | screen | A "Filter" button with caret sits right of the pencil; once an owner is chosen its label shows that owner ("Li… | Filter button with caret; the label does not change to the chosen owner. |
| PIP-011 | Met | screen | A "..." overflow button sits at the far right of the toolbar. |  |
| PIP-012 | Not met | code | A "Pin filters" control and an "Add condition" control sit under the toolbar. | No Pin filters / Add condition row. |
| PIP-013 | Met | screen | "Sort by: Next activity" link with caret and a separate direction arrow sit at the right under the toolbar. | "Sort by: Next activity" and a direction arrow. |
| PIP-014 | Met | screen | The selector menu lists every visible pipeline with a tick on the current one. |  |
| PIP-015 | Not met | code | Hovering a pipeline in the menu highlights it and shows a pencil to edit that pipeline. | No pencil on hover in the menu; the pencil button edits the current pipeline. |
| PIP-016 | Met | screen | The menu marks a different pipeline as current once it is chosen (tick moves; button label changes). |  |
| PIP-017 | Not met | code | The menu contains "Reorder pipelines". | No Reorder pipelines. |
| PIP-018 | Not met | code | The menu contains "Pipeline visibility". | No pipeline visibility. |
| PIP-019 | Met | screen | The menu contains "Customize deal cards". | Customise deal cards (browser check). |
| PIP-020 | Not met | code | The menu contains "Pipeline layout settings". | No layout settings. |
| PIP-021 | Met | screen | The menu ends with a blue "+ New pipeline" item. | "New pipeline" at the end (not blue). |
| PIP-022 | Met | screen | Each stage is a column with a chevron-shaped header pointing to the next stage. |  |
| PIP-023 | Met | screen | Each header shows the stage name in bold. |  |
| PIP-024 | Met | screen | Each header shows the stage value and "N deals" separated by a middle dot. |  |
| PIP-025 | Met | screen | When the stage probability is below 100% the header shows a scale icon and the weighted value. | Hidden when Deal probability is off (browser check). |
| PIP-026 | Met | screen | A stage whose value is not weighted shows the plain total without the scale icon. |  |
| PIP-027 | Partly | screen | Hovering the stage name shows a tooltip with "Total" value and count and a "By currency" breakdown. | Native tooltip with total and count; no currency breakdown (one currency). |
| PIP-028 | Not met | code | A "..." appears on a stage header on hover. | No ⋯ on stage headers. |
| PIP-029 | Met | screen | A long stage name is truncated with an ellipsis in the header. |  |
| PIP-030 | Met | screen | An empty stage keeps its header (name and zero value) and an empty column. | Empty columns keep the header; no "No deals" text now. |
| PIP-031 | Partly | screen | Hovering a column shows a "+" under its last card. | "+ Add deal" shows on hover at the top of the column, not under the last card. |
| PIP-032 | Met | screen | A stage header count and value drop after a card leaves it ("Qualified" 4 deals $1,952.32 → 3 deals $1,352.32)… |  |
| PIP-033 | Met | screen | The board scrolls vertically when a column has more cards than fit. |  |
| PIP-034 | Partly | screen | A card shows the deal title in bold, wrapping to two lines when long. | Title wraps to two lines; medium weight, not bold, per the design audit (S13). |
| PIP-035 | Met | screen | A card shows "organization, person" on one grey line, truncated with an ellipsis. |  |
| PIP-036 | Met | screen | A card shows an owner/person avatar icon and the value with its currency symbol. | Owner avatar and ₹ value. |
| PIP-037 | Not met | code | A deal with a label shows a short coloured bar above the title in the label's colour. | No deal labels. |
| PIP-038 | N/A | code | Different values in different currencies show their own symbols on cards (€, $). | INR only. |
| PIP-039 | Met | screen | A deal with an overdue activity shows a red circle with a left chevron, and sits at the top of the stage. |  |
| PIP-040 | Met | screen | A deal with an activity due today shows a green circle with a right chevron. |  |
| PIP-041 | Met | screen | A deal with only future activities shows a grey circle with a right chevron and sits lowest. |  |
| PIP-042 | Met | screen | A deal with no activity shows a yellow warning triangle, below overdue/today deals and above future ones. |  |
| PIP-043 | Met | screen | Clicking the activity icon opens a popover listing planned activities with a done checkbox, type icon, title a… | Activity popover lists planned items. |
| PIP-044 | Met | screen | The popover has a "+ Schedule an activity" button that opens the Schedule an activity window. |  |
| PIP-045 | Partly | screen | Clicking the warning triangle opens an empty state "Schedule activities to help you achieve your sales goals" … | Empty state and Schedule button; no illustration. |
| PIP-046 | Partly | screen | Hovering the card subtitle shows "Linked person: …" / "Linked organization: …". | Native tooltip shows the subtitle; not "Linked person:". |
| PIP-047 | Not met | code | Hovering the card value shows "Value" and the weighted value with probability %. | No value hover with weighted value. |
| PIP-048 | Met | screen | Clicking a card opens the deal detail view. |  |
| PIP-049 | Met | screen | The default sort within a stage is "Next activity" (marked "(default)"): overdue, then today, then no activity… |  |
| PIP-050 | Met | screen | A deal idle longer than its stage's rotting days shows a pale red card background. |  |
| PIP-051 | Met | screen | A rotting card shows a red pill with the rotting days ("23d") before the value. |  |
| PIP-052 | Met | screen | Rotting is set per stage with a "Rotting in (days)" toggle and number field in the pipeline editor. | Rotting days per stage in the editor (browser check). |
| PIP-053 | Partly | screen | A stage with rotting on shows "bell icon + N days" next to its probability in the editor header. | The editor card shows probability; rotting shows in the field, not as "bell + N days" in the header. |
| PIP-054 | Met | screen | A rotting card keeps its activity status icon (here the yellow triangle) on top of the red tint. |  |
| PIP-055 | Met | screen | A saved filter "Rotten deals" lists rotting deals. | "Rotten deals" in the Filter menu. |
| PIP-056 | Not met | code | The Filter dropdown has a search box "Search owner or filter". | Filter menu has no search box. |
| PIP-057 | Not met | code | The Filter dropdown has tabs "Favorites", "Owners", "Filters". | No Favorites / Owners / Filters tabs. |
| PIP-058 | Partly | screen | Predefined filters include "All deleted deals", "All lost deals", "All open deals", "All won deals". | "Show won and lost deals" toggle with a period; no "All deleted deals" filter (Restore deleted deals instead). |
| PIP-059 | N/A | code | A filter "Deals with empty pipeline or stage" exists. | Every deal has a pipeline and stage. |
| PIP-060 | Not met | code | A blue "+ Add new filter" button is fixed at the bottom of the dropdown. | No "+ Add new filter" builder on the board. |
| PIP-061 | Partly | screen | The filter builder has "Match ALL of these conditions" and "And match ANY of these conditions" groups. | The list view has All filters with AND groups joined by OR; the board does not. |
| PIP-062 | Partly | screen | A condition row has entity, field, operator and value; status allows several values as chips. | List filter rows; no multi-value status chips on the board. |
| PIP-063 | Not met | code | The builder suggests a readable filter name and has "Save selected columns with the filter", "Preview" and "Sa… | No saved board filters with a suggested name. |
| PIP-064 | Met | screen | Quick filter conditions show as chips "Field is Value ×". |  |
| PIP-065 | Met | screen | Clicking × on a chip removes that condition and the board updates. |  |
| PIP-066 | Not met | code | After the first chip, a funnel icon adds more conditions. |  |
| PIP-067 | Partly | screen | The Sort by menu lists Next activity (default), Deal title, Deal value, Linked person, Linked organization, Ex… | Sort options: next activity, value, name, close date, created, updated; no linked person/organisation. |
| PIP-068 | Met | screen | The current sort shows a tick and "(default)" marks the default. |  |
| PIP-069 | Met | screen | The arrow button reverses the sort order. |  |
| PIP-070 | Met | screen | A card can be dragged; it follows the pointer above the board and leaves an empty slot. |  |
| PIP-071 | Met | screen | The column under the pointer darkens to show the drop target. |  |
| PIP-072 | Met | screen | Dropping on another stage moves the deal there. |  |
| PIP-073 | Met | screen | While dragging, a bar appears at the bottom with zones "DELETE", "LOST", "WON", "MOVE TO". |  |
| PIP-074 | Met | screen | Zones have dashed outlines; LOST text is red and WON text is green when idle. |  |
| PIP-075 | Met | screen | Hovering LOST fills it solid red with white text. |  |
| PIP-076 | Met | screen | Hovering DELETE fills it solid grey. |  |
| PIP-077 | Met | screen | (As of help-centre text and recording; recheck against the Aug 2026 toggle.) After a drop on WON, LOST or DELE… |  |
| PIP-078 | Not met | code | (As of help-centre recording.) After closing a deal by drag, a popover anchored to the toolbar "..." button sa… | No "You can access won, lost and deleted deals" popover after a drop. |
| PIP-079 | Not met | code | The popover has an × to dismiss it. |  |
| PIP-080 | Met | screen | (Aug 2026) Won and lost deals can be shown in the pipeline view (the release note calls it a persistent toggle… | "Show won and lost deals" toggle, off by default. |
| PIP-081 | Met | screen | Dropping on MOVE TO opens "Move/convert" with a card preview. |  |
| PIP-082 | Partly | screen | Move/convert has "Save to..." (Deals), "Pipeline" and a "Stage" chevron bar. | Pipeline and stage as selects, not a chevron bar. |
| PIP-083 | Not met | code | Hovering a stage segment in the bar shows the stage name in a tooltip. |  |
| PIP-084 | Met | screen | Move/convert has "Cancel" and "Save"; Save moves the deal to the chosen pipeline and stage. |  |
| PIP-085 | Not met | code | Moving into a stage with empty required fields opens "Required Fields" naming the stage, and the deal stays pu… | No required fields per stage. |
| PIP-086 | Not met | code | The Required Fields dialog's Save stays disabled until the field is filled; "Close" cancels the move. |  |
| PIP-087 | Met | screen | The editor has a "Pipeline name" field. | Browser check. |
| PIP-088 | Met | screen | The editor has a "Deal probability" toggle with info icon. | Deal probability switch with an ⓘ hint; turning it off hides weighted values (browser check). |
| PIP-089 | Partly | screen | The editor has "Cancel" and a green "Save changes" at the top right. | Cancel and Save changes at the top right; Save is brand blue, not green. |
| PIP-090 | Met | screen | Each stage card has "Name", "Probability" (0-100) and "Rotting in (days)". |  |
| PIP-091 | Partly | screen | Each stage card header shows the probability with a scale icon. | Shows the % but no scale icon. |
| PIP-092 | Met | screen | Each stage card has a drag handle at its top right. | Drag handle on each open stage. |
| PIP-093 | Met | screen | Hovering between stage cards shows "+" which inserts a "New Stage" at that place. | "+" before each stage on hover; new stage at 100% (browser check). |
| PIP-094 | Met | screen | Each stage card has "Delete Stage" (trash icon) at the bottom. |  |
| PIP-095 | Met | screen | The editor "..." menu offers "Duplicate pipeline" and "Delete pipeline". | Duplicate (browser check) and Delete (only without deals; API test). |
| PIP-096 | Met | screen | New stage probability defaults to 100. |  |
| PIP-097 | Met | screen | "Customize deal cards" opens a panel stating it applies to the named pipeline and only to the current user. | "Applies to the … pipeline and only to you" (browser check). |
| PIP-098 | Met | screen | The panel has "Search fields". |  |
| PIP-099 | Partly | screen | "VISIBLE ON DEAL CARD (6/7)" shows the count against the maximum of 7. | Counter shows n/8 with the title counted; Pipedrive shows n/7. |
| PIP-100 | Met | screen | Title is always shown and cannot be unticked (greyed). |  |
| PIP-101 | Partly | screen | "AVAILABLE FIELDS" has Deal / Person / Organization tabs. | Deal and Person tabs; no Organization (no organisation object on deals). |
| PIP-102 | Met | screen | Footer has "Default", "Cancel", "Save". |  |
| PIP-103 | Met | screen | "+ Deal" opens a modal "Add deal" with ×. | Browser check. |
| PIP-104 | Partly | screen | Fields in order: Contact person, Organization, Title, Value + currency, Pipeline, Pipeline stage, Label, Proba… | Contact person, title, value, pipeline, stage bar, expected close, owner; no organisation, label, probability, custom fields or Visible to. |
| PIP-105 | Partly | screen | Contact person and Organization are autocomplete fields with person and building icons. | Person search with a "new person" option; no organisation field. |
| PIP-106 | Met | screen | Choosing an existing organization prefills the Title. | Choosing the person prefills the title (browser check). |
| PIP-107 | Partly | screen | Value has a separate currency dropdown. | Shows ₹ INR; no currency choice (one currency). |
| PIP-108 | Not met | code | An "Add products" link sits under Value. | No products on deals; line items live on quotations. |
| PIP-109 | Met | screen | Pipeline stage is picked by clicking a segment of a chevron bar; the first stage is selected by default. | Chevron bar, first stage by default (browser check). |
| PIP-110 | Not met | code | Probability field shows a "%" suffix. | No deal-level probability field. |
| PIP-111 | Not met | code | A single-option custom field can render as a segmented button group. | No custom fields. |
| PIP-112 | Not met | code | "Visible to" defaults to "Item owner's visibility group". | No visibility setting per deal. |
| PIP-113 | Partly | screen | The right column shows the linked person's fields (phone, email with type, "+ Add phone", "+ Add email"). | New person: phone, e-mail, source. Existing: phone only; no "+ Add phone/email". |
| PIP-114 | Not met | code | Footer shows a counter ("88/60,000"; meaning unverified) with info icon, "Cancel" and "Save". |  |
| PIP-115 | Not met | code | Footer has an "Import" link. |  |
| PIP-116 | Met | screen | The title is large at top left. |  |
| PIP-117 | Partly | screen | The owner shows as avatar, name, "Owner" caption and caret. | Avatar, name and "Owner"; owner is changed in the sidebar, no caret here. |
| PIP-118 | Not met | code | A "N follower(s)" dropdown lists followers and offers "+ Add a follower" and "Start following". | No followers. |
| PIP-119 | Met | screen | Green "Won" and red "Lost" buttons sit in the header. | Won and Lost use the success and danger tokens. |
| PIP-120 | Met | screen | A progress bar shows one chevron segment per stage, green up to the current stage, grey after. |  |
| PIP-121 | Met | screen | Each segment shows days spent in that stage. |  |
| PIP-122 | Met | screen | Segments can also show the stage name ("16 days · First call"). |  |
| PIP-123 | Met | screen | Under the bar, "Pipeline → Stage" breadcrumb is shown in blue. |  |
| PIP-124 | Met | screen | Clicking the breadcrumb opens a popover with pipeline dropdown, stage bar, Cancel and Save. |  |
| PIP-125 | Partly | screen | A lost deal shows a red "LOST" pill, a "Reopen" button, and red progress segments. | Lost pill and Reopen; segments are not turned red. |
| PIP-126 | Not met | code | The owner hover card shows name, email and team. | No owner hover card. |
| PIP-127 | Met | screen | "Lost" opens a "Mark as Lost" modal. | Browser check. |
| PIP-128 | Met | screen | The modal has "Lost reason" with "Select a reason". | "Why was it lost?" with "Choose". |
| PIP-129 | Met | screen | The modal has "Comments (optional)". |  |
| PIP-130 | Met | screen | The modal links "Manage lost reasons on Company settings". | "Manage lost reasons" (browser check). |
| PIP-131 | Met | screen | The modal has "Cancel" and a red "Mark as lost". |  |
| PIP-132 | Met | screen | The lost comment appears as a note in Focus after marking lost. | The comment shows as a note (browser check, API test). |
| PIP-133 | Not met | code | A "Filter fields" search box at the top of the sidebar filters fields by name. |  |
| PIP-134 | Not met | code | Sections are collapsible with a chevron. | Side panels are not collapsible. |
| PIP-135 | Partly | screen | Summary shows labels, value with "+ Products", person, organization, "Add deal to sequence"; when Scores is on… | Value, pipeline, lead; no products, sequence or score. |
| PIP-136 | Partly | screen | Summary shows expected close date (flag icon), probability (scale icon) and "Add labels". | Expected booking date; no probability or labels. |
| PIP-137 | Not met | code | Summary shows "N products" and ACV/ARR/MRR when recurring products exist. |  |
| PIP-138 | Partly | screen | Empty summary values show as prompts ("Set deal probability", "Set expected close date" in the older layout; "… | Empty values show "—", not prompts. |
| PIP-139 | Not met | code | "+ Participants" appears in the summary. |  |
| PIP-140 | Not met | code | Summary "..." menu has "Customize Summary" and "Manage sidebar sections". |  |
| PIP-141 | Not met | code | Manage sidebar sections lists sections with on/off toggles and drag handles and a "Done" button. |  |
| PIP-142 | Not met | code | Customize Summary pane says "These settings apply to all users" and lets fields be dragged into order or into … |  |
| PIP-143 | Not met | code | Details section header has a filled-fields filter icon, a pencil (bulk edit) and "...". |  |
| PIP-144 | Met | screen | Empty field values show as "-". |  |
| PIP-145 | Not met | code | When important fields are missing a "Please fill" section with yellow markers lists them. |  |
| PIP-146 | Not met | code | The label picker has search, coloured labels, hover pencil, and "+ Add new label". | No labels. |
| PIP-147 | Not met | code | Entering a probability above 100 shows "Input must be an integer between 0 and 100" and blocks save. | No probability field on the deal. |
| PIP-148 | Partly | screen | The composer has tabs Activity, Notes, Call, Email, Files, Documents, Invoice (and WhatsApp when connected). | Notes and Activity tabs only. |
| PIP-149 | Met | screen | The Activity tab shows "Click here to add an activity...". |  |
| PIP-150 | Partly | screen | The Notes tab shows "Take a note, @name..." and a notes counter. | No @mentions or counter. |
| PIP-151 | Partly | screen | "Focus" lists open activities with a done circle, due date, owner, person and organization, and a "..." menu. | Focus lists scheduled meetings with date and type; no done circle or ⋯. |
| PIP-152 | Not met | code | Pinned notes appear in Focus with a yellow background, "Add a comment" and an unpin icon. | No pinned notes. |
| PIP-153 | Not met | code | Focus has an "Expand all items" toggle and collapses via its chevron. |  |
| PIP-154 | Met | screen | With nothing open Focus shows "No focus items yet". | "Nothing scheduled". |
| PIP-155 | Partly | screen | History has tabs All, Notes (n), Activities (n), Emails, Files, Documents, Invoices, Engagement, Changelog. | All, Notes and Changelog. |
| PIP-156 | Met | screen | History shows stage changes as "Stage: A → B" with time, user and source ("(Web App)"). |  |
| PIP-157 | Partly | screen | History shows field changes "Field: old → new" with the new value in green. | "Value changed from … to …" in plain text; no green new value. |
| PIP-158 | Not met | code | Several changes at once are grouped with "N CHANGES" and "Show all". |  |
| PIP-159 | N/A | code | Changes made by an automation name the automation as a link. | No automations. |
| PIP-160 | Partly | code | Done activities appear in History with a green tick. |  |
| PIP-161 | Met | screen | The window is titled "Schedule an activity" and has a title field. | Scheduling opens the calendar event editor. |
| PIP-162 | Partly | screen | A row of icon buttons selects the activity type. | Type is a select, not icon buttons. |
| PIP-163 | Not met | code | End time dropdown shows each option with its duration ("8:30 AM (1 h)"). |  |
| PIP-164 | Met | screen | "Add guests, location, video call, description" links expand extra fields. | Guests, location and description on the full editor. |
| PIP-165 | Met | screen | A Busy/Free dropdown is present. | Show as Busy/Free. |
| PIP-166 | Not met | code | A note area says notes are visible in the CRM but not to guests. |  |
| PIP-167 | Partly | screen | Owner and links to deal/lead/project, people and organization are shown. |  |
| PIP-168 | Partly | screen | A day calendar on the right shows existing activities and the new one in blue, with a now-line. | Find a time day grid; not beside the form. |
| PIP-169 | Partly | screen | Footer has "Mark as done", "Cancel", "Save". | No "Mark as done". |
| PIP-170 | Met | screen | The forecast view shows date columns (months by default). |  |
| PIP-171 | Met | screen | The toolbar has «, ‹, Today, ›, » navigation. |  |
| PIP-172 | Partly | code | The toolbar has "All pipelines" and owner ("Everyone") dropdowns. | Pipeline from the toolbar; no "Everyone" owner dropdown in the forecast. |
| PIP-173 | Met | screen | Each column header shows open value, "+won" value in green, and the combined total. |  |
| PIP-174 | Partly | code | Hovering a header figure explains it ("…potential value for this period combining the value of won and open de… |  |
| PIP-175 | Met | screen | Weighted periods show "N% of $X". |  |
| PIP-176 | Met | screen | Forecast cards have a green bar at the bottom whose length shows pipeline progress. |  |
| PIP-177 | Partly | code | The gear menu has Show by: Deal created, Expected close date, Latest web visit. | Show by expected close date only. |
| PIP-178 | Met | code | The gear menu has Arrange by: Won deals first, Open deals first. |  |
| PIP-179 | Met | screen | The gear menu has Change interval: Week, Month, Quarter. |  |
| PIP-180 | Partly | code | The gear menu has Number of columns: 3, 4, 5. |  |
| PIP-181 | Met | screen | Dragging a forecast card to another column moves it there (changing its expected close date); the source colum… |  |
| PIP-182 | Met | screen | The list header shows total, weighted total and count. |  |
| PIP-183 | Met | screen | Hovering a deal title shows a hovercard with value, person, organization, close date, progress bar and pipelin… | Browser check. |
| PIP-184 | Partly | screen | Hovering a cell shows a pencil for inline edit. | Pencil on Value and Expected booking date only (browser check). |
| PIP-185 | Met | screen | Won deals show in green text and lost in red in the list. |  |
| PIP-186 | Met | screen | A gear at the end of the header row chooses columns. |  |
| PIP-187 | Partly | screen | Selecting rows shows "Send group email", "Schedule activities (n)", "Add to sequences (n)", "Convert to leads"… | Assign owner, Move to stage, Schedule activities, Bulk edit, Archive, Delete, Export; no group e-mail, sequences or convert to leads. |
| PIP-188 | Met | code | A "Bulk edit" side panel shows fields with "Keep current value". | Owner, stage, expected booking date with "Keep current value". |
| PIP-189 | Partly | screen | Hovering a list column header shows a funnel icon; clicking it opens a quick filter for that column ("Value is… | Column ⋯ menu has "Filter by this column" (opens the All filters panel); no funnel on hover. |
| PIP-190 | Partly | screen | The archive view lists archived deals with an "Archive status" column. | Archive view (browser check); no "Archive status" column. |
| PIP-191 | Met | screen | Restore data lists deleted deals with deleted by, time and type, checkboxes and "Restore deals (n)". | Restore deleted deals, 30 days (browser check, API test). |
| PIP-192 | Not met | code | An automation can add steps "Instant condition", "If/else condition", "Wait for condition", "Action", "Delay". | No automations. |
| PIP-193 | Not met | code | Automation actions include Activity, Deal, Email, Note, Person, Organization, Project, Webhook. |  |
| PIP-194 | Not met | code | Reports can be added for Deal with types Performance, Conversion, Duration, Progress, Products. | Reports are another module. |
| PIP-195 | Not met | code | The conversion report shows a bar per stage and a win rate. |  |
| PIP-196 | N/A | screen | The phone app has bottom tabs Focus, Deals, Activities, Contacts, More. | The app's own bottom tabs (Home, Leads, Projects, My work, More). |
| PIP-197 | Partly | screen | The Deals tab title is the pipeline name with a caret to switch pipelines; "+" adds a deal; a filter icon is a… |  |
| PIP-198 | Met | screen | The Deals tab shows one stage at a time with name, value and deal count. |  |
| PIP-199 | Met | screen | A segmented line under the stage header shows which stage is visible. |  |
| PIP-200 | Met | screen | Deal rows show title and "value · organization · person". |  |
| PIP-201 | Met | screen | Deal rows show the activity status icon (red, yellow, green, grey). |  |
| PIP-202 | Met | screen | A rotting deal row has a red background and a day count. |  |
| PIP-203 | Met | screen | Phone deal detail shows a stage stepper with ‹ › and the pipeline name. | ‹ stage › stepper with "Stage n of N · pipeline" (browser check). |
| PIP-204 | Met | screen | Phone deal detail has "Won" and "Lost" buttons. |  |
| PIP-205 | Met | screen | Phone deal detail has a "Timeline / Details" switch with Focus and History. | Timeline | Details (browser check). |
| PIP-206 | Met | screen | A floating pill offers add, call and email. | Add, call, e-mail pill (browser check). |
| PIP-207 | Not met | code | After a call, a summary screen offers notes, audio note and "Schedule next activity". |  |
| PIP-208 | Not met | code | A "Nearby" map shows deals as pins with a deal card. |  |
| PIP-209 | Partly | screen | The Focus tab lists today's schedule with a green "+" FAB. | Home and My work show today. |
| PIP-210 | Partly | screen | The Activities tab groups Overdue and Planned. | My work groups overdue and upcoming. |
| PIP-211 | Partly | screen | HubSpot: Each lane has a "+ Deal" button at its bottom that creates a deal in that stage. | "+ Add deal" at the top of each column on hover. |
| PIP-212 | Partly | screen | HubSpot: Lane names can be shown in a coloured pill (stage colour). |  |
| PIP-213 | Not met | code | HubSpot: cards can show quick action icons at the bottom (documented: create task, create note). |  |
| PIP-214 | Met | screen | HubSpot: Creating from a lane prefills pipeline and stage. | Column "+" opens Add deal on that stage. |
| PIP-215 | Partly | screen | HubSpot: The create form offers "Create and add another". | Add deal has Save and "Save and open"; no "Create and add another". |
| PIP-216 | Partly | screen | HubSpot (BETA "card contents"): card contents are configured as a draggable list with Add and remove. | Card fields are a tick list, not draggable. |
| PIP-217 | Not met | code | HubSpot: Pipeline rules grey out disallowed stages with "This choice isn't allowed because of pipeline rules". |  |
| PIP-218 | Not met | code | HubSpot: Conditional stage properties show chosen fields (optionally required) when entering a stage. |  |
| PIP-219 | Partly | screen | HubSpot: The record timeline logs a stage move with a "View details" link. |  |
| PIP-220 | Partly | screen | HubSpot: the phone object index (shown on Tickets; Deals uses the same controls) has a Pipeline picker, saved … |  |
| PIP-221 | Not met | code | Selecting products in the products list and clicking "Attach to deal..." opens the add-products window. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-222 | Not met | code | "+ Products" in the deal Summary opens "Add products to deal". | No products on deals; line items, discounts and GST are on quotations. |
| PIP-223 | Not met | code | The window has "Deal currency" and "Amounts are" dropdowns with "Change the default in Settings". | No products on deals; line items, discounts and GST are on quotations. |
| PIP-224 | Not met | code | Product rows have columns PRODUCTS, PRICE, QUANTITY, discount type, DISCOUNT, TAX %, AMOUNT; the TAX % column … | No products on deals; line items, discounts and GST are on quotations. |
| PIP-225 | Not met | code | Each row has a drag handle, an on/off toggle, a note icon, an expand chevron and a trash icon. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-226 | Not met | code | Expanding a row shows Variation, Duration and a rich-text note with a 2000-character counter. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-227 | Not met | code | "Add product" adds a row; "Total products: N · Quantity: M" updates. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-228 | Not met | code | "Add discount" adds a deal-level discount. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-229 | Not met | code | Tax exclusive shows "Subtotal excluding tax" and "Total with tax" (17,000 at 22% → 20,740.00). | No products on deals; line items, discounts and GST are on quotations. |
| PIP-230 | Not met | code | Tax inclusive back-calculates the subtotal excluding tax from a tax-inclusive price. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-231 | Not met | code | No tax shows a single "Total". | No products on deals; line items, discounts and GST are on quotations. |
| PIP-232 | Not met | code | AMOUNT is read-only and equals price × quantity less discount. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-233 | Not met | code | After products are linked the Summary shows "N products" next to the value. | No products on deals; line items, discounts and GST are on quotations. |
| PIP-234 | Not met | code | A score is created with name, description, target item Deals and one target pipeline. |  |
| PIP-235 | Not met | code | The score preview shows a 0-100 gauge, criteria with their points, total and normalized value. |  |
| PIP-236 | Not met | code | (Aug 2026) An admin can toggle AI scoring visibility on the deal detail view for the whole account. |  |
| PIP-237 | Met | screen | (Aug 2026) Progress bar segments show stage names with day counts. |  |
| PIP-238 | Not met | code | (Sep 2026) After a recorded meeting, captured updates (new person, deal value change) are listed for review wi… |  |
| PIP-239 | Not met | code | (Feb 2026) The deal email composer suggests deal participants under "SUGGESTED PARTICIPANTS" in the To field. |  |
| PIP-240 | Not met | code | HubSpot: the forecast tool has "Deal stage" and "Forecast category" tabs and pipeline and close-date filters. | No forecast categories or goals. |
| PIP-241 | Not met | code | HubSpot: a team table shows Goal, Closed won, Gap and Forecast submission. | No forecast categories or goals. |
| PIP-242 | Not met | code | HubSpot: "Submit" opens a panel with pipeline, forecast period, forecast amount and note, and Submit/History t… | No forecast categories or goals. |
| PIP-243 | Not met | code | HubSpot: forecast categories are mapped to deal stages; "Automate forecast categories" updates the category on… | No forecast categories or goals. |
| PIP-244 | Not met | code | HubSpot: forecast category options are Not forecasted, Pipeline, Best case, Commit, Closed won, and custom opt… | No forecast categories or goals. |
| PIP-245 | Not met | code | HubSpot: the forecast category table's columns are chosen and reordered in "Edit forecast category table". | No forecast categories or goals. |
| PIP-246 | Not met | code | HubSpot: a forecast can be submitted from the phone with pipeline, period, amount, note and submission history… | No forecast categories or goals. |
| PIP-247 | Partly | screen | HubSpot: the Deal stage tracker card shows the current stage (changeable in place), time in current stage and … | Progress bar with days per stage and a stage picker. |
| PIP-248 | Partly | screen | HubSpot: the stage tracker card shows editable properties such as Close date and Amount. | Value and expected booking date edit in the sidebar. |
