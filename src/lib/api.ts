import { httpsCallable, type HttpsCallableResult } from 'firebase/functions';
import { FirebaseError } from 'firebase/app';
import { requireFunctions, FirebaseNotConfiguredError } from './firebase';

/** Typed wrapper around a callable Cloud Function. */
export async function call<Req, Res>(name: string, data: Req): Promise<Res> {
  const fn = httpsCallable<Req, Res>(requireFunctions(), name);
  const result: HttpsCallableResult<Res> = await fn(data);
  return result.data;
}

/** Turns Firebase/Functions errors into a message that is safe and helpful to show to a visitor. */
export function friendlyError(err: unknown): string {
  if (err instanceof FirebaseNotConfiguredError) return err.message;
  if (err instanceof FirebaseError) {
    const code = err.code.replace(/^(auth|functions|firestore)\//, '');
    const map: Record<string, string> = {
      'invalid-credential': 'The email or password is incorrect.',
      'wrong-password': 'The email or password is incorrect.',
      'user-not-found': 'The email or password is incorrect.',
      'email-already-in-use': 'An account with this email already exists. Try logging in instead.',
      'weak-password': 'Please choose a stronger password (at least 8 characters with letters and numbers).',
      'too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
      'resource-exhausted': 'Too many attempts. Please wait a few minutes and try again.',
      'network-request-failed': 'We could not reach the server. Check your internet connection and try again.',
      unavailable: 'The service is temporarily unavailable. Please try again shortly.',
      'requires-recent-login': 'For your security, please log in again and then retry.',
      'permission-denied': 'You do not have permission to do that.',
      'user-disabled': 'This account has been suspended. Please contact us for help.',
    };
    if (map[code]) return map[code];
    // Messages from our own Cloud Functions (HttpsError) are written to be user-safe.
    if (['invalid-argument', 'already-exists', 'failed-precondition', 'not-found', 'unauthenticated'].includes(code) && err.message) {
      return err.message;
    }
  }
  return 'Something went wrong. Please try again.';
}
