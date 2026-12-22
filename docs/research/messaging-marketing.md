# Messaging and marketing: how the leaders do it, and what ArchCRM builds

22 December 2026. Leaders: Wati and Gallabox (WhatsApp campaigns), HubSpot (inbox, marketing e-mail, landing pages, ads), Mailchimp (newsletters), Zoho CRM and Zoho Campaigns (SMS in India), Unbounce and Zoho LandingPage (landing pages). This file covers campaigns on WhatsApp, e-mail and SMS, drips, festive offers, Instagram and Facebook messages, landing pages and ad spend. The WhatsApp inbox itself is in [whatsapp-inbox.md](whatsapp-inbox.md).

## 1. Sources checked

"Read" means the page itself was opened. "Search summary" means only a search engine's summary of the page was seen, so exact button names need a check before anyone relies on them.

| Source | How | What it confirmed |
|---|---|---|
| support.wati.io 11462957, 14734248 (first campaign, drip campaigns) | Read / search summary | Campaign steps, audience choices, schedule, analytics; drip steps with a delay each and "Stop campaign on customer reply" |
| support.wati.io 11463449 (opt-out) | Search summary | A "Stop" quick reply on the template and a built-in rule that turns the contact's campaign permission off |
| Gallabox help: broadcasts and broadcast analytics | Read | Marketing opt-in switch, statuses, failures grouped by reason, retargeting |
| knowledge.hubspot.com: A/B test pages, connect a domain, e-mail recipients, exclude unengaged, sequences | Read | See sections 3, 5 and 6 |
| knowledge.hubspot.com: inbox channels, Instagram direct messages, ads tool, ROI settings, page editor | Search summary | Messenger connects to the inbox; ad metrics can take up to 24 hours; cost per contact = spend ÷ attributed contacts |
| mailchimp.com/help: create a regular e-mail, send to a segment | Search summary | A checklist of To, From, Subject, Send time, Content |
| help.zoho.com: Notification SMS for India; bulk SMS to Indian contacts | Search summary | 19-digit PEID, sender (header) ID, template ID after DLT approval, 30 characters per variable |
| help.zoho.com: custom domain publishing; documentation.unbounce.com 203661044 | Search summary | Custom domain by CNAME; Unbounce lets the firm set the traffic split |
| Meta developer docs: WhatsApp marketing templates, messaging limits, opt-in, status webhooks; Messenger send API, policy; Instagram messaging webhooks; Ads Insights | Read | Rules in section 7 |
| Google Ads API: REST search, versions, access levels | Read | Rules in section 7 |
| Twilio: India SMS guidelines, error 21901, Messages resource | Read | Rules in section 7 |
| Zoho ZeptoMail terms and help; Resend acceptable use, batch, domains, webhooks, webhook signing | Read | Which provider may carry newsletters |

## 2. WhatsApp campaigns (Wati, Gallabox)

**List.** Each campaign shows its name, channel, status (scheduled, sending, sent, failed, cancelled), audience size and results. A new campaign starts from one button.

**Create, in order.** Name; single send or drip; approved template with its variables; audience (all contacts, filters joined by AND/OR, a segment, or an import); send now or at a time. Gallabox shows a marketing opt-in switch, on by default for marketing templates, which leaves out people who opted out.

**After sending.** Recipients, delivered, read, replied, clicked and failed, each a card that opens the people behind it. Failures are grouped by reason and can be exported. A follow-up campaign can go to those who replied, clicked, read but did not reply, or did not engage.

**Opt-out.** A Stop button or the word STOP turns off marketing for that person. Ordinary service messages still work.

## 3. Newsletters (HubSpot, Mailchimp)

- A checklist: To, From, Subject with preview text, Content, Send time. Sending is blocked until each part is complete.
- "Send to" and "Don't send to". HubSpot leaves out people who never engage by default.
- Content is built from blocks (heading, text, picture, button, divider), with a preview for desktop and phone and a test e-mail.
- Every e-mail carries an unsubscribe link and the sender's postal address.
- Results: sent, delivered, opened, clicked, replied, bounced, unsubscribed, each opening the people behind it.
- A firm sends from its own domain after adding DNS records.

## 4. Drips (Wati, HubSpot sequences)

- Steps with a delay each. A person leaves on reply, on opt-out, or when the goal is met.
- HubSpot sequences remove a person when they reply, and its workflows remove them when they meet the goal.
- ArchCRM already has per-lead sequences whose WhatsApp steps become tasks. A drip is the bulk version: many people start together and approved templates send themselves.

## 5. Instagram and Facebook messages (HubSpot, Interakt)

- Both sit in the same inbox as WhatsApp, with a mark showing the channel, and can be filtered by channel.
- Replying is the same box. After the reply window closes the box explains why it is shut.
- The Instagram account must be a professional account linked to a Facebook Page the person manages.

## 6. Landing pages and ad spend

**Landing pages (HubSpot, Unbounce, Zoho LandingPage).** Start from a template, then add, reorder, hide and edit sections directly on the page. Preview at desktop and phone width. Publish, unpublish, and see visits, submissions and conversion rate. An A/B test shows two versions at one address, keeps a visitor on the same version, reports each, and ends with "Choose as winner". Unbounce lets the firm set the split. A custom domain is a CNAME record and a Verify button.

**Ad spend (HubSpot ads).** Connect an ad account, then see spend, clicks, contacts, cost per contact, deals and return for each campaign. Figures can lag by a day, and the screen says when they were last updated.

## 7. Provider rules that shape the build

| Provider | Rule | What it means here |
|---|---|---|
| WhatsApp | People must have opted in. A new number may start conversations with 250 people in 24 hours, then 2,000, 10,000 and 100,000. The limit is shared across the business portfolio | Ask the sender to confirm consent, show the limit, and spread a larger list over days |
| WhatsApp | Error 131050: the person stopped marketing messages. The `user_preferences` webhook reports stop and resume | Record both as an opt-out or opt-in |
| Messenger, Instagram | Replies only within 24 hours (7 days after a click-to-message ad). A person's reply within 7 days needs the Human Agent feature. No promotions through tags | No broadcasts on these channels |
| Messenger, Instagram | Reaching people without a role on the app needs App Review | Build and test; Aman submits later |
| ZeptoMail | Transactional mail only; newsletters and promotions are barred and get accounts blocked | Newsletters never use ZeptoMail |
| Resend | Bulk mail allowed. Purchased or scraped lists and cold outreach barred. Unsubscribe must be easy and honoured within 7 days | A separate newsletter sender on Resend. "Cold leads" means people who enquired and went quiet, never bought lists |
| SMS in India | The firm registers itself, its sender ID and each template on a DLT portal. Twilio takes `DltTemplateId` | Fields for entity ID, sender ID and template ID; only registered text can be sent |
| Meta ads | Spend needs the `ads_read` permission, which the current App Review does not ask for | Build up to that approval |
| Google Ads | API access is granted to the Google Cloud project | Build up to that approval |

## 8. Decisions

1. **One Campaigns screen** in the Sales group for WhatsApp, e-mail and SMS. One audience picker, one results page.
2. **The audience is ArchCRM's own leads and contacts**, limited to the records the sender may see. There is no separate marketing list. One person on both lists gets one message.
3. **Opt-outs belong to the phone number or e-mail address**, not the record, so a new lead with the same number stays opted out. They cover marketing only.
4. **Every message goes on the lead's or contact's timeline**, and replies arrive in the inbox and count for the campaign.
5. **Results reach the money:** a campaign shows the deals opened and won by its recipients after it was sent. This is influence, and the screen says so.
6. **Festive offers are ready campaigns** in the same screen, dated from a festival calendar, never sent without a person pressing Send.
7. **Landing pages stay on the lead source**, because that is where the form, the routing and the counts already live.

## 9. Checklist

### Campaigns
- CMP-001 The list shows name, channel, status, people, delivered, read or opened, replied, and when it was sent.
- CMP-002 Status can be draft, scheduled, sending, sent or cancelled, and each is filterable.
- CMP-003 With no campaigns, the page explains what one is and offers the first step.
- CMP-004 A new campaign asks for name, channel, audience, message and time, in that order.
- CMP-005 The audience can be leads, contacts or both, filtered by status, source, service, city, owner, tag and date added.
- CMP-006 Rows ticked in the Leads or Contacts list can start a campaign.
- CMP-007 The number of people updates as filters change, with a count for each reason someone is left out.
- CMP-008 Only approved WhatsApp templates are offered.
- CMP-009 Each template variable is filled from a field or typed text, with a fallback for people who lack that field.
- CMP-010 The preview shows the message as a real recipient will see it.
- CMP-011 A test goes to one number or address the sender types.
- CMP-012 Sending asks the sender to confirm the people agreed to hear from the firm.
- CMP-013 A campaign can be sent now or scheduled, and a scheduled one can be edited or cancelled.
- CMP-014 A sending campaign can be stopped. People not yet reached are not messaged.
- CMP-015 A list above the WhatsApp limit is spread over days, and the screen says so before sending.
- CMP-016 Someone who opts out after the campaign is scheduled is not messaged.
- CMP-017 A restart during sending never sends twice to one person.
- CMP-018 Results show each count, and choosing one lists those people with links to their records.
- CMP-019 Failures are grouped by a plain-language reason.
- CMP-020 A follow-up campaign can start from those who replied, read without replying, or were not reached.
- CMP-021 Results show deals opened and won by recipients after sending.
- CMP-022 The results list can be exported by people who may export data.
- CMP-023 The sender is notified when a campaign finishes or fails.

### Opt-outs
- OPT-001 STOP, UNSUBSCRIBE and the template's stop button opt a person out of WhatsApp marketing.
- OPT-002 START opts them back in.
- OPT-003 The lead and contact pages show an opt-out and let a person with edit rights change it.
- OPT-004 The change is on the timeline, with who or what made it.
- OPT-005 A one-to-one reply still works after an opt-out.

### Newsletters
- NWS-001 Blocks can be added, edited, reordered and removed.
- NWS-002 Preview at desktop and phone width.
- NWS-003 Every newsletter carries an unsubscribe link and the firm's address, and neither can be removed.
- NWS-004 Unsubscribing takes one click and no sign-in. Mail apps' own unsubscribe button works too.
- NWS-005 The firm can add its own sending domain and see which DNS records are still missing.
- NWS-006 A hard bounce or spam complaint stops further newsletters to that address.
- NWS-007 With no newsletter provider set, the screen says what is missing and nothing goes through ZeptoMail.

### Festive offers
- FST-001 The coming festivals show with their dates and how many days are left.
- FST-002 Choosing one opens a campaign already filled in, for any channel.
- FST-003 A firm can hide festivals it does not use and add its own dates.

### Drips
- DRP-001 Steps have a delay and a message on WhatsApp, e-mail or SMS.
- DRP-002 A person leaves on reply, opt-out, a new deal, or when the lead is closed, and the reason is shown.
- DRP-003 People can be added from the Leads list or by a filter that keeps adding new matches.
- DRP-004 Each step shows sent, read and replied.
- DRP-005 A drip can be paused and resumed.

### Instagram and Facebook messages
- SOC-001 Messages from both appear in the inbox with a channel mark and a channel filter.
- SOC-002 A first message from someone unknown makes a lead with that source, assigned by the firm's rules.
- SOC-003 A reply is sent on the channel the person wrote on.
- SOC-004 When the reply window is closed the box says why and when it closed.
- SOC-005 A message the person deletes is removed from ArchCRM.
- SOC-006 Replies sent from the Instagram or Messenger app also show in the thread.
- SOC-007 A chat can be linked to an existing lead or contact.

### Landing pages
- LND-001 Templates for each service: full home, modular kitchen, wardrobe, office, architecture, renovation.
- LND-002 Sections can be added, reordered, hidden, removed and edited on the page itself.
- LND-003 Desktop and phone preview.
- LND-004 A custom domain with the DNS record to add and a Verify button.
- LND-005 Two versions at one address, with the split set by the firm. A visitor keeps the same version.
- LND-006 Visits, enquiries and rate for each version, and "Choose as winner".
- LND-007 The version is kept on the lead.

### Ad spend
- ADS-001 Choose which Meta and Google ad accounts to read.
- ADS-002 Spend arrives daily by campaign and fills the cost per lead report.
- ADS-003 Spend typed by hand is never overwritten without asking.
- ADS-004 The report says when spend was last updated, and shows an error in plain words.

### SMS
- SMS-001 The firm records its entity ID, sender ID and approved templates.
- SMS-002 Only an approved template can be sent, with its variables filled in.
- SMS-003 A variable over 30 characters is refused before sending.
- SMS-004 Promotional SMS goes out only between 9 am and 9 pm India time.
- SMS-005 Delivered and failed are shown for each person.

## 10. India notes

- WhatsApp is the main channel, so it is first in the channel choice.
- Festivals follow the lunar calendar and fall on different dates each year. Dates are kept as data for each year and need a yearly check.
- Hindi and other languages appear in names and templates, so messages and previews must handle them.

## 11. Not verified

- Current button names on every page marked "search summary".
- Twilio's name for an entity ID parameter. Its docs show only `DltTemplateId`; the entity ID is stored but not sent until this is confirmed.
- The promotional SMS hours in SMS-004. Twilio's guideline says daytime; the exact hours need a check against TRAI's rule before launch.
- The sender's postal address on every newsletter, and the desktop and phone preview, are written from general knowledge of these products, not from a page opened for this file.
- No leader's product was opened signed in, so there are no screenshots yet.
