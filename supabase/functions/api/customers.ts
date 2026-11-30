import { formatCustomerId, formatReferralCode, type RegistrationInput } from '../_shared/domain.ts';
import { cleanText, isValidEmail, normalizeEmail, normalizeSaPhone, sanitizeAddress, validateRegistration } from '../_shared/validation.ts';
import { asJson, assertHuman, authAdmin, firstErrorMessage, HttpError, logActivity, queueNotification, randomToken, rateLimit, requireAuth, sql, type Ctx } from './lib.ts';

type RegistrationData = Partial<RegistrationInput> & { marketingConsent?: boolean; popiaConsent?: boolean };

/**
 * Creates the customer profile and allocates a sequential customer ID and a unique, permanent referral code.
 * Called once the visitor has confirmed their email and logged in. The registration details come from the form
 * (or, if the form data is not available any more, from what was saved with the sign-up).
 * Safe to call more than once: an existing profile is returned unchanged.
 */
export async function completeRegistration(ctx: Ctx) {
  const { uid, email } = requireAuth(ctx);
  if (!email) throw new HttpError('failed-precondition', 'Your account needs an email address.');
  const [existing] = await sql`select customer_id, referral_code from customers where uid = ${uid}`;
  if (existing) return { customerId: existing.customerId, referralCode: existing.referralCode, created: false };

  const fromForm = ctx.data && typeof ctx.data.firstName === 'string';
  const input = (fromForm ? ctx.data : ctx.caller!.metadata) as RegistrationData;
  const errors = validateRegistration(input);
  if (Object.keys(errors).length) throw new HttpError('invalid-argument', firstErrorMessage(errors));
  if (input.popiaConsent !== true) throw new HttpError('invalid-argument', 'Please accept the privacy notice to create an account.');
  await rateLimit(`register:${uid}`, 10, 3600);

  const out = await sql.begin(async (tx) => {
    // Serialise concurrent calls for the same user.
    await tx`select pg_advisory_xact_lock(hashtext(${uid}))`;
    const [again] = await tx`select customer_id, referral_code from customers where uid = ${uid}`;
    if (again) return { customerId: again.customerId, referralCode: again.referralCode, created: false };
    const [{ n }] = await tx`select nextval('customer_number_seq')::int as n`;
    let referralCode = formatReferralCode(n);
    const [taken] = await tx`select 1 from referral_codes where code = ${referralCode}`;
    if (taken) referralCode = `${referralCode}${randomToken(3).replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase()}`;
    const customerId = formatCustomerId(n);
    await tx`insert into referral_codes ${tx({ code: referralCode, uid, customerId, active: true })}`;
    await tx`insert into customers ${tx({
      uid,
      customerId,
      referralCode,
      firstName: cleanText(input.firstName, 60),
      surname: cleanText(input.surname, 60),
      email,
      phone: normalizeSaPhone(cleanText(input.phone, 30)),
      address: asJson(sanitizeAddress(input)),
      accountStatus: 'active',
      popiaConsentAt: new Date(),
      marketingConsent: input.marketingConsent === true,
    })}`;
    return { customerId, referralCode, created: true };
  });
  if (out.created) await logActivity(uid, 'registered');
  return out;
}

/** Customers update their own profile. Customer ID, referral code, status and statistics can never be changed here. */
export async function updateProfile(ctx: Ctx) {
  const { uid, email } = requireAuth(ctx);
  const input = ctx.data as RegistrationData;
  const errors = validateRegistration(input);
  if (Object.keys(errors).length) throw new HttpError('invalid-argument', firstErrorMessage(errors));
  await rateLimit(`profile:${uid}`, 20, 3600);
  const [u] = await sql`select account_status from customers where uid = ${uid}`;
  if (!u) throw new HttpError('not-found', 'Profile not found. Please finish registration first.');
  if (u.accountStatus === 'suspended') throw new HttpError('permission-denied', 'This account is suspended.');
  await sql`update customers set ${sql({
    firstName: cleanText(input.firstName, 60),
    surname: cleanText(input.surname, 60),
    phone: normalizeSaPhone(cleanText(input.phone, 30)),
    address: asJson(sanitizeAddress(input)),
    // The login email is managed by Supabase Auth (with confirmation); keep the profile copy in sync with it.
    ...(email ? { email } : {}),
    ...(typeof input.marketingConsent === 'boolean' ? { marketingConsent: input.marketingConsent } : {}),
    updatedAt: new Date(),
  })} where uid = ${uid}`;
  await logActivity(uid, 'profile_updated');
  return { ok: true };
}

/** Customer shared their referral link (WhatsApp or copied it). Counted so the admin can see who is sharing. */
export async function trackShare(ctx: Ctx) {
  const { uid } = requireAuth(ctx);
  const channel = ctx.data?.channel === 'whatsapp' ? 'whatsapp' : ctx.data?.channel === 'copy' ? 'copy' : null;
  if (!channel) throw new HttpError('invalid-argument', 'Unknown share option.');
  await rateLimit(`share:${uid}`, 60, 3600);
  const [u] = await sql`update customers set share_count = share_count + 1, last_shared_at = now()
    where uid = ${uid} and account_status = 'active' returning uid`;
  if (u) await logActivity(uid, 'link_shared', { channel });
  return { ok: true };
}

/** POPIA: a customer can ask for their account and personal information to be deleted. An admin completes the request. */
export async function requestAccountDeletion(ctx: Ctx) {
  const { uid } = requireAuth(ctx);
  const reason = cleanText(ctx.data?.reason, 500);
  await rateLimit(`deletion:${uid}`, 5, 86400);
  const [u] = await sql`update customers set account_status = 'deletion_requested',
      deletion_request = ${asJson({ reason, requestedAt: new Date().toISOString() })}, updated_at = now()
    where uid = ${uid} returning customer_id`;
  if (!u) throw new HttpError('not-found', 'Profile not found.');
  await logActivity(uid, 'deletion_requested', { reason });
  await queueNotification({ event: 'account.deletion_requested', audience: 'admin', refs: { uid }, summary: `Account deletion requested by ${u.customerId}` });
  return { ok: true };
}

/** Lets a customer withdraw a deletion request they made by mistake. */
export async function cancelAccountDeletion(ctx: Ctx) {
  const { uid } = requireAuth(ctx);
  const [u] = await sql`update customers set account_status = 'active', deletion_request = null, updated_at = now()
    where uid = ${uid} and account_status = 'deletion_requested' returning uid`;
  if (u) await logActivity(uid, 'deletion_cancelled');
  return { ok: true };
}

/** Suspended users cannot sign in (their login is banned until re-activated). */
export async function setAuthBanned(uid: string, banned: boolean) {
  await authAdmin(`users/${uid}`, { method: 'PUT', body: JSON.stringify({ ban_duration: banned ? '876000h' : 'none' }) });
}

/** Public contact form. */
export async function submitContactMessage(ctx: Ctx) {
  const d = ctx.data;
  assertHuman(d);
  await rateLimit(`contact:${ctx.ipHash}`, 5, 3600);
  const name = cleanText(d.name, 100);
  const email = normalizeEmail(cleanText(d.email, 254));
  const phoneRaw = cleanText(d.phone, 30);
  const message = typeof d.message === 'string' ? d.message.replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, 2000) : '';
  if (name.length < 2) throw new HttpError('invalid-argument', 'Please enter your name.');
  if (!isValidEmail(email)) throw new HttpError('invalid-argument', 'Please enter a valid email address.');
  if (phoneRaw && !normalizeSaPhone(phoneRaw)) throw new HttpError('invalid-argument', 'Please enter a valid South African phone number.');
  if (message.length < 10) throw new HttpError('invalid-argument', 'Please tell us a little more.');
  if (d.popiaConsent !== true) throw new HttpError('invalid-argument', 'Please consent so we can respond to your message.');
  const [m] = await sql`insert into messages ${sql({ name, email, phone: phoneRaw ? normalizeSaPhone(phoneRaw) : null, message, status: 'new', popiaConsentAt: new Date() })} returning id`;
  await queueNotification({ event: 'contact.message', audience: 'admin', refs: { messageId: m.id }, summary: `New contact message from ${name}` });
  return { ok: true };
}
