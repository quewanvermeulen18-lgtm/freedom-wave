import { REFERRAL_CODE_PATTERN, type LeadInput } from '../_shared/domain.ts';
import { cleanText, normalizeEmail, normalizeSaPhone, sanitizeAddress, validateLead } from '../_shared/validation.ts';
import { asJson, assertHuman, firstErrorMessage, HttpError, logActivity, queueNotification, randomToken, rateLimit, sha256, sql, type Ctx, type Row } from './lib.ts';

const LEAD_SOURCES = ['referral', 'website', 'homepage', 'packages', 'coverage', 'free-wifi-test', 'location-page', 'contact'] as const;

export function referredDisplayName(firstName: string, surname: string): string {
  return `${firstName} ${surname.charAt(0).toUpperCase()}.`;
}

/** Validates a referral code and returns the owner, or null when the code is unknown, inactive, or its owner is not active. */
export async function lookupReferrer(code: string | null | undefined) {
  if (!code || !REFERRAL_CODE_PATTERN.test(code)) return null;
  const [r] = await sql`
    select c.uid, c.customer_id, c.email, c.phone, c.address
      from referral_codes rc join customers c on c.uid = rc.uid
     where rc.code = ${code} and rc.active and c.account_status = 'active'`;
  return r ? { uid: r.uid as string, customerId: r.customerId as string, email: r.email as string, phone: r.phone as string, address: (r.address ?? {}) as Record<string, string> } : null;
}

/**
 * Called when someone opens a referral link (/ref/CODE).
 * Returns only whether the code is valid (never who owns it) and counts a link visit for the owner.
 */
export async function resolveReferralCode(ctx: Ctx) {
  const code = cleanText(ctx.data?.code, 20).toUpperCase();
  await rateLimit(`resolve:${ctx.ipHash}`, 60, 3600);
  const ref = await lookupReferrer(code);
  if (!ref) return { valid: false };
  // Count at most one visit per visitor per code per day.
  try {
    await rateLimit(`visit:${ctx.ipHash}:${code}`, 1, 86400);
    await sql`update customers set link_visits = link_visits + 1 where uid = ${ref.uid}`;
    await logActivity(ref.uid, 'link_opened');
  } catch {
    /* already counted today */
  }
  return { valid: true, code };
}

/**
 * Public lead capture (availability check). Stores the lead, attributes it to the referring customer when a valid
 * referral code is supplied, and returns a one-time token the visitor's browser uses to book their free WiFi test.
 */
export async function submitLead(ctx: Ctx) {
  const d = ctx.data as Partial<LeadInput> & { hp?: string; elapsedMs?: number; source?: string; packageInterest?: string };
  assertHuman(d);
  await rateLimit(`lead:${ctx.ipHash}`, 8, 3600);

  const errors = validateLead(d);
  delete errors.referralCode; // a bad referral code must never block a genuine enquiry; it is simply ignored
  if (Object.keys(errors).length) throw new HttpError('invalid-argument', firstErrorMessage(errors));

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
    const selfReferral = referrer.email === email || referrer.phone === phone || ctx.caller?.uid === referrer.uid;
    if (selfReferral) {
      referralNote = 'Self-referral blocked';
      referrer = null;
    }
  }
  const sameAddressAsReferrer =
    !!referrer && referrer.address?.street?.toLowerCase() === address.street.toLowerCase() && referrer.address?.postalCode === address.postalCode;

  const emailKey = `email_${(await sha256(email)).slice(0, 40)}`;
  const phoneKey = `phone_${(await sha256(phone)).slice(0, 40)}`;
  const token = randomToken();
  const tokenHash = await sha256(token);

  const result = await sql.begin(async (tx) => {
    // Serialise enquiries from the same email so duplicates are detected reliably.
    await tx`select pg_advisory_xact_lock(hashtext(${emailKey}))`;
    const idx = await tx`select key, lead_id from lead_index where key in (${emailKey}, ${phoneKey})`;
    const emailLead = idx.find((r: Row) => r.key === emailKey)?.leadId as string | undefined;
    const phoneLead = idx.find((r: Row) => r.key === phoneKey)?.leadId as string | undefined;

    if (emailLead && emailLead === phoneLead) {
      // Same person enquiring again. Keep the original lead and its referral owner (attribution can never be changed).
      const [ex] = await tx`
        update leads set token_hash = ${tokenHash}, repeat_enquiries = repeat_enquiries + 1, last_enquiry_at = now(),
               marketing_consent = marketing_consent or ${d.marketingConsent === true}
         where lead_id = ${emailLead} returning referral_code, booking_status`;
      if (ex) {
        await tx`insert into lead_history ${tx({
          leadId: emailLead,
          type: 'repeat_enquiry',
          note: code && code !== ex.referralCode ? `Repeat enquiry (with different referral code ${code}, ignored)` : 'Repeat enquiry',
          by: 'website',
        })}`;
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
    const [{ n }] = await tx`select nextval('lead_number_seq')::int as n`;
    const id = `FWL-${String(n).padStart(6, '0')}`;
    await tx`insert into leads ${tx({
      leadId: id,
      firstName,
      surname,
      email,
      phone,
      address: asJson(address),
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
      popiaConsentAt: new Date(),
      possibleDuplicateOf,
      sameAddressAsReferrer,
      referralNote,
      tokenHash,
      ipHash: ctx.ipHash,
    })}`;
    // Index for duplicate detection. Only set when not already pointing to an older lead.
    if (!emailLead) await tx`insert into lead_index (key, lead_id) values (${emailKey}, ${id}) on conflict (key) do nothing`;
    if (!phoneLead) await tx`insert into lead_index (key, lead_id) values (${phoneKey}, ${id}) on conflict (key) do nothing`;
    await tx`insert into lead_history ${tx({
      leadId: id,
      type: 'created',
      toStatus: 'New Lead',
      note:
        [referrer ? `Referred by ${referrer.customerId} (${code})` : null, referralNote, possibleDuplicateOf ? `Possible duplicate of ${possibleDuplicateOf}` : null]
          .filter(Boolean)
          .join('. ') || null,
      by: 'website',
    })}`;
    if (referrer) {
      // One referral record per lead (primary key = lead ID), so duplicates are impossible.
      await tx`insert into referrals ${tx({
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
      })}`;
    }
    return { leadId: id, leadToken: token, duplicate: false, referred: !!referrer };
  });

  if (referrer && !result.duplicate) {
    await logActivity(referrer.uid, 'referral_received', { leadId: result.leadId, name: referredDisplayName(firstName, surname), suburb: address.suburb });
  }
  if (!result.duplicate) {
    await queueNotification({
      event: 'lead.created',
      audience: 'admin',
      refs: { leadId: result.leadId },
      summary: `New lead ${result.leadId} from ${address.suburb}${referrer ? ` (referred by ${referrer.customerId})` : ''}`,
    });
  }
  return result;
}

/** Verifies the one-time token the visitor received when submitting the enquiry. */
export async function getLeadWithToken(leadId: unknown, token: unknown): Promise<Row> {
  const denied = () => new HttpError('permission-denied', 'This enquiry could not be verified. Please submit the form again.');
  if (typeof leadId !== 'string' || !/^FWL-\d{6,}$/.test(leadId) || typeof token !== 'string' || token.length < 20) throw denied();
  const [lead] = await sql`select * from leads where lead_id = ${leadId}`;
  if (!lead || lead.tokenHash !== (await sha256(token))) throw denied();
  return lead;
}

/** Visitor chose "Not right now" on the free WiFi test question. */
export async function declineBooking(ctx: Ctx) {
  const { leadId, leadToken } = ctx.data as { leadId?: string; leadToken?: string };
  await rateLimit(`decline:${ctx.ipHash}`, 20, 3600);
  const lead = await getLeadWithToken(leadId, leadToken);
  if (lead.leadStatus === 'New Lead') {
    await sql.begin(async (tx) => {
      await tx`update leads set lead_status = 'Interested - No Booking Yet', updated_at = now() where lead_id = ${leadId!}`;
      await tx`insert into lead_history ${tx({ leadId: leadId!, type: 'status', fromStatus: 'New Lead', toStatus: 'Interested - No Booking Yet', note: 'Visitor chose "Not right now" for the free WiFi test', by: 'website' })}`;
      if (lead.referredByUid) await tx`update referrals set lead_status = 'Interested - No Booking Yet', updated_at = now() where referral_id = ${leadId!}`;
    });
  }
  return { ok: true };
}
