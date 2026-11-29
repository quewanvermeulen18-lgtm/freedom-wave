import { useCallback, useEffect, useState } from 'react';
import { fromRow, supabase } from '../lib/supabase';
import type { Address, BookingStatus, InstallationStatus, LeadStatus, ReferralStatus, RewardStatus, AccountStatus } from '../../shared/domain';

/** Primary key column of each table, exposed to pages as `id`. */
const KEYS: Record<string, string> = {
  leads: 'lead_id',
  bookings: 'booking_id',
  customers: 'uid',
  referrals: 'referral_id',
  rewards: 'reward_id',
  admins: 'uid',
};

export interface TableQuery {
  /** column to sort by (snake_case), newest first by default */
  order?: string | string[];
  ascending?: boolean;
  limit?: number;
  /** equality filters, e.g. { lead_id: 'FWL-000001' } */
  eq?: Record<string, string | number | boolean>;
}

/** Recent records first (admin lists show up to 2,000 rows). */
export const recentFirst = (limit = 2000): TableQuery => ({ order: 'created_at', ascending: false, limit });

/**
 * Admin read of a table. Row Level Security only allows this for administrators.
 * Call `reload()` after changing data so the list shows the latest values.
 */
export function useTable<T>(table: string, q: TableQuery = {}) {
  const [items, setItems] = useState<(T & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const key = JSON.stringify(q);

  const reload = useCallback(async () => {
    if (!supabase) return;
    const opts = JSON.parse(key) as TableQuery;
    let query = supabase.from(table).select('*');
    for (const [col, val] of Object.entries(opts.eq ?? {})) query = query.eq(col, val);
    for (const col of ([] as string[]).concat(opts.order ?? [])) query = query.order(col, { ascending: opts.ascending ?? true });
    if (opts.limit) query = query.limit(opts.limit);
    const { data, error: err } = await query;
    if (err) setError(err.message);
    else {
      setError('');
      const pk = KEYS[table] ?? 'id';
      setItems((data ?? []).map((r) => ({ ...fromRow<T>(r), id: String(r[pk]) })));
    }
    setLoading(false);
  }, [table, key]);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  return { items, loading, error, reload };
}

export interface Lead {
  leadId: string;
  firstName: string;
  surname: string;
  email: string;
  phone: string;
  address: Address;
  referredByCustomerId: string | null;
  referredByUid: string | null;
  referralCode: string | null;
  source: string;
  packageInterest?: string | null;
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  installationStatus: InstallationStatus;
  marketingConsent: boolean;
  possibleDuplicateOf?: string | null;
  sameAddressAsReferrer?: boolean;
  referralNote?: string | null;
  repeatEnquiries?: number;
  assignedTo?: string | null;
  currentBookingId?: string | null;
  createdAt?: string;
}
export interface Booking {
  bookingId: string;
  leadId: string;
  preferredDate: string;
  preferredTime: string;
  customerNotes: string;
  correctedAddress?: Address | null;
  bookingStatus: BookingStatus;
  adminNotes: string;
  technicianNotes: string;
  referralCode?: string | null;
  previousSlots?: string[];
  createdAt?: string;
}
export interface Customer {
  uid: string;
  customerId: string;
  referralCode: string;
  firstName: string;
  surname: string;
  email: string;
  phone: string;
  address: Address;
  accountStatus: AccountStatus;
  marketingConsent?: boolean;
  linkVisits?: number;
  shareCount?: number;
  lastSharedAt?: string | null;
  deletionRequest?: { reason?: string; requestedAt?: string };
  createdAt?: string;
}
export interface Referral {
  referralId: string;
  referringUid: string;
  referringCustomerId: string;
  referredLeadId: string;
  referralCode: string;
  referredName: string;
  referralStatus: ReferralStatus;
  bookingStatus: BookingStatus;
  installationStatus: InstallationStatus;
  createdAt?: string;
}
export interface Reward {
  rewardId: string;
  customerUid: string;
  customerId: string;
  referralId: string;
  rewardType: string;
  description?: string;
  rewardStatus: RewardStatus;
  createdAt?: string;
}
export interface Staff {
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  active: boolean;
}

