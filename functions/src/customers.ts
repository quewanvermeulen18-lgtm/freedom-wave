import { randomBytes } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { HttpsError, onCall } from 'firebase-functions/https';
import { REGION } from './config';
import { db, FieldValue, firstErrorMessage, rateLimit, requireAuth } from './util';
import { queueNotification } from './notifications';
import { formatCustomerId, formatReferralCode, type RegistrationInput } from './shared/domain';
import { cleanText, normalizeSaPhone, sanitizeAddress, validateRegistration } from './shared/validation';

const FIRST_CUSTOMER_NUMBER = 1001;

/**
 * Called by the website straight after Firebase Auth creates the account.
 * Creates the customer profile and securely allocates a sequential customer ID and a unique, permanent referral code.
 * Safe to call more than once: an existing profile is returned unchanged.
 */
export const completeRegistration = onCall({ region: REGION }, async (req) => {
  const { uid, email } = requireAuth(req);
  if (!email) throw new HttpsError('failed-precondition', 'Your account needs an email address.');
  const input = (req.data ?? {}) as Partial<RegistrationInput> & { marketingConsent?: boolean; popiaConsent?: boolean };
  const errors = validateRegistration(input);
  if (Object.keys(errors).length) throw new HttpsError('invalid-argument', firstErrorMessage(errors));
  if (input.popiaConsent !== true) throw new HttpsError('invalid-argument', 'Please accept the privacy notice to create an account.');
  await rateLimit(`register:${uid}`, 10, 3600);

  const userRef = db.collection('users').doc(uid);
  const counterRef = db.collection('counters').doc('customers');

  const result = await db.runTransaction(async (tx) => {
    const existing = await tx.get(userRef);
    if (existing.exists) {
      const d = existing.data()!;
      return { customerId: d.customerId as string, referralCode: d.referralCode as string, created: false };
    }
    const counter = await tx.get(counterRef);
    const n = Math.max(FIRST_CUSTOMER_NUMBER, (counter.data()?.next as number | undefined) ?? FIRST_CUSTOMER_NUMBER);
    let referralCode = formatReferralCode(n);
    const codeRef = db.collection('referralCodes').doc(referralCode);
    if ((await tx.get(codeRef)).exists) {
      // Should never happen with a sequential counter, but guarantee uniqueness regardless.
      referralCode = `${referralCode}${randomBytes(2).toString('hex').toUpperCase()}`;
    }
    const customerId = formatCustomerId(n);
    tx.set(counterRef, { next: n + 1 }, { merge: true });
    tx.set(db.collection('referralCodes').doc(referralCode), {
      uid,
      customerId,
      active: true,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(userRef, {
      uid,
      customerId,
      referralCode,
      firstName: cleanText(input.firstName, 60),
      surname: cleanText(input.surname, 60),
      email: email.toLowerCase(),
      phone: normalizeSaPhone(cleanText(input.phone, 30)),
      address: sanitizeAddress(input),
      accountStatus: 'active',
      popiaConsentAt: FieldValue.serverTimestamp(),
      marketingConsent: input.marketingConsent === true,
      stats: { referrals: 0, enquiries: 0, bookings: 0, installations: 0, rewards: 0 },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { customerId, referralCode, created: true };
  });
  return result;
});

/** Customers update their own profile. Customer ID, referral code, status and stats can never be changed here. */
export const updateProfile = onCall({ region: REGION }, async (req) => {
  const { uid, email } = requireAuth(req);
  const input = (req.data ?? {}) as Partial<RegistrationInput> & { marketingConsent?: boolean };
  const errors = validateRegistration(input);
  if (Object.keys(errors).length) throw new HttpsError('invalid-argument', firstErrorMessage(errors));
  await rateLimit(`profile:${uid}`, 20, 3600);
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Profile not found. Please finish registration first.');
  if (snap.data()!.accountStatus === 'suspended') throw new HttpsError('permission-denied', 'This account is suspended.');
  await ref.update({
    firstName: cleanText(input.firstName, 60),
    surname: cleanText(input.surname, 60),
    phone: normalizeSaPhone(cleanText(input.phone, 30)),
    address: sanitizeAddress(input),
    // The login email is managed by Firebase Auth (with verification); keep the profile copy in sync with it.
    ...(email ? { email: email.toLowerCase() } : {}),
    ...(typeof input.marketingConsent === 'boolean' ? { marketingConsent: input.marketingConsent } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

/** POPIA: a customer can ask for their account and personal information to be deleted. An admin completes the request. */
export const requestAccountDeletion = onCall({ region: REGION }, async (req) => {
  const { uid } = requireAuth(req);
  const reason = cleanText((req.data as { reason?: string } | undefined)?.reason, 500);
  await rateLimit(`deletion:${uid}`, 5, 86400);
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Profile not found.');
  await ref.update({
    accountStatus: 'deletion_requested',
    deletionRequest: { reason, requestedAt: FieldValue.serverTimestamp() },
    updatedAt: FieldValue.serverTimestamp(),
  });
  await queueNotification({ event: 'account.deletion_requested', audience: 'admin', refs: { uid }, summary: `Account deletion requested by ${snap.data()!.customerId}` });
  return { ok: true };
});

/** Lets a customer withdraw a deletion request they made by mistake. */
export const cancelAccountDeletion = onCall({ region: REGION }, async (req) => {
  const { uid } = requireAuth(req);
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (snap.data()?.accountStatus !== 'deletion_requested') return { ok: true };
  await ref.update({ accountStatus: 'active', deletionRequest: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

/** Keeps Auth and Firestore consistent if an admin suspends a user: suspended users cannot sign in. */
export async function setAuthDisabled(uid: string, disabled: boolean) {
  await getAuth().updateUser(uid, { disabled });
  if (disabled) await getAuth().revokeRefreshTokens(uid);
}
