# WhatsApp notifications to the firm's own team

22 December 2026. Leaders: HelloLeads with Wati (the person given a lead gets a WhatsApp), HubSpot (notification settings by kind and channel). Rules: Meta's WhatsApp Business Platform documentation, read 22 December 2026. Scope: what already shows in the bell can also reach the person's WhatsApp. No SMS.

## Sources checked

| Source | What it confirmed |
|---|---|
| https://helloleads.io/learnmore-web/wati/leadAssignment-notification/ (search result) | The person a lead is given to gets a WhatsApp with the lead's details, from a template chosen in settings |
| https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/utility-templates/utility-templates/ | Creating a utility template through the API; answer has id, status, category |
| .../templates/components | Body variables need examples; a link button takes one variable at the end of the address, and needs an example; button value sent as type button, sub_type url, index "0" |
| .../templates/template-review | The body cannot start or end with a variable; too many variables for the length is refused; variables in order |
| .../templates/template-categorization | Utility must be non-promotional and wanted by or essential to the person; Meta can change it to marketing |

Not confirmed by the pages: the exact shape of a link button's value when the template uses numbered variables. The first real send on a connected number has to prove it.

## Decisions for ArchCRM

- Messages go from the firm's own connected number, so the firm pays Meta for them. The settings page says so.
- ArchCRM writes the one template (`archcrm_team_update`) and asks Meta to approve it with one press. Nobody has to visit WhatsApp Manager.
- Two switches must both be on: the firm's (Settings, WhatsApp) and the person's own (Settings, Notifications). A person's starts off, because WhatsApp needs their agreement.
- On at first for the person: given to you, new enquiries, payments. Off at first: the busier kinds.
- The person's number is their own; only they can set it.
- A team member who writes back must not become a lead. STOP turns their notifications off. Anything else gets one short answer a day saying this number only sends notifications.

## Checklist

| ID | Behaviour |
|---|---|
| TWA-01 | Settings, WhatsApp: "Notifications to your team" with one next step at each stage: connect, ask for approval, waiting, refused with the reason, ready to turn on, on. |
| TWA-02 | Turning on is possible only with an approved message. |
| TWA-03 | Settings, Notifications: a WhatsApp card with the person's number and a switch, shown once the firm has it on. |
| TWA-04 | A WhatsApp column for each kind of notification, usable once the person's switch is on. |
| TWA-05 | Send me a test. |
| TWA-06 | The message says what happened, on which record, and opens that record. |
| TWA-07 | The person who did it is not told; the choices for bell, push and e-mail do not change. |
| TWA-08 | A failed send never blocks the work; the last problem shows in Settings, WhatsApp. |
| TWA-09 | A reply from a team member's number makes no lead; STOP turns theirs off. If the number is also a lead or contact, the message goes there as before. |
| TWA-10 | A person removed from the firm gets nothing. |
