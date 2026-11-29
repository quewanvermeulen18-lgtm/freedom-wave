import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable, FilterSelect, Toolbar } from '../../components/admin/AdminUi';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Notice } from '../../components/ui/Notice';
import { useTable, recentFirst, type Customer, type Referral, type Reward } from '../../hooks/useAdminData';
import { useSettings } from '../../hooks/useSiteData';
import { call, friendlyError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { leaderboard } from './AdminOverview';
import { REWARD_STATUSES } from '../../../shared/domain';

const SORTS = { referrals: 'Most referrals', booked: 'Most booked tests', installed: 'Most installations', conversion: 'Best conversion rate' } as const;

export default function ReferralAnalytics() {
  const s = useSettings();
  const { items: referrals } = useTable<Referral>('referrals', recentFirst());
  const { items: customers } = useTable<Customer>('customers', recentFirst());
  const { items: rewards, reload: reloadRewards } = useTable<Reward>('rewards', recentFirst());
  const [sort, setSort] = useState<keyof typeof SORTS>('referrals');
  const [rewardFilter, setRewardFilter] = useState('');
  const [error, setError] = useState('');
  const board = leaderboard(referrals, customers).sort((a, b) => b[sort] - a[sort] || b.referrals - a.referrals);

  async function setReward(id: string, status: string) {
    setError('');
    try {
      await call('adminUpdateReward', { rewardId: id, status });
      await reloadRewards();
    } catch (err) {
      setError(friendlyError(err));
    }
  }
  const name = (uid: string) => {
    const c = customers.find((x) => x.id === uid);
    return c ? `${c.firstName} ${c.surname}` : uid;
  };

  return (
    <>
      <PageTitle title="Referral analytics" intro={`${referrals.length} referrals from ${board.length} customers`} />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Leaderboard">
        {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
          <button key={k} role="tab" aria-selected={sort === k} onClick={() => setSort(k)} className={`rounded-full px-4 py-2 text-sm font-medium ${sort === k ? 'bg-brand text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{SORTS[k]}</button>
        ))}
      </div>
      <DataTable minWidth={720} empty={board.length === 0} head={['#', 'Customer', 'Customer ID', 'Referrals', 'Booked tests', 'Installations', 'Conversion']}>
        {board.map((b, i) => (
          <tr key={b.uid}>
            <td className="px-4 py-3 font-semibold text-slate-400">{i + 1}</td>
            <td className="px-4 py-3 font-medium">{b.name}</td>
            <td className="px-4 py-3 font-mono text-xs">{b.customerId}</td>
            <td className="px-4 py-3">{b.referrals}</td>
            <td className="px-4 py-3">{b.booked}</td>
            <td className="px-4 py-3">{b.installed}</td>
            <td className="px-4 py-3">{b.conversion}%</td>
          </tr>
        ))}
      </DataTable>

      <h2 className="mb-2 mt-10 text-xl font-semibold">Referral rewards</h2>
      <Notice className="mb-4">
        Rewards are currently <strong>{s.referral.rewardsEnabled ? 'enabled' : 'disabled'}</strong>
        {s.referral.rewardsEnabled && s.referral.rewardType ? ` (${s.referral.rewardType})` : ''}. A reward becomes "Eligible" only when a referred lead is marked
        as Installed. Change reward settings in <Link className="font-semibold underline" to="/admin/settings">Settings</Link>.
      </Notice>
      <Toolbar>
        <FilterSelect label="Reward status" value={rewardFilter} onChange={setRewardFilter} options={[...REWARD_STATUSES]} />
      </Toolbar>
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      <DataTable minWidth={800} empty={rewards.filter((r) => !rewardFilter || r.rewardStatus === rewardFilter).length === 0} head={['Customer', 'Customer ID', 'Referral (lead)', 'Reward', 'Created', 'Status', 'Update']}>
        {rewards.filter((r) => !rewardFilter || r.rewardStatus === rewardFilter).map((r) => (
          <tr key={r.id}>
            <td className="px-4 py-3">{name(r.customerUid)}</td>
            <td className="px-4 py-3 font-mono text-xs">{r.customerId}</td>
            <td className="px-4 py-3 font-mono text-xs">{r.referralId}</td>
            <td className="px-4 py-3">{r.rewardType}</td>
            <td className="px-4 py-3 text-slate-600">{formatDate(r.createdAt)}</td>
            <td className="px-4 py-3"><StatusBadge status={r.rewardStatus} /></td>
            <td className="px-4 py-3">
              <select className="input py-1.5 text-sm" value={r.rewardStatus} onChange={(e) => setReward(r.id, e.target.value)} aria-label={`Reward status for ${r.customerId}`}>
                {REWARD_STATUSES.map((st) => <option key={st}>{st}</option>)}
              </select>
            </td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
