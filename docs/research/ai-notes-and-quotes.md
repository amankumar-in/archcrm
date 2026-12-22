# AI summaries and AI draft quotations: how the leaders do it

22 December 2026. Leaders: HubSpot (record summary), Salesforce Einstein Conversation Insights (call summary with next steps), Houzz Pro (estimate from a floor plan).

## Sources checked

| Source | Confirms |
|---|---|
| https://knowledge.hubspot.com/records/summarize-records | "Record summary" card on contacts, companies, deals and tickets, on by default; built from activities, notes, ownership and field values; a refresh icon; not editable by hand |
| https://trailhead.salesforce.com/content/learn/modules/einstein-call-coaching/set-up-einstein-call-coaching (search extract) | The call summary ends with a Next Steps section |
| https://www.salesforce.com/artificial-intelligence/use-cases/sales-meeting-support (search extract) | Tasks can be made from next steps in a call |
| https://pro.houzz.com/pro-help/r/how-to-use-ai-in-houzz-pro | AI makes line items and categories from a 3D plan; the user can change them first |
| https://pro.houzz.com/pro-help/r/how-to-create-an-estimate-using-your-3d-floor-plan | "Convert to Estimate or Proposal": presets, pick floors and items, an extra "AI description" box, then the document is made and opened for editing. Labour and material prices come from the AI unless a box is unticked |

## What ArchCRM builds: summary

- [ ] **AIS-01** A Summary card on leads, deals and projects, from call notes, visit notes and visit results, site reports and logged messages.
- [ ] **AIS-02** Made when the person asks (HubSpot makes one on every page load, which costs money and changes under the reader), then kept, with who made it and when.
- [ ] **AIS-03** Says when new notes have come in since, with Update summary.
- [ ] **AIS-04** Suggested next steps, each with why, a suggested date and Add task. The task form opens nothing: one press makes the task, assigned to the person, linked to the record. Skip removes a suggestion.
- [ ] **AIS-05** An added step shows its task with a link, and cannot be added twice.
- [ ] **AIS-06** Uses only notes the person may see. Phone numbers and e-mail addresses are taken out before the text leaves ArchCRM.
- [ ] **AIS-07** Labelled as made by AI, and nothing on the record changes until a step is accepted.
- [ ] **AIS-08** Too little to summarise says so and says what to add.

## What ArchCRM builds: draft quotation

- [ ] **AIQ-01** "Draft quotation with AI" on a visit that has measured rooms.
- [ ] **AIQ-02** The person can pick the quality tier and add what the client wants in words (Houzz's "AI description").
- [ ] **AIQ-03** AI only chooses which catalogue items each room needs and how each is measured. The server works out quantities from the room sizes, less doors and windows, and takes every rate, unit, HSN and GST from the firm's catalogue. Houzz's AI prices are not copied.
- [ ] **AIQ-04** Work the client asked for that is not in the catalogue is listed as not priced, never given a made-up rate.
- [ ] **AIQ-05** Opens as an ordinary draft quotation. A note on it says AI drafted it, what to check, and what was left out.
- [ ] **AIQ-06** If the AI does not answer, the person is told, and the ordinary quotation from the visit is still offered.
