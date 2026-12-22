# Site visits with no signal: how the leaders do it

22 December 2026. Leaders: CompanyCam (offline photo queue), magicplan (measurements offline), Procore (offline items). Builds on [site-visits.md](site-visits.md) sections 4.20, 6.3 and SIT-175 to SIT-185, whose screenshots are figs 124 to 127, and on [site-visit-capture.md](site-visit-capture.md).

## What the leaders do

| Behaviour | Leader | Evidence |
|---|---|---|
| Home says "You seem to be offline" with "n items waiting to upload" and View | CompanyCam | site-visits fig 124 |
| "Upload Status" list: each item with its state ("Upload failed. Waiting to retry"), a retry icon and a save-to-device icon | CompanyCam | fig 126 |
| Queue menu: Retry All, Save All, Delete All | CompanyCam | fig 127 |
| Photos, videos, clock in and out, and checklists already opened work offline | CompanyCam | U-39 |
| Warns that deleting the app loses what has not been sent | CompanyCam | U-40 |
| Changes stay on the device until the connection is back; two people should not edit the same part at once | magicplan | site-visits 4.20 |
| Only projects marked as favourite are kept offline | magicplan | site-visits 4.20 |
| A check mark shows which items are ready offline | Procore | projects.md PRJ-117 |

## Where the leaders fall short for this trade

- magicplan has no answer when two people edit the same project. We compare each field with what the person saw when they changed it: different fields merge, and the same field asks the person which value to keep.
- CompanyCam and magicplan make the person choose what to keep offline. Today's and tomorrow's visits are downloaded without asking.

## What ArchCRM builds

- [ ] **OFF-01** Check-in and check-out work with no signal, with the time and place taken when the person pressed the button, not when it was sent.
- [ ] **OFF-02** Rooms, sizes, openings and fittings can be added, changed and deleted with no signal, including fittings on a room that has not been sent yet.
- [ ] **OFF-03** Visit notes, checklists, voice notes, photos, videos and 360 photos are saved on the phone with no signal.
- [ ] **OFF-04** Everything captured shows on the visit at once, marked Waiting to send, Sending or Not sent.
- [ ] **OFF-05** A bar on every page says there is no signal and how many items wait, with View.
- [ ] **OFF-06** The Waiting to send list names each item, its visit, when it was saved, its state and the reason it failed, with Try again, Save to phone (files) and Delete, and Try all again.
- [ ] **OFF-07** Items are written to the phone before anything is sent, so closing the app at any moment loses nothing. A voice note is saved while it is being recorded.
- [ ] **OFF-08** Every item has its own number that the server remembers, so a retry after a lost answer is never saved twice.
- [ ] **OFF-09** Waiting items send by themselves when the signal is back, in order. One failed item does not hold up unrelated ones.
- [ ] **OFF-10** If someone else changed the same thing, the person sees both values and chooses Keep mine or Keep theirs. Nothing is overwritten silently.
- [ ] **OFF-11** If the visit was cancelled, finished or deleted meanwhile, the person is told and nothing captured is thrown away until they delete it.
- [ ] **OFF-12** Visits for today and tomorrow are downloaded in advance; a visit that is not on the phone says so.
- [ ] **OFF-13** A full phone says the item was not saved. It never pretends.
- [ ] **OFF-14** Signing out with items waiting warns first. One person's items are never sent as another person.
