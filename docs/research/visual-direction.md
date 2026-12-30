# Visual direction (30 Dec 2026)

Aman rejected the live look: one white rounded box for everything. This is what was taken, and from where. Structure only; brand blue, white sidebar, dark mode and global styles stay.

## Sources looked at
- HubSpot Deals board (Mobbin screen fedd9c09): full-height columns parted by lines, column header is a small caps name with its count, totals at the foot, filters as words in one row.
- Salesforce Lead and Contact records (Mobbin fc55b02c, f233d9b9, fe7e0ef9): record header with actions grouped together, a chevron stage path with one "mark complete" button, three areas (facts as labelled lines, activity with a coloured-icon timeline, related lists).
- docs/research/pipeline-deals.md and leads-contacts.md (Pipedrive, HubSpot): won and lost as places to drop, shown while dragging; cards hold name, value, owner and the next activity only.

## Rules taken
1. Each kind of thing has its own shape. The counts that filter a list are one joined strip of flat filled parts (the sponsor asked for boxes; the strip cannot be taken for cards). A record on a board is a card. A column is a grey lane. A fact is a line of label and value with no box. A place to type is a bordered field. An action is a button.
2. Keep what sits above the content low: title with view switch and main button, the strip, one row of controls.
3. Say it once: no side rail repeating Booked and Lost; no "No follow-up scheduled" on cards; only dates that exist and overdue ones show.
4. One solid button per screen.
5. The page is white; grey is only for lanes and for separating areas.
6. A list is a table on the page with a filled heading row and rules between rows, no box round it. Figures use the same strip as the counts. A column empty on every row is left out. A status that is the same on every row is not repeated.

## Second pass, after the first judging (30 Dec 2026)

Taken from the quotation research (quotations.md: Zoho Books §3.3, PandaDoc §3B, phone §4) and from HubSpot's reports.

- Quotation editor: the client is a short summary that opens on Edit (Zoho shows the chosen customer and address, not a form). Dates, salesperson and place of supply sit beside it. Items start on the first screen. "Add new row" is the main way to add; "Add more" holds rooms, site visit, template and the planners (Zoho's "Add New Row" menu, PandaDoc's "Add from").
- The journey bar describes the record in front of you. An extra quotation for a client with a project says so, with a link, and shows no other quotation's progress.
- A visit is either scheduled or overdue, never both. The list is grouped by day; the day is said once and the place has its own column.
- Reports: a funnel is drawn as a funnel. Headline figures are compact, not a full-width block.
- One link style (blue). Home actions have one secondary style and one place; on a phone they sit under the title.
- Table headers are one slim band; a number's heading lines up with its figures. A blank that would raise a question shows a dash.

## Board columns (30 Dec 2026)

Measured on a public Trello board: every list is 272px, never stretched or squeezed (`flex-shrink: 0`), empty or full. The board scrolls sideways; a list scrolls its own cards under a heading that stays put. Jira's board columns are not user-sized either; its width was not measured.

ArchCRM: one token, `--app-column-width` (17rem), for Leads, Tasks, Pipeline and Forecast. A column someone collapses stays slim. On a phone one stage shows at a time.
