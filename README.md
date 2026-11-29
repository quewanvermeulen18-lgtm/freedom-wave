# Freedom Wave

Customer acquisition, referral marketing, lead management and free WiFi test booking platform for the Freedom Wave internet service provider.

**Stack:** React 19 + TypeScript + Tailwind CSS 4 + Lucide icons (Vite) on Vercel, with Supabase for the database
(Postgres + Row Level Security), logins (Supabase Auth) and the server API (Edge Function).

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + publishable key (see docs/SETUP.md)
npm run dev                  # http://localhost:5173
```

The public website works before it is connected (it shows default content). Forms, accounts, referrals, bookings
and the admin dashboard need Supabase.

### Fully local (needs Docker)

```bash
cp supabase/functions/.env.example supabase/functions/.env
npm run db:start                 # local Postgres, Auth, email catcher (http://127.0.0.1:54324) and the api function
# put the printed API_URL and ANON_KEY into .env.local as VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm test` | Unit tests (validation, IDs, booking slots, sitemap) |
| `npm run db:start` / `db:stop` / `db:reset` | Local Supabase stack |
| `npm run test:rls` | Row Level Security tests (local stack) |
| `npm run test:e2e` | End-to-end browser tests (local stack) |
| `npm run sync:shared` | Copy `shared/` into the server API after changing it |

## Project layout

```
shared/                   Domain constants, validation and settings types (website + server)
src/                      React website, customer dashboard and admin dashboard
supabase/migrations/      Database tables, Row Level Security policies, daily clean-up job
supabase/functions/api/   Server API (Edge Function): all sensitive writes
api/sitemap.ts            /sitemap.xml (Vercel function)
```

## Business content

Nothing about packages, prices, speeds or coverage areas is hard-coded. All of it is managed in **Admin > Settings / Packages / Service areas**.

## Documentation

- [docs/SETUP.md](docs/SETUP.md): create the Supabase project and Vercel site (what you need and where to find it)
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): every environment variable and secret
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): how deploys work, database changes, Search Console
- [docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md): automated tests and a manual go-live checklist
- [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md): connecting WhatsApp, SMS or email
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): data model, security model, referral and lead workflow
