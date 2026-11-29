import { defineString } from 'firebase-functions/params';

/**
 * Region for all functions. Must match VITE_FUNCTIONS_REGION in the website's environment.
 * africa-south1 (Johannesburg) keeps data close to South African users. If your Firebase plan or project
 * does not support it, change both values to e.g. "europe-west1".
 */
export const REGION = 'africa-south1';

/**
 * Comma-separated list of email addresses allowed to claim the administrator role (verified emails only).
 * Set during `firebase deploy` (you will be prompted) or in functions/.env.<projectId>.
 */
export const ADMIN_EMAILS = defineString('ADMIN_EMAILS', { default: '' });

export function adminEmailList(): string[] {
  return ADMIN_EMAILS.value().split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** Public website address, e.g. https://freedomwave.co.za (used in the sitemap and notification links). */
export const SITE_URL = defineString('SITE_URL', { default: 'https://example.com' });

/** Random string used to hash visitor IP addresses for rate limiting (no raw IPs are stored). */
export const IP_HASH_SALT = defineString('IP_HASH_SALT', { default: 'change-me' });
