import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Clock, Loader2, MapPin } from 'lucide-react';
import { Button } from '../ui/Button';
import { CheckboxField, TextArea } from '../ui/Field';
import { Notice } from '../ui/Notice';
import { AddressFields } from '../AddressFields';
import { call, friendlyError } from '../../lib/api';
import { hasErrors, validateLead, type FieldErrors } from '../../../shared/validation';
import type { Address } from '../../../shared/domain';

export interface BookingResult {
  bookingId: string;
  preferredDate: string;
  preferredTime: string;
}
interface Availability {
  enabled: boolean;
  days: { date: string; slots: { time: string; available: boolean }[] }[];
}

function dayLabel(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return {
    dow: d.toLocaleDateString('en-ZA', { weekday: 'short' }),
    day: d.toLocaleDateString('en-ZA', { day: 'numeric' }),
    month: d.toLocaleDateString('en-ZA', { month: 'short' }),
    long: d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' }),
  };
}

export function BookingForm({
  leadId,
  leadToken,
  address,
  onBooked,
  onCancel,
}: {
  leadId: string;
  leadToken: string;
  address: Address;
  onBooked: (r: BookingResult) => void;
  onCancel: () => void;
}) {
  const [avail, setAvail] = useState<Availability | null>(null);
  const [loadError, setLoadError] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [addressConfirmed, setAddressConfirmed] = useState(false);
  const [editAddress, setEditAddress] = useState(false);
  const [addr, setAddr] = useState<Address>(address);
  const [addrErrors, setAddrErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoadError('');
    try {
      const a = await call<object, Availability>('getAvailability', {});
      setAvail(a);
      const first = a.days.find((d) => d.slots.some((s) => s.available));
      if (first) setDate((cur) => cur || first.date);
    } catch (err) {
      setLoadError(friendlyError(err));
    }
  }
  useEffect(() => {
    load();
  }, []);

  const day = useMemo(() => avail?.days.find((d) => d.date === date), [avail, date]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!date || !time) return setError('Please choose a date and time.');
    if (!addressConfirmed) return setError('Please confirm the property address for the test.');
    if (editAddress) {
      const all = validateLead({ firstName: 'x', surname: 'x', email: 'a@b.co', phone: '0821234567', popiaConsent: true, ...addr });
      setAddrErrors(all);
      if (hasErrors(all)) return;
    }
    setBusy(true);
    try {
      const r = await call<object, BookingResult>('createBooking', {
        leadId,
        leadToken,
        preferredDate: date,
        preferredTime: time,
        notes,
        addressConfirmed,
        correctedAddress: editAddress ? addr : undefined,
      });
      onBooked(r);
    } catch (err) {
      setError(friendlyError(err));
      setTime('');
      load(); // refresh: the slot may have just been taken
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <Notice tone="error">{loadError} <button className="font-semibold underline" onClick={load}>Try again</button></Notice>;
  if (!avail) return <div className="flex justify-center py-10 text-slate-400"><Loader2 className="size-6 animate-spin" aria-label="Loading available times" /></div>;
  if (!avail.enabled || !avail.days.some((d) => d.slots.some((s) => s.available))) {
    return (
      <div className="space-y-4">
        <Notice tone="info">Online booking is not available right now. Our team will contact you to arrange your free WiFi test.</Notice>
        <Button variant="ghost" onClick={onCancel}>OK</Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <fieldset className="min-w-0">
        <legend className="label flex items-center gap-2"><CalendarDays className="size-4 text-brand" aria-hidden /> Preferred date</legend>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label="Preferred date">
          {avail.days.map((d) => {
            const full = !d.slots.some((s) => s.available);
            const l = dayLabel(d.date);
            const selected = d.date === date;
            return (
              <button
                key={d.date}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${l.long}${full ? ' (fully booked)' : ''}`}
                disabled={full}
                onClick={() => {
                  setDate(d.date);
                  setTime('');
                }}
                className={`flex w-16 shrink-0 flex-col items-center rounded-2xl border px-2 py-2.5 text-center transition ${
                  selected ? 'border-brand bg-brand text-white shadow-[var(--shadow-glow)]' : full ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through' : 'border-slate-200 bg-white hover:border-brand'
                }`}
              >
                <span className="text-xs">{l.dow}</span>
                <span className="font-display text-xl font-semibold">{l.day}</span>
                <span className="text-xs">{l.month}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {day && (
        <fieldset className="min-w-0">
          <legend className="label flex items-center gap-2"><Clock className="size-4 text-brand" aria-hidden /> Preferred time on {dayLabel(day.date).long}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Preferred time">
            {day.slots.map((s) => (
              <button
                key={s.time}
                type="button"
                role="radio"
                aria-checked={time === s.time}
                disabled={!s.available}
                onClick={() => setTime(s.time)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  time === s.time ? 'border-brand bg-brand text-white' : s.available ? 'border-slate-200 bg-white hover:border-brand' : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through'
                }`}
              >
                {s.time}
                {!s.available && <span className="sr-only"> (unavailable)</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="rounded-2xl bg-mist p-4">
        <p className="label flex items-center gap-2"><MapPin className="size-4 text-brand" aria-hidden /> Property address for the test</p>
        {editAddress ? (
          <AddressFields value={addr} onChange={(p) => setAddr((a) => ({ ...a, ...p }))} errors={addrErrors} />
        ) : (
          <p className="text-slate-700">{address.street}, {address.suburb}, {address.city}, {address.postalCode}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <CheckboxField checked={addressConfirmed} onChange={(e) => setAddressConfirmed(e.target.checked)} label="I confirm this is the address where the test should be done." />
          {!editAddress && <button type="button" className="text-sm font-semibold text-brand" onClick={() => setEditAddress(true)}>Use a different address</button>}
        </div>
      </div>

      <TextArea label="Additional notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={3} placeholder="e.g. gate code, best number to call, dogs on the property" />

      <Notice tone="info">Your booking is a <strong>request</strong> until our team confirms it with you.</Notice>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="lg" loading={busy} className="sm:flex-1">Request my free test</Button>
        <Button type="button" variant="ghost" className="border-2 border-ink bg-white/70 hover:bg-ink hover:text-white" onClick={onCancel}>Not right now</Button>
      </div>
    </form>
  );
}
