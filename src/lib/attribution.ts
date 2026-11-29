import { REFERRAL_CODE_PATTERN } from '../../shared/domain';

/**
 * Referral attribution that survives page navigation (and returning within 30 days).
 * Only the referral CODE is stored in the visitor's browser: no personal data, no customer IDs.
 * The server re-validates the code when the enquiry is submitted, so tampering with storage cannot
 * attribute a lead to a code that doesn't exist, and attribution can never change after submission.
 */
const KEY = 'fw_ref';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface Stored {
  code: string;
  at: number;
}

function read(storage: Storage | undefined): Stored | null {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Stored;
    if (!REFERRAL_CODE_PATTERN.test(v.code) || Date.now() - v.at > TTL_MS) return null;
    return v;
  } catch {
    return null;
  }
}

export function saveReferralCode(code: string) {
  if (!REFERRAL_CODE_PATTERN.test(code)) return;
  const v = JSON.stringify({ code, at: Date.now() } satisfies Stored);
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode */
  }
  try {
    sessionStorage.setItem(KEY, v);
  } catch {
    /* ignore */
  }
}

export function getReferralCode(): string | null {
  const ls = typeof localStorage !== 'undefined' ? localStorage : undefined;
  const ss = typeof sessionStorage !== 'undefined' ? sessionStorage : undefined;
  return (read(ls) ?? read(ss))?.code ?? null;
}

export function clearReferralCode() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
