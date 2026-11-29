# Environment variables

## Website (`.env.production.local`, `.env.local` for development)

All website variables start with `VITE_`, which means they are bundled into the public website. **Only put public values here.**

| Variable | Required | Where to find it | Example |
| --- | --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | ✅ | Firebase › Project settings › Your apps › SDK config | `AIza…` |
| `VITE_FIREBASE_AUTH_DOMAIN` | ✅ | same | `freedom-wave-1a2b3.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ✅ | same | `freedom-wave-1a2b3` |
| `VITE_FIREBASE_STORAGE_BUCKET` | ✅ | same | `freedom-wave-1a2b3.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | ✅ | same | `1234567890` |
| `VITE_FIREBASE_APP_ID` | ✅ | same | `1:1234567890:web:abc123` |
| `VITE_FIREBASE_MEASUREMENT_ID` | optional | same (only if Google Analytics is enabled) | `G-XXXXXXX` |
| `VITE_SITE_URL` | ✅ | Your live web address, no trailing slash. Used for referral links, canonical URLs, robots.txt | `https://freedomwave.co.za` |
| `VITE_FUNCTIONS_REGION` | ✅ | Must match `REGION` in `functions/src/config.ts` and the region in `firebase.json` | `africa-south1` |
| `VITE_GOOGLE_SITE_VERIFICATION` | optional | Google Search Console › Add property › HTML tag › the `content="…"` value | `abc123…` |
| `VITE_USE_EMULATORS` | dev only | `true` to use the local Firebase emulators | `false` |

`.env.emulator` (committed) contains demo values for local testing with the emulators only.

## Cloud Functions (`functions/.env.<project-id>`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_EMAILS` | ✅ | Comma-separated emails allowed to claim admin access at `/admin/claim` (the email must be verified) |
| `SITE_URL` | ✅ | Public website address used by the sitemap |
| `IP_HASH_SALT` | ✅ | Long random string. Visitor IPs are hashed with it for rate limiting and never stored raw |

Changing any of these needs a redeploy: `npx firebase deploy --only functions`.

## Secrets for future messaging providers

When you connect WhatsApp, SMS or email (see [NOTIFICATIONS.md](NOTIFICATIONS.md)), store API keys as **Firebase secrets**, never in `.env` files or in the website:

```bash
npx firebase functions:secrets:set WHATSAPP_TOKEN
```

## Region

Everything uses **africa-south1** (Johannesburg). To use another region, change it in three places, then redeploy:

1. `functions/src/config.ts` › `REGION`
2. `firebase.json` › the `sitemap` rewrite `region`
3. `VITE_FUNCTIONS_REGION`
