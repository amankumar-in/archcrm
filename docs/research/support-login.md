# Support login: "Log in as" from the platform admin app

Written 22 December 2026, before the build. Read: HubSpot, Harness, WorkOS (two articles), Pigment and Zendesk help or engineering pages, and Intercom's list of log events. Salesforce's own page refused the fetch, so what is said about it comes from search summaries of an admin handbook and is marked.

## What the leaders do

| | Who can start | Reason | Length | On screen | Not possible | Log |
|---|---|---|---|---|---|---|
| [HubSpot](https://knowledge.hubspot.com/user-management/log-in-as-another-hubspot-user) | Super admins with two-step sign-in | Not mentioned; the person is e-mailed | 30 minutes, then log in again | Not described; leave by signing out | Permissions, profile and preferences, account recovery, two-step sign-in, people with billing rights | Login in the security log; actions in the person's own log |
| [Harness](https://developer.harness.io/harness-platform/use-harness-platform/platform-access-control/user-impersonation) | Account admins | Required every time; the person is e-mailed | 30 minutes | Bar at the top with time left and End Session | Passwords, two-step sign-in, API keys and tokens, switching accounts | Start and end; every event carries both people |
| [WorkOS](https://workos.com/blog/support-impersonation-delegated-sessions) | Off until an admin turns it on | Required | Fixed 60 minutes, can be ended early | Frame around the page with an end option | Left to the product | Staff member is the actor, the person is the target, with session and reason |
| [Pigment](https://engineering.pigment.com/2026/04/08/safe-user-impersonation/) | Security admins | Not mentioned | 30 minutes, start a new one for more | Dark border, widget naming the person, one click to end | Read-only by default | Each start, visible to the customer |
| [Zendesk](https://support.zendesk.com/hc/en-us/articles/4408894200474) | Admins and agents who can edit profiles | Not mentioned | Not mentioned | Opens in another tab; "Revert to your identity" | Not listed | Actions are recorded as the person |
| [Intercom](https://www.intercom.com/help/en/articles/12323918-event-types-in-teammate-activity-logs) | Its own staff, after the customer consents | Not covered | Not covered | Not covered | Not covered | Consent, start and end are in the customer's log |
| Salesforce (second-hand) | Admins, or support when the user grants it | | Length chosen by the user | Notice at the top of the page | | Start and end in the setup log |

[WorkOS on side effects](https://workos.com/blog/user-impersonation-side-effects): log both people, log the end as well as the start, let the customer see it, and watch for things that outlive the session, such as notifications.

## What ArchCRM does

| No. | Requirement |
|---|---|
| SUP-001 | A firm's page lists every member. Each active one has "Log in as"; deactivated ones do not. |
| SUP-002 | Only a signed-in platform admin can start one, and must say why (Harness, WorkOS). |
| SUP-003 | The link works once, for 60 seconds, and only in the browser where that same admin is signed in. |
| SUP-004 | The session lasts 30 minutes from the start and is never extended. It also ends when the admin exits, logs out of the admin app or starts another one. |
| SUP-005 | It opens the firm as that person, with exactly their role and access, and no other firm they belong to. |
| SUP-006 | A bar on every page, print pages included, says whose account it is, that it is a support session and the time left, with Exit. It is not printed. |
| SUP-007 | Password, e-mail, name and two-step sign-in can't be changed. Nor can anything that would give access after the session: other people's passwords, API keys, webhooks, the calendar link, connected Google accounts, notifications on this device, joining or creating a firm. |
| SUP-008 | The person stays signed in everywhere, and nobody sees or needs their password. |
| SUP-009 | Start and end go in the platform audit log: who, whom, which firm, when, why and how it ended. |
| SUP-010 | The firm's audit log shows the start, the end and every change in between as done by ArchCRM support for that person. |
| SUP-011 | Nothing of the firm stays saved in the admin's browser afterwards, and the admin's own ArchCRM login there comes back. |

## Choices

- **Own sessions, not the sign-in library's.** Better Auth moves a session's end to its full 30 days when it nears expiry, unless a browser cookie says not to. A 30-minute session there could be stretched. Support sessions have their own table and cookie, and the server checks the end on every request.
- **Changes are allowed.** Pigment is read-only by default, but the ask is the person's exact role and access. Every change is logged instead.
- **The person is not e-mailed.** HubSpot and Harness do this. ArchCRM shows it in the firm's audit log. Sending an e-mail to clients' staff is a decision for later.
- **Invitations stay possible** for a person whose role allows them, because it is a common support request. They are in the firm's audit log like every change.
- **A record's own history** still names the person. The firm's audit log is where support's part shows.
