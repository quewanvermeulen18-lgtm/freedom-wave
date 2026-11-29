import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/layout/AuthShell';
import { TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { requireSupabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/api';
import { normalizeEmail } from '../../../shared/validation';

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email || !password) return setError('Please enter your email and password.');
    setBusy(true);
    setError('');
    try {
      const db = requireSupabase();
      const { data, error: err } = await db.auth.signInWithPassword({ email: normalizeEmail(email), password });
      if (err) throw err;
      const { data: admin } = await db.from('admins').select('admin').eq('uid', data.user.id).maybeSingle();
      nav(from || (admin?.admin ? '/admin' : '/dashboard'), { replace: true });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Sign in" intro="Sign in to your Freedom Wave account.">
      <Seo title="Log in" noindex />
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <TextField label="Email address" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="text-right text-sm">
          <Link to="/reset-password" className="font-medium text-brand">Forgot password?</Link>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" loading={busy} className="w-full">Log in</Button>
        <div className="relative py-1 text-center text-sm text-slate-500">
          <span className="relative z-10 rounded-full bg-white/80 px-3">New to Freedom Wave?</span>
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
        </div>
        <Link
          to="/register"
          className="flex w-full items-center justify-center rounded-full border-2 border-ink bg-white/70 px-6 py-3 font-semibold text-ink transition hover:bg-ink hover:text-white"
        >
          Create an account
        </Link>
      </form>
    </AuthShell>
  );
}
