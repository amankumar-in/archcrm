# Warehouses, petty cash, expense approvals and vendor rate cards

What the leaders do, and what ArchCRM follows. Read on 22 December 2026.

| Area | Leader | What it does | In ArchCRM |
| --- | --- | --- | --- |
| Warehouses | Zoho Inventory, Locations | Each purchase order names the warehouse that receives it; transfer orders move stock; stock is adjusted per warehouse | "Deliver to" on an order, Record material (send out, used, count correction, already there), material requests met from a warehouse |
| Low stock | Zoho Inventory, reorder point | A level per item; items under it are listed to buy again | A minimum per material and warehouse, one notice when stock falls below it, "Order what is short" |
| Cash with people | Zoho Expense, advances | An advance is recorded against an employee; unused money is returned or carried forward; the rest is reimbursed | Cash given and returned per person, less what they spent; below zero means they are owed |
| Approvals | Zoho Expense, approval flow | A report waits for its approver, and is approved or rejected with a reason | A limit in settings; expenses above it wait for an owner or accounts and count in costs only once approved |
| Agreed rates | Zoho Books, purchase price lists | Rates per item for a vendor, imported from a sheet, used on that vendor's orders | Rate card on the vendor, pasted from Excel, with dates and quantity breaks; orders show and warn against it |

Choices that are ours:

- Material from a warehouse is charged to the project at the last order rate, unless the project's own order bought it. Without this a site fed from the warehouse would look more profitable than it is.
- Owners' own expenses never wait. Accounts can approve, but not their own.
- Not found in public pages, so not claimed: how Powerplay and Onsite handle these steps in detail.
