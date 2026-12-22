# Consent records

22 December 2026. Leaders: HubSpot (forms with consent, communication subscriptions), Zoho CRM (consent management). Law: India's Digital Personal Data Protection Act, 2023 and its 2025 rules. Scope: who agreed to what, when, where, and what they were told; and taking it back.

## Sources checked

| Source | What it confirmed |
|---|---|
| HubSpot knowledge base, data privacy fields on forms and communication subscriptions | Consent, the notice shown and the time are kept on the contact's timeline; a tick box for marketing separate from processing; staff can add consent by hand with a reason; opted in, not known, opted out |
| https://help.zoho.com/portal/en/kb/articles/consent-management (search result text only; the page itself refused to load) | Statuses pending, waiting, obtained, not responded; consent from a call or meeting entered by hand |
| https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf and section 6 commentary (search results) | Consent must be free, specific, informed and given by a clear act; the firm has to prove notice and consent; withdrawing must be as easy as giving |
| PIB backgrounder on the DPDP Rules (November 2025) | Rules notified November 2025; the main duties apply about 18 months later, in May 2027 |

Not legal advice. A firm should have its wording checked.

## Decisions for ArchCRM

- **Two purposes, never one tick for both:** answering their enquiry, and offers.
- **A log, not a flag.** Each time is a new line: purpose, agreed or took it back, when, how, which form, and the exact words shown. Nobody can edit or delete a line; a mistake is corrected with a new line.
- **The offers opt-out stays the one switch campaigns obey** (`marketing_choice`). Every change to it writes a consent line, so the two cannot disagree.
- **A form cannot undo an opt-out.** Anyone can type anyone's number into a form. The tick is kept on record, but offers stay off until the person replies START or someone in the firm turns them on.
- **Offers tick box starts empty and is optional.** The person can send the form without it.
- Nobody is assumed to have agreed: with no line, the record says "Not recorded". Existing clients are not blocked from campaigns; a campaign can be limited to people who agreed.
- **Asked not to be contacted** also stops offers and ends the lead's follow-up sequences.

## Checklist

| ID | Behaviour |
|---|---|
| CON-01 | Website form: the privacy note shown above Send is saved with the lead, word for word, when the form is sent. |
| CON-02 | Website form: an optional, empty tick box for offers, with the firm's own words. Ticked: offers agreed. Not ticked: nothing is recorded for offers. |
| CON-03 | The firm's own HTML form and the lead API can send the same answers. |
| CON-04 | Booking page: same note and tick box. |
| CON-05 | Suggested wording with the firm's name, one press to use. |
| CON-06 | Lead and contact: a Consent card with both purposes, the current state, when and how, and the offers switch. |
| CON-07 | Record consent by hand: purpose, agreed or took it back, how (call, in person, WhatsApp, e-mail, signed paper), date, what they were told, note. The date cannot be in the future. |
| CON-08 | History shows every line, newest first, with who recorded it. |
| CON-09 | STOP and START on WhatsApp, WhatsApp's own switch and the switch in ArchCRM all add a line. |
| CON-10 | Asked not to be contacted: a notice on the lead, offers off, sequences ended. |
| CON-11 | Campaigns: "Only people who agreed to offers", and the number left out for that reason. |
| CON-12 | Settings, Data and privacy: all consent lines with filters and a download. |
| CON-13 | The firm's export and the person's download include consent. |
| CON-14 | Erasing a person removes their number, e-mail and notes from the lines but keeps the proof: purpose, date, how, and the words shown. |
| CON-15 | Merging contacts moves their lines. |
| CON-16 | A line is seen only by people who can open that lead or contact. |

## Left out, and why

- Lead ads: Meta's custom disclaimer answers are not asked for yet; this needs a check against a real form.
- Children's data and consent managers: interior firms' clients are adults, and registered consent managers are not running yet.
