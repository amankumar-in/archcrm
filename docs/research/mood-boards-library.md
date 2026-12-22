# Mood boards, vendors on library items and OBJ models: how the leaders do it

22 December 2026. Leaders: Houzz Pro (mood boards, library), Programa (product library with suppliers).

## Sources checked

| Source | Confirms |
|---|---|
| https://pro.houzz.com/pro-help/r/how-can-i-create-a-mood-board | Everything in the mood board table below |
| https://pro.houzz.com/pro-help/r/how-to-use-selections-in-houzz-pro | A mood board can be published to the client dashboard; clients approve or decline and leave feedback |
| https://programa.design/features and /features/schedules-for-interior-designers (search extract) | Library products carry supplier link, trade price, markup and lead time; mood boards are built from product pictures |
| three.js OBJLoader and MTLLoader (installed package, examples/jsm/loaders) | OBJ is geometry with material names; colours come from a separate MTL file, and OBJ has no units |

## Mood board, Houzz Pro

| Part | Behaviour |
|---|---|
| Make one | From the project, or Create New; blank or from a template |
| Add | Drag in image files, paste, import from a URL, library items ("My Items"), paint colours, text, lines |
| Move and size | Drag; corner handles resize; dot on top rotates; Shift-click or drag to select several; snap to guides |
| Item menu | Duplicate, Flip, Crop, Order (Bring to Front, Send to Back, Bring Forward, Send Backwards), Lock, Delete, Item Overview |
| Board | Background colour, size, zoom, several pages |
| Share | PDF or JPEG, link, client dashboard, comments on an item or page |

## What ArchCRM builds

- [ ] (backlog, 22 Dec 2026) **MOD-01** Mood boards on the deal's Design tab and on the project, the same board in both places.
- [ ] (backlog, 22 Dec 2026) **MOD-02** Add photos by picking, dragging in or pasting; library items; paint colours; text; and photos already on the deal or project.
- [ ] (backlog, 22 Dec 2026) **MOD-03** Drag to move, corner to resize, with mouse, finger and keyboard (arrow keys; Delete; Ctrl+D; Ctrl+Z).
- [ ] (backlog, 22 Dec 2026) **MOD-04** Duplicate, Bring to front, Send to back, Lock, Delete, and Undo.
- [ ] (backlog, 22 Dec 2026) **MOD-05** Library items show name, brand and vendor. Rates never show on the board or to the client.
- [ ] (backlog, 22 Dec 2026) **MOD-06** Saves by itself and says so. Two people on one board: the later save is refused with a clear choice, not silently lost.
- [ ] (backlog, 22 Dec 2026) **MOD-07** Share with the client as a document: the board becomes a picture in Documents (category Moodboard), with the approval link the app already has. Download as a picture.
- [ ] (backlog, 22 Dec 2026) **MOD-08** Add the board's library items to a draft quotation at the catalogue's rates.
- [x] **LIB-01** A library item has a vendor from Contacts, the vendor's product link, and lead time in days.
- [x] **LIB-02** The catalogue shows and filters by vendor, and the vendor's page lists what they supply.
- [ ] (backlog, 22 Dec 2026) **OBJ-01** OBJ files, with their MTL and pictures when picked together or in one go, open in the same 3D viewer as GLB: turn, zoom, move.
- [ ] (backlog, 22 Dec 2026) **OBJ-02** An OBJ with no colours is shown in plain grey, and says that colours need the MTL file.
