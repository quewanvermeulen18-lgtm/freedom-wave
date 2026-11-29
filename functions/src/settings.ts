import { db } from './util';
import { DEFAULT_BOOKING_SETTINGS, DEFAULT_SITE_SETTINGS, mergeSettings, type BookingSettings, type SiteSettings } from './shared/settings';

export async function getBookingSettings(): Promise<BookingSettings> {
  const snap = await db.collection('settings').doc('booking').get();
  return mergeSettings(DEFAULT_BOOKING_SETTINGS, snap.data());
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const snap = await db.collection('settings').doc('public').get();
  return mergeSettings(DEFAULT_SITE_SETTINGS, snap.data());
}
