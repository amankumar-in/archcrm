# Booking to project, approvals, referral commission and ad details

Read 22 December 2026.

## Booking starts the project
- Buildertrend "Convert to job" and HubSpot "Closed won": one action on the won deal creates the job with the estimate, so nothing is typed twice.
- Here: one dialog from the deal, the board and an accepted quotation. The accepted quotation gives stages, payment plan, budget and tasks. A deal never gets a second project. A booked deal without one says so and offers the button.

## Approvals
- Zoho CRM: a record waiting for approval is held, shows who must answer, and all of them are listed in one Approval tab (help.zoho.com, "Approval tab" and "Working on records in approval process").
- Here: approvers are chosen per pipeline stage. The move is held until one of them answers; the requester can withdraw it. My work > Approvals and Home list deals, quotations, purchase orders, invoices and expenses together.

## Referral commission
- Sell.Do: brokerage is a percentage of the booking value, payable after booking, followed by an invoice from the partner and a payout with TDS (sell.do/real-estate-crm/channel-partners/brokerage-payout and sell.do/blog/channel-partner-brokerage-payouts-india-2026).
- Here: the percentage sits on the contact, is worked out on booking, can be changed or waived per deal, and becomes a vendor bill. TDS under section 194H is 2% after ₹20,000 in the financial year; 18% GST is added when the partner has a GSTIN.

## Ad details on a lead
- Meta sends a `referral` block with the first WhatsApp message after a tap on an ad: ad id, link, headline, text, picture and click id, but no campaign name (developers.facebook.com, WhatsApp webhooks, messages reference).
- An ad's words and picture come from its creative (`title`, `body`, `image_url`, `object_story_spec`, `asset_feed_spec`; Marketing API ad creative reference). Where the connection may not read ads, the lead is saved without them. Which permission Meta wants for this is not confirmed, so it is still to be seen with a real ad.
- Google's lead form webhook sends only campaign, ad group, ad and form id numbers.
- Here: the lead shows the ad as the client saw it, with our own copy of the picture because Meta's links expire. Settings > Lead sources lists every campaign, ad and form seen; the firm names it once and picks the service it advertises, which fills "service" on its leads when the client did not say.
