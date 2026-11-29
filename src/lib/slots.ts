import type { BookingSettings } from '../../shared/settings';

export function formatSlot(date: string, time: string): string {
  const d = new Date(`${date}T${time}:00`);
  if (Number.isNaN(d.getTime())) return `${date} ${time}`;
  return `${d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} at ${time}`;
}

export type { BookingSettings };
