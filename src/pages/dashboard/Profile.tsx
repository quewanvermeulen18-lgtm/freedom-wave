import { useEffect, useState, type FormEvent } from 'react';
import { PageTitle } from '../../components/layout/AppShell';
import { AddressFields } from '../../components/AddressFields';
import { TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { useAuth } from '../../hooks/useAuth';
import { call, friendlyError } from '../../lib/api';
import { requireSupabase } from '../../lib/supabase';
import { hasErrors, isValidEmail, normalizeEmail, validateRegistration, type FieldErrors } from '../../../shared/validation';

export default function Profile() {
  const { profile, user, refresh } = useAuth();
  const [f, setF] = useState({ firstName: '', surname: '', phone: '', street: '', suburb: '', city: '', postalCode: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [pw, setPw] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile)
      setF({ firstName: profile.firstName, surname: profile.surname, phone: profile.phone, ...profile.address });
  }, [profile]);

  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function save(e: FormEvent) {
    e.preventDefault();
    const errs = validateRegistration(f);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setBusy(true);
    setMsg(null);
    try {
      await call('updateProfile', f);
      await refresh();
      setMsg({ tone: 'success', text: 'Your profile has been updated.' });
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  async function changeEmail(e: FormEvent) {
    e.preventDefault();
    if (!user?.email) return;
    if (!isValidEmail(newEmail)) return setEmailMsg({ tone: 'error', text: 'Please enter a valid email address.' });
    setEmailBusy(true);
    setEmailMsg(null);
    try {
      const db = requireSupabase();
      // Confirm it is really the account owner before changing the login email.
      const check = await db.auth.signInWithPassword({ email: user.email, password: pw });
      if (check.error) throw check.error;
      const { error } = await db.auth.updateUser({ email: normalizeEmail(newEmail) }, { emailRedirectTo: `${window.location.origin}/dashboard/profile` });
      if (error) throw error;
      setEmailMsg({ tone: 'success', text: `We sent confirmation links to your current email and to ${newEmail}. Your email changes once you have clicked both links.` });
      setNewEmail('');
      setPw('');
    } catch (err) {
      setEmailMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="My profile" intro="Keep your contact details and address up to date." />
      <form onSubmit={save} noValidate className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="First name" required autoComplete="given-name" value={f.firstName} onChange={(e) => patch({ firstName: e.target.value })} error={errors.firstName} />
          <TextField label="Surname" required autoComplete="family-name" value={f.surname} onChange={(e) => patch({ surname: e.target.value })} error={errors.surname} />
          <TextField label="Phone number" type="tel" required autoComplete="tel" value={f.phone} onChange={(e) => patch({ phone: e.target.value })} error={errors.phone} />
        </div>
        <h2 className="pt-2 text-base font-semibold">Residential address</h2>
        <AddressFields value={f} onChange={patch} errors={errors} />
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Button type="submit" loading={busy}>Save changes</Button>
      </form>

      <form onSubmit={changeEmail} noValidate className="card mt-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Email address</h2>
          <p className="mt-1 text-sm text-slate-600">Current: <strong>{user?.email}</strong></p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="New email address" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <TextField label="Current password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} hint="Needed to confirm it's you." />
        </div>
        {emailMsg && <Notice tone={emailMsg.tone}>{emailMsg.text}</Notice>}
        <Button type="submit" variant="secondary" loading={emailBusy} disabled={!newEmail || !pw}>Change email</Button>
      </form>
    </>
  );
}
