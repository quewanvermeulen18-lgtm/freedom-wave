# Architecture

```
Browser (React SPA on Vercel)
  ├─ reads directly from Supabase (Row Level Security decides what is visible):
  │    settings, active packages, published service_areas            → everyone
  │    own customers row, own referrals, own rewards                   → the logged-in customer
  │    everything                                                      → administrators (admins table)
  ├─ admins edit website content directly: settings, packages, service_areas, staff, message status
  └─ every other write goes through the server API: POST /functions/v1/api/<action>
        (Supabase Edge Function, supabase/functions/api, full database access, never in the browser)
        ├─ completeRegistration / updateProfile / requestAccountDeletion / cancelAccountDeletion
        ├─ resolveReferralCode / submitLead / declineBooking / submitContactMessage
        ├─ getAvailability / createBooking
        └─ claimAdmin / adminSetAdmin / adminUpdateLead / adminUpdateBooking / adminDeleteLead
           adminSetCustomerStatus / adminProcessDeletion / adminUpdateReward
Vercel function api/sitemap.ts → /sitemap.xml (published areas only)
pg_cron job (daily 02:00 SAST) → run_data_retention(): POPIA clean-up of old unconverted leads and rate-limit rows
```

Logins use Supabase Auth (email + password, email confirmation required). A customer's profile is created by
`completeRegistration` on their first login after confirming, from the details given at registration.

## Tables (supabase/migrations)

| Table | Key fields | Written by | Readable by |
| --- | --- | --- | --- |
| `customers` | uid, customer_id (FW-0001001…), referral_code (FWAVE1001…), names, email, phone, address, account_status, marketing_consent, link_visits | server | owner, admin |
| `referral_codes` | code → uid, active | server | nobody (server only) |
| `leads` | lead_id (FWL-000001…), contact details, address, referred_by_*, referral_code, source, lead/booking/installation status, flags, token_hash | server | admin |
| `lead_history` | lead_id, type, from/to status, note, by, at | server | admin |
| `referrals` | referral_id = lead_id, referring_uid, referred_name (first name + initial), statuses | server | referrer, admin |
| `bookings` | booking_id (FWB-000001…), lead_id, preferred date/time, notes, status | server | admin |
| `installations` | lead_id, installation_status, completed_at | server | admin |
| `rewards` | reward_id = lead_id, customer_uid, reward_type, reward_status | server | owner, admin |
| `service_areas`, `packages`, `settings` (`public`, `booking`) | website content | admin | public (published / active only) |
| `messages` | contact form | server; admin may change status only | admin |
| `notifications`, `audit_log`, `admins`, `staff` | | server / admin | admin |
| `lead_index`, `slot_counts`, `rate_limits`, `admin_allowlist` | internal | server | nobody |

IDs come from Postgres sequences. Booking capacity is enforced with row locks on `slot_counts`. Deleting a lead
cascades to its history, bookings, referral record and installation record, and a trigger releases any open slot.

## Referral attribution

1. `/ref/FWAVE1024` calls `resolveReferralCode`, which answers only valid/invalid (and counts one visit per visitor per day).
2. If valid, only the code is stored in the browser (localStorage + sessionStorage, 30 days).
3. Any enquiry form sends the stored code. `submitLead` re-validates it, checks the owner is active, blocks self-referrals
   (same email/phone, or the owner logged in), and writes the lead plus a single `referrals` row in one transaction.
4. Attribution is never changed afterwards. Repeat enquiries map to the original lead.
5. Rewards are created only by `applyLeadChange` when an admin sets the installation to Installed (and rewards are enabled).

## Lead workflow

New Lead → Contacted → Interested → (Interested - No Booking Yet) → Test Requested → Test Confirmed → Test Completed →
Installation Pending → Installed, or Not Interested / Unreachable. Every change goes through `applyLeadChange`
(`supabase/functions/api/lib.ts`), which records who changed what and when.
