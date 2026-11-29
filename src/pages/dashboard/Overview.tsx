import { Link } from 'react-router-dom';
import { CalendarCheck, Eye, Gift, House, IdCard, Users } from 'lucide-react';
import { PageTitle, StatCard } from '../../components/layout/AppShell';
import { ShareButtons } from '../../components/ShareButtons';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { referralStats, useMyReferrals, useMyRewards } from '../../hooks/useCustomerData';
import { useSettings } from '../../hooks/useSiteData';
import { referralUrl } from '../../lib/referral';
import { formatDate } from '../../lib/format';

export default function Overview() {
  const { profile } = useAuth();
  const s = useSettings();
  const { items } = useMyReferrals(profile?.uid);
  const rewards = useMyRewards(profile?.uid);
  const stats = referralStats(items);
  if (!profile) return null;
  const link = referralUrl(profile.referralCode!);
  return (
    <>
      <PageTitle title={`Welcome, ${profile.firstName}!`} intro="Here's how your referrals are doing." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="card flex items-center gap-4 p-5">
          <div className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand"><IdCard className="size-5" /></div>
          <div>
            <p className="text-sm text-slate-500">Customer ID</p>
            <p className="font-mono text-lg font-semibold">{profile.customerId}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <div className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand"><Gift className="size-5" /></div>
          <div>
            <p className="text-sm text-slate-500">Referral code</p>
            <p className="font-mono text-lg font-semibold">{profile.referralCode}</p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Link visits" value={profile.stats?.linkVisits ?? 0} Icon={Eye} />
        <StatCard label="Total referrals" value={stats.total} Icon={Users} hint="Enquiries generated" />
        <StatCard label="Tests booked" value={stats.booked} Icon={CalendarCheck} />
        <StatCard label="Successful installations" value={stats.installed} Icon={House} />
        {s.referral.rewardsEnabled && <StatCard label="Rewards" value={rewards.filter((r) => r.rewardStatus !== 'Rejected').length} Icon={Gift} hint={s.referral.rewardType || undefined} />}
      </div>
      <section className="card mt-6">
        <h2 className="text-lg font-semibold">Share your referral link</h2>
        <p className="mt-1 break-all font-mono text-sm text-deep">{link}</p>
        <div className="mt-4"><ShareButtons link={link} /></div>
      </section>
      <section className="card mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent referrals</h2>
          <Link to="/dashboard/referrals" className="text-sm font-semibold text-brand">View all</Link>
        </div>
        {items.length === 0 ? (
          <p className="text-slate-600">No referrals yet. Share your link to get started.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.slice(0, 5).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{r.referredName}</p>
                  <p className="text-xs text-slate-500">{formatDate(r.createdAt)}</p>
                </div>
                <StatusBadge status={r.referralStatus} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
