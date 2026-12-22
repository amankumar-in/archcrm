# Who reports to whom, teams under teams, and the people picker

Read before building: HubSpot (Create and manage teams) and Zoho CRM (Reporting hierarchy, Hierarchy preference).

| What the leaders do | ArchCRM |
|---|---|
| HubSpot nests teams; a parent team sees the records of the teams under it, never the reverse | `team.parent_id`; filters, reports and "Team records" access include the teams below |
| Zoho gives each user one reporting manager; managers see what their people own, peers don't see each other | `membership.manager_id`. Empty means the team's lead, and for a lead, the lead of the team above |
| Zoho sends approvals to the reporting manager | Quotations, invoices, purchase orders and expenses go to the nearest manager who could do it themselves, else the owners. A deal stage can name "Their manager" as approver |
| Zoho asks who takes over when a user is deactivated | Deactivating offers their manager; open leads, deals, projects, tasks, visits, people and lead-assignment turns move, finished work keeps the name |
| HubSpot's Users & Teams is one settings page | Settings > Users and teams: users, teams, who reports to whom, pending invitations |

Late-lead alerts go to the owner of the lead and their manager; the firm's owners are told only when there is no manager.

One people picker (`web/src/components/People.tsx`) is used for every owner, assignee and filter. It groups by team, indents
people under their manager, shows role and photo or initials, and searches name, role, team and manager. Filters also offer
a team, and "a manager and their people" (`team:<id>`, `under:<userId>`; resolved by `peopleFor` on the server and `expand`
in lists), so a saved view follows people as they move.
