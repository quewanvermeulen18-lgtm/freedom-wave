import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { fromRow, supabase } from '../lib/supabase';
import type { AccountStatus, Address } from '../../shared/domain';

export interface UserProfile {
  uid: string;
  customerId?: string;
  referralCode?: string;
  firstName: string;
  surname: string;
  email: string;
  phone: string;
  address: Address;
  accountStatus: AccountStatus;
  marketingConsent?: boolean;
  createdAt?: string;
  linkVisits?: number;
  /** derived from the admins table, never stored on the profile */
  isAdmin?: boolean;
}

interface AuthState {
  user: User | null;
  /** true once the login email address has been confirmed */
  emailVerified: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  /** true until Supabase has reported the initial login state */
  loading: boolean;
  /** true while the profile is loading for a signed-in user */
  profileLoading: boolean;
  /** Set when the profile could not be read from the database. */
  profileError: string | null;
  /** Re-reads the profile and admin status (call after changing them). */
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  emailVerified: false,
  profile: null,
  isAdmin: false,
  loading: false,
  profileLoading: false,
  profileError: null,
  refresh: async () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  /** id of the user whose profile and admin status have been loaded */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Keep the same object when nothing changed so pages don't reload their data on every token refresh.
      setUser((prev) => {
        const next = session?.user ?? null;
        if (prev && next && prev.id === next.id && prev.email === next.email && prev.email_confirmed_at === next.email_confirmed_at) return prev;
        return next;
      });
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async (u: User | null, showLoading: boolean) => {
    if (!supabase || !u) {
      setProfile(null);
      setIsAdmin(false);
      setLoadedFor(null);
      return;
    }
    if (showLoading) setProfileLoading(true);
    const [p, a] = await Promise.all([
      supabase.from('customers').select('*').eq('uid', u.id).maybeSingle(),
      supabase.from('admins').select('admin').eq('uid', u.id).maybeSingle(),
    ]);
    setProfileError(p.error ? p.error.message : null);
    setProfile(p.data ? fromRow<UserProfile>(p.data) : null);
    setIsAdmin(a.data?.admin === true);
    setLoadedFor(u.id);
    setProfileLoading(false);
  }, []);

  useEffect(() => {
    load(user, true);
  }, [user, load]);

  const refresh = useCallback(() => load(user, false), [user, load]);
  const emailVerified = Boolean(user?.email_confirmed_at);

  const value: AuthState = {
    user,
    emailVerified,
    isAdmin,
    profile: profile ? { ...profile, isAdmin } : null,
    loading: loading || (Boolean(user) && loadedFor !== user!.id),
    profileLoading: profileLoading || (Boolean(user) && loadedFor !== user!.id),
    profileError,
    refresh,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
