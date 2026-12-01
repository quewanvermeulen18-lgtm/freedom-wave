import { describe, expect, it } from 'vitest';
import { IDLE_LIMIT_MS, sessionExpired } from './session';

describe('sessionExpired', () => {
  const now = 1_800_000_000_000;
  it('keeps a recently active session', () => {
    expect(sessionExpired(now - 60_000, now)).toBe(false);
    expect(sessionExpired(now - IDLE_LIMIT_MS, now)).toBe(false);
  });
  it('ends a session idle for longer than the limit', () => {
    expect(sessionExpired(now - IDLE_LIMIT_MS - 1, now)).toBe(true);
  });
  it('ends a saved session with no activity record, unless it was just created from an email link', () => {
    expect(sessionExpired(null, now)).toBe(true);
    expect(sessionExpired(null, now, true)).toBe(false);
    expect(sessionExpired(now - 24 * 3600_000, now, true)).toBe(false);
  });
});
