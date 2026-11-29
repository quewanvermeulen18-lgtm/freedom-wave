import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSettings } from '../hooks/useSiteData';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Loads Google Analytics 4 only when a measurement ID is configured (Admin > Settings > SEO or VITE_FIREBASE_MEASUREMENT_ID),
 * and adds the Google Search Console verification meta tag when configured.
 * IP anonymisation is on, and ad personalisation signals are off.
 */
export function Analytics() {
  const s = useSettings();
  const id = s.seo.gaMeasurementId || import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '';
  const { pathname } = useLocation();

  useEffect(() => {
    if (!/^G-[A-Z0-9]+$/.test(id) || window.gtag) return;
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true, allow_google_signals: false, send_page_view: false });
  }, [id]);

  useEffect(() => {
    // Do not send private areas to analytics.
    if (!window.gtag || pathname.startsWith('/admin') || pathname.startsWith('/dashboard') || pathname.startsWith('/ref/')) return;
    window.gtag('event', 'page_view', { page_path: pathname });
  }, [pathname, id]);

  return s.seo.googleSiteVerification ? <meta name="google-site-verification" content={s.seo.googleSiteVerification} /> : null;
}
