// GENERATED from /shared by scripts/sync-shared.mjs. Do not edit here; edit /shared and run `npm run sync:shared`.
/**
 * Shared domain constants and types used by the web app AND the server API.
 * The server API (supabase/functions/api) uses a copy in supabase/functions/_shared (npm run sync:shared).
 * Keep this file free of browser-only or Node-only imports.
 */

export const LEAD_STATUSES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Interested - No Booking Yet',
  'Test Requested',
  'Test Confirmed',
  'Test Completed',
  'Installation Pending',
  'Installed',
  'Not Interested',
  'Unreachable',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const BOOKING_STATUSES = ['None', 'Requested', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const INSTALLATION_STATUSES = ['Not Started', 'Pending', 'Installed', 'Cancelled'] as const;
export type InstallationStatus = (typeof INSTALLATION_STATUSES)[number];

export const REFERRAL_STATUSES = ['Enquiry Received', 'Test Booked', 'Test Completed', 'Installed', 'Not Converted'] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const REWARD_STATUSES = ['Eligible', 'Approved', 'Paid', 'Rejected'] as const;
export type RewardStatus = (typeof REWARD_STATUSES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'deletion_requested', 'deleted'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const COVERAGE_STATUSES = ['available', 'limited', 'coming_soon', 'unavailable'] as const;
export type CoverageStatus = (typeof COVERAGE_STATUSES)[number];

export const COVERAGE_LABELS: Record<CoverageStatus, string> = {
  available: 'Available',
  limited: 'Limited availability',
  coming_soon: 'Coming soon',
  unavailable: 'Not yet available',
};

export interface Address {
  street: string;
  suburb: string;
  city: string;
  postalCode: string;
}

export interface LeadInput extends Address {
  firstName: string;
  surname: string;
  email: string;
  phone: string;
  popiaConsent: boolean;
  marketingConsent: boolean;
  referralCode?: string | null;
  source?: string;
}

export interface RegistrationInput extends Address {
  firstName: string;
  surname: string;
  phone: string;
}

/** Customer ID format: FW-0001024. Referral code format: FWAVE1024 (+ random suffix only if a collision ever happens). */
export function formatCustomerId(n: number): string {
  return `FW-${String(n).padStart(7, '0')}`;
}
export function formatReferralCode(n: number): string {
  return `FWAVE${n}`;
}
export const REFERRAL_CODE_PATTERN = /^FWAVE[0-9]{1,9}[A-Z0-9]{0,4}$/;

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
