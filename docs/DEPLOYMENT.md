# Deployment

Do [SETUP.md](SETUP.md) first.

## First deployment

```bash
# 1. Install dependencies
npm install
npm install --prefix functions

# 2. Log in to Firebase (opens a browser)
npx firebase login

# 3. Check everything builds and the tests pass
npm run build
npm test

# 4. Deploy everything: security rules, indexes, Cloud Functions and the website
npx firebase deploy
```

The first deploy takes 5 to 10 minutes. Firebase may ask you to enable some Google Cloud APIs (Cloud Functions, Cloud Build, Artifact Registry, Cloud Scheduler, Eventarc). Answer **yes**. If it fails the first time while APIs are still switching on, wait two minutes and run it again.

When it finishes you'll see a **Hosting URL** like `https://freedom-wave-1a2b3.web.app`.

## Become the administrator

1. Open the website and **create an account** with an email that is listed in `ADMIN_EMAILS`.
2. Click the link in the verification email.
3. Go to `/admin`. You'll see **Administrator access**. Click **Activate admin access**.
4. In **Admin › Settings**, fill in your business details, contact numbers, booking hours, privacy details and (if you offer one) the referral reward.
5. In **Admin › Packages** and **Admin › Service areas**, add your real packages and verified coverage areas. Nothing about prices, speeds or coverage is pre-filled.
6. In **Admin › Team & admins**, add staff (for assigning leads) and any additional administrators.

## Custom domain {#custom-domain}

1. Firebase › Hosting › **Add custom domain** › enter `freedomwave.co.za` (and `www.` if you want both).
2. Add the DNS records Firebase shows at your domain registrar. SSL is issued automatically, usually within an hour.
3. Add the domain to Authentication › Settings › **Authorized domains**.
4. Make sure `VITE_SITE_URL` and `SITE_URL` use the final domain, then redeploy: `npm run build && npx firebase deploy`.

## Google Search Console and Analytics

1. <https://search.google.com/search-console> › Add property. **Domain** (DNS TXT record) is the most reliable. For the HTML-tag method, put the code in `VITE_GOOGLE_SITE_VERIFICATION` and redeploy.
2. Submit the sitemap: `https://yourdomain.co.za/sitemap.xml`.
3. Google Analytics 4: put the measurement ID (`G-…`) in Admin › Settings › SEO & analytics, or in `VITE_FIREBASE_MEASUREMENT_ID`. Analytics is never loaded on dashboard, admin or referral pages.

## Updating the site later

```bash
git pull
npm install && npm install --prefix functions
npm run build
npx firebase deploy                    # everything
npx firebase deploy --only hosting     # website only
npx firebase deploy --only functions   # server code only
npx firebase deploy --only firestore   # rules + indexes only
```

Content changes made in the admin dashboard (settings, packages, areas) go live immediately and need no deploy.

## Optional hardening

- **App Check** (reCAPTCHA Enterprise): adds bot protection to the public forms on top of the built-in honeypot, timing check and rate limits. Enable it in Firebase › App Check, then turn on enforcement for Cloud Functions.
- **Backups:** Firestore › Disaster recovery › schedule daily backups.
- **Alerts:** Cloud Monitoring alerts on function errors.

## Rollback

Firebase › Hosting › Release history › **Rollback** restores the previous website instantly. For functions, check out the previous commit and run `npx firebase deploy --only functions`.

## Known limitations

- The site is a single-page React app. Google renders JavaScript and indexes these pages, but some other crawlers only see the static `<title>` and description. If you need maximum non-Google SEO later, add pre-rendering for the public pages.
- Admin tables load the most recent 2,000 records. That's plenty for a growing ISP; beyond that, add server-side pagination.
- No WhatsApp, SMS or email provider is connected. Events are recorded and shown as "skipped" (see [NOTIFICATIONS.md](NOTIFICATIONS.md)).
