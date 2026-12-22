# Custom field types and validation rules (22 Dec 2026)

Read: [Zoho CRM validation rules](https://help.zoho.com/portal/kb/articles/create-validation-rules), [HubSpot property field types](https://knowledge.hubspot.com/properties/property-field-types-in-hubspot), [Salesforce field types (metadata)](https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/customfield.htm), [Salesforce validation rules](https://trailhead.salesforce.com/content/learn/projects/improve-data-quality-for-a-recruiting-app/create-validation-rules).

## Field types
- **Link to a record** (Salesforce's lookup). One record per field: lead, contact, deal, project or the firm's own object. The value keeps the id and the name. The name follows a rename or a merge. The other record shows a card of what links to it, limited to what the person may see.
- **File** (HubSpot's file property, up to 10 files per field). ArchCRM: 10 files, 100 MB each, the same types as Documents, counted in the plan's storage. A file opens for whoever can open the record. Files no record lists are removed after a day.
- **Location** (Salesforce's geolocation). An address, a Google Maps link or the device's position. Opens in Google Maps. Address suggestions wait for the Google Maps billing answer.
- Link, file and team member fields can't be asked on a public form.

## Validation rules
- Zoho: up to 10 conditions, own message, stops the save. Import, API, workflow and web form updates are not stopped.
- ArchCRM: up to 10 tests, all or any, own message, on every kind of record including the firm's own objects. Tests fit the field: before or after today, more or less than another field, shorter or longer than so many characters.
- Checked on a new record and on an edit that changes a field the rule reads, so old records can still be worked on. Bulk changes to leads are checked too, and so is the API, because it uses the same routes.
- Not checked: leads from ads, website forms, spreadsheets and automations, so no enquiry is lost.
- Not built: Zoho's "allow by alert" and rules written as code.
