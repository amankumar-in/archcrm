# Map view of leads, site visits and projects

22 December 2026. Leaders: Zoho CRM (map view), HubSpot (map index view), CompanyCam (project map), Procore (portfolio map). Scope: one map where a firm sees its leads, site visits and projects, finds what is near, and opens or navigates to it.

## Sources checked

| Source | What it confirmed |
|---|---|
| https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/map-view | Pins, left list with extra fields, records without coordinates kept in the list to be fixed, "Drop a pin", Nearby filter with radius, records at one address grouped, directions, phone app |
| https://knowledge.hubspot.com/records/use-the-map-index-view | Numbered clusters, "Search this area", filter for records with or without an address, list panel that can be closed, 500 record limit |
| https://help.companycam.com/en/articles/6828345-how-to-use-the-project-map | One pin for each project, a card on tap (slides up on phones), filters by date, people and label |
| Procore portfolio map (help centre) | A project needs an address or city before it shows |
| https://openfreemap.org/quick_start/ and /tos/ | Free, no key, commercial use allowed, no promise of uptime, attribution required, can be self-hosted |
| https://operations.osmfoundation.org/policies/nominatim/ | No autocomplete, no bulk look-ups, one request a second |
| MapLibre GL JS documentation | GeoJSON clustering, cluster expansion zoom, attribution control |

## Decisions for ArchCRM

- **Map:** MapLibre with OpenFreeMap tiles. No key, no bill. Moving to Google or a self-hosted copy later changes one file (`web/src/lib/map-style.ts`).
- **Client addresses are never sent to an address look-up service.** A position comes from, in this order: a pin someone set; the coordinates in the Google Maps link on the visit; the GPS of the visit's check-in. A lead without its own pin uses its latest visit; a project uses its own visits, then its lead's.
- **Short Google links** (maps.app.goo.gl) hold no coordinates. The server follows the link's redirects on Google's own hosts only and reads the coordinates from the final address. A link that names a place without coordinates leaves the record off the map until someone sets a pin.
- **Borders:** country, state and disputed boundary lines and the country and state names are left out, because map data drawn outside India shows India's borders differently from the Survey of India. City, area and road names stay.
- A city alone is not a position. A pin in the middle of Pune for a client in Pune would be wrong, so such a lead is listed as "Not on the map yet".

## Checklist

| ID | Behaviour |
|---|---|
| MAP-01 | Map in the menu under Projects, and a Map button on site visits and on the day route. People without permission for any of the three kinds do not see it. |
| MAP-02 | Three switches: Leads, Site visits, Projects. Only those the person may see. The choice stays in the address, so a link opens the same map. |
| MAP-03 | Pins differ by colour and letter, so kind is never shown by colour alone. |
| MAP-04 | Close pins join into a numbered group; pressing it zooms in. Records at exactly one place open as a list. |
| MAP-05 | Pressing a pin opens a card: name, number, status, address, who has it, time for a visit; buttons Open, Call, Directions. On a phone it slides up from the bottom. |
| MAP-06 | A list beside the map shows what is in view and changes as the map moves. Pressing a row goes to its pin. |
| MAP-07 | Filters: person, open only or everything, visit dates (today, next 7 days, all), and search by name or address. |
| MAP-08 | Near me: asks for the phone's location, draws a circle (5, 10, 20 or 50 km), lists what is inside with distance, nearest first. |
| MAP-09 | "Not on the map yet" lists records without a position, each with Set on map. |
| MAP-10 | Set on map: press the map, drag the pin, use my location, or paste a Google Maps link. Remove pin goes back to the automatic position. |
| MAP-11 | Setting a position needs edit permission on that kind of record. |
| MAP-12 | A person sees only the records their role lets them see. |
| MAP-13 | If the map picture cannot load, the list still works and says so. |
| MAP-14 | Dark theme uses the dark map. |
| MAP-15 | Erasing a person's data removes the positions of their leads, visits and projects; the privacy download includes them. |
| MAP-16 | Leads, visits and project pages have Show on map when they have a position, and Set on map when they do not. |

## Left out, and why

- Address suggestions while typing: needs a paid service or one whose rules forbid it.
- Territory drawing and routes on the map: the day route already opens in Google Maps.
