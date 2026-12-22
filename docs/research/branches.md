# Branches

Studied: Zoho Books India, Locations (help pages listed below). 22 Dec 2026.

## What Zoho Books does
- Locations are switched on once. The organization as it is becomes the primary location ("Head Office").
- Each location has its own address and its own number series for transactions.
- People are given locations and then see only the transactions of those.
- Every sales and purchase transaction carries a location. It can't change once a payment or credit is recorded on it.
- Dashboards and reports have an "All Locations" choice. A location can be marked inactive or made primary.
- The help pages do not say how a GSTIN per location works, so the tax rules here come from the GST rules.

## GST rules used
- CGST Rule 46(b): an invoice number is consecutive, unique in the financial year, at most 16 characters, in one or more series.
- One GSTIN covers the offices in one state. An office in another state registers there (general knowledge, not from a page read here).

## What we built
- Nothing about branches shows until a second office is added. Then the firm so far becomes "Head office" with all its records.
- A branch has a name, a 2 or 3 letter code, address, contact details and GSTIN. The head office uses Organization details.
- A record gets its branch from what it came from (deal, project, order, invoice), else from its owner, manager or keeper, else (a lead nobody owns) the branch in its city, else whoever added it, else the head office. The `fill_branch` database trigger does this for every way a record is made.
- Quotations, invoices, orders and bills print the branch's address and GSTIN and are taxed from its state.
- Branch invoices number as `BLR-IN/2627/0001` (16 characters). The head office keeps `INV/2026-27/0001`.
- Quotations, invoices and orders move between branches only as drafts. A branch's code and state are fixed once it has issued an invoice.
- Every list has a Branch column and filter, people filters offer a branch, reports group by branch, and the sales register and Tally export can be for one branch.
- A role can see "Branch records": what the people of their branch own.

## Not built
- A person in several branches, and locations under locations.

## Sources
- https://www.zoho.com/in/books/help/locations/
- https://www.zoho.com/in/books/help/settings/organization/locations/basic-functions.html
- https://www.zoho.com/in/books/help/settings/organization/locations/functions.html
- https://www.zoho.com/in/books/help/settings/organization/locations/other-actions.html
- https://cbic-gst.gov.in/gst-invoice-rules.html
