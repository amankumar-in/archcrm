# How module research is written (brief for research writers)

ArchCRM is a CRM + ERP for Indian interior-design and architecture firms (repo /Users/amankumar/Dev/ArchCRM, branch `leads`). The owner's rule: every module must match the leading product in its category, with all its sub-features, on desktop, tablet and phone, light and dark. Nothing gets built until a research file describes the LEADER'S REAL PRODUCT. Your job is that file for your module. You are not designing ArchCRM and you must not look at or describe ArchCRM's own app. Do not invent features that are "easy to build"; describe what the leader really does.

## Output
- `docs/research/<module-slug>.md` in /Users/amankumar/Dev/ArchCRM (slug given in your task).
- Screenshots in `docs/research/img/` named `<module-slug>-NN-<what>.png` (NN = 01, 02...). Aim for 12-30 real screenshots per module covering every main screen, key dialogs/popovers, empty states, and the phone app.
- Do NOT commit, do NOT touch any file outside those paths (the working tree has unrelated uncommitted app changes: leave them alone). Report back when done with: file path, line count, number of screenshots, ID prefix and item count, and the top 5 things a builder would most likely miss.

## Format reference
Read the first ~300 lines of /Users/amankumar/Dev/supportsync/product/docs/research/10-best-in-class-benchmarks.md (read only) for tone: dated header, purpose, evidence-status table with URLs checked, stable item IDs like `TSK-031`, each item a single testable behaviour. Your file goes deeper than that one: it must also walk through every screen.

## Required structure of your file
1. Title, date (20 December 2026), leaders named, one-paragraph scope.
2. **Sources checked**: table of every URL you actually opened (help-centre articles, public demo boards, product pages, release notes, YouTube videos with timestamps) and what each confirmed. Mark anything from memory as "unverified" .
3. **Screen-by-screen walkthrough** (the core, most of the length). For EACH screen of the leader (list, board, record page, create dialog, settings for that module, etc.):
   - Purpose and how you get there (navigation path, URL pattern).
   - Desktop layout by region (top bar, left rail, header, toolbar, body, right panel), with sizes/density where visible.
   - Every control in order: label text exactly as the product writes it, icon, what it opens, default value.
   - Interactions: click, double-click, hover states and hover cards, right-click menus, drag and drop (what can be dragged where, drop indicators), inline edit, multi-select and bulk actions, keyboard shortcuts.
   - States: empty state (exact heading/body/CTA copy and illustration), loading (skeletons/spinners), error, no-results-for-filter, permission-denied, very long text, many items.
   - Motion: transitions and animations (card lift on drag, panel slide-in, toast with Undo, optimistic updates).
   - Embed screenshots inline: `![caption](img/<file>.png)` with a caption saying what it proves and the source.
4. **Phone app** (the leader's iOS/Android app): every screen, navigation pattern (tab bar, FAB, bottom sheets), gestures (swipe actions, long-press, pull to refresh), what is dropped or reorganised versus desktop. Plus tablet if it differs. Plus dark mode notes.
5. **Customisation the leader offers in this module** (custom fields, views, pipelines/statuses, forms, templates, automations, permissions).
6. **Checklist**: stable IDs `<PREFIX>-001...`, grouped by screen. Each item = one behaviour a tester can perform in a running product and mark Pass/Fail. Expect 80-200 items. Cover controls, interactions, states, motion, phone, accessibility/keyboard.
7. **India / construction-firm notes**: only where the leader's behaviour must be adapted for Indian interior/architecture firms (INR with lakh/crore grouping, GST, WhatsApp as main channel, site-based work, Hindi names, phone-first users). Keep these clearly separate from the leader description.
8. **Open questions / unverified items**.

## How to research (in order of preference)
1. Public live product surfaces with no sign-in: e.g. public Trello boards (trello.com/b/...), public Jira instances (e.g. jira.atlassian.com, issues.apache.org/jira, jira.mongodb.org), public HubSpot/Pipedrive/Zoho demo or interactive tour pages, public PandaDoc/Zoho sample documents, Google Calendar public embeds. These show real screens: screenshot them.
2. Vendor help centres / knowledge bases (they contain real UI screenshots and exact control labels): knowledge.hubspot.com, help.salesforce.com/trailhead, support.pipedrive.com, support.atlassian.com, trello.com/guide, support.google.com/calendar, zoho.com/in/books/help, support.pandadoc.com, support.procore.com, buildertrend.com/help-article, help.houzz.com/pro, magicplan help, App Store / Google Play listings (phone screenshots).
3. YouTube product walkthroughs (you can open the watch page in Playwright, seek with `?t=` and screenshot frames; also read the description/chapters).
4. Your own knowledge, marked unverified.

Use WebSearch/WebFetch freely for text. For screenshots use Playwright with the local Chromium (already installed; do NOT run `playwright install`). A helper exists:
`node <scratch>/pw/shot.js (a small Playwright helper; any headless Playwright script works) <url> <out.png> [cssSelector|-] [width] [height] [light|dark]`
(full viewport screenshot when selector is `-`; element screenshot otherwise; deviceScaleFactor 2). For anything more (clicking through a public board, closing a modal, phone viewport 390x844, scrolling to a figure) write your own small script in <scratch>/<your-slug>/ that requires playwright from <scratch>/pw/node_modules (e.g. `require('<scratch>/pw/node_modules/playwright')`). Close cookie banners with the most privacy-preserving option ("Only necessary"/"Reject"). Screenshot help-centre figures as element screenshots of the page (do not download files any other way). Crop/resize so each PNG is useful and under ~1.5 MB (use `sips -Z 1600 file.png` on macOS if needed). Check a few of your screenshots by viewing them with the Read tool so you know they show what the caption claims.

## Hard rules
- Never sign in, sign up, start a trial, submit a form, post, or change anything on any site. Look only.
- Do not use the user's Chrome browser; Playwright headless only.
- Do not copy long passages of vendor text; describe behaviour in your own words, short quoted UI labels are fine.
- Write in plain English, full sentences, no marketing tone.
- Be exhaustive. The owner's complaint is that past work was thin and skipped things. A builder must be able to build the module from your file alone and a reviewer must be able to audit it item by item.

## Module research index (21 December 2026)

Every file passed an independent review and re-check (reports in `reviews/`). Items without a public screenshot are kept in each file's Unevidenced list and need a signed-in check before final UI polish.

| Module | File | Leaders | Items | Screenshots |
|---|---|---|---|---|
| Tasks and boards | [tasks.md](tasks.md) | Trello, Jira Cloud | 256 | 144 |
| Leads and contacts | [leads-contacts.md](leads-contacts.md) | HubSpot, Salesforce | 256 | 130 |
| Pipeline and deals | [pipeline-deals.md](pipeline-deals.md) | Pipedrive, HubSpot | 248 | 95 |
| Quotations | [quotations.md](quotations.md) | Zoho Books India, PandaDoc | 227 | 113 |
| Calendar | [calendar.md](calendar.md) | Google Calendar | 222 | 120 |
| Site visits and measurements | [site-visits.md](site-visits.md) | magicplan, Houzz Pro, CompanyCam | 185 | 128 |
| Projects, daily logs, punch list, RFIs | [projects.md](projects.md) | Procore, Buildertrend | 206 | 119 |
| Purchase and bills | [purchase-bills.md](purchase-bills.md) | Zoho Books India, Procore | 232 | 134 |
| Invoices and payments | [invoices-payments.md](invoices-payments.md) | Zoho Books India | 266 | 120 |
| Documents and media | [documents-media.md](documents-media.md) | Google Drive, Houzz Pro, Procore Drawings | 225 | 117 |
| Dashboard and reports | [dashboard-reports.md](dashboard-reports.md) | HubSpot, Salesforce, Zoho Books | 208 | 86 |
| Global shell | [global-shell.md](global-shell.md) | Jira Cloud, HubSpot | 176 | 73 |
| Map | [map-view.md](map-view.md) | Zoho CRM, HubSpot, CompanyCam, Procore | 16 | - |
| Consent records | [consent-records.md](consent-records.md) | Zoho CRM, HubSpot | 16 | - |
| WhatsApp notifications to the team | [team-whatsapp.md](team-whatsapp.md) | WhatsApp Business Platform, HelloLeads | 10 | - |
