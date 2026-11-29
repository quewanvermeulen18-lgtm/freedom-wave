import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from './ui/PageLoader';
import { useAuth } from '../hooks/useAuth';
import { isSupabaseConfigured } from '../lib/supabase';

/** Only signed-in users with a verified email may pass. */
export function RequireVerifiedUser({ children }: { children: ReactNode }) {
  const { user, emailVerified, loading } = useAuth();
  const loc = useLocation();
  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!emailVerified) return <Navigate to="/verify-email" replace />;
  return <>{children}</>;
}

/** Only administrators (listed in the admins table by the server) may pass. Row Level Security enforces the same on the server. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, emailVerified, isAdmin, loading } = useAuth();
  const loc = useLocation();
  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!emailVerified) return <Navigate to="/verify-email" replace />;
  if (!isAdmin) return <Navigate to="/admin/claim" replace />;
  return <>{children}</>;
}
