import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { useAuth } from '../../hooks/useAuth';
import { requireSupabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/api';
import { isValidEmail } from '../../../shared/validation';

/** Shown after registering: the account becomes active once the person clicks the link in the confirmation email. */
export default function VerifyEmail() {
  const { user, emailVerified, loading } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const email = user?.email ?? params.get('email') ?? '';
  const [msg, setMsg] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (user && emailVerified) return <Navigate to="/dashboard" replace />;

  async function resend() {
    if (!isValidEmail(email)) return setMsg({ tone: 'error', text: 'Please register again with a valid email address.' });
    setBusy(true);
    try {
      const { error } = await requireSupabase().auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/dashboard` } });
      if (error) throw error;
      setMsg({ tone: 'success', text: 'A new confirmation email has been sent.' });
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Confirm your email"
      intro={email ? <>We sent a confirmation link to <strong>{email}</strong>. Click the link to activate your account.</> : 'We sent you a confirmation link. Click the link to activate your account.'}
    >
      <Seo title="Confirm your email" noindex />
      <div className="mb-6 grid place-items-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><MailCheck className="size-8" aria-hidden /></div>
      </div>
      <div className="space-y-3">
        <Button className="w-full" size="lg" onClick={() => nav('/login')}>I've confirmed my email, log in</Button>
        {email && <Button className="w-full" variant="ghost" onClick={resend} loading={busy}>Resend email</Button>}
      </div>
      {msg && <Notice tone={msg.tone} className="mt-5">{msg.text}</Notice>}
      <p className="mt-5 text-center text-xs text-slate-500">
        Can't find it? Check your spam or promotions folder. Wrong address? <Link className="text-brand underline" to="/register">Register again</Link>.
      </p>
    </AuthShell>
  );
}
