import { useEffect, useState } from 'react';
import { collection, limit as qLimit, onSnapshot, orderBy, query, type QueryConstraint, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Address, BookingStatus, InstallationStatus, LeadStatus, ReferralStatus, RewardStatus, AccountStatus } from '../../shared/domain';

/** Live admin subscription to a collection (Firestore rules only allow this for administrators). */
export function useCollection<T>(path: string, constraints: QueryConstraint[] = [], deps: unknown[] = []) {
  const [items, setItems] = useState<(T & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!db) return;
    setLoading(true);
    return onSnapshot(
      query(collection(db, path), ...constraints),
      (s) => {
        setItems(s.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  return { items, loading, error };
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
  createdAt?: Timestamp;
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
  createdAt?: Timestamp;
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
  stats?: { linkVisits?: number };
  deletionRequest?: { reason?: string; requestedAt?: Timestamp };
  createdAt?: Timestamp;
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
  createdAt?: Timestamp;
}
export interface Reward {
  rewardId: string;
  customerUid: string;
  customerId: string;
  referralId: string;
  rewardType: string;
  description?: string;
  rewardStatus: RewardStatus;
  createdAt?: Timestamp;
}
export interface Staff {
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  active: boolean;
}

export const recentFirst = (n = 2000) => [orderBy('createdAt', 'desc'), qLimit(n)];
