# Website media

Scripts that produce the screenshots and the narrated product tour used on the public website
(`web/public/site/`). Everything is captured from the real app running locally against a
throwaway demo firm, "Kaarigar Interiors", so the website always shows real screens.

Photos in `web/public/site/photos/` are from Pexels (free licence, commercial use allowed, no
attribution required). Each photo's source page and photographer are listed in
`web/src/site/content.ts`.

## Steps

1. Create an empty database (for example `archcrm_site`) and run the API against it on port 3100,
   and the web app on port 5174 with `/api` proxied to 3100.
2. Seed the demo firm (any long password, local only):
   `SITE_DEMO_PASSWORD=... node seed-demo-firm.mjs && SITE_DEMO_PASSWORD=... node seed-more.mjs`
   The first script prints the ids used by the next steps.
3. Screenshots (into `out/`): `SITE_DEMO_PASSWORD=... CH=<chrome-headless-shell> node screenshots.cjs <kavyaLeadId> <visitId>`. Shift today's follow-up times to later than now first, so "due today" and "overdue" agree.
   then convert to WebP at 1440 and 2400 px (desktop) and 390 and 780 px (phone) with `cwebp -q 86`.
   The Leads pictures on the homepage and product pages (`home/ui-lead`, `ui-board`, `ui-hero-board`) come from `leads-shots.mjs`,
   which runs against any local copy, fills its own demo firm and writes the WebP files itself; its first lines say how.
4. Tour video: `SITE_DEMO_PASSWORD=... CH=... node record-tour.cjs <kavyaLeadId> <visitId>` records the whole
   tour in one continuous session with the DevTools screencast, logging when each scene starts. `hidenav.js` hides menu links
   to unbuilt modules and `cursor.js` draws the pointer. The narration in `narration.json` is generated
   with ElevenLabs (voice "Vidhita", `eleven_multilingual_v2`) into `<scene>.mp3` plus `durations.json`.
   Turn the frames into `raw.mp4` and `raw-phone.mp4` with ffmpeg's concat demuxer, then
   `python3 build-tour.py` zooms each scene, fits it to its narration and writes `archcrm-tour.en.vtt`.

Daytime demo: run the API with `FAKE_NOW=2026-12-20T05:30:00Z NODE_OPTIONS="--require ./fakeclock.cjs"` and pass the same `FAKE_NOW` to the screenshot and tour scripts, so the app reads 11 am and follow-ups, visits and tasks can sit at normal working hours.

Needs Node 22+, Playwright (`playwright-core`), ffmpeg and cwebp.
