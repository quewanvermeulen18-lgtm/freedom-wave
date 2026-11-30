import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Loader2, MapPin } from 'lucide-react';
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

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Month calendar: only days the team has open slots on can be picked; the rest are greyed out. */
function DateCalendar({ days, value, onChange }: { days: Availability['days']; value: string; onChange: (iso: string) => void }) {
  const open = useMemo(() => new Map(days.map((d) => [d.date, d.slots.some((s) => s.available)])), [days]);
  const months = useMemo(() => {
    const keys = [...new Set(days.map((d) => d.date.slice(0, 7)))].sort();
    return keys.map((k) => ({ y: Number(k.slice(0, 4)), m: Number(k.slice(5, 7)) - 1 }));
  }, [days]);
  const [idx, setIdx] = useState(() => Math.max(0, months.findIndex((mo) => value.startsWith(`${mo.y}-${pad(mo.m + 1)}`))));
  const cur = months[Math.min(idx, months.length - 1)];
  if (!cur) return null;
  const first = new Date(cur.y, cur.m, 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const count = new Date(cur.y, cur.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const title = first.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
  const navBtn = 'grid size-9 place-items-center rounded-full border border-slate-200 bg-white text-ink transition hover:border-brand disabled:invisible';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className={navBtn} onClick={() => setIdx((i) => i - 1)} disabled={idx <= 0} aria-label="Previous month">
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <p className="font-display font-semibold text-ink" aria-live="polite">{title}</p>
        <button type="button" className={navBtn} onClick={() => setIdx((i) => i + 1)} disabled={idx >= months.length - 1} aria-label="Next month">
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500" aria-hidden>
        {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="radiogroup" aria-label="Preferred date">
        {cells.map((d, i) => {
          if (d === null) return <span key={`blank-${i}`} />;
          const iso = isoOf(cur.y, cur.m, d);
          const known = open.has(iso);
          const available = open.get(iso) === true;
          const selected = iso === value;
          return (
            <button
              key={iso}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${dayLabel(iso).long}${known && !available ? ' (fully booked)' : !known ? ' (not available)' : ''}`}
              disabled={!available}
              onClick={() => onChange(iso)}
              className={`h-10 w-full rounded-xl text-sm font-semibold sm:h-11 transition sm:text-base ${
                selected
                  ? 'bg-brand text-white shadow-[var(--shadow-glow)]'
                  : available
                    ? 'bg-brand-50 text-ink hover:bg-brand hover:text-white'
                    : known
                      ? 'cursor-not-allowed text-slate-300 line-through'
                      : 'cursor-not-allowed text-slate-300'
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
        <span className="inline-block size-3 rounded bg-brand-50 ring-1 ring-brand/30" aria-hidden /> Days with open times
      </p>
    </div>
  );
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
        <DateCalendar
          days={avail.days}
          value={date}
          onChange={(d) => {
            setDate(d);
            setTime('');
          }}
        />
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
