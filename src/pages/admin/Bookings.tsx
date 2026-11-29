import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CalendarX2, CheckCircle2, Repeat } from 'lucide-react';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable, Detail, Drawer, FilterSelect, SearchBox, Toolbar } from '../../components/admin/AdminUi';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { TextArea, TextField } from '../../components/ui/Field';
import { useTable, recentFirst, type Booking, type Lead } from '../../hooks/useAdminData';
import { useSiteData } from '../../hooks/useSiteData';
import { call, friendlyError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { formatSlot } from '../../lib/slots';
import { BOOKING_STATUSES } from '../../../shared/domain';

const OPEN = ['Requested', 'Confirmed', 'Rescheduled'];

function BookingDetail({ booking, lead, onChanged }: { booking: Booking & { id: string }; lead?: Lead & { id: string }; onChanged: () => void }) {
  const { booking: settings } = useSiteData();
  const [adminNotes, setAdminNotes] = useState(booking.adminNotes ?? '');
  const [techNotes, setTechNotes] = useState(booking.technicianNotes ?? '');
  const [date, setDate] = useState(booking.preferredDate);
  const [time, setTime] = useState(booking.preferredTime);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const open = OPEN.includes(booking.bookingStatus);
  useEffect(() => {
    setDate(booking.preferredDate);
    setTime(booking.preferredTime);
  }, [booking.preferredDate, booking.preferredTime]);

  async function act(action: string, extra: Record<string, unknown> = {}, ok = 'Saved.') {
    setBusy(action);
    setMsg(null);
    try {
      await call('adminUpdateBooking', { bookingId: booking.id, action, ...extra });
      setMsg({ tone: 'success', text: ok });
      onChanged();
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }
  const addr = booking.correctedAddress ?? lead?.address;
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-mist p-4">
        <p className="text-sm text-slate-500">Requested slot</p>
        <p className="text-lg font-semibold">{formatSlot(booking.preferredDate, booking.preferredTime)}</p>
        <div className="mt-2"><StatusBadge status={booking.bookingStatus} /></div>
        {booking.previousSlots?.length ? <p className="mt-2 text-xs text-slate-500">Previously: {booking.previousSlots.join(', ')}</p> : null}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Customer">{lead ? `${lead.firstName} ${lead.surname}` : booking.leadId}</Detail>
        <Detail label="Lead">{booking.leadId}</Detail>
        <Detail label="Phone">{lead && <a className="text-brand" href={`tel:${lead.phone}`}>{lead.phone}</a>}</Detail>
        <Detail label="Email">{lead && <a className="text-brand" href={`mailto:${lead.email}`}>{lead.email}</a>}</Detail>
        <Detail label={booking.correctedAddress ? 'Test address (changed by customer)' : 'Test address'}>{addr && `${addr.street}, ${addr.suburb}, ${addr.city}, ${addr.postalCode}`}</Detail>
        <Detail label="Referral code">{booking.referralCode}</Detail>
        <Detail label="Customer notes">{booking.customerNotes}</Detail>
        <Detail label="Requested on">{formatDate(booking.createdAt, true)}</Detail>
      </dl>

      {open && (
        <section className="rounded-2xl border border-slate-200 p-4">
          <h3 className="mb-3 font-semibold">Actions</h3>
          <div className="flex flex-wrap gap-2">
            {booking.bookingStatus === 'Requested' && <Button size="sm" onClick={() => act('confirm', {}, 'Booking confirmed.')} loading={busy === 'confirm'}><CalendarCheck className="size-4" /> Confirm</Button>}
            <Button size="sm" variant="secondary" onClick={() => act('complete', {}, 'Marked as completed.')} loading={busy === 'complete'}><CheckCircle2 className="size-4" /> Mark test completed</Button>
            <Button size="sm" variant="danger" onClick={() => act('cancel', {}, 'Booking cancelled.')} loading={busy === 'cancel'}><CalendarX2 className="size-4" /> Cancel</Button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <TextField label="New date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <label>
              <span className="label">New time</span>
              <select className="input" value={time} onChange={(e) => setTime(e.target.value)}>
                {settings.timeSlots.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <Button size="sm" variant="ghost" className="border border-slate-200" onClick={() => act('reschedule', { date, time }, 'Booking rescheduled.')} loading={busy === 'reschedule'} disabled={date === booking.preferredDate && time === booking.preferredTime}>
              <Repeat className="size-4" /> Reschedule
            </Button>
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 p-4">
        <TextArea label="Technician notes" value={techNotes} onChange={(e) => setTechNotes(e.target.value)} rows={3} maxLength={2000} hint="Signal readings, equipment, recommendations." />
        <TextArea label="Admin notes" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} rows={2} maxLength={2000} />
        <Button size="sm" variant="secondary" onClick={() => act('notes', { adminNotes, technicianNotes: techNotes }, 'Notes saved.')} loading={busy === 'notes'}>Save notes</Button>
      </section>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <p className="text-xs text-slate-500">Customer notifications for confirmations and changes are queued under Notifications and sent once a WhatsApp, SMS or email provider is connected.</p>
    </div>
  );
}

export default function Bookings() {
  const { items: bookings, reload } = useTable<Booking>('bookings', recentFirst());
  const { items: leads, reload: reloadLeads } = useTable<Lead>('leads', recentFirst());
  const [status, setStatus] = useState('Requested');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const leadById = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const filtered = bookings
    .filter((b) => !status || b.bookingStatus === status)
    .filter((b) => {
      const l = leadById.get(b.leadId);
      return !q || [b.bookingId, b.leadId, l?.firstName, l?.surname, l?.phone, l?.address?.suburb].join(' ').toLowerCase().includes(q.toLowerCase());
    })
    .sort((a, b) => `${a.preferredDate}${a.preferredTime}`.localeCompare(`${b.preferredDate}${b.preferredTime}`));
  const open = bookings.find((b) => b.id === openId);

  return (
    <>
      <PageTitle title="Free WiFi test bookings" intro="Confirm, reschedule, cancel and complete test requests." />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Search booking, name, phone, suburb" />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={BOOKING_STATUSES.filter((s) => s !== 'None')} />
      </Toolbar>
      <DataTable minWidth={900} empty={filtered.length === 0} head={['Booking', 'Date & time', 'Customer', 'Phone', 'Suburb', 'Status', 'Requested']}>
        {filtered.map((b) => {
          const l = leadById.get(b.leadId);
          return (
            <tr key={b.id} className="cursor-pointer hover:bg-brand-50/40" onClick={() => setOpenId(b.id)}>
              <td className="px-4 py-3 font-mono text-xs"><button className="font-semibold text-brand">{b.bookingId}</button></td>
              <td className="whitespace-nowrap px-4 py-3 font-medium">{b.preferredDate} · {b.preferredTime}</td>
              <td className="px-4 py-3">{l ? `${l.firstName} ${l.surname}` : b.leadId}</td>
              <td className="whitespace-nowrap px-4 py-3">{l?.phone}</td>
              <td className="px-4 py-3">{(b.correctedAddress ?? l?.address)?.suburb}</td>
              <td className="px-4 py-3"><StatusBadge status={b.bookingStatus} /></td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(b.createdAt)}</td>
            </tr>
          );
        })}
      </DataTable>
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? `Booking ${open.bookingId}` : ''}>
        {open && <BookingDetail key={open.id} booking={open} lead={leadById.get(open.leadId)} onChanged={() => { reload(); reloadLeads(); }} />}
      </Drawer>
    </>
  );
}
