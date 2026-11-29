import { randomBytes } from 'node:crypto';
import { HttpsError, onCall } from 'firebase-functions/https';
import { REGION } from './config';
import { assertHuman, db, FieldValue, firstErrorMessage, ipHash, rateLimit, sha256 } from './util';
import { queueNotification } from './notifications';
import { REFERRAL_CODE_PATTERN, type LeadInput } from './shared/domain';
import { cleanText, normalizeEmail, normalizeSaPhone, sanitizeAddress, validateLead } from './shared/validation';

const LEAD_SOURCES = ['referral', 'website', 'homepage', 'packages', 'coverage', 'free-wifi-test', 'location-page', 'contact'] as const;

export function referredDisplayName(firstName: string, surname: string): string {
  return `${firstName} ${surname.charAt(0).toUpperCase()}.`;
}

/** Validates a referral code and returns the owner, or null when the code is unknown, inactive, or its owner is not active. */
export async function lookupReferrer(code: string | null | undefined) {
  if (!code || !REFERRAL_CODE_PATTERN.test(code)) return null;
  const codeSnap = await db.collection('referralCodes').doc(code).get();
  if (!codeSnap.exists || codeSnap.data()!.active !== true) return null;
  const uid = codeSnap.data()!.uid as string;
  const userSnap = await db.collection('users').doc(uid).get();
  if (!userSnap.exists || userSnap.data()!.accountStatus !== 'active') return null;
  const u = userSnap.data()!;
  return { uid, customerId: u.customerId as string, email: u.email as string, phone: u.phone as string, address: u.address as Record<string, string> };
}

/**
 * Called when someone opens a referral link (/ref/CODE).
 * Returns only whether the code is valid (never who owns it) and counts a link visit for the owner.
 */
export const resolveReferralCode = onCall({ region: REGION }, async (req) => {
  const code = cleanText((req.data as { code?: string } | undefined)?.code, 20).toUpperCase();
  await rateLimit(`resolve:${ipHash(req)}`, 60, 3600);
  const ref = await lookupReferrer(code);
  if (!ref) return { valid: false };
  // Count at most one visit per visitor per code per day.
  try {
    await rateLimit(`visit:${ipHash(req)}:${code}`, 1, 86400);
    await db.collection('users').doc(ref.uid).update({ 'stats.linkVisits': FieldValue.increment(1) });
  } catch {
    /* already counted today */
  }
  return { valid: true, code };
});

function newToken() {
  return randomBytes(24).toString('base64url');
}

/**
 * Public lead capture (availability check). Stores the lead, attributes it to the referring customer when a valid
 * referral code is supplied, and returns a one-time token the visitor's browser uses to book their free WiFi test.
 */
export const submitLead = onCall({ region: REGION }, async (req) => {
  const d = (req.data ?? {}) as Partial<LeadInput> & { hp?: string; elapsedMs?: number; source?: string; packageInterest?: string };
  assertHuman(d);
  const ip = ipHash(req);
  await rateLimit(`lead:${ip}`, 8, 3600);

  const errors = validateLead(d);
  delete errors.referralCode; // a bad referral code must never block a genuine enquiry; it is simply ignored
  if (Object.keys(errors).length) throw new HttpsError('invalid-argument', firstErrorMessage(errors));

  const firstName = cleanText(d.firstName, 60);
  const surname = cleanText(d.surname, 60);
  const email = normalizeEmail(cleanText(d.email, 254));
  const phone = normalizeSaPhone(cleanText(d.phone, 30))!;
  const address = sanitizeAddress(d);
  const code = typeof d.referralCode === 'string' ? d.referralCode.trim().toUpperCase() : null;
  const source = LEAD_SOURCES.includes(d.source as (typeof LEAD_SOURCES)[number]) ? d.source! : 'website';

  // ----- Referral attribution checks -----
  let referrer = await lookupReferrer(code);
  let referralNote: string | null = null;
  if (code && !referrer) referralNote = 'Invalid or inactive referral code was ignored';
  if (referrer) {
    const selfReferral =
      referrer.email === email || referrer.phone === phone || (req.auth && req.auth.uid === referrer.uid);
    if (selfReferral) {
      referralNote = 'Self-referral blocked';
      referrer = null;
    }
  }
  const sameAddressAsReferrer =
    !!referrer &&
    referrer.address?.street?.toLowerCase() === address.street.toLowerCase() &&
    referrer.address?.postalCode === address.postalCode;

  // ----- Duplicate detection -----
  const emailKey = `email_${sha256(email).slice(0, 40)}`;
  const phoneKey = `phone_${sha256(phone).slice(0, 40)}`;
  const [emailIdx, phoneIdx] = await Promise.all([
    db.collection('leadIndex').doc(emailKey).get(),
    db.collection('leadIndex').doc(phoneKey).get(),
  ]);
  const emailLead = emailIdx.data()?.leadId as string | undefined;
  const phoneLead = phoneIdx.data()?.leadId as string | undefined;

  const token = newToken();

  if (emailLead && emailLead === phoneLead) {
    // Same person enquiring again. Keep the original lead and its referral owner (attribution can never be changed).
    const leadRef = db.collection('leads').doc(emailLead);
    const existing = await leadRef.get();
    if (existing.exists) {
      await leadRef.update({
        tokenHash: sha256(token),
        repeatEnquiries: FieldValue.increment(1),
        lastEnquiryAt: FieldValue.serverTimestamp(),
        ...(d.marketingConsent === true ? { marketingConsent: true } : {}),
      });
      await leadRef.collection('history').add({
        type: 'repeat_enquiry',
        note: code && code !== existing.data()!.referralCode ? `Repeat enquiry (with different referral code ${code}, ignored)` : 'Repeat enquiry',
        at: FieldValue.serverTimestamp(),
        by: 'website',
      });
      const ex = existing.data()!;
      return {
        leadId: emailLead,
        leadToken: token,
        duplicate: true,
        bookingStatus: ex.bookingStatus,
        hasActiveBooking: ['Requested', 'Confirmed', 'Rescheduled'].includes(ex.bookingStatus),
      };
    }
  }

  const possibleDuplicateOf = emailLead || phoneLead || null;
  const counterRef = db.collection('counters').doc('leads');

  const leadId = await db.runTransaction(async (tx) => {
    const c = await tx.get(counterRef);
    const n = ((c.data()?.next as number | undefined) ?? 1);
    const id = `FWL-${String(n).padStart(6, '0')}`;
    tx.set(counterRef, { next: n + 1 }, { merge: true });
    const leadRef = db.collection('leads').doc(id);
    tx.create(leadRef, {
      leadId: id,
      firstName,
      surname,
      email,
      phone,
      address,
      suburbLower: address.suburb.toLowerCase(),
      referredByCustomerId: referrer?.customerId ?? null,
      referredByUid: referrer?.uid ?? null,
      referralCode: referrer ? code : null,
      source: referrer ? 'referral' : source,
      packageInterest: cleanText(d.packageInterest, 80) || null,
      leadStatus: 'New Lead',
      bookingStatus: 'None',
      installationStatus: 'Not Started',
      marketingConsent: d.marketingConsent === true,
      popiaConsentAt: FieldValue.serverTimestamp(),
      possibleDuplicateOf,
      sameAddressAsReferrer,
      referralNote,
      assignedTo: null,
      tokenHash: sha256(token),
      ipHash: ip,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    // Index for duplicate detection. Only set when not already pointing to an older lead.
    if (!emailLead) tx.set(db.collection('leadIndex').doc(emailKey), { leadId: id });
    if (!phoneLead) tx.set(db.collection('leadIndex').doc(phoneKey), { leadId: id });
    tx.set(leadRef.collection('history').doc(), {
      type: 'created',
      toStatus: 'New Lead',
      note: [referrer ? `Referred by ${referrer.customerId} (${code})` : null, referralNote, possibleDuplicateOf ? `Possible duplicate of ${possibleDuplicateOf}` : null]
        .filter(Boolean)
        .join('. ') || null,
      at: FieldValue.serverTimestamp(),
      by: 'website',
    });
    if (referrer) {
      // One referral record per lead (document ID = lead ID), so duplicates are impossible.
      tx.create(db.collection('referrals').doc(id), {
        referralId: id,
        referringUid: referrer.uid,
        referringCustomerId: referrer.customerId,
        referredLeadId: id,
        referralCode: code,
        referredName: referredDisplayName(firstName, surname),
        referralStatus: 'Enquiry Received',
        leadStatus: 'New Lead',
        bookingStatus: 'None',
        installationStatus: 'Not Started',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    return id;
  });

  await queueNotification({
    event: 'lead.created',
    audience: 'admin',
    refs: { leadId },
    summary: `New lead ${leadId} from ${address.suburb}${referrer ? ` (referred by ${referrer.customerId})` : ''}`,
  });

  return { leadId, leadToken: token, duplicate: false, referred: !!referrer };
});

/** Verifies the one-time token the visitor received when submitting the enquiry. */
export async function getLeadWithToken(leadId: unknown, token: unknown) {
  if (typeof leadId !== 'string' || !/^FWL-\d{6,}$/.test(leadId) || typeof token !== 'string' || token.length < 20) {
    throw new HttpsError('permission-denied', 'This enquiry could not be verified. Please submit the form again.');
  }
  const ref = db.collection('leads').doc(leadId);
  const snap = await ref.get();
  if (!snap.exists || snap.data()!.tokenHash !== sha256(token)) {
    throw new HttpsError('permission-denied', 'This enquiry could not be verified. Please submit the form again.');
  }
  return { ref, lead: snap.data()! };
}

/** Visitor chose "Not right now" on the free WiFi test question. */
export const declineBooking = onCall({ region: REGION }, async (req) => {
  const { leadId, leadToken } = (req.data ?? {}) as { leadId?: string; leadToken?: string };
  await rateLimit(`decline:${ipHash(req)}`, 20, 3600);
  const { ref, lead } = await getLeadWithToken(leadId, leadToken);
  if (lead.leadStatus === 'New Lead') {
    await ref.update({ leadStatus: 'Interested - No Booking Yet', updatedAt: FieldValue.serverTimestamp() });
    await ref.collection('history').add({ type: 'status', fromStatus: 'New Lead', toStatus: 'Interested - No Booking Yet', note: 'Visitor chose "Not right now" for the free WiFi test', at: FieldValue.serverTimestamp(), by: 'website' });
    if (lead.referredByUid) await db.collection('referrals').doc(leadId!).update({ leadStatus: 'Interested - No Booking Yet', updatedAt: FieldValue.serverTimestamp() });
  }
  return { ok: true };
});
