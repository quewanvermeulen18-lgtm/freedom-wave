// GENERATED from /shared by scripts/sync-shared.mjs. Do not edit here; edit /shared and run `npm run sync:shared`.
import type { BookingSettings } from './settings.ts';

/** South Africa has no daylight saving: SAST is always UTC+2. */
const SAST_OFFSET_MS = 2 * 60 * 60 * 1000;

/** Today's date in South Africa as YYYY-MM-DD. */
export function todaySA(now: Date = new Date()): string {
  return new Date(now.getTime() + SAST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekday(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Dates a customer may choose, before checking how full each slot is. */
export function candidateDates(settings: BookingSettings, now: Date = new Date()): string[] {
  if (!settings.enabled) return [];
  const today = todaySA(now);
  const out: string[] = [];
  for (let i = Math.max(0, settings.minDaysAhead); i <= settings.maxDaysAhead; i++) {
    const d = addDays(today, i);
    if (settings.workingDays.includes(weekday(d)) && !settings.blockedDates.includes(d)) out.push(d);
  }
  return out;
}

/** Whether a date/time is offered at all by the booking settings (capacity is checked separately). */
export function isBookableSlot(settings: BookingSettings, date: string, time: string, now: Date = new Date()): boolean {
  if (!DATE_RE.test(date) || !TIME_RE.test(time)) return false;
  if (!settings.timeSlots.includes(time)) return false;
  return candidateDates(settings, now).includes(date);
}

export function slotKey(date: string, time: string): string {
  return `${date}_${time.replace(':', '')}`;
}
