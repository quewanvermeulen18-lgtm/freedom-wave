import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from './ui/PageLoader';
import { useAuth } from '../hooks/useAuth';
import { isFirebaseConfigured } from '../lib/firebase';

/** Only signed-in users with a verified email may pass. */
export function RequireVerifiedUser({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (!isFirebaseConfigured) return <Navigate to="/login" replace />;
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!user.emailVerified) return <Navigate to="/verify-email" replace />;
  return <>{children}</>;
}

/** Only administrators (custom claim `admin`, set by Cloud Functions) may pass. Firestore rules enforce the same on the server. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth();
  const loc = useLocation();
  if (!isFirebaseConfigured) return <Navigate to="/login" replace />;
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!user.emailVerified) return <Navigate to="/verify-email" replace />;
  if (!isAdmin) return <Navigate to="/admin/claim" replace />;
  return <>{children}</>;
}
