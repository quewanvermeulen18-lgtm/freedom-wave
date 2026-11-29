# Testing checklist

## Automated (run before each deploy)

| Command | Covers |
| --- | --- |
| `npm run build` | TypeScript type-check + production build |
| `npm test` | Validation, SA phone numbers, IDs/referral codes, booking slot rules, sitemap (22 tests) |
| `npm run test:rls` | Row Level Security: what visitors, customers and admins can read or change directly (12 tests) |
| `npm run test:e2e` | Browser tests against a local Supabase: registration + email confirmation, referral attribution, bookings, admin workflow, SEO |

The last two need Docker and the local stack: `npm run db:start` (and `npx playwright install chromium` once).
GitHub Actions runs all of these on every pull request (`.github/workflows/ci.yml`).

## Manual check on the live site (≈30 minutes)

Use a phone for at least half of these.

### Public website
- [ ] Home page loads quickly. Header menu opens and closes on a phone.
- [ ] Every page in the menu and footer opens (no 404s).
- [ ] Your contact number, WhatsApp, email and social links appear correctly (set in Admin › Settings).
- [ ] The Packages page shows only the packages you added, with correct prices.
- [ ] The Coverage page shows only published areas. Each area page opens.

### Customer account
- [ ] Register with all fields. The confirmation email arrives (check spam).
- [ ] Before confirming, logging in says to confirm your email first.
- [ ] After clicking the link: the dashboard shows the customer ID (FW-…) and referral code (FWAVE…).
- [ ] Copy link works. WhatsApp opens with the prepared message. Facebook share opens.
- [ ] Edit profile and save. Change email (a confirmation email arrives). Change password.
- [ ] Log out, then use "Forgot password" and reset it.
- [ ] Request account deletion, then cancel it.

### Referral → lead → booking
- [ ] In a private/incognito window, open your referral link `/ref/FWAVE…`. It says "Referral code … applied".
- [ ] Click around (About, Packages), then go to Check Availability and submit the form.
- [ ] The "You're One Step Closer to Better Internet!" pop-up appears.
- [ ] **Not right now**: you see "No problem!" and a WhatsApp button. In Admin › Leads the status is *Interested - No Booking Yet*.
- [ ] Repeat with a different person and choose **Yes**. Pick a date and time, confirm the address, and submit. You get an FWB-… number and the "request" wording.
- [ ] With "Tests per slot" set to 1, that same time is no longer selectable for the next visitor.
- [ ] Submit the form using the referrer's own email or phone. The lead is saved but **not** attributed (Admin › Leads shows "Self-referral blocked").
- [ ] The referrer's dashboard › My referrals shows the new person as "First-name S." with no contact details.

### Admin
- [ ] Overview numbers and charts look right.
- [ ] Leads: search, each filter, CSV export, change status (check the history entry), add a note, assign to staff.
- [ ] Bookings: confirm, reschedule, mark completed, add technician notes, cancel.
- [ ] Set a referred lead to **Installed**. With rewards enabled, an *Eligible* reward appears under Referral analytics and on the customer's dashboard.
- [ ] Customers: open a profile, suspend (the customer can no longer log in and their referral link shows "not valid"), then re-activate.
- [ ] Settings changes show on the website straight away.
- [ ] Notifications shows events as *skipped* (until a provider is connected).
- [ ] A normal customer account visiting `/admin` cannot get in.

### SEO
- [ ] `https://yourdomain/sitemap.xml` lists your pages and published areas only.
- [ ] `https://yourdomain/robots.txt` shows your sitemap URL.
- [ ] Google's Rich Results Test (<https://search.google.com/test/rich-results>) on the home page and one area page detects LocalBusiness/FAQ.
- [ ] Search Console property verified and sitemap submitted.
