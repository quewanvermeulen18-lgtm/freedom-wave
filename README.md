# Freedom Wave

Customer acquisition, referral marketing, lead management and free WiFi test booking platform for the Freedom Wave internet service provider.

**Stack:** React 19 + TypeScript + Tailwind CSS 4 + Lucide icons (Vite), Firebase Authentication, Cloud Firestore, Cloud Functions and Hosting.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web-app config (see docs/SETUP.md)
npm run dev                  # http://localhost:5173

# or run everything locally against the Firebase emulators (needs Java 21):
npm run emulators            # terminal 1
npm run dev:emulator         # terminal 2
```

The public website works without Firebase (it shows default content). Forms, accounts, referrals, bookings and the admin dashboard need Firebase.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm test` | Unit tests (validation, IDs, booking slots) |
| `npm run test:rules` | Firestore security rules tests (emulator) |
| `npm run test:e2e` | End-to-end browser tests against the emulators |

## Project layout

```
shared/      Domain constants, validation and settings types used by both the website and Cloud Functions
src/         React website, customer dashboard and admin dashboard
functions/   Cloud Functions (secure server-side logic)
```

## Business content

Nothing about packages, prices, speeds or coverage areas is hard-coded. All of it is managed in **Admin > Settings / Packages / Service areas**.

## Documentation

- [docs/SETUP.md](docs/SETUP.md): create and configure the Firebase project (what credentials you need and where to find them)
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): every environment variable
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): deploy, become admin, custom domain, Search Console
- [docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md): automated tests and a manual go-live checklist
- [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md): connecting WhatsApp, SMS or email
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): data model, security model, referral and lead workflow
