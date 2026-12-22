# Automations: dates, forms, incoming messages, WhatsApp, e-mail and approvals

Studied 22 December 2026, before building. What ArchCRM had: starts when a record is created, changed or enters a
stage; steps for a task, an owner, a field, a notification, a note and an outgoing webhook.

## How the leaders do it

| | HubSpot | Pipedrive | Zoho CRM | Others |
|---|---|---|---|---|
| Date start | "On a schedule": a date property with On date, Before date or After date, a time of day, once or annually. Account time zone. | "Exact date", "Before date", "After date", up to 180 days each way, with an hour. Deals, people, organizations, activities. Default and custom date fields. | A date field with days, weeks or months, a time, and Once, Every Month or Every Year. At most 5,000 records every 10 minutes. | Salesforce scheduled paths: a time source, a number and days or hours before or after (Trailhead). |
| Date already past | A delay on a past date moves on at once. The schedule page does not say. | Not stated. | Not stated for the start itself. | |
| Date moved | Not stated for the start. | Not stated. | Waiting steps move to the new date, and go away when the record stops matching (summary of the page, not its exact words). | |
| Form start | An event start: "a form has been submitted". | Through its own forms product. | Web forms start the normal create rules. | |
| Incoming message | "When a webhook is received": copy a URL, send a test, review the fields, match one of them to a field that is unique on the record. Starts only when a record matches. JSON only. | Outgoing only. | Outgoing only. | Zapier "Catch Hook": an address nobody can guess, JSON, "Test trigger" shows what arrived, answers 200. |
| WhatsApp step | "Send WhatsApp message": the person must have a valid number and be opted in. Shows on the timeline only once they reply. | Not listed. | Not listed among the standard steps. | Meta: only approved templates outside the 24-hour window. Each is marketing, utility or authentication. |
| E-mail step | A saved automated e-mail to the main address. | Always from the person who made the automation, through their synced mailbox. | E-mail notification, with "Email Opt Out". | |
| Approval step | None in the list of steps. | None. | A separate approval process. Approvers can be users, roles, groups, levels, the manager or the record owner; anyone or everyone; approve, delegate or reject. | Power Automate "Start and wait for an approval": title, assigned to, details; "First to respond" or "Everyone must approve"; comments; the next steps run after the answer. |
| Run again | Only the first time, unless re-enrolment is on. | | Once, monthly or yearly. | |

Not read: the Zoho approval setup page (404), Salesforce help (empty page) and its blog (403). Those rows rest on
search summaries or are left out.

Sources: [HubSpot schedule](https://knowledge.hubspot.com/workflows/use-based-on-a-schedule-workflow-enrollment-triggers),
[HubSpot starts](https://knowledge.hubspot.com/workflows/set-your-workflow-enrollment-triggers),
[HubSpot webhook received](https://knowledge.hubspot.com/workflows/set-when-a-webhook-is-received-workflow-triggers),
[HubSpot delays](https://knowledge.hubspot.com/workflows/use-delays),
[HubSpot steps](https://knowledge.hubspot.com/workflows/choose-your-workflow-actions),
[Pipedrive date triggers](https://support.pipedrive.com/en/article/automations-date-triggers),
[Pipedrive automations](https://support.pipedrive.com/en/article/workflow-automation),
[Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflow-management/articles/configuring-workflow-rules),
[Zoho approval process](https://help.zoho.com/portal/en/kb/crm/articles/add-approval-process) (summary only),
[Power Automate approvals](https://learn.microsoft.com/en-us/power-automate/get-started-approvals),
[Zapier webhooks](https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Zaps-from-webhooks),
[WhatsApp templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview).

## What ArchCRM does

| Id | Need |
|---|---|
| AUT-001 | Start on a date: on the day, or 1 to 365 days before or after, at a chosen time (India time). Built-in and custom date fields. |
| AUT-002 | A deal can also start so many days after it entered a stage, only while it is still in that stage. |
| AUT-003 | A date can repeat every year (handover anniversary). |
| AUT-004 | A record runs once for one date. Move the date and it runs for the new one. If the time passed less than a day ago it runs straight away; older dates are left alone, so turning an automation on never messages old records. |
| AUT-005 | Conditions are tested when the time comes, not when the date was set. A record that starts to match within a day after that time also starts. |
| AUT-006 | Start when a website form or landing page is filled in: any form, or one. Runs for a new lead and for an open lead that enquires again. |
| AUT-007 | "Is created" also starts for leads that arrive from forms, ads, portals, e-mail, WhatsApp, Instagram and Messenger. Before this it only started for leads typed in. Imports and test leads never start one. |
| AUT-008 | Start when another system sends a message: a private address, the last message shown with its fields, and one field matched to a record by mobile number, e-mail or record ID. No match does nothing but is listed in the history. The address can be replaced. |
| AUT-009 | Send a WhatsApp template from the firm's own number: only approved ones, with each blank filled from the record or typed. |
| AUT-010 | Send an e-mail to the client, from the record owner's name, with replies to them. |
| AUT-011 | Anyone who opted out, or whose latest consent record says no, gets neither. A later yes from a form doesn't undo that. The step is skipped, the history says why, and the other steps still run. |
| AUT-012 | Every message sent shows on the timeline of the client's lead, deal or contact, with no author, so it does not count as someone having answered the lead. |
| AUT-013 | Ask for approval: named people or the owner's manager; the first answer counts. The steps after it wait. Approved: they run. Sent back: they don't, and the record's owner is told with the comment. |
| AUT-014 | The request is in My work > Approvals and in notifications, with what it is about and what happens next. Only the people asked, and an owner of the firm, can answer. |
| AUT-015 | Nothing is sent twice. A run cut off by a restart is marked as stopped, not repeated. |

## Choices

- WhatsApp and e-mail steps skip everyone who opted out, for every kind of template. The firm did not pick this person by
  hand, and WhatsApp can turn a utility template into a marketing one.
- No "wait some days" step between two steps. Several messages spread over days are drips, which are on the backlog.
- No "every Monday" start for all records. That is a campaign, which has its own limits.
- No SMS step, because SMS is off.
- An approval has no time limit. It stays in the approver's list until someone answers.
- Changes an automation makes never start another automation, as before.
