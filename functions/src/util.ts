import { createHash } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, type CallableRequest } from 'firebase-functions/https';
import { IP_HASH_SALT } from './config';

if (!getApps().length) initializeApp();
export const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
export { FieldValue, Timestamp };

export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/** One-way hash of the caller's IP address, so abuse can be limited without storing the raw IP. */
export function ipHash(req: CallableRequest): string {
  const fwd = req.rawRequest.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim() || req.rawRequest.ip || 'unknown';
  return sha256(`${IP_HASH_SALT.value()}:${ip}`).slice(0, 32);
}

export function requireAuth(req: CallableRequest): { uid: string; email?: string; emailVerified: boolean; admin: boolean } {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Please log in first.');
  const t = req.auth.token;
  return { uid: req.auth.uid, email: t.email, emailVerified: t.email_verified === true, admin: t.admin === true };
}

export function requireAdmin(req: CallableRequest) {
  const a = requireAuth(req);
  if (!a.admin) throw new HttpsError('permission-denied', 'Administrator access is required.');
  return a;
}

/**
 * Fixed-window rate limiter stored in Firestore (`rateLimits/{hash}`).
 * Throws resource-exhausted when `max` calls have been made within `windowSeconds`.
 */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<void> {
  const ref = db.collection('rateLimits').doc(sha256(key).slice(0, 40));
  const now = Date.now();
  const exceeded = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.data() as { count: number; windowStart: number } | undefined;
    if (!d || now - d.windowStart > windowSeconds * 1000) {
      tx.set(ref, { count: 1, windowStart: now, expiresAt: Timestamp.fromMillis(now + windowSeconds * 1000 * 2) });
      return false;
    }
    if (d.count >= max) return true;
    tx.update(ref, { count: FieldValue.increment(1) });
    return false;
  });
  if (exceeded) throw new HttpsError('resource-exhausted', 'Too many attempts. Please wait a few minutes and try again.');
}

/** Basic bot checks for public forms: hidden honeypot field must be empty and the form can't be filled in impossibly fast. */
export function assertHuman(data: { hp?: unknown; elapsedMs?: unknown }) {
  if (typeof data.hp === 'string' && data.hp.trim() !== '') throw new HttpsError('invalid-argument', 'Submission rejected.');
  if (typeof data.elapsedMs === 'number' && data.elapsedMs < 2500) throw new HttpsError('invalid-argument', 'Submission rejected. Please try again.');
}

export function firstErrorMessage(errors: Record<string, string | undefined>): string {
  return Object.values(errors).find(Boolean) ?? 'Please check the form and try again.';
}
