# WhatsApp inbox: how the leaders do it, and what ArchCRM builds

Sources: [Interakt shared team inbox: assigning and reassigning chats](https://www.interakt.shop/resource-center/whatsapp-crm-shared-team-inbox-assigning-and-reassigning-chats/), [Interakt: how to use the shared team inbox](https://www.interakt.shop/resource_center/tally/how-to-use-interakts-shared-team-inbox/), [Zoho TeamInbox: WhatsApp team inbox](https://www.zoho.com/teaminbox/articles/whatsapp-team-inbox-benefits.html), HubSpot Conversations inbox (product knowledge: views, assign, close, contact panel).

## What the leaders have in common

| | Interakt | Zoho TeamInbox | HubSpot inbox | ArchCRM builds |
|---|---|---|---|---|
| One list of every client chat, newest first | Yes | Yes | Yes | Yes |
| Views: mine, unassigned, all | Assign to a team member from the chat; filter by assignee | Assign to a user or team | Assigned to me, Unassigned, All open, Closed | Mine, Unassigned, All, Unread |
| Unread marker and count | Yes | Yes | Bold row, count in the nav | Bold row, count per chat and on the menu item |
| Full thread with sent and received bubbles | Yes | Yes | Yes | Yes, both directions, with photos and files |
| Reply from the thread | Yes | Yes | Yes | Yes, from the organization's number |
| After 24 hours: only approved templates | Yes, template picker | Yes | Yes | Template picker shown when the window is closed, with a note why |
| Internal notes not sent to the client | Yes | Yes | Comments | Note, saved on the record's timeline |
| Assign or reassign | Assign chat button | Yes | Owner dropdown | Owner dropdown = the lead's or contact's owner |
| Record details beside the chat | Customer profile, labels | Contact details | Contact card on the right | Client card: stage, owner, phone, next follow-up, open record |
| Notify the assignee of a new message | Push and in-app | Yes | Yes | In-app and push through the app's notifications, to the record's owner |
| Search chats | Yes | Yes | Yes | Search by name, phone and message text |

## Decisions

- A conversation is the client record (lead or contact), not a separate object: the inbox reads the same WhatsApp activities that the lead and contact timelines show, so a message is never in two places.
- Owner of the record = assignee of the chat, as Interakt's assign and HubSpot's owner work; reassigning changes the record's owner.
- Unread is per person (HubSpot): opening a thread marks it read for you only.
- Labels and closing a chat are left out for now: a lead's status and next follow-up already do that job in ArchCRM.
