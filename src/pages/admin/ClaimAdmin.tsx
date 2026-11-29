import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AuthShell } from '../../components/layout/AuthShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { Seo } from '../../components/Seo';
import { useAuth } from '../../hooks/useAuth';
import { call, friendlyError } from '../../lib/api';

/** Lets an owner on the administrator list (ADMIN_EMAILS secret or admin_allowlist table) activate administrator access for their verified account. */
export default function ClaimAdmin() {
  const { user, isAdmin, loading, refresh } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: '/admin' }} />;
  if (isAdmin) return <Navigate to="/admin" replace />;

  async function claim() {
    setBusy(true);
    setError('');
    try {
      await call('claimAdmin', {});
      await refresh();
      nav('/admin', { replace: true });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell title="Administrator access" intro={<>You are logged in as <strong>{user.email}</strong>, which does not have admin access yet.</>}>
      <Seo title="Administrator access" noindex />
      <div className="mb-6 grid place-items-center"><div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><ShieldCheck className="size-8" /></div></div>
      <p className="text-sm text-slate-600">If this email address is on the business's administrator list, you can activate admin access now.</p>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <div className="mt-6 grid gap-3">
        <Button onClick={claim} loading={busy} size="lg">Activate admin access</Button>
        <ButtonLink to="/dashboard" variant="ghost">Go to my customer dashboard</ButtonLink>
      </div>
    </AuthShell>
  );
}
