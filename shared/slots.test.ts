import { describe, expect, it } from 'vitest';
import { candidateDates, isBookableSlot, todaySA } from './slots';
import { DEFAULT_BOOKING_SETTINGS } from './settings';

const s = { ...DEFAULT_BOOKING_SETTINGS, workingDays: [1, 2, 3, 4, 5], minDaysAhead: 1, maxDaysAhead: 7, blockedDates: ['2026-12-01'] };
// Sunday 29 Nov 2026, 23:30 UTC = Monday 30 Nov 01:30 in South Africa
const now = new Date('2026-11-29T23:30:00Z');

describe('slots', () => {
  it('uses South African date', () => expect(todaySA(now)).toBe('2026-11-30'));
  it('lists working days within window, excluding blocked dates and today', () => {
    expect(candidateDates(s, now)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07']);
  });
  it('validates slots', () => {
    expect(isBookableSlot(s, '2026-12-02', '10:00', now)).toBe(true);
    expect(isBookableSlot(s, '2026-12-02', '10:30', now)).toBe(false); // not an offered time
    expect(isBookableSlot(s, '2026-12-01', '10:00', now)).toBe(false); // blocked
    expect(isBookableSlot(s, '2026-12-05', '10:00', now)).toBe(false); // Saturday
    expect(isBookableSlot(s, '2026-11-30', '10:00', now)).toBe(false); // today (min 1 day ahead)
    expect(isBookableSlot(s, '2027-01-30', '10:00', now)).toBe(false); // too far ahead
    expect(isBookableSlot({ ...s, enabled: false }, '2026-12-02', '10:00', now)).toBe(false);
  });
});
