import { useLocation } from 'react-router-dom';
import { SITE_URL } from '../lib/firebase';
import { useSettings } from '../hooks/useSiteData';

/**
 * Per-page metadata. React 19 hoists <title>, <meta> and <link> into <head> automatically.
 * `pageKey` lets the admin override title/description in Settings > SEO.
 */
export function Seo({
  title,
  description,
  pageKey,
  noindex,
  jsonLd,
  path,
}: {
  title?: string;
  description?: string;
  pageKey?: string;
  noindex?: boolean;
  jsonLd?: object | object[];
  path?: string;
}) {
  const settings = useSettings();
  const { pathname } = useLocation();
  const override = pageKey ? settings.seo.pages[pageKey] : undefined;
  const t = override?.title || title || settings.seo.defaultTitle;
  const fullTitle = t.includes(settings.businessName) ? t : `${t} | ${settings.businessName}`;
  const desc = override?.description || description || settings.seo.defaultDescription;
  const canonical = `${SITE_URL}${path ?? pathname}`;
  const blocks = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={canonical} />
      {noindex && <meta name="robots" content="noindex,nofollow" />}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={settings.businessName} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={canonical} />
      <meta property="og:locale" content="en_ZA" />
      {settings.seo.ogImageUrl && <meta property="og:image" content={settings.seo.ogImageUrl} />}
      <meta name="twitter:card" content={settings.seo.ogImageUrl ? 'summary_large_image' : 'summary'} />
      {blocks.map((b, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(b)}
        </script>
      ))}
    </>
  );
}
