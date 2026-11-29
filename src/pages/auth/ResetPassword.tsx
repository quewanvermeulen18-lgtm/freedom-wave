import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { AuthShell } from '../../components/layout/AuthShell';
import { TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { requireAuth } from '../../lib/firebase';
import { friendlyError } from '../../lib/api';
import { isValidEmail, normalizeEmail } from '../../../shared/validation';

export default function ResetPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email)) return setError('Please enter a valid email address.');
    setBusy(true);
    setError('');
    try {
      await sendPasswordResetEmail(requireAuth(), normalizeEmail(email), { url: `${window.location.origin}/login` });
      setSent(true);
    } catch (err) {
      // Do not reveal whether an account exists for this email.
      const msg = friendlyError(err);
      if (msg.includes('incorrect')) setSent(true);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Reset your password" intro="Enter your email and we will send you a link to choose a new password.">
      <Seo title="Reset password" noindex />
      {sent ? (
        <Notice tone="success">If an account exists for {email}, a password reset link is on its way. Check your inbox and spam folder.</Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <TextField label="Email address" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-brand">Back to log in</Link></p>
    </AuthShell>
  );
}
