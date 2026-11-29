import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { sendEmailVerification, signOut } from 'firebase/auth';
import { MailCheck } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { useAuth } from '../../hooks/useAuth';
import { requireAuth } from '../../lib/firebase';
import { friendlyError } from '../../lib/api';

export default function VerifyEmail() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState<'' | 'resend' | 'check'>('');

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.emailVerified) return <Navigate to="/dashboard" replace />;

  async function resend() {
    setBusy('resend');
    try {
      await sendEmailVerification(user!, { url: `${window.location.origin}/dashboard` });
      setMsg({ tone: 'success', text: 'A new verification email has been sent.' });
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }
  async function check() {
    setBusy('check');
    await user!.reload();
    await user!.getIdToken(true);
    if (requireAuth().currentUser?.emailVerified) nav('/dashboard', { replace: true });
    else setMsg({ tone: 'info', text: 'Your email is not verified yet. Click the link in the email we sent you, then try again.' });
    setBusy('');
  }

  return (
    <AuthShell title="Verify your email" intro={<>We sent a verification link to <strong>{user.email}</strong>. Click the link to activate your account.</>}>
      <Seo title="Verify your email" noindex />
      <div className="mb-6 grid place-items-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><MailCheck className="size-8" aria-hidden /></div>
      </div>
      <div className="space-y-3">
        <Button className="w-full" size="lg" onClick={check} loading={busy === 'check'}>I've verified my email</Button>
        <Button className="w-full" variant="ghost" onClick={resend} loading={busy === 'resend'}>Resend email</Button>
        <Button className="w-full" variant="ghost" onClick={() => signOut(requireAuth()).then(() => nav('/'))}>Log out</Button>
      </div>
      {msg && <Notice tone={msg.tone} className="mt-5">{msg.text}</Notice>}
      <p className="mt-5 text-center text-xs text-slate-500">Can't find it? Check your spam or promotions folder.</p>
    </AuthShell>
  );
}
