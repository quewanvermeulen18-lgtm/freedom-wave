import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageTitle } from '../../components/layout/AppShell';
import { AddressFields } from '../../components/AddressFields';
import { CheckboxField, TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { call, friendlyError } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { hasErrors, validateRegistration, type FieldErrors } from '../../../shared/validation';

/** Shown if a login exists but its customer profile could not be created automatically (e.g. registration details are missing). */
export default function CompleteProfile() {
  const { refresh } = useAuth();
  const [f, setF] = useState({ firstName: '', surname: '', phone: '', street: '', suburb: '', city: '', postalCode: '', popiaConsent: false, marketingConsent: false });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validateRegistration(f);
    if (!f.popiaConsent) errs.popiaConsent = 'Please accept the privacy notice.';
    setErrors(errs);
    if (hasErrors(errs)) return;
    setBusy(true);
    try {
      await call('completeRegistration', f);
      await refresh();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageTitle title="Finish setting up your account" intro="We need a few details to create your customer profile and referral link." />
      <form onSubmit={onSubmit} noValidate className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" required value={f.firstName} onChange={(e) => patch({ firstName: e.target.value })} error={errors.firstName} />
          <TextField label="Surname" required value={f.surname} onChange={(e) => patch({ surname: e.target.value })} error={errors.surname} />
          <TextField label="Phone number" type="tel" required value={f.phone} onChange={(e) => patch({ phone: e.target.value })} error={errors.phone} />
        </div>
        <AddressFields value={f} onChange={patch} errors={errors} />
        <CheckboxField checked={f.popiaConsent} onChange={(e) => patch({ popiaConsent: e.target.checked })} error={errors.popiaConsent}
          label={<>I agree to the processing of my information as described in the <Link className="text-brand underline" to="/privacy-policy">Privacy Policy</Link>.</>} />
        <CheckboxField checked={f.marketingConsent} onChange={(e) => patch({ marketingConsent: e.target.checked })} label="Optional: send me news and special offers." />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" loading={busy}>Save and continue</Button>
      </form>
    </div>
  );
}
