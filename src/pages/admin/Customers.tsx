import { useEffect, useMemo, useState } from 'react';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable, Detail, Drawer, FilterSelect, SearchBox, Toolbar } from '../../components/admin/AdminUi';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { TextField } from '../../components/ui/Field';
import { useTable, recentFirst, type Customer, type Referral } from '../../hooks/useAdminData';
import { call, friendlyError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { referralUrl } from '../../lib/referral';

interface ActivityItem {
  type: string;
  detail: Record<string, string>;
  at: string;
}

/** Plain-English description of one thing a customer did. */
function describe(a: ActivityItem): string {
  switch (a.type) {
    case 'registered':
      return 'Created their account';
    case 'link_shared':
      return a.detail.channel === 'whatsapp' ? 'Shared their referral link on WhatsApp' : 'Copied their referral link';
    case 'link_opened':
      return 'Someone opened their referral link';
    case 'referral_received':
      return `New referral: ${a.detail.name ?? 'someone'}${a.detail.suburb ? ` from ${a.detail.suburb}` : ''}${a.detail.leadId ? ` (${a.detail.leadId})` : ''}`;
    case 'profile_updated':
      return 'Updated their profile';
    case 'deletion_requested':
      return `Asked for their account to be deleted${a.detail.reason ? `: "${a.detail.reason}"` : ''}`;
    case 'deletion_cancelled':
      return 'Cancelled their deletion request';
    default:
      return a.type;
  }
}

function CustomerActivity({ uid }: { uid: string }) {
  const [data, setData] = useState<{ lastSignInAt: string | null; activity: ActivityItem[] } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setData(null);
    call<{ uid: string }, { lastSignInAt: string | null; activity: ActivityItem[] }>('adminCustomerActivity', { uid })
      .then((d) => live && setData(d))
      .catch((e) => live && setError(friendlyError(e)));
    return () => {
      live = false;
    };
  }, [uid]);
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="text-sm text-slate-500">Loading activity…</p>;
  return (
    <section>
      <h3 className="mb-1 font-semibold">Activity</h3>
      <p className="mb-3 text-sm text-slate-600">Last login: {data.lastSignInAt ? formatDate(data.lastSignInAt, true) : 'never'}</p>
      {data.activity.length === 0 ? (
        <p className="text-sm text-slate-500">No activity recorded yet.</p>
      ) : (
        <ol className="max-h-96 space-y-2 overflow-y-auto pr-1 text-sm">
          {data.activity.map((a, i) => (
            <li key={i} className="flex gap-3 rounded-xl bg-mist px-3 py-2">
              <span className="w-32 shrink-0 text-xs text-slate-500">{formatDate(a.at, true)}</span>
              <span>{describe(a)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CustomerDetail({ c, referrals, onChanged }: { c: Customer & { id: string }; referrals: Referral[]; onChanged: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const mine = referrals.filter((r) => r.referringUid === c.id);
  const installed = mine.filter((r) => r.installationStatus === 'Installed').length;

  async function run(name: string, fn: string, data: object, ok: string) {
    setBusy(name);
    setMsg(null);
    try {
      await call(fn, data);
      setMsg({ tone: 'success', text: ok });
      onChanged();
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }
  if (c.accountStatus === 'deleted') return <Notice>This customer's personal information has been deleted. Customer ID {c.customerId} is kept for statistics only.</Notice>;
  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Customer ID"><span className="font-mono">{c.customerId}</span></Detail>
        <Detail label="Status"><StatusBadge status={c.accountStatus} /></Detail>
        <Detail label="Name">{c.firstName} {c.surname}</Detail>
        <Detail label="Phone"><a className="text-brand" href={`tel:${c.phone}`}>{c.phone}</a></Detail>
        <Detail label="Email"><a className="text-brand" href={`mailto:${c.email}`}>{c.email}</a></Detail>
        <Detail label="Address">{c.address && `${c.address.street}, ${c.address.suburb}, ${c.address.city}, ${c.address.postalCode}`}</Detail>
        <Detail label="Referral code"><span className="font-mono">{c.referralCode}</span></Detail>
        <Detail label="Referral link"><span className="break-all text-xs">{referralUrl(c.referralCode)}</span></Detail>
        <Detail label="Registered">{formatDate(c.createdAt, true)}</Detail>
        <Detail label="Marketing consent">{c.marketingConsent ? 'Yes' : 'No'}</Detail>
        <Detail label="Last shared their link">{c.lastSharedAt ? formatDate(c.lastSharedAt, true) : 'Not yet'}</Detail>
      </dl>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[['Times shared', c.shareCount ?? 0], ['Link visits', c.linkVisits ?? 0], ['Referrals', mine.length], ['Installed', installed], ['Conversion', mine.length ? `${Math.round((installed / mine.length) * 100)}%` : '0%']].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-mist p-3"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-semibold">{v}</p></div>
        ))}
      </div>
      {mine.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Referrals</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {mine.map((r) => (
              <li key={r.referralId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{r.referredName} <span className="text-slate-500">· {r.referredLeadId} · {formatDate(r.createdAt)}</span></span>
                <StatusBadge status={r.referralStatus} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <CustomerActivity uid={c.id} />
      {c.accountStatus === 'deletion_requested' && (
        <section className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
          <h3 className="font-semibold text-red-700">Deletion requested</h3>
          <p className="mt-1 text-sm text-slate-700">Requested {formatDate(c.deletionRequest?.requestedAt, true)}{c.deletionRequest?.reason ? `. Reason: ${c.deletionRequest.reason}` : ''}</p>
          <Button className="mt-3" size="sm" variant="danger" loading={busy === 'delete'}
            onClick={() => window.confirm('Delete this customer\'s personal information and login? This cannot be undone.') && run('delete', 'adminProcessDeletion', { uid: c.id }, 'Customer deleted.')}>
            Complete deletion
          </Button>
        </section>
      )}
      <section className="rounded-2xl border border-slate-200 p-4">
        <h3 className="mb-3 font-semibold">Account access</h3>
        {c.accountStatus === 'suspended' ? (
          <Button size="sm" onClick={() => run('status', 'adminSetCustomerStatus', { uid: c.id, status: 'active' }, 'Account re-activated.')} loading={busy === 'status'}>Re-activate account</Button>
        ) : (
          <div className="space-y-3">
            <TextField label="Reason for suspension" value={reason} onChange={(e) => setReason(e.target.value)} hint="Required. For example, referral fraud or abuse." />
            <Button size="sm" variant="danger" disabled={reason.trim().length < 5} loading={busy === 'status'} onClick={() => run('status', 'adminSetCustomerStatus', { uid: c.id, status: 'suspended', reason }, 'Account suspended.')}>Suspend account</Button>
            <p className="text-xs text-slate-500">Suspension blocks login and deactivates the referral link.</p>
          </div>
        )}
      </section>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}

export default function Customers() {
  const { items: customers, reload } = useTable<Customer>('customers', recentFirst());
  const { items: referrals } = useTable<Referral>('referrals', recentFirst());
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    referrals.forEach((r) => m.set(r.referringUid, (m.get(r.referringUid) ?? 0) + 1));
    return m;
  }, [referrals]);
  const filtered = customers.filter(
    (c) => (!status || c.accountStatus === status) && (!q || [c.customerId, c.referralCode, c.firstName, c.surname, c.email, c.phone].join(' ').toLowerCase().includes(q.toLowerCase())),
  );
  const open = customers.find((c) => c.id === openId);
  return (
    <>
      <PageTitle title="Customers" intro={`${customers.length} registered customers`} />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Search name, email, phone, ID, code" />
        <FilterSelect label="Account status" value={status} onChange={setStatus} options={['active', 'suspended', 'deletion_requested', 'deleted']} />
      </Toolbar>
      <DataTable minWidth={900} empty={filtered.length === 0} head={['Customer ID', 'Name', 'Email', 'Phone', 'Suburb', 'Referral code', 'Shared', 'Referrals', 'Status', 'Registered']}>
        {filtered.map((c) => (
          <tr key={c.id} className="cursor-pointer hover:bg-brand-50/40" onClick={() => setOpenId(c.id)}>
            <td className="px-4 py-3 font-mono text-xs"><button className="font-semibold text-brand">{c.customerId}</button></td>
            <td className="px-4 py-3">{c.firstName} {c.surname}</td>
            <td className="px-4 py-3">{c.email}</td>
            <td className="whitespace-nowrap px-4 py-3">{c.phone}</td>
            <td className="px-4 py-3">{c.address?.suburb}</td>
            <td className="px-4 py-3 font-mono text-xs">{c.referralCode}</td>
            <td className="px-4 py-3">{c.shareCount ?? 0}</td>
            <td className="px-4 py-3">{counts.get(c.id) ?? 0}</td>
            <td className="px-4 py-3"><StatusBadge status={c.accountStatus} /></td>
            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(c.createdAt)}</td>
          </tr>
        ))}
      </DataTable>
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? `${open.firstName} ${open.surname}` : ''}>
        {open && <CustomerDetail c={open} referrals={referrals} onChanged={reload} />}
      </Drawer>
    </>
  );
}
