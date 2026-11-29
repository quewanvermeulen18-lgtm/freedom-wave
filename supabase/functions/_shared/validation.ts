// GENERATED from /shared by scripts/sync-shared.mjs. Do not edit here; edit /shared and run `npm run sync:shared`.
import { REFERRAL_CODE_PATTERN, type Address, type LeadInput, type RegistrationInput } from './domain.ts';

export type FieldErrors = Partial<Record<string, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[\p{L}][\p{L}\p{M}' .-]{0,59}$/u;
const POSTAL_RE = /^[0-9]{4}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normalises South African phone numbers to E.164 (+27XXXXXXXXX).
 * Accepts 0821234567, 082 123 4567, +27 82 123 4567, 27821234567.
 * Returns null when the number is not a valid SA mobile/landline length.
 */
export function normalizeSaPhone(raw: string): string | null {
  const digits = raw.replace(/[^0-9+]/g, '');
  let national: string;
  if (digits.startsWith('+27')) national = digits.slice(3);
  else if (digits.startsWith('0027')) national = digits.slice(4);
  else if (digits.startsWith('27') && digits.length === 11) national = digits.slice(2);
  else if (digits.startsWith('0')) national = digits.slice(1);
  else return null;
  if (!/^[1-9][0-9]{8}$/.test(national)) return null;
  return `+27${national}`;
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email.trim());
}

export function cleanText(value: unknown, max = 120): string {
  if (typeof value !== 'string') return '';
  // strip control characters and angle brackets; collapse whitespace
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function validateAddress(a: Partial<Address>, errors: FieldErrors) {
  if (!cleanText(a.street, 160) || cleanText(a.street, 160).length < 3) errors.street = 'Please enter your street address.';
  if (!cleanText(a.suburb, 80)) errors.suburb = 'Please enter your suburb.';
  if (!cleanText(a.city, 80)) errors.city = 'Please enter your city or town.';
  if (!POSTAL_RE.test(cleanText(a.postalCode, 10))) errors.postalCode = 'Enter a 4-digit postal code.';
}

function validateNames(firstName: unknown, surname: unknown, errors: FieldErrors) {
  if (!NAME_RE.test(cleanText(firstName, 60))) errors.firstName = 'Please enter your first name.';
  if (!NAME_RE.test(cleanText(surname, 60))) errors.surname = 'Please enter your surname.';
}

export function validateLead(input: Partial<LeadInput>): FieldErrors {
  const errors: FieldErrors = {};
  validateNames(input.firstName, input.surname, errors);
  if (!isValidEmail(cleanText(input.email, 254))) errors.email = 'Please enter a valid email address.';
  if (!normalizeSaPhone(cleanText(input.phone, 30))) errors.phone = 'Enter a valid South African phone number, e.g. 082 123 4567.';
  validateAddress(input, errors);
  if (input.popiaConsent !== true) errors.popiaConsent = 'We need your consent to process your details for this enquiry.';
  if (input.referralCode && !REFERRAL_CODE_PATTERN.test(input.referralCode)) errors.referralCode = 'Invalid referral code.';
  return errors;
}

export function validateRegistration(input: Partial<RegistrationInput> & { email?: string; password?: string }): FieldErrors {
  const errors: FieldErrors = {};
  validateNames(input.firstName, input.surname, errors);
  if (input.email !== undefined && !isValidEmail(cleanText(input.email, 254))) errors.email = 'Please enter a valid email address.';
  if (!normalizeSaPhone(cleanText(input.phone, 30))) errors.phone = 'Enter a valid South African phone number, e.g. 082 123 4567.';
  validateAddress(input, errors);
  if (input.password !== undefined) {
    const p = input.password;
    if (p.length < 8 || !/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) errors.password = 'Use at least 8 characters with letters and numbers.';
  }
  return errors;
}

export function sanitizeAddress(a: Partial<Address>): Address {
  return {
    street: cleanText(a.street, 160),
    suburb: cleanText(a.suburb, 80),
    city: cleanText(a.city, 80),
    postalCode: cleanText(a.postalCode, 10),
  };
}

export function hasErrors(e: FieldErrors): boolean {
  return Object.keys(e).length > 0;
}
