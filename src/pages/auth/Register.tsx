import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/layout/AuthShell';
import { CheckboxField, TextField } from '../../components/ui/Field';
import { AddressFields } from '../../components/AddressFields';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { requireSupabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/api';
import { hasErrors, normalizeEmail, validateRegistration, type FieldErrors } from '../../../shared/validation';

export default function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({
    firstName: '', surname: '', email: '', phone: '', street: '', suburb: '', city: '', postalCode: '', password: '', confirm: '',
    popiaConsent: false, marketingConsent: false,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validateRegistration(f);
    if (f.password !== f.confirm) errs.confirm = 'Passwords do not match.';
    if (!f.popiaConsent) errs.popiaConsent = 'Please accept the privacy notice to create an account.';
    setErrors(errs);
    if (hasErrors(errs)) return;
    setBusy(true);
    setError('');
    try {
      const email = normalizeEmail(f.email);
      // The details are kept with the sign-up and turned into the customer profile (customer ID + referral code)
      // by the server the first time the person logs in after confirming their email address.
      const { data, error: err } = await requireSupabase().auth.signUp({
        email,
        password: f.password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            firstName: f.firstName.trim(), surname: f.surname.trim(), phone: f.phone.trim(),
            street: f.street.trim(), suburb: f.suburb.trim(), city: f.city.trim(), postalCode: f.postalCode.trim(),
            popiaConsent: f.popiaConsent, marketingConsent: f.marketingConsent,
          },
        },
      });
      if (err) throw err;
      // Supabase returns a user without identities when the email is already registered (without saying so publicly).
      if (data.user && data.user.identities?.length === 0) throw { code: 'user_already_exists' };
      nav(`/verify-email?email=${encodeURIComponent(email)}`, { replace: true });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell wide title="Create your account" intro="Get your personal referral link and track your referrals and bookings.">
      <Seo title="Create an account" noindex />
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" required autoComplete="given-name" value={f.firstName} onChange={(e) => patch({ firstName: e.target.value })} error={errors.firstName} />
          <TextField label="Surname" required autoComplete="family-name" value={f.surname} onChange={(e) => patch({ surname: e.target.value })} error={errors.surname} />
          <TextField label="Email address" type="email" required autoComplete="email" value={f.email} onChange={(e) => patch({ email: e.target.value })} error={errors.email} />
          <TextField label="Phone number" type="tel" inputMode="tel" required autoComplete="tel" placeholder="082 123 4567" value={f.phone} onChange={(e) => patch({ phone: e.target.value })} error={errors.phone} />
        </div>
        <AddressFields value={f} onChange={patch} errors={errors} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Password" type="password" required autoComplete="new-password" value={f.password} onChange={(e) => patch({ password: e.target.value })} error={errors.password} hint="At least 8 characters, with letters and numbers." />
          <TextField label="Confirm password" type="password" required autoComplete="new-password" value={f.confirm} onChange={(e) => patch({ confirm: e.target.value })} error={errors.confirm} />
        </div>
        <div className="space-y-3 rounded-2xl bg-mist p-4">
          <CheckboxField
            checked={f.popiaConsent}
            onChange={(e) => patch({ popiaConsent: e.target.checked })}
            error={errors.popiaConsent}
            label={<>I agree that Freedom Wave may process my personal information to manage my account and the referral programme, as described in the <Link className="text-brand underline" to="/privacy-policy" target="_blank">Privacy Policy</Link>, and I accept the <Link className="text-brand underline" to="/terms" target="_blank">Terms</Link>. <span className="text-red-500">*</span></>}
          />
          <CheckboxField
            checked={f.marketingConsent}
            onChange={(e) => patch({ marketingConsent: e.target.checked })}
            label="Optional: send me news and special offers. I can unsubscribe at any time."
          />
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" loading={busy} className="w-full">Create account</Button>
        <p className="text-center text-sm text-slate-600">
          Already have an account? <Link to="/login" className="font-semibold text-brand">Log in</Link>
        </p>
      </form>
    </AuthShell>
  );
}
