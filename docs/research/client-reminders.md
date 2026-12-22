# Client appointment reminders by WhatsApp and SMS

- **Calendly Workflows**: "Text reminder to invitees, 24 hours before event", editable text with variables (invitee name, event time, location); SMS needs the invitee's number.
- **Zoho Bookings**: e-mail and SMS reminders before the appointment, at chosen times; WhatsApp through a WhatsApp Business integration with approved templates.
- **Interakt / WATI (India)**: appointment reminders are sent as approved WhatsApp utility templates, because a business may only send a free-form message within 24 hours of the customer's last message.
- **Practo, salon and clinic apps (India)**: a WhatsApp or SMS the day before and two hours before; "Reply 1 to confirm" style.

**ArchCRM builds:** Settings > WhatsApp > Client reminders. Turn on, choose WhatsApp (from the organization's own number, with an approved template) or SMS, and when: 1 day before and/or 2 hours before. It reminds the client of site visits (the visit's contact phone) and client meetings linked to a lead or deal (the lead's phone). Template parameters are filled in order: client's first name, what it is (Site visit, Meeting), date and time, and the organization's name. Each reminder is sent once and logged on the lead's timeline. A visit or meeting can be marked "Don't remind the client". Needs: a connected WhatsApp number and an approved template (or SMS set up), which the screen says when missing.
