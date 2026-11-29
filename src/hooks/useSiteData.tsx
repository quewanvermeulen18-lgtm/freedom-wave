import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_BOOKING_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  mergeSettings,
  type BookingSettings,
  type InternetPackage,
  type ServiceArea,
  type SiteSettings,
} from '../../shared/settings';

interface SiteData {
  settings: SiteSettings;
  booking: BookingSettings;
  loading: boolean;
}

const SiteDataContext = createContext<SiteData>({
  settings: DEFAULT_SITE_SETTINGS,
  booking: DEFAULT_BOOKING_SETTINGS,
  loading: false,
});

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [booking, setBooking] = useState(DEFAULT_BOOKING_SETTINGS);
  const [loading, setLoading] = useState(Boolean(db));

  useEffect(() => {
    if (!db) return;
    const u1 = onSnapshot(
      doc(db, 'settings', 'public'),
      (snap) => {
        setSettings(mergeSettings(DEFAULT_SITE_SETTINGS, snap.data()));
        setLoading(false);
      },
      () => setLoading(false),
    );
    const u2 = onSnapshot(doc(db, 'settings', 'booking'), (snap) =>
      setBooking(mergeSettings(DEFAULT_BOOKING_SETTINGS, snap.data())),
    () => undefined);
    return () => {
      u1();
      u2();
    };
  }, []);

  return <SiteDataContext.Provider value={{ settings, booking, loading }}>{children}</SiteDataContext.Provider>;
}

export const useSiteData = () => useContext(SiteDataContext);
export const useSettings = () => useContext(SiteDataContext).settings;

export function usePackages() {
  const [packages, setPackages] = useState<InternetPackage[]>([]);
  const [loading, setLoading] = useState(Boolean(db));
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'packages'), where('active', '==', true), orderBy('sortOrder'));
    return onSnapshot(
      q,
      (snap) => {
        setPackages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as InternetPackage) })));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);
  return { packages, loading };
}

export function useServiceAreas() {
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(Boolean(db));
  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'serviceAreas'), where('published', '==', true), orderBy('city'), orderBy('suburb'));
    return onSnapshot(
      q,
      (snap) => {
        setAreas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as ServiceArea) })));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);
  return { areas, loading };
}
