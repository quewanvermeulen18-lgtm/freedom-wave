# Freedom Wave

Customer acquisition, referral marketing, lead management and free WiFi test booking platform for the Freedom Wave internet service provider.

**Stack:** React 19 + TypeScript + Tailwind CSS 4 + Lucide icons (Vite), Firebase Authentication, Cloud Firestore, Cloud Functions and Hosting.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web-app config (see docs/SETUP.md once available)
npm run dev                  # http://localhost:5173
```

The public website works without Firebase (it shows default content). Forms, accounts, referrals, bookings and the admin dashboard need Firebase.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm test` | Unit tests (validation, IDs, referral logic) |

## Project layout

```
shared/      Domain constants, validation and settings types used by both the website and Cloud Functions
src/         React website, customer dashboard and admin dashboard
functions/   Cloud Functions (secure server-side logic)
```

## Business content

Nothing about packages, prices, speeds or coverage areas is hard-coded. All of it is managed in **Admin > Settings / Packages / Service areas**.
