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
  const { profile, profileLoading, user, refresh } = useAuth();
  /** First visit after confirming the email: create the profile from the details given at registration. */
  const [autoSetup, setAutoSetup] = useState<'idle' | 'running' | 'failed'>('idle');
  useEffect(() => {
    if (profileLoading || profile || !user || autoSetup !== 'idle') return;
    setAutoSetup('running');
    call('completeRegistration', {})
      .then(() => refresh())
      .catch(() => setAutoSetup('failed'));
  }, [profileLoading, profile, user, autoSetup, refresh]);
  // After a confirmed email change, copy the new login email onto the customer profile.
  useEffect(() => {
    if (profile && user?.email && profile.email !== user.email.toLowerCase()) {
      call('updateProfile', { firstName: profile.firstName, surname: profile.surname, phone: profile.phone, ...profile.address })
        .then(() => refresh())
        .catch(() => undefined);
    }
  }, [profile, user, refresh]);
  if (profileLoading) return <PageLoader />;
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
