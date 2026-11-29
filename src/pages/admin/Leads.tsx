import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable, Detail, Drawer, FilterSelect, SearchBox, Toolbar } from '../../components/admin/AdminUi';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { TextArea } from '../../components/ui/Field';
import { useTable, recentFirst, type Booking, type Lead, type Staff } from '../../hooks/useAdminData';
import { fromRow, supabase } from '../../lib/supabase';
import { call, friendlyError } from '../../lib/api';
import { downloadCsv } from '../../lib/csv';
import { formatDate } from '../../lib/format';
import { BOOKING_STATUSES, LEAD_STATUSES } from '../../../shared/domain';

interface HistoryItem {
  id: string;
  type: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string | null;
  by: string;
  at?: string;
  assignedTo?: string | null;
}

function LeadDetail({ lead, staff, onClose, onChanged }: { lead: Lead & { id: string }; staff: (Staff & { id: string })[]; onClose: () => void; onChanged: () => void }) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [bookings, setBookings] = useState<(Booking & { id: string })[]>([]);
  const [status, setStatus] = useState(lead.leadStatus);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => setStatus(lead.leadStatus), [lead.leadStatus]);
  const loadDetail = useCallback(async () => {
    if (!supabase) return;
    const [h, b] = await Promise.all([
      supabase.from('lead_history').select('*').eq('lead_id', lead.id).order('at', { ascending: false }),
      supabase.from('bookings').select('*').eq('lead_id', lead.id).order('created_at', { ascending: false }),
    ]);
    setHistory((h.data ?? []).map((r) => ({ ...fromRow<HistoryItem>(r), id: String(r.id) })));
    setBookings((b.data ?? []).map((r) => ({ ...fromRow<Booking>(r), id: String(r.booking_id) })));
  }, [lead.id]);
  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function run(kind: string, data: Record<string, unknown>, ok: string) {
    setBusy(kind);
    setMsg(null);
    try {
      await call('adminUpdateLead', { leadId: lead.id, ...data });
      setMsg({ tone: 'success', text: ok });
      onChanged();
      loadDetail();
      if (kind === 'note') setNote('');
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }
  async function del() {
    if (!window.confirm(`Permanently delete ${lead.id} and all linked records? This cannot be undone.`)) return;
    setBusy('delete');
    try {
      await call('adminDeleteLead', { leadId: lead.id });
      onClose();
      onChanged();
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
      setBusy('');
    }
  }
  const staffName = (id?: string | null) => staff.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      {(lead.possibleDuplicateOf || lead.sameAddressAsReferrer || lead.referralNote) && (
        <Notice tone="warning">
          <ul className="space-y-1">
            {lead.possibleDuplicateOf && <li>Possible duplicate of {lead.possibleDuplicateOf}</li>}
            {lead.sameAddressAsReferrer && <li>Same address as the referring customer, so check before rewarding</li>}
            {lead.referralNote && <li>{lead.referralNote}</li>}
          </ul>
        </Notice>
      )}
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Name">{lead.firstName} {lead.surname}</Detail>
        <Detail label="Phone"><a className="text-brand" href={`tel:${lead.phone}`}>{lead.phone}</a></Detail>
        <Detail label="Email"><a className="text-brand" href={`mailto:${lead.email}`}>{lead.email}</a></Detail>
        <Detail label="Address">{lead.address.street}, {lead.address.suburb}, {lead.address.city}, {lead.address.postalCode}</Detail>
        <Detail label="Referral code">{lead.referralCode}</Detail>
        <Detail label="Referring customer">{lead.referredByCustomerId}</Detail>
        <Detail label="Source">{lead.source}</Detail>
        <Detail label="Package interest">{lead.packageInterest}</Detail>
        <Detail label="Created">{formatDate(lead.createdAt, true)}</Detail>
        <Detail label="Marketing consent">{lead.marketingConsent ? 'Yes' : 'No'}</Detail>
        <Detail label="Booking"><StatusBadge status={lead.bookingStatus} /></Detail>
        <Detail label="Installation"><StatusBadge status={lead.installationStatus} /></Detail>
      </dl>

      <section className="rounded-2xl border border-slate-200 p-4">
        <h3 className="mb-3 font-semibold">Update status</h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Lead status">
            {LEAD_STATUSES.map((s, i) => <option key={s} value={s}>{i + 1}. {s}</option>)}
          </select>
          <Button className="shrink-0" onClick={() => run('status', { leadStatus: status }, 'Status updated.')} loading={busy === 'status'} disabled={status === lead.leadStatus}>Save status</Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Setting "Installed" confirms the installation and, if referral rewards are enabled, makes the referrer's reward eligible.</p>
        <label className="mt-4 block">
          <span className="label">Assigned to</span>
          <select className="input" value={lead.assignedTo ?? ''} onChange={(e) => run('assign', { assignedTo: e.target.value || null }, 'Assignment saved.')}>
            <option value="">Unassigned</option>
            {staff.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}{s.role ? ` (${s.role})` : ''}</option>)}
          </select>
        </label>
      </section>

      <section className="rounded-2xl border border-slate-200 p-4">
        <h3 className="mb-3 font-semibold">Internal note</h3>
        <TextArea label="Visible to admins only" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} />
        <Button className="mt-3" variant="secondary" onClick={() => run('note', { note }, 'Note added.')} loading={busy === 'note'} disabled={!note.trim()}>Add note</Button>
      </section>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {bookings.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Bookings</h3>
          <ul className="space-y-2 text-sm">
            {bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist p-3">
                <span><span className="font-mono">{b.bookingId}</span> · {b.preferredDate} {b.preferredTime}</span>
                <StatusBadge status={b.bookingStatus} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 font-semibold">History</h3>
        <ol className="space-y-3 border-l-2 border-slate-200 pl-4 text-sm">
          {history.map((h) => (
            <li key={h.id}>
              <p className="text-xs text-slate-500">{formatDate(h.at, true)} · {h.by}</p>
              {h.fromStatus && h.toStatus && h.fromStatus !== h.toStatus && <p className="font-medium">{h.fromStatus} → {h.toStatus}</p>}
              {h.type === 'created' && <p className="font-medium">Lead created</p>}
              {h.assignedTo !== undefined && h.assignedTo !== null && h.type !== 'created' && <p>Assigned to {staffName(h.assignedTo)}</p>}
              {h.note && <p className="text-slate-700">{h.note}</p>}
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-slate-200 pt-4">
        <Button variant="danger" size="sm" onClick={del} loading={busy === 'delete'}>Delete lead (POPIA request)</Button>
      </section>
    </div>
  );
}

export default function Leads() {
  const { items: leads, loading, error, reload } = useTable<Lead>('leads', recentFirst());
  const { items: staff } = useTable<Staff>('staff', { order: 'name' });
  const [q, setQ] = useState('');
  const [suburb, setSuburb] = useState('');
  const [code, setCode] = useState('');
  const [booking, setBooking] = useState('');
  const [status, setStatus] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const suburbs = useMemo(() => [...new Set(leads.map((l) => l.address?.suburb).filter(Boolean))].sort(), [leads]);
  const codes = useMemo(() => [...new Set(leads.map((l) => l.referralCode).filter(Boolean) as string[])].sort(), [leads]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (!needle || [l.leadId, l.firstName, l.surname, l.email, l.phone, l.address?.street].join(' ').toLowerCase().includes(needle)) &&
        (!suburb || l.address?.suburb === suburb) &&
        (!code || l.referralCode === code) &&
        (!booking || l.bookingStatus === booking) &&
        (!status || l.leadStatus === status),
    );
  }, [leads, q, suburb, code, booking, status]);
  const open = leads.find((l) => l.id === openId);
  const staffName = (id?: string | null) => staff.find((s) => s.id === id)?.name ?? '';

  function exportCsv() {
    downloadCsv(
      `freedom-wave-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((l) => ({
        'Lead ID': l.leadId,
        'First name': l.firstName,
        Surname: l.surname,
        Phone: l.phone,
        Email: l.email,
        Street: l.address?.street,
        Suburb: l.address?.suburb,
        City: l.address?.city,
        'Postal code': l.address?.postalCode,
        'Referral code': l.referralCode ?? '',
        'Referring customer': l.referredByCustomerId ?? '',
        'Date created': formatDate(l.createdAt, true),
        'Lead status': l.leadStatus,
        'Booking status': l.bookingStatus,
        'Installation status': l.installationStatus,
        'Assigned to': staffName(l.assignedTo),
        Source: l.source,
        'Marketing consent': l.marketingConsent ? 'Yes' : 'No',
      })),
    );
  }

  return (
    <>
      <PageTitle
        title="Leads"
        intro={`${filtered.length} of ${leads.length} leads`}
        actions={<Button variant="secondary" size="sm" onClick={exportCsv} disabled={!filtered.length}><Download className="size-4" /> Export CSV</Button>}
      />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Search name, phone, email, ID" />
        <FilterSelect label="Suburb" value={suburb} onChange={setSuburb} options={suburbs} />
        <FilterSelect label="Referral code" value={code} onChange={setCode} options={codes} />
        <FilterSelect label="Booking status" value={booking} onChange={setBooking} options={[...BOOKING_STATUSES]} />
        <FilterSelect label="Lead status" value={status} onChange={setStatus} options={[...LEAD_STATUSES]} />
      </Toolbar>
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <p className="mb-2 text-xs text-slate-500">Exports contain personal information. Store them securely and delete them when no longer needed (POPIA).</p>
      <DataTable minWidth={1400} empty={!loading && filtered.length === 0} head={['Lead ID', 'First name', 'Surname', 'Phone', 'Email', 'Address', 'Referral code', 'Referring customer', 'Date created', 'Lead status', 'Booking', 'Installation']}>
        {filtered.map((l) => (
          <tr key={l.id} className="cursor-pointer hover:bg-brand-50/40" onClick={() => setOpenId(l.id)}>
            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
              <button className="flex items-center gap-1 font-semibold text-brand" onClick={() => setOpenId(l.id)}>
                {l.leadId}
                {(l.possibleDuplicateOf || l.sameAddressAsReferrer) && <AlertTriangle className="size-3.5 text-amber-500" aria-label="Needs review" />}
              </button>
            </td>
            <td className="px-4 py-3">{l.firstName}</td>
            <td className="px-4 py-3">{l.surname}</td>
            <td className="whitespace-nowrap px-4 py-3">{l.phone}</td>
            <td className="px-4 py-3">{l.email}</td>
            <td className="px-4 py-3 text-slate-600">{l.address?.street}, {l.address?.suburb}</td>
            <td className="px-4 py-3 font-mono text-xs">{l.referralCode ?? '—'}</td>
            <td className="px-4 py-3 font-mono text-xs">{l.referredByCustomerId ?? '—'}</td>
            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(l.createdAt)}</td>
            <td className="px-4 py-3"><StatusBadge status={l.leadStatus} /></td>
            <td className="px-4 py-3"><StatusBadge status={l.bookingStatus} /></td>
            <td className="px-4 py-3"><StatusBadge status={l.installationStatus} /></td>
          </tr>
        ))}
      </DataTable>
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? `${open.leadId} · ${open.firstName} ${open.surname}` : ''}>
        {open && <LeadDetail lead={open} staff={staff} onClose={() => setOpenId(null)} onChanged={reload} />}
      </Drawer>
    </>
  );
}
