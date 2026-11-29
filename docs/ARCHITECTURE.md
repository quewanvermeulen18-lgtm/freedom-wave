# Architecture

```
Browser (React SPA on Firebase Hosting)
  ├─ reads public config: settings/public, settings/booking, packages (active), serviceAreas (published)
  ├─ customers read their own users/{uid}, referrals (referringUid == uid), rewards (customerUid == uid)
  ├─ admins (custom claim admin + verified email) read everything, edit settings/packages/areas/staff
  └─ every sensitive write goes through Cloud Functions (callable, africa-south1)
        ├─ completeRegistration / updateProfile / requestAccountDeletion / cancelAccountDeletion
        ├─ resolveReferralCode / submitLead / declineBooking
        ├─ getAvailability / createBooking
        ├─ claimAdmin / adminSetAdmin / adminUpdateLead / adminUpdateBooking / adminDeleteLead
        ├─ adminSetCustomerStatus / adminProcessDeletion / adminUpdateReward
        ├─ submitContactMessage
        ├─ sitemap (HTTP, /sitemap.xml)
        ├─ dispatchNotification (Firestore trigger on notifications/*)
        └─ dataRetention (daily 02:00 SAST)
```

## Firestore collections

| Collection | Key fields | Written by | Readable by |
| --- | --- | --- | --- |
| `users/{uid}` | customerId, referralCode, firstName, surname, email, phone, address, accountStatus, marketingConsent, stats.linkVisits | functions | owner, admin |
| `referralCodes/{code}` | uid, customerId, active | functions | admin |
| `leads/{FWL-n}` | names, email, phone, address, referredByCustomerId/Uid, referralCode, source, leadStatus, bookingStatus, installationStatus, marketingConsent, assignedTo, flags, tokenHash | functions | admin |
| `leads/{id}/history` | type, fromStatus, toStatus, note, by, at | functions | admin |
| `referrals/{leadId}` | referringUid, referringCustomerId, referredLeadId, referralCode, referredName (first + initial), statuses | functions | referrer, admin |
| `bookings/{FWB-n}` | leadId, preferredDate, preferredTime, customerNotes, correctedAddress, bookingStatus, adminNotes, technicianNotes | functions | admin |
| `installations/{leadId}` | installationStatus, completedAt | functions | admin |
| `rewards/{leadId}` | customerUid, customerId, referralId, rewardType, rewardStatus | functions | owner, admin |
| `serviceAreas/{id}` | suburb, city, slug, coverageStatus, availableServices, published, seoTitle, seoDescription, localInfo, faqs | admin | public if published |
| `packages/{id}` | packageName, speed, monthlyPrice, description, features, active, sortOrder | admin | public if active |
| `settings/public` | business, contact, social, content, seo, legal, referral | admin | public |
| `settings/booking` | enabled, workingDays, timeSlots, capacityPerSlot, min/maxDaysAhead, blockedDates | admin | public |
| `messages`, `notifications`, `auditLog`, `staff`, `admins` | | functions / admin | admin |
| `counters`, `rateLimits`, `leadIndex`, `slotCounts` | internal | functions | nobody |

## Referral attribution

1. `/ref/FWAVE1024` calls `resolveReferralCode`, which answers only valid/invalid.
2. If valid, only the code is stored in the browser (localStorage + sessionStorage, 30 days).
3. Any enquiry form sends the stored code. `submitLead` re-validates it, checks the owner is active, blocks self-referrals (same email/phone, or the owner logged in), and writes the lead plus a single `referrals/{leadId}` document in one transaction.
4. Attribution is never changed afterwards. Repeat enquiries map to the original lead.
5. Rewards are created only by `applyLeadChange` when an admin sets the installation to Installed.

## Lead workflow

New Lead → Contacted → Interested → (Interested - No Booking Yet) → Test Requested → Test Confirmed → Test Completed → Installation Pending → Installed, or Not Interested / Unreachable. All changes go through `applyLeadChange` (functions/src/workflow.ts).
