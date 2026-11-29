import { FUNCTIONS_URL, NotConfiguredError, SUPABASE_PUBLIC_KEY, supabase, UserError } from './supabase';

/** Error returned by the Freedom Wave server API. `code` is e.g. "invalid-argument" or "permission-denied". */
export class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/**
 * Calls an action on the server API (the `api` Supabase Edge Function).
 * The visitor's login (if any) is sent so the server can check who is asking.
 */
export async function call<Req, Res>(name: string, data: Req): Promise<Res> {
  if (!supabase || !FUNCTIONS_URL) throw new NotConfiguredError();
  const { data: s } = await supabase.auth.getSession();
  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_URL}/api/${name}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        apikey: SUPABASE_PUBLIC_KEY,
        authorization: `Bearer ${s.session?.access_token ?? SUPABASE_PUBLIC_KEY}`,
      },
      body: JSON.stringify({ data }),
    });
  } catch {
    throw new ApiError('network-request-failed', 'We could not reach the server.');
  }
  const body = (await res.json().catch(() => null)) as { result?: Res; error?: { status?: string; message?: string } } | null;
  if (!res.ok || !body || body.error) {
    const status = body?.error?.status ?? (res.status === 429 ? 'RESOURCE_EXHAUSTED' : 'UNAVAILABLE');
    throw new ApiError(status.toLowerCase().replace(/_/g, '-'), body?.error?.message ?? '');
  }
  return body.result as Res;
}

/** Turns server and login errors into a message that is safe and helpful to show to a visitor. */
export function friendlyError(err: unknown): string {
  if (err instanceof NotConfiguredError || err instanceof UserError) return err.message;
  const e = err as { code?: string; message?: string; status?: number; name?: string } | null;
  const code = String(e?.code ?? '');
  const message = String(e?.message ?? '');
  const map: Record<string, string> = {
    // Supabase Auth
    invalid_credentials: 'The email or password is incorrect.',
    user_already_exists: 'An account with this email already exists. Try logging in instead.',
    email_exists: 'An account with this email already exists. Try logging in instead.',
    weak_password: 'Please choose a stronger password (at least 8 characters with letters and numbers).',
    email_not_confirmed: 'Please confirm your email address first. Check your inbox for the link we sent you.',
    user_banned: 'This account has been suspended. Please contact us for help.',
    over_request_rate_limit: 'Too many attempts. Please wait a few minutes and try again.',
    over_email_send_rate_limit: 'Too many emails were requested. Please wait a few minutes and try again.',
    same_password: 'Your new password must be different from the current one.',
    reauthentication_needed: 'For your security, please log in again and then retry.',
    // Server API
    'resource-exhausted': 'Too many attempts. Please wait a few minutes and try again.',
    'network-request-failed': 'We could not reach the server. Check your internet connection and try again.',
    unavailable: 'The service is temporarily unavailable. Please try again shortly.',
    'permission-denied': 'You do not have permission to do that.',
  };
  if (/invalid login credentials/i.test(message)) return map.invalid_credentials;
  if (/email not confirmed/i.test(message)) return map.email_not_confirmed;
  if (/failed to fetch|networkerror/i.test(message)) return map['network-request-failed'];
  // Messages from our own server API are written to be user-safe.
  if (err instanceof ApiError && message && ['invalid-argument', 'already-exists', 'failed-precondition', 'not-found', 'unauthenticated', 'permission-denied'].includes(code)) {
    return message;
  }
  if (map[code]) return map[code];
  return 'Something went wrong. Please try again.';
}
