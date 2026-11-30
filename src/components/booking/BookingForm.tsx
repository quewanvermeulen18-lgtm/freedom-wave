import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const mondayFirst = (dow: number) => (dow + 6) % 7;

/**
 * Calendar that only has columns for the days the team works (e.g. just Sat and Sun),
 * one row per week, so it never shows rows of greyed-out days.
 */
function DateCalendar({ days, value, onChange }: { days: Availability['days']; value: string; onChange: (iso: string) => void }) {
  const { columns, weeks } = useMemo(() => {
    const dow = (iso: string) => new Date(`${iso}T12:00:00`).getDay();
    const columns = [...new Set(days.map((d) => dow(d.date)))].sort((x, y) => mondayFirst(x) - mondayFirst(y));
    const weeks = new Map<string, Record<number, Availability['days'][number]>>();
    for (const d of days) {
      const dt = new Date(`${d.date}T12:00:00`);
      dt.setDate(dt.getDate() - mondayFirst(dt.getDay())); // the Monday of that week
      const key = dt.toISOString().slice(0, 10);
      weeks.set(key, { ...(weeks.get(key) ?? {}), [dow(d.date)]: d });
    }
    return { columns, weeks: [...weeks.values()] };
  }, [days]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="grid gap-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }} aria-hidden>
        {columns.map((c) => <span key={c}>{DOW[c]}</span>)}
      </div>
      <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Preferred date">
        {weeks.flatMap((w, wi) =>
          columns.map((c) => {
            const d = w[c];
            if (!d) return <span key={`${wi}-${c}`} />;
            const l = dayLabel(d.date);
            const available = d.slots.some((x) => x.available);
            const selected = d.date === value;
            return (
              <button
                key={d.date}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${l.long}${available ? '' : ' (fully booked)'}`}
                disabled={!available}
                onClick={() => onChange(d.date)}
                className={`flex flex-col items-center rounded-xl py-2.5 transition ${
                  selected
                    ? 'bg-brand text-white shadow-[var(--shadow-glow)]'
                    : available
                      ? 'bg-brand-50 text-ink hover:bg-brand hover:text-white'
                      : 'cursor-not-allowed bg-slate-50 text-slate-300 line-through'
                }`}
              >
                <span className="font-display text-xl font-semibold leading-tight">{l.day}</span>
                <span className="text-xs">{l.month}</span>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

const ROW = 44; // height of one row in the time wheel, in px

/** iOS-style scroll wheel for the time: scroll (or tap) and the time in the middle band is the one chosen. */
function TimeWheel({ slots, value, onChange }: { slots: { time: string; available: boolean }[]; value: string; onChange: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const [centre, setCentre] = useState(() => Math.max(0, slots.findIndex((s) => s.time === value || (!value && s.available))));

  const scrollTo = (i: number, smooth = true) => ref.current?.scrollTo({ top: i * ROW, behavior: smooth ? 'smooth' : 'auto' });

  // Start on the chosen time, or the first open one.
  useEffect(() => {
    const i = Math.max(0, slots.findIndex((s) => (value ? s.time === value : s.available)));
    scrollTo(i, false);
    setCentre(i);
    if (!value && slots[i]?.available) onChange(slots[i].time);
  }, [slots]);

  function onScroll() {
    window.clearTimeout(timer.current);
    const el = ref.current;
    if (!el) return;
    const i = Math.min(slots.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
    setCentre(i);
    timer.current = window.setTimeout(() => {
      // Settled on a full slot: move to the nearest open one.
      if (!slots[i].available) {
        let best = -1;
        for (let d = 1; d < slots.length && best < 0; d++) {
          if (slots[i + d]?.available) best = i + d;
          else if (slots[i - d]?.available) best = i - d;
        }
        if (best >= 0) scrollTo(best);
        return;
      }
      if (slots[i].time !== value) onChange(slots[i].time);
    }, 120);
  }

  return (
    <div className="relative mx-auto max-w-xs rounded-2xl border border-slate-200 bg-white">
      <div aria-hidden className="pointer-events-none absolute inset-x-3 rounded-xl bg-brand-50 ring-1 ring-brand/30" style={{ top: ROW, height: ROW }} />
      <div
        ref={ref}
        onScroll={onScroll}
        role="radiogroup"
        aria-label="Preferred time"
        className="relative snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          height: ROW * 3,
          paddingBlock: ROW,
          maskImage: 'linear-gradient(to bottom, transparent, black 35%, black 65%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 35%, black 65%, transparent)',
        }}
      >
        {slots.map((s, i) => {
          const selected = i === centre && s.available;
          return (
            <button
              key={s.time}
              type="button"
              role="radio"
              aria-checked={s.time === value}
              disabled={!s.available}
              onClick={() => {
                scrollTo(i);
                onChange(s.time);
              }}
              className={`flex w-full snap-center items-center justify-center font-display tabular-nums transition-all ${
                selected ? 'text-2xl font-semibold text-ink' : s.available ? 'text-lg text-slate-500' : 'text-lg text-slate-300 line-through'
              }`}
              style={{ height: ROW }}
            >
              {s.time}
              {!s.available && <span className="sr-only"> (unavailable)</span>}
            </button>
          );
        })}
      </div>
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
          <TimeWheel key={day.date} slots={day.slots} value={time} onChange={setTime} />
          <p className="mt-2 text-center text-xs text-slate-500">Scroll to choose a time. Crossed-out times are already taken.</p>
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
