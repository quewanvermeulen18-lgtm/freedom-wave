import { useState } from 'react';
import { AuthShell } from '../../components/layout/AuthShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/PageLoader';
import { Seo } from '../../components/Seo';
import { useAuth } from '../../hooks/useAuth';
import { requireSupabase } from '../../lib/supabase';
import Login from './Login';

/**
 * The site opens on the login page.
 * Someone who is still signed in on this device is never taken into their account silently: they see who is signed in
 * and choose to continue or log out.
 */
export default function Welcome() {
  const { user, isAdmin, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  if (loading) return <PageLoader />;
  if (!user) return <Login />;
  return (
    <AuthShell title="You're still signed in" intro={<>This device is signed in as <strong className="text-ink">{user.email}</strong>.</>} topAction={false}>
      <Seo title="Log in" noindex />
      <div className="space-y-3">
        <ButtonLink to={isAdmin ? '/admin' : '/dashboard'} size="lg" className="w-full">
          Continue to my account
        </ButtonLink>
        <Button
          variant="ghost"
          size="lg"
          loading={busy}
          className="w-full border border-slate-200"
          onClick={async () => {
            setBusy(true);
            await requireSupabase().auth.signOut();
            setBusy(false);
          }}
        >
          Not you? Log out
        </Button>
      </div>
    </AuthShell>
  );
}
