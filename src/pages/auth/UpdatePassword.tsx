import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/layout/AuthShell';
import { TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { PageLoader } from '../../components/ui/PageLoader';
import { useAuth } from '../../hooks/useAuth';
import { requireSupabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/api';

const STRONG = /^(?=.*[A-Za-z])(?=.*[0-9]).{8,}$/;

/** Opened from the "reset your password" email. The link signs the person in so they can choose a new password. */
export default function UpdatePassword() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (loading) return <PageLoader />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!STRONG.test(password)) return setError('Use at least 8 characters, with letters and numbers.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const { error: err } = await requireSupabase().auth.updateUser({ password });
      if (err) throw err;
      nav('/dashboard', { replace: true });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Choose a new password" intro="Enter a new password for your Freedom Wave account.">
      <Seo title="Choose a new password" noindex />
      {!user ? (
        <Notice tone="warning">
          This reset link has expired or was already used. <Link className="font-semibold text-brand underline" to="/reset-password">Request a new link</Link>.
        </Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <TextField label="New password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters, with letters and numbers." />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" loading={busy} className="w-full">Save new password</Button>
        </form>
      )}
    </AuthShell>
  );
}
