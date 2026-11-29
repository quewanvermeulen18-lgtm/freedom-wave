import { useEffect, useState } from 'react';
import { fromRow, supabase } from '../lib/supabase';
import type { BookingStatus, InstallationStatus, LeadStatus, ReferralStatus, RewardStatus } from '../../shared/domain';

export interface CustomerReferral {
  id: string;
  referredName: string; // first name + surname initial only
  referralCode: string;
  referralStatus: ReferralStatus;
  leadStatus: LeadStatus;
  bookingStatus: BookingStatus;
  installationStatus: InstallationStatus;
  createdAt?: string;
}
export interface CustomerReward {
  id: string;
  rewardType: string;
  rewardStatus: RewardStatus;
  description?: string;
  createdAt?: string;
}

export function useMyReferrals(uid: string | undefined) {
  const [items, setItems] = useState<CustomerReferral[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!supabase || !uid) return setLoading(false);
    supabase
      .from('referrals')
      .select('referral_id, referred_name, referral_code, referral_status, lead_status, booking_status, installation_status, created_at')
      .eq('referring_uid', uid)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setItems((data ?? []).map((r) => ({ id: r.referral_id as string, ...fromRow<Omit<CustomerReferral, 'id'>>(r) })));
        setLoading(false);
      });
  }, [uid]);
  return { items, loading };
}

export function useMyRewards(uid: string | undefined) {
  const [items, setItems] = useState<CustomerReward[]>([]);
  useEffect(() => {
    if (!supabase || !uid) return;
    supabase
      .from('rewards')
      .select('reward_id, reward_type, reward_status, description, created_at')
      .eq('customer_uid', uid)
      .order('created_at', { ascending: false })
      .then(({ data }) => setItems((data ?? []).map((r) => ({ id: r.reward_id as string, ...fromRow<Omit<CustomerReward, 'id'>>(r) }))));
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
