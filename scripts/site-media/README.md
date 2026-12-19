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
4. Tour video: `node record-tour.cjs <password> <kavyaLeadId>` records each scene with Playwright,
   the narration in `narration.json` is generated with ElevenLabs (voice "Vidhita",
   `eleven_multilingual_v2`), and `python3 build-tour.py` joins scenes, voiceover, title cards and
   writes the captions file (`archcrm-tour.en.vtt`).

Needs Node 22+, Playwright (`playwright-core`), ffmpeg and cwebp.
