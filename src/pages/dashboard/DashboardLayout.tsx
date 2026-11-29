import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { call } from '../../lib/api';
import { Gauge, Link2, Settings, UserRound, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import { PageLoader } from '../../components/ui/PageLoader';
import { Notice } from '../../components/ui/Notice';
import CompleteProfile from './CompleteProfile';
import { Seo } from '../../components/Seo';

const LINKS = [
  { to: '/dashboard', label: 'Overview', Icon: Gauge, end: true },
  { to: '/dashboard/referral-link', label: 'My referral link', Icon: Link2 },
  { to: '/dashboard/referrals', label: 'My referrals', Icon: Users },
  { to: '/dashboard/profile', label: 'My profile', Icon: UserRound },
  { to: '/dashboard/account', label: 'Account & privacy', Icon: Settings },
];

/** Customer area. Every page inside requires a verified login (see RequireVerifiedUser in App.tsx). */
export function DashboardLayout() {
  return <AppShell title="My dashboard" links={LINKS} />;
}

/** Ensures the customer profile exists and the account is usable before showing dashboard pages. */
export function ProfileGate() {
  const { profile, profileLoading, profileError, user, refresh } = useAuth();
  /** First visit after confirming the email: create the profile from the details given at registration. */
  const [autoSetup, setAutoSetup] = useState<'idle' | 'running' | 'done' | 'failed'>('idle');
  useEffect(() => {
    if (profileLoading || profile || profileError || !user || autoSetup !== 'idle') return;
    setAutoSetup('running');
    call('completeRegistration', {})
      .then(() => refresh())
      .then(() => setAutoSetup('done'))
      .catch(() => setAutoSetup('failed'));
  }, [profileLoading, profile, profileError, user, autoSetup, refresh]);
  // After a confirmed email change, copy the new login email onto the customer profile.
  useEffect(() => {
    if (profile && user?.email && profile.email !== user.email.toLowerCase()) {
      call('updateProfile', { firstName: profile.firstName, surname: profile.surname, phone: profile.phone, ...profile.address })
        .then(() => refresh())
        .catch(() => undefined);
    }
  }, [profile, user, refresh]);
  if (profileLoading) return <PageLoader />;
  if (!profile && (profileError || autoSetup === 'done')) {
    // Never spin forever: say what went wrong and offer a retry.
    return (
      <Notice tone="error">
        We could not load your account just now{profileError ? ` (${profileError})` : ''}. Please{' '}
        <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>
          try again
        </button>
        . If this keeps happening, contact Freedom Wave.
      </Notice>
    );
  }
  if (!profile) return autoSetup === 'failed' ? <CompleteProfile /> : <PageLoader />;
  if (profile.accountStatus === 'suspended') {
    return <Notice tone="error">Your account has been suspended. Please contact Freedom Wave for help.</Notice>;
  }
  return (
    <>
      <Seo title="My dashboard" noindex />
      {profile.accountStatus === 'deletion_requested' && (
        <Notice tone="warning" className="mb-6">
          You have asked for your account to be deleted. Our team will process the request. You can cancel it under Account &amp; privacy.
        </Notice>
      )}
      <Outlet />
    </>
  );
}
