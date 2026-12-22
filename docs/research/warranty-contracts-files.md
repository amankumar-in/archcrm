# Warranties, contract templates and file rules

## Warranty (Buildertrend; see projects.md PRJ-178 to 180)
- A claim has a number, title, category, priority, problem description and internal comments; service appointments are scheduled or logged against it; the client sees and raises claims in the client portal; job status Warranty follows Closed.
- **ArchCRM:** a project keeps its warranties (what is covered, months, start, end, who backs it, the warranty card from Documents). A claim is work like a snag: it shows in My work, on the task board, the calendar and Home. A service appointment is a site visit, so check-in, photos and client reminders come with it. The client raises a claim on the project page they already have. The manager is told 30 days before a warranty ends.

## Contract templates (PandaDoc)
- Templates hold text with variables in brackets, filled from the CRM record when a document is made. PandaDoc's help warns that names must match exactly and that money arrives unformatted.
- **ArchCRM:** fields are inserted from a list, unknown names are refused when saving, money is formatted in lakh and crore, and a value that is missing is shown before the document is made. The result is a PDF in Documents, so approval, e-signature, folders, revisions and the certificate all apply.
- Sources: [PandaDoc and HubSpot](https://support.pandadoc.com/hc/en-us/articles/360021662573-HubSpot-CRM), [PandaDoc and Zoho CRM](https://support.pandadoc.com/en/articles/9714903-zoho-crm).

## Share links that end (Google Drive "Add expiration")
- Documents get the same end date quotations already have.

## DWG
- Browsers cannot read DWG. [LibreDWG](https://www.gnu.org/software/libredwg/) converts DWG to DXF. It is GPL-3, so it runs as a separate program on the server and is not shipped to users.

## Storage (Google Drive Storage)
- Used against the plan's total, a warning when nearly full, uploads stop when full, nothing is deleted.
