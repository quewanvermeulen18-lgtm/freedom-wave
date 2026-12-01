/**
 * Sign-in session safety: a signed-in session ends automatically after a period without any activity,
 * so a phone or computer left signed in does not stay inside the account forever.
 *
 * The time of the last activity is kept in this browser (shared by all its tabs). When the app opens with a saved
 * session that has been idle for too long, or that has no activity record at all, the session is ended and the visitor
 * has to sign in again. The only exception is arriving from a sign-in email link (confirm email, reset password),
 * which creates a brand-new session.
 */

/** Signed-in sessions end after this long without any activity. */
export const IDLE_LIMIT_MS = 30 * 60 * 1000;

const KEY = 'fw-last-active';

/**
 * True when this page was opened from a Supabase email link that carries a fresh sign-in.
 * Read when this module first loads, before the Supabase client removes the tokens from the address bar.
 */
export const openedFromAuthLink =
  typeof window !== 'undefined' &&
  (/(^|[#&])(access_token|refresh_token)=/.test(window.location.hash) || /[?&](code|token_hash)=/.test(window.location.search));

export function readLastActive(): number | null {
  try {
    const v = Number(window.localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function markActive(now = Date.now()): void {
  try {
    window.localStorage.setItem(KEY, String(now));
  } catch {
    /* storage blocked: the idle check then relies on the in-memory timer only */
  }
}

export function clearActivity(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Decides whether a saved session must be ended.
 * - just created by a sign-in email link: kept
 * - no activity record: the session predates this check or was copied in, so it is ended
 * - idle for longer than the limit: ended
 */
export function sessionExpired(lastActive: number | null, now: number, fresh = false, limit = IDLE_LIMIT_MS): boolean {
  if (fresh) return false;
  if (lastActive === null) return true;
  return now - lastActive > limit;
}
