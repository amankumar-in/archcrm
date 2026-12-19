# ArchCRM

CRM and light ERP for interior designers, architects and design-build firms in India.
The full product plan is in the project's feature document; this repository starts with the foundation.

## What is here

| Folder | What it is |
| --- | --- |
| `web/` | React 18 + Vite + TypeScript app on the Atlassian Design System (`@atlaskit`). Installable PWA. |
| `admin/` | Platform admin for ArchCRM staff (firms, users, demo requests). Separate app, separate login. |
| `api/` | Node 22+ API: Fastify, Better Auth (email and password sessions), Drizzle ORM on Postgres. |

The two apps are deployed separately, the same way as sns.valy.in: two Railpack apps plus a Postgres database on Coolify.

### Foundation features

- **Accounts:** sign up, log in, log out, change name and password. Sessions last 30 days so site staff stay signed in on their phones.
- **Firms (workspaces):** each firm is a separate workspace. The person who signs up becomes its Owner. A user can belong to more than one firm and switch between them.
- **Users:** invite by email with a role. The invite is a link to share on WhatsApp or email (no email sending yet). Admins can change roles and deactivate users.
- **Roles and permissions:** six default roles (Owner, Admin, Sales, Designer, Site supervisor, Accounts), editable, plus custom roles. Each role has View/Create/Edit/Delete per module, record access (own, team or all records) and admin permissions such as "See cost prices and margins". The API checks every request against the role.
- **App shell:** side menu with Sales, Projects and site, and Finance sections; on phones a bottom tab bar (Home, Leads, Site visits, Tasks, More) and the menu as an overlay. Modules not built yet show a short "not available yet" page.
- **Theme:** ADS design tokens with ArchCRM's brand blue `#0C66E4` and IBM Plex Sans, light and dark mode (or match device).

## Styling rules

- Use Atlassian components first. Anything else is styled in the global stylesheets in `web/src/styles/` with ADS token variables (`var(--ds-…)`).
- No inline styles (`style=` is an ESLint error) and no raw colors or font families in CSS (Stylelint errors).
- Brand color and font are set once in `web/src/theme/brand.ts`.
- All user-facing text lives in `web/src/labels.ts`.

## Run locally

Needs Node 22+ and Postgres 14+.

```bash
createdb archcrm
cp api/.env.example api/.env   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm --prefix api install && npm --prefix web install
npm --prefix api run dev       # http://localhost:3000, runs migrations on start
npm --prefix web run dev       # http://localhost:5173, proxies /api to the API
```

Checks:

```bash
npm --prefix api run typecheck && npm --prefix api test   # tests use the archcrm_test database
npm --prefix web run lint && npm --prefix web run build
```

Database changes: edit `api/src/db/schema/*`, then `npm --prefix api run db:generate` and commit the new file in `api/drizzle/`. Migrations run automatically when the API starts.

## Deploy (Coolify)

| App | Base directory | Build | Start / serve | Port |
| --- | --- | --- | --- | --- |
| API | `/api` | `npm run build` | `npm start` | 3000 |
| Web | `/web` | `npm run build` | static, publish `/dist` | 80 |

API environment: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the API's public URL), `WEB_ORIGINS` (the web app's URL), `NODE_ENV=production`, `PORT=3000`.
Web build environment: `VITE_API_URL` (the API's public URL).

The web and API must share a parent domain (for example `archcrm.valy.in` and `archcrm-api.valy.in`) so the session cookie is sent with API calls.

Platform admin app: base directory `/admin`, static, publish `/dist`, build env `VITE_API_URL`. Set `ADMIN_ORIGIN` on the API to the admin app's URL.
Create or reset a platform admin inside the API container:

```bash
node dist/scripts/create-platform-admin.js --email you@example.com --name "Your Name"
```
