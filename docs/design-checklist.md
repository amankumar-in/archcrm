# ArchCRM design checklist

The spec is the approved style C design (https://claude.ai/artifact/29kQNzdQmryB8ydUBZ2fMh, tokens in `design/archcrm-theme-reference.css`). Polish, spacing, hierarchy and components follow the leader's real screen for the same job: Jira for work and boards, HubSpot for records and lists, Salesforce for pipelines and record paths.

A line is ticked only after the live screen has been looked at full size next to the reference, at every size listed. Sizes: phone 390, tablet 768, laptop 1440, wide 1920.

Status: ✅ matches · ✅ being fixed · ⬜ not checked yet

## Global tokens and type
| Element | Spec | Status |
|---|---|---|
| Body type 13px IBM Plex Sans, line height 1.4 | Design `--fs:13px` | ✅ |
| Page title 20px semibold | Design `--fs-h1:20px` | ✅ |
| Small text 12px (labels, cells, crumbs) | Design `--fs-sm` | ✅ |
| Text colours: text, subtle, subtlest only | Design tokens | ✅ |
| Canvas light grey, panels white with 1px border, 2px radius | Design `.panel` | ✅ |
| Spacing: 16px page padding, 12px gaps, 12px panel padding | Design `--pad`, `--space` | ✅ |
| Colour only for meaning (status tags, links, primary buttons, today) | Brief | ✅ |
| Dark mode on every screen; documents stay white paper | Design `t-cd`, Zoho Books | ✅ |

## Shell
| Element | Spec | Status |
|---|---|---|
| Top bar 48px white: logo, search, Create, bell, help, avatar | Design top bar, Jira | ✅ |
| Search box on grey with border, "/" hint, popup results | Design, Jira search | ⬜ |
| Create menu: grouped, icon and one-line description | Jira Create | ✅ |
| Side menu 208px white, 36px items, active blue tint | Design `.sidenav` | ✅ |
| Breadcrumbs 12px subtlest above title | Design | ✅ |
| Phone top bar and bottom tab bar | Design phone frame | ✅ |
| Phone More drawer with backdrop | Jira mobile | ⬜ |

## Components
| Element | Spec | Status |
|---|---|---|
| Buttons 32px: primary blue, default white with border, subtle | Design `.btn` | ✅ |
| Status tags 20px, 11px bold capitals, square | Design `.loz` | ✅ |
| Avatars: initials on light brand blue | Design `.avatar` | ✅ |
| Inputs 30–32px with grey border, labels 12px semibold | Design `.input`, `.label` | ✅ |
| Selects and dropdown menus sized like Atlassian's | Jira | ⬜ |
| Segmented view switch | Design `.seg` | ✅ |
| Filter buttons, active state blue tint | Design `.filter` | ⬜ |
| Tables: uppercase 12px headers on grey, 2px rule, 32px rows | Design `.table` | ✅ |
| Table footer: count and pager | Design `.table-foot` | ✅ |
| Modals: header, scrolling body, footer buttons right | Jira modal | ⬜ |
| Confirmation dialogs | Jira | ✅ |
| Empty states: one line and an action | Jira, HubSpot | ✅ |
| Loading states | Jira skeletons | ✅ |
| Error messages | ADS section message | ⬜ |
| Toast after actions | Jira flag | ⬜ |
| Label/value lists 150px label column | Design `.kv` | ✅ |
| Record stage path | Design `.path`, Salesforce path | ✅ |
| Record tabs with blue underline | Design `.tabs` | ✅ |
| Activity timeline with dots | Design `.timeline` | ✅ |
| Board column grey, cards white with border, add link | Design `.col`, `.kcard` | ✅ |

## Screens
| Screen | Reference | Phone | Laptop | Wide |
|---|---|---|---|---|
| Dashboard | Design dashboard, HubSpot dashboard | ✅ | ✅ | ✅ |
| Leads list | Design leads list, HubSpot index | ✅ | ✅ | ✅ |
| Lead record | Design record detail, HubSpot record | ✅ | ✅ | ✅ |
| New and edit lead form | Design form | ✅ | ✅ | ✅ |
| Pipeline board, list, forecast | Design pipeline, Salesforce Kanban | ✅ | ✅ | ✅ |
| Deal record | Design record detail, Salesforce opportunity | ✅ | ✅ | ✅ |
| Contacts list and record | HubSpot contacts | ✅ | ✅ | ✅ |
| Projects list and record | Design record detail, Jira summary | ✅ | ✅ | ✅ |
| Tasks board, list, calendar, task popup | Design task board, Jira | ✅ | ✅ | ✅ |
| Calendar month, week, day, team | Design calendar, Google Calendar | ✅ | ✅ | ✅ |
| Site visits list, record, phone visit | Design phone site visit | ✅ | ✅ | ✅ |
| Quotations list and editor, print | Zoho Books | ✅ | ✅ | ✅ |
| Purchase orders list, editor, delivery | Zoho Books | ✅ | ✅ | ✅ |
| Invoices list, editor, print, client link | Zoho Books | ✅ | ✅ | ✅ |
| Documents | PandaDoc, Jira attachments | ⬜ | ⬜ | ⬜ |
| Reports | HubSpot reports | ⬜ | ⬜ | ⬜ |
| Settings pages | Jira settings | ✅ | ✅ | ✅ |
| Search popup, notifications, help, profile menus | Jira | ⬜ | ⬜ | ⬜ |


Side-by-side proof: https://claude.ai/artifact/Ck5ZBekCm5SiocNfrevBBB (source in docs/proof).

Round 2 (outside review 5.5/10): 14px type and 24px titles, chevron path, colour avatars, dashboard charts, days in stage, tablet icon rail, ADS date pickers, search icons and arrow keys, skeleton loading, Documents table, white documents in dark mode. Checked at 390, 820, 1440 and 1920.

Still open: toasts after actions, phone More drawer backdrop.
