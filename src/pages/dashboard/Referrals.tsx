import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTitle } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useMyReferrals, useMyRewards } from '../../hooks/useCustomerData';
import { useSettings } from '../../hooks/useSiteData';
import { formatDate } from '../../lib/format';

export default function Referrals() {
  const { profile } = useAuth();
  const s = useSettings();
  const { items, loading } = useMyReferrals(profile?.uid);
  const rewards = useMyRewards(profile?.uid);
  return (
    <>
      <PageTitle title="My referrals" intro="Everyone who enquired through your link, and how far they are." />
      {loading ? (
        <div className="flex justify-center py-12 text-slate-400"><Loader2 className="size-6 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="card text-center">
          <p className="text-slate-600">No referrals yet.</p>
          <Link to="/dashboard/referral-link" className="mt-2 inline-block font-semibold text-brand">Share your referral link</Link>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-mist text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Date of enquiry</th>
                  <th className="px-4 py-3 font-semibold">Referral status</th>
                  <th className="px-4 py-3 font-semibold">Booking</th>
                  <th className="px-4 py-3 font-semibold">Installation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">{r.referredName}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.createdAt)}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.referralStatus} /></td>
                    <td className="px-4 py-3"><StatusBadge status={r.bookingStatus} /></td>
                    <td className="px-4 py-3"><StatusBadge status={r.installationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {s.referral.rewardsEnabled && rewards.length > 0 && (
        <section className="card mt-6">
          <h2 className="mb-3 text-lg font-semibold">My rewards</h2>
          <ul className="divide-y divide-slate-100">
            {rewards.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{r.rewardType}</p>
                  <p className="text-xs text-slate-500">{formatDate(r.createdAt)}</p>
                </div>
                <StatusBadge status={r.rewardStatus} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-4 text-xs text-slate-500">To protect privacy, only first names and surname initials are shown.</p>
    </>
  );
}
