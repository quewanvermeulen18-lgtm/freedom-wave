import type { ServiceArea, SiteSettings } from '../../shared/settings';
import { SITE_URL } from './supabase';

/** Schema.org LocalBusiness (InternetServiceProvider is not a schema.org type, so we use LocalBusiness + Service). */
export function localBusinessSchema(s: SiteSettings, areas: ServiceArea[] = []) {
  const sameAs = Object.values(s.social).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE_URL}/#business`,
    name: s.businessName,
    slogan: s.slogan,
    url: SITE_URL,
    ...(s.contact.phone ? { telephone: s.contact.phone } : {}),
    ...(s.contact.email ? { email: s.contact.email } : {}),
    ...(s.contact.address ? { address: { '@type': 'PostalAddress', streetAddress: s.contact.address, addressCountry: 'ZA' } } : {}),
    ...(s.seo.ogImageUrl ? { image: s.seo.ogImageUrl } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(areas.length
      ? { areaServed: areas.filter((a) => a.coverageStatus !== 'unavailable').map((a) => ({ '@type': 'Place', name: `${a.suburb}, ${a.city}` })) }
      : {}),
  };
}

export function serviceSchema(s: SiteSettings, name: string, area?: ServiceArea) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: name,
    provider: { '@id': `${SITE_URL}/#business` },
    ...(area ? { areaServed: { '@type': 'Place', name: `${area.suburb}, ${area.city}`, address: { '@type': 'PostalAddress', addressLocality: area.suburb, addressRegion: area.city, addressCountry: 'ZA' } } } : {}),
    brand: s.businessName,
  };
}
