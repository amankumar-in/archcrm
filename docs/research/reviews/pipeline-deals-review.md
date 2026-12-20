# Independent review: `pipeline-deals.md`

**Reviewed:** 20 December 2026. **File:** `docs/research/pipeline-deals.md` (220 evidenced checklist items, 75 screenshots `img/pipeline-deals-*.png`).
**Method:** I opened all 75 screenshots with the Read tool and checked every checklist item against its cited image. I checked claims on the vendor help centres (Pipedrive `.md` article variants fetched one at a time about 45 s apart because of the rate limit, HubSpot Knowledge Base) and on Pipedrive's product-updates page. I did not sign in or submit anything anywhere.

## Verdict: **usable with corrections**

Most of the file is accurate. The Pipedrive board, editor, detail page, forecast and list-view descriptions match the screenshots and the current help articles closely, and the India notes are kept apart. Before anyone builds from it, fix these: one recent Pipedrive change that may make the won/lost behaviour out of date, several walkthrough sentences that describe the wrong thing in a cited image, two HubSpot phone screenshots that show the wrong object, an older-UI mix that is not labelled, and a short list of missing screens (products on a deal, HubSpot forecasting, HubSpot won/lost reasons and time-in-stage).

## Counts per mark (220 items)

| Mark | Count |
|---|---|
| Supported | 192 |
| Partly supported (the image shows the control; the behaviour comes only from the text) | 25 |
| Not supported | 2 |
| Wrong | 1 |

Older UI shown as current (the item is still marked Supported above, but flagged): PIP-007, PIP-138, PIP-154. Other images from older UI versions: -07-, -27-, -48- to -51- (three view buttons, no Archive), and -37-, -38-, -39- (the 2023-era detail page with a "Sidebar" header and a BETA banner).

## Items that are not Supported

| Item | Mark | Reason |
|---|---|---|
| PIP-030 | **Wrong** | The cited image -14- shows "First call" **holding one deal (Mini Market)**, highlighted as the drop target. It is not an empty column. The walkthrough's other example (-48- forecast) has no empty column either. No image in the set shows an empty stage. |
| PIP-080 | **Not supported** | The green blocks in -18- sit where a 4th card would go in "Negotiations Started". That header reads "4 deals" but only 3 cards are drawn, so the blocks look like a card placeholder or fade, not a celebration. No help text mentions an animation. |
| PIP-181 | **Not supported** | -50- shows only a subtitle tooltip, no drag. The behaviour itself is real (the forecast article says dragging changes the expected close date), but it needs a screenshot or should be marked text-only. |
| PIP-009 | Partly | -22- shows the editor. It does not show that the pencil opens it (the pencil is visible in -01-/-04-). |
| PIP-016 | Partly | Switching pipelines can only be inferred by comparing -04- with -10-. |
| PIP-025 | Partly | The scale icon is visible. The link to stage probability below 100% comes from text only. |
| PIP-032 | Partly | In -18-, "Qualified" drops to 3 deals, but "Negotiations Started" says 4 deals with 3 cards drawn, so the image contradicts itself. |
| PIP-039 / 041 / 042 | Partly | The icons are visible. Their meanings (overdue / future / none) are not shown in the cited images, and the file admits the meanings are partly from memory. -06- proves green = today and -07- proves triangle = no activity, but -07- is not the image cited for 042. |
| PIP-044 | Partly | The button is shown. That it opens the Schedule window is from text. |
| PIP-048 | Partly | -32- shows the detail page, not the click from a card. |
| PIP-050 | Partly | The red tint is shown. The rule about idle days versus rotting days is from text. |
| PIP-065 | Partly | The × is shown. Removal and refresh are from text. |
| PIP-069 | Partly | The arrow is shown. That it reverses the order is from text ("Change order"). |
| PIP-072 | Partly | -14- shows a drag in progress, not the result of the drop. |
| PIP-077 | Partly | No frame shows the card dropped on WON, and -18- cannot prove the deal was won. |
| PIP-084 | Partly | Cancel/Save are shown. That Save moves the deal is from text. |
| PIP-085 / 086 | Partly | The dialog and the disabled Save are shown. "The deal stays put" and "Close cancels the move" are from text. |
| PIP-105 | Partly | The icons are shown. Autocomplete is not. |
| PIP-106 | Partly | -30- shows the title equal to the organisation name. That the title is prefilled from the organisation is inferred. |
| PIP-133 | Partly | The box is shown. That it filters fields is from text. |
| PIP-135 | Partly | -32- has **no score pill**. The score appears only in -33-/-40-. |
| PIP-164 | Partly | The links are shown, not the fields they expand. |
| PIP-176 | Partly | The bars are shown. That their length means stage progress is from text (and the forecast article confirms it). |
| PIP-214 | Partly | -67- shows pipeline and stage filled. That they come from the lane is from text. |
| PIP-220 | Partly | **-73- is the HubSpot *Tickets* index ("All tickets", "Ticket owner"), not Deals.** Its bottom tabs (Home, Contacts, Tasks, Dashboards, Search) also differ from -74-. |

### Walkthrough errors and mislabelled screenshots (outside the checklist marks)

1. §2.1 says `-13-` "Contact Made $100 · 1 deal" has no scale icon. **Wrong:** it has the scale. In -13-, the unweighted stage is "Negotiations Started $400".
2. §2.1 "Empty and edge states" says First call is empty after the drag in -14- and cites -48- forecast. **Wrong** for both (see PIP-030).
3. §2.1 calls the after-drop message "a blue toast top right". In -18- it is a popover with an arrow anchored to the toolbar "..." button, so it is a pointer to where the filters are, not a generic toast.
4. §2.8 says each list column header has "a hover triangle" for a quick filter. -53- shows a **funnel icon**, and the open popover shows "Value is" with a + button.
5. §2.4 calls "88/60,000" a "character/usage counter". -29- shows **168/100000**, and neither image explains the number. It is most likely an account item or limit counter. Mark it unverified, not "character".
6. -29- has a Spanish label, "Probabilidad", left over from a localised help figure. Do not copy it.
7. §4.2 cites -75- as the HubSpot record tabs. It is a **contact** record (Greta Nair, "Contact | Project Manager"), not a deal.
8. §4.2 / -74- lists the bottom tabs as "Home, Contacts, Deals, Tasks, Search". Search is a separate round button outside the tab bar, and the top left has a hamburger menu.
9. §3 says HubSpot card quick actions are "note, AI, email, task". The KB lists only **create task and create note** (bottom left) plus an activity area (bottom right). The 4-icon row in -66- is from one account and is not documented.
10. §3: HubSpot **lane summaries and card contents are BETA** ("CRM Views beta"). The file presents them as generally available.
11. §6.21 PIP-U16 says scheduling an activity clears the red rotting state. **This contradicts the vendor:** the rotting article says "The rotting feature disregards the next activity date". Only completed activities, notes, files, email events and other updates reset the timer.
12. §2.5 / table: Pipedrive required fields are set **per field (Data fields), with pipeline/stage exceptions that you untick**, and only by **global admins with account settings access**. They are not set "per pipeline/stage" by deal admins.
13. §2.1 and PIP-077/078 say won and lost deals leave the board and can be reached only through filters. Pipedrive's product-updates page for **August 2026** lists "Pipeline and list views: a persistent toggle shows won and lost deals, with timeframe filters". The help article has not caught up, so this behaviour is probably out of date and needs a signed-in check.

## Verified-claims sample (76 claims)

✓ = matches the vendor. ~ = partly. ✗ = contradicted.

**Pipedrive, https://support.pipedrive.com/en/article/pipeline-view(.md)**
1. ✓ Default sort is next activity. 2. ✓ Ties are broken by creation time, newest first. 3. ✓ Import lives in the dropdown next to the add button. 4. ✓ "Reorder pipelines" and "Pipeline layout settings" exist. 5. ✓ Layout settings control how stages are displayed, how the deal detail opens, and whether pinned/quick filters show. 6. ✓ Deleted deals can be restored within 30 days. 7. ✓ Dragging to "Delete" deletes the deal. 8. ✓ No undo, animation or keyboard shortcut is mentioned (PIP-080 is unsupported).

**https://support.pipedrive.com/en/article/the-rotting-feature.md**
9. ✓ Pencil → "Rotting in (days)" toggle per stage. 10. ✓ "Save changes" top right. 11. ✓ Red deal tile. 12. ✓ The timer counts from the last update, not stage entry. 13. ✓ Future activities do not stop rotting. 14. ✗ PIP-U16's "scheduling an activity clears it".

**https://support.pipedrive.com/en/article/the-forecast-view-revenue-projection.md**
15. ✓ Third view button. 16. ✓ Header shows open, won and combined totals. 17. ✓ Dragging changes the expected close date. 18. ✓ The green bar shows pipeline progress, and the furthest deals sit at the top. 19. ✓ Professional plan and higher. 20. ✓ Show by / Arrange by. 21. ✓ Weighted values show only when probabilities are customised.

**https://support.pipedrive.com/en/article/lost-reasons.md**
22. ✓ Freeform reasons by default. 23. ✓ Predefined reasons need the Deals admin permission. 24. ✓ Up to 100 reasons. 25. ✓ The comment is saved as a note. 26. ✓ Lost reason column via the gear in list view. 27. ✓ Insights: Report > Deal > Performance with a lost-reason filter. 28. ✓ The reason shows in the detail view's Details section.

**https://support.pipedrive.com/en/article/required-fields.md**
29. ✓ Premium and higher. 30. ✓ Blocks creation and stage moves. 31. ✓ Import, bulk edit, API, automations and integrations bypass it. 32. ~ "Per pipeline/stage": in fact set per field with pipeline/stage exceptions, by global admins.

**https://support.pipedrive.com/en/article/deal-card-customization-sorting.md**
33. ✓ Up to seven fields. 34. ✓ Per user and per pipeline. 35. ✓ Large text, multiple options and date range fields are unsupported. 36. ✓ Default fields (title, person, organisation, value, label, owner). 37. ✓ "Change order" next to sort. 38. ✓ The 11 documented sort options; the image shows 14, so the extra ones are newer.

**https://support.pipedrive.com/en/article/deal-detail-view.md**
39. ✓ The progress bar shows days per stage and stops updating once won. 40. ✓ Summary includes deal score, value/products, revenue metrics, label, probability, close date, person, organisation. 41. ✓ Customize summary applies to all users. 42. ✓ Manage sidebar sections uses drag handles and toggles. 43. ✓ Followers: add a follower / start following. 44. ✓ Focus can be collapsed. 45. ~ The article does not say whether clicking a progress-bar segment moves the deal (the file rightly marks this unverified).

**https://support.pipedrive.com/en/article/products.md**
46. ✓ Products can be added in the Add deal view. 47. ✓ Up to 1,000 products per deal. 48. ✓ One price per currency, and the deal's currency picks the price. 49. ✓ Variations exist. 50. Extra: deal value is calculated from linked products, and tax can be inclusive, exclusive or none, set per user (missing from the file).

**https://support.pipedrive.com/en/article/probability-in-pipedrive.md**
51. ✓ Stage probability defaults to 100%. 52. ✓ Deal probability overrides the stage's but counts toward the stage's weighted value. 53. ✓ Weighted value = value × probability / 100. 54. ✓ Weighted totals show at the top of the pipeline, in each stage, and in the forecast.

**https://support.pipedrive.com/en/article/archive-deals-leads.md**
55. ✓ Archive from "..." in detail and list, and in bulk. 56. ✓ Archive tab in list view. 57. ✓ Unarchive, single and bulk. 58. ✓ Archived deals cannot be edited (title, value, stage, owner, custom fields), cannot get new links, and cannot be merged.

**https://support.pipedrive.com/en/article/how-can-i-customize-my-pipeline-stages.md**
59. ✓ "+ New pipeline" opens a sample with five stages. 60. ✓ Hover "+" inserts a stage between others. 61. ✓ Deleting a stage asks for confirmation and deletes its deals. 62. ✓ The "..." menu has Duplicate / Delete pipeline. 63. ✓ Only deal admins can edit. 64. ✓ Stage reorder is not documented (the file is right to mark it unverified).

**HubSpot**
65. ✓ Seven default stages, 20% up to 100% for Closed won and 0% for Closed lost; stage colours; conditional stage properties can be Required; clone copies rules, automations and conditional properties; weighted amount = stage total × probability; pipeline limits by plan. https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines (last updated 24 Nov 2026)
66. ✓ Lane summaries up to 3 metrics, "Abbreviate currency" ($2K), the four card toggles, up to 15 card items, lane rename/colour/collapse. ~ Lane summaries and card contents are BETA. ~ Quick actions are task and note only. https://knowledge.hubspot.com/object-settings/customize-the-redesigned-board-view (2 Oct 2026)
67. ✓ Inline edit on cards. 68. ✓ Cmd/Ctrl multi-select and "Select all N". 69. ✓ Bulk delete needs the record count typed. 70. ✓ Manual sort is mirrored for others on the same view. https://knowledge.hubspot.com/records/manage-records-in-board-view
71. ✓ Pipeline rules: creation stages, no skipping, no moving backwards, limit editors, approvals (Enterprise). Extra: Super Admins, workflows and the API bypass every rule except approvals, and skipping to Closed/Closed Lost is allowed. https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules (24 Nov 2026)
72. ✓ Mobile: Menu > Deals. 73. ✓ Pipeline picker top right, list/board icons. 74. ✓ Swipe between stages. 75. ✓ Tap the stage under the name to move. Extra: "+ Deal" on the index, and records cannot be edited offline. https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app (24 Nov 2026)
76. ✓ Deal probability auto-updates on stage change until edited manually, then again only when the deal is closed. https://knowledge.hubspot.com/deals/hubspots-default-deal-properties

## Gaps, ranked by importance

1. **Pipedrive won/lost toggle on the board and list (Aug 2026).** This may replace the description that won and lost deals vanish and are reached through filters. Source: https://www.pipedrive.com/en/product-updates. Needs a signed-in check of the toggle and its timeframe filter.
2. **Products on a deal (Pipedrive).** The dialog with product, price, quantity, discount, tax and billing frequency; the deal value calculated from products; per-user tax default (inclusive/exclusive/none). This matters for interior quotes and GST. https://support.pipedrive.com/en/article/products (the file lists this only as U07).
3. **HubSpot forecast tool and forecast categories** (Not forecasted / Pipeline / Best case / Commit / Closed won), forecast submission, and the Forecast amount and Weighted amount properties. https://knowledge.hubspot.com/forecast/use-the-forecast-tool, https://knowledge.hubspot.com/deals/hubspots-default-deal-properties
4. **HubSpot won/lost reasons and time-in-stage data.** Closed lost reason, Closed won reason, Date entered/exited stage, Latest/Cumulative time in stage, Time in current stage. The file marks HubSpot lost reasons as "not researched". https://knowledge.hubspot.com/deals/hubspots-default-deal-properties
5. **HubSpot deal stage tracker card** on the record page. It is visible in -69- ("Deal stage tracker") but not described: stage progress, a stage you can edit in place, and time-in-stage values. https://knowledge.hubspot.com/records/use-cards-on-records
6. **Pipedrive AI and score:** deal score on the Summary, the admin toggle for AI scoring visibility (Aug 2026), and Nova meeting intelligence drafting deal updates (Sep 2026). https://www.pipedrive.com/en/product-updates, https://support.pipedrive.com/en/article/deal-detail-view
7. **Pipedrive deal participants:** suggested participants, adding them from email, auto-recipients (Dec 2025 to Aug 2026). The file mentions only "+ Participants". https://www.pipedrive.com/en/product-updates
8. **HubSpot board grouping and lanes:** group the board by any enumeration property, the "No [property] lane", and dragging lanes to reorder. https://knowledge.hubspot.com/object-settings/customize-the-redesigned-board-view
9. **HubSpot board bulk edit flow:** "Property to update", Append vs Replace for multi-select. Moving a record to another pipeline needs Starter or above. https://knowledge.hubspot.com/records/manage-records-in-board-view
10. **Pipeline layout settings options:** these can now be confirmed from text (stage display, how the detail opens, pinned/quick filter visibility since Feb 2026). U03 can be partly closed. https://support.pipedrive.com/en/article/pipeline-view
11. **Archive details:** auto-archive through automations (for example won/lost deals with no updates in 90 days), the "Archived" indicator on linked items, the permission to archive others' deals, and the Insights "Archive status"/"Archived on" fields. https://support.pipedrive.com/en/article/archive-deals-leads
12. **Focus also lists email drafts** (Pipedrive). https://support.pipedrive.com/en/article/deal-detail-view
13. **HubSpot pipeline-rule bypasses and closed-stage skipping.** https://knowledge.hubspot.com/object-settings/set-up-pipeline-rules
14. **HubSpot mobile create deal and no offline editing.** https://knowledge.hubspot.com/records/work-with-records-in-the-hubspot-mobile-app

## Scope check (leader description vs ArchCRM)

- §1 to §6 describe the leaders only. ArchCRM is not described. ✓
- India notes are kept in §7 and labelled "adaptation, not leader behaviour". ✓ However, §7 contains **build decisions** written as requirements ("must use INR…", "the Add deal form must save with a person name and phone only", stage list, rotting days). Move them to a separate "proposed decisions" block, or reword them as observations, so a builder does not read them as leader facts.
- §6.20 "HubSpot-derived behaviours" is phrased generically ("Each lane has…"). Prefix each item with "HubSpot:" so it is not mistaken for Pipedrive behaviour.

## Fixes required before building

1. Check and rewrite the won/lost behaviour after Pipedrive's Aug 2026 board/list toggle. Mark PIP-077/078 "as of help-centre text" until a signed-in check is done.
2. Delete or downgrade PIP-080 (celebration). Re-describe -18- as a toast pointing at the "..." button plus an unexplained placeholder.
3. Fix PIP-030 and the "empty state" paragraph: no screenshot shows an empty stage. Move it to Unevidenced or capture one.
4. Fix the §2.1 stage-header sentence: in -13-, Contact Made is weighted and Negotiations Started is the plain one.
5. Replace -73- with a HubSpot **Deals** phone index, or relabel it as Tickets and change PIP-220 to "same controls on any object list". Relabel -75- as a contact record.
6. Correct PIP-U16: scheduling an activity does **not** reset rotting; only done activities, notes, files, email events and updates do.
7. Correct the required-fields model: set per field with pipeline/stage exceptions, by global admins, Premium+.
8. Label older-UI screenshots (-07-, -27-, -37-, -38-, -39-, -48- to -51-) with "older layout". Recheck PIP-007, PIP-138 and PIP-154 against the current detail page (Summary header with "..." menu, not "Sidebar" with a gear).
9. Mark HubSpot lane summaries and card contents as BETA. Reduce the documented quick actions to task and note.
10. Add the missing screens, ranked above: products on a deal (with tax), HubSpot forecast tool and categories, HubSpot won/lost reasons and time-in-stage properties, the stage tracker card, and Pipedrive AI score and participants.
11. Remove the "character counter" interpretation of "88/60,000" and the Spanish "Probabilidad" label. Fix the column-filter icon (funnel, not triangle) and the score-pill citation (-33-/-40-, not -32-).
12. Move the §7 "must" statements into a separate build-decisions block.

---

## Re-check (20 December 2026, revised file: 248 items, 95 screenshots)

I re-read the revised file and its §9 change list. I opened all 20 new screenshots (-76- to -95-) and checked them against the items that cite them. I also spot-checked the edited walkthrough text.

### New verdict: **ready to build from**

Every blocking fix from the first review is done. What is left is small wording and labelling, plus one open question the file now states honestly: whether won and lost deals stay on the Pipedrive board when the August 2026 toggle is on. Check that signed in before building the closed-deals behaviour. The rest of the module can be built now.

### Status of each fix from the first review

| # | Fix | Status | Notes |
|---|---|---|---|
| 1 | Won/lost after the Aug 2026 toggle | **Fixed** | PIP-077/078 are marked "as of help-centre text". The toggle is described from the product-updates entry (-76-, -77-) and listed as open question 1 / PIP-U18. |
| 2 | PIP-080 celebration claim | **Fixed** | The claim is removed. -18- is now described as a popover pointing at the "..." button, with the green blocks left unexplained. |
| 3 | PIP-030 empty stage | **Partly** | The wrong citation is gone. The new evidence is a cropped marketing illustration (-76-, "Contact Made €0", cut off at the bottom). That is acceptable because it is labelled, but there is still no product screenshot of an empty board stage. The forecast empty column (-95-, April) is real. |
| 4 | Stage-header sentence (-13-) | **Fixed** | It now says every stage except "Negotiations Started $400" shows the scale icon, which matches the image. |
| 5 | -73- Tickets / -75- contact | **Fixed** | Both are relabelled, and PIP-220 is reworded. There is still no HubSpot Deals phone screenshot (open question 8). |
| 6 | PIP-U16 rotting reset | **Fixed** | It now says scheduling an activity does not reset rotting. |
| 7 | Required-fields model | **Fixed** | Per field, pipeline/stage exceptions unticked, global admins, Premium+. Correct in both §2.5 and §5. |
| 8 | Older-layout labels | **Partly** | -07-, -27-, -37- to -39- and -48- to -51- are labelled. **Two new images are older but unlabelled:** -86- (Summary with a gear icon and "Set deal probability" / "Set expected close date" prompts, the same older layout as -39-) and -93- (HubSpot phone forecast submission dated September 2022). |
| 9 | HubSpot BETA and quick actions | **Fixed** | Lane summaries and card contents are flagged BETA. PIP-213 now names only task and note. |
| 10 | Missing screens | **Fixed** | Added: products on a deal with tax (-81- to -86-), Scores (-87-, -88-), the AI scoring toggle, Nova, suggested participants, the HubSpot forecast tool and categories (-89- to -93-), the stage tracker card (-94-), and HubSpot won/lost reasons and time-in-stage properties (text). |
| 11 | Small corrections | **Partly** | Fixed: the counter is no longer called a character counter in §2.4, "Probabilidad" is noted, the column filter is now a funnel, and the score citation is corrected. **Not fixed:** checklist item **PIP-114 still says "usage counter ("88/60,000")"**. That states a meaning the walkthrough now marks unverified. |
| 12 | Move §7 "must" statements | **Fixed** | §7.1 now holds observations and §7.2 holds proposed decisions D1 to D9, clearly marked as not leader behaviour. |

### New screenshots -76- to -95- against their items

| Item | Mark | Note |
|---|---|---|
| PIP-030 | Partly | -76- is a marketing illustration, cropped (see fix 3). |
| PIP-039/041/042/049 | Supported | -80- shows red, green, yellow, grey in that order within "Qualified". The meanings come from the ordering article. |
| PIP-080 | **Partly** | -76-/-77- show the green tint, the "WON" pill and the filter chips "Status is Lost or Won" and "Deal closed on is after last year". **No toggle control is visible.** The illustration shows quick-filter chips, so the "persistent toggle" comes from the release-note text only. Say so in the item. |
| PIP-181 | Supported | -95- shows the drag from April to June, and April is left empty. The expected-close-date change is from text (and matches the vendor). |
| PIP-221 | Supported | -81- "Attach to deal..." with -82- showing the window with Deal title / Contact / Organization fields. |
| PIP-222 | Partly | -86- shows "+ Products". That it opens the window is from text. The image is an older layout (fix 8). |
| PIP-223 to 227, 229 to 231, 233 | Supported | The figures check out: 17,000 + 22% = 20,740.00 (-83-), and 17,000 / 1.22 = 13,934.43 (-84-). |
| PIP-228 | Partly | The "Add discount" link is shown. That it adds a deal-level discount is from text. |
| PIP-232 | Partly | 10000 × 6 = 60000 is shown in -82-. The discount part of the formula is not shown, because every discount in the images is empty or 0. |
| PIP-234/235 | Supported | -87-/-88-. Note: the criteria names in -87- are "Highly engaged", "Strong ICP match" and so on. The "+25/+10/−10" group names in §2.6 come from text. |
| PIP-236/237 | Supported | These come from the release-note text in -77-. Acceptable, since they are labelled as product updates. |
| PIP-238/239 | Supported (illustration) | -78-, -79- are marketing illustrations and are labelled as such. |
| PIP-240 to 248 | Supported | -89- to -94- match the items. -93- is a 2022 phone UI (fix 8). |

Totals for the new items and the reworked ones: of the 28 new items (PIP-221 to 248), 25 are Supported and 3 Partly (PIP-222, 228, 232). Among the reworked items, PIP-030 and PIP-080 are now Partly, and PIP-181 is now Supported. None are Wrong.

### New problems found

1. -86- and -93- are older UIs without the "older layout" label (see fix 8).
2. PIP-080 says "persistent toggle", but the evidence shows filter chips, not a toggle.
3. -85- (No tax) **hides the TAX % column**. PIP-224 lists TAX % as a fixed column. Add "(hidden when Amounts are 'No tax')".
4. PIP-114 still calls the footer number a "usage counter".

### Remaining fixes (all small)

1. Add "older layout" labels to -86- and -93-, in the captions and the PIP-222 / PIP-246 evidence lines.
2. Reword PIP-080: the release note describes a toggle, the illustration shows filter chips, and the toggle control itself has not been seen.
3. Reword PIP-114 to "a counter ("88/60,000"; meaning unverified)".
4. Add the hidden TAX % column for "No tax" to PIP-224 / §2.4b.
5. Before building closed-deal display: do a signed-in check of the Aug 2026 won/lost toggle (open question 1).
6. Nice to have: a product screenshot of an empty board stage, and a HubSpot Deals phone index and deal record.
