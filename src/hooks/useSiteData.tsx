import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { fromRow, supabase } from '../lib/supabase';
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
  /** Re-reads the settings (e.g. after an admin saves them). */
  reload: () => Promise<void>;
}

const SiteDataContext = createContext<SiteData>({
  settings: DEFAULT_SITE_SETTINGS,
  booking: DEFAULT_BOOKING_SETTINGS,
  loading: false,
  reload: async () => undefined,
});

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [booking, setBooking] = useState(DEFAULT_BOOKING_SETTINGS);
  const [loading, setLoading] = useState(Boolean(supabase));

  const reload = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('settings').select('id, data');
    const byId = new Map((data ?? []).map((r) => [r.id as string, r.data]));
    setSettings(mergeSettings(DEFAULT_SITE_SETTINGS, byId.get('public')));
    setBooking(mergeSettings(DEFAULT_BOOKING_SETTINGS, byId.get('booking')));
    setLoading(false);
  }, []);

  useEffect(() => {
    reload().catch(() => setLoading(false));
  }, [reload]);

  return <SiteDataContext.Provider value={{ settings, booking, loading, reload }}>{children}</SiteDataContext.Provider>;
}

export const useSiteData = () => useContext(SiteDataContext);
export const useSettings = () => useContext(SiteDataContext).settings;

export function usePackages() {
  const [packages, setPackages] = useState<InternetPackage[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('packages')
      .select('*')
      .eq('active', true)
      .order('sort_order')
      .then(({ data }) => {
        setPackages((data ?? []).map((r) => fromRow<InternetPackage>(r)));
        setLoading(false);
      });
  }, []);
  return { packages, loading };
}

export function useServiceAreas() {
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('service_areas')
      .select('*')
      .eq('published', true)
      .order('city')
      .order('suburb')
      .then(({ data }) => {
        setAreas((data ?? []).map((r) => fromRow<ServiceArea>(r)));
        setLoading(false);
      });
  }, []);
  return { areas, loading };
}
