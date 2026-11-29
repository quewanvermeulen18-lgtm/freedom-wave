import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarCheck, CalendarClock, ClipboardList, House, Percent, Sparkles, UserPlus, Users, Share2, CheckCircle2 } from 'lucide-react';
import { PageTitle, StatCard } from '../../components/layout/AppShell';
import { useCollection, recentFirst, type Booking, type Customer, type Lead, type Referral } from '../../hooks/useAdminData';
import { toDate } from '../../lib/format';
import { todaySA, addDays } from '../../../shared/slots';
import { LEAD_STATUSES } from '../../../shared/domain';

const BRAND = '#168BFF';

export function leaderboard(referrals: Referral[], customers: Customer[]) {
  const byUid = new Map<string, { uid: string; customerId: string; name: string; referrals: number; booked: number; installed: number }>();
  const names = new Map(customers.map((c) => [c.uid, `${c.firstName} ${c.surname}`]));
  for (const r of referrals) {
    const e = byUid.get(r.referringUid) ?? { uid: r.referringUid, customerId: r.referringCustomerId, name: names.get(r.referringUid) ?? r.referringCustomerId, referrals: 0, booked: 0, installed: 0 };
    e.referrals++;
    if (['Requested', 'Confirmed', 'Rescheduled', 'Completed'].includes(r.bookingStatus)) e.booked++;
    if (r.installationStatus === 'Installed') e.installed++;
    byUid.set(r.referringUid, e);
  }
  return [...byUid.values()].map((e) => ({ ...e, conversion: e.referrals ? Math.round((e.installed / e.referrals) * 100) : 0 }));
}

function ChartCard({ title, children, summary }: { title: string; summary: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mb-4 text-sm text-slate-500">{summary}</p>
      <div className="h-64">{children}</div>
    </section>
  );
}

export default function AdminOverview() {
  const { items: leads } = useCollection<Lead>('leads', recentFirst());
  const { items: bookings } = useCollection<Booking>('bookings', recentFirst());
  const { items: customers } = useCollection<Customer>('users', recentFirst());
  const { items: referrals } = useCollection<Referral>('referrals', recentFirst());

  const today = todaySA();
  const stats = useMemo(() => {
    const leadDay = (l: Lead) => {
      const d = toDate(l.createdAt);
      return d ? todaySA(d) : '';
    };
    const installed = leads.filter((l) => l.installationStatus === 'Installed').length;
    return {
      customers: customers.filter((c) => c.accountStatus !== 'deleted').length,
      referrals: referrals.length,
      leads: leads.length,
      newToday: leads.filter((l) => leadDay(l) === today).length,
      pending: bookings.filter((b) => b.bookingStatus === 'Requested').length,
      confirmed: bookings.filter((b) => ['Confirmed', 'Rescheduled'].includes(b.bookingStatus)).length,
      completed: bookings.filter((b) => b.bookingStatus === 'Completed').length,
      installed,
      conversion: leads.length ? ((installed / leads.length) * 100).toFixed(1) : '0.0',
      leadDay,
    };
  }, [leads, bookings, customers, referrals, today]);

  const perDay = useMemo(() => {
    const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
    const counts = new Map(days.map((d) => [d, 0]));
    leads.forEach((l) => {
      const d = stats.leadDay(l);
      if (counts.has(d)) counts.set(d, counts.get(d)! + 1);
    });
    return days.map((d) => ({ day: d.slice(5), leads: counts.get(d)! }));
  }, [leads, today, stats]);

  const byStatus = useMemo(
    () => LEAD_STATUSES.map((s) => ({ status: s, leads: leads.filter((l) => l.leadStatus === s).length })).filter((x) => x.leads > 0),
    [leads],
  );
  const top = leaderboard(referrals, customers).sort((a, b) => b.referrals - a.referrals).slice(0, 5);
  const last30 = perDay.reduce((a, b) => a + b.leads, 0);

  return (
    <>
      <PageTitle title="Overview" intro="Your customer acquisition at a glance." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Registered customers" value={stats.customers} Icon={Users} />
        <StatCard label="Total referrals" value={stats.referrals} Icon={Share2} />
        <StatCard label="Total leads" value={stats.leads} Icon={ClipboardList} />
        <StatCard label="New leads today" value={stats.newToday} Icon={UserPlus} />
        <StatCard label="Pending bookings" value={stats.pending} Icon={CalendarClock} />
        <StatCard label="Confirmed WiFi tests" value={stats.confirmed} Icon={CalendarCheck} />
        <StatCard label="Completed WiFi tests" value={stats.completed} Icon={CheckCircle2} />
        <StatCard label="Successful installations" value={stats.installed} Icon={House} />
        <StatCard label="Conversion rate" value={`${stats.conversion}%`} Icon={Percent} hint="Leads that were installed" />
        <StatCard label="Leads (last 30 days)" value={last30} Icon={Sparkles} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <ChartCard title="New leads per day" summary={`${last30} leads in the last 30 days`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={perDay} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} interval={4} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'rgba(22,139,255,0.08)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="leads" name="Leads" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Leads by status" summary="Where every lead currently sits in the workflow">
          {byStatus.length === 0 ? (
            <p className="text-sm text-slate-500">No leads yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="status" width={150} tick={{ fontSize: 11, fill: '#334155' }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'rgba(22,139,255,0.08)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
                <Bar dataKey="leads" name="Leads" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={16} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <section className="card mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Top referring customers</h2>
          <Link to="/admin/referrals" className="text-sm font-semibold text-brand">Full leaderboard</Link>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-slate-500">No referrals yet.</p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {top.map((t, i) => (
              <li key={t.uid} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="flex items-center gap-3">
                  <span className="grid size-7 place-items-center rounded-full bg-brand-50 font-semibold text-deep">{i + 1}</span>
                  <span><span className="font-medium">{t.name}</span> <span className="text-slate-500">· {t.customerId}</span></span>
                </span>
                <span className="text-slate-600">{t.referrals} referrals · {t.installed} installed</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
