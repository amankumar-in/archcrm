# ArchCRM outside review, round 1

Reviewed 19 Dec 2026, 7:45 to 8:30 pm IST, on https://archcrm.valy.in, as an interior designer, an architect and a studio owner in Pune. Test firm: "TEST DATA - Reviewer Interiors". Desktop (1728 px), tablet (768 px) and phone (390 px).

What exists today: the public website, sign-up/login, Settings (firm, users, roles, profile) and Leads. The other 11 modules say "Coming soon", so the core goal (lead to site visit to quotation to project) can't be tried yet.

## P0: fix first

1. **Every saved time is 5½ hours in the future.** The server stores IST clock time marked as UTC. A lead added at 8:09 pm on 19 Dec shows "Added 20 Dec" and activity "Tomorrow, 1:39 am". Invites made 19 Dec say "expires 27 Dec" (should be 26). Times you type in (follow-ups) convert correctly, so "Overdue" and "Due today" will be wrong against created/updated times, and every report by date will be off.
2. **Old app versions get stuck on phones and browsers.** The offline cache kept serving the old build (all modules "Coming soon", app at "/") for 10+ minutes and several reloads after Leads went live. I only saw the new build after clearing the cache by hand. There is no "new version, reload" prompt.
3. **Installed phone app opens the marketing site.** The app manifest still says start at "/", which is now the public homepage. The app moved to /app, so anyone who added ArchCRM to their home screen lands on the sales page. Old links (/leads, /settings/users, invite links already shared?) now show "Page not found" instead of redirecting to /app/....
4. **Dropdowns inside pop-ups are cut off or invisible.** In "Invite user" only 1.5 of 6 roles show. In "Mark as unqualified" the reason list opens but nothing is visible at all, so a mouse or touch user can't pick a reason and can't mark a lead unqualified.

## P1: gaps against the goal

5. **A lead can't go anywhere.** Setting a lead to Qualified does nothing more: no "Convert to deal", "Schedule site visit", "Create quotation" or "Create task". There is no Won/Booked or Lost status in Leads. Pipeline, Contacts, Site visits and Quotations are still placeholders, so lead-to-conversion is not yet possible.
6. **No reminders or tasks.** The only follow-up tool is a date on the lead, and it can only be set from the full Edit form, not from the lead page or while logging a call. No notifications, no "my follow-ups today" on Home.
7. **Home is only a setup checklist.** A studio owner expects today's follow-ups, overdue leads, new enquiries, site visits today and the pipeline value.
8. **Firm details are too thin for quotations and invoices** (the page itself says they appear on them): no GSTIN, PAN, state (needed for CGST/SGST vs IGST), address, logo, phone, email, bank/UPI details, default terms.
9. **Team invites are email-only and nothing is sent.** The owner must copy the link and paste it into WhatsApp. No "Share on WhatsApp" button, no invite by mobile number. Site supervisors and carpenters often don't use email. No name field on the invite.
10. **"Team records" access exists but there are no teams.** Roles offer "Records owned by anyone in their team", yet nowhere to create teams or set a manager.
11. **Promised features missing from the plan pages:** custom fields, pipelines, forms and views (on Studio plan), import from Excel, export, bulk actions (assign, change status), saved filters. The website sample pipeline also has a math error: the Quotation column total (₹46 L) is less than its two cards (₹58 L + ₹24 L).
12. **Lead form gaps for this industry:** no site address/Google Maps pin (needed for site visits), no tags, no "referred by" link to an existing client, no exact budget amount, Configuration has no "Not applicable" for offices/shops/plots. Lead source defaults to "Other", which will quietly spoil source reports. No quick-add (name, phone, source) for phone use.

## P2: bugs and rough edges

13. Role permissions can be contradictory and still save: e.g. "Delete quotations" without "View quotations"; unticking View leaves Create/Edit/Delete on. (I saved this on Site supervisor, confirmed via the server, then put it back.)
14. Duplicate role names are allowed (two roles called "Sales"), and a role with zero permissions saves. Deleting a custom role has no confirmation and silently deletes any pending invites that use it.
15. Theme shows two different answers: Profile says Light, the profile menu says Match device.
16. Long firm name (over 120 characters) only says "Some fields are not valid." without saying which field or the limit; the box has no character limit.
17. Re-inviting the same email silently kills the earlier link (fine), but the person who got the first link just sees "no longer valid".
18. Logging a call doesn't move status from New to Attempting contact, and has no outcome (connected, no answer, busy, switched off).
19. Duplicate-phone warning on the New lead form appears at the top of the page while the screen stays scrolled down near Save, so it's easy to miss. The warning also stays on the original lead after the copy was marked "Unqualified: Duplicate".
20. Landline numbers are formatted like mobiles (+91 20256 71234 instead of 020 2567 1234); foreign numbers are not formatted at all.
21. Delete lead is permanent (good confirmation text, but no trash/restore).
22. "Forgot your password? Ask your firm admin" leaves the owner with no way to reset. No self-service reset.
23. Role name has no required marker; Save is just greyed out. "Other permissions" checkboxes have no labels for screen readers; module nav links have no accessible names when the sidebar is collapsed. Permission checkboxes are small for touch on phone.
24. Phone lead list has no call or WhatsApp button on each card; you must open the lead first.
25. Sign-up has no mobile number field; Indian studios will expect OTP/WhatsApp login.

## What works well

- Labels are plain and correct for the trade: BHK, carpet area, possession date, IndiaMART/JustDial/Houzz/NoBroker sources, unqualified reasons.
- Phone layout is genuinely mobile-first: bottom tabs, card list, no sideways scrolling at 390 px. Dark mode looks right.
- Validation on the server is solid: bad phones, negative/huge areas, wrong firm types are refused; Indian numbers are normalised to +91; duplicate phone check with "Save anyway"; last owner can't be demoted or deactivated; Owner role can't be edited or deleted.
- Call and WhatsApp buttons use the right links; unqualify asks for a reason; delete asks for confirmation.
- Search finds by name, any part of the phone, area, and L-number.

## Not tested yet

Accepting an invite as a second user and checking what each role really sees (needs a second login), Meta/Google lead sync, the newsletter and demo form submissions, and every "Coming soon" module.

# Round 1b: visual and design review (harsh)

Judged as a demanding studio owner and as a professional designer, side by side with Programa (built for interior designers) and Pipedrive. Score for the public site: **2/10**. The app screens: **5/10**.

## Why the public site looks amateur

1. **It is the app's form kit dressed as a website.** Same small inputs, small buttons, thin grey boxes and 14 px text as the Settings screens. Marketing sites use a bigger, bolder type scale (Programa and Pipedrive headlines are roughly 2 to 3 times larger) and generous, deliberate spacing. Here the headline is about 32 px and the hero sits in the top-left with a dead white band under it.
2. **No pictures, for buyers who live on pictures.** Interior designers and architects judge by visuals. There is not one photo of a finished interior, a site visit, a phone in someone's hand, or a real app screen. Programa's hero is full of design objects and a real product screenshot. Ours has a tiny fake board of six name cards, and its column totals don't add up (Quotation ₹46 L over cards worth ₹82 L), which a sharp buyer will spot.
3. **"Coming soon" on 4 of the 6 feature boxes on the homepage**, and the Features page opens with "being built module by module". A buyer reads that as "not ready, come back later". Unbuilt features shouldn't headline the homepage.
4. **Six identical text-only boxes.** No icons, no screenshots, no hierarchy. That's the look of a generated template.
5. **Classic template giveaways:** small blue label above the headline ("For interior designers and architects"), a vague headline ("From first enquiry to final handover, in one CRM"), and a purple "Most popular" badge on pricing. Purple is on the "don't" list, and "Most popular" on a product with no customers isn't honest.
6. **No trust at all:** no customer names or logos, no testimonial, no founder or company name, no phone, WhatsApp, email or address. Indian buyers expect a WhatsApp number and a real business behind it. The footer has no About, Contact, Privacy policy or Terms; the last two are needed legally once you collect data.
7. **The homepage ends in a 9-field app form**, with a newsletter box squeezed in beside it (two competing asks), an empty left column under the bullets, "Type of firm" alone on its row, an odd gap before the last box, and a small button. Professional sites end with one strong call to action.
8. **Navigation:** a logged-out visitor sees "Open ArchCRM" instead of "Log in" and "Start free trial".
9. **Brand:** the logo is a plain bracket next to "Arch" in black and "CRM" in blue, with no colour or type personality beyond default blue. It reads as a placeholder.
10. **Phone:** it squeezes the desktop page down. Feature boxes stack into a long column of grey rectangles, and the fake board is cut to tiny cards.

## What a credible version needs

- A real hero: one sharp promise in big type, a real app screenshot or phone mockup (lead list on a phone at a site), and photos of interiors.
- Show only what works, with real screenshots: Leads, phone layout, roles. Move roadmap items to a quiet "Coming next" strip.
- Proof and contact: a founder note or company name, WhatsApp button, phone, email, city, plus Privacy and Terms pages.
- Its own marketing type scale and spacing, not the app's components. Keep Atlassian blue and no purple.
- One call to action at the end (Start free trial / Book a demo). Put the long demo form on /demo only.

## App screens, visually

- **Login and sign-up:** a small white card in an empty grey page, with no brand presence. Acceptable for an internal tool, weak for a paid product.
- **Home:** a three-line setup card and then an empty screen. It should look like a daily dashboard.
- **Leads list and lead page:** clean and orderly, the best-looking part. But the Name box on the New lead form is taller than the Phone box beside it, and the "Coming soon" pages are a lonely line of text.
- **Logo changed** from a blue "A" square to the bracket mark between builds; the favicon and installed-app icon should be checked so they match.

## How round 1 missed this

I judged whether things worked and skipped judging how the site looks against real competitors. That was my mistake. From now on every review scores visual quality too, against named competitor sites.

# Round 2 (19 Dec, about 8:50 to 9:30 pm IST)

New build tested on phone width (500 px) plus desktop (1440 px, scaled). Tasks still says "Coming soon".

## Fixed since round 1 (checked)
- Installed app now opens /app; old links (/leads, /settings/users) redirect to /app/...
- Dropdowns inside pop-ups show fully (invite role, lost reason).
- Home is now a real dashboard: overdue follow-ups, due today, new not contacted, open leads, leads by status.
- Log call now asks how it went (Connected, No answer, Busy, Switched off, Call back, Wrong number) and sets the next follow-up in the same step.
- Lead page has Schedule site visit and Convert to deal; converted leads show "Open deal D-0001".
- Invites have a Share on WhatsApp button.
- Stage names (Site visit, Design brief, Concept and 3D, Quotation sent, Negotiation, Booked, Lost), lost reasons and room chips (incl. Pooja room) are right for the trade. Indian amounts like 12,50,000 are read correctly and shown as ₹12.5 L.

## Still open from round 1
- **P0 time bug:** a lead created at 8:50 pm IST is stored as 20:50 UTC (5½ h ahead). Activity says "Tomorrow, 2:21 am".
- **Public site not updated at all:** it still says Sales pipeline and Site visits are "Coming soon" although both are now live. All round 1b design problems remain.

## New findings

P0
1. **Measurements are silently lost.** Typing a length the way site staff write it (10'6") saves nothing for length, with no error. Then the room shows only "H 10 ft" and also hides the width (8 ft) that did save. Data a carpenter depends on vanishes without warning.

P1
2. **A deal has no client.** "New deal" asks only for name, value, stage, owner, date: no contact, phone or lead. The deal page then has no Call/WhatsApp. Deals created this way can't be followed up.
3. **Convert to deal is one click with no questions.** It doesn't ask the deal value, pipeline or a project name, and names the deal after the person. For a repeat client (second project) every deal has the same name. The lead's call history and requirements (carpet area, notes) don't carry onto the deal page.
4. **Booked needs nothing.** A deal jumped from Site visit straight to Booked with ₹0 value, no booking amount or date, and nothing happens next (no project, no prompt). Lost correctly asks a reason; Booked should ask value and advance received.
5. **Converted lead stays "Qualified" with its follow-up alive**, so it will keep showing on Home as due/overdue even after the deal is booked.
6. **A visit dated tomorrow can be marked Completed now**, with no check-in, no notes and no rooms, and then reads "Completed · Tomorrow, 11:00 am".
7. **No photos or videos on site visits**, though the website and the empty state promise them. Measurements are feet with decimals only (15.5 shown instead of 15'6"); no inches or mm.
8. **Site address isn't pre-filled** from the lead's area when scheduling from a lead, and the default time is 9:00 pm.
9. **The Maps link accepts any https address** (e.g. example.com) and "Directions" then opens that.
10. **Phone: Tasks takes one of the 5 bottom tabs but is a "Coming soon" page.** And the Stage dropdown on a deal opens behind the bottom bar, hiding most choices.

P2
11. Deal page shows Owner twice (stage card and details) and a stray "—" next to the stage badge when there's no value.
12. Pipeline header "0 open · Total ₹0" after one booked and one lost deal; Booked and Lost columns sit off-screen to the right on desktop with no hint.
13. Site visit form: helper text runs straight into the next label (no spacing) under Site address.
14. Lead name and visitor name travel in the page address (?name=...) when scheduling from a lead.

## Design, round 2
- App: Home dashboard and the site visit page look much more like a real product on the phone: clear cards, big tap targets, sensible order. **App now about 6/10.**
- Public site: unchanged, **still 2/10**, and now also wrong about what's available.
- Branded login: not seen, because my session was still signed in.

# Round 3 (19 Dec, about 9:05 to 9:25 pm IST)

## Fixed since round 2 (checked)
- Measurements: 10'6", 10.5, 3.2m and 3200mm all work, with a live "= 10′ 6″" preview; rooms show feet and inches (L 15′ 6″ · W 12′) and width is no longer hidden.
- Photos and videos on site visits: Take photo, Record video, Add from gallery (upload itself not tested).
- New deal requires a client (existing lead, or new client name and phone); the server refuses a deal without one.
- Convert to deal asks deal name (with a "repeat clients can have several deals" hint), pipeline, stage and value; the lead becomes "Converted" and drops off follow-up lists.
- Booked asks deal value, booking advance and booked-on date, and logs "advance ₹50,000".
- A visit can't be completed before check-in; site address pre-fills from the lead; default time is tomorrow 11 am; Maps link must be a Google Maps link; form spacing fixed.
- Stage menu on phone now opens above the bottom bar.
- Firm details now have legal name, GSTIN (checked against state), PAN, address, state (for CGST/SGST vs IGST), PIN, phone, email, website.
- Tasks are live: quick add with due date and assignee, Overdue/Today/Upcoming/No date/Done tabs, edit with priority and notes, and tasks on leads and deals.
- Login and sign-up have a branded split layout on desktop.

## Still open
- **P0 time bug, now breaking Tasks:** a task due today at 10:00 pm (created at 9:08 pm) is listed as **Overdue**, and the **Today** tab is empty. Visits show "Checked in: Tomorrow, 2:24 am".
- Public site (being redesigned separately, not re-judged).
- Owner still can't reset their own password ("Ask your firm's owner or admin").

## New findings

P1
1. **Home doesn't show tasks or site visits.** There's an overdue task and a visit tomorrow, but Home shows only lead follow-ups. A studio owner's daily screen needs "My tasks today/overdue" and "Site visits today/tomorrow".
2. **Phone lead and deal pages bury the main actions.** On a lead, a full task form now sits above Log call and lead details. On a deal, Stage sits below Tasks and Activity, so you scroll to change the most important field.
3. **Ticking a task hides it at once with no Undo.** A mis-tap on a phone loses it into the Done tab.
4. **Booked with advance bigger than the deal value is silently refused.** No message; the button just does nothing.

P2
5. "Open leads" on Home says 5, but New (5) + Qualified (1) = 6.
6. The lead converted before this build (L-0001) is still "Qualified" with a live follow-up; older data wasn't updated.
7. Invalid measurement (e.g. "abc") blocks Save with no message.
8. On the Add room form the Length box is taller and higher than Width and Height.
9. Booked deals still show "Expected booking date —".
10. Task edit dialog labels the title field "Tasks" (should be "Task"). Quick-add on the Tasks page can't link a task to a lead or deal.
11. GSTIN checksum isn't checked (27ABCDE1234F1Z9 accepted) and PAN isn't compared with the GSTIN. Firm details still have no logo or bank/UPI details for quotations.
12. API: saving firm details with only some fields blanks the others (city, GSTIN were wiped when I sent one field). The screen sends everything so users won't see it, but any future integration or mobile client will lose data.
13. Empty Today tab says "Add a task above" even when you have tasks in other tabs.

## Design, round 3
- **App: about 6.5/10.** Phone screens are clean and touch-friendly; site visit page is the best screen. Desktop is tidy but sparse: Tasks and Home leave large empty areas, and there is still no visual identity beyond default Atlassian blue.
- **Login: 4/10.** Desktop split layout is a step up, but the left panel is a pale blue block with small text and the logo shown twice, and the form card isn't vertically centred. On a phone it's a white card pinned to the top of an empty grey screen.

# Early look: redesigned public homepage (preview images, not live)

**Score: about 6.5/10, up from 2/10.** It now looks like a real SaaS site: big confident headline, real app screenshots, Indian photos, honest "Coming next" strip, pricing in rupees with GST note, FAQ, strong blue closing band, and a proper footer with Privacy and Terms. A buyer would no longer bounce on sight. What still holds it back:

## Fix before it goes live
1. **The hero screenshot contradicts itself.** The cards say "4 Follow-ups due today" while the panel next to them says "No more follow-ups today", and the "Overdue" list contains items dated "Today, 3:00 pm" to "Today, 7:00 pm". A sharp owner will spot it in seconds. (It's the same time bug, showing up in your own marketing.)
2. **The phone mockup is pasted over the desktop screenshot** and hides the "Leads by status" panel mid-word ("Attempting c..."); the desktop shot is also cut off at the bottom mid-row. Either separate them or crop cleanly.
3. **The hero shot shows the "Get your firm set up" checklist**, i.e. an unfinished, empty-feeling account. Show a busy, configured firm.
4. **"Architects" is illustrated by construction labourers in hard hats.** Architects will not see themselves there; use an architect at a desk/drawing review or on site with a client. Photo styles and colour grading also vary card to card. Confirm every photo is licensed for commercial use.
5. **"Watch the 2-minute tour" must open a real video** on day one, or remove it.

## Make it feel premium, not template
6. **Five near-identical "text left, screenshot right" sections in a row** with small screenshots whose text is unreadable at 1440 px. The page is about 9,200 px tall. Cut to three, make each screenshot large and cropped to the one thing it proves (the call outcome menu, the room measurements, the board).
7. **Still zero proof.** No customer names, quotes, logos, numbers, or a founder/company line. Even one pilot studio's quote with a photo and city would do more than any section here. Add a WhatsApp number and phone in the header or footer; Indian buyers look for them.
8. **The 4-point strip under the hero is tiny grey text** with no icons; it reads like footnotes.
9. **The FAQ uses the browser's default ▶ triangles**, which looks unfinished. Use a styled accordion.
10. Promises to check you can keep: "Set up in an afternoon" and "We will import your Excel sheet for you" need someone to actually do imports.

## Phone version
- Hero is good: clear headline, full-width buttons, phone screenshot.
- The rest is one very long column; the 4-point strip becomes a wall of small text, and every feature section repeats the same stack. Shorten hard for phones.

---

## Round 4 preview critique: revised homepage + tour video (2026-12-19, from preview files, not live)

Files: archcrm-home-desktop-20261219T155728-0dc9.png, archcrm-home-phone-20261219T155728-ca62.png, archcrm-tour-20261219T155728-0053.mp4 (1:57, 1600x900, narrated).

### Homepage: about 7/10 (was 6.5)
Fixed since last look: the hero no longer contradicts itself (phone hero shows 2 overdue, 2 due today, consistent lists); hard-hat "architects" photo gone from the steps; FAQ uses proper chevrons; honest "Coming next" list; pricing now on the page with GST note; closing CTA band is clean. It now reads like a real, conventional SaaS page, not a template.

Still wrong, in priority order:
1. **Hero screenshot sells features that "Coming next" says don't exist.** The desktop hero sidebar shows Quotations, Projects, Calendar, Documents, Purchase, Invoices. Further down the page these are listed as not built yet. A buyer who clicks them in the trial will feel misled. Either hide unbuilt items from the screenshot (and the app nav) or mark them "Soon".
2. **Phone mockups still sit on top of the desktop screenshots** in the Leads, Follow-ups and Site visits sections, hiding the columns that matter (owner, next follow-up). The Follow-ups desktop shot is mostly cropped white space. Pick one device per section, or put them side by side.
3. **The "Booked" column is bright lime green** in the hero and video poster. It's the loudest thing on the page and clashes with the blue brand. Use a subtle green tint or the standard success token.
4. **Video poster = the hero screenshot again, dimmed grey.** Same image twice. Use a distinct frame (e.g. phone on a site visit) and don't grey it out.
5. **Big empty gap** under the "See ArchCRM in 2 minutes" text on desktop (about 300 px of nothing).
6. **Pipeline column totals wrap badly** in the hero ("₹73.5 L · weighted ₹7.3" then a lone "L"). Looks sloppy at the most-viewed spot.
7. **Still no proof**: no customer quote, logo, count of studios, or founder face. No WhatsApp or phone number to talk to a person, which Indian studio owners expect.
8. **Pricing cards say nothing about what's in each plan.** "Studio" is outlined in blue but not labelled "Most popular". ₹1,499/user is above Zoho CRM's entry tiers, so the page must say why it's worth more (import help, site visits, Indian fields).
9. Small polish: the first value-strip heading ("Made for Indian studios") sits a few px higher than the other three; the first step photo is a few px taller/offset than the other two; footer divider is wider than the content column.
10. Phone page is still very long (about 7,900 px at 284 wide, so roughly 10 screens). The three "Also in ArchCRM" cards stacked on phone add little; consider a compact list.

### Tour video: about 5/10
Good: it's the real app, narrated, shows home, leads, add lead, call log, pipeline drag, site visits with room sizes, tasks and the phone view, and ends with a clear "Start your free trial" card.

Problems:
1. **Black flash at about 2.5 s** right after the title card, and a blank white frame at the very start. Looks broken in the first three seconds, exactly when people decide to keep watching.
2. **Dead air**: silences of 6.3 s (18–24 s), 4.3 s (37–41 s), 5.1 s (86–91 s), 3 s (101–104 s) and 5.3 s at the end. About 25 of 117 seconds have no narration. Cut them; the "2-minute tour" can be 90 seconds.
3. **The app changes between clips.** Some clips have Purchase and Invoices in the sidebar, others don't. Follow-up times also change: Home says Shreya Nair is due today at 10:50 pm, the Leads list in the next clip says 3:00 pm; Aditi 11:40 pm vs 5:00 pm. A sharp viewer notices it's stitched from different recordings.
4. **Unbuilt menu items again** (Quotations, Projects, Calendar, Documents, Purchase, Invoices) visible the whole time.
5. **Phone section is awkward**: half the frame is a stock living-room photo, the phone is a plain dark rectangle at small size, and the UI text is unreadable at normal playback. Fill the frame with the phone UI or zoom in.
6. Desktop clips are shown at full 1600 px with tiny text and no zoom-ins or highlights on what the narrator is talking about. On a phone screen it's illegible. Add zooms or callouts.
7. Lead page clip shows an empty task form with "dd/mm/yyyy, --:--" placeholders, which looks unfinished.
8. End card URL is archcrm.valy.in. Fine for now, but it looks like a test domain to a buyer; use the final domain before launch.
9. I couldn't transcribe the narration here, so I didn't judge the script or voice quality; someone should listen for tone and pronunciation of Indian names.

---

## Round 5: live app after round 3 fixes (2026-12-19, about 21:35–21:50 IST)

Tested on phone width (500 px window) and desktop (1440 px iframes), logged in as the test firm owner.

### Fixed since round 3 (checked)
- **Time bug fixed for new records.** A task I added due 9:00 pm today showed "Today, 9:00 pm" in red, Overdue 1, Today 2; the 10 pm task shows correctly. Ticking the 9 pm task cleared Overdue after a few seconds.
- **Ticking a task now has Undo.**
- **Home now has My tasks and Site visits today and tomorrow** (phone and desktop).
- **Phone lead and deal pages put Call, WhatsApp, Schedule visit and Convert at the top.**
- **Invalid measurement shows a clear message** ("Couldn't read this. Write it like 10'6", 10.5 or 3200mm."). "12 ft 6" parses to 12′ 6″ with a live preview. Nice.
- **GSTIN check digit is now verified**; bad PIN code and IFSC are flagged with clear examples.
- **Logo upload and Bank/UPI details added** to Firm details.
- Open leads count (5) now matches the list. Old L-0001 now shows Converted.
- Unbuilt modules are gone from the menu.
- Pipeline "Booked" column is now a subtle green top border, not lime.

### Still open / new
1. **Older records still show the wrong day and time, and it breaks ordering.** Leads created today show "Added 20 Dec"; activity says "Tomorrow, 2:41 am"; a deal says "booked on 19 Dec" right under an entry dated "Tomorrow". When I edited the deal, the new entry ("Today, 9:36 pm") sorted *below* the older "Tomorrow" ones. Completed visit SV-0001 sits under **Upcoming** as "Tomorrow, 11:00 am". Fix the old rows with a one-time data correction before any real firm has data in it.
2. **Deal value can be set below the advance already received.** I changed D-0003 from ₹4,80,000 to ₹30,000 with a ₹50,000 advance; it saved without a warning (I put it back to ₹4,80,000). There is also no way to correct the advance amount after booking.
3. **Site visits "Upcoming" lists a Completed visit.** Upcoming should hold only scheduled visits.
4. **Still no self-service "Forgot password".** The login page says to ask the owner or admin, which leaves a solo designer (who *is* the owner) locked out for good. No magic-link/OTP sign-in and no show-password toggle either.
5. **Room form: Length box still sits higher than Width and Height** on phone.
6. **Deal page on phone:** Delete is a lone grey text button on its own row above the main actions (easy to mis-tap, looks unfinished); Stage and Owner fields are misaligned (Owner label and box sit lower).
7. **Deal page "Client requirement" is only a link** ("See calls and notes on the lead"). BHK, budget and service needed should show on the deal itself.
8. **Firm details: leaving the page with unsaved edits gives no warning**; everything typed is lost silently.
9. **Tasks page on phone:** the add-task form takes the top half of the screen before you see any task; the filter chips run off the right edge ("Do…") with no hint to scroll.
10. Foreign number shows unformatted ("+14155550100") while Indian numbers are spaced.
11. Pipeline on desktop at 1440 px: seven narrow columns, card IDs wrap ("D-" / "0001") and "No value yet" wraps. A booked deal with no value (D-0001, old data) is still allowed to exist.
12. Menu groups "Tasks" alone under "Projects and site", which reads oddly now that Projects is hidden.
13. Not re-tested this round: workspace PATCH blanking unsent fields (API-level).

### Design
- **App: about 7/10** (was 6.5). Phone layouts are now properly mobile: actions first, bottom tab bar, readable cards. Desktop Home has an uneven grid with empty holes (Follow-ups today card sits alone, right column blank under Overdue). Firm name truncates in the sidebar ("TEST DATA - Reviewer Inte…").
- **Login: about 6/10** (was 4). Split layout with a blue brand panel and three benefits on desktop, compact header on phone. Still plain: a flat blue block with no product image, and the "Forgot password" text is a dead end.

---

## Round 6: live app after round 5 fixes (2026-12-19, about 21:47–22:00 IST)

### Fixed since round 5 (checked)
- **Deal value below the advance is now refused** by the server ("The deal value cannot be less than the booking advance (₹50,000).").
- **Booking advance can now be corrected** from Edit on the deal.
- **Delete deal moved into the Edit form**, away from Call and WhatsApp. Stage and Owner fields are now aligned.
- **Room form: Length, Width and Height now line up.**
- **Unsaved Firm details now get a "Leave without saving?" prompt** with Keep editing / Leave and discard. Discard really discarded (checked via API).
- Server rejects blank task titles and blank lead names with plain messages.
- Password reset: as expected, the login page still says to ask the owner, because reset is switched off until the email key is added. **That key is a launch blocker**: a solo designer has no other way back in.

### Still open
1. **Older records are still offset by 5.5 hours** (not corrected in the data). Leads made today still say "Added 20 Dec", deal activity says "Tomorrow, 2:41 am" above entries from "Today, 9:36 pm", and completed visit SV-0001 still shows "Tomorrow, 11:00 am". Only test data is affected today, but the one-time correction is needed before anyone real signs up.
2. **Completed visit SV-0001 still appears under Upcoming, and Past is empty.** A completed visit should go to Past whatever its date; it shouldn't depend on the clock.
3. **The deal "value below advance" error appears at the top of the page, off-screen.** On a phone you tap Save at the bottom and nothing seems to happen; the red banner is about 340 px above, out of view. Show the error under the Deal value field (or scroll to it).
4. Foreign numbers still show unformatted ("+14155550100").
5. Deal page "Client requirement" is still only a link to the lead.

### New
6. **Long task titles fail with a vague error.** A 250-character task (the kind people paste from WhatsApp) shows only "Some fields are not valid." with no field marked and no limit shown. The server limit is 200 characters, and its own message is raw developer text ("Too big: expected string to have <=200 characters"). Either allow longer titles or cap the box at 200 with a counter, and add a Notes field for detail.
7. The "Leave without saving?" box on phone sits at the very top over the logo area with little dimming behind it; it looks detached. Centre it, or use a bottom sheet on phone.

### Design
No major visual changes this round. App stays about 7/10, login about 6/10.

---

## Round 7 preview critique: revised homepage + 80-second tour (2026-12-19, from preview files, not live)

Files: archcrm-home-desktop-20261219T163420-454f.png, archcrm-home-phone-20261219T163420-475c.png, archcrm-tour-20261219T163420-0579.mp4 (1:20, 1920x1080).

### Homepage: about 7.5/10 (was 7)
Fixed since round 4: the hero app menu shows only what's built; the Booked column is a subtle green line; pipeline totals no longer wrap; phone mockups no longer cover the desktop screenshots; the pricing cards list what's in each plan and Studio is labelled "Recommended for studios with a team"; there's a new FAQ on why it costs more than general CRMs; "Also in ArchCRM" is compact on phone; the footer line now matches the content width.

Still wrong:
1. **No proof and no human contact.** There are still no customer quotes or logos, no studio count, no founder, and no WhatsApp or phone number. For an Indian studio owner paying ₹1,499 a user, this is the biggest gap left on the page.
2. **The video thumbnail's play button and "Watch the 80-second tour" label sit on top of the "Works on your phone" text** and cut it off ("Add Arch… app store"). On phone the thumbnail is tiny and cramped. Move the play button onto the phone image or the centre of an empty area. There's also a roughly 200 px empty gap under the video on desktop.
3. **The Follow-ups screenshot is mostly an empty form**: "Choose", an empty notes box, "dd/mm/yyyy, --:-- --" and a greyed-out Save. It's the least convincing image on the page. Show a filled-in call log ("Connected", note, next follow-up set) instead.
4. **The Leads screenshot has odd midnight follow-ups** ("Tomorrow, 12:30 am", "Tomorrow, 12:05 am"). Nobody schedules client calls after midnight, so it looks like the old time bug. The right edge is also cut ("Adde…", "19 De").
5. **The phone hero shows an empty card** ("No site visits today or tomorrow"). Use demo data with a visit in it.
6. The site visit screenshot text is too small to read at normal size. A cropped close-up of the rooms list with sq ft totals would sell the feature better.

### Tour video: about 7/10 (was 5)
Fixed: no black flash and no blank first frame; the dead air is gone (silence only at the very start, 2.5 s, and the end card, 3.3 s); it's now 80 seconds; the call-log part is zoomed in and readable; the phone section fills the frame with a proper phone and a readable caption; the sidebar and data stay the same throughout.

Still wrong:
1. **The call log demo skips the key step.** The note is typed while "How did the call go?" still says "Choose", Save is greyed out and Next follow-up is empty. Then the saved entry appears saying "Connected". The pitch is "next follow-up set from the call itself", but the video never shows a follow-up being set. Show the outcome being picked and a follow-up date being chosen.
2. **Same midnight follow-ups in the Leads table** (12:30 am, 12:05 am). Fix the demo data.
3. **The Tasks clip is cut off on the right** ("Add tas…", "Und…", "Arjun Kap…"), and so is the Leads table ("19 De…"). Record at a width where the whole page fits.
4. The desktop Home, Leads and Pipeline clips are still full-width with small text; only the call log is zoomed. A quick zoom on the Overdue card and the drag in the pipeline would help on phones.
5. The end card says "Start your free trial / 14 days free · No card needed" but no longer gives the web address. Add it back (with the final domain).
6. I couldn't transcribe the narration here, so the script and voice still need a listen.

---

## Round 8: Quotations and BOQ with GST (2026-12-19, about 22:15–22:35 IST)

Judged as a Pune interior studio quoting a 2BHK kitchen job. I built Q-0001 from deal D-0001 (TEST Priya Deshmukh): Kitchen with a modular kitchen line (10.5 rft × ₹18,500, 5% discount, HSN 9954, 18%) and a granite line (22 sq ft × ₹450, 5% GST), plus an "Other items" design fee (₹50,000, 18%). I sent it, made v2, switched v2 to Karnataka, then sent and accepted v2.

### What works (checked)
- **The maths is right.** Subtotal ₹2,54,150, discount ₹9,712.50, taxable ₹2,44,437.50, tax ₹42,711.75 split ₹21,355.88 + ₹21,355.87, round off −₹0.25, total ₹2,87,149. Indian digit grouping everywhere; "18,500" with a comma is accepted.
- **Place of supply drives the tax split**: Maharashtra gives CGST + SGST, Karnataka gives IGST.
- **Client GSTIN is validated** and the page scrolls to the error.
- **Versions are locked properly**: a sent version can't be edited, "Make new version" creates Q-0001 v2 with everything copied, and v1 is listed as "Older version".
- **"Mark as sent" saves unsaved edits first** (my address change was kept).
- **The PDF is clean and professional**: firm GSTIN/PAN, Q-number, dates, place of supply, a room heading, an HSN column, amount in words in Indian style ("Two Lakh Eighty Seven Thousand…"), payment terms, terms and an authorised signatory line. Sensible default payment terms (50/40/10) and terms.
- The deal page now shows the client requirement (carpet area, area, notes). Fixed from round 6.
- Round 6 re-check: the completed visit now sits under Past and Upcoming shows only the scheduled one. **Older records are still 5.5 hours off** (leads made today still say added 20 Dec).

### Problems, most serious first
1. **The GST rate list is out of date.** The dropdown offers 0, 5, 12, 18 and 28%. Since GST 2.0 (22 Sep 2025) the main slabs are 5% and 18%, with 40% for luxury and sin goods; 12% and 28% were removed for almost everything. A firm picking 12% or 28% gets a legally wrong quote. Use 0/5/18/40 (keep 3% and 0.25% only if you want jewellery and stones), and default by HSN where you can. Sources: [PIB note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202594628401.pdf), [Tally](https://tallysolutions.com/gst/new-gst-rate-structure/), [ClearTax](https://cleartax.in/s/gst-rates).
2. **Items with no room name are printed under the previous room.** My "Other items" design fee appears on the PDF under **Kitchen**, as item 3. A client would think the design fee is part of the kitchen. Name the section "Other items" by default, and never merge sections.
3. **"Mark as sent" and "Client accepted" sit in the same spot.** I tapped twice in the same place and the quote went Draft → Sent → **Accepted** with no confirmation. Accepting is a big step (it's the client's yes). Ask "Mark as accepted by the client?" and don't put it under the Send button.
4. **Accepting a quote doesn't update the deal.** D-0001 still has no value after v2 was accepted at ₹2,87,149. The deal value (and ideally the stage) should follow the accepted quote, or at least offer to.
5. **The GST total isn't split by rate.** With 18% and 5% items, the summary shows only "CGST ₹21,355.88, SGST ₹21,355.87". Indian quotes and invoices show CGST 9% / SGST 9% on X and CGST 2.5% / SGST 2.5% on Y (and the tax invoice later must). Add a rate-wise tax table.
6. **No room subtotals.** Clients compare rooms ("how much is the kitchen?"). Each room needs a subtotal line, and a room summary at the top is common on Indian BOQs.
7. **Default unit is sq ft for everything, including a design fee** ("1 sq ft × ₹50,000" printed on the PDF). The unit list also lacks common BOQ units: running metre, pair (handles), point (electrical points), lot, day/visit. Default "Other items" to lump sum.
8. **"Rooms from site visits" isn't what it says.** It lists 13 generic rooms (Dining, Pooja room, Bedroom 3…), not just the three measured rooms. Adding Kitchen brings no measurements or areas, even though the visit recorded W 8′ × H 10′. Show the measured rooms first with their sq ft, and carry the area into qty when the unit is sq ft.
9. **No way to actually send it.** "Mark as sent" only changes a status. Studios send quotes on WhatsApp; there's no "Share on WhatsApp" or email with the PDF link.
10. **The client address isn't taken from the site visit.** It prefilled "Baner, Pune" from the lead; the visit has "Flat 702, TEST Towers, Baner Road, Pune 411045". The client's phone isn't on the PDF either.
11. **Title defaults to the client's name**, so the PDF says "Subject: TEST Priya Deshmukh" and the list shows the name twice. Default to something like "Modular kitchen and wardrobes, Baner".
12. **No item library.** Every line is typed from scratch: specs, rates and HSN codes. Studios reuse the same 50–100 items (carcass, shutters, hardware, false ceiling, paint). A saved-items list with rate and HSN is expected, plus brand/finish fields and an optional image per line.
13. **Entering a long BOQ on desktop is slow.** Each line is a tall card with seven boxes; a 60-line BOQ would be several screens of scrolling. Desktop needs a compact table-style editor; keep the cards for phone.
14. **The PDF has no client acceptance block** (only "Authorised signatory"), no page numbers, and no bank/UPI details (because Firm details are empty; it should nudge you to fill them before sending). "Round off ₹-0.25" should read "− ₹0.25", matching the discount line.
15. Smaller things:
    - The back link on a quotation says "Pipeline" but goes to the deal.
    - The Client GSTIN box is taller than the boxes next to it on desktop.
    - "Make new version" is still offered on an accepted quote, with no warning that the client already accepted.
    - A ₹0 draft can be marked as sent.

### Design
- **Quotations UI: about 6.5/10.** Clean and consistent with the app, but it works like a form, not a BOQ tool: too much vertical space per line, and no subtotals or room summary.
- **PDF: about 7/10.** Tidy and businesslike, and on par with the Tally/Zoho quotes Indian clients see. It needs a logo slot, the rate-wise GST table, room subtotals and an acceptance block to look like a design studio's quote rather than a generic invoice.

---

## Round 9: Quotation fixes + new Calendar (2026-12-19, about 22:35–22:50 IST)

### Quotations: round 8 fixes (checked)
- **GST list is now 0 / 5 / 18 / 40%.** Fixed.
- **Sections no longer merge**: "Other items" prints as its own section with its own total.
- **Room totals** on screen and on the PDF, plus a **Summary by room** table at the top of the PDF.
- **GST by rate table** on the PDF (5% on ₹9,900 → ₹495; 18% on ₹2,34,537.50 → ₹42,216.75) and in the on-screen totals.
- **Mark as sent asks first**, and Client accepted/rejected now sit in a separate "Waiting for the client" box. Accepting asks "Mark as accepted by the client?" with a ticked **"Set the deal value to ₹2,87,149"**. I checked: the deal value updated.
- **Share on WhatsApp** and **Copy client link** added. **Client phone** field added.
- **"Rooms measured on site"** now lists only measured rooms with their area (Living room · 186 sq ft); adding one fills qty 186 sq ft.
- **Item library**: "Save to library" on each line and "Add from item library" next to Add item.
- More units: r mt, pair, point, lot.
- **Client acceptance block** ("Accepted by the client / Client's signature and date") on the PDF; round-off now reads "− ₹0.25".
- Back link says "Deal". Making a new version from an accepted quote warns first.
- Banner nudges you to fill firm details before sending.

### Quotations: still wrong
1. **Two versions can be "Accepted" at once.** v2 was accepted; I made v3, sent it and accepted it. The list now shows Q-0001 v2 Accepted *and* v3 Accepted. Accepting a new version should mark the earlier one as superseded, otherwise nobody knows which price the client agreed to.
2. **The deal value is set to the GST-inclusive total** (₹2,87,149, not the ₹2,44,437.50 taxable value). Many studios track deal value before tax, and pipeline totals will mix both. Say "incl. GST" in the dialog, or let the firm choose once in settings.
3. The firm-details banner says "GSTIN **or** bank details are missing" when only the bank details are missing. Name what's actually missing.
4. Old line items keep "sq ft" for the design fee (carried from v1). New "Other items" should default to lump sum; check it does.
5. No warning when place of supply (Karnataka) doesn't match the client's address (Pune 411045) or the client GSTIN's state code.

### Calendar (new)
What works:
- Month, Week and Agenda views; colour dots and filters for Meetings, Site visits, Tasks and Follow-ups; "My calendar" switcher; a day panel under the month grid on phone.
- **Double-booking warning works live**: opening a meeting at 11:00 on 20 Dec immediately shows "Already booked at this time: Test Reviewer: Site visit: TEST Priya Deshmukh, 11:00 am – 12:00 pm".
- Delete asks for confirmation. Done tasks and visits show struck through.

Problems:
1. **A meeting can end before it starts, and it silently becomes a 23-hour meeting.** I set 11:00 am to 10:00 am; it saved with no warning, and the API stored it ending at 10:00 am the *next day*. It shows as "11:00 am – 10:00 am" on both 20 and 21 Dec. Refuse end-before-start (or show "ends next day" clearly).
2. **The new-meeting form defaults to a booked slot.** It opened at 11:00–12:00, right on top of the existing site visit. Default to the next free half hour.
3. **Week view isn't a time grid.** Each day is a list of cards, so you can't see free gaps or overlaps at a glance, which is the main reason to open a week view when booking a client meeting. Use an hour grid on desktop (keep lists on phone).
4. **Meetings can't be linked to a lead, deal or client from the form.** The data has a lead/deal link, but the dialog only has Title, Type, All day, Date, Start/End, Location, Organiser, Invite from your team and Notes. A client meeting should pick the client so it shows on their page.
5. **No reminders, no recurring meetings, no client invite.** There's no "remind me 30 min before", no weekly site review, and no way to send the client a WhatsApp/calendar invite. There's also no Google Calendar sync or .ics feed; most designers live in Google Calendar on their phones.
6. The meeting dialog on phone is long, and the warning box pushes Location and Invite out of view; fine, but the Save button stays enabled with a clash, with no "Save anyway" step.
7. Old offset data shows here too: the done Mehta task sits on 18 Dec 11:00 am, and both Priya visits on Sunday 20 Dec.

### Design
- **Calendar: about 6.5/10.** Clean month grid on phone with a readable day panel. The week view as columns of cards looks like a kanban board, not a calendar, and doesn't compare with Google Calendar or Zoho's.
- **Quotation PDF: about 8/10** (was 7). The room summary, GST-by-rate table and acceptance block make it look like a real studio quote.
- **Quotation editor: about 7/10** (was 6.5). Room totals and the item library help; long BOQs are still a lot of scrolling.

---

## Round 10: Quotation supersede + Calendar fixes (2026-12-19, about 22:50–23:00 IST)

### Quotations (checked)
- **Supersede works.** I made v4 from v3, sent and accepted it. v1, v2 and v3 now all read "Older version"; only v4 is Accepted (the old double-accepted v2 was cleaned up too).
- **GST basis is clear**: the accept dialog says "Set the deal value to ₹2,44,438.00 (before GST)", and the deal updated to ₹2,44,438. Small point: the taxable value is ₹2,44,437.50, so it's being rounded to the rupee; fine, but say "rounded".
- The firm-details banner now names only what's missing ("bank or UPI details").
- Small: superseded versions just say "Older version"; "Replaced by v4" would tell the team why.

### Calendar (checked)
- **End before start is refused** ("End time must be after the start time."; Save disabled).
- **"Repeat until" before the first date is refused** with a clear message.
- **New meeting defaults to a free slot** (9:00–10:00, not the booked 11:00).
- **Client (lead) picker** with name and phone search; the meeting shows on the lead's page under **Upcoming** with every repeat (20 Dec, 27 Dec, 3 Jan, 10 Jan).
- **Reminder** (default 30 minutes before) and **Repeat** (daily, weekly, monthly, with an end date).
- **Desktop week view is now a real hour grid**; the phone week view stays a list (right call).
- **Invite client on WhatsApp** button on the meeting.

### Still wrong
1. **Editing or deleting one repeat changes the whole series, with no "only this one" option.** Opening the 27 Dec repeat shows the series start date (20/12) and the note "Changes apply to every meeting in the series". Deleting it deleted all four. Clients often move just one weekly review; offer "This meeting / All meetings".
2. **On phone the meeting dialog's Delete button sits outside the dialog.** With "Invite client on WhatsApp" added to the footer, Delete is pushed past the left edge (half visible behind the dialog), and its "Delete this meeting?" confirm also lands off-screen. Move Delete and WhatsApp into the body, or stack the footer on phone.
3. **Meeting cards don't show the client.** In week, agenda and the day panel the card shows only the title and "Client meeting"; it should show "with Ravi Kumar". No repeat icon either.
4. **Desktop week grid:** overlapping events become unreadable slivers ("Measure… and"); the 18 Dec task shows just "11:00 am" with no title; there's no current-time line; evening items (9 pm, 10 pm tasks) need scrolling with no hint they exist.
5. **Agenda ignores the chosen day**: opening agenda for 27 Dec still starts at today (19 Dec).
6. Reminder label is cut off on phone ("30 minutes be…").
7. **I couldn't check that reminders actually notify anyone** (no push permission prompt appeared, and there's no notifications setting I could find). If they only exist as data, say so in the UI; otherwise ask for notification permission when the first reminder is set.
8. Still no Google Calendar sync or .ics feed.

### Design
- **Calendar: about 7/10** (was 6.5). The desktop hour grid makes it a proper calendar. Phone month view and day panel are clean. The footer overflow on phone is a visible bug.
- Quotations unchanged: editor about 7/10, PDF about 8/10.

---

## Round 11: Documents module + Calendar re-check (19 Dec 2026, ~23:00 IST)

Tested as a Pune studio sharing a kitchen layout with a client, on phone (500px) and desktop (1440px).

**Scores:** Documents 7/10 for function, 7.5/10 for look. Calendar now 8/10 (up from 7). Client approval page 6/10 for look.

### What works
- Upload, auto title, type list, image preview, PDF preview on desktop (browser viewer), revision list with "what changed" notes, R0 to R1 numbering.
- Wrong file type (.exe) is refused with a clear message.
- Client link stays the same across revisions and shows the newest one. Approve asks for a name, then hides the buttons and shows "Approved by TEST Priya" on reload. App shows a green "Approved by the client" banner.
- Documents appear on both the lead page and the deal page.
- Desktop document page is clean and well laid out.

### Must fix (P1)
1. **The client can approve a draft the designer never sent.** After uploading R1 the status went back to Draft, but the old client link already showed R1 with Approve and Ask for changes. I approved it. The client can sign off on work in progress.
2. **Status says "Waiting for client" before anything is sent.** Pressing "Send to client for approval" sets the status at once and opens WhatsApp. If the user closes WhatsApp without sending, the app still says it was sent.
3. **The approval doesn't record which revision was approved.** The API stores only status, name and time. The banner says "Approved by the client", not "R1 approved". For a drawing sign-off that's the one fact that matters in a dispute.
4. **The client's change request is lost.** After R1 was uploaded, the "Client asked for changes" note disappeared. After approval, the API's response note is empty. No history of who asked for what, on which revision.
5. **Nobody is told when the client responds.** No task, no alert on Home, no entry in the lead or deal activity (quotations do log sent/accepted; documents log nothing). A designer finds out only by opening the document.
6. **After "Ask for changes", the client still sees Approve and Ask for changes.** They can approve seconds after asking for changes.
7. **Anyone with the link can approve under any name.** No phone OTP or check against the client's number. Acceptable for v1 only if the record shows this clearly; for agreements and quotations it isn't enough.

### Should fix (P2)
8. A document uploaded without a client can never be linked later. "Edit details" has only Title, Type and Notes.
9. Client field takes a lead only. No way to link a deal, project or site visit, though the document shows on the deal page through the lead.
10. Oversized files (101 MB) upload for a long time before being refused; there's no size check before upload. On mobile data this wastes money. The old "file type not supported" error also stayed on screen while the new file uploaded.
11. Type defaults to "Drawing" even for a PDF called "agreement". No guess from the file name.
12. Pressing Escape on the Type dropdown closes the whole upload dialog and loses the chosen file.
13. Viewing an older revision (R0) still shows "R1 · Approved" in the header with no "You are viewing an old revision" note. No side-by-side compare.
14. "Send to client for approval" with no client opens WhatsApp in the same tab, so a PWA user leaves the app.
15. Delete confirm is the same button with its label changed to a question; there's no Cancel.
16. Only one file per upload; no camera capture for site photos; no file-type filter on the picker.
17. Documents list has type and status filters but no search.
18. Phone preview of PDFs is "Tap Open to view the PDF on your phone". Fine, but a first-page thumbnail would help.

### Client page look (6/10)
Plain white page with "Shared by TEST DATA - Reviewer Interiors" in small text. No firm logo, colours, phone number or address. The designer's "what changed" note isn't shown to the client. Compared with a Houzz Pro or Programa client portal it feels like a raw file link, not a studio's branded sign-off page.

### Calendar re-check (round 10 items)
- Fixed: repeats now offer "This meeting / This and following / All meetings in the series". Deleting only the 28 Dec repeat worked and left the others.
- Fixed: the phone delete dialog is fully on screen.
- Fixed: meeting cards show the client's name ("TEST R11 weekly review · TEST Priya Deshmukh").
- New: an "Allow notifications" banner for meeting reminders. I didn't grant the permission, so delivery is still unverified.
- Still open: in the desktop week grid two events at the same time become one readable card and one unreadable sliver. Task chips show only a time ("11:00 am", "9:00 pm") with no title. No current-time line seen.
- Still open: the reminder field still reads "30 minutes be…" on phone.
- Still open: a new meeting defaults to 11:00 am today even at 11 pm, so it starts in the past.
- Still open: no Google Calendar sync or .ics feed.
- Still open from earlier rounds: old activity rows still show "Tomorrow, 2:42 am" and leads "Added 20 Dec" (5.5-hour offset).

Test data left: document "TEST-kitchen-layout-R1" (R0, R1, approved), weekly meeting "TEST R11 weekly review" (21 Dec, 4 and 11 Jan). TEST-agreement was deleted.

---

## Round 12: revised homepage previews and tour video (19 Dec 2026)

Files: archcrm-home-desktop / archcrm-home-phone / archcrm-tour (80 s, 1600x900, narrated) from 17:33 UTC.

**Scores:** homepage desktop 7.5/10 (no change), homepage phone 7.5/10 (up from 7), tour video 7/10 (no change).

### Better than round 7
- Phone page now shows real app screens inside phone frames (home, leads, call log, site visit). It finally looks like a phone product on a phone.
- The video now has a branded title card and an end card ("Start your free trial · archcrm.valy.in · 14 days free, no card needed").
- The "80 seconds" section has a proper poster with a play button and label.
- The hero, three-step strip and feature blocks are calm, professional and consistent. Nothing reads as an AI template.

### Must fix (P1)
1. **The page is behind the product.** "Coming next" still lists "Quotations and BOQ with GST", and the Studio plan says "Quotations when they launch", but Quotations is live. Calendar and Documents aren't mentioned anywhere. A visitor who signs up finds more than the page sells, and a visitor who doesn't never learns about the best parts.
2. **The strongest differentiator is missing:** "Send a drawing or quote on WhatsApp, the client approves from their phone" should be a main section with a screenshot of the client approval page. No general CRM does that for Indian studios.
3. **The video tour is also out of date.** It still covers only home, leads, calls, pipeline, site visits, tasks and phone. No quotation, no PDF, no calendar, no document approval.
4. **No proof anywhere.** No customer names, studio logos, testimonial, numbers or founder face. Programa, Houzz Pro and Pipedrive all lead with social proof. At ₹1,499 per user this is the biggest trust gap left.

### Should fix (P2)
5. The video has no burned-in captions. Most people on phones watch muted, so they see silent screen recordings.
6. The desktop leads screenshot is cropped at the right edge (the "Add lead" button and the last column are cut off). It looks unfinished.
7. On phone, the "Also in ArchCRM" cards show only a title and "See how it works", with no description. They read as empty boxes.
8. On phone, the hero phone mockup is cut mid-card at the bottom edge of its section.
9. A large empty gap sits below the video poster on desktop before pricing.
10. The three stock photos (woman on phone, tape measure, laminate samples) are fine but generic. One real Indian site photo or studio photo would do more.
11. Still no "Compare with Excel/WhatsApp" or "Why not Zoho/LeadSquared" block, though the FAQ asks "Why is ArchCRM priced above general CRMs?".

### Verdict
The page looks professional now, and design is no longer the problem. The content is. It sells a lead tracker while the product has grown into leads, quotations, calendar and client-approved documents. Update the copy, add one "client approves on WhatsApp" section, re-cut the video to include quotations and approvals with captions, and add any form of real proof. That would take it to 8.5 or higher.

---

## Round 13: Documents approval fixes + Calendar grid (19 Dec 2026, ~23:30 IST)

Fresh test document "TEST-wardrobe-elevation" for TEST Priya: R0 sent → client asked for changes → R1 sent → client approved → R2 uploaded as draft.

**Scores:** Documents 7.5/10 (up from 7), Calendar 8/10 (no change). Public site: the new version was not live at 23:30 IST (still says "Coming next: Quotations"), so it isn't reviewed yet.

### Fixed and verified
- Draft revisions stay hidden: "R2 is a draft: the client still sees R1." The client link for a never-sent document says the link isn't valid.
- "Did you send the link to the client?" confirmation after WhatsApp opens. Status changes only on "Yes, mark as sent".
- Answers are stored per revision ("Client answers: R1 · Approved / R0 · Changes requested") with "Checked with the last 4 digits of their mobile number".
- Wrong last 4 digits are refused with a clear message.
- A task is created for each client answer, and activity entries appear on the lead (sent, asked for changes, approved).
- The client page shows the firm name, city and "What changed in this revision". After answering, the buttons are gone.
- Calendar week grid: two events at the same time now split the column evenly with titles. Task chips now show titles.

### Must fix (P1)
1. **The client can see the old drawing labelled as the new one.** The preview, Open and Download use one URL for every revision, cached for 5 minutes (`Cache-Control: private, max-age=300`). After R1 was sent, the client page header said "R1 · …R1.png" and showed R1's notes, but the preview image was still R0. The client approved R1 while looking at R0. Use a URL per revision, or send no-cache.
2. **Uploading a draft over an approved revision tells the client they asked for changes.** After R1 was approved and R2 uploaded as a draft, the client page says "TEST Priya asked for changes on R1". They approved it. The same happened on the older kitchen document. The document's status also flips to "Draft" on the list, lead and deal pages, which hides that R1 is approved.
3. **No limit on wrong digit attempts.** I tried 7 wrong codes in a row and then the right one; there was no lockout or delay. Four digits is only 10,000 combinations, and the last 4 digits of a client's number are often visible to anyone in a WhatsApp group. Add an attempt limit and log failed attempts on the document.

### Should fix (P2)
4. The "Client asked for changes" task stays open after the new revision is sent and approved. Auto-close it, or at least link it to the document.
5. Auto-created tasks are due "now", so they instantly appear as overdue-style chips at 11:26 pm and 11:27 pm in the calendar.
6. Document activity appears on the lead only, not on the deal page, though quotation activity does appear on the deal page.
7. On the lead page the new document entries sit below old rows marked "Tomorrow, 2:42 am" (the 5.5-hour offset bug). The newest activity is now buried. This old bug has become visible to users.
8. After a revision is marked as sent, the "Send to client for approval" button disappears. There's no quick "Remind on WhatsApp" for a client who hasn't answered.
9. The type guess picked "3D view" for "wardrobe-elevation". An elevation is a drawing.
10. The never-sent link says "This link is not valid any more". "This document hasn't been shared yet" would be accurate.
11. Client page branding is better but still no logo, phone number or "Call the designer" button.
12. Lead page "Upcoming" lists every repeat of a weekly meeting (7+ identical rows). Show the next one with "repeats weekly".

### Calendar re-check
- Fixed: overlapping events split evenly; task chips have titles.
- Still open: the grid ends around 10 pm, and items after that (10:00, 11:26, 11:27 pm) are squeezed into unreadable slivers at the bottom edge. Still no current-time line.
- Still open: the reminder label is cut off on phone, and new meetings default to a past time late in the day.

Test data added: document "TEST-wardrobe-elevation" (R0 to R2), tasks "Client asked for changes…" and "Client approved…".

---

## Round 13b: live public site (19 Dec 2026, ~23:35 IST)

Checked live at archcrm.valy.in after clearing the service worker and caches (I can't open a new browser profile; I bypassed caching instead). Desktop at 1440px, phone at 390px.

**Score: 7.5/10.** The live page matches the round 12 preview, so the design notes from round 12 still apply. The copy update for Quotations, Calendar and Documents is still in progress, so I haven't scored the content gap again.

### Works
- All nav, footer and plan links resolve. Unknown paths show a proper "Page not found" page.
- The tour video plays inline with controls, and **English captions are on by default** (19 cues). That fixes my round 12 point.
- Phone: no sideways scroll, the menu opens and closes cleanly, and the CTA is full width.
- Demo form validates all four required fields with clear messages ("Enter a valid mobile number.").
- Images are WebP and light (hero 67 KB).

### Must fix (P1)
1. **No way to reach the company except a form.** The Contact and About pages have no phone number, WhatsApp number, email or address. Indian studio owners expect to call or WhatsApp before booking a demo. Add a WhatsApp click-to-chat number, a support email and the registered business name and city.
2. **The page sells less than the product.** "Coming next: Quotations and BOQ with GST" and "Quotations when they launch" are still live, and nothing mentions Calendar or Document approvals. (The coordinator says this copy is in progress.)
3. **The hero screenshot shows an old app.** The sidebar has only Home, Leads, Pipeline, Site visits and Tasks. The real app also has Contacts, Quotations, Calendar and Documents. Re-shoot every product screenshot after the copy update.

### Should fix (P2)
4. **Every page has the title "ArchCRM".** There's no og:title, og:image or canonical tag, and only a generic meta description. When someone shares the link on WhatsApp the preview is bare. Give each page its own title and description, and add a share image.
5. The marketing pages load the full app bundle (about 1.46 MB of JS before compression) plus the design-system packages. On a mid-range Android phone on 4G that's slow for a first visit. Split the public site from the app.
6. No people behind the product: About has values but no founders, team photo or company details. Pair it with any real customer proof (still missing, see round 12).
7. Logged-in visitors see "Open ArchCRM" in place of "Start free trial". That's correct, but the hero CTA still says "Start free trial" to a logged-in user.

### Round 12 items still open
Proof and testimonials, the cropped leads screenshot on desktop, phone "Also in ArchCRM" cards without descriptions, the empty gap under the video, and generic stock photos.

---

## Round 14: Documents fixes + Calendar grid (19 Dec 2026, ~23:45 IST)

**Scores:** Documents 8.5/10 (up from 7.5), Calendar 8.5/10 (up from 8).

### Fixed and verified
- **Per-revision file links** (`…/file/1`, `…/file/2`). After R2 was sent, the client page showed the R2 image at once, with no stale R1 image.
- **Answers survive a new draft.** With R2 as a draft, the client page says "R1 approved by TEST Priya". The app header shows "R2 draft · R1 · Approved".
- **Lockout works.** After 4 wrong codes the 5th attempt says "Too many wrong tries. This link is locked for 30 minutes. Contact the designer if you need help." The correct code is refused while locked.
- **Change-request task closes** when the next revision is marked as sent (kitchen R1 request → R2 sent → task moved to Done). New tasks are due in 24 hours, not "now".
- New "Remind on WhatsApp" button while waiting for the client.
- Calendar week grid runs to midnight, with a red current-time line. Late tasks (10 pm, 11:38 pm) are readable.

### Should fix (P2)
1. **A newer draft can't be sent while the client is still deciding on the older revision.** On the kitchen document (R1 waiting, R2 draft) the only option was "Remind on WhatsApp" for R1, with no way to send R2. Real studios often replace a pending drawing before the client answers. Offer "Send R2 instead".
2. **The designer can't see a lockout.** Nothing on the document page shows failed attempts or that the link is locked, and there's no "Unlock" button. Anyone who has the link (a forwarded WhatsApp message) can lock the real client out for 30 minutes, and the designer won't know why the client can't approve.
3. **Approvals given before this build were lost.** The older kitchen document's R1 was approved in round 11, but it now shows "R1 · Waiting for client" and the client could approve it again. That's harmless on test data. If any real firm used Documents before this build, check the migration.
4. The "Client approved…" task stays open forever. An approval is good news, not a to-do; make it a notification or close it automatically.
5. Two tasks 1 minute apart (11:26 and 11:27 pm) still collapse into slivers labelled "C" in the week grid.
6. Done tasks still appear on the calendar (the closed 11:38 pm change-request task shows on Sunday).
7. The "R2 is a draft: the client still sees R1" sentence is gone. The header "R2 draft · R1 · Approved" says the same thing but is easier to miss.

Still open from earlier rounds: the reminder label is cut off on phone, new meetings default to a past time, old activity rows are 5.5 hours off (which buries new entries on the lead page), the type guess is wrong ("elevation" → 3D view), and the public site has no contact details.

---

## Copy audit: AI-sounding writing on the public site (19 Dec 2026, live site)

### Why earlier rounds missed this
I judged the copy for plain language, accuracy and whether it matched the product. I didn't check for the patterns that make text read as machine-written. In round 12 I even wrote "Nothing reads as an AI template". That was wrong. The copy avoids the obvious words (delve, seamless, elevate), so it passed a word check, but its structure is AI throughout. Every round now includes a line-by-line copy check.

### Verdict: 3/10 for voice
Each sentence is grammatical and accurate, but the page as a whole is a template: the same shape, rhythm and safe claims in every block, with no person, number, customer or opinion behind any of it.

### The patterns, with the lines

**1. One template, repeated in every section.** Eyebrow label, a headline built on a contrast, one even paragraph, then exactly three check-mark bullets. This happens for Leads, Follow-ups, Site visits, Pipeline, Tasks and Team, on both Home and Features. Real feature lists aren't all three items long.

**2. "Not X" contrasts** (Wikipedia's "negative parallelism"):
- "All your enquiries in one list, not in ten WhatsApp chats"
- "Words like BHK, carpet area… are part of the product, not custom fields you set up yourself."
- "Add it to your home screen. No app store needed."

**3. The "from X to Y" frame, used over and over:**
- "Every enquiry followed up, from first call to booking"
- "From the first call to the day you hand over the keys"
- "See every deal from site visit to booking"
- "Track every enquiry from the first call to the booking advance."

**4. Stock SaaS phrases and clichés:**
- "Everything your studio needs to win and run projects"
- "Nothing falls through the cracks"
- "Your team, your rules"
- "Anyone in the team can pick up where the last person left off."
- "Made for the way design firms in India work"
- "Talk to us about your studio"
- "We are happy to show ArchCRM with your own projects and answer every question."

**5. A mission statement and a values grid with nothing behind them** (About):
- "We build software for the people who design India's homes"
- "Interior designers and architects win work on trust and follow-up."
- "What we believe": four tidy virtues ("Built for one industry / Phone first / Honest about what is ready / Your data stays yours"). No names, no story, no reason to believe any of it.
- "Honest about what is ready. We describe only what works today." This is false right now: Quotations, Projects and daily reports are live but listed as "not available yet".

**6. Invented social proof and unsourced claims:**
- "Questions studios ask" (no studio asked these; there are no customers yet)
- "We build in the order our studios ask."
- "General CRMs need weeks of setup to fit a design firm." (no source)
- "Recommended for studios with a team"

**7. A tidy persona ladder on pricing:**
- "For independent designers getting organised." / "For studios running several projects at once." / "For multi-city firms with larger teams."

**8. Tacked-on benefit clauses:**
- "…so your designer walks into the first meeting prepared."
- "…so the same client is never added twice."

**9. Keyword repetition instead of detail.** "BHK, carpet area" appears on almost every block. The lead-source list "Instagram, Facebook, Google Ads, JustDial, IndiaMART, 99acres, referrals and walk-ins" is repeated nearly word for word. "Each person sees only what their role allows" appears on three pages. Indian terms are scattered through the text, but there's no Indian studio in it.

**10. Even, comma-led rhythm.** Almost every sentence is the same length, built as "Noun, noun, noun and noun." There's no short punchy line, no question that a real owner would ask, and no first person anywhere except the FAQ.

**11. The FAQ "Is our data safe?" answer is the safe AI non-answer:** "Each firm's data is kept separate, every request is checked against the user's role, and you can remove a user's access at any time." It doesn't say where the data is hosted, whether there are backups, or whether you can export it. A buyer wants those three facts.

### What good looks like
- Write it in one person's voice: the founder, using "I" or "we", with a real reason for building it (one studio's story, one number).
- Replace claims with facts: "Kitchen quotes go out the same day", "2 minutes to log a site visit", "Data in India (Mumbai region), backed up daily, export to Excel any time". Only use facts that are true.
- Vary the sections. Some features need one line and some need a screenshot with a caption. Drop the three-bullet rule.
- Remove "Questions studios ask" and "our studios" until there are customers. Use "Common questions".
- Cut the About values grid, or replace it with who is building this, where, and how to reach them (phone or WhatsApp).
- Read it aloud to an interior designer in Pune. Any line they wouldn't say themselves goes.

### App copy (quick check)
Mostly plain and functional, with no strong tells. Examples that are fine: "No reports yet. The site supervisor adds one at the end of each working day." and "R2 is a draft: the client still sees R1." Lines to tighten: "Get your firm set up" and "Six roles are ready to use. Change what each one can see and do." are fine. "Drawings, 3D views, agreements and other files for each client, with revisions and client approval." is a comma-list subtitle; shorten it to "Files you share with clients, with revisions and approval." I'll keep checking app strings each round.

---

## Round 15: Projects and daily progress reports (19 Dec 2026, ~00:00 IST)

Started project P-0001 from deal D-0001 (kitchen + 2 wardrobes, Baner), added daily reports, started and finished a stage, and shared a report.

**Scores:** Projects 6.5/10 for function, 7.5/10 for look (the desktop two-column layout is clean).

### Works
- One tap on the deal creates the project, with 8 standard stages, planned dates and payment milestones calculated from the deal value.
- Daily report form: stage, work done, worker counts by trade (carpenter, electrician, mason, helper and others) with + and − buttons, materials, issues, tomorrow's plan, and several photos. Issues show in red.
- Photos are stored and need a login to view (401 without one).
- Future-dated reports are refused ("A daily report cannot be for a future date."). Changing the date creates a separate report for that day.
- Start / Mark done on stages records actual dates. The project status moves to "In progress", and the list shows "Now: …", the handover date and "Last report 19 Dec".
- Round 14 re-check: deal activity now shows document events, and a lockout is logged ("locked for 30 minutes after 5 wrong mobile-digit tries"). The lead page shows a repeating meeting once, marked "Repeats".

### Must fix (P1)
1. **The payment milestones don't add up to 100%.** The template gives 40% + 40% + 10% = 90%, and the missing 10% (booking advance?) isn't shown anywhere. When I edited a stage to 80%, the total became 130% with no warning.
2. **There's no way to record a payment.** A stage can be "Done" while its "40% payment due · ₹97,775" stays due forever. No "Received" toggle, no date or mode (UPI, NEFT, cheque), no outstanding total and no WhatsApp payment reminder. For a studio, collecting stage payments is the main reason to track stages.
3. **Milestones use the pre-GST amount.** They're based on ₹2,44,438, but the accepted quote the client pays is ₹2,87,149 with GST. The client will be asked for the wrong amounts.
4. **A backfilled report copies today's data.** Changing the date to 18 Dec created a new report that carried over today's workers, materials, issues and plan. That's false site data for a day nobody reported.

### Should fix (P2)
5. The stage template doesn't fit the scope. A modular kitchen and 2 wardrobes gets civil work, false ceiling and painting stages over 78 days. Offer templates (modular only, full home, renovation, architecture) or pick one from the quote items.
6. Progress is "13% done" after a 10-day design stage, because every stage counts the same (1 of 8). Weight stages by days or by payment.
7. The project is named after the client ("TEST Priya Deshmukh" twice on the list). There's no project name such as "Baner 3BHK – kitchen and wardrobes", so a client with two projects can't be told apart.
8. The site address is "Baner, Pune", but the site visit had the full address ("Flat 702, TEST Towers, Baner Road"). Copy it across.
9. **WhatsApp share:** no client number filled in (it's known), no photos or photo link (the client sees text only), and the grammar reads "On site: 2 Mason, 3 Helper". Hold-ups are left out, which is right for clients, but there's no "share with team" version that includes them.
10. A report can be filed against a stage that hasn't started ("Design sign-off" while it was "Not started"). Nothing warns about this, and the stage isn't started automatically.
11. "Mark done" has no confirmation and the stage dialog has no Reopen. "Delete" sits in the stage dialog next to Save.
12. Once today's report exists, the main button reads "Edit report". A supervisor who missed yesterday has to know to change the date inside the edit form. Add "Add report for another day".
13. Photo thumbnails are square crops that cut the image, with no tap-to-enlarge check done (worth testing), no captions and no "before/after".
14. The project page doesn't link to the quotation, documents, site visits or tasks. No snag list, no material or purchase tracking, and no client-facing progress page.
15. The lockout log shows "last from 10.0.1.1", an internal proxy address, not the client's IP. Read X-Forwarded-For.

### Copy notes (new screens)
- "Work on site after booking: stages, payment milestones and daily progress reports." This is a comma-list subtitle; it's fine as a label, but it's the same pattern as the site copy.
- "No reports yet. The site supervisor adds one at the end of each working day." Plain and good.
- "A daily report cannot be for a future date." Clear.

Test data: project P-0001 (Design sign-off done), reports for 18 and 19 Dec with 2 photos.

---

## Round 16: Purchase module + Projects fixes (20 Dec 2026, ~00:20 IST)

**Scores:** Purchase 7/10 (the PO PDF is 8/10), Projects 7.5/10 (up from 6.5).

### Projects fixes verified
- **The payment schedule must total 100%.** Changing one share to 30% shows "Total 120%. The payments must add up to 100%." and Save is disabled. A booking advance of 10% has been added (now 10 + 40 + 40 + 10).
- **Payments can be recorded:** against a milestone, with amount, date, mode (UPI and others) and UTR or cheque number. A partial payment shows "Due now · Received ₹20,000". There's a "Remind on WhatsApp" button for each due milestone.
- The new project form has a project name, "Type of job", and "Contract value incl. GST" with the hint "Taken from the accepted quotation".
- "Add report for another day" and "Share with team" are new. Workers read "Mason × 2, Helper × 3".
- The project page now lists documents and purchase orders.

### Must fix (P1)
1. **Overpayment is accepted and a payment can't be corrected.** I recorded ₹3,00,000 from the top "Record payment" button (not tied to a milestone). The page now shows "Received ₹3,20,000 · Balance ₹-75,562". There's no warning, the number formatting is broken (₹-75,562 should be "₹75,562 overpaid"), and the payment list has no Edit or Delete. One typo makes the project's accounts permanently wrong.
2. **The existing project's contract value is still the pre-GST amount, now labelled as including GST.** P-0001 shows "Contract value incl. GST ₹2,44,438". The accepted quote total is ₹2,87,149. All milestone amounts on this project are about 15% low. Recalculate projects created before this build, or ask the user to confirm.
3. **A PO from the Purchase page can't be linked to a project.** The form has no Project field, although the page says "Orders to vendors for each project". Material cost per project, which is the point of the module, breaks for any PO not started from the project page.

### Should fix (P2)
4. A PO is locked after "Mark as sent" and has no revise or amend option, only "Cancel order". Vendors often change rates or quantities after the first call.
5. Deliveries can't exceed the ordered quantity ("only 4 nos still due") and there's no short-close. Real sites get one extra sheet or accept 9 of 10 and close. Add "Close with shortfall" and allow small excess with a note.
6. The delivery form has no challan photo, "received by" or damaged/rejected quantity. A photo of the signed challan is what accounts asks for.
7. The PO PDF has no firm logo, firm address or phone, vendor address, project name, or expected delivery date.
8. "Send to vendor on WhatsApp" appears only after "Mark as sent". The order is backwards: send first, then confirm, as Documents now does.
9. Unit defaults to "nos" for plywood (should be "sheets"); my change to the unit didn't stick. Check whether the Unit field accepts typed values.
10. There's no visible "Saved" confirmation after "Save draft".
11. Opening "New purchase order" creates PO-0001 at once. Abandoned clicks leave numbered drafts, and PO numbers will have gaps.
12. The milestone line "Due now · Received ₹20,000" should say what's left: "₹4,444 still due".
13. I couldn't verify cost-price hiding without a second user. The Site supervisor role has "See cost prices and margins" off. Check that a supervisor can still record a delivery without seeing rates.

### Copy, line by line (new and changed screens)
Good, plain lines to keep:
- "Same state as your firm: CGST + SGST. Other state: IGST."
- "Mark this order as sent? The order is locked once sent. Record deliveries against it as material arrives."
- "What the client pays, including GST. Taken from the accepted quotation when there is one."
- "Total 120%. The payments must add up to 100%."
- "\"TEST BWP plywood 18mm 8x4\": only 4 nos still due."

Lines to fix:
- "Orders to vendors for each project, with GST, and what has reached site." This is a comma-chain subtitle, and the claim isn't true (a PO from this page has no project). Try: "Purchase orders for your projects, and what has reached site."
- "Add vendors in Contacts with the type Vendor or supplier." This is clumsy. Try: "Pick a saved vendor, or add one in Contacts."
- Role descriptions promise features that don't exist: Site supervisor "material requests and labour"; Accounts "invoices… and vendor bills". The permission grid also lists "Invoices and payments" and "Reports". Cut what isn't built. This repeats the problem the site copy had.
- "Balance ₹-75,562" should be "₹75,562 overpaid".
- The default PO terms are reasonable. "Deliver to the site address above between 10 am and 6 pm; call the site supervisor before arriving." is the only semicolon in the app; split it into two sentences.

Test data: PO-0001 (TEST Shree Plywood Traders, 6 of 10 received, challan TEST-DC-55). On P-0001, payments of ₹20,000 (booking advance) and ₹3,00,000 (unlinked, entered on purpose as an overpayment test and can't be deleted).

---

## Design check: live app vs the approved design (20 Dec 2026, ~00:35 IST)

Reference: "ArchCRM final theme", https://claude.ai/artifact/29kQNzdQmryB8ydUBZ2fMh (Style C, compact, white sidebar, Atlassian blue #0C66E4, light and dark mode). Live app measured in same-origin frames at 1440×900 and 1920×1080.

### Why earlier rounds missed this
I reviewed the app as an outside user with no design reference, so I judged it against competitors, not against what Aman approved. I never opened the approved design. From now on every round compares each screen with it.

### Verdict: about 4/10 match
The colours and the white sidebar match. The layout, density and page furniture largely don't. The live app is a roomy card-and-form layout; the approved design is a compact operations tool.

### Deviations, screen by screen

**Whole app (shell)**
1. **Not full width on big screens.** At 1920px the content is capped at about 1,140px and centred, leaving roughly 300px of empty space on each side (screenshot: review/shots/leads-1920-capped-width.png). The approved design fills the width. At 1440px it happens to fill, which is probably why it looked fine on a laptop.
2. **The approved top bar is missing.** It should have a global search ("Search leads, projects, clients"), a blue "Create" button, notifications, help and an avatar with initials. Live has only a collapse icon, the logo and a grey generic avatar. There's no global search anywhere in the app.
3. **No breadcrumbs.** The approved design puts a small breadcrumb above every title ("Sales / Leads", "Projects / Mehta residence"). Live uses a "‹ Back" link on detail pages and nothing on lists.
4. **Sidebar items differ.** The approved order is Dashboard, Leads, Pipeline, Projects, Tasks, Calendar, Site visits, Quotations, Documents, Reports, Settings. Live has "Home", grouped headings (Sales / Projects and site / Finance), Contacts and Purchase, and no Reports. (Grouping is fine; the missing Dashboard name and Reports are deviations.)
5. **No dark mode.** The approved design shows every screen in light and dark. There's no theme switch in the profile menu or in Settings.
6. **Density.** Body text is 14px and table rows are 54px tall. The approved compact style needs rows of about 36–40px. Page padding and card padding are generous everywhere.

**Dashboard (live "Home")**
7. The approved stats are money and work: Open leads (+12 this week), Site visits this week, **Quotations out ₹46.2 L**, **Won this month ₹18.5 L**. Live shows four follow-up counts and no rupee figure anywhere.
8. The approved "Pipeline by stage" panel has bars, counts and ₹ values. Live has "Leads by status" with counts only.
9. The approved "Today" panel is a time-ordered timeline (10:00 site visit, 12:30 call…). Live splits this into "My tasks", "Site visits today and tomorrow", "Overdue follow-ups" and "Follow-ups today", in an uneven card grid with empty holes.
10. The approved "New leads" table at the bottom is missing. Live ends with an onboarding checklist.

**Leads list**
11. Missing: row checkboxes and bulk actions, "Import", "Columns", "Export", the saved-view picker ("All open leads ▾"), filter chips (Source / Stage / Owner / City / More filters), and pagination ("1 to 10 of 128 leads").
12. Filters are four wide dropdown boxes instead of compact chips.
13. Owner is a text name instead of an initials avatar. There's no City or Project-type column; Configuration and Budget columns show "—".

**Pipeline**
14. Missing: the Board / List / Forecast switch, search, Owner / Source / Expected close filters, "Edit stages", the coloured value bar under each column header, and "+ Add deal" at the foot of each column.
15. Cards show "Test Reviewer · Today" and wrap the title onto 2–3 lines. The approved card is title, one line "3BHK interior · Baner, Pune", then amount, next action ("Visit 19 Dec") and an avatar.
16. Empty stages show "₹0 · weighted ₹0" in full-height grey columns. Lost is shown as a working column.

**Deal and project pages**
17. The approved project record isn't matched (live uses a two-column card stack with large padding). On the deal page, the Tasks card's "Add task" button is clipped outside the card and the task title box is squashed to a sliver.
18. There's no project task board. The approved design has "Execution tasks" with To do / In progress / Client review / Done columns, trade tags (Carpentry, Electrical) and room labels. Live has only a flat task list.

**Lead form**
19. The approved form is a full page with sections (Client / Site / Requirement), scope radio buttons, an "Assignment" side panel (owner, pipeline, stage), a floor-plan dropzone, and "Save and add another". Not compared in detail this round; check next round.

**Calendar**
20. The approved calendar has a left panel ("Show" legend and "Upcoming"), Day / Week / Month, and a "Schedule visit" primary button. Live has chips in a row, a reminders banner, Month / Week / Agenda and "New meeting". This is closer, but not the approved layout.

### What matches
- The white sidebar, Atlassian blue primary buttons, IBM Plex Sans, and the lozenge style for statuses (New, Warm, Booked).
- The logo is now a real mark, not the "A" placeholder.

### Recommendation
Treat the approved artifact as the spec. Rebuild the app shell first (full width, top bar with global search and Create, breadcrumbs, dark mode, compact density), then Dashboard, Leads list and Pipeline to match it screen for screen, since those are the first three screens every user sees.

---

## Benchmark: every module against the best product in its category (20 Dec 2026)

Aman rates the CRM 1/10. My earlier scores (7–8.5) were relative to the previous build, not to the products studio owners already use. Measured against those products, these are the honest scores. From now on each module is scored against its category leader, and the earlier "up from X" scores should be read as progress, not quality.

| Module | Benchmark | Score | Where ours is shallow |
|---|---|---|---|
| Tasks | Jira, Trello, Asana | **1/10** | A flat list with date tabs. No board, no columns or statuses beyond open/done, no drag and drop, no subtasks or checklists, no comments, no @mentions, no attachments, no labels (trade, room), no watchers, no recurring tasks, no dependencies, no timeline. Nobody can discuss a task. |
| Leads | HubSpot, Zoho CRM, LeadSquared | **3/10** | No global search, no saved views, no custom fields, no bulk edit/assign/delete, no import (despite "we import your Excel"), no export, no lead scoring, no auto-assignment rules, no web form or Meta/Google/JustDial/IndiaMART capture, no email or call logging integration, no SLA timer for first response. |
| Pipeline | Pipedrive, HubSpot deals | **3/10** | One board view, no list or forecast, no filters or search, no editable stages, no stage probability you can set, no rotting/idle-deal alerts, no deal products, no won/lost reports, no activity reminder on cards. |
| Contacts | HubSpot, Zoho | **2/10** | A list of names. No companies, no relationships (client, architect, vendor, consultant), no merge of duplicates, no timeline across leads, deals and projects. |
| Calendar | Google Calendar, Calendly | **4/10** | No Google/Outlook sync or .ics feed, no drag to reschedule, no resizing, no booking link for clients, no availability, no team overlay of several people side by side, reminders unverified. |
| Quotations | Zoho Books estimates, PandaDoc | **5/10** | GST maths and PDF are decent. Missing: e-signature, view tracking ("client opened it twice"), optional items the client can tick, templates per job type, BOQ by room with images, convert to invoice, discount approval. |
| Documents and approvals | PandaDoc, Houzz Pro, Procore drawings | **4/10** | Revisions and WhatsApp approval work. Missing: mark-up and comments on the drawing, side-by-side compare, folders, bulk upload, OTP or e-sign-grade approval, audit certificate PDF, client portal listing all their files. |
| Projects | Procore, Buildertrend, Houzz Pro | **3/10** | Stages with dates and a daily report. Missing: Gantt or timeline, task board per project, snag list with photos, budget vs actual cost, change orders (variations), client portal, material schedule, labour attendance, site photo gallery by room and date. |
| Purchase | Zoho Inventory, Tally | **3/10** | One-off POs with GST. Missing: purchase requests from site, approval, rate comparison across vendors, vendor bills and payments, partial short-close, stock or material ledger per project, PO amendments. |
| Payments | Zoho Books, Razorpay | **2/10** | Manual entries only, which can't be edited or deleted. No invoices, no payment links, no receipts, no GST invoice, no Tally sync, no ageing report. |
| Reports | HubSpot, Zoho Analytics | **0/10** | Doesn't exist (listed in the permissions grid). No conversion funnel, source ROI, salesperson performance, collections, or project profitability. |
| Mobile | HubSpot app, Trello app | **5/10** | A responsive PWA that works on site. No offline mode, no push notifications verified, no camera-first flows, no click-to-call logging. |
| Team and permissions | Zoho, HubSpot | **5/10** | Six roles and a permission grid. No teams or territories, no audit log, no login history, no field-level permissions beyond "cost prices". |

**Overall: 3/10.** The product covers a wide list of modules, but each one stops at the first screen. A studio that uses Trello for tasks, Google Calendar for meetings and Zoho or Tally for money would lose features by switching to ArchCRM today. The value would only be in having everything linked to one client record, and today the links are thin.

### What would move the score most (in order)
1. A real task system: board and list views, statuses you can configure, subtasks and checklists, comments with @mentions, attachments, labels, and per-project boards (the approved design already shows this).
2. Global search plus saved views, bulk actions, import/export and custom fields across Leads, Deals, Contacts and Projects.
3. Invoices, payment links and receipts tied to the project payment schedule, plus Tally/Zoho sync.
4. Reports: funnel, source, salesperson, collections, project margin.
5. Google Calendar two-way sync.
6. A client portal: one link where a client sees their quotes, drawings, approvals, payments and daily progress.

## Round 17 (2026-12-20 IST): Tasks, Leads, Pipeline, site supervisor

Scores are against the category leader, not against the last build.

### Tasks board vs Jira / Trello: 5/10 (was 1)
What's there now: top bar with global search and Create, breadcrumbs, Board / List / Calendar views, a "My work" view picker, search by title or T-number, and filters for assignee, label, priority and due date. Columns are editable and have "+ Add task" at the foot of each one. Cards show the T-number, priority, due date (red when overdue), checklist count (0/2) and comment count. The task modal is laid out like Jira's: description, checklist, attachments, comments with @mention, history, and a side panel for status, assignee, due date, priority, labels, creator and followers. Dark mode works, and the top bar spans the full 1920px width.
Bugs:
- Wrong timestamps. T-7 says "Created Today, 2:39 am", but it was made yesterday. The API's createdAt for older leads is in the future: L-0008 is stored as 20:50 UTC while the time now is about 19:55 UTC. Every older record looks shifted forward by 5h30m. Records created now (the comment, PO-0002) are stored correctly, so an old migration or the timezone of the DB default looks wrong. Because of this, the Leads list shows "20 Dec" as the added date for leads made on 19 Dec.
- I couldn't confirm that drag and drop drops the card. A drag started (the card faded) but didn't land in my harness. Changing status from the modal works.
Still missing against Jira and Trello: subtasks, swimlanes, WIP limits, recurring tasks, card covers and attachment previews, due-date reminders, bulk edit in the List view, and a link from a task to a project or stage (T-5 "order laminate samples for Priya" has no client or project attached).

### Leads list vs HubSpot / Zoho: 6/10 (was 3)
New: saved views ("All open leads"), search, status, source, owner, priority, follow-up, requirement, added date and city filters (under More filters), Columns, Import, Export, row checkboxes with a bulk bar (Assign to, Set status, Set priority, Delete), a sortable Added column, and pagination at 25 per page. This is the HubSpot table pattern.
Gaps:
- Owner shows only initials ("TR"), with no name on the row.
- You can filter by priority, but there's no Priority column.
- The added date is wrong because of the timestamp shift above.
- No inline edit, no per-user saved custom views (only the preset), no lead score or last-activity column, and no duplicate merge.

### Pipeline vs Pipedrive: 6/10 (was 3)
New: a pipeline switcher (Residential), Board / List / Forecast views, owner, source and expected-booking filters, a total line ("1 open deal, ₹4.8 L · weighted ₹3.6 L"), a value per column, Edit stages, and "+ Add deal" per column. Forecast shows deals by month with weighted value, a table by owner, and bookings for the last 6 months. Pipedrive has this.
Gaps:
- At 1440px only 4 stages fit on screen. The only open deal is in Negotiation, which is off-screen to the right, so the board looks empty when it first loads. Pipedrive fits 6 to 7 narrower columns.
- Forecast months are labelled "Dec 26", "Jan 27". That reads as 26 December. Use "Dec 2026".
- No Won / Lost view on the board, no rotting or idle-deal colour, and no activity due icon on cards.

### Projects money (spotted while checking)
- Fixed: payments can now be edited and deleted, and the contract value is ₹2,87,149 including GST.
- Still wrong: Balance shows "₹-32,851". It should say "Overpaid ₹32,851".
- The ₹3,00,000 payment is recorded against Booking advance, but that milestone reads "Received ₹20,000", and Design sign-off still says "Due now". Payments aren't being allocated to milestones.

### Site supervisor
- Access is scoped on the server. Quotations, Deals and Leads return 403. Projects, POs, documents, contacts and visits come back empty because the supervisor isn't on any project. The nav hides Leads, Pipeline and Quotations. No leaks found.
- On a PO, the API returns null for subtotal, tax and total for this role, and a banner says "Cost prices are hidden for your role." That part is correct.
- Bug: clicking "New purchase order" creates draft PO-0002 straight away, with vendor "Vendor". For a supervisor the form is a dead end: the vendor picker and project are disabled, Items has no add row, and there's no delete. The owner now sees an orphan "PO-0002 Vendor draft ₹0", and a PO number has been used up. Either hide New PO for supervisors or let them raise a request without prices. Only create the record on first save.
- Bug: the supervisor's Purchase page says "No purchase orders yet. Raise purchase orders from a project", but PO-0001 exists and the supervisor has no project. The empty state should say that they aren't on any project yet.
- Not tested: whether a supervisor assigned to a project can record a delivery without seeing rates. For the next round, set P-0001's site supervisor to the test supervisor and send a fresh supervisor link.

## Round 18 (2026-12-20 IST): Reports, supervisor on P-0001, round 17 fixes

### Reports vs HubSpot reports: 5/10 (was 0, the module didn't exist)
What's there: eight fixed reports in three groups.
- Sales: Lead funnel, Lead sources, Response time, Won and lost.
- Team: Team performance, Site visits.
- Money: Collections and ageing, Project margin.
Each report has date presets (Today through This quarter and Last quarter), a person filter, comparison with the previous period, KPI tiles, a bar chart and a table. Export CSV and Print are on every report. The layout is clean and matches the app. For a design firm these are the right questions to ask.
I checked the numbers against my test data. The funnel (8 leads, 3 contacted, 2 deals, 1 booked at ₹2.4 L), sources, visits and win/loss (1 won, 1 lost with "Chose another firm") are all correct.
Wrong numbers:
- **Collections contradicts the project page.** It says P-0001 has "₹1.2 L due now" and is "1 day" overdue. The project page says every milestone is Paid and the client has overpaid ₹32,851. Collections seems to ignore the ₹3,00,000 payment, or uses the old milestone allocation. An owner chasing a client for money they already paid is the worst possible error in this report.
- **Margin is calculated on the GST-inclusive contract value.** It shows "Contract value ₹2.9 L, Margin 100%". GST isn't the firm's revenue, so margin should use the taxable value (₹2.43 L). "100%" with zero purchases should read "No purchases yet".
- **Balance still shows "₹-32,851" in the Margin table.** The project page now correctly says "Overpaid ₹32,851".
- Response time shows "Typical first response 0 min", because a status change made at creation counts as a response. With 5 of 8 leads never contacted, that headline flatters the team.
- Team performance shows two identical "Test Reviewer" rows (owner and supervisor have the same name). Show the role or email when names clash.
Missing against HubSpot:
- Clicking a number doesn't open the records behind it. There are no links in any table.
- No custom report builder.
- No dashboard where you pin several reports together.
- No scheduled email reports.
- No goals or targets per person.
- No custom date range.

### Site supervisor on P-0001
- The supervisor now sees P-0001. PO cost prices stay hidden, and the API still returns null totals.
- **The supervisor sees all of the client's money**: contract value ₹2,87,149, both payments, the milestones, and buttons for Record payment, Edit payment schedule, Edit (project) and Add stage. On most site teams the supervisor sees progress and material, not what the client paid. Either hide Payments for this role, or make it a setting the owner controls.
- I couldn't prove whether the server blocks a supervisor's payment. My ₹1 test was refused with "already paid in full", which is the new overpayment block (a fix). The business rule ran before any role check.
- Still not tested: recording a delivery as supervisor. P-0001 has no purchase order. The supervisor's orphan draft PO-0002 ("Vendor", no items) is still there, and the project page offers no New PO button. Next round needs a PO raised on P-0001 by the owner first, then a supervisor link.

### Round 17 fixes confirmed
- Forecast months now read "Dec 2026", "Jan 2027".
- The project page says "Overpaid ₹32,851", every milestone shows Paid, and a new payment on a fully paid project is refused.
- Known and not yet fixed (waiting on approval): older timestamps shifted by 5h30m.

## Round 19 (2026-12-20 IST): supervisor deliveries, money reports after fixes

### Money reports: Reports now 6/10 vs HubSpot (was 5)
- Collections now shows ₹0 due and 0 projects owing, which matches the project page. Fixed. Small gap: an overpaid project (P-0001, ₹32,851) doesn't appear anywhere in Collections. A "Credit / refund due" column would cover it.
- Margin is now calculated before GST. I checked it against the accepted quotation: taxable ₹2,44,437.50, purchases before GST ₹85,750, margin ₹1,58,688, 64.9%. The maths is right. The difference from the incl-GST ₹2,87,149 comes from mixed 18% and 5% items. Balance reads "Overpaid ₹32,851". Fixed.
- Report rows link through: "P-0001 TEST Priya Deshmukh" opens the project. Fixed.
- Worth checking: the accepted quotation for P-0001 charges IGST ₹42,711.75 with CGST and SGST at 0. The firm and the site (Baner, Pune) are both in Maharashtra, which should mean CGST + SGST. If place of supply was set to another state during earlier testing, ignore this. If not, it's a tax bug on a live client document.
- Still missing against HubSpot: custom report builder, dashboards, scheduled emails, goals, custom date range.

### Site supervisor
- Client money is now hidden. The project page has no Payments card and no contract value. The API returns null for contractValue and received and an empty payments list. PO-0003 returns null for rate, amount, taxable, tax and total, with seeCosts:false. Fixed.
- The orphan draft PO-0002 is gone.
- I recorded a partial delivery on PO-0003 as supervisor. Plywood 12 of 20, laminate 0 of 15, challan TEST-DC-77, note "TEST 2 sheets with damaged edges sent back". The PO moved to "Partly received", "Received 12 / 20 nos" shows, the challan is stored, the receipt records who made it, and the project page lists PO-0003 as Partly received. It works.
Problems with the delivery form:
- Beside each quantity box there's a bare number ("8", "15") with no label. It reads as if the box is already filled. Leave the box empty and the line saves as 0, so a supervisor who trusts the "15" records nothing for that line. Label it "Due 15" and add a "Receive all" button.
- No photo of the challan or the material. Site teams photograph every challan. This is the main thing missing for a supervisor.
- No separate accepted and rejected quantity. Damaged material can only go in notes, so nobody chases the vendor for the 2 damaged sheets.
- The delivery doesn't appear in that day's daily site report. "Materials received" there is still free text.
- The supervisor still gets "Cancel order" and "Send to vendor on WhatsApp" on the PO. Cancelling a vendor order is a purchase decision. Hide it for this role unless the owner allows it. I didn't press either button.

## Round 20 (2026-12-20 IST): delivery form, daily report, collections

All five round 19 fixes work.
- **Collections** has "Credit or refund due to clients ₹32,851", and P-0001 appears in the table with ₹0 due and ₹32,851 credit. Fixed.
- **Place of supply**: the quotation editor now warns "IGST will be charged because the site is set to Karnataka, a different state from your firm. Check that the site really is in Karnataka." Fixed. A further step would be to compare the state with the site address ("Baner, Pune") and flag the mismatch automatically.
- **Delivery form as supervisor (PO-0003)**: it now has a "Receive everything still due" button, "Still due: 8 nos" labels, Accepted and Rejected boxes per line, up to 6 photos (opens the camera on phones), and a notes box that prompts for what was damaged.
  - Over-entry is blocked with a clear message: "only 8 nos still due (accepted plus rejected)".
  - I saved 6 accepted and 2 rejected plywood, 15 laminate, challan TEST-DC-88 and one photo. The PO now reads plywood 18 / 20 and laminate 15 / 15, so the 2 rejected sheets are still due from the vendor, which is right. The PO lists the delivery with "(2 rejected)" and a challan photo thumbnail.
- **The supervisor can no longer cancel the order.** The Cancel order and Send to vendor buttons are gone for this role. Fixed.
- **Daily site report**: after I saved today's report, it lists both deliveries ("Delivered: PO-0003 … TEST-DC-88: plywood 6 nos (2 rejected), laminate 15 nos"). Fixed.

Small points left:
- The "accepted plus rejected" limit blocks a real case. Vendors often send spare sheets to cover breakage, so 8 good plus 2 cracked when 8 were due can't be entered. Allow rejected quantity above what's still due, or show a warning instead of blocking.
- The new report form doesn't show today's deliveries while you're filling it in. They only appear after saving, so the supervisor may type them again in "Materials received".
- A daily report can be saved with 0 workers on site and no warning.

## Round 21 (2026-12-20 IST): Invoices vs Zoho Books, 5.5/10

### What works
- **List:** tabs for All / Drafts / Unpaid / Overdue / Paid / Void, search, KPI tiles (waiting to be paid, overdue, received this month), and a Sales register CSV button (not downloaded).
- **Tax invoice for P-0001:**
  - Two lines: ₹97,338.98 less 5% at 18% with SAC 9954, and 3 × ₹1,250 at 5%.
  - Taxable ₹96,222.03, CGST ₹8,416.24, SGST ₹8,416.23, round off +₹0.50, total ₹1,13,055. I checked all of it by hand.
  - The GST rates offered are 0 / 5 / 18 / 40%, which matches the slabs in force now.
- **Issuing:** before issuing, a confirmation explains that the invoice gets the next number for the financial year and that changes after that mean voiding. The number is INV/2026-27/0001.
- **Print/PDF:** an A4 page with:
  - TAX INVOICE / "Original for recipient", firm GSTIN and PAN.
  - Place of supply with the state code "(27)", and "Tax payable on reverse charge: No".
  - An HSN/SAC column, a "GST by rate" table, amount in words, and an authorised signatory line.
  - It looks like a real Indian GST invoice and is clean and professional. It's the best-looking document in the app.
- **Payments:**
  - Overpayment is refused: "Only ₹1,13,055 is still due on this invoice".
  - A part payment of ₹50,000 with UTR marks the invoice "Part paid" with balance ₹63,055, and the client copy shows "Paid − ₹50,000 · Balance due ₹63,055".
  - Void is hidden once a payment exists.
- **Proforma:** PI/2026-27/0001 has its own number series, a clear note that it isn't a tax invoice, and "Make tax invoice". Pressing that twice reopens the same draft, so no duplicates.
- **Site supervisor:** Invoices is hidden from the nav, and the API returns 403 for both the list and a single invoice. Correct.

### Bugs
1. **An invoice can be raised on a project that's already fully paid, and its payment goes past the project's own block.** P-0001 was already overpaid by ₹32,851. The invoice and its ₹50,000 payment went through anyway, and the project now shows ₹3,70,000 received against a ₹2,87,149 contract. The project page refuses that same payment ("already paid in full"). The invoice should warn when its total goes beyond the uninvoiced contract value.
2. **Picking a project doesn't fill in the client.** Client name stays as "Client", the default value (the same pattern as "Vendor" on POs), and phone, address and place of supply aren't taken from the project. There's also no client picker from Contacts. Zoho starts every invoice by choosing a customer.
3. **An issued invoice still looks editable.** Qty, rate, discount, GST and HSN boxes stay active. Typing 30 in qty changed the line to ₹37,500 on screen while the total stayed ₹1,13,055. The server didn't change, so nothing is saved, but the screen lies. Make issued invoices read-only.
4. **CGST and SGST differ by a paisa** (₹8,322.49 vs ₹8,322.48 on the 18% line). Each half should be worked out at 9% and rounded, so they're equal. Zoho prints the same figure for both.
5. **The client link (/inv/…) on a phone is 541px wide in a 390px screen.** The items table is cut off after "Rate". "AMOUNT IN WORDS" overlaps Subtotal/Discount/Taxable value. Screenshot: shots/invoice-client-link-phone-overflow.png. Clients will open this link on WhatsApp, on a phone.
6. **The invoices list on a phone** shows only Invoice / Date / Client. Amount, Balance and Status are off-screen in a sideways-scrolling table (813px table in a 340px box). Use cards on phones, as the Zoho Books app does.
7. **The proforma doesn't show the tax invoice made from it.** It stays "Issued" with "Make tax invoice" still offered, and nothing says it was converted.

### Missing against Zoho Books
- **Credit notes.** After any payment the only correction is to remove the payment, void and reissue. GST law expects a credit note for a reduction after issue.
- **TDS on payments received.** Business clients deduct TDS, and Zoho records it on the payment.
- **Bank details and a UPI QR or pay link** on the invoice and client page. Right now the client has no way to pay from the invoice.
- **Firm logo and full address** on the PDF (it shows only "Pune, Maharashtra").
- **No line-item table or item picker in the editor.** Each line is a big card, with no item library.
- **No reminders, statements, recurring invoices, retainers or advances adjusted against invoices, no e-invoice (IRN/QR) for firms that need it, and no e-way bill.**
- **Two payment records that never meet.** Received this month on Invoices is ₹50,000, while the project has ₹3.7 L. The earlier project payments aren't tied to any invoice, so the two screens tell different money stories.

## Round 22 (2026-12-20 IST): Calendar vs Google Calendar 6.5/10, Invoices vs Zoho Books 7/10

### Calendar, 6.5/10 against Google Calendar
What works:
- **Layout:** Day / Week / Month / Agenda / Team views, Today and previous/next, a red line for the current time (correct for IST), and weeks starting on Monday. Filter chips for Meetings, Site visits, Tasks and Follow-ups, a "My calendar" picker, and an Upcoming list.
- **New meeting form:** type, client (lead), all-day, reminder, repeat (daily / weekly / monthly) with "Repeat until", location, organiser, team invites and notes.
- **Times:** an end time before the start is blocked ("End time must be after the start time"). Moving the start moves the end with it.
- **Repeats:**
  - A weekly meeting from 22 Dec until 12 Jan produced exactly 22 Dec, 29 Dec, 5 Jan and 12 Jan, and nothing after.
  - Editing one occurrence asks "This meeting / This and following meetings / All meetings in the series", like Google. "This meeting" moved only 22 Dec to 5–6 pm, and 29 Dec stayed at 3 pm.
- **Google Calendar and Outlook:** a private subscription link, with a warning that anyone holding it can see the calendar and a "Make a new link" button.
- **Phone:** the week turns into a day-by-day list ("Mon 14 + Nothing scheduled…"). The page has no sideways scroll.
Bugs:
- **Clicking an empty slot ignores where you clicked.** I clicked Thursday 17 Dec around 10 am. The URL said newDay=2026-12-17, but the form opened at 20 Dec 9:00–10:00. In Google the clicked slot becomes the start time.
- **The day header doesn't stay on screen.** In week view, once you scroll to the afternoon, the weekday and date headings scroll away, so you can't tell which column is which day.
- **On a phone the calendar sits below the fold.** The first screen is the title, view buttons, New meeting, the notification banner, the filter chips and Upcoming. The days only start after about 900px. Google opens straight on the grid or the schedule. Screenshot: shots/calendar-phone-first-screen.png.
- **Tasks show odd due times.** On 19 Dec the tasks appear at 10:00 pm, 11:26 pm and 11:27 pm, which look like creation timestamps (affected by the known 5h30m shift). A task with a due date and no time should sit in the all-day row.
- **Drag to reschedule isn't confirmed.** My drag turned into a text selection and the page scrolled. Someone should test this by hand with a mouse.
Missing against Google:
- Custom repeat rules (every 2 weeks, weekdays only, the first Monday of the month).
- Free/busy view when inviting.
- Two-way sync with Google (the link is one-way and read-only).
- Event colours.
- Guests outside the firm (the client) with an invite.
- A video call link.
Site supervisor:
- The calendar is empty: "Nothing scheduled in this period".
- The supervisor's P-0001 stage plan (site preparation in progress, planned dates for every stage) and expected PO deliveries don't appear anywhere on it.
- A supervisor's day is driven by stages and deliveries, so the calendar gives them nothing.

### Invoices, now 7/10 against Zoho Books (was 5.5)
Fixed since round 21 (checked):
- **Client picker and project fill-in.** There's a "Pick a client from Contacts" picker. Choosing P-0001 fills in name, phone and address, and the name no longer defaults to "Client".
- **Billing past the contract is flagged.** The editor says: "This project's contract is ₹2,87,149.00 and ₹0.00 is already invoiced. This invoice takes it past the contract. Raise it only for extra work agreed with the client."
- **CGST and SGST are now equal.** ₹8,322.48 each on ₹92,472.03, with round off ₹0.01.
- **Issued invoices are read-only.** No input boxes remain on INV/2026-27/0002.
- **Credit notes exist.** CN/2026-27/0001 has its own series and is linked to its invoice ("Reduces invoice INV/2026-27/0002"). It prints as a CREDIT NOTE. A credit bigger than what's still open is blocked: "more than the ₹2,36,000 still open… Remove a payment first, or refund the extra outside ArchCRM."
- **The client link works on a phone.** Lines are stacked, there's no sideways scroll, and it shows "Paid − ₹0.00 · Credit notes − ₹23,600".
- **The list on a phone uses cards** with status, amount, balance due and due date.
- **"Send reminder" is added**, and a banner explains that bank, UPI, address and logo go in firm settings.
New bugs:
- **The invoice's own screen counts a credit note as money received.** INV/2026-27/0002 says "Part paid · Received ₹23,600 · Paid ₹23,600" right above "Payments: No payments recorded yet". The API returns paid:23600. The client copy gets this right (Paid ₹0, Credit notes ₹23,600). Owners will think the client paid. Show "Credits applied" separately, and keep status "Unpaid" (or "Credited") until real money arrives.
- **Place of supply comes from old project data.** Picking P-0001 set place of supply to Karnataka (left over from the old test quote), although the billing address it filled in says "Baner, Pune". The warning shows, but the mismatch with the address isn't caught.
- **The credit note editor still talks like an invoice.** The button says "Issue invoice", the confirmation says "Issue this invoice? It gets the next invoice number", and it has Payment terms and Due date fields, which don't apply to a credit note. There's no Reason field (discount, return, billing error).
- **Project payments still aren't tied to invoices.** P-0001 has ₹3.2 L received on the project, but INV/2026-27/0002 shows ₹0 received and there's no way to apply those earlier payments to it. Zoho lets you apply customer advances or credits to an invoice.
- **Small display issues.** A credit note shows in the "All" list as a plain ₹23,600 (it should show as minus or credit). The tabs overflow on a phone ("Credit notes" wraps and is cut off). The heading reads "Tax invoice · Draft ·" with a trailing dot before a client is chosen.
Still missing against Zoho: TDS on payments, a UPI pay link (it depends on firm settings, so I couldn't test it), recurring invoices, statements, e-invoice IRN for firms that need it.

---

## UI quality sweep (2026-12-20, full-size, every popup/menu/form opened)

Method change: earlier rounds read page text with scripts and looked at scaled-down screenshots, so they missed layout bugs. This sweep opened every modal, dropdown, menu and form, scrolled them, and checked them at full size on desktop (about 1568px) and in a 390px phone frame. Shots: `review/shots/sweep-*`.

### The one bug behind many of the misalignments
Form rows put two fields side by side in a flex/grid row that stretches both cells to the same height. When one field has helper text under it, the other field's **input box** stretches to fill that height instead of staying 36-40px. Seen in:
- Record payment: the Amount box is about 115px tall and draws three stacked borders, because TDS beside it has a 4-line helper (`sweep-record-payment-amount-box-broken.png`). This is the worst-looking screen in the app.
- New lead: Name box 61px next to a 39px Phone box (`sweep-new-lead-name-box-stretched.png`).
- PO: Vendor GSTIN box stretched.
- Firm details: City box about 56px next to a 35px PIN box.
- Tasks: the search box sits about 7px lower than the filter selects beside it (box top 144 vs 137). Same at phone width (184 vs 175).
Fix once in the shared field component: `align-items: start` on form rows, and keep helper text out of the box's height.

### Double border inside text inputs
Global search popup: the magnifier icon is jammed against the left edge, and a second blue focus line is drawn right after it, inside the outer border (`sweep-global-search-double-border.png`). The Record payment Amount box shows the same nested-border problem. It looks like an `<input>` with its own border sitting inside an ADS Textfield wrapper.

### Popups and menus
- Task popup: it scrolls now (this was broken earlier in the sweep). But the **History** section is empty: just a heading, no entries. On phone the Status, Assignee and Due fields come after History, so they read as if they were history. The title is a single-line box that cuts off long titles on phone ("...about w"). Uses text "Close" where every other modal (Invite user, etc.) uses an X. Due date is the native `dd/mm/yyyy, --:-- --` control.
- Create menu (top bar): plain list about 75px wide, narrower than the button, with no icons or descriptions. Jira/HubSpot use a wide menu with an icon and a one-line description for each item.
- Notifications: tiny popover with 3 summary lines. They can't be clicked, have no time and no mark-as-read.
- Delete draft invoice uses the browser's native `confirm()` box ("Delete draft?"), not an ADS modal.
- New tax invoice: choosing it from the menu **creates a draft record at once**. Back out and you have a junk draft. Lead sources > Add does the same: it makes a "Website form" source with no name step.
- Reports person filter lists "Test Reviewer" twice, with no email or role to tell them apart.
- Calendar new meeting: scrolls correctly. Vertical gaps are uneven: about 27px Date→Start, 14px Start→Reminder, 37px Repeat→Location. Date takes half the width and leaves the other half empty. Repeat offers only day/week/month (no weekdays, custom or end date, which Google Calendar has). No video-call link field.
- Convert to deal: no gap after the description, then an extra gap of about 40px before Deal value.
- Add report: the title stays "Add today's report" when opened from "Add report for another day". "False ceiling" wraps and breaks the stage grid.
- Edit columns (tasks) and Edit pipeline: ↑↓ arrow buttons instead of drag handles. Booked/Lost rows still show arrows.
- Upload document: plain "Choose file" button with no drop zone, and the client list only has leads.

### Buttons, tabs, consistency
- Invoice detail has 7 actions in one row. Some are bordered (Print, WhatsApp, Reminder), some are plain text (Copy client link, Raise credit note), and one is primary. On phone they wrap into 3 rows (about 170px) and Raise credit note sits alone. Zoho puts the extras in a "More" menu.
- Text-only buttons next to bordered ones in many places: Leads "More filters / Columns / Export", lead detail "Delete" next to "Edit", task popup "New label / Delete task" (also indented differently from the fields).
- Tab styles differ: Tasks and Invoices use segmented controls, Site visits uses pills, Reports uses a side list.
- Line items look different in each document: a table on quotations, a big card on POs, a 170px card per line on invoices. Zoho and PandaDoc use one compact table everywhere.
- Disabled inputs (sent quotation, PO) are white like editable fields. Users can't tell they are locked.
- Breadcrumbs end in a stray slash ("Leads /", "Projects /", "Settings /", "Lead sources /"). On quotations it shows "Deal /".
- Search placeholders cut off: Invoices "Search client, project or invo…", Contacts, Leads on phone. Page-size select on phone shows "25 p…".
- Invoice list: Balance and Status columns touch, with no gutter.
- Users page: the role select for the owner sits 120px to the right of the supervisor's, because the row's buttons push it. It should be a table with aligned columns.
- Firm details: the State select is grey, so it looks disabled. "Bank and UPI details" description sits on top of the first label with no gap.

### Phone (390px)
- The top bar has no Create button and no notifications bell. The sidebar-toggle icon is shown, but it does nothing useful on phone.
- The More drawer has no dimmed backdrop, so the page beside it looks live.
- Project page: "Edit report" and "Add report for another day" are squeezed beside a heading that wraps to 2 lines, with different widths and uneven stacking (`sweep-phone-project-header-cramped.png`). The Share/Edit text buttons are indented 15px from the content.
- Leads cards: the "New" badge floats mid-card instead of sitting right-aligned. Cards sit inside another card, so the padding doubles.
- Record payment and New lead are fine on phone (single column, no stretch bug).

### Data bugs found during the sweep
- Contacts says "No contacts yet" although 2 leads became deals. That leaves the invoice "Pick a client from Contacts" picker empty.
- Invoice detail shows "Paid ₹23,600" next to "No payments recorded yet" (the credit note counted as a payment, reported in R22).

---

## Round 23: visual review of the redesign (2026-12-20, about 10:10 IST)

Checked at laptop (1568), 1920, tablet (820) and phone (390), light and dark. Benchmarks: Salesforce Lightning, HubSpot, Jira, Zoho Books. Live bundle index-Df2QhEYC.js.

### Fixed since the sweep
- Create menu is now wide, grouped (Sales / Work), with icons and a description line. It is on par with Jira's.
- Global search double border is gone. Results are grouped and now include Contacts and Purchase.
- Record payment is one column, so the 115px Amount box is gone. The stretch bug is also gone on the task search (aligned now).
- Task popup scrolls, has an X, and History shows entries. Priority icons on cards look like Jira's.
- The lead record now has a status path bar and tabs (Overview / Tasks / Activity / Documents), like Salesforce.
- Invoice and PO pages show a document preview with a "More" menu, like Zoho. Credits applied is shown separately from Paid.
- There is now a gap between the pipeline filters and the columns. Empty columns say "No deals".
- On phone the top bar has Create and the bell.

### Still wrong (quoted / measured)
- **Colour:** still almost all grey. Pipeline columns are flat #EBEBEB boxes, and only Negotiation has a coloured top line. Stages have no colours. Cards have no owner photo, no stage colour and no "days in stage". HubSpot and Pipedrive colour-code stages and show rotting/aging. The dashboard has no chart at all, only thin progress bars. HubSpot's dashboard is charts.
- **Type scale is small and flat:** body text 13px, table headers 11px, lozenges 11px, avatars 10px, page title 18.6px. Jira and HubSpot use 14px body and 20-24px page titles. Headings barely stand out from body text.
- **Lead record path bar:** the active step "New" sits about 4px higher than the other steps (`r23-lead-path-step-offset.png`). The steps are flat rectangles, with no chevrons and no "Mark as current" button like Salesforce.
- **Lead record value columns** start at different x positions in different cards: Property card 385px, Contact card 360px. Priority is the only editable dropdown in an otherwise read-only list, and in light mode it renders grey, so it looks disabled.
- **Pipeline:** the filter label is still cut off ("Expected booki…"). At laptop and 1920 the board fills only the top third of the screen. On phone it opens on the first stage, "No deals in this stage", while the only deal is 4 tabs away (`r23-phone-pipeline-empty-stage.png`).
- **Dashboard:** "Open leads 5, +8 this week" (more added than open reads as wrong). On phone the stage bars shrink to about 40px wide and say nothing. "Open pipeline" wraps under the heading.
- **Tablet 820px:** no navigation at all. The sidebar is hidden and so is the bottom bar; only the toggle icon remains. The leads table is cut off at "NEX… / 1 Ja…" with no scroll cue (`r23-tablet-no-nav.png`). Jira and HubSpot keep an icon rail at tablet width.
- **Dark mode:** the invoice "paper" turns dark (`r23-invoice-dark.jpg`). Zoho keeps document previews white because they are what prints. "Open firm settings" shows in visited-link purple. In light mode the avatar keeps a heavy focus ring after the menu closes.
- **Tasks:** native "dd/mm/yyyy, --:-- --" due date. "Delete" text buttons. "Delete task" and "New label" are indented differently from the fields. History logs only "created", not checklist or comment changes (Jira logs every change). Card titles break mid-word at hyphens.
- **Record payment:** Amount is pre-filled as "212400" with no ₹ or comma format. There is an extra gap of about 30px before "UTR or cheque number".
- **PO page:** the breadcrumb says "Money / TEST Priya Deshmukh" (no Purchase level). The challan photo shows at about 290×215 inside the side card. The Received card has text only, with no progress bar.
- **Global search:** results have no type icons and no keyboard highlight. Invoices don't appear for a client name. When the popup opens, the input isn't focused, so typing straight away is lost.

### Visual scores vs leaders (function scores unchanged)
| Area | Leader | Visual score |
|---|---|---|
| Top bar, Create, search | Jira | 7 |
| Pipeline board | HubSpot / Pipedrive | 4.5 |
| Leads list | HubSpot | 6 |
| Lead record | Salesforce | 6 |
| Tasks board + popup | Jira | 6 |
| Dashboard | HubSpot | 4 |
| Invoices / PO | Zoho Books | 6.5 |
| Dark mode | Jira | 6 |
| Tablet | Jira / HubSpot | 3 |
| Phone | HubSpot mobile | 5.5 |
| **Overall visual** | | **5.5 / 10** (was about 4) |

---

## Round 24: design round 2 (2026-12-20, about 10:45 IST)

Checked at laptop (1568), tablet (820) and phone (390), light and dark. The 1920 check carries over from R23 (layout unchanged).

### Fixed (verified)
- Type scale is now 14px body, 12px secondary, 16px card titles and 24px page titles. This matches Jira and HubSpot.
- The lead record has a chevron stage path like Salesforce. The active step offset is gone. Values in all cards now start at the same x position (396px). Priority is an inline lozenge with a dropdown, not a grey box.
- The dashboard has a "Leads added per week" column chart and a "Leads by source" bar list. "8 added in the last 7 days" now reads correctly.
- Pipeline columns fill the screen height. The filter reads "Booking: any" (no longer cut off). Cards show "New in stage today".
- Task popup: ADS date and time picker replaces the native control. Trash icons replace "Delete" text. "+ New label" has an icon.
- Tablet: an icon rail with labels shows at 820px, and the table has a fade edge where it scrolls.
- Dark mode: the invoice preview stays white.

### Still wrong
- **Colour is still one hue.** Every chart and bar is the same #0C66E4 blue. Pipeline stages are uncoloured grey slabs. Avatars are now flat dark-grey circles with grey "TR", which is duller than before. HubSpot and Salesforce charts use a categorical palette, and their boards colour stages.
- **Phone pipeline:** the selected tab (Negotiation) is scrolled off to the right, and no visible tab looks selected. The only deal therefore appears to sit under "Site visit" (`r24-phone-pipeline-tab-hidden.png`).
- **Invoice page (light and dark):** the document preview and the Total card butt against the warning banner with no gap (banner bottom 219px, cards start at 220px). "Open firm settings" is still visited-link purple in dark mode.
- **Dashboard:** "Leads by source" fills only the top third of its card. The "8" label above the bar is clipped on phone.
- **Task popup:** "Delete task" is still indented about 10px from the field labels. The whole dialog shows a blue focus ring on open. The date picker starts weeks on Sunday, but the Calendar page starts on Monday.
- **Lead path:** there is no "Mark as current" button on the path (Salesforce has one). Steps can't be clicked to move status.
- In light mode the avatar keeps a heavy focus ring after the profile menu closes.

### Visual scores vs leaders
| Area | Leader | R23 | R24 |
|---|---|---|---|
| Top bar, Create, search | Jira | 7 | 7 |
| Pipeline board | HubSpot / Pipedrive | 4.5 | 5.5 |
| Leads list | HubSpot | 6 | 6.5 |
| Lead record | Salesforce | 6 | 7 |
| Tasks board + popup | Jira | 6 | 7 |
| Dashboard | HubSpot | 4 | 5.5 |
| Invoices / PO | Zoho Books | 6.5 | 7 |
| Dark mode | Jira | 6 | 7 |
| Tablet | Jira / HubSpot | 3 | 6.5 |
| Phone | HubSpot mobile | 5.5 | 6 |
| **Overall visual** | | 5.5 | **6.5 / 10** |

The biggest remaining gap is colour. Everything is one blue on grey, while the leaders use colour to mark stages, categories and people.

---

## Round 25: design round 3 (2026-12-20, about 10:55 IST)

### Fixed (verified)
- Stage colour dots on the pipeline columns, the dashboard "Pipeline by stage" and the phone stage tabs. Source colours (blue, green, orange) on "Leads by source".
- Avatars are coloured (amber "TR") instead of grey.
- The deal record has a chevron path with **"Mark stage as complete"** at the right, the same as Salesforce.
- The invoice page now has a 13px gap between the warning banner and the document/totals.
- The task popup's "Delete task" is a bordered button with an icon and lines up with the fields. Ticking a checklist item updates the card on the board live (0/2 → 1/2).
- Phone pipeline: the selected stage tab is visible and highlighted. The deal now sits in the first stage, so the scroll-into-view fix couldn't be fully tested.

### Still wrong
- **Data contradiction on the dashboard:** "Won this month ₹4.8 L · 1 project" shows next to "Booked ₹2.4 L · 1 deal". Meanwhile the ₹4.8 L Kulkarni deal now sits in **Site visit**. Its activity log says "Moved from Negotiation to Site visit · Test Reviewer · Today, 10:49 am". I did not move it; it was probably a build-side test on the shared owner account. Either way, the app let a deal with a ₹50,000 booking advance (booked 19 Dec) go back to Site visit without a warning, and the Won figure didn't change.
- **Pipeline columns** are still heavy grey slabs, and the colour is only an 8px dot. HubSpot and Pipedrive use a white or very light board with coloured headers, so the cards stand out more.
- **Deal record:** Deal value and From lead are repeated in both "Deal details" and the right-hand "Deal" card. Owner is an editable select box inside a read-only list. "Client requirement" is just a link to the lead, with no summary shown.
- The Site visit and Booked stage colours are two close blues on the dashboard.
- The weekly chart is still one blue. That's fine for one series, but the bar is the only data, so 7 of 8 weeks show nothing. A line chart or "no leads" labels would read better.
- No toast appeared for checklist ticks (it may be intended only for saves).

### Visual scores vs leaders
| Area | R24 | R25 |
|---|---|---|
| Top bar, Create, search | 7 | 7 |
| Pipeline board | 5.5 | 6.5 |
| Leads list | 6.5 | 6.5 |
| Lead / deal record | 7 | 7.5 |
| Tasks | 7 | 7.5 |
| Dashboard | 5.5 | 6.5 (would be 7 without the Won vs Booked contradiction) |
| Invoices / PO | 7 | 7.5 |
| Dark mode | 7 | 7 |
| Tablet | 6.5 | 6.5 |
| Phone | 6 | 6.5 |
| **Overall visual** | 6.5 | **7 / 10** |

---

## Re-score by control checklist (2026-12-20, about 11:05 IST)

New method (Aman): for each screen, list what the leader's real screen has, then mark ours. ✓ = has it at equal quality, ½ = has a weaker version, ✗ = missing, ? = couldn't verify. A screen missing core controls (select rows, bulk actions, sort, filter, saved views, or drag on boards) is capped at 4. Earlier 5-7 scores were mostly visual and overrated function. These replace them.

Our controls were inventoried on the live build with a script that listed every button, select, checkbox and sortable header per page, then checked by eye.

### Contacts vs HubSpot Contacts: **2/10**
| HubSpot control | Ours |
|---|---|
| Row checkboxes + select all | ✗ (0 checkboxes) |
| Bulk actions (assign owner, edit field, add to list, delete, create task) | ✗ |
| Saved view tabs + "Add view" | ✗ |
| Quick filters (owner, create date, last activity, lead status) | ½ only "All types" |
| Advanced filters (AND/OR builder) | ✗ |
| Sort by any column | ✗ (0 sortable headers) |
| Edit columns | ✗ |
| Import / Export | ✗ |
| Pagination + per-page | ✗ |
| Search | ✓ |
| Preview side panel / hover actions | ✗ |
| Click-to-call phone | ✓ |

### Leads list vs HubSpot / Zoho Leads: **5/10**
| Control | Ours |
|---|---|
| Row checkboxes + select all | ✓ |
| Bulk assign / status / priority / delete | ✓ |
| Bulk add tag, send email/WhatsApp, add to sequence | ✗ |
| Saved views | ½ 6 fixed views, can't save your own |
| Quick filters | ✓ status, source, owner, priority, follow-up, requirement, added, city |
| Advanced AND/OR filter builder, filter count, "Clear all" | ✗ |
| Sort by any column | ½ only Name, Next follow-up, Added (3 of 10) |
| Edit columns | ✓ |
| Import / Export | ✓ |
| Pagination + per-page | ✓ |
| Inline edit in the table | ✗ |
| Preview side panel | ✗ |

### Pipeline board vs Pipedrive / HubSpot deals: **4/10**
| Control | Ours |
|---|---|
| Drag card between stages | ? (my drag attempts didn't take; needs a hand test) |
| Won / Lost drop zones while dragging | ? |
| Column total value | ✓ |
| Column weighted value | ✗ (only overall) |
| Card: next activity status icon (overdue / none / scheduled) | ✗ |
| Card: rotting / days-in-stage | ½ text "New in stage today", no colour on aging |
| Filters + saved filters | ½ owner, source, booking. Can't be saved |
| Board / list / forecast views | ✓ |
| Sort deals inside a stage | ✗ |
| Quick add in column | ✓ |
| Multiple pipelines + switcher | ✓ |
| List view sortable columns | ✓ (6) |
| Bulk edit in list view | ✗ (0 checkboxes) |

### Tasks vs Jira board: **4/10**
| Control | Ours |
|---|---|
| Board / list / calendar | ✓ |
| Drag to change status / reorder | ? |
| Quick filters (avatars, labels, "only my issues") | ½ dropdowns, no avatar row |
| Swimlanes / group by (assignee, priority, project) | ✗ |
| Inline create in column | ✓ |
| Card: key, priority, due, checklist, comments count, assignee | ✓ |
| Card: labels shown | ✗ |
| Subtasks / linked tasks | ✗ |
| Bulk change in list view | ✗ (0 checkboxes) |
| List sort | ✓ (6 columns) |
| Edit columns (statuses) | ✓ (arrows, no drag) |
| Detail popup: description, checklist, attachments, comments, @mention, history, watchers | ✓, but history logs only "created" |
| WIP limits, column collapse | ✗ |

### Lead / deal record vs Salesforce / HubSpot record: **5/10**
| Control | Ours |
|---|---|
| Stage path with "Mark stage as complete" | ✓ on deals. Leads have the path but no button |
| Highlights panel with key fields | ✓ |
| Tabs (overview, related, activity, documents) | ✓ |
| Activity composer on the record (log call, note, email, task) | ✗ (actions are buttons that leave the page) |
| Activity timeline with filters | ½ list only, no filter by type |
| Inline edit of a field (click the value) | ✗ (Edit button opens a form) |
| Related lists with counts (contacts, quotations, files) | ½ tabs, no counts except Activity |
| Follow / followers | ✗ |
| Duplicate detection / merge | ✗ |

### Invoices list vs Zoho Books: **3/10**
| Control | Ours |
|---|---|
| Status tabs | ✓ |
| Search | ✓ |
| Row checkboxes + bulk (send reminder, mark sent, print/PDF, export, delete) | ✗ |
| Sort by column | ✗ |
| Period filter (this month, quarter, custom) | ✗ |
| Custom views | ✗ |
| Export list | ½ "Sales register (CSV)" only |
| Pagination | ✗ |
| Summary cards (receivable, overdue) | ✓ |

### Invoice detail vs Zoho Books: **5/10**
✓ print-ready preview, record payment with TDS, credit notes, client link, WhatsApp, More menu. ✗ email send, scheduled automatic reminders, attachments, comments/history panel, clone, payment link (bank details not set). ½ status shown, no audit trail.

### Other lists (Projects, Purchase, Quotations, Documents, Site visits): **2-3/10**
Each has search and status tabs or one select, and nothing else: 0 checkboxes, 0 sortable headers, no column edit, no export, no saved views. Quotations has no "New quotation" button. Site visits has no table at all (cards with Today / Upcoming / Past). Documents shows a "PNG" text badge instead of thumbnails.

### Calendar vs Google Calendar: **4/10**
✓ day / week / month / agenda / team views, layer toggles (meetings, visits, tasks, follow-ups, stages, deliveries), new meeting, repeat. ✗ clicking a slot ignores the clicked time (R22). ? drag to move. ✗ mini month navigator, custom repeat (weekdays, end date), guest invites with RSVP, video link. ✗ week header not sticky (R22).

### Dashboard vs HubSpot dashboards: **3/10**
✓ 4 KPI cards, leads-per-week chart, source breakdown, pipeline by stage, today, new leads. ✗ choose date range, add/remove/resize widgets, multiple dashboards, click a chart to drill into the records, compare to the previous period. Data contradiction: Won ₹4.8 L vs Booked ₹2.4 L (R25).

### Revised overall: **3.5/10 for function against the leaders**
Visual polish (R25: 7) is now well ahead of control depth. The gap the leaders would show in a side-by-side: no row selection or bulk actions anywhere except Leads, no sortable columns on 8 of 11 lists, no saved custom views, no advanced filter builder, no inline editing, and no activity composer on records.
