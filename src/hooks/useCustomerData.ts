import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { BookingStatus, InstallationStatus, LeadStatus, ReferralStatus, RewardStatus } from '../../shared/domain';

export interface CustomerReferral {
  id: string;
  referredName: string; // first name + surname initial only
  referralCode: string;
  referralStatus: ReferralStatus;
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  installationStatus: InstallationStatus;
  createdAt?: Timestamp;
}
export interface CustomerReward {
  id: string;
  rewardType: string;
  rewardStatus: RewardStatus;
  description?: string;
  createdAt?: Timestamp;
}

export function useMyReferrals(uid: string | undefined) {
  const [items, setItems] = useState<CustomerReferral[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!db || !uid) return setLoading(false);
    const q = query(collection(db, 'referrals'), where('referringUid', '==', uid), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (s) => {
        setItems(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerReferral, 'id'>) })));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [uid]);
  return { items, loading };
}

export function useMyRewards(uid: string | undefined) {
  const [items, setItems] = useState<CustomerReward[]>([]);
  useEffect(() => {
    if (!db || !uid) return;
    const q = query(collection(db, 'rewards'), where('customerUid', '==', uid), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (s) => setItems(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerReward, 'id'>) }))), () => undefined);
  }, [uid]);
  return items;
}

export function referralStats(items: CustomerReferral[]) {
  return {
    total: items.length,
    booked: items.filter((r) => ['Requested', 'Confirmed', 'Rescheduled', 'Completed'].includes(r.bookingStatus)).length,
    tested: items.filter((r) => r.bookingStatus === 'Completed').length,
    installed: items.filter((r) => r.installationStatus === 'Installed').length,
  };
}
