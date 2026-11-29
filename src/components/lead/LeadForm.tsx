import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AddressFields } from '../AddressFields';
import { CheckboxField, Honeypot, TextField } from '../ui/Field';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { call, friendlyError } from '../../lib/api';
import { hasErrors, validateLead, type FieldErrors } from '../../../shared/validation';
import { useSettings } from '../../hooks/useSiteData';

export interface LeadResult {
  leadId: string;
  leadToken: string;
  duplicate: boolean;
  referred?: boolean;
  hasActiveBooking?: boolean;
  address: { street: string; suburb: string; city: string; postalCode: string };
  firstName: string;
}

const EMPTY = { firstName: '', surname: '', email: '', phone: '', street: '', suburb: '', city: '', postalCode: '', popiaConsent: false, marketingConsent: false };

export function LeadForm({
  referralCode,
  source,
  packageInterest,
  defaults,
  submitLabel = 'Check availability',
  onSubmitted,
}: {
  referralCode: string | null;
  source: string;
  packageInterest?: string;
  defaults?: Partial<typeof EMPTY>;
  submitLabel?: string;
  onSubmitted: (r: LeadResult) => void;
}) {
  const s = useSettings();
  const startedAt = useRef(Date.now());
  const [f, setF] = useState({ ...EMPTY, ...defaults });
  const [hp, setHp] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validateLead(f);
    setErrors(errs);
    if (hasErrors(errs)) {
      // move focus to the first invalid field for keyboard and screen-reader users
      requestAnimationFrame(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await call<object, Omit<LeadResult, 'address' | 'firstName'>>('submitLead', {
        ...f,
        referralCode,
        source,
        packageInterest,
        hp,
        elapsedMs: Date.now() - startedAt.current,
      });
      onSubmitted({ ...res, address: { street: f.street, suburb: f.suburb, city: f.city, postalCode: f.postalCode }, firstName: f.firstName });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5">
      <Honeypot value={hp} onChange={setHp} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="First name" required autoComplete="given-name" value={f.firstName} onChange={(e) => patch({ firstName: e.target.value })} error={errors.firstName} />
        <TextField label="Surname" required autoComplete="family-name" value={f.surname} onChange={(e) => patch({ surname: e.target.value })} error={errors.surname} />
        <TextField label="Email address" type="email" required autoComplete="email" value={f.email} onChange={(e) => patch({ email: e.target.value })} error={errors.email} />
        <TextField label="Phone number" type="tel" inputMode="tel" required autoComplete="tel" placeholder="082 123 4567" value={f.phone} onChange={(e) => patch({ phone: e.target.value })} error={errors.phone} />
      </div>
      <AddressFields value={f} onChange={patch} errors={errors} />
      <div className="space-y-3 rounded-2xl bg-mist p-4">
        <p className="flex gap-2 text-xs leading-relaxed text-slate-600">
          <ShieldCheck className="size-4 shrink-0 text-brand" aria-hidden />
          <span>
            <strong>Privacy notice:</strong> {s.businessName} collects these details to check internet availability at your address, contact you about your
            enquiry and arrange a free WiFi test if you request one{referralCode ? ', and to record that you were referred by an existing customer' : ''}. We do not
            sell your information. See our <Link to="/privacy-policy" target="_blank" className="text-brand underline">Privacy Policy</Link>.
          </span>
        </p>
        <CheckboxField
          checked={f.popiaConsent}
          onChange={(e) => patch({ popiaConsent: e.target.checked })}
          error={errors.popiaConsent}
          label={<>I consent to {s.businessName} processing my personal information for this enquiry. <span className="text-red-500">*</span></>}
        />
        <CheckboxField
          checked={f.marketingConsent}
          onChange={(e) => patch({ marketingConsent: e.target.checked })}
          label="Optional: I'd like to receive news and special offers. I can unsubscribe at any time."
        />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size="lg" loading={busy} className="w-full">{submitLabel}</Button>
    </form>
  );
}
