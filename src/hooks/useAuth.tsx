import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import { doc, onSnapshot, type Timestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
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
  createdAt?: Timestamp;
  stats?: { referrals: number; enquiries: number; bookings: number; installations: number; rewards: number };
  /** derived from the Firebase custom claim, never stored in Firestore */
  isAdmin?: boolean;
}

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  /** true until Firebase has reported the initial auth state */
  loading: boolean;
  /** true while the profile document is loading for a signed-in user */
  profileLoading: boolean;
}

const AuthContext = createContext<AuthState>({ user: null, profile: null, isAdmin: false, loading: false, profileLoading: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const token = await u.getIdTokenResult();
        setIsAdmin(token.claims.admin === true);
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!db || !user) {
      setProfile(null);
      return;
    }
    setProfileLoading(true);
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        setProfile(snap.exists() ? ({ uid: user.uid, ...(snap.data() as Omit<UserProfile, 'uid'>) }) : null);
        setProfileLoading(false);
      },
      () => setProfileLoading(false),
    );
  }, [user]);

  const value: AuthState = {
    user,
    isAdmin,
    profile: profile ? { ...profile, isAdmin } : null,
    loading,
    profileLoading,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
